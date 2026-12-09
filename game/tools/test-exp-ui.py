# 경험치 나누기 (2026-12-09 사용자 결정): py game/tools/test-exp-ui.py (서버 8765)
# 한 판 총량 고정(한 마리 몫 × POOL), 약한 포켓몬일수록 📈 많이, 🪑 안 나간 팀 포켓몬도 조금. 결과 화면에 6마리가 다 들어가는지
import os, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
OUT = os.path.join(os.path.dirname(__file__), 'shots'); os.makedirs(OUT, exist_ok=True)
fails, errors = [], []
def ok(c, m):
    if not c: fails.append(m)
    print(('✓ ' if c else '✗ ') + m)
TEAM = '{6: {lv: 30, exp: 0}, 9: {lv: 30, exp: 0}, 3: {lv: 28, exp: 0}, 25: {lv: 10, exp: 0}, 7: {lv: 12, exp: 0}, 4: {lv: 8, exp: 0}}'
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1180, 820), (1024, 690)]:
        page = b.new_page(viewport={'width': W, 'height': H}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        page.evaluate(f'localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({{starter: true, mons: {TEAM}, team: [6, 9, 3, 25, 7, 4], dex: {{6: {{n: 1}}}}}}))')
        page.reload(); page.wait_for_selector('.scene.home')
        page.evaluate('''(() => { MBB.SPEED = 3; __T.go("battle", { opp: { kind: "practice", n: "시험", sprite: "youngster", team: [{ id: 10, lv: 2 }], acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "normal" } }); })()''')
        page.wait_for_selector('.start'); page.click('.start')
        for _ in range(300):
            if page.evaluate('!!(window.__battle && __battle.result)'): break
            if page.evaluate('!!(window.__battle && __battle.menu)'):
                page.evaluate('__battle.menu.pick(0)')
                page.wait_for_function('!window.__battle || !__battle.menu', timeout=10000)
            time.sleep(0.05)
        page.wait_for_selector('.exprow')
        rows = page.locator('.exprow').all_inner_texts()
        ok(len(rows) == 6, f'[{W}] 팀 6마리 모두 경험치 ({len(rows)}줄)')
        ok(page.locator('.exp-tag.bench').count() == 5, f'[{W}] 안 나간 5마리에 🪑응원')
        tags = {r.split('\n')[0].split()[0]: r for r in rows}
        exp = lambda t: int(t.split('+')[1].split()[0])
        ex = page.evaluate('''(() => { const P = MBB.Battle.POOL, per = MBB.Growth.expFor(2) * 3; return Math.round(per * P * 0.3); })()''')
        tot = sum(exp(r) for r in rows)
        ok(abs(tot - ex) <= 6, f'[{W}] 총 경험치 고정: 합 {tot} ≈ 한 마리 몫 × {page.evaluate("MBB.Battle.POOL")} × 연습 0.3 = {ex}')
        byname = {r.split('\n')[0]: exp(r) for r in rows}
        pika = [v for k, v in byname.items() if '피카츄' in k][0]; kame = [v for k, v in byname.items() if '거북왕' in k][0]
        ok(pika > kame, f'[{W}] 약한 피카츄(Lv10, 안 나감)가 센 거북왕(Lv30, 안 나감)보다 많이: {pika} > {kame}')
        ok(page.locator('.exp-tag.up').count() == 4, f'[{W}] 📈 따라잡기 표시 4마리 (Lv28·10·12·8)')
        fit = page.evaluate('''(() => { const r = document.querySelector('.result').getBoundingClientRect(); const rows = [...document.querySelectorAll('.exprow')].map((e) => e.getBoundingClientRect());
          return r.bottom <= innerHeight + 1 && rows.every((x) => x.bottom <= innerHeight + 1) && document.documentElement.scrollHeight <= innerHeight + 1; })()''')
        ok(fit, f'[{W}] 결과 화면이 한 화면에 들어감')
        page.screenshot(path=os.path.join(OUT, f'exp-{W}.png'))
        page.close()
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
