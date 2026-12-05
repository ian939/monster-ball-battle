"""배틀 소개(규칙·팁)·진 결과 창이 iPad 화면 안에 다 보이는지.  py game/tools/test-intro-fit.py"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
OUT = os.path.join(os.path.dirname(__file__), 'shots')
OVER = '''(sel) => { const box = document.querySelector(sel); if (!box) return -1; const b = box.getBoundingClientRect(); let m = 0;
  box.querySelectorAll('*').forEach((e) => { const r = e.getBoundingClientRect(); if (!r.height || getComputedStyle(e).visibility === 'hidden') return;
    m = Math.max(m, r.bottom - Math.min(b.bottom, innerHeight), r.right - Math.min(b.right, innerWidth)); });
  return Math.round(Math.max(m, box.scrollHeight - box.clientHeight)); }'''
STATE = '''(() => { if (window.__battle && window.__battle.result) return 'result'; if (window.__arrows) return 'arrows';
  if (document.querySelector('.swaps')) return 'swap'; if (window.__battle && window.__battle.menu) return 'menu'; return 'wait'; })()'''
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, hh in [(1024, 690), (1080, 740), (1180, 740), (1180, 820)]:
        page = b.new_page(viewport={'width': w, 'height': hh}, has_touch=True)
        page.goto(URL)
        # 7관 관장(규칙 있음)에게 이미 2번 짐 → 소개에 규칙 + 팁, 팀 3마리
        page.evaluate('''localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {25: {lv: 8, exp: 0}, 4: {lv: 8, exp: 0}, 7: {lv: 8, exp: 0}}, team: [25, 4, 7], dex: {25: {n: 1}},
          prog: {badges: 6, gymStep: 1, league: {cls: "normal", rank: 3200, wins: 0}, master: 0, champion: false, defenses: 0, losses: {"gym6-leader": 2}}, stats: {battles: 2, wins: 0, perfect: 0, lastAcc: 0.4}}))''')
        page.reload(); page.wait_for_selector('.scene.home')
        page.evaluate('__T.go("adventure")'); page.wait_for_selector('.scene.adventure')
        o0 = page.evaluate(OVER, '.oppcard')
        page.evaluate('__adv.start()'); page.wait_for_selector('.scene.battle .intro'); time.sleep(0.3)
        o1 = page.evaluate(OVER, '.dock')
        page.screenshot(path=os.path.join(OUT, f'intro-{w}x{hh}.png'))
        page.click('.start')
        for _ in range(3000):
            st = page.evaluate(STATE)
            if st == 'result': break
            if st == 'arrows':
                page.wait_for_function('document.querySelector(".dpad.on")', timeout=10000)
                page.evaluate('(() => { const a = __arrows; a.seq.forEach((d) => a.press(d === "U" ? "D" : "U")); })()')
            elif st == 'menu':
                page.evaluate('setTimeout(() => __battle.menu.pick(0), 0)'); page.wait_for_function('!window.__battle || !__battle.menu', timeout=5000)
            elif st == 'swap':
                page.evaluate("(() => { const b = [...document.querySelectorAll('.swapbtn')].find(x => !x.classList.contains('off')); b && b.click(); })()")
            time.sleep(0.03)
        time.sleep(0.4)
        o2 = page.evaluate(OVER, '.result')
        page.screenshot(path=os.path.join(OUT, f'loseres-{w}x{hh}.png'))
        print(f'{w}x{hh} 모험 카드 {o0}px · 소개 {o1}px · 진 결과 {o2}px')
        if max(o0, o1, o2) > 2: bad.append(f'{w}x{hh}')
        page.close()
    b.close()
print('실패: ' + ', '.join(bad) if bad else 'OK')
sys.exit(1 if bad else 0)
