"""타입별 배틀 이펙트를 한 장씩 찍는다 (맞는 순간 직후). 서버 켠 뒤:  py game/tools/shot-vfx.py
→ game/tools/shots/vfx-<타입>.png + vfx-sheet.png (모아 보기)"""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), 'shots')
TYPES = ['fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy', 'normal']
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={'width': 1180, 'height': 820})
    page.goto('http://localhost:8765/index.html?test'); page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter:true, mons:{6:{lv:30,exp:0}}, team:[6], dex:{6:{n:1}}}))'); page.reload()
    page.wait_for_selector('.scene.home')
    page.evaluate('__T.go("battle", { opp: MBB.Progress.practiceOpponent(__T.S(), MBB.rng("v")) })')
    page.wait_for_selector('.start'); page.click('.start')
    page.wait_for_function('window.__battle && __battle.menu', timeout=15000)
    files = []
    for t in TYPES:
        page.evaluate(f'(() => {{ const b = __battle; window.__shot = b.vfx.attack("{t}", b.meImg, b.foeImg, {{ strong: true, eff: 2, perfect: false }}); }})()')
        page.evaluate('__shot.contact')
        time.sleep(float(os.environ.get("VFX_T", "0.12")))
        f = os.path.join(OUT, f'vfx-{t}.png'); page.screenshot(path=f, clip={'x': 0, 'y': 0, 'width': 1180, 'height': 470}); files.append(f)
        time.sleep(0.6)
    b.close()
ims = [Image.open(f).resize((590, 235)) for f in files]
sheet = Image.new('RGB', (590 * 3, 235 * 6))
for i, im in enumerate(ims): sheet.paste(im, ((i % 3) * 590, (i // 3) * 235))
sheet.save(os.path.join(OUT, 'vfx-sheet.png')); print('ok', len(files))
