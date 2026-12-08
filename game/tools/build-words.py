"""영어 충전 배틀 단어장 (2026-12-08). ../영어유치원-단어.md (다른 창에서 만드는 단어 목록)의 레벨별 주제 표에서
"영어 뜻" 짝을 뽑아 data/words.js 로. 그림 문제용 이모지를 붙인다.
    py tools/build-words.py        (game 폴더에서) — 단어 목록이 바뀌면 다시 돌리고 py tools/gen-word-voice.py 도
MBB.WORDS = [{ en, ko, lv(1~3), topic, emo, id(소리 파일 이름) }]"""
import json, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, '..', '영어유치원-단어.md')
EXTRA = os.path.join(ROOT, '..', '영어유치원-단어-추가.md')  # Lv1 쉬운 낱말 더하기 (2026-12-08 사용자 요청 — Lv2 가 어려워 Lv1 을 늘림)

EMO = {
    # 2026-12-08 추가 (영어유치원-단어-추가.md)
    'one': '1️⃣', 'two': '2️⃣', 'three': '3️⃣', 'four': '4️⃣', 'five': '5️⃣', 'six': '6️⃣', 'seven': '7️⃣', 'eight': '8️⃣', 'nine': '9️⃣', 'ten': '🔟',
    'squirrel': '🐿️', 'hamster': '🐹', 'goat': '🐐', 'unicorn': '🦄', 'dragon': '🐉', 'ladybug': '🐞', 'worm': '🪱', 'chick': '🐤', 'peacock': '🦚',
    'flamingo': '🦩', 'seal': '🦭', 'hippo': '🦛', 'rhino': '🦏', 'gorilla': '🦍', 'pear': '🍐', 'kiwi': '🥝', 'pineapple': '🍍', 'melon': '🍈',
    'coconut': '🥥', 'pumpkin': '🎃', 'cucumber': '🥒', 'broccoli': '🥦', 'donut': '🍩', 'popcorn': '🍿', 'hot dog': '🌭', 'french fries': '🍟',
    'pie': '🥧', 'tea': '🍵', 'bell': '🔔', 'gift': '🎁', 'balloon': '🎈', 'candle': '🕯️', 'crown': '👑', 'ring': '💍', 'watch': '⌚',
    'camera': '📷', 'toothbrush': '🪥', 'soap': '🧼', 'broom': '🧹', 'basket': '🧺', 'ladder': '🪜', 'hammer': '🔨', 'map': '🗺️', 'flag': '🚩',
    'letter': '✉️', 'coin': '🪙', 'magnet': '🧲', 'helicopter': '🚁', 'tractor': '🚜', 'ambulance': '🚑', 'fire truck': '🚒', 'police car': '🚓',
    'scooter': '🛴', 'motorcycle': '🏍️', 'ice': '🧊', 'volcano': '🌋', 'earth': '🌍', 'planet': '🪐', 'tongue': '👅', 'tooth': '🦷', 'bone': '🦴',
    'toes': '🦶', 'tie': '👔', 'ribbon': '🎀', 'sunglasses': '🕶️', 'trumpet': '🎺', 'violin': '🎻', 'yo-yo': '🪀', 'dice': '🎲', 'tent': '⛺',
    'castle': '🏰', 'slide': '🛝', 'swing': '🎠', 'wave': '👋', 'hug': '🤗', 'kiss': '😘', 'think': '🤔', 'look': '👀', 'fly': '🕊️', 'wash': '🧼',
    'cook': '🧑‍🍳',
    # 색깔·모양
    'red': '🟥', 'orange': '🟧', 'yellow': '🟨', 'green': '🟩', 'blue': '🟦', 'purple': '🟪', 'brown': '🟫', 'black': '⬛', 'white': '⬜',
    'circle': '⚪', 'square': '🔳', 'triangle': '🔺', 'star': '⭐', 'heart': '❤️', 'diamond': '🔷',
    # 몸
    'eye': '👁️', 'ear': '👂', 'nose': '👃', 'mouth': '👄', 'teeth': '🦷', 'hand': '✋', 'arm': '💪', 'leg': '🦵', 'foot': '🦶', 'hair': '💇', 'face': '🙂', 'lips': '👄',
    # 가족
    'mom': '👩', 'dad': '👨', 'baby': '👶', 'grandma': '👵', 'grandpa': '👴', 'family': '👪',
    # 감정
    'happy': '😄', 'sad': '😢', 'angry': '😠', 'scared': '😨', 'tired': '😫', 'hungry': '🤤', 'sleepy': '😴', 'excited': '🤩', 'sick': '🤒', 'thirsty': '🥵',
    # 동물
    'dog': '🐶', 'cat': '🐱', 'rabbit': '🐰', 'bird': '🐦', 'fish': '🐟', 'cow': '🐮', 'pig': '🐷', 'horse': '🐴', 'sheep': '🐑', 'chicken': '🐔', 'duck': '🦆',
    'frog': '🐸', 'turtle': '🐢', 'lion': '🦁', 'tiger': '🐯', 'elephant': '🐘', 'monkey': '🐵', 'bear': '🐻', 'giraffe': '🦒', 'zebra': '🦓',
    'snake': '🐍', 'mouse': '🐭', 'spider': '🕷️', 'bee': '🐝', 'butterfly': '🦋', 'ant': '🐜', 'whale': '🐳', 'shark': '🦈', 'dolphin': '🐬', 'penguin': '🐧',
    'owl': '🦉', 'fox': '🦊', 'wolf': '🐺', 'deer': '🦌', 'octopus': '🐙', 'crab': '🦀', 'snail': '🐌', 'dinosaur': '🦕', 'panda': '🐼', 'parrot': '🦜', 'bat': '🦇',
    'puppy': '🐶', 'kitten': '🐱', 'insect': '🐞', 'koala': '🐨', 'kangaroo': '🦘', 'camel': '🐫',
    # 음식
    'apple': '🍎', 'banana': '🍌', 'grape': '🍇', 'strawberry': '🍓', 'milk': '🥛', 'water': '💧', 'juice': '🧃', 'bread': '🍞', 'rice': '🍚', 'egg': '🥚',
    'cookie': '🍪', 'cake': '🍰', 'carrot': '🥕', 'ice cream': '🍦', 'pizza': '🍕', 'sandwich': '🥪', 'chocolate': '🍫', 'candy': '🍬', 'cheese': '🧀', 'meat': '🍖',
    'tomato': '🍅', 'potato': '🥔', 'corn': '🌽', 'noodles': '🍜', 'soup': '🍲', 'hamburger': '🍔', 'salad': '🥗', 'pancake': '🥞', 'sausage': '🌭', 'honey': '🍯',
    'butter': '🧈', 'watermelon': '🍉', 'lemon': '🍋', 'peach': '🍑', 'cherry': '🍒', 'vegetable': '🥦', 'fruit': '🍎', 'onion': '🧅', 'mushroom': '🍄',
    # 옷
    'shirt': '👕', 'T-shirt': '👕', 'pants': '👖', 'skirt': '👗', 'dress': '👗', 'socks': '🧦', 'shoes': '👟', 'hat': '👒', 'coat': '🧥', 'jacket': '🧥',
    'mittens': '🧤', 'gloves': '🧤', 'glasses': '👓', 'boots': '👢', 'scarf': '🧣', 'cap': '🧢', 'shorts': '🩳',
    # 물건·집·학교
    'pencil': '✏️', 'crayon': '🖍️', 'scissors': '✂️', 'paper': '📄', 'book': '📕', 'bag': '🎒', 'desk': '🪑', 'chair': '🪑', 'teacher': '🧑‍🏫', 'friend': '🧑‍🤝‍🧑',
    'house': '🏠', 'bed': '🛏️', 'door': '🚪', 'window': '🪟', 'sofa': '🛋️', 'TV': '📺', 'lamp': '💡', 'clock': '⏰', 'mirror': '🪞', 'box': '📦',
    'cup': '☕', 'plate': '🍽️', 'spoon': '🥄', 'fork': '🍴', 'phone': '📱', 'computer': '💻', 'key': '🔑', 'umbrella': '☂️', 'school': '🏫', 'notebook': '📓',
    'ruler': '📏', 'library': '📚',
    # 장난감·운동
    'ball': '⚽', 'doll': '🪆', 'block': '🧱', 'robot': '🤖', 'puzzle': '🧩', 'kite': '🪁', 'teddy bear': '🧸', 'soccer': '⚽', 'baseball': '⚾', 'basketball': '🏀',
    'tennis': '🎾', 'game': '🎮', 'piano': '🎹', 'guitar': '🎸', 'movie': '🎬', 'drum': '🥁',
    # 탈것
    'car': '🚗', 'bus': '🚌', 'train': '🚆', 'bike': '🚲', 'airplane': '✈️', 'boat': '⛵', 'truck': '🚚', 'taxi': '🚕', 'subway': '🚇', 'ship': '🚢', 'rocket': '🚀',
    # 날씨·자연
    'sunny': '☀️', 'cloudy': '☁️', 'rainy': '🌧️', 'snowy': '🌨️', 'windy': '🌬️', 'hot': '🔥', 'cold': '🥶', 'spring': '🌸', 'summer': '🏖️', 'fall': '🍂', 'winter': '⛄',
    'sun': '☀️', 'moon': '🌙', 'sky': '🌌', 'cloud': '☁️', 'rain': '🌧️', 'tree': '🌳', 'flower': '🌸', 'grass': '🌱', 'sea': '🌊', 'mountain': '⛰️', 'snow': '❄️',
    'river': '🏞️', 'lake': '🏞️', 'forest': '🌲', 'island': '🏝️', 'rock': '🪨', 'leaf': '🍃', 'plant': '🪴', 'sand': '🏖️', 'shell': '🐚', 'storm': '⛈️',
    'wind': '🌬️', 'snowman': '⛄', 'rainbow': '🌈', 'fire': '🔥', 'birthday': '🎂', 'night': '🌃', 'morning': '🌅',
    # 직업·장소
    'doctor': '🧑‍⚕️', 'nurse': '🧑‍⚕️', 'police officer': '👮', 'firefighter': '🧑‍🚒', 'cook': '🧑‍🍳', 'farmer': '🧑‍🌾', 'pilot': '🧑‍✈️', 'singer': '🎤',
    'artist': '🧑‍🎨', 'scientist': '🧑‍🔬', 'astronaut': '🧑‍🚀', 'baker': '🧑‍🍳', 'park': '🏞️', 'zoo': '🦁', 'hospital': '🏥', 'store': '🏪', 'bank': '🏦',
    'beach': '🏖️', 'farm': '🚜', 'restaurant': '🍽️', 'medicine': '💊', 'fever': '🤒',
    # 동작
    'run': '🏃', 'walk': '🚶', 'jump': '🤸', 'swim': '🏊', 'sleep': '😴', 'eat': '🍽️', 'drink': '🥤', 'read': '📖', 'write': '✍️', 'draw': '🎨', 'sing': '🎤',
    'dance': '💃', 'clap': '👏', 'cry': '😭', 'laugh': '😂', 'smile': '😊', 'kick': '🦵', 'climb': '🧗', 'throw': '🤾',
}

def slug(w): return re.sub(r'[^a-z0-9]+', '-', w.lower()).strip('-')

text = open(SRC, encoding='utf-8').read()
if os.path.exists(EXTRA): text += chr(10) + open(EXTRA, encoding='utf-8').read()
WORDS, seen, skipped = [], {}, 0
lv, in_table = 0, False
for line in text.splitlines():
    m = re.match(r'^# Lv(\d)', line)
    if m: lv = int(m.group(1)); continue
    if not lv or not line.startswith('|') or line.startswith('|---') or '| 주제' in line: continue
    cells = [c.strip() for c in line.strip('|').split('|')]
    if len(cells) < 2: continue
    topic = cells[0]
    for item in re.split(r',\s*', cells[1]):
        item = item.strip()
        if not item or any(x in item for x in ('~', '↔', '→')): skipped += 1; continue
        mm = re.match(r"^([A-Za-z][A-Za-z' .\-]*?)\s+([가-힣0-9][^,]*)$", item)
        if not mm: skipped += 1; continue
        en, ko = mm.group(1).strip(), mm.group(2).strip()
        if en.lower() in seen: continue  # 원본에 있던 단어는 원본 레벨 그대로 (Lv2 를 비우지 않게)
        w = {'en': en, 'ko': ko, 'lv': lv, 'topic': topic, 'emo': EMO.get(en, ''), 'id': slug(en)}
        seen[en.lower()] = w
        WORDS.append(w); continue
        WORDS.append({'en': en, 'ko': ko, 'lv': lv, 'topic': topic, 'emo': EMO.get(en, ''), 'id': slug(en)})

with open(os.path.join(ROOT, 'data', 'words.js'), 'w', encoding='utf-8') as f:
    f.write('// 자동 생성: py tools/build-words.py — 영어 충전 배틀 단어장 (출처: ../영어유치원-단어.md, 레벨 1 영유 · 2 초1 · 3 초2)\nwindow.MBB = window.MBB || {};\nMBB.WORDS = '
            + json.dumps(WORDS, ensure_ascii=False, separators=(',', ':')) + ';\n')
by = {}
for w in WORDS: by[w['lv']] = by.get(w['lv'], 0) + 1
print(f"단어 {len(WORDS)} (레벨별 {by}) · 그림 있는 단어 {sum(1 for w in WORDS if w['emo'])} · 건너뜀 {skipped}")
print('예:', WORDS[:3], [w for w in WORDS if w['lv'] == 3][:2])
