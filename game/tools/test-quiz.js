// 퀴즈 규칙 시험.  node tools/test-quiz.js
'use strict';
const MBB = require('./load.js')('data/quiz/hangul.js', 'data/quiz/math.js', 'data/quiz/english.js', 'data/quiz/science.js', 'js/rng.js', 'js/quizcore.js');
const Qz = MBB.Quiz;
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const rng = MBB.rng('quiz');

// 문항: 과목·단계마다 있고, 보기를 섞어도 정답이 맞는지
for (const k of Qz.KEYS) {
  for (let s = 1; s <= 7; s++) ok(Qz.pool(k, s).length >= 10, `${k} ${s}단계 문항 ${Qz.pool(k, s).length}`);
  for (const src of Qz.pool(k, 3).slice(0, 30)) {
    const S = {}; const Q = Qz.state(S);
    const q = Qz.question(Q, k, 3, rng);
    const orig = Qz.pool(k, 3).find((x) => x.id === q.id);
    ok(q.choices[q.answer] === orig.choices[orig.answer], `${q.id} 섞은 뒤 정답`);
    if (orig.choiceSvg) ok(q.choiceSvg[q.answer] === orig.choiceSvg[orig.answer], `${q.id} 그림 보기 정답`);
  }
}
// 덜 본 문제부터
{
  const S = {}; const Q = Qz.state(S);
  const ids = new Set();
  const n = Qz.pool('science', 3).length;
  for (let i = 0; i < n; i++) { const q = Qz.question(Q, 'science', 3, rng); ids.add(q.id); Q.seen[q.id] = (Q.seen[q.id] || 0) + 1; }
  ok(ids.size >= n - 2, `한 바퀴에 거의 다 나옴 (${ids.size}/${n})`);
  // 한글은 📖 글 읽기를 더 자주 내지만 (2026-12-09), 그 안에서도 덜 본 문제부터 — 다 보기 전엔 겹치지 않음
  const Q2 = Qz.state({}); const rdN = Qz.pool('hangul', 3).filter((q) => Qz.READ_TAGS.has(q.tag)).length;
  const rd = []; for (let i = 0; i < 60; i++) { const q = Qz.question(Q2, 'hangul', 3, rng); Q2.seen[q.id] = (Q2.seen[q.id] || 0) + 1; if (Qz.READ_TAGS.has(q.tag)) rd.push(q.id); }
  ok(new Set(rd.slice(0, rdN)).size === Math.min(rd.length, rdN), `한글 글 읽기도 다 보기 전엔 안 겹침 (${rd.length}번 중 ${new Set(rd).size}개, 모두 ${rdN}개)`);
}
// 계단: 다 맞히면 5, 다 틀리면 1, 3단계만 통과하면 3
const run = (fn) => { const st = Qz.newStair(); for (let i = 0; i < 60; i++) { const r = Qz.stairAnswer(st, fn(st.stage)); if (r.done) return r.place; } return null; };
ok(run(() => true) === 5, '다 맞히면 5단계');
ok(run(() => false) === 1, '다 틀리면 1단계');
ok(run((s) => s <= 3) === 3, '3단계까지 아는 아이 = 3');
ok(run((s) => s <= 2) === 2, '2단계까지 아는 아이 = 2');
ok(run((s) => s <= 4) === 4, '4단계까지 아는 아이 = 4');
// 코인 (2026-12-05 결정): 문제마다 0, 판 끝에 10개 4·8~9개 3·6~7개 2·그 밖 1, 레벨 처음 통과 +3, 하루 3판
{
  const S = {}; const Q = Qz.state(S);
  Qz.place(Q, 'math', 3, 'd');
  const q = Qz.question(Q, 'math', 3, rng);
  const r = Qz.answer(Q, q, q.answer);
  ok(r.ok && r.stamps === 1 && r.coins === undefined, '정답 = ⭐1, 코인 없음');
  const q2 = Qz.question(Q, 'math', 3, rng);
  const r2 = Qz.answer(Q, q2, (q2.answer + 1) % q2.choices.length);
  ok(!r2.ok && r2.stamps === 0 && Q.wrong.length === 1, '틀리면 ⭐0, 틀린 문제 모음');
  const again = Object.assign({}, q2);
  const r3 = Qz.answer(Q, again, again.answer);
  ok(r3.review && r3.stamps === 2 && Q.wrong.length === 0, '틀렸던 문제 다시 맞힘 = ⭐2');
  ok(Q.stamps.math === 3, `수학 스탬프 3 (${Q.stamps.math})`);
  [[10, 4], [9, 3], [8, 3], [7, 2], [6, 2], [5, 1], [0, 1]].forEach(([c, want]) => ok(Qz.ROUND_COINS(c) === want, `${c}개 → ${want}코인`));
  // 하루 3판
  const S2 = {}; const Q2 = Qz.state(S2);
  const coins = [1, 2, 3, 4].map(() => Qz.roundEnd(Q2, null, null, 10, 10, 3, 'd'));
  ok(coins.map((x) => x.coins).join() === '4,4,4,0' && coins[3].practice, '하루 3판까지, 4판째는 연습판');
  ok(Qz.roundEnd(Q2, null, null, 10, 10, 3, 'e').coins === 4, '다음 날이면 다시 받음');
  ok(Qz.roundEnd(Q2, null, null, 10, 9, 3, 'f').coins === 0, '10문제를 다 안 풀면 0');
  ok(Qz.roundEnd(Qz.state({}), null, null, 10, 10, 0, 'd').coins === 4, '제한 없음 설정');
  ok(Qz.ROUNDS_PER_DAY === 10, '코인 판은 하루 10판 (2026-12-07)');
  // 🍬 사탕 (2026-12-06): 코인 판에서 8개 이상 2, 그 밖 1, 연습판·다 안 풀면 0
  ok(coins.map((x) => x.candy).join() === '2,2,2,0', '사탕: 코인 판마다 2개(10개 맞힘), 연습판 0');
  { const Q3 = Qz.state({}); ok(Qz.roundEnd(Q3, null, null, 7, 10, 0, 'd').candy === 1 && Qz.roundEnd(Q3, null, null, 8, 10, 0, 'd').candy === 2 && Qz.roundEnd(Q3, null, null, 10, 9, 0, 'd').candy === 0, '사탕: 7개 1 · 8개 2 · 다 안 풀면 0'); }
  // 스탬프판
  const S3 = {}; const Q3 = Qz.state(S3); Q3.stamps.english = 65;
  const b3 = Qz.board(Q3, 'english');
  ok(b3.boards === 2 && b3.cur === 5, `65개 = 2장 + 5칸 (${JSON.stringify(b3)})`);
}
// 레벨 통과
{
  const S = {}; const Q = Qz.state(S); Qz.place(Q, 'english', 2, 'd');
  ok(Qz.stageOf(Q, 'english', 3) === 4, '레벨 3 = 기준 + 2');
  const r1 = Qz.roundEnd(Q, 'english', 1, 7, 10, 3, 'd');
  ok(!r1.cleared && r1.coins === 2 && Q.subj.english.open === 1, '7개 = 2코인, 통과 못 함');
  const r2 = Qz.roundEnd(Q, 'english', 1, 8, 10, 3, 'd');
  ok(r2.cleared && r2.coins === 3 + 3 && Q.subj.english.open === 2, `8개 → 3 + 통과 3, 레벨 2 열림 (${r2.coins})`);
  const r3 = Qz.roundEnd(Q, 'english', 1, 10, 10, 3, 'd');
  ok(!r3.cleared && r3.coins === 4, '같은 레벨 두 번째는 통과 보상 없음');
  const r4 = Qz.roundEnd(Q, 'english', 2, 9, 10, 3, 'd');
  ok(r4.practice && r4.cleared && r4.coins === 3, '연습판이어도 레벨 처음 통과는 +3');
  ok(Qz.roundEnd(Q, 'english', 3, 8, 10, 3, 'd').all3, '레벨 3 통과');
}
// 돌아가며 하기 (2026-12-06): 끝까지 푼 과목은 나머지를 한 번씩 해야 다시
{
  const S = {}; const Q = Qz.state(S);
  ['hangul', 'math', 'english', 'science'].forEach((k) => Qz.place(Q, k, 3, 'd'));
  Qz.roundEnd(Q, 'hangul', 1, 9, 10, 0, 'd');
  ok(Qz.locked(Q, 'hangul') && !Qz.locked(Q, 'math'), '한글 끝 → 한글만 잠김');
  ok(!Qz.locked(Q, 'hangul', false), '끄면 안 잠김');
  Qz.roundEnd(Q, 'math', 1, 3, 9, 0, 'd');
  ok(!Qz.locked(Q, 'math'), '중간에 그만둔 판(9문제)은 안 침');
  Qz.roundEnd(Q, null, null, 9, 10, 0, 'd');
  ok(Q.cycle.length === 1, '골고루 퀴즈는 바퀴에 안 침');
  Qz.roundEnd(Q, 'math', 1, 5, 10, 0, 'd'); Qz.roundEnd(Q, 'english', 1, 5, 10, 0, 'd');
  ok(Qz.locked(Q, 'english') && Q.cycle.length === 3, '세 과목 끝');
  Qz.roundEnd(Q, 'science', 1, 5, 10, 0, 'd');
  ok(Q.cycle.length === 0 && !Qz.locked(Q, 'hangul'), '네 과목 다 하면 새 바퀴');
}
// 퀴즈 앱 기록 가져오기
{
  const S = {};
  const got = Qz.importOld(S, JSON.stringify({ subj: { kor: { base: 4, open: 2, cleared: { 1: 'x' } }, eng: { base: 2 } } }));
  ok(got && S.quiz.subj.hangul.base === 4 && S.quiz.subj.hangul.open === 2 && S.quiz.subj.english.base === 2 && !S.quiz.subj.math.base, '퀴즈 앱 기준 단계 가져옴');
  ok(!Qz.importOld(S, '{}'), '두 번은 안 가져옴');
}
console.log(fail ? `\n실패 ${fail}개 (통과 ${pass})` : `\nOK (${pass}개)`);
process.exit(fail ? 1 : 0);
