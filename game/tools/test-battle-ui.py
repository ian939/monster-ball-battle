"""배틀: 상성 퀴즈(D) + 기 모으기 필살기(B). 서버 켠 뒤:  py game/tools/test-battle-ui.py [--shots]"""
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
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'b-{n}.png'))
def wait_menu(page):
    page.wait_for_function('window.__battle && (__battle.menu || __battle.result)', timeout=30000)
def arrows(page, right=True):
    page.wait_for_function('window.__arrows && document.querySelector(".dpad.on")', timeout=15000)
    page.evaluate('(r) => { const a = __arrows; a.seq.forEach((d) => a.press(r ? d : (d === "U" ? "D" : "U"))); }', right)

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    # 파이리(불꽃: 불꽃세례 👍 + 베어가르기) vs 풀 타입 상대 (뚜벅쵸·이상해씨) — 퀴즈가 꼭 나오는 판
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {4: {lv: 30, exp: 0}}, team: [4], dex: {4: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('''__T.go("battle", { opp: { kind: "practice", n: "시험 트레이너", sprite: "youngster", team: [{ id: 43, lv: 20, hpMul: 3 }, { id: 1, lv: 20, hpMul: 8 }],
        acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "시험!", bye: "끝!", bg: "grass" } })''')
    page.wait_for_selector('.start'); page.click('.start')
    wait_menu(page)
    ok(page.evaluate('__battle.menu.quiz'), '새 상대가 나오면 상성 퀴즈')
    ok(page.locator('.mvbtn .effb.good').count() == 0 and page.locator('.mvbtn .effb.quizq').count() >= 2, '퀴즈 땐 👍 표시를 가림')
    shot(page, 'quiz')
    moves = page.evaluate('__battle.menu.moves.map((m) => [m, MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id)])')
    wrong = [i for i, (m, e) in enumerate(moves) if e < 2][0]
    good = [i for i, (m, e) in enumerate(moves) if e >= 2][0]
    page.evaluate(f'setTimeout(() => __battle.menu.pick({wrong}), 0)')
    page.wait_for_function('window.__battle.menu && !__battle.menu.quiz', timeout=15000)
    ok(page.locator('.mvbtn .effb.good').count() >= 1, '틀리면 정답 알려 주고 표시 있는 메뉴로 (차례 안 씀)')
    ok(page.evaluate('__T.S().stats.typeQuiz.n') == 1 and page.evaluate('__T.S().stats.typeQuiz.c') == 0, '퀴즈 기록 (1문제 0정답)')
    # 바로 쓰기: 가려진 채 바로 입력, 💡 힌트를 보면 완벽이어도 1배
    page.evaluate(f'setTimeout(() => __battle.menu.pick({wrong}), 0)')
    page.wait_for_function('window.__arrows && document.querySelector(".dpad.on")', timeout=15000)
    ok(page.locator('.tile.hidden').count() == page.evaluate('__arrows.seq.length') and page.locator('.hintbtn').count() == 1, '기술을 고르면 가려진 채 바로 입력 + 💡 힌트 버튼')
    shot(page, 'hint-ready')
    page.evaluate('__arrows.hint()')
    page.wait_for_function('window.__arrows && !__arrows.hint && document.querySelector(".dpad.on")', timeout=15000)
    page.evaluate('(() => { const a = __arrows; a.seq.forEach((d) => a.press(d)); })()')
    page.wait_for_function('__battle.B.my', timeout=10000)
    ok(page.evaluate('__battle.B.my.perfect && !__battle.B.my.blind') and page.evaluate('__battle.B.gauge') == 1, '힌트 보고 완벽 = 1배, 게이지 1칸')
    # 두 번째 상대에서 맞히기: 첫 상대를 쓰러뜨릴 때까지 👍 기술 + 완벽 입력
    hp0 = None
    for _ in range(12):
        wait_menu(page)
        if page.evaluate('!!__battle.result'): break
        st = page.evaluate('({ quiz: __battle.menu.quiz, ei: __battle.B.ei, gauge: __battle.B.gauge || 0 })')
        ms = page.evaluate('__battle.menu.moves.map((m) => MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id))')
        gi = max(range(len(ms)), key=lambda i: ms[i])
        if st['quiz']:
            ok(st['ei'] == 1, '두 번째 상대에서 다시 퀴즈')
            page.evaluate(f'setTimeout(() => __battle.menu.pick({gi}), 0)')
            arrows(page, False)  # 완벽 아님 → 퀴즈 보너스만
            ok(page.evaluate('__T.S().stats.typeQuiz.c') == 1, '맞히면 정답 기록')
            continue
        if st['gauge'] >= 3:
            ok(page.locator('.mvbtn.finisher').count() >= 1 and page.locator('.gauge.full').count() == 1, '게이지 3칸 → 필살기 버튼')
            shot(page, 'finisher-ready')
            page.evaluate(f'setTimeout(() => __battle.menu.pick({gi}), 0)')
            arrows(page, True)
            page.wait_for_function('__battle.B.my && __battle.B.my.fin', timeout=10000)
            time.sleep(0.4); shot(page, 'finisher-hit')
            ok(page.evaluate('__battle.B.gauge') == 0, '필살기 쓰면 게이지 0')
            break
        page.evaluate(f'setTimeout(() => __battle.menu.pick({gi}), 0)')
        arrows(page, True)
    ok(page.evaluate('(__battle.B.gauge || 0) === 0 && __battle.B.my && __battle.B.my.fin'), '완벽 3번 → 필살기까지 감')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
