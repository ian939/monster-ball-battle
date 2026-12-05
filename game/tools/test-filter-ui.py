"""도감·내 포켓몬 필터 (등급·타입·만난 것·진화 가능·정렬). 서버 켠 뒤:  py game/tools/test-filter-ui.py [--shots]"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test')
SHOTS = '--shots' in sys.argv
OUT = os.path.join(os.path.dirname(__file__), 'shots')
fails, errors = [], []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)
def shot(page, n):
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'f-{n}.png'))

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1024, 'height': 690}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    # 파이리(불꽃★1 Lv16 진화 가능)·리자몽(불꽃★3)·꼬부기(물★1)·뮤츠(★5)·피카츄
    page.evaluate('''localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true,
      mons: {4: {lv: 16, exp: 0}, 6: {lv: 40, exp: 0}, 7: {lv: 8, exp: 0}, 150: {lv: 30, exp: 0}, 25: {lv: 12, exp: 0}}, team: [25],
      dex: {4: {n: 1, first: "x"}, 6: {n: 1, first: "x"}, 7: {n: 1, first: "x"}, 150: {n: 1, first: "x"}, 25: {n: 1, first: "x"}}}))''')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('__T.go("dex")'); page.wait_for_selector('.scene.dex')
    cells = lambda: page.locator('.dex-cell').count()
    ok(cells() == 5, f'처음엔 만난 것만 ({cells()})')
    page.click('.fchip.fseen')  # 모두
    ok(cells() == 649, '모두 보기 = 649칸')
    page.locator('.fchip.fstar').nth(4).click()  # ★5
    ok(cells() == 48, f'★5 = 48칸 ({cells()})')
    page.locator('.fbar .fchip').first.click()  # 전체
    page.click('.fchip.ftype'); page.wait_for_selector('.type-pick'); shot(page, 'type-pick')
    page.click('.type-pick .tbtn:text-is("불꽃")')
    fire = page.evaluate('Object.values(MBB.MONS).filter((m) => !m.x && m.t.includes("fire")).length')
    ok(cells() == fire, f'불꽃 타입 = {fire}칸 ({cells()})')
    page.locator('.fchip.fstar').nth(2).click()  # ★3 + 불꽃
    want = page.evaluate('Object.values(MBB.MONS).filter((m) => !m.x && m.t.includes("fire") && m.g === 3).length')
    ok(cells() == want, f'불꽃 + ★3 = {want}칸')
    shot(page, 'dex-filter')
    page.click('.fchip.ftype')  # 타입 풀기 (✕)
    ok(page.locator('.fchip.ftype').inner_text() == '타입 ▾', '타입 다시 누르면 풀림')
    page.click('.fchip.fseen')  # 만난 것만 + ★3 → 리자몽
    ok(cells() == 1, '만난 것만 + ★3 = 리자몽 1칸')
    # 기억: 나갔다 와도 그대로
    page.evaluate('__T.go("home")'); page.evaluate('__T.go("dex")'); page.wait_for_selector('.scene.dex')
    ok(cells() == 1, '나갔다 와도 필터 그대로')
    over = page.evaluate("document.querySelector('.fbar').getBoundingClientRect().right - innerWidth")
    ok(over <= 0, '필터 줄이 화면 안')
    # 내 포켓몬
    page.evaluate('__T.go("team")'); page.wait_for_selector('.scene.team')
    mc = lambda: page.locator('.mcell').count()
    ok(mc() == 5, '내 포켓몬 5마리')
    first = lambda: page.evaluate("document.querySelector('.mcell .ml').textContent")
    ok(first() == 'Lv40', f'레벨순 첫째 = Lv40 리자몽 ({first()})')
    page.click('.fchip.fsort:text-is("번호순")'); ok(first() == 'Lv16', f'번호순 첫째 = 4번 파이리 ({first()})')
    page.click('.fchip.fsort:text-is("등급순")'); ok(first() == 'Lv30', f'등급순 첫째 = ★5 뮤츠 ({first()})')
    page.click('.fchip.fevo'); ok(mc() == 1, f'진화 가능 = 파이리 1마리 ({mc()})')
    page.click('.fchip.fevo')
    page.click('.fchip.ftype'); page.click('.type-pick .tbtn:text-is("물")'); ok(mc() == 1, '물 타입 = 꼬부기')
    shot(page, 'team-filter')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
