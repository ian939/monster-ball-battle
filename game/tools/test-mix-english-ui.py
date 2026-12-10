"""🌈 골고루 퀴즈: 영어가 한 문제 걸러 한 번 (10문제 중 5) — 2026-12-10. 서버 켠 뒤:  py game/tools/test-mix-english-ui.py"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
fails = []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)
def run(page, keys):
    page.evaluate('''(ks) => { const S = __T.S(); S.quiz = null; S.settings.quizRotate = false; const Q = MBB.Quiz.state(S); ks.forEach((k) => MBB.Quiz.place(Q, k, 3, "x")); __T.save(); __T.go("quiz"); }''', keys)
    page.wait_for_selector('text=🌈 골고루 퀴즈'); page.click('text=🌈 골고루 퀴즈')
    got = []
    for _ in range(10):
        page.wait_for_function('window.__quiz && __quiz.q && !__quiz.done', timeout=10000)
        got.append(page.evaluate('__quiz.q.subj'))
        page.evaluate('__quiz.choose(__quiz.q.answer)'); time.sleep(0.05)
        page.evaluate('(() => { const n = __quiz.next; window.__quiz = null; n(); })()')
    return got
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, settings: {quizRotate: false}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    g = run(page, ['hangul', 'math', 'english', 'science'])
    ok(g.count('english') == 5 and all(g[i] == 'english' for i in range(0, 10, 2)), f'4과목: 영어 5/10, 한 문제 걸러 ({g})')
    ok(set(g) == {'hangul', 'math', 'english', 'science'}, '다른 과목도 다 나옴')
    g = run(page, ['hangul', 'math'])
    ok('english' not in g and g.count('hangul') == 5, f'영어 실력 알아보기 전이면 영어 없이 골고루 ({g})')
    b.close()
print('실패 ' + str(len(fails)) if fails else 'OK')
sys.exit(1 if fails else 0)
