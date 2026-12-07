"""화면 자동 시험 (iPad 크기 Chromium). 서버를 띄운 뒤 실행:
    py -m http.server 8765 --directory game     (26 폴더에서)
    py game/tools/test-ui.py [--shots]
처음 화면 → 시작 선물 → 뽑기 여러 판 → 볼 열기 → 도감 → 어른 화면까지 돌린다.
"""
import sys, os, time, json
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright

URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test')
SHOTS = '--shots' in sys.argv
OUT = os.path.join(os.path.dirname(__file__), 'shots')
os.makedirs(OUT, exist_ok=True)
fails = []
errors = []


def ok(cond, msg):
    print(('✓ ' if cond else '✗ ') + msg)
    if not cond:
        fails.append(msg)


def shot(page, name):
    if SHOTS:
        page.screenshot(path=os.path.join(OUT, f'{name}.png'))


with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True, device_scale_factor=1)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.goto(URL)
    page.evaluate('localStorage.clear()')
    page.reload()
    page.wait_for_selector('.scene.home')
    time.sleep(0.6)
    ok(page.locator('.modal h2').count() == 1, '시작 선물 창이 뜸')
    shot(page, '01-home-starter')
    S = page.evaluate('__T.S()')
    ok(S['team'] == [25] and S['tickets']['free'] == 3, '피카츄 + 무료권 3장')

    page.click('text=뽑으러 가기!')
    page.wait_for_selector('.scene.catch')
    time.sleep(0.5)
    shot(page, '02-catch')
    n = page.evaluate('__T.S().machine.length')
    ok(n == 60, f'기계에 볼 60개 ({n})')
    kinds = page.evaluate('''(() => { const s = __T.S().machine; const c = {}; s.forEach(b => c[b.k] = (c[b.k]||0)+1); return c; })()''')
    ok(kinds == {'monster': 37, 'super': 16, 'hyper': 5, 'master': 2}, f'볼 구성 {kinds}')
    # 마스터볼이 맨 아래 층이고 위에 다른 볼이 얹혀 있는지
    ys = page.evaluate('__T.S().machine')
    master = [b for b in ys if b['k'] == 'master']
    ok(all(m['y'] < 0.7 for m in master), f'마스터볼이 바닥 층 (y={[m["y"] for m in master]})')
    ok(max(b['y'] for b in ys) > 1.2, '두 층 넘게 쌓임')

    page.evaluate('__T.S().coins = 30; __T.save()')
    results = {'got': 0, 'miss': 0}
    for i in range(8):
        # 시작 버튼 (무료권 먼저)
        page.locator('.start-box .btn').first.click()
        page.wait_for_function('__T.crane().state === "move"'); page.evaluate('(() => { const b = document.querySelector(".pb-U"); b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); b.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })); })()')  # 한 번 움직여야 잡기가 켜짐
        # 가장 위에 있는 볼 위로 옮긴다
        page.evaluate('''(() => { const c = __T.crane(); const bs = c.balls().slice();
            bs.sort((a, b) => b.position.y - a.position.y); const t = bs[%d %% Math.min(5, bs.length)]; c.setPos(t.position.x, t.position.z); })()''' % i)
        if i == 0:
            shot(page, '03-move')
        page.locator('.grab').dispatch_event('pointerdown')
        page.wait_for_function('__T.crane().state === "close" || __T.crane().state === "lift"', timeout=8000)
        if i == 0:
            shot(page, '04-grab')
        # 결과: 열기 화면이 뜨거나, 집게가 돌아와 idle
        page.wait_for_function('document.querySelector(".open-wrap") || __T.crane().state === "idle"', timeout=40000)  # 한 판 13~19초 (볼이 멈출 때까지)
        if page.locator('.open-wrap').count():
            results['got'] += 1
            page.wait_for_selector('.open-wrap .who', timeout=15000)
            if results['got'] == 1:
                shot(page, '05-open-shadow')
            page.wait_for_selector('.open-btns:not(.hide)', timeout=20000)
            if results['got'] == 1:
                shot(page, '06-open-reveal')
            page.click('text=한 번 더!')
        else:
            results['miss'] += 1
            if results['miss'] == 1:
                shot(page, '05b-miss')
        page.wait_for_function('__T.crane().state === "idle"', timeout=40000)
        time.sleep(0.3)
    S = page.evaluate('__T.S()')
    print('결과', results, '도감', len(S['dex']), '별조각', S['shards'], '코인', S['coins'], '사탕', S['candy'])
    ok(results['got'] >= 2, '8판 중 2판 이상 잡음')
    ok(len(S['dex']) >= 1 + min(results['got'], 1), '도감에 들어감')
    ok(S['tickets']['free'] == 0, '무료권 3장 다 씀')
    # 기계 위치 저장 기다림
    page.wait_for_function('__T.S().machine.length < 60', timeout=8000)
    ok(True, '기계 상태 저장됨')

    # 황금 집게: 별조각 5개
    page.evaluate('__T.S().shards = 5; __T.save(); __T.go("catch")')
    page.wait_for_selector('.scene.catch')
    page.locator('.start-box .btn').first.click()
    page.wait_for_function('__T.crane().state === "move"'); page.evaluate('(() => { const b = document.querySelector(".pb-U"); b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); b.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })); })()')  # 한 번 움직여야 잡기가 켜짐
    ok(page.evaluate('__T.S().shards') == 0, '별조각 5개 → 황금 집게로 씀')
    page.evaluate('''(() => { const c = __T.crane(); const bs = c.balls().slice(); bs.sort((a,b)=>b.position.y-a.position.y); c.setPos(bs[0].position.x, bs[0].position.z); })()''')
    shot(page, '07-gold')
    page.locator('.grab').dispatch_event('pointerdown')
    page.wait_for_selector('.open-wrap', timeout=40000)
    ok(True, '황금 집게는 꼭 잡음')
    page.wait_for_selector('.open-btns:not(.hide)', timeout=20000)
    page.click('text=도감 보기')
    page.wait_for_selector('.scene.dex')
    time.sleep(0.5)
    shot(page, '08-dex')
    page.locator('.dex-cell.seen').first.click()
    page.wait_for_selector('.dex-modal')
    time.sleep(0.4)
    shot(page, '09-dex-detail')
    page.click('.modal .btn')

    # 빈 바닥: 구멍 위에서 그대로 잡기 → 코인 돌려받음
    page.evaluate('__T.go("catch")')
    page.wait_for_selector('.scene.catch')
    before = page.evaluate('__T.S().coins')
    page.locator('.start-box .btn').first.click()
    page.wait_for_function('__T.crane().state === "move"'); page.evaluate('(() => { const b = document.querySelector(".pb-U"); b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); b.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })); })()')  # 한 번 움직여야 잡기가 켜짐
    page.locator('.grab').dispatch_event('pointerdown')
    page.wait_for_function('__T.crane().state === "idle"', timeout=40000)
    time.sleep(0.2)
    ok(page.evaluate('__T.S().coins') == before, '빈 바닥이면 코인 돌려줌')

    # 어른 화면
    page.evaluate('__T.go("parent", { tab: "coin" })')
    page.wait_for_selector('.scene.parent')
    shot(page, '10-parent')
    page.click('text=코인 +10')
    ok(page.evaluate('__T.S().coins') == before + 10, '어른 화면 코인 +10')

    page.evaluate('__T.go("home")')
    time.sleep(0.5)
    shot(page, '11-home-after')
    b.close()

ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
