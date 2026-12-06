// HP 유지·포켓몬 센터 규칙 시험.  node tools/test-center.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/trainers.js', 'js/rng.js', 'js/gacha.js', 'js/spell.js', 'js/growth.js', 'js/battle.js', 'js/progress.js', 'js/center.js');
const C = MBB.Center, Bt = MBB.Battle;
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const S = { mons: { 25: { lv: 20, exp: 0 }, 4: { lv: 20, exp: 0 }, 7: { lv: 20, exp: 0 } }, team: [25, 4, 7], coins: 2 };
const max25 = C.maxHp(S, 25);
ok(C.hp(S, 25) === max25 && !C.hurt(S).length, '처음엔 HP 가득');
// 배틀: 지금 HP 로 시작, 끝나면 그대로
C.setHp(S, 25, 10);
const B = Bt.create({ player: C.ready(S, 3).map((id) => ({ id, lv: S.mons[id].lv, hp: C.hp(S, id) })), enemy: [{ id: 16, lv: 5 }], seed: 'c' });
ok(B.p[0].hp === 10, '저장된 HP 로 배틀 시작');
B.p[0].hp = 3; B.p[1].hp = 0;
C.afterBattle(S, { kind: 'leader' }, [25, 4, 7], B, false);
ok(C.hp(S, 25) === 3 && C.fainted(S, 4), '끝나면 HP 저장');
ok(C.ready(S, 3).join() === '25,7', '쓰러진 파이리는 빼고 데려감');
// 연습 배틀은 저장 안 함
const B2 = Bt.create({ player: [{ id: 7, lv: 20 }], enemy: [{ id: 16, lv: 5 }], seed: 'd' }); B2.p[0].hp = 1;
C.afterBattle(S, { kind: 'practice' }, [7], B2, false);
ok(C.hp(S, 7) === C.maxHp(S, 7), '연습 배틀은 다치지 않음');
// 레벨이 오르면 최대 HP 가 커지고 받은 피해는 그대로
const dmg = C.maxHp(S, 25) - C.hp(S, 25);
S.mons[25].lv = 30;
ok(C.maxHp(S, 25) - C.hp(S, 25) === dmg && C.hp(S, 25) > 3, '레벨 업: 받은 피해 유지, 지금 HP 는 늘어남');
// 치료: 다친 것은 공짜, 쓰러진 것은 한 마리에 코인 1 (2026-12-06 두 번째 결정)
ok(C.down(S).join() === '4' && C.sore(S).join() === '25', '쓰러짐 / 다침 나누기');
ok(C.healSore(S) === 1 && !C.hurt(S).includes(25) && C.fainted(S, 4) && S.coins === 2, '다친 포켓몬은 공짜로 치료, 쓰러진 건 그대로');
ok(C.revive(S, 4) && S.coins === 1 && !C.fainted(S, 4), '쓰러진 포켓몬 살리기 = 코인 1');
ok(!C.revive(S, 4), '안 쓰러진 포켓몬엔 코인을 안 씀');
C.setHp(S, 4, 0); C.setHp(S, 7, 0); S.coins = 1;
ok(C.revive(S, 4) && !C.revive(S, 7) && C.fainted(S, 7) && S.coins === 0, '코인이 모자라면 못 살림');
// 날짜
C.setHp(S, 7, 1); S.healDay = '2026-12-05';
ok(C.dailyHeal(S, '2026-12-06') && !C.hurt(S).length && !C.dailyHeal(S, '2026-12-06'), '다음 날 자동 회복 (하루 한 번)');
console.log(fail ? `\n실패 ${fail}개 (통과 ${pass})` : `\nOK (${pass}개)`);
process.exit(fail ? 1 : 0);
