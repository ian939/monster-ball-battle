"""관장을 이기면 퀴즈 한 판을 끝낼 때까지 배틀 잠금. 서버 켠 뒤:  py game/tools/test-quiz-gate-ui.py [--shots]"""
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
def shot(page, n):
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'gate-{n}.png'))

def win_leader(page):
    page.evaluate('__adv.start()'); page.wait_for_selector('.scene.battle .intro'); page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
    page.evaluate('__battle.B.e.forEach((m) => (m.hp = 1))')
    for _ in range(20):
        page.wait_for_function('window.__battle && (__battle.menu || __battle.result)', timeout=30000)
        if page.evaluate('!!__battle.result'): break
        page.evaluate('__battle.menu.pick(0)'); page.wait_for_function('!__battle.menu', timeout=5000)
    return page.evaluate('__battle.result')

def quiz_round(page):
    """한글 레벨 1 한 판을 끝까지"""
    page.wait_for_selector('.qz-subj')
    page.locator('.qz-subj').first.click(); page.locator('.qz-lv').first.click()
    for _ in range(12):
        page.wait_for_function('window.__quiz && (__quiz.q || __quiz.end)', timeout=10000)
        if page.evaluate('!!__quiz.end'): return page.evaluate('__quiz.end')
        page.evaluate('__quiz.choose(__quiz.q.answer)')
        page.evaluate('(() => { const n = __quiz.next; window.__quiz = null; n(); })()')

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    # 1관 관장 차례, 한글은 실력 알아보기를 이미 함
    page.evaluate('''localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {6: {lv: 50, exp: 0}}, team: [6], dex: {6: {n: 1}},
      prog: {badges: 0, gymStep: 1, league: {cls: "normal", rank: 3200, wins: 0}, master: 0, champion: false, defenses: 0}}))''')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('(() => { const S = __T.S(); MBB.Quiz.place(MBB.Quiz.state(S), "hangul", 3, "x"); S.settings.quizRotate = false; __T.save(); })()')
    page.evaluate('__T.go("adventure")'); page.wait_for_selector('.scene.adventure')
    ok(page.locator('.gatebox').count() == 0, '처음엔 잠금 없음')
    r = win_leader(page)
    ok(r['win'] and r['pr'].get('badge') == 0 and r['pr'].get('quizGate'), '관장을 이기면 배지 + 잠금')
    ok(page.locator('.result-wrap .promo:has-text("퀴즈를 한 판")').count() == 1, '결과 창에 "퀴즈를 한 판 해요" 안내')
    shot(page, 'result')
    page.evaluate('__battle.result.next()')
    page.wait_for_selector('.scene.adventure')
    ok(page.locator('.gatebox').count() == 1 and page.locator('.oppcard .btn:has-text("도전")').count() == 0 and page.locator('.oppcard .btn:has-text("연습")').count() == 0, '모험: 도전·연습 버튼 대신 🔒 퀴즈 하러 가기')
    shot(page, 'adventure')
    # 다른 길로 배틀에 들어가도 막힘
    page.evaluate('__T.go("battle", { opp: MBB.Progress.practiceOpponent(__T.S(), MBB.Store.rng("a")) })')
    page.wait_for_function('window.__battle && __battle.gated')
    ok(page.locator('.start').count() == 0 and page.locator('.intro.allfaint .btn:has-text("퀴즈")').count() == 1, '배틀 화면에서도 막힘 (연습 배틀 포함)')
    # 퀴즈 한 판 끝내면 풀림
    page.click('.intro.allfaint .btn:has-text("퀴즈")')
    end = quiz_round(page)
    ok(end and end.get('unlocked') and page.locator('.qz-clear:has-text("배틀이 다시 열렸어요")').count() == 1, '퀴즈 한 판 끝 → 🔓 배틀이 다시 열림')
    shot(page, 'quiz-end')
    page.click('.btn:has-text("모험 가기")'); page.wait_for_selector('.scene.adventure')
    ok(page.locator('.gatebox').count() == 0 and page.locator('.oppcard .btn:has-text("도전")').count() == 1, '모험: 다시 도전할 수 있음')
    # 부모 모드: 끄면 잠기지 않음
    page.evaluate('(() => { const S = __T.S(); S.settings.quizGate = false; S.prog.gymStep = 1; __T.save(); __T.go("adventure"); })()'); page.wait_for_selector('.scene.adventure')
    r = win_leader(page)
    ok(r['win'] and not page.evaluate('__T.S().quizGate'), '부모 모드에서 끄면 잠기지 않음')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
