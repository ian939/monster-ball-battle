// 지는 아이 팁 규칙 시험.  node tools/test-tips.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/trainers.js', 'js/rng.js', 'js/gacha.js',
  'js/arrows.js', 'js/growth.js', 'js/battle.js', 'js/progress.js', 'js/tips.js');
const Tp = MBB.Tips, P = MBB.Progress;
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const opp = P.gymOpponent(0, 1); // 야로 (풀)

// 진 횟수·응원 모드
{
  const S = { team: [25], mons: { 25: { lv: 5 } } };
  ok(Tp.losses(S, opp) === 0, '처음엔 0');
  [1, 2, 3].forEach(() => Tp.record(S, opp, false));
  ok(Tp.losses(S, opp) === 3 && Tp.cheer(S, opp), '3번 지면 응원 모드');
  Tp.record(S, P.gymOpponent(1, 1), false);
  ok(Tp.losses(S, P.gymOpponent(1, 1)) === 1, '상대마다 따로 센다');
  Tp.record(S, opp, true);
  ok(Tp.losses(S, opp) === 0 && !Tp.cheer(S, opp), '이기면 0');
  Tp.record(S, P.practiceOpponent({ team: [25], mons: { 25: { lv: 5 } } }, MBB.rng('x')), false);
  ok(!Object.keys(S.prog.losses).some((k) => k === 'practice'), '연습 배틀은 안 센다');
}
// 팁 고르기
{
  // 레벨 낮음 + 풀에 약한 타입 없음, 가진 포켓몬 중에 불꽃(파이리)이 있음
  const S = { team: [25, 7], mons: { 25: { lv: 5 }, 7: { lv: 5 }, 4: { lv: 5 } }, stats: { lastAcc: 0.4 } };
  const t = Tp.before(S, opp);
  const txt = t.map((x) => x.text).join(' / ');
  ok(t.some((x) => x.act === 'practice'), `레벨 팁 (${txt})`);
  ok(t.some((x) => x.act === 'team' && /파이리/.test(x.text)), `가진 불꽃 포켓몬을 넣으라는 팁 (${txt})`);
  ok(t.length <= 3, '팁은 3개까지');
  // 불꽃이 하나도 없으면 뽑기 팁
  const S2 = { team: [7], mons: { 7: { lv: 20 } }, stats: {} };
  ok(Tp.before(S2, opp).some((x) => x.act === 'catch'), '잘 듣는 포켓몬이 없으면 뽑기 팁');
  // 조사
  ok(/파이리를/.test(txt) || /파이리을/.test(txt) === false, '조사 을/를');
}
// 배틀 도중 팁
{
  const B = MBB.Battle.create({ player: [{ id: 7, lv: 10 }, { id: 4, lv: 10 }], enemy: [{ id: 1, lv: 10 }], seed: 't' });
  const d = Tp.during({}, B);
  ok(d && /파이리/.test(d.text) && /교체/.test(d.text), `물 포켓몬 vs 풀 → 불꽃 동료로 교체 팁 (${d && d.text})`);
  B.pi = 1;
  const d2 = Tp.during({}, B);
  ok(d2 && /👍/.test(d2.text), `불꽃이면 👍 기술 안내 (${d2 && d2.text})`);
}
// 👍 도 동료도 없으면 통하는 기술 안내 (피카츄 vs 땅)
{
  const B = MBB.Battle.create({ player: [{ id: 25, lv: 10 }], enemy: [{ id: 50, lv: 10 }], seed: 't2' });
  const d = Tp.during({}, B);
  ok(d && /전기쇼크/.test(d.text) && /✖/.test(d.text) && /전광석화/.test(d.text), `안 통하는 기술 대신 통하는 기술 (${d && d.text})`);
}
console.log(fail ? `\n실패 ${fail}개 (통과 ${pass})` : `\nOK (${pass}개)`);
process.exit(fail ? 1 : 0);
