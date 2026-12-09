# 💢 입힌 데미지 숫자 (2026-12-08 사용자 요청): py game/tools/test-dmg-ui.py (서버 8765)
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
OUT = os.path.join(os.path.dirname(__file__), 'shots'); os.makedirs(OUT, exist_ok=True)
fails, errors = [], []
def ok(c, m):
    if not c: fails.append(m)
    print(('✓ ' if c else '✗ ') + m)
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1180, 820), (1024, 690)]:
        page = b.new_page(viewport={'width': W, 'height': H}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {7: {lv: 30, exp: 0}}, team: [7], dex: {7: {n: 1}}}))')
        page.reload(); page.wait_for_selector('.scene.home')
        # 꼬부기 누르기(노말)만 → 퀴즈 없음. 상대 파이리 (HP 많이)
        page.evaluate('''(() => { MBB.MONS[7].mv = [[34, 1]]; MBB.SPEED = 3;
          __T.go("battle", { opp: { kind: "practice", n: "시험", sprite: "youngster", team: [{ id: 4, lv: 10, hpMul: 30 }], acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "normal" } }); })()''')
        page.wait_for_selector('.start'); page.click('.start')
        page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
        page.evaluate('(() => { const t = MBB.Battle.turn; MBB.Battle.turn = (B, a) => { const ev = t(B, a); window.__ev = ev; return ev; }; })()')
        page.evaluate('__battle.menu.pick(0)')
        page.wait_for_selector('.dmgpop', timeout=20000)
        hits = page.evaluate('__ev.filter((e) => e.t === "hit")')
        first = page.locator('.dmgpop').first.inner_text()
        ok(first == f'-{hits[0]["dmg"]}', f'[{W}] 첫 공격 데미지 숫자 {first} = {hits[0]["dmg"]}')
        near = page.evaluate('''(() => { const d = document.querySelector('.dmgpop').getBoundingClientRect(), f = document.querySelector('.bspr.foe').getBoundingClientRect(), m = document.querySelector('.bspr.me').getBoundingClientRect();
          const cx = d.left + d.width / 2, dist = (r) => Math.abs(cx - (r.left + r.width / 2)); return { foe: dist(f), me: dist(m) }; })()''')
        tgt = 'foe' if hits[0]['side'] == 'p' else 'me'
        ok(near[tgt] < near['me' if tgt == 'foe' else 'foe'], f'[{W}] 숫자가 맞은 쪽({tgt}) 위에 {near}')
        page.wait_for_function('document.querySelector(".foe-box .hpnum").textContent === __battle.B.e[0].hp + " / " + __battle.B.e[0].max', timeout=10000)
        ok(True, f'[{W}] 상대 HP 숫자: {page.locator(".foe-box .hpnum").inner_text()}')
        page.screenshot(path=os.path.join(OUT, f'dmg-{W}.png'))
        if len(hits) > 1:
            page.wait_for_function(f'[...document.querySelectorAll(".dmgpop")].some((e) => e.textContent === "-{hits[1]["dmg"]}")', timeout=20000)
            ok(True, f'[{W}] 두 번째 공격(상대)도 -{hits[1]["dmg"]}')
        page.close()
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
