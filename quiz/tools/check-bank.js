/* 문제 은행 검사: node quiz/tools/check-bank.js [kor|eng|sci]
 * 정답이 보기에 있는지(첫 번째), 보기 2~4개·중복 없음, 해설·태그 있음, 단계별 개수, 같은 질문+그림 중복 */
const fs = require('fs'), path = require('path');
global.window = {};
const only = process.argv[2];
const subs = only ? [only] : ['kor', 'eng', 'sci'];
let bad = 0;
for (const k of subs) {
  eval(fs.readFileSync(path.join(__dirname, `../js/bank/${k}.js`), 'utf8'));
  const B = window.QUIZ_BANK[k];
  const seen = new Map();
  const counts = [];
  for (let l = 1; l <= 7; l++) {
    const arr = B[l] || [];
    counts.push(`${l}:${arr.length}`);
    arr.forEach((q, i) => {
      const where = `${k}-${l}-${i}`;
      const err = [];
      if (!q.text || !q.exp || !q.tag) err.push('빈 칸');
      if (!Array.isArray(q.opts) || q.opts.length < 2 || q.opts.length > 4) err.push('보기 개수');
      else if (new Set(q.opts).size !== q.opts.length) err.push('보기 중복');
      if (/다\.$/.test(q.exp.trim()) && !/니다\.$/.test(q.exp.trim())) err.push('해설이 ~다. 로 끝남');
      const key = q.text + '|' + q.pic;
      if (seen.has(key)) err.push('중복 문제 ' + seen.get(key));
      seen.set(key, where);
      if (err.length) { bad++; console.log('BAD', where, err.join(', '), '|', q.text); }
    });
  }
  console.log(k, counts.join(' '));
}
console.log(bad ? `문제 ${bad}개` : '모두 통과');
process.exit(bad ? 1 : 0);
