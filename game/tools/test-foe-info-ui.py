# 🔍 배틀에서 상대 포켓몬 누르면 정보 (2026-12-08 사용자 요청): py game/tools/test-foe-info-ui.py (서버 8765)
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
OUT = os.path.join(os.path.dirname(__file__), 'shots'); os.makedirs(OUT, exist_ok=True)
fails, errors = [], []
def ok(c, m):
    if not c: fails.append(m)
    print(('✓ ' if c else '✗ ') + m)
OPP = '{ kind: "practice", n: "시험", sprite: "youngster", team: [{ id: 4, lv: 10, hpMul: 30 }], acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "!", bye: "!", bg: "normal" }'
def start(page, mode, mv):
    page.evaluate(f'localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({{starter: true, settings: {{battleMode: "{mode}"}}, mons: {{7: {{lv: 30, exp: 0}}}}, team: [7], dex: {{7: {{n: 1}}}}}}))')
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate(f'(() => {{ MBB.MONS[7].mv = {mv}; __T.go("battle", {{ opp: {OPP} }}); }})()')
    page.wait_for_selector('.start'); page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=20000)
def fits(page):
    return page.evaluate('''(() => { const m = document.querySelector('.foe-info').getBoundingClientRect();
      return m.top >= 0 && m.bottom <= innerHeight && m.left >= 0 && m.right <= innerWidth; })()''')
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in [(1180, 820), (1024, 690)]:
        page = b.new_page(viewport={'width': W, 'height': H}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(URL)
        # 1) 상성 퀴즈 중 (물대포 👍 + 다른 기술): 약점 숨김
        start(page, 'charge', '[[55, 1], [34, 1], [76, 1]]')
        ok(page.evaluate('__battle.menu.quiz'), f'[{W}] 상성 퀴즈 중')
        page.click('.bspr.foe'); page.wait_for_selector('.foe-info')
        t = page.locator('.foe-info').inner_text()
        ok('파이리' in t and '불꽃' in t and '상성 퀴즈 중' in t and '잘 들어요' not in t, f'[{W}] 퀴즈 중엔 타입만, 약점은 숨김')
        page.click('.foe-info .btn'); page.wait_for_selector('.foe-info', state='detached')
        # 2) 퀴즈 없음 (노말 기술만), 영어 충전: 설명 + 약점
        start(page, 'charge', '[[34, 1]]')
        ok(not page.evaluate('__battle.menu.quiz'), f'[{W}] 퀴즈 없음')
        page.click('.foe-box'); page.wait_for_selector('.foe-info')
        x2 = page.locator('.fi-row.x2 .fi-chips').inner_text(); half = page.locator('.fi-row.half .fi-chips').inner_text()
        ok(all(k in x2 for k in ['물', '땅', '바위']) and '불꽃' not in x2, f'[{W}] 파이리 약점: {x2}')
        ok(all(k in half for k in ['불꽃', '풀', '얼음', '벌레', '강철', '페어리']), f'[{W}] 잘 안 들음: {half}')
        desc = page.locator('.fi-desc').inner_text()
        ok(desc and '숨겨' not in desc and '없어요' not in desc, f'[{W}] 도감 설명: {desc}')
        ok('잘 듣는 기술이 없어요' in page.locator('.fi-mine').inner_text(), f'[{W}] 내 기술 안내: {page.locator(".fi-mine").inner_text()}')
        ok(fits(page), f'[{W}] 정보창이 화면 안')
        page.screenshot(path=os.path.join(OUT, f'foe-info-{W}.png'))
        page.click('.foe-info .btn')
        # 3) 문장 배틀: 설명은 숨김 (정답 문장이라), 약점은 보임
        start(page, 'sentence', '[[55, 1], [34, 1]]')
        page.click('.bspr.foe'); page.wait_for_selector('.foe-info')
        ok('문장 배틀 중이라' in page.locator('.fi-desc').inner_text(), f'[{W}] 문장 배틀에선 설명 숨김')
        sents = page.evaluate('Object.values(MBB.SENT[4]).flat()')
        ok(not any(s in page.locator('.foe-info').inner_text() for s in sents), f'[{W}] 정보창에 파이리 도감 문장이 하나도 없음')
        page.click('.foe-info .btn')
        page.close()
    b.close()
ok(not errors, '콘솔 오류 없음' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print('\n실패 %d개' % len(fails) if fails else '\nOK')
sys.exit(1 if fails else 0)
