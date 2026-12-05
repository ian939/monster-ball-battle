"""포켓몬 센터·HP 유지. 서버 켠 뒤:  py game/tools/test-center-ui.py [--shots]"""
import sys, os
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
    if SHOTS: page.screenshot(path=os.path.join(OUT, f'pc-{n}.png'))

def lose_battle(page):
    # 첫 체육관 관장에게 아주 약한 팀으로 져 본다 (상대 HP·공격 크게)
    page.evaluate('''(() => { const o = MBB.Progress.gymOpponent(0, 1); o.team = o.team.map((t) => Object.assign({}, t, { lv: 90, hpMul: 9 }));
      window.__opp = o; __T.go("battle", { opp: o }); })()''')
    page.wait_for_selector('.scene.battle .intro')
    page.click('.start')
    for _ in range(60):
        page.wait_for_function('window.__battle && (__battle.menu || __battle.result || document.querySelector(".swaps"))', timeout=30000)
        if page.evaluate('!!__battle.result'): break
        if page.evaluate('!__battle.menu'):  # 쓰러져서 다음 포켓몬 고르기
            page.wait_for_timeout(300)
            page.evaluate('(() => { const i = __battle.B.p.findIndex((m) => m.hp > 0); if (i >= 0 && __battle.swap) __battle.swap(i); })()')
            page.wait_for_timeout(300)
            continue
        page.evaluate('setTimeout(() => __battle.menu.pick(0), 0)')
        page.wait_for_function('window.__arrows && document.querySelector(".dpad.on")', timeout=15000)
        page.evaluate('(() => { const a = __arrows; a.seq.forEach((d) => a.press(d)); })()')
    return page.evaluate('__battle.result.win')

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    today = page.evaluate('MBB.Store.today()')
    page.evaluate(f'''localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({{starter: true, coins: 0, healDay: "{today}",
      mons: {{25: {{lv: 5, exp: 0}}, 4: {{lv: 5, exp: 0}}, 7: {{lv: 30, exp: 0}}}}, team: [25, 4, 7], dex: {{25: {{n: 1}}, 4: {{n: 1}}, 7: {{n: 1}}}}}}))''')
    page.reload(); page.wait_for_selector('.scene.home')

    # 지면 HP 가 남고(쓰러짐), 결과에 센터 버튼
    page.evaluate('(() => { const s = MBB.Store.get(); s.team = [25, 4]; MBB.Store.save(); })()')
    win = lose_battle(page)
    ok(win is False, '약한 팀으로 졌다')
    st = page.evaluate('(() => { const s = MBB.Store.get(); return { f25: MBB.Center.fainted(s, 25), f4: MBB.Center.fainted(s, 4), free: !!s.freeHeal }; })()')
    ok(st['f25'] and st['f4'] and st['free'], f'진 뒤 HP 그대로(쓰러짐) + 무료 치료 ({st})')
    ok(page.locator('.result-wrap .btn.red:has-text("치료하고")').count() == 1, '결과에 "🏥 치료하고 다시 도전"')
    shot(page, 'lose')
    page.evaluate('__battle.result.next()')
    page.wait_for_selector('.scene.pcenter')
    ok(page.locator('.pc-opt.free').count() == 1, '센터: 🎁 무료 치료가 보임')
    ok(page.locator('.pc-opt.coin[disabled]').count() == 1, '센터: 코인 0개면 코인 치료 잠김')
    ok(page.locator('.pc-mon.down').count() == 2, '쓰러진 포켓몬 2마리 표시')
    shot(page, 'center')
    over = page.evaluate("Math.max(...[...document.querySelectorAll('.pc-opt, .pc-back')].map((e) => e.getBoundingClientRect().bottom)) - innerHeight")
    ok(over <= 0, f'센터 버튼이 화면 안 ({over})')

    # 모두 쓰러진 채로 배틀에 가면 센터 안내
    page.evaluate('__T.go("battle", { opp: window.__opp })')
    page.wait_for_function('window.__battle && __battle.allFainted')
    ok(page.locator('.intro.allfaint .btn:has-text("포켓몬 센터")').count() == 1, '모두 쓰러지면 배틀 대신 센터 안내')
    page.click('.intro.allfaint .btn.red'); page.wait_for_selector('.scene.pcenter')

    # 무료 치료
    page.click('.pc-opt.free')
    page.wait_for_selector('.pc-nurse:has-text("다 나았어요")')
    st = page.evaluate('(() => { const s = MBB.Store.get(); return { hurt: MBB.Center.hurt(s).length, free: !!s.freeHeal }; })()')
    ok(st['hurt'] == 0 and not st['free'], '무료 치료 → 모두 회복, 무료는 한 번')
    ok(page.locator('.pc-back:has-text("다시 도전")').count() == 1, '배틀에서 왔으면 "다시 도전!"')

    # 퀴즈 치료: 틀리면 다른 문제, 맞히면 치료
    page.evaluate('(() => { const s = MBB.Store.get(); MBB.Center.setHp(s, 25, 0); MBB.Store.save(); __T.go("center", { back: { name: "adventure" } }); })()')
    page.wait_for_selector('.scene.pcenter .pc-opt.quiz')
    coins0 = page.evaluate('MBB.Store.get().coins')
    page.click('.pc-opt.quiz'); page.wait_for_selector('.qz-opt')
    shot(page, 'quiz')
    id1 = page.evaluate('__center.q.q.id')
    page.evaluate('(() => { const q = __center.q.q; __center.q.choose((q.answer + 1) % q.choices.length); })()')
    ok(page.evaluate('__center.q.ok') is False and page.evaluate('MBB.Center.fainted(MBB.Store.get(), 25)'), '틀리면 치료 안 됨')
    page.evaluate('__center.q.next()'); page.wait_for_selector('.qz-tag:has-text("다시")')
    ok(page.evaluate('__center.q.q.id') != id1, '틀리면 다른 문제')
    page.evaluate('__center.q.choose(__center.q.q.answer)')
    page.evaluate('__center.q.next()')
    page.wait_for_selector('.pc-nurse:has-text("다 나았어요")')
    ok(not page.evaluate('MBB.Center.hurt(MBB.Store.get()).length') and page.evaluate('MBB.Store.get().coins') == coins0, '맞히면 공짜로 치료 (코인 그대로)')

    # 코인 치료
    page.evaluate('(() => { const s = MBB.Store.get(); s.coins = 2; MBB.Center.setHp(s, 4, 3); MBB.Store.save(); __T.go("center", {}); })()')
    page.wait_for_selector('.pc-opt.coin:not([disabled])')
    page.click('.pc-opt.coin'); page.wait_for_selector('.pc-nurse:has-text("다 나았어요")')
    ok(page.evaluate('MBB.Store.get().coins') == 1, '1코인 치료')

    # 모험 화면 배지 + 팀 HP 막대 + 배틀 소개 HP
    page.evaluate('(() => { const s = MBB.Store.get(); MBB.Center.setHp(s, 25, 3); MBB.Store.save(); __T.go("adventure"); })()')
    page.wait_for_selector('.scene.adventure')
    ok(page.locator('.pc-btn .pc-badge').count() == 1, '모험: 다치면 센터 버튼에 ! 표시')
    page.evaluate('__T.go("team")'); page.wait_for_selector('.scene.team')
    ok(page.locator('.tslot .t-hp').count() == 2, '내 포켓몬: 팀 칸에 HP 막대')
    page.evaluate('__T.go("battle", { opp: MBB.Progress.gymOpponent(0, 0) })'); page.wait_for_selector('.scene.battle .intro')
    ok(page.locator('.intro .lu-hp').count() >= 1 and page.locator('.intro .pc-tip .btn').count() == 1, '배틀 소개: HP 막대 + 센터 버튼')
    page.click('.start'); page.wait_for_function('window.__battle && __battle.B')
    ok(page.evaluate('__battle.B.p[0].hp') == 3, '저장된 HP(3)로 배틀 시작')

    # 연습 배틀은 다치지 않음
    page.evaluate('__T.go("battle", { opp: MBB.Progress.practiceOpponent(MBB.Store.get(), MBB.Store.rng("t")) })'); page.wait_for_selector('.scene.battle .intro')
    ok(page.locator('.pc-tip:has-text("연습")').count() == 1, '연습 배틀: "다치지 않아요" 안내')
    page.click('.start'); page.wait_for_function('window.__battle && __battle.B')
    ok(page.evaluate('__battle.B.p[0].hp === __battle.B.p[0].max'), '연습 배틀은 HP 가득')

    # 다음 날 자동 회복
    page.evaluate('(() => { const s = MBB.Store.get(); s.healDay = "2000-01-01"; MBB.Store.save(); })()')
    page.reload(); page.wait_for_selector('.scene.home')
    ok(not page.evaluate('MBB.Center.hurt(MBB.Store.get()).length'), '다음 날 앱을 켜면 모두 회복')
    page.wait_for_selector('.toast:has-text("하룻밤")', timeout=5000)
    ok(True, '🌙 회복 알림')
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
