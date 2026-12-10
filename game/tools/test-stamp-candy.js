// 🍬 스탬프판 완성 = 사탕 30개, 스탬프판에서 눌러 받기 (2026-12-10): node tools/test-stamp-candy.js
'use strict';
const MBB = require('./load.js')('js/quizcore.js');
const Qz = MBB.Quiz;
let bad = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const S = { candy: 5 };
const Q = Qz.state(S);
Q.stamps.english = 29;
ok(Qz.unclaimed(Q, 'english') === 0 && Qz.claimBoard(S, 'english') === 0 && S.candy === 5, '29개: 아직 없음');
Q.stamps.english = 30;
ok(Qz.unclaimed(Q, 'english') === 1 && S.candy === 5, '30개: 받을 것 1장 (자동으로 안 들어옴)');
ok(Qz.claimBoard(S, 'english') === 30 && S.candy === 35, '눌러 받기 → 🍬 30');
ok(Qz.claimBoard(S, 'english') === 0 && S.candy === 35 && Qz.unclaimed(Q, 'english') === 0, '같은 장은 두 번 안 줌');
Q.stamps.english = 61; Q.stamps.math = 95;
ok(Qz.unclaimed(Q, 'math') === 3, '수학 3장(이전 것도) 받을 수 있음');
ok(Qz.claimBoard(S, 'math') === 90 && Qz.claimBoard(S, 'english') === 30 && S.candy === 155, `영어 2장째 + 수학 3장 → ${S.candy}`);
console.log(bad ? `실패 ${bad}` : '모두 통과');
process.exit(bad ? 1 : 0);
