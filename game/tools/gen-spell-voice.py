"""글자 배틀 소리 (Edge TTS). 글자 하나씩 + 기술 이름.
    py tools/gen-spell-voice.py      (game 폴더에서, 없는 파일만 만든다)
→ assets/voice/syl/<글자 코드 16진수>.mp3 (js/spellpad.js sylSrc) · assets/voice/move/<기술 번호>.mp3 (moveSrc)
글자 목록·읽는 이름은 js/spell.js 에서 가져온다 (가짜 글자도 이 글자들 안에서만 고름)."""
import asyncio, json, os, subprocess, sys
sys.stdout.reconfigure(encoding='utf-8')
import edge_tts

ROOT = os.path.join(os.path.dirname(__file__), '..')
KO = 'ko-KR-SunHiNeural'
JS = r"""
const MBB = require('./tools/load.js')('data/pokemon.js', 'data/types.js', 'js/rng.js', 'js/spell.js');
const ids = [...new Set(Object.values(MBB.MONS).flatMap((m) => m.mv.map(([mid]) => mid)))];
const moves = {}; ids.forEach((mid) => { moves[mid] = MBB.Spell.word(mid).join(''); });
process.stdout.write(JSON.stringify({ syl: [...MBB.Spell.syllables()], moves }));
"""


async def one(path, text, rate, sem):
    if os.path.exists(path) and os.path.getsize(path) > 300: return 0
    async with sem:
        for t in range(3):
            try:
                await edge_tts.Communicate(text, KO, rate=rate).save(path); return 1
            except Exception as e:
                if t == 2: print('실패', text, e)
                await asyncio.sleep(1 + t)
    return 0


async def main():
    data = json.loads(subprocess.run(['node', '-e', JS], cwd=ROOT, capture_output=True, text=True, encoding='utf-8', check=True).stdout)
    sd, md = os.path.join(ROOT, 'assets', 'voice', 'syl'), os.path.join(ROOT, 'assets', 'voice', 'move')
    os.makedirs(sd, exist_ok=True); os.makedirs(md, exist_ok=True)
    sem = asyncio.Semaphore(6)
    jobs = [one(os.path.join(sd, f'{ord(s):x}.mp3'), s, '-10%', sem) for s in data['syl']]
    jobs += [one(os.path.join(md, f'{mid}.mp3'), f'{name}!', '+0%', sem) for mid, name in data['moves'].items()]
    made = sum(await asyncio.gather(*jobs))
    print(f"글자 {len(data['syl'])} · 기술 이름 {len(data['moves'])} · 새로 만듦 {made}")

asyncio.run(main())
