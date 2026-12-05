// 뽑기 확률이 plan §5.4 표대로인지, 집게 판정·채우기가 맞는지 시험.  node tools/sim-gacha.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'js/rng.js', 'js/gacha.js');
const G = MBB.Gacha;
let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('✗ ' + msg); } };

const N = 100000;
for (const kind of G.ORDER) {
  const rng = MBB.rng('sim-' + kind);
  const cnt = [0, 0, 0, 0, 0, 0];
  const dex = {};
  let newCount = 0;
  for (let i = 0; i < N; i++) {
    const r = G.open(kind, dex, rng);
    cnt[r.grade]++;
    if (r.isNew) newCount++;
    dex[r.id] = 1;
    if (!MBB.MONS[r.id] || MBB.MONS[r.id].g !== r.grade || MBB.MONS[r.id].x) ok(false, `${kind}: 잘못된 포켓몬 ${r.id}`);
  }
  const pct = cnt.slice(1).map((c) => (c / N) * 100);
  const want = G.BALLS[kind].odds;
  pct.forEach((p, g) => ok(Math.abs(p - want[g]) <= 0.5, `${kind} ★${g + 1}: ${p.toFixed(2)}% (표 ${want[g]}%)`));
  console.log(`${G.BALLS[kind].n.padEnd(5)} ★1~5 = ${pct.map((p) => p.toFixed(1).padStart(5)).join(' ')}   (표 ${want.join('/')})`);
}

// 새 포켓몬 가중: 도감에 반쯤 있으면 새 것이 절반보다 많이 나와야 함
{
  const rng = MBB.rng('new-weight');
  const pool = G.pools()[1];
  const dex = {};
  pool.slice(0, pool.length / 2).forEach((id) => (dex[id] = 1));
  let nw = 0;
  for (let i = 0; i < 20000; i++) if (!dex[G.pickMon(1, dex, rng)]) nw++;
  const p = nw / 20000;
  ok(p > 0.62 && p < 0.72, `새 포켓몬 가중 ${p.toFixed(3)} (약 0.667 이어야)`);
  console.log(`새 포켓몬 가중: 도감 절반일 때 새 것 ${(p * 100).toFixed(1)}%`);
}

// 같은 씨앗 = 같은 결과
{
  const a = G.open('hyper', {}, MBB.rng('x')), b = G.open('hyper', {}, MBB.rng('x'));
  ok(a.id === b.id, '같은 씨앗인데 결과가 다름');
}

// 집게 판정
{
  const c = (o) => G.chance(Object.assign({ halfW: 13, covered: false, diff: 'normal' }, o));
  ok(c({ kind: 'monster', dx: 0 }).grip === 0.9, '몬스터볼 가운데 = 90%');
  ok(Math.abs(c({ kind: 'master', dx: 13 }).grip - 0.2) < 1e-9, '마스터볼 가장자리 = 50%×0.4');
  ok(c({ kind: 'hyper', dx: 0, covered: true }).grip === 0.325, '덮인 볼 ×0.5');
  ok(c({ kind: 'master', dx: 9, gold: true }).grip === 1 && c({ kind: 'master', gold: true }).slip === 0, '황금 집게 = 100%');
  ok(c({ kind: 'monster', dx: 0, diff: 'easy' }).grip <= 0.98, '쉬움에서도 98% 상한');
}

// 채우기
{
  const total = Object.values(G.FULL).reduce((a, b) => a + b, 0);
  ok(G.refill(Array(G.REFILL_BELOW).fill('monster')).length === 0, `${G.REFILL_BELOW}개면 안 채움`);
  const add = G.refill(Array(G.FULL.master).fill('master').concat(['monster']));
  ok(!add.includes('master'), '마스터볼이 꽉 차 있으면 또 안 넣음');
  ok(add.length === total - G.FULL.master - 1, `한 통 채우기 ${add.length}`);
  const full = G.refill([]);
  ok(full.length === total && full.filter((k) => k === 'master').length === G.FULL.master, `빈 기계 = ${total}개, 마스터 ${G.FULL.master}`);
}

// 기대 성공률 (가운데 ±6px 로 맞춘다고 가정, 덮임 20%)
{
  const rng = MBB.rng('exp');
  for (const kind of G.ORDER) {
    let got = 0;
    const T = 20000;
    for (let i = 0; i < T; i++) {
      const ch = G.chance({ kind, dx: (rng() * 2 - 1) * 6, halfW: 13, covered: rng() < 0.2, diff: 'normal' });
      if (rng() < ch.grip && rng() >= ch.slip) got++;
    }
    console.log(`잡아서 나오기 기대값 ${G.BALLS[kind].n}: ${((got / T) * 100).toFixed(0)}%`);
  }
}

console.log(fail ? `\n실패 ${fail}개` : '\nOK');
process.exit(fail ? 1 : 0);
