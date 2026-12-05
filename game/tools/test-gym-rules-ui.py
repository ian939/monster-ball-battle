"""관장 특수 규칙 (C). 서버 켠 뒤:  py game/tools/test-gym-rules-ui.py"""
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
      window.__ev = null; const t = MBB.Battle.turn; if (!MBB.Battle.__wrapped) {{ MBB.Battle.__wrapped = 1; MBB.Battle.turn = (B, a) => {{ const ev = t(B, a); window.__ev = {{ ev, a }}; return ev; }}; }}
      __T.go("battle", {{ opp: o }}); }})()''')
    page.wait_for_selector('.scene.battle .intro')
    has_box = page.locator('.intro .rulebox').count() == 1
    page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
    if page.evaluate('__battle.menu.quiz'):  # 상성 퀴즈면 맞혀서 넘긴다
        i = page.evaluate('__battle.menu.moves.findIndex((m) => MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id) >= 2)')
        page.evaluate(f'setTimeout(() => __battle.menu.pick({i}), 0)')
        page.wait_for_function('window.__arrows && document.querySelector(".dpad.on")', timeout=15000)
        page.evaluate('(() => { const a = __arrows; a.seq.forEach((d) => a.press(d)); })()')
        page.wait_for_function('window.__battle && (__battle.menu || __battle.result)', timeout=30000)
    return has_box and page.locator('.field .rulechip').count() == 1

def use_move(page, hint=False, right=True):
    # 상성 퀴즈 판이면 정답을 골라 넘기고, 보너스 1.2배는 나중에 뺀다
    quiz = page.evaluate('__battle.menu.quiz')
    pick = page.evaluate('__battle.menu.moves.findIndex((m) => MBB.Battle.eff(m, __battle.B.e[__battle.B.ei].id) >= 2)') if quiz else 0
    # ✨ 가 잠깐만 떠도 잡히게 화면 변화를 지켜본다
    page.evaluate('''(() => { window.__sparkle = false; new MutationObserver(() => { if ([...document.querySelectorAll('.tile')].some((t) => t.textContent.includes('✨'))) window.__sparkle = true; })
      .observe(document.body, { subtree: true, childList: true, characterData: true }); })()''')
    page.evaluate(f'window.__ev = null; setTimeout(() => __battle.menu.pick({pick}), 0)')
    page.wait_for_function('window.__arrows && document.querySelector(".dpad.on")', timeout=15000)
    info = page.evaluate('({ len: __arrows.seq.length, inputSec: __arrows.inputSec, seqf: __arrows.sequential, mask: __arrows.mask })')
    if hint:
        page.evaluate('__arrows.hint()')
        page.wait_for_function('window.__arrows && !__arrows.hint && document.querySelector(".dpad.on")', timeout=15000)
    page.evaluate('(r) => { const a = __arrows; a.seq.forEach((d) => a.press(r ? d : (d === "U" ? "D" : "U"))); }', right)
    page.wait_for_function('window.__ev', timeout=15000)
    info['mult'] = round(page.evaluate('__ev.a.mult') / (1.2 if quiz else 1), 6)
    info['sparkle'] = page.evaluate('window.__sparkle')
    page.wait_for_function('window.__battle && (__battle.menu || __battle.result)', timeout=30000)
    return info

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: {6: {lv: 60, exp: 0}}, team: [6], dex: {6: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    base_len = page.evaluate('MBB.Arrows.lengthFor(MBB.MOVES[MBB.Growth.movesAt(6, 60)[0]].p)')
    base_in = page.evaluate('MBB.Arrows.inputTime(MBB.Arrows.lengthFor(MBB.MOVES[MBB.Growth.movesAt(6, 60)[0]].p))')

    ok(start(page, 0), '🌿 야로: 소개·필드에 규칙 표시')
    i = use_move(page, hint=True)
    ok(abs(i['mult'] - 1.5) < 1e-9, f'🌿 힌트를 봐도 완벽이면 1.5배 ({i["mult"]})')
    start(page, 1); i = use_move(page)
    ok(i['seqf'], '🌊 야청: 힌트가 한 개씩 깜빡 (sequential)')
    start(page, 2); i = use_move(page)
    ok(abs(i['inputSec'] - base_in * 0.6) < 1e-6, f'🔥 순무: 입력 시간 60% ({i["inputSec"]} / {base_in})')
    start(page, 3); i = use_move(page)
    ok(abs(i['mult'] - 1.8) < 1e-9, f'👊 채두: 힌트 없이 완벽 = 1.8배 ({i["mult"]})')
    start(page, 4); i = use_move(page, hint=True)
    ok(i.get('sparkle') and i['mult'] == 1, f'🎀 포플러: 힌트에 ✨ 칸, 힌트라서 1배 ({i["mult"]})')
    start(page, 5); i = use_move(page)
    ok(i['len'] == base_len + 1, f'🪨 마쿠와: 화살표 하나 더 ({i["len"]} = {base_len}+1)')
    start(page, 7); i = use_move(page)
    ok(i['seqf'], '🐉 금랑: 한 개씩 깜빡')
    # 제자 배틀엔 규칙 없음
    page.evaluate('__T.go("battle", { opp: MBB.Progress.gymOpponent(3, 0) })'); page.wait_for_selector('.scene.battle .intro')
    ok(page.locator('.intro .rulebox').count() == 0, '제자 배틀엔 규칙 없음')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
