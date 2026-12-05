"""배틀 조작 칸(기술 버튼·화살표 칸·십자 버튼)이 아래 칸 밖으로 안 넘치는지 — iPad 크기 4가지.  py game/tools/test-battle-fit.py"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test')
OUT = os.path.join(os.path.dirname(__file__), 'shots')
OVER = '''(() => { const d = document.querySelector('.dock').getBoundingClientRect(); let m = 0, who = '';
  document.querySelectorAll('.dock .dk, .dock .tile, .dock .hintbtn, .dock .anote, .dock .mvbtn, .dock .side .btn, .dock .gauge').forEach((e) => {
    const r = e.getBoundingClientRect(); const o = Math.max(r.bottom - d.bottom, r.right - d.right, r.bottom - innerHeight);
    if (o > m) { m = o; who = e.className; } });
  return [Math.round(m), who]; })()'''
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, hh in [(1180, 740), (1080, 740), (1024, 690), (1180, 820)]:
        page = b.new_page(viewport={'width': w, 'height': hh}, has_touch=True)
        page.goto(URL)
        page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {6: {lv: 50, exp: 0}, 4: {lv: 50, exp: 0}}, team: [6, 4], dex: {6: {n: 1}}}))')
        page.reload(); page.wait_for_selector('.scene.home')
        page.evaluate('''__T.go("battle", { opp: { kind: "practice", n: "시험", sprite: "youngster", team: [{ id: 74, lv: 20, hpMul: 5 }], acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "rock" } })''')
        page.wait_for_selector('.start'); page.click('.start')
        page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
        o1 = page.evaluate(OVER)
        n = page.evaluate('__battle.menu.moves.length')
        page.evaluate(f'setTimeout(() => __battle.menu.pick({n - 1}), 0)')
        page.wait_for_function('window.__arrows && document.querySelector(".dpad.on")', timeout=15000)
        o2 = page.evaluate(OVER)
        page.screenshot(path=os.path.join(OUT, f'bfit-{w}x{hh}.png'))
        print(f'{w}x{hh} 메뉴 넘침 {o1[0]}px · 화살표 넘침 {o2[0]}px {o2[1] if o2[0] > 1 else ""}')
        if o1[0] > 1 or o2[0] > 1: bad.append(f'{w}x{hh}')
        page.close()
    b.close()
print('실패: ' + ', '.join(bad) if bad else 'OK')
sys.exit(1 if bad else 0)
