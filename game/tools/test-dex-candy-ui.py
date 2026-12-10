"""도감에서 사탕 주기 (2026-12-08). 서버 켠 뒤:  py game/tools/test-dex-candy-ui.py [--shots]"""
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
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1024, 'height': 690}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, candy: 7, mons: {4: {lv: 20, exp: 0}}, team: [4], dex: {4: {n: 1, first: "x"}, 1: {n: 1, first: "x"}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('__T.go("dex")'); page.wait_for_selector('.scene.dex')
    page.locator('.dex-cell.seen').nth(0).click(); page.wait_for_selector('.dex-modal')
    ok(page.locator('.dex-modal .btn:has-text("🍬")').count() == 0 and page.locator('.dex-modal:has-text("아직 가지고 있지 않아요")').count() == 1, '없는 포켓몬(이상해씨)엔 사탕 버튼 없음')
    page.click('.dex-modal .btn:has-text("닫기")')
    page.locator('.dex-cell.seen').nth(1).click(); page.wait_for_selector('.dex-modal')
    ok(page.locator('.dex-modal .btn:has-text("🍬 1개")').count() == 1 and page.locator('.dex-modal .btn:has-text("🍬 5개")').count() == 1, '가진 포켓몬(파이리)엔 🍬 1개 · 5개')
    if SHOTS: page.screenshot(path=os.path.join(OUT, 'dex-candy.png'))
    page.click('.dex-modal .btn:has-text("🍬 5개")'); page.wait_for_selector('.dex-modal')
    st = page.evaluate('({ c: __T.S().candy, exp: __T.S().mons[4].exp, ce: MBB.Growth.CANDY_EXP })')
    ok(st['c'] == 2 and st['exp'] == 5 * st['ce'], f'사탕 5개 → 경험치 +{5 * st["ce"]} ({st})')
    # 레벨 업 직전(Lv15) → 사탕 1개로 Lv16 → 진화하기
    page.click('.dex-modal .btn:has-text("닫기")')
    page.evaluate('(() => { const s = __T.S(); s.mons[4].lv = 15; s.mons[4].exp = MBB.Growth.need(15) - 1; __T.save(); })()')
    page.locator('.dex-cell.seen').nth(1).click(); page.wait_for_selector('.dex-modal')
    page.click('.dex-modal .btn:has-text("🍬 1개")'); page.wait_for_selector('.dex-modal')
    ok(page.evaluate('__T.S().mons[4].lv') == 16 and page.locator('.dex-modal .btn:has-text("진화하기")').count() == 1, '레벨 업 → Lv16 → ✨ 진화하기 버튼')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
