"""문장 배틀 소리 (Edge TTS). data/sentences.js 의 문장마다 한 파일.
    py tools/gen-sentence-voice.py      (game 폴더에서, 없는 파일만 만든다)
→ assets/voice/sent/<포켓몬>-<어절 수>-<번호>.mp3 (js/sentence.js pick 의 audio 와 같은 이름)
문장을 다시 만들면(tools/build-sentences.py) 이것도 다시 — 같은 이름의 파일은 지우고 돌릴 것."""
import asyncio, json, os, sys
sys.stdout.reconfigure(encoding='utf-8')
import edge_tts

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'assets', 'voice', 'sent')
KO = 'ko-KR-SunHiNeural'


async def one(path, text, sem):
    if os.path.exists(path) and os.path.getsize(path) > 300: return 0
    async with sem:
        for t in range(4):
            try:
                await edge_tts.Communicate(text, KO, rate='-12%').save(path); return 1
            except Exception as e:
                if t == 3: print('실패', text, e)
                await asyncio.sleep(1 + t * 2)
    return 0


async def main():
    os.makedirs(OUT, exist_ok=True)
    s = open(os.path.join(ROOT, 'data', 'sentences.js'), encoding='utf-8').read()
    data = json.loads(s[s.index('{', s.index('MBB.SENT')):s.rindex('}') + 1])
    jobs = []
    for i, r in data.items():
        for n, lst in r.items():
            for k, t in enumerate(lst): jobs.append((os.path.join(OUT, f'{i}-{n}-{k}.mp3'), t))
    sem = asyncio.Semaphore(6)
    made = sum(await asyncio.gather(*[one(p, t, sem) for p, t in jobs]))
    have = sum(1 for p, _ in jobs if os.path.exists(p) and os.path.getsize(p) > 300)
    print(f'문장 {len(jobs)} · 새로 만듦 {made} · 있는 파일 {have}')

asyncio.run(main())
