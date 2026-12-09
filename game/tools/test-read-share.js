// 📖 한글 문해력 비율 (2026-12-09 사용자 요청): node tools/test-read-share.js
'use strict';
const MBB = require('./load.js')('data/quiz/hangul.js', 'js/rng.js', 'js/quizcore.js');
const Qz = MBB.Quiz;
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('✗', m); } else console.log('✓', m); };
const rng = MBB.rng('read');
for (const stage of [3, 4, 5, 6, 7]) {
  const Q = { seen: {}, wrong: [] };
  let rd = 0, ev = 0; const N = 2000;
  for (let i = 0; i < N; i++) {
    const q = Qz.question(Q, 'hangul', stage, rng); Q.seen[q.id] = (Q.seen[q.id] || 0) + 1;
    if (Qz.READ_TAGS.has(q.tag)) rd++;
    const t = Qz.question({ seen: {}, wrong: [] }, 'hangul', stage, rng, null, true); if (Qz.READ_TAGS.has(t.tag)) ev++;
  }
  const all = Qz.pool('hangul', stage), base = all.filter((q) => Qz.READ_TAGS.has(q.tag)).length / all.length;
  ok(Math.abs(rd / N - Qz.READ_SHARE) < 0.05, `${stage}단계: 퀴즈에서 글 읽기 ${Math.round((rd / N) * 100)}% (목표 ${Qz.READ_SHARE * 100}%)`);
  ok(Math.abs(ev / N - base) < 0.06, `${stage}단계: 레벨 테스트는 골고루 ${Math.round((ev / N) * 100)}% (문제 비율 ${Math.round(base * 100)}%)`);
}
const one = Qz.question({ seen: {}, wrong: [] }, 'hangul', 1, rng);
ok(one && one.level === 1, '1단계(글 읽기 없음)도 문제가 나옴');
console.log(fail ? `실패 ${fail}` : '모두 통과');
process.exit(fail ? 1 : 0);
