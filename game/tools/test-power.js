// ✨ 필살기 세 가지 규칙 (2026-12-10): node tools/test-power.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/trainers.js', 'js/rng.js', 'js/spell.js', 'data/move-pp.js', 'data/mega.js', 'js/charge.js', 'js/growth.js', 'js/battle.js');
const Bt = MBB.Battle, Gr = MBB.Growth;
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('✗', m); } else console.log('✓', m); };
const mk = (pid = 6, eid = 9, plv = 40, elv = 40, n = 1) => Bt.create({ player: Array.from({ length: n }, (_, i) => ({ id: i ? 25 : pid, lv: plv })), enemy: [{ id: eid, lv: elv }, { id: 3, lv: elv }], seed: 'pw' });
// 가벼운 기술(🪶 먼저)이 아닌 기술
const mv = (B) => Gr.movesAt(B.p[B.pi].id, B.p[B.pi].lv).filter((m) => !Bt.light(m) && !MBB.MOVES[m].pr)[0];

// 메가 데이터: 47마리, 그림 id 가 폼 id, 리자몽·뮤츠는 X/Y
ok(Object.keys(MBB.MEGA).length === 47, '메가 가능 47마리');
ok(MBB.MEGA[6].length === 2 && MBB.MEGA[150].length === 2, '리자몽·뮤츠 X/Y');
ok(Object.keys(MBB.MEGA).every((id) => MBB.MONS[id]), '모두 게임에 있는 포켓몬');
const fs = require('fs'), path = require('path');
ok(Object.values(MBB.MEGA).flat().every(({ f }) => ['.gif', '-b.gif', '.png'].every((x) => fs.existsSync(path.join(__dirname, '..', 'assets', 'sprites', f + x)))), '메가 그림 앞·뒤·정지 다 있음');

// 🌀 거다이맥스: HP·최대 HP 2배, 2차례 뒤 반으로
{
  const B = mk(9, 3, 50, 5); // 상대가 약해서 내가 오래 버팀
  B.e[0].st.atk = B.e[0].st.spa = 1;
  const P = B.p[0], hp0 = P.hp, max0 = P.max;
  const ev = Bt.turn(B, { move: mv(B), mult: 0.01, power: 'gmax' });
  ok(ev[0].t === 'power' && ev[0].kind === 'gmax', '거다이맥스 이벤트가 먼저');
  ok(P.max === max0 * 2 && P.gmax === 1, `켠 차례 뒤 최대 HP 2배 (${max0}→${P.max}), 1차례 남음`);
  const hpMid = P.hp;
  const ev2 = Bt.turn(B, { move: mv(B), mult: 0.01 });
  ok(ev2.some((e) => e.t === 'powerEnd' && e.kind === 'gmax'), '2차례 뒤 끝남');
  ok(P.max === max0 && P.hp <= max0 && P.hp === Math.min(max0, Math.ceil(ev2.find((e) => e.t === 'powerEnd').hp)), `끝나면 최대 HP 원래대로 (${P.hp}/${P.max})`);
  ok(hpMid > hp0, '켜 있는 동안 HP 가 원래보다 많음');
}
// 거다이맥스 중 교체하면 바로 끝
{
  const B = mk(9, 3, 50, 5, 2);
  B.e[0].st.atk = B.e[0].st.spa = 1;
  Bt.turn(B, { move: mv(B), mult: 0.01, power: 'gmax' });
  const ev = Bt.turn(B, { swap: 1 });
  ok(ev.some((e) => e.t === 'powerEnd') && B.p[0].gmaxBase == null && !B.p[0].gmax && B.p[0].max === B.p[0].st.hp, '교체하면 거다이맥스 끝');
}
// 💎 메가진화: 공격 1.3배, 교체해도 유지, 한 번만
{
  const B = mk(6, 9, 40, 40);
  ok(Bt.canMega(B.p[0]), '리자몽은 메가 가능');
  const ev = Bt.turn(B, { move: mv(B), mult: 1, power: 'mega', form: 1 });
  ok(B.p[0].mega && B.p[0].mega.n === '메가리자몽Y', '메가리자몽Y 고름');
  ok(ev.find((e) => e.t === 'hit' && e.side === 'p').mega === 1.3, '내 공격 1.3배');
  ok(!Bt.canMega(B.p[0]), '두 번은 못 함');
  const B2 = mk(25, 9);
  ok(!Bt.canMega(B2.p[0]), '피카츄는 메가스톤 없음');
  Bt.turn(B2, { move: mv(B2), mult: 1, power: 'mega' });
  ok(!B2.p[0].mega, '메가 못 하는 포켓몬은 그냥 공격');
  // 1.3배 실제 데미지
  const A = Bt.makeMon({ id: 6, lv: 40 }), D = Bt.makeMon({ id: 9, lv: 40 });
  const d1 = Bt.damage(A, D, 'tackle' in MBB.MOVES ? 'tackle' : mv(B), 1).dmg;
  ok(d1 > 0, `데미지 계산 (${d1})`);
}
// ⚡ Z기술: 3차례 동안 내가 먼저 (상대가 훨씬 빨라도)
{
  const B = mk(9, 3, 60, 60);
  B.e[0].st.atk = B.e[0].st.spa = 1;
  B.p[0].st.spe = 1; B.e[0].st.spe = 999;
  ok(Bt.first(B.p[0], mv(B), B.e[0], null, null) === 'e', 'Z 없으면 빠른 상대가 먼저');
  const firsts = [];
  for (let t = 0; t < 4 && !B.over; t++) {
    const ev = Bt.turn(B, { move: mv(B), mult: 0.01, power: t === 0 ? 'z' : undefined });
    firsts.push(ev.find((e) => e.t === 'hit').side);
    if (t === 2) ok(ev.some((e) => e.t === 'powerEnd' && e.kind === 'z'), '3차례째 끝에 Z 끝');
  }
  ok(firsts.slice(0, 3).every((s) => s === 'p') && firsts[3] === 'e', `Z 3차례 먼저, 그다음 다시 상대 먼저 (${firsts.join(',')})`);
}
console.log(bad ? `실패 ${bad}` : '모두 통과');
process.exit(bad ? 1 : 0);
