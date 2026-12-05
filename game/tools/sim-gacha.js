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

// 집게 판정 (확률 아님, 2026-12-05): 위가 비고 허용 오차 안이면 반드시 들림
{
  const j = (o) => G.judge(Object.assign({ covered: false, diff: 'normal' }, o));
  ok(j({ kind: 'monster', dist: 0.44 }).grip && !j({ kind: 'monster', dist: 0.46 }).grip, '몬스터볼 허용 0.45');
  ok(j({ kind: 'master', dist: 0.19 }).grip && j({ kind: 'master', dist: 0.21 }).why === 'off', '마스터볼 허용 0.2');
  ok(j({ kind: 'monster', dist: 0, covered: true }).why === 'covered', '덮이면 정중앙이어도 못 듦');
  ok(j({ kind: 'master', dist: 0.6, covered: true, gold: true }).grip, '황금 집게 = 무조건');
  ok(j({ kind: 'monster', dist: 0 }).slip === 0 && j({ kind: 'master', dist: 0 }).slip === 0.15, '미끄러짐: 몬스터 0, 마스터 15%');
  ok(j({ kind: 'hyper', dist: 0.3, diff: 'easy' }).grip && !j({ kind: 'hyper', dist: 0.3 }).grip, '쉬움이면 허용 오차가 넓다');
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

// 아이 조준 오차(가로 거리가 평균 약 0.15 → 레일리 σ=0.12)로 위가 빈 볼을 노릴 때 실제로 받는 비율
{
  const rng = MBB.rng('exp');
  for (const kind of G.ORDER) {
    let got = 0;
    const T = 20000;
    for (let i = 0; i < T; i++) {
      const dist = 0.12 * Math.sqrt(-2 * Math.log(1 - rng()));
      const r = G.judge({ kind, dist, covered: false, diff: 'normal' });
      if (r.grip && rng() >= r.slip) got++;
    }
    console.log(`위가 빈 ${G.BALLS[kind].n}을 노렸을 때 받는 비율: ${((got / T) * 100).toFixed(0)}%`);
  }
}

console.log(fail ? `\n실패 ${fail}개` : '\nOK');
process.exit(fail ? 1 : 0);
