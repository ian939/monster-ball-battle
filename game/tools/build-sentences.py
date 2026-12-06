"""문장 배틀용 도감 문장 (2026-12-07). PokeAPI 캐시(tools/cache/pokemon-species)의 한국어 도감 설명에서
3~6어절 문장을 골라 포켓몬마다 길이별로 2개씩 → data/sentences.js (MBB.SENT[id] = { 3: [문장], 4: [...], 5: [...], 6: [...] })
    py tools/build-sentences.py      (game 폴더에서)
걸러 내는 것: 숫자·영문·괄호·따옴표·말줄임, 한 어절 7글자 이상, "~다/~요"로 안 끝나는 것, 띄어쓰기만 다른 중복.
모자라면 진화 가족(앞·뒤 단계)의 문장을 빌린다. 문장을 바꾸면 tools/gen-sentence-voice.py 도 다시."""
import json, os, re, subprocess, sys
sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.join(os.path.dirname(__file__), '..')
CACHE = os.path.join(os.path.dirname(__file__), 'cache', 'pokemon-species')
PER = 2  # 길이마다 몇 개

mons = json.loads(subprocess.run(['node', '-e', "const M=require('./tools/load.js')('data/pokemon.js','data/types.js');process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(M.MONS).map(([k,m])=>[k,{n:m.n,t:m.t.map(x=>M.TYPES[x].n),pre:m.pre||null,ev:(m.ev||[]).map(e=>e.to)}]))))"],
                             cwd=ROOT, capture_output=True, text=True, encoding='utf-8', check=True).stdout)

BAD = re.compile(r'[0-9A-Za-z()\[\]"“”‘’\'…~·/:;「」『』%]')
END = re.compile(r'(다|요)[.!]?$')
START_BAD = {'하지만', '그러나', '그래서', '그리고', '그러면', '게다가', '또한', '따라서', '그런데', '이', '그', '저', '이것은', '그것은', '이때', '그때', '때문에', '반면'}


def clean(t):
    t = re.sub(r'[\s­\u000c]+', ' ', t).strip()
    return t


def sentences(text):
    out = []
    for s in re.split(r'(?<=[.!?])\s+', clean(text)):
        s = s.strip()
        if not s or BAD.search(s) or '?' in s: continue
        w = s.split(' ')
        if not 3 <= len(w) <= 6: continue
        if any(len(x.rstrip('.!')) > 6 for x in w): continue
        if not END.search(w[-1]): continue
        if w[0] in START_BAD: continue  # 앞 문장이 있어야 뜻이 통함
        if not s.endswith(('.', '!')): s += '.'
        out.append(s)
    return out


def score(s):
    # 마침표가 원래 있던 새 게임 문장, 짧은 어절일수록 좋음
    w = s.split(' ')
    return sum(len(x) for x in w) / len(w)


def own(i):
    p = os.path.join(CACHE, f'{i}.json')
    if not os.path.exists(p): return []
    d = json.load(open(p, encoding='utf-8'))
    seen, out = set(), []
    for e in d['flavor_text_entries']:
        if e['language']['name'] != 'ko': continue
        for s in sentences(e['flavor_text']):
            k = re.sub(r'[\s.!]', '', s)
            if k in seen: continue
            seen.add(k); out.append(s)
    return out


cache = {i: own(i) for i in mons}
def family(i):
    out, todo, seen = [], [i], set()
    while todo:
        x = todo.pop(0)
        if x in seen or x not in mons: continue
        seen.add(x); out.append(x)
        m = mons[x]
        if m['pre']: todo.append(str(m['pre']))
        todo += [str(t) for t in m['ev']]
    return out


SENT, borrowed, missing = {}, 0, 0
for i in mons:
    res = {}
    for n in (3, 4, 5, 6):
        pick = sorted([s for s in cache[i] if len(s.split(' ')) == n], key=score)[:PER]
        if len(pick) < PER:  # 진화 가족에서 빌림
            for f in family(i)[1:]:
                more = sorted([s for s in cache[f] if len(s.split(' ')) == n and s not in pick], key=score)
                pick += more[:PER - len(pick)]
                if len(pick) >= PER: break
            if pick: borrowed += 1
        if not pick: missing += 1
        res[n] = pick
    if not any(res.values()):  # 도감 문장이 하나도 없으면 기본 문장
        nm, t = mons[i]['n'], mons[i]['t'][0]
        c = ord(nm[-1]) - 0xac00
        nm2 = nm + ('은' if 0 <= c < 11172 and c % 28 else '는')
        res = {3: [f'{nm2} {t} 포켓몬이다.'], 4: [f'{nm2} {t} 타입 포켓몬이다.'], 5: [f'{nm2} 힘이 센 {t} 포켓몬이다.'], 6: [f'{nm2} 아주 힘이 센 {t} 포켓몬이다.']}
    SENT[i] = res

with open(os.path.join(ROOT, 'data', 'sentences.js'), 'w', encoding='utf-8') as f:
    f.write('// 자동 생성: py tools/build-sentences.py — 문장 배틀용 도감 문장 (어절 3~6개, 포켓몬마다 길이별 2개)\nwindow.MBB = window.MBB || {};\nMBB.SENT = '
            + json.dumps(SENT, ensure_ascii=False, separators=(',', ':')) + ';\n')
total = sum(len(v) for r in SENT.values() for v in r.values())
print(f'포켓몬 {len(SENT)} · 문장 {total} · 진화 가족에서 빌린 칸 {borrowed} · 빈 칸 {missing}')
for i in ['25', '4', '7', '150']: print(mons[i]['n'], SENT[i])
