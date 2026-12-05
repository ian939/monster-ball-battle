"""처음부터 챔피언까지 화면 흐름 시험 (iPad 크기 Chromium, 연출 빠르게).
    py -m http.server 8765 --directory game     (26 폴더에서)
    py game/tools/test-flow.py [--shots]
"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright

URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
SHOTS = '--shots' in sys.argv
OUT = os.path.join(os.path.dirname(__file__), 'shots')
os.makedirs(OUT, exist_ok=True)
fails, errors = [], []


def ok(c, m):
    print(('✓ ' if c else '✗ ') + m)
    if not c:
        fails.append(m)


def shot(page, name):
    if SHOTS:
        page.screenshot(path=os.path.join(OUT, f'{name}.png'))


STATE = '''(() => {
  if (window.__evolve) return 'evolve';
  if (window.__battle && window.__battle.result) return 'result';
  if (window.__arrows) return 'arrows';
  if (document.querySelector('.swaps')) return 'swap';
  if (window.__battle && window.__battle.menu) return 'menu';
  return 'wait';
})()'''


def auto_battle(page, perfect=True, shots_prefix=None, max_steps=400):
    """배틀 시작부터 결과 창까지. 화살표는 정답(perfect) 또는 일부러 틀림."""
    page.click('.start')
    took = set()
    for _ in range(max_steps * 10):
        st = page.evaluate(STATE)
        if st == 'result':
            return page.evaluate('__battle.result.win')
        if st == 'arrows':
            if shots_prefix and 'arrows' not in took:
                time.sleep(0.05); shot(page, f'{shots_prefix}-arrows-show'); took.add('arrows')
            page.wait_for_function('document.querySelector(".dpad.on")', timeout=10000)
            if shots_prefix and 'input' not in took:
                shot(page, f'{shots_prefix}-arrows-input'); took.add('input')
            page.evaluate('(p) => { const a = __arrows; a.seq.forEach((d) => a.press(p ? d : (d === "U" ? "D" : "U"))); }', perfect)
            if shots_prefix and 'scored' not in took:
                time.sleep(0.05); shot(page, f'{shots_prefix}-arrows-done'); took.add('scored')
        elif st == 'menu':
            if shots_prefix and 'menu' not in took:
                shot(page, f'{shots_prefix}-menu'); took.add('menu')
            n = page.evaluate('__battle.menu.moves.length')
            page.evaluate(f'setTimeout(() => __battle.menu.pick({n - 1}), 0)')
            page.wait_for_function('!window.__battle || !__battle.menu', timeout=5000)
        elif st == 'swap':
            page.evaluate('''(() => { const b = [...document.querySelectorAll('.swapbtn')].find(x => !x.classList.contains('off')); b && b.click(); })()''')
        time.sleep(0.03)
    raise RuntimeError('배틀이 끝나지 않음')


def finish_result(page):
    page.evaluate('setTimeout(() => __battle.result.next(), 0)')
    for _ in range(100):
        if page.evaluate('!!window.__evolve'):
            page.evaluate('setTimeout(() => __evolve.go ? __evolve.go(__evolve.opts[0].to) : __evolve.done(), 0)')
            time.sleep(0.2)
            if page.evaluate('!!(window.__evolve && window.__evolve.done)'):
                page.evaluate('__evolve.done()')
        elif page.evaluate('!!document.querySelector(".scene.adventure, .scene.ending, .scene.battle .intro")'):
            return
        time.sleep(0.1)


with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.goto(URL)
    page.evaluate('localStorage.clear()')
    page.reload()
    page.wait_for_selector('.scene.home')
    time.sleep(0.5)
    page.click('text=뽑으러 가기!')
    page.wait_for_selector('.scene.catch')
    # 뽑기 대신 포켓몬 두 마리 바로 넣기 (뽑기는 test-ui.py 에서 시험)
    page.evaluate('MBB.Store.addMon(4, "monster"); MBB.Store.addMon(7, "monster"); __T.save(); __T.go("home")')
    page.wait_for_selector('.scene.home')
    shot(page, 'f01-home')

    # ---- 1관: 제자 → 관장 ----
    page.click('.c-adv')
    page.wait_for_selector('.scene.adventure')
    shot(page, 'f02-adventure')
    ok(page.evaluate('__adv.opp.kind') == 'pupil', '1관은 제자부터')
    page.evaluate('__adv.start()')
    page.wait_for_selector('.scene.battle .intro')
    shot(page, 'f03-intro')
    win = auto_battle(page, True, 'f04')
    ok(win, '제자 이김 (정답 입력)')
    shot(page, 'f05-result')
    finish_result(page)
    page.wait_for_selector('.scene.adventure')
    ok(page.evaluate('__adv.opp.kind') == 'leader', '다음은 관장')
    page.evaluate('__adv.start()')
    page.wait_for_selector('.scene.battle .intro')
    for tryno in range(4):  # 시험은 기술을 막 고르니 가끔 진다 → 다시 도전
        win = auto_battle(page, True)
        if win:
            break
        page.evaluate('setTimeout(() => __battle.result.next(), 0)')  # 다시 도전!
        page.wait_for_selector('.scene.battle .intro')
    shot(page, 'f06-badge')
    ok(win and page.evaluate('__T.S().prog.badges') == 1, '1관 배지')
    finish_result(page)

    # ---- 일부러 틀리면 위력이 줄고 질 수 있다 ----
    page.wait_for_selector('.scene.adventure')
    page.evaluate('__adv.practice()')
    page.wait_for_selector('.scene.battle .intro')
    auto_battle(page, False, 'f07')
    ok(True, '틀린 입력으로도 배틀이 끝까지 감')
    finish_result(page)

    # ---- 내 포켓몬 ----
    page.evaluate('__T.S().candy = 20; __T.save(); __T.go("team")')
    page.wait_for_selector('.scene.team')
    shot(page, 'f08-team')
    lv0 = page.evaluate('__T.S().mons[4].lv')
    page.evaluate('__team.detail(4)')
    page.wait_for_selector('.mon-modal')
    shot(page, 'f09-mon-detail')
    page.click('.mon-modal >> text=🍬 5개')
    time.sleep(0.3)
    ok(page.evaluate('__T.S().mons[4].lv') > lv0 or page.evaluate('!__T.S().mons[4]'), '사탕으로 레벨업')
    page.evaluate("document.querySelectorAll('.modal-wrap').forEach(m => m.remove())")

    # ---- 리그로 점프: 팀을 강하게 ----
    page.evaluate('''(() => { const S = __T.S(); S.prog = MBB.Progress.fresh(); S.prog.badges = 8;
       [6, 9, 3, 150, 149, 248].forEach(id => { S.mons[id] = { lv: 70, exp: 0 }; S.dex[id] = { first: '', n: 1 }; });
       S.team = [6, 9, 3, 150, 149, 248]; __T.save(); __T.go('adventure'); })()''')
    page.wait_for_selector('.scene.adventure')
    shot(page, 'f10-league')
    k = page.evaluate('__adv.opp.kind')
    ok(k == 'league', f'배지 8개면 리그 ({k})')
    page.evaluate('__adv.start()')
    page.wait_for_selector('.scene.battle .intro')
    auto_battle(page, True)
    shot(page, 'f11-league-result')
    ok(page.evaluate('__T.S().prog.league.rank') < 3200, '리그에서 이기면 순위가 오름')
    finish_result(page)

    # ---- 마스터즈 8강 → 결승 ----
    page.evaluate('''(() => { const S = __T.S(); S.prog.league = { cls: 'master', rank: 8, wins: 0 }; __T.save(); __T.go('adventure'); })()''')
    page.wait_for_selector('.scene.adventure')
    shot(page, 'f12-masters')
    for rnd, who in enumerate(['성호', '난천', '단델']):
        page.wait_for_selector('.scene.adventure')
        ok(page.evaluate('__adv.opp.n') == who, f'{rnd + 1}번째 상대 {who}')
        page.evaluate('__adv.start()')
        page.wait_for_selector('.scene.battle .intro')
        if who == '단델':
            shot(page, 'f13-leon-intro')
        win = auto_battle(page, True, 'f14' if who == '단델' else None)
        ok(win, f'{who} 이김')
        finish_result(page)
    page.wait_for_selector('.scene.ending', timeout=10000)
    time.sleep(0.5)
    shot(page, 'f15-ending')
    ok(page.evaluate('__T.S().prog.champion'), '챔피언!')
    page.click('text=챔피언 방어전 하러 가기')
    page.wait_for_selector('.scene.adventure')
    ok(page.evaluate('__adv.opp.kind') == 'defense', '우승 뒤 방어전')
    page.evaluate('__T.go("home")')
    page.wait_for_selector('.scene.home')
    shot(page, 'f16-home-champion')
    b.close()

ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
