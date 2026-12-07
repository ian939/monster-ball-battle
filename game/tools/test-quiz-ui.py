"""퀴즈 화면 시험. 서버 켠 뒤:  py game/tools/test-quiz-ui.py [--shots]"""
import sys, os, time, json
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test')
SHOTS = '--shots' in sys.argv
OUT = os.path.join(os.path.dirname(__file__), 'shots')
fails, errors = [], []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)
def shot(page, n):
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'q-{n}.png'))

def run_test(page, knows):
    """실력 알아보기: knows 단계까지는 맞히고, 그 위는 모르겠어요"""
    for _ in range(40):
        page.wait_for_function('window.__quiz && (window.__quiz.q || window.__quiz.placed)')
        if page.evaluate('!!__quiz.placed'): return True
        lv, ans = page.evaluate('[__quiz.q.level, __quiz.q.answer]')
        page.evaluate(f'(() => {{ const z = __quiz; window.__quiz = null; z.choose({ans if lv <= knows else -1}); }})()')
    return False

def play_round(page, right=True, shot_svg=False):
    for i in range(10):
        page.wait_for_function('window.__quiz && (window.__quiz.q || window.__quiz.end)')
        if page.evaluate('!!__quiz.end'): break
        q = page.evaluate('__quiz.q')
        if shot_svg and (q.get('svg') or q.get('choiceSvg')): shot(page, 'svg-question'); shot_svg = False
        a = q['answer'] if right else (q['answer'] + 1) % len(q['choices'])
        page.evaluate(f'__quiz.choose({a})')
        if i == 0:
            ok(page.locator('.scene.quiz .res').count() == 0, '문제 푸는 동안 코인 숨김')
            shot(page, 'feedback')
        page.evaluate('(() => { const n = __quiz.next; window.__quiz = null; n(); })()')
    page.wait_for_function('window.__quiz && window.__quiz.end')
    return page.evaluate('__quiz.end')

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, settings: {quizRotate: false, quizRounds: 3}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.click('.c-quiz'); page.wait_for_selector('.scene.quiz')
    shot(page, 'menu')
    ok(page.locator('.qz-subj').count() == 4, '과목 4개')
    page.locator('.qz-subj').first.click()
    page.click('text=시작!')
    shot(page, 'test')
    ok(run_test(page, 3), '실력 알아보기 끝')
    base = page.evaluate('__T.S().quiz.subj.hangul.base')
    ok(base == 3, f'3단계까지 아는 아이 → 기준 3 ({base})')
    shot(page, 'placed')
    page.click('text=퀴즈 하러 가기 ▶')
    page.locator('.qz-subj').first.click()
    page.click('.qz-lv >> nth=0')
    c0 = page.evaluate('__T.S().coins')
    end = play_round(page, True)
    shot(page, 'end')
    got = page.evaluate('__T.S().coins') - c0
    ok(end['c'] == 10 and got == 7, f'10개 다 맞힘 → 코인 7 (판 4 + 레벨 통과 3) = {got}')
    ok(end['stamps'] == 10 and page.evaluate('__T.S().quiz.stamps.hangul') == 10, '스탬프 10개')
    ok(page.evaluate('__T.S().quiz.subj.hangul.open') == 2, '레벨 2 열림')
    # 수학: 실력 알아보기 후 그림 문제 화면
    page.evaluate('__T.go("quiz")'); page.wait_for_selector('.qz-subj')
    page.locator('.qz-subj').nth(1).click(); page.click('text=시작!')
    run_test(page, 4)
    page.click('text=퀴즈 하러 가기 ▶')
    page.locator('.qz-subj').nth(1).click(); page.click('.qz-lv >> nth=0')
    end2 = play_round(page, False, shot_svg=True)
    ok(end2['c'] == 0 and end2['coins'] == 1, '다 틀려도 끝까지 풀면 1코인')
    ok(len(page.evaluate('__T.S().quiz.wrong')) >= 5, '틀린 문제가 모임')
    # 하루 3판: 앞에서 2판 했으니 한 판 더 받고, 그다음은 연습판
    page.evaluate('__T.go("quiz")'); page.wait_for_selector('.qz-subj'); page.locator('.qz-subj').first.click(); page.click('.qz-lv >> nth=0')
    e3 = play_round(page, True)
    ok(e3['coins'] == 4 and not e3['practice'], '3번째 판 = 4코인')
    page.click('text=한 판 더!')
    e4 = play_round(page, True)
    ok(e4['coins'] == 0 and e4['practice'], '4번째 판 = 연습판 (코인 없음)')
    shot(page, 'practice')
    # 스탬프판
    page.evaluate('__T.go("quiz")'); page.wait_for_selector('.qz-subj'); page.click('text=⭐ 스탬프판')
    page.wait_for_selector('.qz-board'); shot(page, 'board')
    ok(page.evaluate('MBB.Quiz.board(__T.S().quiz, "hangul").boards') == 1, '한글 별 30개 = 스탬프판 한 장 완성')
    page.click('text=돌아가기'); page.locator('.qz-subj').first.click(); page.click('.qz-lv >> nth=0'); play_round(page, True)
    page.click('text=🎰 뽑으러 가기'); page.wait_for_selector('.scene.catch')
    ok(True, '결과에서 뽑기로 이동')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
