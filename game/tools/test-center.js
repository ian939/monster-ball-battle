// HP 유지·포켓몬 센터 규칙 시험.  node tools/test-center.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/trainers.js', 'js/rng.js', 'js/gacha.js', 'js/arrows.js', 'js/growth.js', 'js/battle.js', 'js/progress.js', 'js/center.js');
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
ok(C.hp(S, 25) === 3 && C.fainted(S, 4) && S.freeHeal, '끝나면 HP 저장, 지면 다음 치료 무료');
ok(C.ready(S, 3).join() === '25,7', '쓰러진 파이리는 빼고 데려감');
// 연습 배틀은 저장 안 함
const B2 = Bt.create({ player: [{ id: 7, lv: 20 }], enemy: [{ id: 16, lv: 5 }], seed: 'd' }); B2.p[0].hp = 1;
C.afterBattle(S, { kind: 'practice' }, [7], B2, false);
ok(C.hp(S, 7) === C.maxHp(S, 7), '연습 배틀은 다치지 않음');
// 레벨이 오르면 최대 HP 가 커지고 받은 피해는 그대로
const dmg = C.maxHp(S, 25) - C.hp(S, 25);
S.mons[25].lv = 30;
ok(C.maxHp(S, 25) - C.hp(S, 25) === dmg && C.hp(S, 25) > 3, '레벨 업: 받은 피해 유지, 지금 HP 는 늘어남');
// 치료
ok(C.heal(S, 'free') && !C.hurt(S).length && !S.freeHeal, '진 다음 첫 치료 무료');
ok(!C.heal(S, 'free'), '무료는 한 번');
C.setHp(S, 4, 0);
ok(C.heal(S, 'coin') && S.coins === 1 && !C.fainted(S, 4), '1코인 치료');
C.setHp(S, 4, 0); S.coins = 0;
ok(!C.heal(S, 'coin') && C.fainted(S, 4), '코인 없으면 코인 치료 안 됨');
ok(C.heal(S, 'quiz') && !C.fainted(S, 4), '퀴즈 맞히면 무료 치료');
// 날짜
C.setHp(S, 7, 1); S.healDay = '2026-12-05';
ok(C.dailyHeal(S, '2026-12-06') && !C.hurt(S).length && !C.dailyHeal(S, '2026-12-06'), '다음 날 자동 회복 (하루 한 번)');
console.log(fail ? `\n실패 ${fail}개 (통과 ${pass})` : `\nOK (${pass}개)`);
process.exit(fail ? 1 : 0);
