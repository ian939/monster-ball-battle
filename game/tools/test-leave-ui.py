"""배틀에서 🏠 집으로 · 관장 소개의 팁 모두 보기 · 규칙 설명(방식별). 서버 켠 뒤:  py game/tools/test-leave-ui.py [--shots]"""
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
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'leave-{n}.png'))

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1024, 'height': 690}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    today = page.evaluate('MBB.Store.today()')
    page.evaluate(f'''localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({{starter: true, settings: {{battleMode: "sentence"}}, healDay: "{today}", mons: {{25: {{lv: 8, exp: 0}}, 4: {{lv: 8, exp: 0}}, 7: {{lv: 8, exp: 0}}}}, team: [25, 4, 7], dex: {{25: {{n: 1}}}},
      prog: {{badges: 2, gymStep: 1, league: {{cls: "normal", rank: 3200, wins: 0}}, master: 0, champion: false, defenses: 0, losses: {{"gym2-leader": 3}}}}, stats: {{battles: 2, wins: 0, perfect: 0, lastAcc: 0.4}}}}))''')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('__T.go("adventure")'); page.wait_for_selector('.scene.adventure')
    ok('문장 맞추는 시간이 짧아요' in page.locator('.rulechip-adv').inner_text(), '모험 카드: 문장 방식 규칙 설명')
    page.evaluate('__adv.start()'); page.wait_for_selector('.scene.battle .intro')
    ok(page.locator('.bhome').count() == 1, '관장 소개 화면에 🏠 집 버튼')
    ok('문장 맞추는 시간' in page.locator('.rulebox').inner_text(), '소개: 문장 방식 규칙 설명')
    n = page.evaluate('MBB.Tips.before(__T.S(), __battle.opp).length') if page.evaluate('!!window.__battle') else None
    ok(page.locator('.intro-tip .btn:has-text("팁 모두 보기")').count() == 1, '이기는 팁: 📖 팁 모두 보기 버튼')
    shot(page, 'intro')
    page.click('.intro-tip .btn:has-text("팁 모두 보기")')
    page.wait_for_selector('.tips-modal')
    tips = page.locator('.tips-modal .tip').count()
    ok(tips >= 2, f'창에 팁이 모두 나옴 ({tips}개)')
    shot(page, 'tips')
    over = page.evaluate("(() => { const m = document.querySelector('.tips-modal'); const r = m.getBoundingClientRect(); return Math.max(r.bottom - innerHeight, m.scrollHeight - m.clientHeight); })()")
    ok(over <= 2, f'팁 창이 화면 안 ({over})')
    page.click('.tips-modal .btn:has-text("닫기")')
    page.click('.bhome'); page.wait_for_selector('.scene.home')
    ok(True, '소개 화면에서 🏠 → 바로 집')
    # 배틀 중: 묻고, HP 그대로
    page.evaluate('__T.go("adventure")'); page.wait_for_selector('.scene.adventure')
    page.evaluate('__adv.start()'); page.wait_for_selector('.scene.battle .intro'); page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
    page.evaluate('__battle.B.p[0].hp = 3')
    page.click('.bhome'); page.wait_for_selector('.modal-wrap:has-text("집으로 갈까요")')
    shot(page, 'confirm')
    page.click('.modal-wrap .btn:has-text("계속 싸울래요")')
    ok(page.locator('.scene.battle').count() == 1, '"계속 싸울래요" → 배틀 그대로')
    losses = page.evaluate('MBB.Tips.losses(__T.S(), __battle.opp)')
    page.click('.bhome'); page.click('.modal-wrap .btn:has-text("집으로")'); page.wait_for_selector('.scene.home')
    st = page.evaluate('(() => { const s = __T.S(); return { hp: MBB.Center.hp(s, 25), losses: MBB.Tips.losses(s, MBB.Progress.gymOpponent(2, 1)) }; })()')
    ok(st['hp'] == 3 and st['losses'] == losses, f'집으로 → HP 그대로(3), 진 것으로 안 침 ({st})')
    # 글자 방식이면 글자 규칙 설명
    page.evaluate('(() => { const s = __T.S(); s.settings.battleMode = "letter"; __T.save(); __T.go("adventure"); })()'); page.wait_for_selector('.scene.adventure')
    ok('글자' in page.locator('.rulechip-adv').inner_text(), '글자 방식이면 글자 규칙 설명')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
