// 18타입 이름·색·상성표 (6세대 이후 표). plan §3.4
window.MBB = window.MBB || {};
MBB.TYPES = {
  normal:   { n: '노말',   c: '#a8a878' },
  fire:     { n: '불꽃',   c: '#f08030' },
  water:    { n: '물',     c: '#6890f0' },
  electric: { n: '전기',   c: '#f8d030' },
  grass:    { n: '풀',     c: '#78c850' },
  ice:      { n: '얼음',   c: '#98d8d8' },
  fighting: { n: '격투',   c: '#c03028' },
  poison:   { n: '독',     c: '#a040a0' },
  ground:   { n: '땅',     c: '#e0c068' },
  flying:   { n: '비행',   c: '#a890f0' },
  psychic:  { n: '에스퍼', c: '#f85888' },
  bug:      { n: '벌레',   c: '#a8b820' },
  rock:     { n: '바위',   c: '#b8a038' },
  ghost:    { n: '고스트', c: '#705898' },
  dragon:   { n: '드래곤', c: '#7038f8' },
  dark:     { n: '악',     c: '#705848' },
  steel:    { n: '강철',   c: '#b8b8d0' },
  fairy:    { n: '페어리', c: '#ee99ac' },
};
// 공격 타입 → { 2배: [...], 0.5배: [...], 0배: [...] }
MBB.TYPE_CHART = (() => {
  const t = {
    normal:   [[], ['rock', 'steel'], ['ghost']],
    fire:     [['grass', 'ice', 'bug', 'steel'], ['fire', 'water', 'rock', 'dragon'], []],
    water:    [['fire', 'ground', 'rock'], ['water', 'grass', 'dragon'], []],
    electric: [['water', 'flying'], ['electric', 'grass', 'dragon'], ['ground']],
    grass:    [['water', 'ground', 'rock'], ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'], []],
    ice:      [['grass', 'ground', 'flying', 'dragon'], ['fire', 'water', 'ice', 'steel'], []],
    fighting: [['normal', 'ice', 'rock', 'dark', 'steel'], ['poison', 'flying', 'psychic', 'bug', 'fairy'], ['ghost']],
    poison:   [['grass', 'fairy'], ['poison', 'ground', 'rock', 'ghost'], ['steel']],
    ground:   [['fire', 'electric', 'poison', 'rock', 'steel'], ['grass', 'bug'], ['flying']],
    flying:   [['grass', 'fighting', 'bug'], ['electric', 'rock', 'steel'], []],
    psychic:  [['fighting', 'poison'], ['psychic', 'steel'], ['dark']],
    bug:      [['grass', 'psychic', 'dark'], ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'], []],
    rock:     [['fire', 'ice', 'flying', 'bug'], ['fighting', 'ground', 'steel'], []],
    ghost:    [['psychic', 'ghost'], ['dark'], ['normal']],
    dragon:   [['dragon'], ['steel'], ['fairy']],
    dark:     [['psychic', 'ghost'], ['fighting', 'dark', 'fairy'], []],
    steel:    [['ice', 'rock', 'fairy'], ['fire', 'water', 'electric', 'steel'], []],
    fairy:    [['fighting', 'dragon', 'dark'], ['fire', 'poison', 'steel'], []],
  };
  const out = {};
  for (const [atk, [x2, half, zero]] of Object.entries(t)) {
    out[atk] = {};
    x2.forEach((d) => (out[atk][d] = 2));
    half.forEach((d) => (out[atk][d] = 0.5));
    zero.forEach((d) => (out[atk][d] = 0));
  }
  return out;
})();
// 공격 타입이 방어 타입(1~2개)에 주는 배수
MBB.typeMult = (atk, defTypes) =>
  defTypes.reduce((m, d) => m * (MBB.TYPE_CHART[atk][d] ?? 1), 1);
