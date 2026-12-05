"""영어 퀴즈 소리 (Edge TTS). 질문은 한국어·영어 부분을 나눠 각자 목소리로, 보기는 영어로.
    py tools/gen-quiz-voice.py          (game 폴더에서, 없는 파일만 만든다)
→ assets/voice/quiz/<해시>.mp3 + data/quiz-voice.js (MBB.QVOICE[문항 id] = { p: [질문 조각 파일], c: { 보기 글: [파일] } })
문항을 다시 내보내면(quiz/tools/export-quiz.js) 이것도 다시 돌릴 것."""
import asyncio, hashlib, json, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')
import edge_tts

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'assets', 'voice', 'quiz')
KO, EN = 'ko-KR-SunHiNeural', 'en-US-AnaNeural'
# 보기를 읽으면 헷갈리거나 답이 드러나는 문제 종류 — 질문만 읽는다
NO_CHOICE = {'철자', '여러 개', '과거형', '헷갈리는 글자', '대소문자'}
LAT = re.compile(r'[A-Za-z]')
HAN = re.compile(r'[가-힣ㄱ-ㅎㅏ-ㅣ]')


def load(subj):
    s = open(os.path.join(ROOT, 'data', 'quiz', f'{subj}.js'), encoding='utf-8').read()
    return json.loads(s[s.index('['):s.rindex(']') + 1])


def runs(text):
    """한국어 / 영어 덩어리로 나눈다 → [(voice, text)]"""
    out, cur, kind = [], '', None
    for ch in text:
        k = 'en' if LAT.match(ch) else 'ko' if HAN.match(ch) else None
        if k and kind and k != kind:
            out.append((kind, cur)); cur = ''
        if k: kind = k
        cur += ch
    if cur and kind: out.append((kind, cur))
    res = []
    for k, t in out:
        t = re.sub(r"[^\w\s.,!?'’·_-]", '', t)            # 이모지·기호 빼기 (🐱 cat → cat)
        t = t.strip().strip('"“”\'_ -—').strip()
        t = re.sub(r'\s*_+\s*', ' ... ', t).strip()       # 빈칸은 잠깐 쉬어 읽기
        if not t or not (LAT.search(t) or HAN.search(t)): continue
        if k == 'en' and re.fullmatch(r'[A-Za-z]', t): t = t.upper() + '.'  # 글자 하나: "a" 를 "어"가 아니라 "에이"로
        res.append((k, t))
    return res


def fname(voice, text):
    return hashlib.md5(f'{voice}|{text}'.encode()).hexdigest()[:12] + '.mp3'


async def one(voice, text, sem):
    path = os.path.join(OUT, fname(voice, text))
    if os.path.exists(path) and os.path.getsize(path) > 300: return 0
    async with sem:
        for t in range(3):
            try:
                await edge_tts.Communicate(text, voice, rate='-10%' if voice == EN else '-5%').save(path); return 1
            except Exception as e:
                if t == 2: print('실패', text, e)
                await asyncio.sleep(1 + t)
    return 0


async def main():
    os.makedirs(OUT, exist_ok=True)
    jobs, manifest = {}, {}
    vo = lambda k: EN if k == 'en' else KO
    for q in load('english'):
        p = [(vo(k), t) for k, t in runs(q['prompt'])]
        entry = {'p': [fname(v, t) for v, t in p]}
        for v, t in p: jobs[(v, t)] = 1
        if q.get('tag') not in NO_CHOICE:
            entry['c'] = {}
            for c in q['choices']:
                parts = [(vo(k), t) for k, t in runs(c)]
                if parts:
                    entry['c'][c] = [fname(v, t) for v, t in parts]
                    for v, t in parts: jobs[(v, t)] = 1
        manifest[q['id']] = entry
    sem = asyncio.Semaphore(6)
    made = sum(await asyncio.gather(*[one(v, t, sem) for v, t in jobs]))
    with open(os.path.join(ROOT, 'data', 'quiz-voice.js'), 'w', encoding='utf-8') as f:
        f.write('// 자동 생성: py tools/gen-quiz-voice.py — 영어 퀴즈 소리 (파일은 assets/voice/quiz/)\nwindow.MBB = window.MBB || {};\nMBB.QVOICE = '
                + json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'문항 {len(manifest)} · 소리 조각 {len(jobs)} · 새로 만듦 {made}')
    print('예:', runs('신발이 의자 아래에 있어요. "The shoes are ___ the chair."'), runs('A 다음에 오는 글자는 무엇일까요?'), runs('🐱 cat'))

asyncio.run(main())
