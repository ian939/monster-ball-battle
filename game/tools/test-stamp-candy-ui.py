"""🍬 스탬프판 완성 = 사탕 30개 (2026-12-10). 서버 켠 뒤:  py game/tools/test-stamp-candy-ui.py [--shots]"""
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
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={'width': 1024, 'height': 690}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, candy: 2, settings: {quizRotate: false}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    # 영어 스탬프 29개, 이미 받은 판 없음
    page.evaluate('(() => { const S = __T.S(); const Q = MBB.Quiz.state(S); MBB.Quiz.place(Q, "english", 3, "x"); Q.stamps.english = 29; Q.paid = {}; __T.save(); __T.go("quiz"); })()')
    page.wait_for_selector('text=⭐ 스탬프판'); page.click('text=⭐ 스탬프판')
    t = page.inner_text('.qz-board')
    ok('🍬 사탕 30개' in t and '🍬까지 1개' in t, '스탬프판에 "다 채우면 🍬 30개" · 영어 "🍬까지 1개"')
    if SHOTS: page.screenshot(path=os.path.join(OUT, 'stamp-board.png'))
    page.click('text=돌아가기'); page.wait_for_selector('.qz-subj')
    page.locator('.qz-subj').nth(2).click(); page.locator('.qz-lv').nth(0).click()
    page.wait_for_function('window.__quiz && __quiz.q')
    page.evaluate('__quiz.choose(__quiz.q.answer)')
    time.sleep(0.4)
    st = page.evaluate('(() => { const S = __T.S(); return { candy: S.candy, paid: S.quiz.paid.english, toast: [...document.querySelectorAll(".toast")].map((e) => e.textContent).join("|") }; })()')
    ok(st['candy'] == 32 and st['paid'] == 1, f'30번째 ⭐ → 사탕 2 → {st["candy"]}')
    ok('영어 스탬프판 완성' in st['toast'] and '30개' in st['toast'], f'축하 알림 ({st["toast"]})')
    if SHOTS: page.screenshot(path=os.path.join(OUT, 'stamp-gift.png'))
    page.evaluate('(() => { const n = __quiz.next; window.__quiz = null; n(); })()')
    page.wait_for_function('window.__quiz && __quiz.q'); page.evaluate('__quiz.choose(__quiz.q.answer)'); time.sleep(0.3)
    ok(page.evaluate('__T.S().candy') == 32, '31번째는 그대로 (다음 판은 60개째)')
    b.close()
print('오류:', errors if errors else '없음')
print('실패 ' + str(len(fails)) if fails else 'OK')
sys.exit(1 if fails or errors else 0)
