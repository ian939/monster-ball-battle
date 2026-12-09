"""✨ 필살기 고르기 (🌀 거다이맥스 · 💎 메가진화 · ⚡ Z기술). 서버 켠 뒤:  py game/tools/test-power-ui.py [--shots]"""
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
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'pw-{n}.png'))
# 상대: 아주 튼튼하고 빠른 포켓몬 (Z기술 확인용), 거의 안 아프게
OPP = '{ kind: "practice", n: "시험", sprite: "youngster", team: [{ id: 135, lv: 60, hpMul: 30 }, { id: 16, lv: 20, hpMul: 12 }], acc: [0.01, 0.02], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "grass" }'
def wait_menu(page):
    page.wait_for_function('window.__battle && __battle.menu', timeout=30000)
def power(page, kind, form=0):
    """게이지를 채우고 ✨ → kind 고르고 → 영어 2개 맞히고 발사 → 다음 메뉴까지"""
    wait_menu(page)
    page.evaluate('__battle.lastSc = null; __battle.B.gauge = 3; __battle.menu.power()')
    page.wait_for_selector('.pw-pick')
    page.evaluate(f'__power.pick("{kind}", {form})')
    page.locator('.chgpad .scard.pick').first.click()
    page.wait_for_function('__fin.cur && __fin.cur.q && !__fin.busy', timeout=10000)
    for _ in range(2): page.evaluate('__fin.answerRight()'); page.wait_for_function('__fin.cur.q && !__fin.busy', timeout=10000)
    page.evaluate('__fin.fire()')
    page.wait_for_function('__battle.lastSc && __battle.lastSc.fin', timeout=10000)

with sync_playwright() as p:
    b = p.chromium.launch()
    for vw, vh in ((1180, 820), (1024, 768)):
        page = b.new_page(viewport={'width': vw, 'height': vh}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {6: {lv: 40, exp: 0}, 25: {lv: 40, exp: 0}}, team: [6, 25], dex: {6: {n: 1}, 25: {n: 1}}}))')
        page.reload(); page.wait_for_selector('.scene.home')
        page.evaluate(f'__T.go("battle", {{ opp: {OPP} }})'); page.wait_for_selector('.scene.battle .intro'); page.click('.start')
        wait_menu(page)
        page.evaluate('__battle.B.e.forEach((m) => { m.st.atk = m.st.spa = 1; })')  # 내 포켓몬이 쓰러지지 않게
        ok('필살기' in page.inner_text('.gauge'), f'[{vw}] 게이지 이름 = 필살기')
        # 고르기 화면
        page.evaluate('__battle.B.gauge = 3; __battle.menu.power()')
        page.wait_for_selector('.pw-pick')
        st = page.evaluate('''(() => ({ cards: document.querySelectorAll('.pw-card').length, off: document.querySelectorAll('.pw-card.off').length,
          forms: [...document.querySelectorAll('.pw-form')].map((e) => e.textContent), imgs: [...document.querySelectorAll('.pw-form img')].map((i) => i.naturalWidth),
          over: [...document.querySelectorAll('.pw-card, .pw-form, .dock .side .btn')].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.height < 44; }).length }))()''')
        ok(st['cards'] == 3 and st['off'] == 0, f'[{vw}] 세 개 다 고를 수 있음 (리자몽)')
        ok(st['forms'] == ['X', 'Y'] and all(w > 0 for w in st['imgs']), f'[{vw}] 메가리자몽 X/Y 그림 ({st["forms"]})')
        ok(st['over'] == 0, f'[{vw}] 화면 밖·44px 미만 버튼 없음')
        shot(page, f'pick-{vw}')
        page.click('text=보통 공격으로'); wait_menu(page)
        # 💎 메가진화 Y
        power(page, 'mega', 1)
        wait_menu(page)
        st = page.evaluate('''(() => ({ mega: __battle.B.p[0].mega && __battle.B.p[0].mega.n, src: document.querySelector('.bspr.me').getAttribute('src'),
          name: document.querySelector('.me-box b, .hpbox:not(.foe-box) b') && [...document.querySelectorAll('.hpn b')].map((e) => e.textContent).join('|'),
          tag: document.querySelectorAll('.powtag.mega').length, glow: document.querySelector('.bspr.me').classList.contains('megaon') }))()''')
        ok(st['mega'] == '메가리자몽Y' and '10035-b.gif' in st['src'], f'[{vw}] 메가리자몽Y 로 그림이 바뀜 ({st["src"]})')
        ok('메가리자몽Y' in st['name'] and st['tag'] == 1 and st['glow'], f'[{vw}] 이름·💎 표시·반짝 ({st["name"]})')
        shot(page, f'mega-{vw}')
        page.evaluate('__battle.B.gauge = 3; __battle.menu.power()'); page.wait_for_selector('.pw-pick')
        ok('벌써 메가진화' in page.inner_text('.pw-card.mega') and page.locator('.pw-card.mega.off').count() == 1, f'[{vw}] 메가는 한 번만')
        page.click('text=보통 공격으로'); wait_menu(page)
        # 🌀 거다이맥스
        max0 = page.evaluate('__battle.B.p[0].max')
        power(page, 'gmax')
        wait_menu(page)
        st = page.evaluate('''(() => ({ max: __battle.B.p[0].max, left: __battle.B.p[0].gmax, big: document.querySelector('.bspr.me').classList.contains('gmaxon'),
          num: [...document.querySelectorAll('.hpnum')].map((e) => e.textContent), tag: document.querySelector('.powtag.gmax') && document.querySelector('.powtag.gmax').textContent }))()''')
        ok(st['max'] == max0 * 2 and st['left'] == 1 and st['big'], f'[{vw}] 거다이맥스: 최대 HP 2배 {max0}→{st["max"]}, 1차례 남음, 커진 채로')
        ok(any(f'/ {max0 * 2}' in n for n in st['num']) and st['tag'] == '🌀1', f'[{vw}] HP 숫자·🌀1 표시 ({st["num"]}, {st["tag"]})')
        shot(page, f'gmax-{vw}')
        # 한 차례 더 → 끝
        page.locator('.scard.pick:not([disabled])').first.click()
        page.wait_for_function('__battle.menu && __battle.menu.pad.cur && __battle.menu.pad.cur.q && !__battle.menu.pad.busy', timeout=10000)
        page.evaluate('__battle.lastSc = null; __battle.menu.pad.fire()')
        page.wait_for_function('__battle.lastSc', timeout=10000); wait_menu(page)
        st = page.evaluate('({ max: __battle.B.p[0].max, big: document.querySelector(".bspr.me").classList.contains("gmaxon") })')
        ok(st['max'] == max0 and not st['big'], f'[{vw}] 2차례 뒤 거다이맥스 끝 (최대 HP {st["max"]})')
        # ⚡ Z기술: 상대(쥬피썬더)가 훨씬 빨라도 먼저
        ok(page.evaluate('__battle.B.e[0].st.spe > __battle.B.p[0].st.spe'), f'[{vw}] 상대가 더 빠름')
        power(page, 'z')
        page.wait_for_function('__battle.B.turnNo && document.querySelector(".field.zon")', timeout=10000)
        wait_menu(page)
        st = page.evaluate('''(() => ({ z: __battle.B.z, zon: !!document.querySelector('.field.zon'), line: document.querySelector('.spdline') && document.querySelector('.spdline').textContent,
          tag: document.querySelector('.powtag.z') && document.querySelector('.powtag.z').textContent }))()''')
        ok(st['z'] == 2 and st['zon'] and 'Z기술 2차례' in (st['line'] or '') and st['tag'] == '⚡Z2', f'[{vw}] Z기술: 2차례 남음, 노란 기운, 안내 ({st["line"]})')
        shot(page, f'z-{vw}')
        page.close()
    # 도감·팀: 💎 메가진화할 수 있어요
    page = b.new_page(viewport={'width': 1024, 'height': 768}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {6: {lv: 40, exp: 0}, 25: {lv: 40, exp: 0}}, team: [6, 25], dex: {6: {n: 1, first: "2026-12-10"}, 25: {n: 1, first: "2026-12-10"}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('__T.go("dex")'); page.wait_for_selector('.scene.dex')
    page.locator('.dex-cell.seen:has(.dex-no:text-is("6"))').click()
    page.wait_for_selector('.dex-modal')
    ok(page.locator('.dex-modal .mega-line .mega-f').count() == 2, '도감 리자몽: 💎 메가 X·Y')
    over = page.evaluate("(() => { const r = document.querySelector('.dex-modal').getBoundingClientRect(); return r.bottom > innerHeight + 1; })()")
    ok(not over, '도감 창이 화면 안')
    shot(page, 'dex')
    b.close()
print('오류:', errors if errors else '없음')
print('실패 ' + str(len(fails)) if fails else 'OK')
sys.exit(1 if fails or errors else 0)
