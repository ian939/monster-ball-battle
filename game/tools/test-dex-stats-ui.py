"""📊 도감 능력치 (2026-12-08). 서버 켠 뒤:  py game/tools/test-dex-stats-ui.py"""
import sys, os
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
OUT = os.path.join(os.path.dirname(__file__), 'shots')
fails, errors = [], []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1180, 820), (1024, 690)]:
        page = b.new_page(viewport={'width': W, 'height': H}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, candy: 3, mons: {6: {lv: 36, exp: 0}}, team: [6], dex: {6: {n: 1, first: "x"}, 150: {n: 1, first: "x"}, 10: {n: 1, first: "x"}}}))')
        page.reload(); page.wait_for_selector('.scene.home')
        page.evaluate('__T.go("dex")'); page.wait_for_selector('.scene.dex')
        for (mid, name) in [(6, '리자몽'), (150, '뮤츠'), (10, '캐터피')]:
            page.locator(f'.dex-cell.seen:has(.dex-no:text-is("{mid}"))').click(); page.wait_for_selector('.dex-modal')
            ok(page.locator('.dex-stats .dst').count() == 6, f'[{W}] {name}: 능력치 6줄')
            vals = page.locator('.dst-v').all_inner_texts()
            base = page.evaluate(f'MBB.MONS[{mid}].s')
            ok([int(v) for v in vals] == base, f'[{W}] {name}: 숫자 = 기본 능력치 {vals}')
            ok(f'합계 {sum(base)}' in page.locator('.dst-sum').inner_text(), f'[{W}] {name}: {page.locator(".dst-sum").inner_text()}')
            bad = page.evaluate('''(() => { const m = document.querySelector('.dex-modal'); const r = m.getBoundingClientRect();
              const over = [...m.querySelectorAll('.dex-stats, .dex-stats *, .moves, .btn')].some((e) => { const q = e.getBoundingClientRect(); return q.right > r.right + 1 || q.left < r.left - 1; });
              return over || r.bottom > innerHeight || m.scrollWidth > m.clientWidth; })()''')
            ok(not bad, f'[{W}] {name}: 창 밖으로 안 넘침')
            page.screenshot(path=os.path.join(OUT, f'dex-stats-{mid}-{W}.png'))
            page.click('.dex-modal .btn:has-text("닫기")')
        page.close()
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
