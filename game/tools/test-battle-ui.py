"""글자 배틀: 글자 판·회색 줄·힌트·틀림·상성 퀴즈(D)·거다이맥스 받아쓰기(F). 서버 켠 뒤:  py game/tools/test-battle-ui.py [--shots]"""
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
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, settings: {battleMode: "letter"}, mons: {4: {lv: 30, exp: 0}}, team: [4], dex: {4: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('''__T.go("battle", { opp: { kind: "practice", n: "시험 트레이너", sprite: "youngster", team: [{ id: 43, lv: 20, hpMul: 3 }, { id: 1, lv: 20, hpMul: 8 }],
        acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "시험!", bye: "끝!", bg: "grass" } })''')
    page.wait_for_selector('.start'); page.click('.start')
    wait_menu(page)
    info = page.evaluate('''(() => { const mv = MBB.MONS[4].mv, lv = __battle.B.p[0].lv;
      return { cards: document.querySelectorAll('.scard').length, locked: document.querySelectorAll('.scard.locked').length, want: mv.length, wantLocked: mv.filter(([, at]) => lv < at).length,
        names: [...document.querySelectorAll('.scard .sc-name')].map((e) => e.textContent), pow: document.querySelectorAll('.scard .sc-pow').length, strong: document.querySelectorAll('.scard .sc-t').length }; })()''')
    ok(info['cards'] == info['want'] and info['locked'] == info['wantLocked'], f'카드 = 배우는 기술 모두, 회색 = 못 배운 것 ({info["cards"]}/{info["locked"]})')
    ok(len(info['names']) == info['want'] and all(info['names']), f'기술 이름이 보임 ({info["names"]})')
    ok(info['pow'] == info['want'] and info['strong'] >= 1, '카드에 위력·강한 타입')
    pool = page.evaluate("[...document.querySelectorAll('.spool .stile')].map((t) => t.textContent)")
    words = page.evaluate('__battle.menu.moves.map((m) => MBB.Spell.word(m))')
    ok(10 <= len(pool) <= 24 and all(all(pool.count(x) >= w.count(x) for x in w) for w in words), f'한 판에 모든 기술 글자 + 가짜 ({len(pool)}칸)')
    lockedw = page.evaluate('MBB.MONS[4].mv.filter(([, at]) => __battle.B.p[0].lv < at).map(([m]) => MBB.Spell.word(m).join(""))')
    ok(all(''.join(pool).find(w) < 0 for w in lockedw), '못 배운 기술 글자는 판에 없음(우연히 겹치는 것 빼고)')
    order1 = pool
    # 상성 퀴즈
    ok(page.evaluate('__battle.menu.quiz'), '새 상대가 나오면 상성 퀴즈')
    ok(page.locator('.scard .effb.good').count() == 0 and page.locator('.scard .effb.quizq').count() >= 2, '퀴즈 땐 👍 표시를 가림')
    shot(page, 'quiz')
    moves = page.evaluate('__battle.menu.moves.map((m) => MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id))')
    wrong = [i for i, e in enumerate(moves) if e < 2][0]
    good = [i for i, e in enumerate(moves) if e >= 2][0]
    # 💡 두 번 = 두 글자까지 → 최대 1배, 틀린 기술이라 퀴즈 보너스 없음
    page.evaluate('__spell.hint()'); ok(page.locator('.sc-name i.hinted').count() == len(moves) and page.locator('.stile.first').count() >= 1, '💡 1번: 기술마다 첫 글자 표시 + 판에서 반짝')
    page.evaluate('__spell.hint()'); ok(page.locator('.sc-name i.hinted').count() == 2 * len(moves), '💡 2번: 두 번째 글자까지')
    shot(page, 'hint2')
    sc = spell(page, wrong)
    ok(sc['mult'] == 1 and sc['bonus'] == 1 and sc['gauge'] == 1, f'이름 보고 안 틀림 = 1배 · ⚡1칸 · 👍 아니라 보너스 없음 ({sc})')
    ok(page.evaluate('__T.S().stats.typeQuiz.n') == 1 and page.evaluate('__T.S().stats.typeQuiz.c') == 0, '퀴즈 기록 (1문제 0정답)')
    page.evaluate('__battle.lastSc = null')
    # 틀리면 반, 안 들어감
    wait_menu(page)
    if page.evaluate('!__battle.result'):
        ok(page.locator('.scard .sc-tired').count() == 1 and '70%' in page.locator('.scard .sc-tired').inner_text(), '방금 쓴 기술 카드에 😮‍💨 70% (연달아 쓰면 지침)')
        gi = max(range(len(moves)), key=lambda i: moves[i])
        page.evaluate('__spell.press(__spell.wrong)')
        ok(page.locator('.stile.shake').count() == 1 and page.locator('.stile.used').count() == 0, '틀린 글자: 흔들리고 안 들어감')
        page.evaluate('__spell.press(__spell.wrong)')
        ok(page.locator('.stile.glow').count() == 1, '두 번 틀리면 다음 글자 반짝')
        shot(page, 'wrong')
        sc = spell(page, gi)
        ok(abs(sc['mult'] - 0.75) < 1e-9 and sc['gauge'] == 0, f'틀리면 반 (빠름 1.5 × 0.5 = 0.75), ⚡ 없음 ({sc["mult"]})')
        page.evaluate('__battle.lastSc = null')
    # 두 번째 상대: 퀴즈 맞히기 → 힌트 없이 빨리 → 거다이맥스 받아쓰기
    for _ in range(14):
        wait_menu(page)
        if page.evaluate('!!__battle.result'): break
        st = page.evaluate('({ quiz: __battle.menu.quiz, ei: __battle.B.ei, gauge: __battle.B.gauge || 0 })')
        ms = page.evaluate('__battle.menu.moves.map((m) => MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id))')
        gi = max(range(len(ms)), key=lambda i: ms[i])
        if st['gauge'] >= 3:
            ok(page.locator('.finbtn').count() == 1 and page.locator('.gauge.full').count() == 1, '게이지 3칸 → ✨ 필살기 버튼')
            shot(page, 'finisher-ready')
            page.click('.finbtn')
            page.wait_for_selector('.pw-pick')
            ok(page.locator('.pw-card').count() == 3 and page.locator('.pw-card.mega.off').count() == 1 and '메가스톤이 없어요' in page.inner_text('.pw-card.mega'), '✨ 필살기 고르기: 셋, 리자드는 💎 메가스톤 없음')
            shot(page, 'power-pick')
            page.click('.pw-card.gmax')
            page.wait_for_selector('.fcard')
            ok(page.locator('.fcard').count() == len(ms) and 'fcard' in page.inner_html('.fpad') and page.locator('.fpad .sc-name').count() == 0, '거다이맥스: 이름 없는 기술 카드')
            page.locator('.fcard').nth(gi).click()
            page.wait_for_selector('.fslot')
            n = page.evaluate('__fin.cur.seq.length')
            ok(page.locator('.fslot').count() == n and page.locator('.fpool .stile').count() == n + 3, f'받아쓰기: 빈칸 {n}개, 글자 = 기술 + 가짜 3칸')
            shot(page, 'finisher-spell')
            page.evaluate('(() => { const f = __fin.cur; f.seq.forEach((s) => f.press(s)); })()')
            page.wait_for_function('__battle.B.my && __battle.B.my.fin', timeout=10000)
            ok(page.evaluate('__battle.lastSc.mult') == 2, '받아쓰기 성공 = 2배')
            time.sleep(0.4); shot(page, 'finisher-hit')
            ok(page.evaluate('__battle.B.gauge') == 0, '거다이맥스 쓰면 게이지 0')
            break
        sc = spell(page, gi)
        if st['quiz']:
            ok(st['ei'] == 1, '두 번째 상대에서 다시 퀴즈')
            ok(sc['bonus'] == 1.2 and page.evaluate('__T.S().stats.typeQuiz.c') == 1, '👍 기술을 쓰면 1.2배 + 정답 기록')
        else:
            ok(sc['mult'] == 1.5 and sc['gauge'] == 2, f'힌트 없이 빨리 = 1.5배 · ⚡2칸 ({sc["mult"]})')
        page.evaluate('__battle.lastSc = null')
    ok(page.evaluate('(__battle.B.gauge || 0) === 0 && __battle.B.my && __battle.B.my.fin'), '⚡3칸 → 거다이맥스까지 감')
    # 기술 수첩 (2026-12-08): 연습 버튼은 없앴고, 기술을 누르면 📖 설명
    page.evaluate('__T.go("team")'); page.wait_for_selector('.scene.team')
    page.evaluate('__team.detail(4)'); page.wait_for_selector('.mon-modal .wordv')
    ok(page.locator('.mon-modal .mrow.locked').count() >= 1 and page.locator('.mon-modal .wordv').count() >= 1, '기술 수첩: 배운 기술은 글자, 못 배운 건 Lv')
    ok(page.locator('.mon-modal .btn:has-text("연습")').count() == 0, '연습 버튼 없음')
    page.locator('.mon-modal .mrow', has_text='불꽃세례').click(); page.wait_for_selector('.move-info')
    t = page.locator('.move-info').inner_text()
    ok('위력 40' in t and '특수 기술' in t and '1.5배 더 세요' in t and '가벼운 기술' in t, '불꽃세례: 위력·특수·같은 타입 1.5배·🪶')
    x2 = page.locator('.move-info .fi-row.x2').inner_text()
    ok(all(k in x2 for k in ['풀', '얼음', '벌레', '강철']) and '물' not in x2, f'불꽃 기술이 잘 듣는 타입: {x2}')
    m = page.evaluate('(() => { const r = document.querySelector(".move-info").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()')
    ok(m, '설명창이 화면 안')
    shot(page, 'move-info')
    page.click('.move-info .btn:has-text("알겠어요")'); page.wait_for_selector('.move-info', state='detached')
    page.locator('.mon-modal .mrow.locked').first.click(); page.wait_for_selector('.move-info')
    ok('🔒 Lv' in page.locator('.move-info').inner_text(), '못 배운 기술도 설명 + "🔒 LvN이 되면 배워요"')
    page.click('.move-info .btn:has-text("알겠어요")')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
