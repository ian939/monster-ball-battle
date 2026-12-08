# 🎡 레벨 돌림판 화면 (2026-12-08): py game/tools/test-wheel-ui.py (서버 8765)
import sys, os
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
OUT = os.path.join(os.path.dirname(__file__), 'shots'); os.makedirs(OUT, exist_ok=True)
fails, errors = [], []
def ok(c, m):
    if not c: fails.append(m)
    print(('✓ ' if c else '✗ ') + m)
STUB = '{ sfx() {}, voice() {}, play() {}, toast() {} }'
def open_ball(page, mid, kind, mons):
    page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, mons: %s, team: [25], dex: {25: {n: 1}}}))' % mons)
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate('''(() => { const isNew = !MBB.Store.get().mons[%d]; MBB.Store.addMon(%d, "%s");
      void import("./js/scenes/open.js?v=" + APP_VERSION).then((m) => m.showOpen({ id: %d, kind: "%s", grade: 2, candy: 6, isNew }, %s, { again: () => {}, dex: () => {} })); })()''' % (mid, mid, kind, mid, kind, STUB))
    page.wait_for_selector('.lvw-box', timeout=15000)
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1180, 820), (1024, 690)]:
        page = b.new_page(viewport={'width': W, 'height': H}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        # 1) 새 포켓몬 + 마스터볼: 12칸, 기준 = 최고 Lv30
        open_ball(page, 7, 'master', '{25: {lv: 30, exp: 0}, 4: {lv: 12, exp: 0}}')
        ok(page.locator('.lvw-lab').count() == 9, f'[{W}] 마스터볼 돌림판 9칸')
        labs = page.locator('.lvw-lab b').all_inner_texts()
        ok(labs[:-1] == ['10', '15', '20', '25', '26', '27', '28', '29'] and labs[-1] == '31', f'[{W}] 칸 글자 10 15 20 25 26 27 28 29, +1 칸 31 ({labs[0]}…{labs[-1]})')
        ok(page.evaluate('[...document.querySelectorAll(".lvw-lab b")].every((e) => getComputedStyle(e).display === "block")'), f'[{W}] 칸 숫자가 모두 보임 (금색 칸 포함)')
        ok(page.locator('.open-btns.hide').count() == 1, f'[{W}] 멈추기 전엔 "한 번 더" 버튼 숨김')
        page.screenshot(path=os.path.join(OUT, f'wheel-spin-{W}.png'))
        # 겹침: 돌림판이 포켓몬 그림·이름과 겹치지 않음
        ov = page.evaluate('''(() => { const a = document.querySelector('.lvw-box').getBoundingClientRect();
          return [...document.querySelectorAll('.open-stage, .open-info, .open-btns')].some((e) => { const r = e.getBoundingClientRect(); return r.width && !(a.right <= r.left || a.left >= r.right || a.bottom <= r.top || a.top >= r.bottom); })
            || a.top < 0 || a.bottom > innerHeight || a.right > innerWidth; })()''')
        ok(not ov, f'[{W}] 돌림판이 그림·이름과 안 겹치고 화면 안')
        page.click('.lvw-stop')
        page.wait_for_function('window.__wheel && __wheel.done', timeout=15000)
        roll = page.evaluate('__wheel.roll')
        # 바늘(위) 아래 칸 = 결과 칸
        under = page.evaluate('''(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.lvw-disc')).transform);
          const a = ((Math.atan2(m.b, m.a) * 180 / Math.PI) + 360) % 360; const n = __wheel.roll.wheel.length; return Math.floor((((360 - a) % 360) + 360) % 360 / (360 / n)); })()''')
        ok(under == roll['idx'], f'[{W}] 바늘이 가리킨 칸 = 결과 칸 ({under} / {roll["idx"]})')
        lv = page.evaluate('MBB.Store.get().mons[7].lv')
        ok(lv == roll['lv'] and 10 <= lv <= 31, f'[{W}] 새 포켓몬 레벨 = 돌림판 결과 Lv{lv}')
        ok(f'Lv{lv}' in page.locator('.lvw-res').inner_text(), f'[{W}] 결과 글: {page.locator(".lvw-res").inner_text()}')
        page.wait_for_selector('.open-btns:not(.hide)')
        ok(True, f'[{W}] 멈춘 뒤 버튼이 나옴')
        page.screenshot(path=os.path.join(OUT, f'wheel-done-{W}.png'))
        # 2) 이미 가진 포켓몬 (Lv12, 최고 30) + 몬스터볼: 11칸, 결과가 높으면 올라감
        open_ball(page, 4, 'monster', '{25: {lv: 30, exp: 0}, 4: {lv: 12, exp: 0}}')
        ok(page.locator('.lvw-lab').count() == 8, f'[{W}] 몬스터볼 돌림판 8칸')
        ok('지금 Lv12' in page.locator('.lvw-res').inner_text(), f'[{W}] 가진 포켓몬: "지금 Lv12. 더 높게 나오면 올라가요!"')
        page.wait_for_function('window.__wheel && __wheel.done', timeout=20000)  # 안 눌러도 저절로 멈춤
        roll = page.evaluate('__wheel.roll'); lv = page.evaluate('MBB.Store.get().mons[4].lv')
        txt = page.locator('.lvw-res').inner_text()
        if roll['lv'] > 12: ok(roll['up'] and lv == roll['lv'] and '올랐어요' in txt, f'[{W}] 안 눌러도 멈추고, Lv12 → Lv{lv}')
        else: ok(not roll['up'] and lv == 12 and '그대로' in txt, f'[{W}] 안 눌러도 멈추고, Lv{roll["lv"]} 나와 Lv12 그대로')
        # 3) 가진 포켓몬이 이미 최고(Lv30)면 그대로
        open_ball(page, 25, 'monster', '{25: {lv: 30, exp: 5}}')
        page.click('.lvw-stop'); page.wait_for_function('window.__wheel && __wheel.done', timeout=15000)
        ok(page.evaluate('MBB.Store.get().mons[25].lv') == 30 and '그대로' in page.locator('.lvw-res').inner_text(), f'[{W}] 최고 레벨 포켓몬은 그대로 ({page.locator(".lvw-res").inner_text()})')
        page.close()
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
exit(1 if fails else 0)
