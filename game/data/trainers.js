// 체육관·리그 상대 (plan §7). rule = 관장 특수 규칙 (C, 2026-12-06 — 관장전에만) 한국어 이름은 기억 기준 — 검수 필요. 포켓몬 이름은 PokeAPI ko 로 자동 표시.
// team 의 마지막이 에이스. lv 는 에이스 레벨, 나머지는 −2. sprite = assets/trainers/<이름>.png
window.MBB = window.MBB || {};
MBB.GYMS = [
  { n: '야로', type: 'grass', sprite: 'milo', rule: { k: 'calm', ic: '🌿', n: '느긋한 바람', d: '💡 힌트를 봐도 위력이 줄지 않아요!' }, badge: { n: '풀 배지', ic: '🍃' }, lv: 8, team: [829, 830],
    hi: '나는 풀 타입 관장 야로! 천천히, 즐겁게 겨뤄 보자!', bye: '하하, 멋진 승부였어! 풀 배지를 받아!',
    pupil: { n: '피크닉걸 다솜', sprite: 'picnicker', team: [43, 69] } },
  { n: '야청', type: 'water', sprite: 'nessa', rule: { k: 'wave', ic: '🌊', n: '물결', d: '글자 하나를 누를 때마다 줄 안 글자가 다시 섞여요.', ds: '칩 하나를 놓을 때마다 남은 칩이 다시 섞여요.' }, badge: { n: '물 배지', ic: '💧' }, lv: 11, team: [846, 834],
    hi: '물 타입 관장 야청이야. 파도처럼 몰아칠 거야!', bye: '대단해! 물 배지는 네 거야!',
    pupil: { n: '수영 선수 바다', sprite: 'swimmer', team: [60, 120] } },
  { n: '순무', type: 'fire', sprite: 'kabu', rule: { k: 'hot', ic: '🔥', n: '뜨거운 시간', d: '글자 쓰는 시간이 짧아요. 빨리!', ds: '문장 맞추는 시간이 짧아요. 빨리!' }, badge: { n: '불꽃 배지', ic: '🔥' }, lv: 15, team: [38, 59, 851],
    hi: '불꽃 타입 관장 순무다. 뜨거운 마음으로 덤벼라!', bye: '훌륭하다! 불꽃 배지를 주마.',
    pupil: { n: '캠프보이 태양', sprite: 'camper', team: [37, 58] } },
  { n: '채두', type: 'fighting', sprite: 'bea', rule: { k: 'focus', ic: '👊', n: '기합 한 방', d: '힌트 없이 빨리 쓰면 1.8배!', ds: '힌트 없이 빨리 맞히면 1.8배!' }, badge: { n: '격투 배지', ic: '👊' }, lv: 19, team: [237, 865, 68],
    hi: '격투 타입 관장 채두. 봐주지 않아!', bye: '…강하네. 격투 배지야.',
    pupil: { n: '태권왕 우람', sprite: 'blackbelt', team: [66, 56] } },
  { n: '포플러', type: 'fairy', sprite: 'opal', rule: { k: 'trick', ic: '🎀', n: '요정의 장난', d: '헷갈리는 가짜 글자가 2개 더 섞여요.', ds: '조사만 다른 가짜 칩이 섞여요.' }, badge: { n: '페어리 배지', ic: '🎀' }, lv: 23, team: [303, 869, 858],
    hi: '페어리 타입 관장 포플러란다. 분홍빛으로 물들여 주지!', bye: '오호호, 합격이야! 페어리 배지란다.',
    pupil: { n: '아가씨 별이', sprite: 'beauty', team: [175, 280] } },
  { n: '마쿠와', type: 'rock', sprite: 'gordie', rule: { k: 'heavy', ic: '🪨', n: '무거운 바위', d: '글자 두 칸이 🪨 바위에 덮여 있어요. 눌러서 깨요!', ds: '문장이 한 어절 더 길어요.' }, badge: { n: '바위 배지', ic: '🪨' }, lv: 27, team: [213, 874, 839],
    hi: '바위 타입 관장 마쿠와! 단단함으로는 안 져!', bye: '내가 졌다! 바위 배지를 가져가!',
    pupil: { n: '등산가 산들', sprite: 'hiker', team: [74, 95] } },
  { n: '두송', type: 'dark', sprite: 'piers', rule: { k: 'dark', ic: '🌙', n: '어둠', d: '💡 힌트가 2초만 보여요.' }, badge: { n: '악 배지', ic: '🌙' }, lv: 29, team: [560, 435, 862],
    hi: '악 타입 관장 두송. 우리 무대에 온 걸 환영해.', bye: '좋은 노래 같은 승부였어. 악 배지다.',
    pupil: { n: '반바지 꼬마 준', sprite: 'youngster', team: [261, 215] } },
  { n: '금랑', type: 'dragon', sprite: 'raihan', rule: { k: 'storm', ic: '🐉', n: '모래폭풍', d: '글자가 계속 섞이고 시간도 짧아요!', ds: '칩이 계속 섞이고 시간도 짧아요!' }, badge: { n: '드래곤 배지', ic: '🐉' }, lv: 33, team: [330, 844, 884],
    hi: '드래곤 타입 관장 금랑! 마지막 체육관이야, 최고의 배틀을 하자!', bye: '최고였어! 드래곤 배지와 함께 리그로 가!',
    pupil: { n: '엘리트 트레이너 용', sprite: 'acetrainer', team: [371, 443] } },
];

// 월드 챔피언십 (plan §7.3). wins = 승급전 전까지 이겨야 하는 수, lv = 일반 상대 레벨 범위
MBB.LEAGUE = {
  normal: { n: '노멀 클래스', start: 3200, end: 1000, wins: 3, lv: [38, 40], acc: [0.72, 0.82], ai: 2, party: 4,
    boss: { n: '호브', sprite: 'hop', lv: 40, team: [832, 823, 143, 812], hi: '형처럼 챔피언이 될 거야! 승부다!', bye: '으아, 졌다! 그래도 다음엔 안 져!' } },
  super: { n: '슈퍼 클래스', start: 999, end: 100, wins: 4, lv: [43, 45], acc: [0.75, 0.85], ai: 3, party: 4,
    boss: { n: '채두', sprite: 'bea', lv: 47, team: [237, 107, 865, 68], hi: '다시 만났네. 이번엔 진짜 실력으로!', bye: '…인정할게. 넌 강해.' } },
  hyper: { n: '하이퍼 클래스', start: 99, end: 9, wins: 4, lv: [48, 50], acc: [0.78, 0.88], ai: 3, party: 4,
    boss: { n: '금랑', sprite: 'raihan', lv: 52, team: [526, 330, 844, 884], hi: '8위 자리를 걸고 붙자! 마스터즈 에이트는 내가 간다!', bye: '하하! 축하해, 마스터즈 에이트!' } },
};
// 마스터즈 에이트 토너먼트 (6:6). 8강 → 4강 → 결승
MBB.MASTERS = [
  { round: '8강', n: '성호', sprite: 'steven', lv: 54, acc: [0.82, 0.9], team: [227, 306, 344, 346, 348, 376],
    hi: '돌처럼 단단한 내 포켓몬들, 이길 수 있겠니?', bye: '멋진 배틀이었어. 위로 가렴!' },
  { round: '4강', n: '난천', sprite: 'cynthia', lv: 54, acc: [0.82, 0.9], team: [442, 407, 468, 448, 350, 445],
    hi: '챔피언으로서 전력으로 상대할게.', bye: '훌륭해. 결승에서 단델을 기다리렴.' },
  { round: '결승', n: '단델', sprite: 'leon', lv: 56, acc: [0.82, 0.92], team: [681, 887, 612, 537, 464, 6], bigAce: 1.5,
    hi: '자, 챔피언 타임이다! 최고의 배틀을 하자!', bye: '…졌다. 네가 새로운 챔피언이야!' },
];
// 우승 뒤 방어전 상대 (무작위)
MBB.DEFENDERS = [
  { n: '목호', sprite: 'lance', team: [130, 142, 230, 373, 334, 149] },
  { n: '카르네', sprite: 'diantha', team: [609, 571, 350, 466, 637, 282] },
  { n: '알랭', sprite: 'alain', team: [461, 625, 530, 248, 448, 6] },
  { n: '아이리스', sprite: 'iris', team: [621, 567, 306, 149, 635, 612] },
];
// 연습·리그 일반 상대 이름
MBB.TRAINER_KINDS = [
  ['반바지 꼬마', 'youngster'], ['짧은치마', 'lass'], ['등산가', 'hiker'], ['엘리트 트레이너', 'acetrainer'],
  ['엘리트 트레이너', 'acetrainerf'], ['포켓몬 마니아', 'pokefan'], ['캠프보이', 'camper'], ['피크닉걸', 'picnicker'],
  ['수영 선수', 'swimmer'], ['곤충 소년', 'bugcatcher'], ['아가씨', 'beauty'], ['학교 친구', 'schoolkid'],
  ['낚시꾼', 'fisherman'], ['태권왕', 'blackbelt'], ['초능력자', 'psychic'],
];
MBB.TRAINER_NAMES = ['민준', '서연', '도윤', '하은', '지호', '수아', '예준', '지아', '시우', '하린', '주원', '유나', '건우', '서윤', '우진', '채원', '은우', '다인', '현우', '소율'];
