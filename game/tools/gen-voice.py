"""음성 미리 녹음 (Edge TTS, ko-KR-SunHiNeural). 없는 파일만 만든다.
    py tools/gen-voice.py          (game 폴더에서)
  assets/voice/mon/<id>.mp3   포켓몬 이름 (볼 열기·진화)
  assets/voice/line/<key>.mp3 짧은 대사 (LINES)
"""
import asyncio, json, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')
import edge_tts

ROOT = os.path.join(os.path.dirname(__file__), '..')
VOICE = 'ko-KR-SunHiNeural'
LINES = {
    'who': '누구일까?',
    'new': '새로 만났어요! 도감에 등록했어요.',
    'again': '또 만났네요! 사탕을 받았어요.',
    'super': '효과가 굉장해요!',
    'perfect': '완벽해요!',
    'win': '이겼다!',
    'lose': '아쉬워요. 다시 도전해 봐요!',
    'badge': '배지를 받았어요!',
    'evolve': '어? 모습이 바뀌고 있어요!',
    'evolved': '짜잔! 진화했어요!',
    'look': '화살표를 잘 보고 외워요!',
    'press': '이제 눌러요!',
    'champion': '지온이가 포켓몬 월드 챔피언이 되었어요!',
    'promo': '한 클래스 올라갔어요!',
    'masters': '마스터즈 에이트에 들어갔어요!',
    'gold': '황금 집게! 이번엔 꼭 잡혀요!',
    'finisher': '거다이맥스!',
    'mega': '메가진화!',
    'zmove': '제트 기술!',
    'power': '필살기 준비 완료!',
    'quizok': '정답! 잘 듣는 기술이에요!',
}


def names():
    s = open(os.path.join(ROOT, 'data', 'pokemon.js'), encoding='utf-8').read()
    mons = json.loads(re.search(r'MBB\.MONS = (\{.*?\});\n', s, re.S).group(1))
    return {k: v['n'] for k, v in mons.items()}


async def one(text, path, sem):
    if os.path.exists(path) and os.path.getsize(path) > 500:
        return 0
    async with sem:
        for t in range(3):
            try:
                await edge_tts.Communicate(text, VOICE, rate='-5%').save(path)
                return 1
            except Exception as e:
                if t == 2:
                    print('실패', path, e)
                await asyncio.sleep(1 + t)
    return 0


async def main():
    os.makedirs(os.path.join(ROOT, 'assets', 'voice', 'mon'), exist_ok=True)
    os.makedirs(os.path.join(ROOT, 'assets', 'voice', 'line'), exist_ok=True)
    sem = asyncio.Semaphore(6)
    jobs = [one(n + '!', os.path.join(ROOT, 'assets', 'voice', 'mon', f'{i}.mp3'), sem) for i, n in names().items()]
    jobs += [one(t, os.path.join(ROOT, 'assets', 'voice', 'line', f'{k}.mp3'), sem) for k, t in LINES.items()]
    made = sum(await asyncio.gather(*jobs))
    print(f'새로 만듦 {made} / 전체 {len(jobs)}')

asyncio.run(main())
