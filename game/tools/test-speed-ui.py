"""먼저 공격 표시 + 선제 기술. 서버 켠 뒤:  py game/tools/test-speed-ui.py [--shots]"""
import sys, os, time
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
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    # 꼬부기 Lv10 (느림) vs 쥬피썬더 Lv40 (빠름, 선제 기술 없음). 꼬부기에게 전광석화를 쥐여 줌
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {7: {lv: 10, exp: 0}}, team: [7], dex: {7: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('''(() => { const QA = +Object.keys(MBB.MOVES).find((m) => MBB.MOVES[m].n === "전광석화"); MBB.MONS[7].mv[0] = [QA, 1];
      __T.go("battle", { opp: { kind: "practice", n: "시험", sprite: "youngster", team: [{ id: 135, lv: 40, hpMul: 4 }], acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "normal" } }); })()''')
    page.wait_for_selector('.start'); page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
    ok(page.locator('.foe-box .fasttag').count() == 1 and page.locator('.me-box .fasttag').count() == 0, '빠른 상대 HP 상자에 ⚡빠름')
    ok('상대가 더 빨라요' in page.locator('.bmsg').inner_text() and '⏩' in page.locator('.bmsg').inner_text(), '"상대가 더 빨라요. ⏩ 기술은 먼저" 안내')
    ok(page.locator('.mvbtn .priotag.fast').count() == 1, '전광석화 버튼에 ⏩ 먼저')
    page.screenshot(path=os.path.join(OUT, 'spd-menu.png'))
    idx = page.evaluate('__battle.menu.moves.findIndex((m) => MBB.MOVES[m].n === "전광석화")')
    page.evaluate(f'setTimeout(() => __battle.menu.pick({idx}), 0)')
    page.wait_for_function('window.__arrows && document.querySelector(".dpad.on")', timeout=15000)
    # 한 차례의 사건 목록을 가로채 첫 공격이 누구 것인지 본다 (결과는 한 번에 계산되고 화면이 차례로 보여 줌)
    page.evaluate('(() => { const t = MBB.Battle.turn; MBB.Battle.turn = (B, a) => { const ev = t(B, a); window.__ev = ev; return ev; }; })()')
    page.evaluate('(() => { const a = __arrows; a.seq.forEach((d) => a.press(d)); })()')
    page.wait_for_function('window.__ev', timeout=15000)
    ok(page.evaluate('__ev.filter((e) => e.t === "hit")[0].side') == 'p', '전광석화로 느린 꼬부기가 먼저 침')
    page.wait_for_function('document.querySelector(".bmsg").textContent.includes("선제")', timeout=15000)
    ok(True, '"⏩ 선제 기술" 안내')
    page.screenshot(path=os.path.join(OUT, 'spd-first.png'))
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
