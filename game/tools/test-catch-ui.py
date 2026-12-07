"""뽑기 화면: 움직이기 전엔 잡기 잠금 · 🔄 다시 채우기 · 볼 사탕. 연습 배틀 경험치 30%. 서버 켠 뒤:  py game/tools/test-catch-ui.py [--shots]"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
SHOTS = '--shots' in sys.argv
OUT = os.path.join(os.path.dirname(__file__), 'shots')
fails, errors = [], []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)
def shot(page, n):
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'catch-{n}.png'))

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, coins: 9, mons: {4: {lv: 20, exp: 0}}, team: [4], dex: {4: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('__T.go("catch")'); page.wait_for_function('window.__crane', timeout=20000)
    # 🔄 다시 채우기: 마스터볼을 빼면 버튼이 생기고, 누르면 2개로
    ok(page.locator('.btn.refill').count() == 0, '가득 차 있으면 채우기 버튼 없음')
    page.evaluate('(() => { const snap = __crane.snapshot().filter((b) => b.k !== "master"); __T.go("home"); const s = __T.S(); s.machine = snap; __T.save(); __T.go("catch"); })()'); page.wait_for_function('window.__crane', timeout=20000)
    time.sleep(0.5)
    masters = lambda: page.evaluate('__crane.kinds().filter((k) => k === "master").length')
    ok(masters() == 0 and page.locator('.btn.refill:has-text("마스터볼 0/2")').count() == 1, f'마스터볼을 다 뽑으면 🔄 다시 채우기 ({masters()})')
    shot(page, 'refill')
    page.click('.btn.refill'); time.sleep(0.5)
    ok(masters() == 2 and page.locator('.btn.refill').count() == 0, '채우면 마스터볼 2개, 버튼 사라짐')
    # 잡기 잠금
    page.click('.btn:has-text("넣고 시작")'); time.sleep(0.3)
    ok(page.locator('.grab[disabled]').count() == 1 and '움직여요' in page.locator('.grab').inner_text(), '시작하자마자 잡기 버튼 잠김 ("먼저 움직여요")')
    shot(page, 'locked')
    page.locator('.grab').dispatch_event('pointerdown'); time.sleep(0.2)
    ok(page.evaluate('__crane.state') == 'move', '잠긴 잡기를 눌러도 안 내려감')
    page.locator('.pb-R').dispatch_event('pointerdown'); time.sleep(0.2); page.locator('.pb-R').dispatch_event('pointerup')
    ok(page.locator('.grab[disabled]').count() == 0 and page.locator('.grab').inner_text() == '잡기!', '화살표를 움직이면 잡기 켜짐')
    page.locator('.grab').dispatch_event('pointerdown'); time.sleep(0.3)
    ok(page.evaluate('__crane.state') != 'move', '움직인 뒤엔 잡기가 됨')
    b.close()

    # 연습 배틀 경험치 30%
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {4: {lv: 20, exp: 0}}, team: [4], dex: {4: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    def win(opp):
        page.evaluate(f'__T.go("battle", {{ opp: {opp} }})'); page.wait_for_selector('.scene.battle .intro'); page.click('.start')
        page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
        page.evaluate('__battle.B.e.forEach((m) => (m.hp = 1))')
        for _ in range(10):
            page.wait_for_function('window.__battle && (__battle.menu || __battle.result)', timeout=30000)
            if page.evaluate('!!__battle.result'): break
            page.evaluate('__battle.menu.pick(0)'); page.wait_for_function('!__battle.menu', timeout=5000)
        return page.evaluate('MBB.Battle.expShares(__battle.B)[0].exp'), page.evaluate('__battle.result')
    team = '[{ id: 16, lv: 20 }, { id: 19, lv: 20 }]'
    full, _ = win('{ kind: "pupil", gym: 0, n: "제자", sprite: "youngster", team: ' + team + ', acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "grass" }')
    page.evaluate('__T.go("home")')
    page.evaluate('(() => { const s = __T.S(); s.mons[4].exp = 0; __T.save(); })()')
    exp0 = page.evaluate('__T.S().mons[4].exp + 0'); lv0 = page.evaluate('__T.S().mons[4].lv')
    base, res = win('{ kind: "practice", n: "연습", sprite: "youngster", team: ' + team + ', acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "grass" }')
    got = page.evaluate('document.querySelector(".exprow").textContent')
    ok(f'+{round(base * 0.3)} 경험치' in got, f'연습 배틀 경험치 = 30% ({got.strip()[:30]} / 원래 {base})')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
