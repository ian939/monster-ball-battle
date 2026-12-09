"""📖 한글 글 읽기 문제(2026-12-09 추가)가 전부 iPad 한 화면에 들어가는지 — 문제 화면·틀렸을 때 피드백 화면 둘 다.
    py game/tools/test-read-fit.py   (서버 8765)"""
import sys, os, re, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test')
OUT = os.path.join(os.path.dirname(__file__), 'shots')
src = open(os.path.join(os.path.dirname(__file__), 'test-quiz-fit.py'), encoding='utf-8').read()
FIT = re.search(r"FIT = '''(.*?)'''", src, re.S).group(1)
SIZES = [(1024, 690), (1180, 740)]
bad, checked = [], 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for (w, hgt) in SIZES:
        page = b.new_page(viewport={'width': w, 'height': hgt}, has_touch=True)
        page.goto(URL)
        page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, settings: {quizRotate: false, quizRounds: 0}}))')
        page.reload(); page.wait_for_selector('.scene.home')
        ids = page.evaluate('(() => { window.__ALL = QUIZ.hangul.slice(); return __ALL.filter((q) => q.tag === "글 읽기" && q.level >= 3).map((q) => q.id); })()')
        # 한 문제씩: QUIZ.hangul 을 그 문제 하나(3단계로)만 남겨 두고 낸다
        setq = lambda i: page.evaluate(f'(() => {{ const q = __ALL.find((x) => x.id === "{ids[i]}"); QUIZ.hangul = [Object.assign({{}}, q, {{ level: 3 }})]; }})()')
        i = 0
        while i < len(ids):
            page.evaluate('''(() => { const S = __T.S(); S.quiz = null; const Q = MBB.Quiz.state(S); MBB.Quiz.place(Q, "hangul", 3, "x"); Q.wrong = []; __T.save(); __T.go("quiz"); })()''')
            page.wait_for_selector('.qz-subj'); page.locator('.qz-subj').nth(0).click()
            setq(i); page.locator('.qz-lv').nth(0).click()
            for _ in range(10):
                if i >= len(ids): break
                page.wait_for_function('window.__quiz && (window.__quiz.q || window.__quiz.end)')
                if page.evaluate('!!__quiz.end'): break
                time.sleep(0.05)
                q = page.evaluate('__quiz.q')
                o1 = page.evaluate(FIT)
                page.evaluate('__quiz.choose((__quiz.q.answer + 1) % __quiz.q.choices.length)'); time.sleep(0.05)
                o2 = page.evaluate(FIT)
                checked += 1
                if q['id'] != ids[i]: bad.append(f'{w} 다른 문제가 나옴 {q["id"]} != {ids[i]}')
                if o1 > 2 or o2 > 2:
                    bad.append(f'{w}x{hgt} {q["id"]} 문제 +{o1}px 피드백 +{o2}px')
                    page.screenshot(path=os.path.join(OUT, f'readfit-{q["id"]}-{w}.png'))
                i += 1
                if i >= len(ids): break
                setq(i)
                page.evaluate('(() => { const n = __quiz.next; window.__quiz = null; n(); })()')
        page.close()
    b.close()
print(f'글 읽기 문제 {checked}번 확인')
print('\n'.join(bad[:40]) if bad else 'OK — 모두 한 화면에 들어감')
sys.exit(1 if bad else 0)
