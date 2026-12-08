"""영어 충전 배틀 단어 소리 (Edge TTS, 미국 영어). data/words.js → assets/voice/word/<id>.mp3 (없는 파일만)
    py tools/gen-word-voice.py      (game 폴더에서)"""
import asyncio, json, os, sys
sys.stdout.reconfigure(encoding='utf-8')
import edge_tts
ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'assets', 'voice', 'word')
EN = 'en-US-AnaNeural'

async def one(path, text, sem):
    if os.path.exists(path) and os.path.getsize(path) > 300: return 0
    async with sem:
        for t in range(4):
            try:
                await edge_tts.Communicate(text, EN, rate='-15%').save(path); return 1
            except Exception as e:
                if t == 3: print('실패', text, e)
                await asyncio.sleep(1 + t * 2)
    return 0

async def main():
    os.makedirs(OUT, exist_ok=True)
    s = open(os.path.join(ROOT, 'data', 'words.js'), encoding='utf-8').read()
    words = json.loads(s[s.index('[', s.index('MBB.WORDS')):s.rindex(']') + 1])
    sem = asyncio.Semaphore(6)
    made = sum(await asyncio.gather(*[one(os.path.join(OUT, w['id'] + '.mp3'), w['en'], sem) for w in words]))
    print(f'단어 {len(words)} · 새로 만듦 {made}')

asyncio.run(main())
