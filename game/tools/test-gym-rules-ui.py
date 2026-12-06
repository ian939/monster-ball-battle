"""관장 특수 규칙 (C) — 글자 배틀판. 서버 켠 뒤:  py game/tools/test-gym-rules-ui.py"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
fails, errors = [], []
def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c: fails.append(m)

def start(page, gym):
    page.evaluate(f'''(() => {{ const o = MBB.Progress.gymOpponent({gym}, 1); o.team = o.team.map((t) => Object.assign({{}}, t, {{ hpMul: 6 }}));
      __T.go("battle", {{ opp: o }}); }})()''')
    page.wait_for_selector('.scene.battle .intro')
    has_box = page.locator('.intro .rulebox').count() == 1
    page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
    return has_box and page.locator('.field .rulechip').count() == 1

def use_move(page, hints=0):
    """퀴즈면 👍 기술, 아니면 첫 기술을 바로 쓴다 → 판정 (퀴즈 보너스는 따로)"""
    quiz = page.evaluate('__battle.menu.quiz')
    pick = page.evaluate('__battle.menu.moves.findIndex((m) => MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id) >= 2)') if quiz else 0
    for _ in range(hints): page.evaluate('__spell.hint()')
    page.evaluate('__battle.lastSc = null')
    page.evaluate(f'__battle.menu.pick({pick})')
    page.wait_for_function('__battle.lastSc', timeout=10000)
    sc = page.evaluate('__battle.lastSc')
    page.wait_for_function('window.__battle && (__battle.menu || __battle.result)', timeout=30000)
    return sc

def board(page):
    return page.evaluate('''(() => { const sp = __spell; const rows = sp.pad.learned;
      return { rule: sp.rule, nFake: sp.nFake, base4: sp.base(4), tiles: rows.map((r) => r.tiles.length), words: rows.map((r) => r.word.length),
        rocks: document.querySelectorAll('.stile.rock').length }; })()''')

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {6: {lv: 60, exp: 0}}, team: [6], dex: {6: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    base4 = page.evaluate('MBB.Spell.baseSec(4, "gymA")')

    ok(start(page, 0), '🌿 야로: 소개·필드에 규칙 표시')
    sc = use_move(page, hints=2)
    ok(sc['mult'] == 1.5 and sc['hint'] == 2 and sc['gauge'] == 1, f'🌿 이름 힌트를 봐도 빠르면 1.5배 (⚡은 힌트 기준 1칸) ({sc["mult"]})')
    start(page, 1); bd = board(page)
    order1 = page.evaluate("[...document.querySelectorAll('.srow:not(.locked)')].map((r) => [...r.querySelectorAll('.stile:not(.used) .sg')].map((x) => x.textContent).join('')).join('|')")
    w = page.evaluate('__spell.seqOf(0)')
    shuffled = False
    for _ in range(6):  # 첫 글자 하나 누를 때마다 다시 섞임 → 여러 번 해 보면 순서가 바뀐다
        page.evaluate('__spell.press(__spell.seqOf(0)[0])')
        o2 = page.evaluate("[...document.querySelectorAll('.srow:not(.locked)')].map((r) => [...r.querySelectorAll('.stile:not(.used) .sg')].map((x) => x.textContent).join('')).join('|')")
        if o2.replace(w[0], '', 1) != order1.replace(w[0], '', 1): shuffled = True
        page.evaluate('__battle.menu.pad.reset()')
    ok(bd['rule']['reshuffle'] and shuffled, '🌊 야청: 누를 때마다 다시 섞임')
    use_move(page)
    start(page, 2); bd = board(page)
    ok(abs(bd['base4'] - base4 * 0.6) < 1e-6, f'🔥 순무: 기본 시간 60% ({bd["base4"]:.2f} / {base4:.2f})')
    use_move(page)
    start(page, 3); sc = use_move(page)
    ok(sc['mult'] == 1.8, f'👊 채두: 힌트 없이 빠르면 1.8배 ({sc["mult"]})')
    start(page, 4); bd = board(page)
    ok(bd['nFake'] == 3 and bd['tiles'] == [w + 3 for w in bd['words']], f'🎀 포플러: 가짜 글자 +2 ({bd["tiles"]} / {bd["words"]})')
    use_move(page)
    start(page, 5); bd = board(page)
    ok(bd['rocks'] == 2, f'🪨 마쿠와: 바위 2칸 ({bd["rocks"]})')
    page.locator('.stile.rock').first.dispatch_event('pointerdown')
    ok(page.locator('.stile.rock').count() == 1 and page.locator('.stile.used').count() == 0, '🪨 바위를 누르면 깨지기만 함 (글자로 안 셈)')
    sc = use_move(page)
    ok(sc['perfect'], '🪨 바위 밑 글자도 쓸 수 있음')
    start(page, 6)
    page.evaluate('__spell.hint()'); ok(page.locator('.stile.first').count() >= 1, '🌙 두송: 힌트가 보였다가')
    page.wait_for_function("!document.querySelector('.stile.first')", timeout=5000)
    ok(True, '🌙 잠깐 뒤 사라짐')
    sc = use_move(page)
    ok(sc['mult'] == 1.2, f'🌙 사라져도 힌트 본 것 = 최대 1.2배 ({sc["mult"]})')
    start(page, 7); bd = board(page)
    b4b = page.evaluate('MBB.Spell.baseSec(4, "gymB")')
    ok(bd['rule']['reshuffle'] and abs(bd['base4'] - b4b * 0.6) < 1e-6, f'🐉 금랑: 다시 섞임 + 시간 60% ({bd["base4"]:.2f} / {b4b:.2f})')
    # 제자 배틀엔 규칙 없음
    page.evaluate('__T.go("battle", { opp: MBB.Progress.gymOpponent(3, 0) })'); page.wait_for_selector('.scene.battle .intro')
    ok(page.locator('.intro .rulebox').count() == 0, '제자 배틀엔 규칙 없음')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
