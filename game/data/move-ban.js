// 게임에서 빼는 기술 (PokeAPI 이름). build-data.js 가 읽는다. 브라우저에서는 쓰지 않음.
// 이유: 배틀이 "위력만 있는 공격"으로 단순화돼 있어 설명이 안 맞거나, 7살에게 맞지 않는 것.
module.exports = [
  'self-destruct', 'explosion', 'memento', 'final-gambit', // 자기가 쓰러지는 기술
  'dream-eater', 'snore', 'sleep-talk', // 잠듦 상태가 필요
  'fake-out', 'first-impression', 'focus-punch', 'sucker-punch', // 조건부
  'future-sight', 'doom-desire', 'last-resort', 'belch', 'synchronoise',
  'struggle', // 몸부림 (반동)
];
