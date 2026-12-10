"""배틀 튀어 오르는 글자가 여러 개 동시에 떠도 겹치지 않는지 (2026-12-10). 서버 켠 뒤:  py game/tools/test-pop-ui.py [--shots]"""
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
OPP = '{ kind: "practice", n: "시험", sprite: "youngster", team: [{ id: 1, lv: 20, hpMul: 30 }], acc: [0.01, 0.02], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "grass" }'
OVERLAP = '''(() => { const r = [...document.querySelectorAll('.field .pop')].map((e) => e.getBoundingClientRect()); let n = 0;
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], b = r[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) n++; }
  const f = document.querySelector('.field').getBoundingClientRect();
  return { n: r.length, overlap: n, out: r.filter((x) => x.top < f.top - 1 || x.bottom > f.bottom + 1 || x.left < f.left - 1 || x.right > f.right + 1).length }; })()'''
with sync_playwright() as p:
    b = p.chromium.launch()
    for vw, vh in ((1024, 690), (1180, 820)):
        page = b.new_page(viewport={'width': vw, 'height': vh}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {6: {lv: 40, exp: 0}}, team: [6], dex: {6: {n: 1}}}))')
        page.reload(); page.wait_for_selector('.scene.home')
        page.evaluate(f'__T.go("battle", {{ opp: {OPP} }})'); page.wait_for_selector('.scene.battle .intro'); page.click('.start')
        page.wait_for_function('window.__battle && __battle.menu', timeout=30000)
        # 한 번의 공격에서 한꺼번에 뜰 수 있는 것들 (가장 긴 경우)
        page.evaluate('''(() => { const p = __battle.pop; p('💎 필살기 2배!!', 'finisher'); p('⏩ 먼저!', 'super'); p('🔁 등장 공격! 1.3배', 'super'); p('💫 기 모은 공격! 1.5배', 'super'); p('💎 메가 공격 1.3배', 'perfect'); })()''')
        time.sleep(0.45)
        r = page.evaluate(OVERLAP)
        ok(r['n'] == 5 and r['overlap'] == 0, f'[{vw}] 글자 5개 동시: 겹침 {r["overlap"]}')
        ok(r['out'] == 0, f'[{vw}] 모두 배틀 화면 안')
        if SHOTS: page.screenshot(path=os.path.join(OUT, f'pop-{vw}.png'))
        time.sleep(1.5)
        page.evaluate("__battle.pop('효과가 굉장해요!', 'super')")
        time.sleep(0.4)
        ok(page.evaluate("Math.round(document.querySelector('.field .pop').getBoundingClientRect().top - document.querySelector('.field').getBoundingClientRect().top)") < vh * 0.2, f'[{vw}] 다 사라진 뒤엔 다시 맨 위 줄부터')
        page.close()
    b.close()
print('오류:', errors if errors else '없음')
print('실패 ' + str(len(fails)) if fails else 'OK')
sys.exit(1 if fails or errors else 0)
