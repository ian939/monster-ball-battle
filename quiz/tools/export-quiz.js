/* 문제 은행(js/questions.js)을 게임 쪽 규격(plan.md §9)으로 내보낸다.
 *   node quiz/tools/export-quiz.js   →  game/data/quiz/{hangul,math,english,science}.js
 *
 * - 한글·영어·과학: 손으로 쓴 문제 그대로. id = <과목>-L<레벨>-<번호> (문제 순서를 바꾸면 id 가 바뀌니 끝에만 덧붙일 것)
 * - 수학: 생성기를 씨앗 난수로 돌려 레벨마다 12문제를 고정해서 뽑는다 (실행할 때마다 같은 결과)
 * - 규격 밖 필드: pic(이모지 그림), svg(시계 그림), tag(약한 부분 집계용) — 게임이 안 쓰면 무시해도 된다
 */
const fs = require('fs');
const path = require('path');

let seed = 20261205;
Math.random = function () { // mulberry32
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
global.window = {};
for (const f of ['bank/kor.js', 'bank/eng.js', 'bank/sci.js', 'geo.js', 'questions.js']) eval(fs.readFileSync(path.join(__dirname, '../js/', f), 'utf8'));
const D = window.QUIZ_DATA;

const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
function toItem(id, level, q) {
  const choices = shuffle(q.opts);
  const pic = typeof q.pic === 'string' && q.pic ? q.pic : null;
  const svg = q.pic && typeof q.pic === 'object' ? q.pic.svg.replace(/\s+/g, ' ') : null;
  return { id, level, type: 'choice', prompt: q.text, promptVoice: null, image: null,
    choices, answer: choices.indexOf(q.opts[0]), explain: q.exp, tag: q.tag, pic, svg,
    choiceSvg: q.optSvg ? choices.map((c) => q.optSvg[c].replace(/\s+/g, ' ')) : null };
}

const OUT = path.join(__dirname, '../../game/data/quiz');
fs.mkdirSync(OUT, { recursive: true });
const NAMES = { kor: 'hangul', math: 'math', eng: 'english', sci: 'science' };
const summary = [];
for (const [k, name] of Object.entries(NAMES)) {
  const items = [];
  for (let l = 1; l <= D.MAX_STAGE; l++) {
    if (k === 'math') {
      const seen = new Set(); let n = 0, tries = 0;
      // 단계별 문제 수 (2026-12-10 사용자 요청: 수학을 더 채우고 7~8세(3·4단계)를 제일 많이)
      const want = { 1: 30, 2: 30, 3: 150, 4: 150, 5: 60, 6: 36, 7: 36 }[l];
      while (n < want && tries < 20000) {
        tries++;
        const gens = D.MATH[l]; const gi = tries % gens.length; // 겹치면 다음 종류로 넘어가 골고루
        const q = gens[gi]();
        const sig = q.text + JSON.stringify(q.pic) + JSON.stringify(q.optSvg || q.opts);
        if (seen.has(sig)) continue;
        seen.add(sig); n++;
        items.push(toItem(`math-L${l}-${String(n).padStart(2, '0')}`, l, q));
      }
    } else {
      D.BANK[k][l].forEach((q, i) => items.push(toItem(`${name}-L${l}-${String(i + 1).padStart(2, '0')}`, l, q)));
    }
  }
  for (const it of items) if (it.answer < 0 || new Set(it.choices).size !== it.choices.length) throw new Error('bad ' + it.id);
  const body = `/* 자동 생성 — quiz/tools/export-quiz.js. 직접 고치지 말고 quiz/js/questions.js 를 고친 뒤 다시 내보낼 것 */\n`
    + `window.QUIZ = window.QUIZ || {};\nQUIZ.${name} = ${JSON.stringify(items, null, 1)};\n`;
  fs.writeFileSync(path.join(OUT, `${name}.js`), body, 'utf8');
  summary.push(`${name}: ${items.length}`);
}
console.log(summary.join(', '));
