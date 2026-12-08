// 🪶 가벼운 기술 (2026-12-08 사용자 결정 4): node tools/test-light.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/trainers.js', 'js/rng.js', 'js/gacha.js',
  'js/spell.js', 'data/move-pp.js', 'js/charge.js', 'js/growth.js', 'js/battle.js');
const Bt = MBB.Battle;
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('✗', m); } else console.log('✓', m); };
ok(Bt.light('33') && !Bt.light('53'), '몸통박치기(40)는 가볍고 화염방사(90)는 아님');
ok(Bt.myPrio('33') === 1 && Bt.prio('33') === 0 && Bt.myPrio('364') === 2, '내 가벼운 기술은 우선도 1 (원래 더 높으면 그대로)');
// 느린 내 포켓몬도 가벼운 기술이면 먼저
const slow = { st: { spe: 10 } }, fast = { st: { spe: 99 } };
ok(Bt.first(slow, '33', fast, '53') === 'p' && Bt.first(slow, '53', fast, '53') === 'e', '느려도 가벼운 기술은 먼저');
ok(Bt.first(slow, '33', fast, '98') === 'e', '상대 ⏩(우선도 1)와 겹치면 스피드');
// 기 모으기: 가벼운 기술 → 다음 공격 1.5배, 한 번 쓰면 사라짐, 교체하면 사라짐
const mk = () => Bt.create({ player: [{ id: '6', lv: 50, hpMul: 50 }, { id: '9', lv: 50, hpMul: 50 }], enemy: [{ id: '3', lv: 5, hpMul: 500 }], seed: 's' });
const myHit = (ev) => ev.find((e) => e.t === 'hit' && e.side === 'p');
let B = mk();
let a = myHit(Bt.turn(B, { move: '33', mult: 1 }));
ok(a.ki === 1 && a.kiNext === true, '가벼운 기술을 쓰면 기를 모음');
a = myHit(Bt.turn(B, { move: '53', mult: 1 }));
ok(a.ki === 1.5 && a.kiNext === false, '다음 공격 1.5배, 그리고 사라짐');
a = myHit(Bt.turn(B, { move: '53', mult: 1 }));
ok(a.ki === 1, '그다음은 보통');
Bt.turn(B, { move: '33', mult: 1 }); Bt.turn(B, { swap: 1 }); Bt.turn(B, { swap: 0 });
ok(!B.p[1].ki && !B.p[0].ki, '교체하면 모은 기가 사라짐');
B = mk(); Bt.turn(B, { move: '33', mult: 1 }); a = myHit(Bt.turn(B, { move: '55', mult: 1 }));
ok(a.ki === 1 && a.kiNext === true, '가벼운 기술을 또 쓰면 1.5배 안 붙고 기는 그대로');
a = myHit(Bt.turn(B, { move: '53', mult: 1 }));
ok(a.ki === 1.5, '그다음 센 기술에 1.5배');
// 상대는 기를 안 모음
B = mk(); const ev = Bt.turn(B, { move: '53', mult: 1 });
ok(ev.filter((e) => e.side === 'e').every((e) => e.ki === 1 && !e.kiNext), '상대는 기 모으기 없음');
console.log(fail ? `실패 ${fail}` : '모두 통과');
process.exit(fail ? 1 : 0);
