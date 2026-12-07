"""문장 배틀 (배틀 방식 📝 문장 맞추기). 서버 켠 뒤:  py game/tools/test-sentence-ui.py [--shots]"""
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
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'sent-{n}.png'))
def to_menu(page, opp):
    page.evaluate(f'__T.go("battle", {{ opp: {opp} }})'); page.wait_for_selector('.scene.battle .intro'); page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=20000)

PRACTICE = '{ kind: "practice", n: "시험", sprite: "youngster", team: [{ id: 1, lv: 20, hpMul: 9 }, { id: 16, lv: 20, hpMul: 9 }], acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "grass" }'

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {4: {lv: 40, exp: 0}}, team: [4], dex: {4: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    to_menu(page, PRACTICE)
    ok(page.evaluate('__spell.mode') == 'sentence', '기본 배틀 방식 = 문장 맞추기')
    ok(page.locator('.scard.pick').count() == 4 and page.locator('.schip').count() == 0 and page.locator('.sent-prompt').count() == 1, '처음엔 기술 카드만, "기술 카드를 눌러요"')
    shot(page, 'menu')
    moves = page.evaluate('__battle.menu.moves.map((m) => ({ m, p: MBB.MOVES[m].p, n: MBB.Sent.lenFor(MBB.MOVES[m].p) }))')
    page.locator('.scard.pick:not([disabled])').nth(0).click()
    cur = page.evaluate('(() => { const c = __battle.menu.pad.cur; return { text: c.sent.text, n: c.sent.P.words.length, pred: c.sent.P.words[c.sent.P.pred], mon: c.sent.id }; })()')
    foe = page.evaluate('__battle.B.e[__battle.B.ei].id')
    ok(cur['mon'] == foe and foe != 4 and abs(cur['n'] - moves[0]['n']) <= 1, f'상대 포켓몬({foe}) 도감 문장, 위력 {moves[0]["p"]} → {moves[0]["n"]}어절 근처 ({cur["text"]})')
    ok(page.locator('.sslot').count() == cur['n'] and page.locator('.sslot.pred').inner_text() == cur['pred'] and page.locator('.schip').count() == cur['n'] - 1, '빈칸 + 끝말은 미리 놓임 + 칩 = 나머지 어절')
    # 위력이 센 기술 = 더 긴 문장
    big = max(range(len(moves)), key=lambda i: moves[i]['p'])
    page.locator('.scard.pick:not([disabled])').nth(big).click()
    nbig = page.evaluate('__battle.menu.pad.cur.sent.P.words.length')
    ok(nbig >= cur['n'], f'센 기술(위력 {moves[big]["p"]}) 문장이 더 길거나 같음 ({nbig} ≥ {cur["n"]})')
    shot(page, 'chips')
    # 틀린 칩 → 흔들, 안 놓임
    page.evaluate('__spell.press(__spell.wrong)')
    ok(page.locator('.schip.shake').count() == 1 and page.locator('.sslot.on').count() == 0, '틀린 칩: 흔들리고 안 놓임')
    page.evaluate('__spell.hint()')
    ok(page.locator('.schip.first').count() >= 1, '💡 1번: 놓을 칩 반짝')
    page.evaluate('__spell.hint()')
    ok(page.evaluate('__battle.menu.pad.hint') == 2, '💡 2번: 문장 듣기')
    shot(page, 'hint')
    # 어순 자유: 다른 정답 순서로 놓기
    ords = page.evaluate('__battle.menu.pad.cur.st.ords')
    use = ords[-1]
    page.evaluate('(o) => o.forEach((w) => __spell.press(w))', use)
    page.wait_for_function('__battle.lastSc', timeout=10000)
    sc = page.evaluate('__battle.lastSc')
    ok(sc['mult'] == 0.5 and sc['hint'] == 2, f'정답 순서 {len(ords)}가지 중 하나로 완성 · 틀림+힌트2 = 1 × 0.5 ({sc["mult"]})')
    ok(page.locator('.sent-area.solved').count() == 1, '다 맞히면 문장이 완성된 채 잠깐 보임')
    shot(page, 'solved')
    page.evaluate('__battle.lastSc = null')
    # 바로 맞히기 = 1.5배
    page.wait_for_function('window.__battle && (__battle.menu || __battle.result)', timeout=30000)
    page.evaluate('__battle.menu.pick(0)')
    page.wait_for_function('__battle.lastSc', timeout=10000)
    ok(page.evaluate('__battle.lastSc.mult') == 1.5, '힌트 없이 빨리 = 1.5배')
    page.evaluate('__battle.lastSc = null')
    # 필살기: 가장 긴 문장 + 소리
    page.wait_for_function('window.__battle && (__battle.menu || __battle.result)', timeout=30000)
    page.evaluate('__battle.B.gauge = 3; __battle.menu.finisher()')
    page.wait_for_selector('.sentpad .scard.pick')
    page.locator('.sentpad .scard.pick').first.click()
    n6 = page.evaluate('__fin.cur.sent.P.words.length')
    ok(n6 >= 5, f'필살기 = 긴 문장 ({n6}어절)')
    shot(page, 'finisher')
    page.evaluate('(() => { const f = __fin; MBB.Sent.orders(f.cur.sent.P)[0].forEach((w) => f.press(w)); })()')
    page.wait_for_function('__battle.lastSc && __battle.lastSc.fin', timeout=10000)
    ok(page.evaluate('__battle.lastSc.mult') == 2, '필살기 성공 = 2배')
    # 관장 규칙: 🎀 가짜 칩 · 🪨 한 어절 더
    page.evaluate('''(() => { const o = MBB.Progress.gymOpponent(4, 1); o.team = o.team.map((t) => Object.assign({}, t, { hpMul: 6 })); window.__o4 = o; })()''')
    to_menu(page, 'window.__o4')
    page.locator('.scard.pick:not([disabled])').first.click()
    c = page.evaluate('(() => { const c = __battle.menu.pad.cur; return { chips: c.chips.length, n: c.sent.P.words.length, fakes: c.chips.filter((x) => x.fake).length }; })()')
    ok(c['fakes'] >= 1 and c['chips'] == c['n'] - 1 + c['fakes'], f'🎀 포플러: 가짜 칩 섞임 ({c})')
    page.evaluate('''(() => { const o = MBB.Progress.gymOpponent(5, 1); o.team = o.team.map((t) => Object.assign({}, t, { hpMul: 6 })); window.__o5 = o; })()''')
    to_menu(page, 'window.__o5')
    page.locator('.scard.pick:not([disabled])').first.click()
    r = page.evaluate('(() => { const c = __battle.menu.pad.cur, m = __battle.menu.moves[0]; return { n: c.sent.P.words.length, want: Math.min(6, MBB.Sent.lenFor(MBB.MOVES[m].p) + 1) }; })()')
    ok(abs(r['n'] - r['want']) <= 1, f'🪨 마쿠와: 한 어절 더 ({r})')
    # 부모 모드에서 글자 찾기로 바꾸기
    page.evaluate('(() => { const s = __T.S(); s.settings.battleMode = "letter"; __T.save(); })()')
    to_menu(page, PRACTICE)
    ok(page.evaluate('__spell.mode') == 'letter' and page.locator('.spool .stile').count() >= 10, '부모 모드: 🔤 글자 찾기로 바꾸면 글자 판')
    page.evaluate('__T.go("parent")'); page.wait_for_selector('.scene.parent')
    page.locator('.help-tabs .btn').nth(2).click()
    ok(page.locator('.btn:has-text("문장 맞추기")').count() == 1 and page.locator('.btn:has-text("글자 찾기")').count() == 1, '부모 모드 ③에 배틀 방식 고르기')
    page.click('.btn:has-text("문장 맞추기")')
    ok(page.evaluate('__T.S().settings.battleMode') == 'sentence', '문장 맞추기로 다시 바꿈')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
