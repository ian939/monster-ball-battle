"""퀴즈 돌아가며 하기 화면. 서버 켠 뒤:  py game/tools/test-quiz-rotate.py [--shots]"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test')
OUT = os.path.join(os.path.dirname(__file__), 'shots')
fails, errors = [], []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)
KEYS = ['hangul', 'math', 'english', 'science']
def round_of(page, i):
    page.evaluate('__T.go("quiz")'); page.wait_for_selector('.qz-subj')
    page.locator('.qz-subj').nth(i).click(); page.locator('.qz-lv').nth(0).click()
    for _ in range(10):
        page.wait_for_function('window.__quiz && (window.__quiz.q || window.__quiz.end)')
        if page.evaluate('!!__quiz.end'): break
        page.evaluate('__quiz.choose(__quiz.q.answer)')
        page.evaluate('(() => { const n = __quiz.next; window.__quiz = null; n(); })()')
    page.wait_for_function('window.__quiz && window.__quiz.end')
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={'width': 1024, 'height': 690}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, settings: {quizRounds: 0}}))'); page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('(() => { const Q = MBB.Quiz.state(__T.S()); ["hangul","math","english","science"].forEach((k) => MBB.Quiz.place(Q, k, 3, "x")); __T.save(); })()')
    round_of(page, 0)
    ok(page.locator('text=다음 과목').count() == 1 and page.locator('text=한 판 더!').count() == 0, '한글 끝 → "다음 과목" 버튼 (한 판 더 없음)')
    page.screenshot(path=os.path.join(OUT, 'rot-end.png'))
    page.evaluate('__T.go("quiz")'); page.wait_for_selector('.qz-subj')
    ok('했어요' in page.locator('.qz-subj').nth(0).inner_text() and page.locator('.qz-cycle .on').count() == 1, '한글 카드 잠김 + 이번 바퀴 ✅ 1개')
    page.screenshot(path=os.path.join(OUT, 'rot-menu.png'))
    page.locator('.qz-subj').nth(0).click(); time.sleep(0.3)
    ok(page.locator('.qz-levels').count() == 0 and page.locator('.toast').count() >= 1, '잠긴 한글을 누르면 안내만 (레벨 화면 안 열림)')
    for i in [1, 2, 3]: round_of(page, i)
    page.evaluate('__T.go("quiz")'); page.wait_for_selector('.qz-subj')
    ok(page.locator('.qz-subj.done').count() == 0 and page.evaluate('__T.S().quiz.cycle.length') == 0, '네 과목 다 하면 다시 다 열림')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
