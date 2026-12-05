"""부모 모드 시험. 서버 켠 뒤:  py game/tools/test-parent-ui.py [--shots]"""
import sys, os, time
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
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'p-{n}.png'))
def confirm(page, word):
    page.wait_for_selector('.modal .reset-in')
    page.fill('.modal .reset-in', word)
    page.click('.modal .btn:has-text("실행")')

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('''localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, coins: 5, mons: {25: {lv: 9, exp: 0}}, team: [25], dex: {25: {n: 1, first: "2026-12-01"}},
      prog: {badges: 3, gymStep: 0, league: {cls: "normal", rank: 3200, wins: 0}, master: 0, champion: false, defenses: 0},
      quiz: {subj: {hangul: {base: 3, open: 2, cleared: {1: "x"}, best: {}, c: 18, n: 20}}, stamps: {hangul: 18}, history: [{d: "2026-12-06", subj: "hangul", lv: 1, c: 9, n: 10, coins: 3}]},
      log: [{date: "2026-12-06", kind: "super", id: 4}]}))''')
    page.reload(); page.wait_for_selector('.scene.home')
    # 들어가기
    page.click('text=🔒 부모')
    page.wait_for_selector('.modal .gate-in')
    page.fill('.modal .gate-in', '1'); page.click('.modal .btn:has-text("확인")')
    ok(page.locator('.scene.parent').count() == 0 and page.locator('.modal .gate-in').count() == 1, '곱셈을 틀리면 못 들어감')
    page.fill('.modal .gate-in', str(page.evaluate('__gate.answer'))); page.click('.modal .btn:has-text("확인")')
    page.wait_for_selector('.scene.parent')
    ok(True, '곱셈 맞히면 부모 모드')
    # ① 기록
    txt = page.locator('.parent-body').inner_text()
    ok('꽃봉오리' in txt and '90%' in txt and '9/10' in txt and '슈퍼볼 → 파이리' in txt, '기록: 과목 실력·정답률·최근 퀴즈·최근 뽑기')
    shot(page, 'rec')
    # ② 코인
    page.evaluate('__parent.tab("coin")'); shot(page, 'coin')
    page.click('text=코인 +3'); ok(page.evaluate('__T.S().coins') == 8, '코인 +3')
    page.click('.parent-body button:has-text("2판")'); ok(page.evaluate('__T.S().settings.quizRounds') == 2, '하루 코인 판 2판')
    # ③ 설정
    page.evaluate('__parent.tab("set")'); shot(page, 'set')
    page.click('text=🔇 끄기'); ok(page.evaluate('__T.S().settings.sound') is False, '소리 끄기')
    page.click('text=🔊 켜기')
    page.click('.parent-body button:has-text("리그(노멀)")'); confirm(page, '아무거나')
    ok(page.evaluate('__T.S().prog.badges') == 3, '"바꾸기"가 아니면 진행 위치 안 바뀜')
    page.fill('.modal .reset-in', '바꾸기'); page.click('.modal .btn:has-text("실행")')
    ok(page.evaluate('__T.S().prog.badges') == 8, '"바꾸기" 쓰면 리그로')
    # ④ 놀이 시간
    page.evaluate('__parent.tab("time")'); shot(page, 'time')
    page.click('.parent-body button:has-text("20분")'); ok(page.evaluate('__T.S().settings.dailyMin') == 20, '놀이 시간 20분')
    # ⑤ 초기화
    page.evaluate('__parent.tab("data")'); shot(page, 'data')
    page.click('.parent-body button:text-is("한글")'); confirm(page, '초기화')
    ok(page.evaluate('__T.S().quiz.subj.hangul.base') is None and page.evaluate('__T.S().quiz.stamps.hangul') == 18, '한글 실력만 초기화 (스탬프는 그대로)')
    page.click('text=게임 진행만 처음으로'); confirm(page, '초기화')
    ok(page.evaluate('__T.S().prog.badges') == 0 and page.evaluate('Object.keys(__T.S().mons).length') == 1, '게임 진행만 초기화 (포켓몬 그대로)')
    page.click('text=내보내기'); ok(len(page.input_value('.code')) > 100, '백업 내보내기')
    # 놀이 시간 끝
    page.evaluate('(() => { const S = __T.S(); S.play = { day: MBB.Store.today(), sec: 20 * 60, extra: 0 }; __T.save(); __T.go("home"); })()')
    page.wait_for_selector('.scene.timeup'); shot(page, 'timeup')
    ok(page.locator('.scene.home').count() == 0, '시간이 다 되면 "오늘은 여기까지!"')
    page.evaluate('__T.go("quiz")'); ok(page.locator('.scene.timeup').count() == 1, '다른 화면도 막힘')
    page.click('.tu-card >> text=🔒 부모'); page.fill('.modal .gate-in', str(page.evaluate('__gate.answer'))); page.click('.modal .btn:has-text("확인")')
    page.click('.modal .btn:has-text("15분 더")')
    page.wait_for_selector('.scene.quiz')
    ok(page.evaluate('__T.S().play.extra') == 15, '부모가 15분 연장 → 하던 곳으로')
    # 전체 초기화
    page.evaluate('__T.go("parent", { tab: "data" })'); page.wait_for_selector('.scene.parent')
    page.click('text=모두 지우기'); confirm(page, '초기화')
    page.wait_for_selector('.scene.home'); time.sleep(0.5)
    ok(page.evaluate('__T.S().coins') == 0 and not page.evaluate('__T.S().starter') or page.locator('.modal h2').count() == 1, '전체 초기화 → 처음부터 (시작 선물)')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
