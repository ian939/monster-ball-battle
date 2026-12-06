"""글자 배틀: 글자 판·회색 줄·힌트·틀림·상성 퀴즈(D)·필살기 받아쓰기(F). 서버 켠 뒤:  py game/tools/test-battle-ui.py [--shots]"""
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
def spell(page, i, wrong=False):
    """기술 i 를 글자로 쓴다 (wrong 이면 한 번 틀리고)"""
    page.evaluate('(w) => { if (w) __spell.press(__spell.wrong); }', wrong)
    page.evaluate(f'__battle.menu.pick({i})')
    page.wait_for_function('__battle.lastSc', timeout=10000)
    return page.evaluate('__battle.lastSc')

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    # 파이리 Lv12 (못 배운 기술이 있음) vs 풀 타입 상대 (뚜벅쵸·이상해씨) — 퀴즈가 꼭 나오는 판
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {4: {lv: 30, exp: 0}}, team: [4], dex: {4: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('''__T.go("battle", { opp: { kind: "practice", n: "시험 트레이너", sprite: "youngster", team: [{ id: 43, lv: 20, hpMul: 3 }, { id: 1, lv: 20, hpMul: 8 }],
        acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "시험!", bye: "끝!", bg: "grass" } })''')
    page.wait_for_selector('.start'); page.click('.start')
    wait_menu(page)
    info = page.evaluate('''(() => { const mv = MBB.MONS[4].mv, lv = __battle.B.p[0].lv;
      return { rows: document.querySelectorAll('.srow').length, locked: document.querySelectorAll('.srow.locked').length, want: mv.length, wantLocked: mv.filter(([, at]) => lv < at).length,
        lockedOff: [...document.querySelectorAll('.srow.locked .stile')].every((t) => t.disabled),
        names: [...document.querySelectorAll('.sname.show')].length }; })()''')
    ok(info['rows'] == info['want'] and info['locked'] == info['wantLocked'], f'줄 = 배우는 기술 모두, 회색 = 못 배운 것 ({info})')
    ok(info['lockedOff'], '회색 줄 글자는 못 누름')
    ok(info['names'] == 0, '처음엔 기술 이름이 안 보임')
    tiles = page.evaluate("[...document.querySelectorAll('.srow:not(.locked)')].map((r) => r.querySelectorAll('.stile').length)")
    words = page.evaluate('__battle.menu.moves.map((m) => MBB.Spell.word(m).length)')
    ok(tiles == [w + 1 for w in words], f'배운 줄 = 글자 + 가짜 1칸 ({tiles} / {words})')
    # 상성 퀴즈
    ok(page.evaluate('__battle.menu.quiz'), '새 상대가 나오면 상성 퀴즈')
    ok(page.locator('.srow .effb.good').count() == 0 and page.locator('.srow .effb.quizq').count() >= 2, '퀴즈 땐 👍 표시를 가림')
    shot(page, 'quiz')
    moves = page.evaluate('__battle.menu.moves.map((m) => MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id))')
    wrong = [i for i, e in enumerate(moves) if e < 2][0]
    good = [i for i, e in enumerate(moves) if e >= 2][0]
    # 💡 두 번 = 이름 보기 → 최대 1배, 틀린 기술이라 퀴즈 보너스 없음
    page.evaluate('__spell.hint()'); ok(page.locator('.stile.first').count() == len(moves), '💡 1번: 줄마다 첫 글자 반짝')
    page.evaluate('__spell.hint()'); ok(page.locator('.sname.show').count() == len(moves), '💡 2번: 기술 이름이 보임')
    shot(page, 'hint2')
    sc = spell(page, wrong)
    ok(sc['mult'] == 1 and sc['bonus'] == 1 and sc['gauge'] == 1, f'이름 보고 안 틀림 = 1배 · ⚡1칸 · 👍 아니라 보너스 없음 ({sc})')
    ok(page.evaluate('__T.S().stats.typeQuiz.n') == 1 and page.evaluate('__T.S().stats.typeQuiz.c') == 0, '퀴즈 기록 (1문제 0정답)')
    page.evaluate('__battle.lastSc = null')
    # 틀리면 반, 안 들어감
    wait_menu(page)
    if page.evaluate('!__battle.result'):
        gi = max(range(len(moves)), key=lambda i: moves[i])
        page.evaluate('__spell.press(__spell.wrong)')
        ok(page.locator('.stile.shake').count() == 1 and page.locator('.stile.used').count() == 0, '틀린 글자: 흔들리고 안 들어감')
        page.evaluate('__spell.press(__spell.wrong)')
        ok(page.locator('.stile.glow').count() == 1, '두 번 틀리면 다음 글자 반짝')
        shot(page, 'wrong')
        sc = spell(page, gi)
        ok(abs(sc['mult'] - 0.75) < 1e-9 and sc['gauge'] == 0, f'틀리면 반 (빠름 1.5 × 0.5 = 0.75), ⚡ 없음 ({sc["mult"]})')
        page.evaluate('__battle.lastSc = null')
    # 두 번째 상대: 퀴즈 맞히기 → 힌트 없이 빨리 → 필살기 받아쓰기
    for _ in range(14):
        wait_menu(page)
        if page.evaluate('!!__battle.result'): break
        st = page.evaluate('({ quiz: __battle.menu.quiz, ei: __battle.B.ei, gauge: __battle.B.gauge || 0 })')
        ms = page.evaluate('__battle.menu.moves.map((m) => MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id))')
        gi = max(range(len(ms)), key=lambda i: ms[i])
        if st['gauge'] >= 3:
            ok(page.locator('.finbtn').count() == 1 and page.locator('.gauge.full').count() == 1, '게이지 3칸 → 🔥 필살기 버튼')
            shot(page, 'finisher-ready')
            page.click('.finbtn')
            page.wait_for_selector('.fcard')
            ok(page.locator('.fcard').count() == len(ms) and 'fcard' in page.inner_html('.fpad') and page.locator('.fpad .sname').count() == 0, '필살기: 이름 없는 기술 카드')
            page.locator('.fcard').nth(gi).click()
            page.wait_for_selector('.fslot')
            n = page.evaluate('__fin.cur.seq.length')
            ok(page.locator('.fslot').count() == n and page.locator('.fpool .stile').count() == n + 3, f'받아쓰기: 빈칸 {n}개, 글자 = 기술 + 가짜 3칸')
            shot(page, 'finisher-spell')
            page.evaluate('(() => { const f = __fin.cur; f.seq.forEach((s) => f.press(s)); })()')
            page.wait_for_function('__battle.B.my && __battle.B.my.fin', timeout=10000)
            ok(page.evaluate('__battle.lastSc.mult') == 2, '받아쓰기 성공 = 2배')
            time.sleep(0.4); shot(page, 'finisher-hit')
            ok(page.evaluate('__battle.B.gauge') == 0, '필살기 쓰면 게이지 0')
            break
        sc = spell(page, gi)
        if st['quiz']:
            ok(st['ei'] == 1, '두 번째 상대에서 다시 퀴즈')
            ok(sc['bonus'] == 1.2 and page.evaluate('__T.S().stats.typeQuiz.c') == 1, '👍 기술을 쓰면 1.2배 + 정답 기록')
        else:
            ok(sc['mult'] == 1.5 and sc['gauge'] == 2, f'힌트 없이 빨리 = 1.5배 · ⚡2칸 ({sc["mult"]})')
        page.evaluate('__battle.lastSc = null')
    ok(page.evaluate('(__battle.B.gauge || 0) === 0 && __battle.B.my && __battle.B.my.fin'), '⚡3칸 → 필살기까지 감')
    # 기술 수첩 연습: 👀 보고 쓰기 → 🙈 안 보고 쓰기
    page.evaluate('__T.go("team")'); page.wait_for_selector('.scene.team')
    page.evaluate('__team.detail(4)'); page.wait_for_selector('.mon-modal .wordv')
    ok(page.locator('.mon-modal .mrow.locked').count() >= 1 and page.locator('.mon-modal .wordv').count() >= 1, '기술 수첩: 배운 기술은 글자, 못 배운 건 Lv')
    page.locator('.mon-modal .mrow:not(.locked) .btn:has-text("연습")').first.click()
    page.wait_for_selector('.practice-modal .stile')
    ok(page.locator('.practice-modal .sname.show').count() == 1, '연습: 처음엔 이름 보고 쓰기')
    page.evaluate('(() => { MBB.Spell.word(__practice.learned[0].mid).forEach((s) => __practice.press(s)); })()')
    page.wait_for_selector('.practice-modal .btn:has-text("안 보고")')
    page.click('.practice-modal .btn:has-text("안 보고")')
    page.wait_for_function('document.querySelectorAll(".practice-modal .sname.show").length === 0')
    page.evaluate('(() => { MBB.Spell.word(__practice.learned[0].mid).forEach((s) => __practice.press(s)); })()')
    page.wait_for_selector('.practice-modal .anote:has-text("안 보고")')
    ok('🔥' in page.locator('.practice-modal .anote').inner_text(), '연습: 안 보고 쓰면 칭찬')
    shot(page, 'practice')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
