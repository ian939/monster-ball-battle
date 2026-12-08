"""기술 PP (영어 충전 배틀의 성장 유형용, 2026-12-08). PokeAPI 캐시(tools/cache/move) → data/move-pp.js (MBB.MOVE_PP[기술 번호] = PP)
    py tools/build-move-pp.py      (game 폴더에서)"""
import json, os, sys, subprocess
sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.join(os.path.dirname(__file__), '..')
CACHE = os.path.join(os.path.dirname(__file__), 'cache', 'move')
ids = json.loads(subprocess.run(['node', '-e', "const M=require('./tools/load.js')('data/pokemon.js');process.stdout.write(JSON.stringify(Object.keys(M.MOVES)))"],
                                cwd=ROOT, capture_output=True, text=True, encoding='utf-8', check=True).stdout)
pp, miss = {}, []
for i in ids:
    p = os.path.join(CACHE, f'{i}.json')
    if os.path.exists(p): pp[i] = json.load(open(p, encoding='utf-8')).get('pp') or 20
    else: miss.append(i)
with open(os.path.join(ROOT, 'data', 'move-pp.js'), 'w', encoding='utf-8') as f:
    f.write('// 자동 생성: py tools/build-move-pp.py — 기술 PP (PokeAPI). 영어 충전 배틀: PP 많으면 ⚡순발형, 적으면 🌱대기만성형\nwindow.MBB = window.MBB || {};\nMBB.MOVE_PP = '
            + json.dumps(pp, separators=(',', ':')) + ';\n')
c = {}
for v in pp.values(): c[v] = c.get(v, 0) + 1
print('기술', len(pp), '없음', miss[:10], 'PP 분포', sorted(c.items()))
