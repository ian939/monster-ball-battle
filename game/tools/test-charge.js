// 영어 충전 배틀 규칙 시험.  node tools/test-charge.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/move-pp.js', 'data/words.js', 'js/rng.js', 'js/charge.js');
const C = MBB.Charge;
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const byName = (n) => Number(Object.keys(MBB.MOVES).find((k) => MBB.MOVES[k].n === n));
const idOfKind = (kind, p) => Number(Object.keys(MBB.MOVES).find((k) => C.kindOf(k) === kind && MBB.MOVES[k].p === p));

// 성장 유형
const tackle = byName('몸통박치기');
ok(C.kindOf(tackle) === 'quick', `몸통박치기(PP ${MBB.MOVE_PP[tackle]}) = 순발형`);
const q40 = idOfKind('quick', 40), e90 = idOfKind('even', 90), s120 = idOfKind('slow', 120);
ok(q40 && e90 && s120, '세 유형 예시 기술이 있음');
ok(C.power(q40, 0) === 40 && C.power(e90, 0) === 90 && C.power(s120, 0) === 120, '모두 원래 위력에서 시작 (2026-12-08)');
ok(C.power(q40, 3) === 64 && C.power(q40, 8) === 74, `순발형 40 → 3개 64, 8개 74 (${C.curve(q40)})`);
ok(C.power(e90, 8) === 176, `균형형 90 → 8개 176 (${C.curve(e90)})`);
ok(C.power(s120, 8) === 264, `대기만성형 120 → 8개 264 (${C.curve(s120)})`);
const gaps = C.curve(s120).slice(1).map((v, i) => v - C.curve(s120)[i]);
ok(gaps.every((g, i) => i === 0 || g >= gaps[i - 1]), '대기만성형은 갈수록 많이 오름');
const r = (mid, k) => C.mult(mid, k);
ok(r(q40, 2) > r(e90, 2) && r(e90, 2) > r(s120, 2) && r(s120, 8) > r(e90, 8) && r(e90, 8) > r(q40, 8), '조금 맞히면 순발형, 다 맞히면 대기만성형이 배수가 제일 큼');
// 거다이맥스·관장 규칙
ok(C.power(e90, 4, { gmax: true }) - C.power(e90, 0) === 2 * (C.power(e90, 4) - C.power(e90, 0)), '거다이맥스: 오르는 폭 2배');
ok(C.power(q40, 2, { boost: 0.7 }) < C.power(q40, 2) && C.power(q40, 2, { boost: 1.5 }) > C.power(q40, 2) && C.power(q40, 0, { boost: 0.7 }) === 40, '🪨 오르는 폭 0.7 · 👊 1.5배 (시작 위력은 그대로)');
ok(C.gaugeGain(2) === 0 && C.gaugeGain(3) === 1 && C.gaugeGain(6) === 2, '거다이맥스 게이지: 3개 1칸 · 6개 2칸');

// 충전 진행
let st = C.newCharge(e90);
ok(C.answer(st, true) === 'up' && C.answer(st, true) === 'up' && st.k === 2, '맞히면 올라감');
ok(C.answer(st, false) === 'fire' && st.done && st.k === 2, '틀리면 모은 위력 그대로 발사 (C-1)');
st = C.newCharge(e90);
for (let i = 0; i < 7; i++) C.answer(st, true);
ok(C.answer(st, true) === 'full' && st.k === 8, '8개 다 맞히면 자동 발사');
st = C.newCharge(e90, { forgive: true });
ok(C.answer(st, false) === 'forgiven' && !st.done && C.answer(st, false) === 'fire', '🌿 처음 한 번은 봐줌');

// 단어 문제
ok(MBB.WORDS.length > 300, `단어장 ${MBB.WORDS.length}개`);
ok(C.lvFromStage(null) === 1 && C.lvFromStage(3) === 1 && C.lvFromStage(4) === 2 && C.lvFromStage(6) === 3, '영어 실력 단계 → 단어 레벨');
const rr = MBB.rng('w');
let bad = 0, types = {};
for (let i = 0; i < 600; i++) {
  const lv = 1 + (i % 3);
  const q = C.question(lv, rr, { n: 3 + (i % 2) });
  types[q.type] = (types[q.type] || 0) + 1;
  const kos = q.choices.map((c) => c.ko), ens = q.choices.map((c) => c.en);
  if (q.choices[q.answer] !== q.w || q.w.lv > lv || new Set(kos).size !== kos.length || new Set(ens).size !== ens.length
    || (q.type === 'pic' && q.choices.filter((c) => c.emo === q.w.emo).length !== 1)) bad++;
}
ok(!bad, `문제 600개: 답이 하나, 보기 뜻·그림 안 겹침, 레벨 안 넘음 (이상 ${bad})`);
ok(types.pic && types.listen && types.meaning, `그림·소리·뜻 문제가 골고루 (${JSON.stringify(types)})`);
ok(!Array.from({ length: 100 }, () => C.question(1, rr, { noPic: true })).some((q) => q.type === 'pic'), '🌙 그림 문제 없음');
ok(Array.from({ length: 80 }, () => C.question(2, rr, { exact: true })).every((q) => q.w.lv === 2), '도전 문제: 그 레벨 단어만');
ok(C.challengeLv(1) === 2 && C.challengeLv(2) === 3 && C.challengeLv(3) === 3, '마지막 도전 = 한 단계 위 (Lv3 은 Lv3)');
const recent = MBB.WORDS.filter((w) => w.lv === 1).slice(0, 50).map((w) => w.id);
ok(Array.from({ length: 50 }, () => C.question(1, rr, { recent })).every((q) => !recent.includes(q.w.id)), '최근 낸 단어는 피함');
const missQ = Array.from({ length: 200 }, () => C.question(3, rr, { miss: ['dog'] })).filter((q) => q.w.id === 'dog').length;
ok(missQ > 30, `틀렸던 단어가 자주 다시 나옴 (200번 중 ${missQ})`);

console.log(fail ? `\n실패 ${fail}개 (통과 ${pass})` : `\nOK (${pass}개)`);
process.exit(fail ? 1 : 0);
