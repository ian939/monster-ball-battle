// 밸런스: 아이 한 명이 처음부터 챔피언까지 가는 과정을 흉내 낸다.
//   node tools/sim-battle.js [틀리는비율=0.3] [판마다뽑기=0.6] [필살기·퀴즈 on/off] [힌트비율=0.5]
// 목표 (plan §14): 관장 첫 도전 승률 50~80%, 챔피언까지 배틀 60~110판 안팎.
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/trainers.js', 'js/rng.js', 'js/gacha.js',
  'js/spell.js', 'data/move-pp.js', 'data/mega.js', 'js/charge.js', 'js/growth.js', 'js/battle.js', 'js/progress.js');
const { Battle: Bt, Growth: Gr, Progress: P, Gacha: G } = MBB;
if (process.env.POOL) MBB.EXP_POOL = Number(process.env.POOL); // 시험: 한 판 경험치 총량 = 한 마리 몫 × POOL (기본 Battle.POOL)
const MISS = Number(process.argv[2] || 0.3); // 한 낱말에서 한 번이라도 틀릴 확률 (힌트 보면 절반)
const PULL = Number(process.argv[3] || 0.6);
const FIN = process.argv[4] !== 'off'; // 필살기·상성 퀴즈 켜기 (끄려면 4번째 인자 off)
const QUIZ = FIN;
const HINT = Number(process.argv[5] || 0.5); // 힌트를 보는 비율 (첫 글자·이름 반반)
const RUNS = 200;
const LIGHTUSE = Number(process.env.LIGHT || 0);
const CHARGE = Number(process.env.CHARGE || 0);
// 필살기 고르기 (2026-12-10): POWER=none(예전, 2배 한 방만) | gmax | mega | z | smart(기본: 메가 되면 메가, 상대가 빠르면 Z, 아니면 거다이맥스)
const POWER = process.env.POWER || 'smart';
function pickPower(B) {
  const me = B.p[B.pi], foe = B.e[B.ei];
  if (POWER === 'none') return null;
  if (POWER !== 'smart') return POWER === 'mega' && !Bt.canMega(me) ? 'gmax' : POWER;
  if (Bt.canMega(me)) return 'mega';
  return foe.st.spe > me.st.spe && !Bt.zOn(B) ? 'z' : 'gmax';
}
const powerUse = {}; // 0 이면 문장·글자 방식, 0.85 처럼 주면 영어 충전 (한 문제 맞힐 확률)

function bestMove(me, foe) {
  const ms = Gr.movesAt(me.id, me.lv);
  const v = (m) => MBB.MOVES[m].p * Bt.eff(m, foe.id) * (MBB.MONS[me.id].t.includes(MBB.MOVES[m].t) ? 1.5 : 1) * (MBB.MOVES[m].c === 'p' ? me.st.atk : me.st.spa) * Bt.fatigue(me, m);
  return ms.slice().sort((a, b) => v(b) - v(a))[0];
}
function fight(S, opp, rng, seed) {
  const party = S.team.slice(0, opp.party).map((id) => ({ id, lv: S.mons[id].lv }));
  const B = Bt.create({ player: party, enemy: opp.team, acc: opp.acc, ai: opp.ai, seed });
  let g = 0;
  while (!B.over && g++ < 400) {
    if (B.needSwap) {
      // 상대에게 가장 잘 듣는 포켓몬으로
      const al = Bt.alive(B.p);
      Bt.swapAfterFaint(B, al[0]);
      continue;
    }
    const me = B.p[B.pi], foe = B.e[B.ei];
    let mv = bestMove(me, foe);
    // 🪶 가벼운 기술로 기 모으기 (2026-12-08): LIGHT=0.5 처럼 주면 그 비율로 "가벼운 기술 → 센 기술" 순서로 씀
    // LIGHT=smart: 상대가 더 빠르고 가벼운 기술로 쓰러뜨릴 수 있으면 먼저 쳐서 끝냄, 상대 HP 가 많으면 기 모으기
    if (process.env.LIGHT === 'smart') {
      const lt = Gr.movesAt(me.id, me.lv).filter((m) => Bt.light(m) && Bt.eff(m, foe.id) > 0);
      const est = (m, x) => Bt.damage(me, foe, m, x * (me.ki && !Bt.light(m) ? Bt.KI : 1)).dmg;
      const ko = lt.find((m) => est(m, 1.4) >= foe.hp);
      if (ko && foe.st.spe >= me.st.spe && est(mv, 1.6) >= foe.hp) mv = ko;
      else if (lt.length && !me.ki && est(mv, 1.6) * 2 < foe.hp) mv = lt[0];
    } else
    if (LIGHTUSE && !me.ki && !Bt.light(mv) && rng() < LIGHTUSE) {
      const lt = Gr.movesAt(me.id, me.lv).filter((m) => Bt.light(m) && Bt.eff(m, foe.id) > 0);
      if (lt.length) mv = lt.sort((a, b) => MBB.MOVES[b].p * Bt.eff(b, foe.id) - MBB.MOVES[a].p * Bt.eff(a, foe.id))[0];
    }
    // 아이 모델 (2026-12-06 글자 배틀): 힌트 HINT(첫 글자·이름 반반), 걸린 시간 = 기본 시간 × 0.4~1.6, 틀림 MISS(힌트면 절반)
    let mult, gain;
    if (CHARGE) { // 영어 충전 (2026-12-08): 한 문제 맞힐 확률 CHARGE, 틀리거나 8개까지 계속 (순발형은 3개쯤에서 발사)
      let k = 0; const stopAt = MBB.Charge.kindOf(mv) === 'quick' ? 3 + Math.floor(rng() * 3) : 8;
      while (k < stopAt && rng() < CHARGE) k++;
      mult = MBB.Charge.mult(mv, k); gain = MBB.Charge.gaugeGain(k);
    } else {
      const hint = rng() < HINT ? (rng() < 0.5 ? 1 : 2) : 0;
      const sc = MBB.Spell.judge({ sec: 0.4 + rng() * 1.2, base: 1, mistakes: rng() < (hint ? MISS / 2 : MISS) ? 1 : 0, hint });
      mult = sc.mult; gain = sc.gauge;
    }
    // F. 필살기: ⚡3칸이면 받아쓰기 (65% 성공 2배, 아니면 1배)
    const fin = FIN && (B.gauge || 0) >= 3;
    if (fin) { B.gauge = 0; if (CHARGE) { let k = 0; while (k < 8 && rng() < CHARGE) k++; mult = MBB.Charge.mult(mv, k, { gmax: true }); } else mult = rng() < 0.65 ? 2 : 1; } else B.gauge = Math.min(3, (B.gauge || 0) + gain);
    // D. 상성 퀴즈: 새 상대마다 한 번, 👍 와 아닌 기술이 섞여 있으면 70% 로 맞혀 1.2배
    B.asked = B.asked || {};
    const ms = Gr.movesAt(me.id, me.lv), goods = ms.filter((m) => Bt.eff(m, foe.id) >= 2);
    if (QUIZ && !B.asked[B.ei] && goods.length && goods.length < ms.length) { B.asked[B.ei] = 1; if (rng() < 0.7 && Bt.eff(mv, foe.id) >= 2) mult *= 1.2; }
    const power = fin ? pickPower(B) : null;
    if (power) powerUse[power] = (powerUse[power] || 0) + 1;
    Bt.turn(B, { move: mv, mult, power });
  }
  // 참가 포켓몬 id 는 배틀 시작 때 것으로 (진화하면 S.team 이 바뀐다)
  // 경험치 (2026-12-09): 안 나간 팀 포켓몬도 나눠 가짐. EXP=old 면 예전(나간 포켓몬마다 전부)
  const usedIds = [...B.used].map((i) => party[i].id);
  const bench = process.env.EXP === 'old' ? [] : S.team.filter((id) => S.mons[id] && !usedIds.includes(id));
  const shares = process.env.EXP === 'old'
    ? [...B.used].map((i) => ({ id: party[i].id, exp: Math.round(B.defeated.reduce((a, lv) => a + Gr.expFor(lv), 0) * (3 / B.e.length) * (B.over === 'win' ? 1 : 0.5) * (B.p[i].hp > 0 ? 1 : 0.5)) }))
    : Bt.expShares(B, bench.map((id) => ({ lv: S.mons[id].lv }))).map((s) => ({ id: s.idx != null ? party[s.idx].id : bench[s.bench], exp: s.exp }));
  for (const s of shares) Gr.addExp(s.id, S.mons[s.id], s.exp);
  for (const s of shares) {
    const ev = S.mons[s.id] ? Gr.evoOptions(s.id, S.mons[s.id]) : [];
    if (ev.length) Gr.evolve(S, s.id, ev[0].to);
  }
  return B.over;
}
function pull(S, rng) {
  const r = rng();
  const kind = r < 0.6 ? 'monster' : r < 0.9 ? 'super' : r < 0.99 ? 'hyper' : 'master';
  const o = G.open(kind, S.dex, rng);
  S.dex[o.id] = 1;
  if (process.env.WHEEL === '0') { // 예전: 팀 평균 −2
    if (!S.mons[o.id]) S.mons[o.id] = { lv: Math.max(5, P.teamAvg(S) - 2), exp: 0 };
    else S.candy += o.candy;
    return;
  }
  // 🎡 레벨 돌림판 (2026-12-08): 최고 레벨 −10~0, 마스터볼 +1. 가진 포켓몬은 높게 나오면 올림
  const isNew = !S.mons[o.id];
  if (isNew) S.mons[o.id] = { lv: 5, exp: 0 }; else S.candy += o.candy;
  const roll = G.rollLv(S, o.id, kind, isNew, rng);
  if (roll.up) { S.mons[o.id].lv = roll.lv; S.mons[o.id].exp = 0; }
}
const power = (S, id) => S.mons[id].lv * 10 + MBB.MONS[id].s.reduce((a, b) => a + b, 0) / 10;
function pickTeam(S) {
  S.team = Object.keys(S.mons).map(Number).sort((a, b) => power(S, b) - power(S, a)).slice(0, 6);
  // 사탕은 팀 앞쪽에 고루
  while (S.candy >= 5) { const id = S.team[S.candy % Math.min(3, S.team.length)]; Gr.feedCandy(S, id, 5); }
}

// ✏️ 퀴즈 사탕 (2026-12-10): 배틀 1번마다 퀴즈 QR판. 한 판 = 사탕 1~2 + 맞힌 ⭐ (스탬프 30개 = 사탕 30 → ⭐ 1개 ≈ 사탕 1)
const QR = Number(process.env.QR || 0);
const MQR = Number(process.env.MQR || process.env.QR || 0); // 마스터즈 동안 배틀당 퀴즈 판 수
const mq = {}, winAt = {}, mStart = {};
const QHIT = Number(process.env.QHIT || 0.85); // 한 문제 맞힐 확률
function quizRound(S, rng) {
  let c = 0;
  for (let i = 0; i < 10; i++) if (rng() < QHIT) c++;
  S.candy += (c >= 8 ? 2 : 1) + c;
}
const firstTry = {}, lvAt = {}, battlesTo = {};
let totals = [];
for (let run = 0; run < RUNS; run++) {
  const rng = MBB.rng('sim' + run);
  const S = { mons: { 25: { lv: 5, exp: 0 } }, team: [25], dex: { 25: 1 }, candy: 0, tickets: { free: 0, gold: 0 } };
  for (let i = 0; i < 3; i++) pull(S, rng);
  let battles = 0, retry = false;
  const tried = new Set();
  while (P.phase(S) !== 'champion' && battles < 600) {
    if (rng() < PULL) pull(S, rng);
    const qr = P.phase(S) === 'master' ? MQR : QR; // 마스터즈에서 막히면 퀴즈를 더 풀어요
    for (let q = qr; q > 0; q--) if (q >= 1 || rng() < q) { quizRound(S, rng); if (P.phase(S) === 'master') mq[run] = (mq[run] || 0) + 1; }
    pickTeam(S);
    let opp;
    if (retry) { opp = P.practiceOpponent(S, rng); retry = false; }
    else if (P.phase(S) === 'gym') opp = P.gymOpponent(S.prog.badges, S.prog.gymStep);
    else opp = P.leagueOpponent(S, rng);
    battles++;
    const key = opp.kind === 'leader' ? `관장${opp.gym + 1}` : opp.kind === 'promo' ? `승급 ${opp.n}` : opp.kind === 'master' ? `${opp.round} ${opp.n}` : null;
    if (key && !tried.has(key)) {
      tried.add(key);
      (lvAt[key] = lvAt[key] || []).push(P.teamAvg(S));
      (battlesTo[key] = battlesTo[key] || []).push(battles);
    }
    const res = fight(S, opp, rng, `r${run}b${battles}`);
    if (key && (firstTry[key] = firstTry[key] || { n: 0, w: 0 }) && tried.has(key) && !firstTry[key][`done${run}`]) {
      firstTry[key][`done${run}`] = 1; firstTry[key].n++; if (res === 'win') firstTry[key].w++;
    }
    if (opp.kind === 'practice') continue;
    if (opp.kind === 'master') { if (mStart[run] == null) mStart[run] = battles; if (res === 'win') (winAt[key] = winAt[key] || []).push(battles - battlesTo[key][battlesTo[key].length - 1]); }
    if (res === 'win') P.onWin(S, opp, rng); else { P.onLose(S, opp, rng); retry = true; }
  }
  totals.push(battles);
}
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0);
console.log(`사탕 1개 = 경험치 ${Gr.CANDY_EXP}, 배틀당 퀴즈 ${QR}판 · 틀리는 비율 ${MISS}, 힌트 ${HINT}, 판마다 뽑기 ${PULL}, ${RUNS}번`);
console.log('상대'.padEnd(12), '첫 도전 승률', ' 팀 평균Lv', ' 몇 번째 배틀');
for (const k of Object.keys(firstTry)) {
  const f = firstTry[k];
  console.log(k.padEnd(12), `${((f.w / f.n) * 100).toFixed(0)}%`.padStart(8), avg(lvAt[k]).padStart(10), avg(battlesTo[k]).padStart(12));
}
totals.sort((a, b) => a - b);
console.log(`챔피언까지 배틀 수: 평균 ${avg(totals)}, 중앙 ${totals[RUNS >> 1]}, 90% ${totals[Math.floor(RUNS * 0.9)]}, 못 끝냄 ${totals.filter((t) => t >= 600).length}`);
const mb = totals.map((t, r) => t - (mStart[r] || t));
for (const k of Object.keys(winAt)) console.log(`${k}: 첫 도전부터 이길 때까지 배틀 평균 ${avg(winAt[k])} (최대 ${Math.max(...winAt[k])})`);
console.log(`마스터즈 전체: 배틀 평균 ${avg(mb)}, 퀴즈 평균 ${avg(Object.values(mq).concat([0]))}판 (90% ${Object.values(mq).sort((a,b)=>a-b)[Math.floor(RUNS*0.9)] || 0}판)`);
console.log('필살기 쓴 횟수', JSON.stringify(powerUse));
