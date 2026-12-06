// 문장 배틀 규칙 시험.  node tools/test-sentence.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'data/sentences.js', 'js/rng.js', 'js/spell.js', 'js/sentence.js');
const Se = MBB.Sent;
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const O = (t) => Se.orders(Se.parse(t)).map((o) => o.join(' '));

// 어순 자유
ok(O('숲 속에서 동료와 산다.').sort().join('|') === '동료와 숲 속에서|숲 속에서 동료와', `조사 덩어리끼리 바꿔도 정답 (${O('숲 속에서 동료와 산다.')})`);
ok(O('기운이 없으면 불꽃이 약해진다.').length === 1, '조사로 안 끝나는 앞말(~면)은 뒷말과 붙음 → 한 가지');
ok(O('입에서 강력한 거품을 발사한다.').sort().join('|') === '강력한 거품을 입에서|입에서 강력한 거품을', `꾸미는 말은 뒷말과 붙어 다님 (${O('입에서 강력한 거품을 발사한다.')})`);
ok(O('건강할 때는 불꽃도 강하게 타오른다.').every((o) => o.endsWith('강하게')), '서술어 바로 앞 부사는 자리 고정');
ok(Se.parse('숲 속에서 동료와 산다.').pred === 3, '서술어 = 끝 어절');
ok(O('위험해지면 등껍질에 손발을 감추고 몸을 지킨다.').length === 1, '이음말(~면·~고)까지는 고정');
ok(O('수면에서 물을 분사하여 먹이를 잡는다.').every((o) => o.startsWith('수면에서 물을 분사하여')), '~하여 앞마디 고정, 뒤는 자유');

// 놓기
let st = Se.newInput(Se.parse('숲 속에서 동료와 산다.'));
ok(Se.nextOf(st).sort().join() === '동료와,숲', '처음엔 덩어리 첫 어절 두 가지');
ok(Se.press(st, '속에서') === 'bad' && st.mistakes === 1 && !st.placed.length, '틀리면 안 놓임');
ok(Se.press(st, '동료와') === 'ok' && Se.press(st, '숲') === 'ok' && Se.press(st, '속에서') === 'done', '다른 순서로도 완성');
st = Se.newInput(Se.parse('숲 속에서 동료와 산다.'));
Se.press(st, '숲');
ok(Se.press(st, '동료와') === 'bad', '덩어리를 쪼개면 틀림 (숲 → 동료와)');

// 고르기
ok(Se.lenFor(35) === 3 && Se.lenFor(70) === 4 && Se.lenFor(90) === 5 && Se.lenFor(120) === 6, '위력 → 어절 수');
const r = MBB.rng('s');
const p = Se.pick(25, 4, r);
ok(p.n === 4 && p.text.split(' ').length === 4 && p.audio.endsWith(`25-4-${p.k}.mp3`), `피카츄 4어절 (${p.text})`);
const p2 = Se.pick(25, 4, r, [p.text]);
ok(p2.text !== p.text || MBB.SENT[25][4].length === 1, '이번 배틀에 쓴 문장은 피함');
const ids = Object.keys(MBB.MONS).filter((i) => !MBB.MONS[i].x);
ok(ids.every((i) => [3, 4, 5, 6].every((n) => { const q = Se.pick(i, n, r); return q.audio && Math.abs(q.n - n) <= 3; })), '모든 포켓몬·길이에 문장이 나옴 (없으면 가까운 길이)');
let bad = 0, total = 0;
for (const i of ids) for (const n of [3, 4, 5, 6]) for (const t of MBB.SENT[i][n]) { total++; const P = Se.parse(t); if (P.words.length !== n || !/(다|요)[.!]$/.test(P.words[P.pred])) bad++; }
ok(!bad, `문장 데이터 모양 (${total}개 중 이상 ${bad})`);
const f = Se.fake(Se.parse('숲 속에서 동료와 산다.'), r);
ok(f && !['숲', '속에서', '동료와', '산다.'].includes(f), `가짜 칩 = 조사 바꾼 어절 (${f})`);
ok(Math.abs(Se.baseSec(4, 'gymA') - 11.6) < 1e-9 && Se.baseSec(4, 'master') < 11.6, '기본 시간 (4어절 11.6초)');
const many = ids.map((i) => Se.orders(Se.parse(Se.pick(i, 6, r).text)).length);
console.log('6어절 문장 정답 순서 개수: 평균', (many.reduce((a, b) => a + b, 0) / many.length).toFixed(1), '최대', Math.max(...many));

console.log(fail ? `\n실패 ${fail}개 (통과 ${pass})` : `\nOK (${pass}개)`);
process.exit(fail ? 1 : 0);
