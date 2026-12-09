"""게임 방법 화면(탭 5개가 한 화면에) + 지면 팁·응원 모드. 서버 켠 뒤:  py game/tools/test-help-ui.py [--shots]"""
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
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'h-{n}.png'))
OVER = '''(() => { const b = document.querySelector('.help-body'); const br = b.getBoundingClientRect(); let m = document.documentElement.scrollHeight - innerHeight;
  b.querySelectorAll('*').forEach((e) => { const r = e.getBoundingClientRect(); if (r.height) m = Math.max(m, r.bottom - br.bottom, br.top - r.top); });
  return Math.round(m); })()'''
STATE = '''(() => { if (window.__evolve) return 'evolve'; if (window.__battle && window.__battle.result) return 'result';
  if (document.querySelector('.swaps')) return 'swap'; if (window.__battle && window.__battle.menu) return 'menu'; return 'wait'; })()'''

def lose_battle(page):
    page.click('.start')
    for _ in range(4000):
        st = page.evaluate(STATE)
        if st == 'result': return page.evaluate('__battle.result.win')
        if st == 'menu':
            page.evaluate('__spell.press(__spell.wrong); __battle.menu.pick(0)')
            page.wait_for_function('!window.__battle || !__battle.menu', timeout=5000)
        elif st == 'swap':
            page.evaluate("(() => { const b = [...document.querySelectorAll('.swapbtn')].find(x => !x.classList.contains('off')); b && b.click(); })()")
        time.sleep(0.03)

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1024, 'height': 690}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, settings: {quizRotate: false}, mons: {25: {lv: 5, exp: 0}, 4: {lv: 5, exp: 0}}, team: [25], dex: {25: {n: 1}, 4: {n: 1}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.click('text=❓ 게임 방법'); page.wait_for_selector('.scene.help')
    for i, name in enumerate(['flow', 'crane', 'odds', 'battle', 'power', 'damage', 'types']):
        page.locator('.help-tabs .btn').nth(i).click(); time.sleep(0.15)
        if name == 'battle':  # 2026-12-10: 배틀 방법은 길어서 아래로 넘겨 봄 — 대신 글이 잘리면 안 됨
            cut = page.evaluate("[...document.querySelectorAll('.help-body .hcard')].filter((c) => c.scrollHeight > c.clientHeight + 2).length")
            ok(cut == 0, f'게임 방법 battle 탭: 잘린 칸 없음 (넘겨 보기)')
        else:
            o = page.evaluate(OVER)
            ok(o <= 2, f'게임 방법 {name} 탭이 한 화면에 (넘침 {o}px)')
        shot(page, f'help-{name}')
    # 지는 배틀: 8관 금랑에게 Lv5 피카츄 혼자
    page.evaluate('(() => { const S = __T.S(); S.prog = MBB.Progress.fresh(); S.prog.badges = 7; S.prog.gymStep = 1; __T.save(); __T.go("adventure"); })()')
    page.wait_for_selector('.scene.adventure')
    for n in range(3):
        page.evaluate('__adv.start()'); page.wait_for_selector('.scene.battle .intro')
        if n == 1:
            ok(page.locator('.intro .tipbox').count() == 1, '두 번째 도전 소개 화면에 팁')
            shot(page, 'intro-tip')
        win = lose_battle(page)
        ok(win is False, f'{n + 1}번째 배틀 짐')
        ok(page.locator('.result-wrap .tipbox .tip').count() >= 2, '진 결과에 팁 2개 이상')
        if n == 0:
            shot(page, 'lose-tips')
            ok('뽑으러 가기' in page.locator('.result-wrap .tipbox').inner_text(), '강철·드래곤 대장 → 잘 듣는 포켓몬이 없으니 뽑기 팁')
        page.locator('.result-wrap .btn.ghost.big').click()  # 모험 지도
        page.wait_for_selector('.scene.adventure')
        page.evaluate('(() => { MBB.Center.healAll(__T.S()); __T.save(); __T.go("adventure"); })()')  # 포켓몬 센터에서 치료한 셈
        page.wait_for_selector('.scene.adventure')
    ok(page.locator('.oppcard .tipbox').count() == 1, '모험 화면에 "지난번엔 졌어요" 팁')
    shot(page, 'adv-tip')
    ok(page.evaluate('MBB.Tips.cheer(__T.S(), __adv.opp)'), '3번 지면 응원 모드')
    page.evaluate('__adv.start()'); page.wait_for_selector('.scene.battle .intro')
    ok('응원 모드' in page.locator('.intro .tipbox').inner_text(), '응원 모드 안내')
    page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
    shot(page, 'battle-tipline')
    ok(page.locator('.bmsg .tipline').count() == 1, '배틀 중 한 줄 팁')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
