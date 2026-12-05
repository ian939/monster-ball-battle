// 화살표·배틀·성장·진행 규칙 시험.  node tools/test-logic.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/trainers.js', 'js/rng.js', 'js/gacha.js',
  'js/arrows.js', 'js/growth.js', 'js/battle.js', 'js/progress.js');
let fail = 0, pass = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('✗ ' + msg); } };
const A = MBB.Arrows, Bt = MBB.Battle, Gr = MBB.Growth, P = MBB.Progress;

// ---------- 화살표 ----------
for (const id of Object.keys(MBB.MOVES).map(Number)) {
  const s = A.seqFor(id);
  ok(s.length === A.lengthFor(MBB.MOVES[id].p), `기술 ${id} 길이`);
  ok(A.valid(s), `기술 ${id} 금지 패턴 ${s.join('')}`);
  ok(A.seqFor(id) === s && JSON.stringify(require('./load.js')('data/pokemon.js', 'js/rng.js', 'js/arrows.js').Arrows.seqFor(id)) === JSON.stringify(s), `기술 ${id} 줄이 고정이 아님`);
}
ok(A.lengthFor(40) === 3 && A.lengthFor(80) === 4 && A.lengthFor(90) === 5 && A.lengthFor(120) === 6, '길이 규칙');
ok(A.score(['U', 'D', 'L'], ['U', 'D', 'L']).mult === 1.2, '완벽 ×1.2');
ok(A.score(['U', 'D', 'L'], ['U', 'D', 'L'], true).mult === 1.5, '안 보고 완벽 ×1.5');
ok(Math.abs(A.score(['U', 'D', 'L', 'R'], ['U', 'U', 'L', 'R']).mult - 0.75) < 1e-9, '4개 중 3개 = 0.75');
ok(A.score(['U', 'D', 'L'], []).mult === 0.2, '하나도 못 맞히면 0.2');
ok(A.score(['U', 'D', 'L'], ['U', 'D', 'L'], false, true).mult === 1, '힌트 보고 완벽 = 1배 (2026-12-06)');
ok(A.score(['U', 'D', 'L', 'R'], ['U', 'D', 'L', 'U'], false, true).mult === 0.75, '힌트 보고 4개 중 3개 = 0.75');
ok(A.stars(2) === 0 && A.stars(3) === 1 && A.stars(10) === 2 && A.stars(25) === 3, '숙련 ★');
ok(A.showTime(5, 'gymA', 0) > A.showTime(5, 'master', 0) && A.showTime(5, 'gymA', 3) < A.showTime(5, 'gymA', 0), '보기 시간');
console.log('예: 10만볼트', A.seqFor(85).map((d) => A.SYM[d]).join(''), '· 몸통박치기', A.seqFor(33).map((d) => A.SYM[d]).join(''));

// ---------- 배틀 ----------
{
  const pika = Bt.makeMon({ id: 25, lv: 12 }), sprout = Bt.makeMon({ id: 69, lv: 12 }), geo = Bt.makeMon({ id: 74, lv: 12 });
  ok(Bt.eff(84, 74) === 0, '전기 → 꼬마돌(땅) 0배');
  ok(Bt.damage(pika, geo, 84, 1).dmg === 0, '0배면 피해 0');
  ok(Bt.eff(52, 1) === 2, '불꽃 → 이상해씨 2배');
  const d1 = Bt.damage(pika, sprout, 84, 1, () => 0.5).dmg, d2 = Bt.damage(pika, sprout, 84, 0.5, () => 0.5).dmg;
  ok(d1 > 0 && Math.abs(d2 - d1 / 2) <= 1, `화살표 배수가 피해에 비례 (${d1}, ${d2})`);
  ok(Bt.makeMon({ id: 6, lv: 62, hpMul: 1.5 }).max === Math.floor(Bt.stats(6, 62).hp * 1.5), '단델 리자몽 HP 1.5배');

  // 한 판 끝까지: 늘 완벽 → 이김, 늘 0.2 + 낮은 레벨 → 짐
  const play = (mult, plv) => {
    const B = Bt.create({ player: [{ id: 25, lv: plv }, { id: 4, lv: plv }], enemy: [{ id: 16, lv: 10 }, { id: 19, lv: 10 }], seed: 'x' + mult + plv });
    let guard = 0;
    while (!B.over && guard++ < 200) {
      if (B.needSwap) { Bt.swapAfterFaint(B, Bt.alive(B.p)[0]); continue; }
      const mv = Gr.movesAt(B.p[B.pi].id, B.p[B.pi].lv);
      Bt.turn(B, { move: mv[mv.length - 1], mult });
    }
    return B;
  };
  const w = play(1.2, 14), l = play(0.2, 5);
  ok(w.over === 'win', '완벽하게 누르면 이김');
  ok(l.over === 'lose', '0.2 + 낮은 레벨이면 짐');
  ok(Bt.expShares(w).every((s) => s.exp > 0), '이기면 경험치');
  ok(Bt.expShares(l).every((s) => s.exp >= 0), '져도 경험치 (반)');
  // 교체는 한 차례를 쓴다
  const B = Bt.create({ player: [{ id: 25, lv: 10 }, { id: 4, lv: 10 }], enemy: [{ id: 16, lv: 10 }], seed: 's' });
  const hp0 = B.p[1].hp;
  const ev = Bt.turn(B, { swap: 1 });
  ok(ev.length === 1 && ev[0].t === 'swap' && B.p[1].hp === hp0 && B.pi === 1, '교체하면 상대가 공격하지 않음 (2026-12-06)');
}

// ---------- 공격 순서: 우선도 → 스피드 (2026-12-06) ----------
{
  const slow = Bt.makeMon({ id: 7, lv: 10 }), fast = Bt.makeMon({ id: 25, lv: 30 });
  const QA = Object.keys(MBB.MOVES).map(Number).find((m) => MBB.MOVES[m].n === '전광석화');
  const TK = 33, ES = Object.keys(MBB.MOVES).map(Number).find((m) => MBB.MOVES[m].n === '신속');
  ok(Bt.first(fast, TK, slow, TK) === 'p' && Bt.first(slow, TK, fast, TK) === 'e', '스피드 높은 쪽이 먼저');
  ok(Bt.first(slow, QA, fast, TK) === 'p', '느려도 전광석화(⏩+1)는 먼저');
  ok(Bt.first(slow, QA, fast, ES) === 'e', '상대가 신속(+2)이면 상대가 먼저');
  ok(Bt.first(fast, null, Bt.makeMon({ id: 25, lv: 30 }), null) === 'tie', '같은 스피드는 tie (화면 표시용)');
  // 실제 차례: 느린 꼬부기가 전광석화로 먼저 친다
  const B = Bt.create({ player: [{ id: 7, lv: 10 }], enemy: [{ id: 25, lv: 30 }], seed: 'pr' });
  B.p[0].st = Object.assign({}, B.p[0].st);
  const ev = Bt.turn(B, { move: QA, mult: 1 });
  ok(ev[0].t === 'hit' && ev[0].side === 'p', '차례에서도 선제 기술이 먼저 나감');
}

// ---------- 성장 ----------
{
  const mon = { lv: 5, exp: 0 };
  const r = Gr.addExp(25, mon, 5000);
  ok(mon.lv > 20 && r.newMoves.includes(85), `피카츄 Lv${mon.lv}, 10만볼트 배움`);
  ok(Gr.evoOptions(4, { lv: 16 }).some((e) => e.to === 5), '파이리 Lv16 진화');
  ok(Gr.evoOptions(4, { lv: 16, noEvo: 16 }).length === 0, '"그대로" 하면 그 레벨엔 안 물어봄');
  ok(Gr.evoOptions(133, { lv: 30 }).length >= 5, '이브이 여러 갈래');
  const S = { mons: { 4: { lv: 16, exp: 3 } }, team: [25, 4], dex: { 4: {} }, candy: 0 };
  Gr.evolve(S, 4, 5);
  ok(S.mons[5] && !S.mons[4] && S.team.join() === '25,5' && S.dex[5], '진화하면 팀·도감 바뀜');
  const S2 = { mons: { 4: { lv: 20, exp: 0 }, 5: { lv: 18, exp: 0 } }, team: [4, 5], dex: { 4: {}, 5: {} }, candy: 0 };
  Gr.evolve(S2, 4, 5);
  ok(S2.mons[5].lv === 20 && S2.team.join() === '5' && S2.candy === 5, '이미 있는 포켓몬으로 진화 → 합치고 사탕');
  const S3 = { mons: { 25: { lv: 5, exp: 0 } }, candy: 10 };
  Gr.feedCandy(S3, 25, 3);
  ok(S3.candy === 7 && S3.mons[25].lv > 5, '사탕 주기');
}

// ---------- 데이터·진행 ----------
{
  const all = [...MBB.GYMS.flatMap((g) => [...g.team, ...g.pupil.team]), ...Object.values(MBB.LEAGUE).flatMap((c) => c.boss.team),
    ...MBB.MASTERS.flatMap((m) => m.team), ...MBB.DEFENDERS.flatMap((d) => d.team)];
  const missing = [...new Set(all)].filter((id) => !MBB.MONS[id]);
  ok(!missing.length, `상대 포켓몬 데이터 없음: ${missing}`);
  const fs = require('fs'), path = require('path');
  const sprites = [...MBB.GYMS.flatMap((g) => [g.sprite, g.pupil.sprite]), ...Object.values(MBB.LEAGUE).map((c) => c.boss.sprite),
    ...MBB.MASTERS.map((m) => m.sprite), ...MBB.DEFENDERS.map((d) => d.sprite), ...MBB.TRAINER_KINDS.map((k) => k[1]), 'ash'];
  const noSpr = sprites.filter((s) => !fs.existsSync(path.join(__dirname, '..', 'assets', 'trainers', s + '.png')));
  ok(!noSpr.length, `트레이너 그림 없음: ${noSpr}`);

  // 처음부터 챔피언까지 진행 흐름
  const S = { team: [25], mons: { 25: { lv: 50 } }, tickets: { free: 0, gold: 0 } };
  const rng = MBB.rng('prog');
  ok(P.phase(S) === 'gym', '처음엔 체육관');
  for (let i = 0; i < 8; i++) {
    const pu = P.gymOpponent(i, S.prog.gymStep);
    ok(pu.kind === 'pupil', `${i + 1}관 제자 먼저`);
    P.onWin(S, pu, rng);
    const r = P.onWin(S, P.gymOpponent(i, S.prog.gymStep), rng);
    ok(r.badge === i, `${i + 1}관 배지`);
  }
  ok(P.phase(S) === 'league' && S.tickets.free + S.tickets.gold > 0, '배지 8개 → 리그, 보상 받음');
  let ranks = [S.prog.league.rank], guard = 0;
  while (P.phase(S) === 'league' && guard++ < 50) { const o = P.leagueOpponent(S, rng); P.onWin(S, o, rng); ranks.push(S.prog.league.rank); }
  ok(P.phase(S) === 'master' && S.prog.league.rank === 8, '하이퍼 승급전 → 마스터즈 에이트 8위');
  ok(ranks.every((r, i) => i === 0 || r <= ranks[i - 1]), '이기면 순위는 내려가지 않음(숫자가 작아짐)');
  console.log('순위 흐름:', ranks.join(' → '));
  ok(P.leagueOpponent(S, rng).n === '성호', '8강 성호');
  P.onWin(S, P.leagueOpponent(S, rng), rng);
  P.onLose(S, P.leagueOpponent(S, rng), rng);
  ok(S.prog.master === 0, '토너먼트에서 지면 8강부터');
  for (let i = 0; i < 3; i++) P.onWin(S, P.leagueOpponent(S, rng), rng);
  ok(S.prog.champion && P.phase(S) === 'champion', '단델 이기면 챔피언');
  const fin = MBB.MASTERS[2];
  ok(P.leagueOpponent({ prog: { ...P.fresh(), badges: 8, league: { cls: 'master', rank: 2 }, master: 2 }, team: [] }, rng).team.slice(-1)[0].hpMul === fin.bigAce, '결승 에이스 거대');
  ok(P.leagueOpponent(S, rng).kind === 'defense', '우승 뒤엔 방어전');
  // 하이퍼에서 지면 순위 내려감
  const H = { prog: { ...P.fresh(), badges: 8, league: { cls: 'hyper', rank: 50, wins: 1 } }, team: [] };
  const lr = P.onLose(H, { kind: 'league' }, rng);
  ok(lr.rankTo > 50 && lr.rankTo <= 55, '하이퍼에서 지면 3~5칸');
}

console.log(fail ? `\n실패 ${fail}개 (통과 ${pass})` : `\nOK (${pass}개)`);
process.exit(fail ? 1 : 0);
