"""💎 메가진화 배지: 도감·내 포켓몬 칸 모서리에. 서버 켠 뒤:  py game/tools/test-mega-badge-ui.py [--shots]"""
import sys, os
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
SHOTS = '--shots' in sys.argv
OUT = os.path.join(os.path.dirname(__file__), 'shots')
fails, errors = [], []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)
# 배지가 칸 안 모서리에 있고, 칸 가운데(그림 자리)를 덮지 않는지
CHECK = '''(sel) => [...document.querySelectorAll(sel)].map((c) => { const b = c.querySelector('.megab'); if (!b) return null;
  const r = c.getBoundingClientRect(), q = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  return { inside: q.left >= r.left - 1 && q.right <= r.right + 1 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1,
    center: q.left < cx && q.right > cx && q.top < cy && q.bottom > cy, w: q.width / r.width }; }).filter(Boolean)'''
with sync_playwright() as p:
    b = p.chromium.launch()
    for vw, vh in ((1024, 690), (1180, 820)):
        page = b.new_page(viewport={'width': vw, 'height': vh}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        # 메가 가능: 리자몽 6·갸라도스 130·루카리오 448 / 안 됨: 피카츄 25·파이리 4
        mons = {'6': 40, '130': 30, '448': 30, '25': 20, '4': 10}
        page.evaluate('(m) => { localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, {lv: v, exp: 0}])), team: [6, 25, 130], dex: Object.fromEntries(Object.keys(m).map((k) => [k, {n: 1, first: "x"}]))})) }', mons)
        page.reload(); page.wait_for_selector('.scene.home')
        page.evaluate('__T.go("dex")'); page.wait_for_selector('.scene.dex')
        n = page.evaluate("[...document.querySelectorAll('.dex-cell.seen')].filter((c) => c.querySelector('.megab')).map((c) => +c.querySelector('.dex-no').textContent)")
        ok(sorted(n) == [6, 130, 448], f'[{vw}] 도감: 메가 되는 포켓몬에만 💎 ({n})')
        ok(page.evaluate("document.querySelectorAll('.dex-cell:not(.seen) .megab').length") == 0, f'[{vw}] 도감: 못 만난 칸엔 배지 없음 (뮤츠 등)')
        c = page.evaluate(CHECK, '.dex-cell')
        ok(all(x['inside'] and not x['center'] for x in c), f'[{vw}] 도감: 배지가 모서리, 그림 가운데를 안 덮음')
        if SHOTS: page.screenshot(path=os.path.join(OUT, f'megab-dex-{vw}.png'))
        page.evaluate('__T.go("team")'); page.wait_for_selector('.scene.team')
        n = page.evaluate("document.querySelectorAll('.mcell .megab').length")
        t = page.evaluate("document.querySelectorAll('.tslot .megab').length")
        ok(n == 3 and t == 2, f'[{vw}] 내 포켓몬: 목록 💎 {n}개, 팀 칸 💎 {t}개 (리자몽·갸라도스)')
        c = page.evaluate(CHECK, '.mcell') + page.evaluate(CHECK, '.tslot')
        ok(all(x['inside'] and not x['center'] for x in c), f'[{vw}] 내 포켓몬: 배지가 모서리, 그림 가운데를 안 덮음')
        ov = page.evaluate('''[...document.querySelectorAll('.mcell')].filter((c) => { const b = c.querySelector('.megab'), e = c.querySelector('.evob'); if (!b || !e) return false;
          const q = b.getBoundingClientRect(), r = e.getBoundingClientRect(); return !(q.right <= r.left || r.right <= q.left || q.bottom <= r.top || r.bottom <= q.top); }).length''')
        ok(ov == 0, f'[{vw}] 💎 와 ✨(진화) 배지가 겹치지 않음')
        if SHOTS: page.screenshot(path=os.path.join(OUT, f'megab-team-{vw}.png'))
        page.close()
    b.close()
print('오류:', errors if errors else '없음')
print('실패 ' + str(len(fails)) if fails else 'OK')
sys.exit(1 if fails or errors else 0)
