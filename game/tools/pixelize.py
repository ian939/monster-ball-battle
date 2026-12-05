"""Codex 원본 그림 → 게임용 도트 배경.  py tools/pixelize.py   (game 폴더에서)
assets/art-src/bg-<이름>.png → 16:9 가운데 자르기 → 480×270 (박스 축소) → 48색 → assets/bg/<이름>.png
끝나면 data/art.js 에 있는 그림 목록(MBB.ART)을 쓴다 — 게임은 목록에 있는 것만 배경으로 쓴다."""
import glob, os, sys, hashlib
sys.stdout.reconfigure(encoding='utf-8')
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC, OUT = os.path.join(ROOT, 'assets', 'art-src'), os.path.join(ROOT, 'assets', 'bg')
W, H, COLORS = 480, 270, 48
os.makedirs(OUT, exist_ok=True)
names, seen = [], {}
for f in sorted(glob.glob(os.path.join(SRC, 'bg-*.png'))):
    name = os.path.basename(f)[3:-4]
    md5 = hashlib.md5(open(f, 'rb').read()).hexdigest()
    if md5 in seen:  # 동시에 그리다 그림이 뒤바뀐 적 있음 (common-codex-imagegen-parallel)
        print(f'!! {name} 이(가) {seen[md5]} 와 같은 그림 — 건너뜀, 다시 그릴 것'); continue
    seen[md5] = name
    im = Image.open(f)
    if im.mode in ('RGBA', 'LA', 'P'):  # 투명한 곳(하늘 등)이 검게 되지 않게 하늘색 그라데이션을 깐다
        im = im.convert('RGBA')
        sky = Image.new('RGBA', im.size)
        for y in range(im.size[1]):
            k = y / im.size[1]
            c = (int(120 + 110 * k), int(196 + 45 * k), int(248 + 7 * k), 255)
            sky.paste(c, (0, y, im.size[0], y + 1))
        im = Image.alpha_composite(sky, im)
    im = im.convert('RGB')
    w, h = im.size
    if w / h > W / H:
        nw = int(h * W / H); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w * H / W); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    im = im.resize((W, H), Image.BOX).quantize(colors=COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    im.save(os.path.join(OUT, f'{name}.png'), optimize=True)
    names.append(name)
    print('ok', name, os.path.getsize(os.path.join(OUT, f'{name}.png')) // 1024, 'KB')
with open(os.path.join(ROOT, 'data', 'art.js'), 'w', encoding='utf-8') as fp:
    fp.write('// 자동 생성: py tools/pixelize.py — 있는 도트 배경 목록\nwindow.MBB = window.MBB || {};\nMBB.ART = ' + repr(names).replace("'", '"') + ';\n')
print('배경', len(names), '장')
