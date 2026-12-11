"""교체 (2026-12-11): 상성 퀴즈 차례에도 교체 가능(취소하면 퀴즈 그대로), 못 바꿀 땐 이유 알림. 서버 켠 뒤:  py game/tools/test-swap-ui.py [--shots]"""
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
OPP = '''__T.go("battle", { opp: { kind: "practice", n: "시험 트레이너", sprite: "youngster", team: [{ id: 43, lv: 20, hpMul: 3 }, { id: 1, lv: 20, hpMul: 8 }],
        acc: [0.1, 0.2], ai: 1, stage: "gymA", party: 3, hi: "시험!", bye: "끝!", bg: "grass" } })'''
def start(page, save):
    page.evaluate('(s) => { localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify(s)); }', save)
    page.reload(); page.wait_for_selector('.scene.home')
    page.evaluate(OPP)
    page.wait_for_selector('.start'); page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=30000)
swapbtn = '.side .btn:has-text("교체")'
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1024, 'height': 690}, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    # 파이리 + 꼬부기, 풀 타입 상대 → 상성 퀴즈가 나오는 판
    start(page, {'starter': True, 'settings': {'battleMode': 'letter'}, 'mons': {'4': {'lv': 30, 'exp': 0}, '7': {'lv': 30, 'exp': 0}}, 'team': [4, 7], 'dex': {'4': {'n': 1}, '7': {'n': 1}}})
    ok(page.evaluate('__battle.menu.quiz'), '상성 퀴즈 차례')
    ok('off' not in page.get_attribute(swapbtn, 'class'), '퀴즈 차례에도 교체 버튼이 켜져 있음')
    page.tap(swapbtn); page.wait_for_selector('.swaps')
    ok(page.locator('.swapbtn').count() == 2, '교체 목록이 열림')
    if SHOTS: page.screenshot(path=os.path.join(OUT, 'swap-quiz.png'))
    page.click('.swaps .btn:has-text("취소")')
    page.wait_for_function('window.__battle.menu && __battle.menu.quiz', timeout=5000)
    ok(page.evaluate('__battle.menu.quiz') and page.locator('.tq').count() == 1, '취소하면 상성 퀴즈가 다시 나옴')
    page.tap(swapbtn); page.wait_for_selector('.swaps')
    page.evaluate('__battle.swap(1)')
    page.wait_for_function('__battle.B.pi === 1 && window.__battle.menu', timeout=20000)
    time.sleep(0.3)
    st = page.evaluate('({ pi: __battle.B.pi, now: !!__battle.B.quizNow, quiz: __battle.menu.quiz })')
    ok(st['pi'] == 1 and not st['now'] and not st['quiz'], f'꼬부기로 교체 → 퀴즈는 넘어감 ({st})')
    # 한 마리뿐 → 버튼은 흐리지만 누르면 이유 알림
    start(page, {'starter': True, 'settings': {'battleMode': 'letter'}, 'mons': {'4': {'lv': 30, 'exp': 0}}, 'team': [4], 'dex': {'4': {'n': 1}}})
    ok('off' in page.get_attribute(swapbtn, 'class'), '한 마리뿐이면 교체 버튼이 흐림')
    page.tap(swapbtn); time.sleep(0.3)
    t = page.evaluate('[...document.querySelectorAll(".toast")].map((e) => e.textContent).join("|")')
    ok('바꿀 수 있는 포켓몬이 없어요' in t and page.locator('.swaps').count() == 0, f'누르면 이유를 알려 줌 ({t})')
    if SHOTS: page.screenshot(path=os.path.join(OUT, 'swap-none.png'))
    b.close()
print('오류:', errors if errors else '없음')
print('실패 ' + str(len(fails)) if fails else 'OK')
sys.exit(1 if fails or errors else 0)
