// 🎡 레벨 돌림판 (2026-12-08 사용자 결정): node tools/test-wheel.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'js/rng.js', 'js/gacha.js');
const G = MBB.Gacha;
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('✗', m); } else console.log('✓', m); };
ok(G.wheelOf('monster').join() === '-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2', '몬스터볼 칸 = −12 ~ −2 (11칸)');
ok(G.wheelOf('super').length === 11 && G.wheelOf('hyper').length === 11, '슈퍼·하이퍼도 같은 11칸');
ok(G.wheelOf('master').join() === '-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,1', '마스터볼만 +1 칸 더 (12칸)');
const S = { mons: { 25: { lv: 30, exp: 0 }, 4: { lv: 12, exp: 0 } } };
ok(G.wheelBase(S, 7, true) === 30, '기준 = 가진 포켓몬 최고 레벨');
ok(G.wheelBase({ mons: { 7: { lv: 40 } } }, 7, true) === 5, '새 포켓몬은 자기를 빼고, 아무도 없으면 Lv5');
ok(G.wheelLv(8, -12) === 5 && G.wheelLv(100, 1) === 100, '최소 Lv5 · 최대 Lv100');
const seq = (v) => () => v;
let r = G.rollLv(S, 7, 'monster', true, seq(0));
ok(r.d === -12 && r.lv === 18 && r.up && r.was === null, '새 포켓몬: 30 − 12 = Lv18');
r = G.rollLv(S, 7, 'master', true, seq(0.999));
ok(r.d === 1 && r.lv === 31, '마스터볼 +1 칸 = Lv31');
r = G.rollLv(S, 4, 'monster', false, seq(0.999));
ok(r.d === -2 && r.lv === 28 && r.was === 12 && r.up, '가진 포켓몬(Lv12): 28 나오면 올라감');
r = G.rollLv({ mons: { 25: { lv: 30 }, 4: { lv: 28 } } }, 4, 'monster', false, seq(0));
ok(r.lv === 18 && !r.up, '가진 포켓몬(Lv28): 18 나오면 그대로');
// 고르게 나오는지
const cnt = {}; const rng = MBB.rng('w');
for (let i = 0; i < 12000; i++) { const x = G.rollLv(S, 7, 'master', true, rng).d; cnt[x] = (cnt[x] || 0) + 1; }
ok(Object.values(cnt).every((c) => c > 800 && c < 1200), '칸마다 비슷하게 나옴 (12칸 × 약 1000)');
console.log(fail ? `실패 ${fail}` : '모두 통과');
process.exit(fail ? 1 : 0);
