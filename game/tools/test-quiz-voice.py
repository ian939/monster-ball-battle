"""영어 퀴즈 소리: 🔊 버튼·자동 읽기·파일 404 없음. 서버 켠 뒤:  py game/tools/test-quiz-voice.py [--shots]"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test')
OUT = os.path.join(os.path.dirname(__file__), 'shots')
fails, bad, got = [], [], []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    page = b.new_page(viewport={'width': 1024, 'height': 690}, has_touch=True)
    page.on('response', lambda r: ('voice/quiz' in r.url) and (got.append(r.url) if r.status < 400 else bad.append(r.url)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, settings: {quizRotate: false}}))'); page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('(() => { const S = __T.S(); const Q = MBB.Quiz.state(S); MBB.Quiz.place(Q, "english", 3, "x"); Q.subj.english.open = 3; __T.save(); __T.go("quiz"); })()')
    page.wait_for_selector('.qz-subj'); page.locator('.qz-subj').nth(2).click(); page.locator('.qz-lv').nth(0).click()
    seen_say = 0
    for i in range(10):
        page.wait_for_function('window.__quiz && (window.__quiz.q || window.__quiz.end)')
        if page.evaluate('!!__quiz.end'): break
        ok(page.evaluate('!!__quiz.voice') and page.locator('.qz-sayq').count() == 1, f'{i + 1}번 문제: 🔊 다시 듣기')
        n = page.locator('.qz-say').count(); seen_say += n
        if n and seen_say == n: page.screenshot(path=os.path.join(OUT, 'qv-question.png'))
        if n: page.locator('.qz-say').first.click(); time.sleep(0.3)
        ok(page.evaluate('!__quiz.q || !document.querySelector(".qz-opt.right")'), '🔊 를 눌러도 답이 골라지지 않음')
        page.evaluate('__quiz.choose(__quiz.q.answer)'); time.sleep(0.6)
        page.evaluate('(() => { const n = __quiz.next; window.__quiz = null; n(); })()')
    ok(seen_say > 0, f'보기 🔊 버튼 나옴 ({seen_say}개)')
    ok(len(got) > 5 and not bad, f'소리 파일 불러옴 {len(got)}개, 404 {len(bad)}개 {bad[:2]}')
    # 다른 과목엔 소리 버튼 없음
    page.evaluate('(() => { const S = __T.S(); MBB.Quiz.place(MBB.Quiz.state(S), "math", 3, "x"); __T.save(); __T.go("quiz"); })()')
    page.wait_for_selector('.qz-subj'); page.locator('.qz-subj').nth(1).click(); page.locator('.qz-lv').nth(0).click()
    page.wait_for_function('window.__quiz && window.__quiz.q')
    ok(page.locator('.qz-sayq, .qz-say').count() == 0, '수학엔 소리 버튼 없음')
    b.close()
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
