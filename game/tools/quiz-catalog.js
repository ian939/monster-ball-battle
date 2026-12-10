// 퀴즈 문제 목록 페이지 만들기: 과목·단계·유형별 문제 수 + 유형마다 예시 문제(그림·보기·정답·설명 그대로)
//   node tools/quiz-catalog.js  →  ../퀴즈-문제-목록.html
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
const SUBJS = ['hangul', 'math', 'english', 'science'];
for (const s of SUBJS) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'data', 'quiz', s + '.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'quizcore.js'), 'utf8'), ctx);
const Qz = ctx.MBB.Quiz, QUIZ = ctx.QUIZ;
const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ST = Qz.STAGES.slice(1);
const total = SUBJS.reduce((a, s) => a + QUIZ[s].length, 0);
const kindOf = (q) => (q.svg ? '그림(그려 넣은 도형·시계 등)' : q.pic ? '그림(이모지)' : q.choiceSvg ? '보기가 그림' : '글만');

// 표 1: 과목 × 단계
const cnt = (s, lv) => QUIZ[s].filter((q) => q.level === lv).length;
let t1 = `<table><tr><th>과목</th>${ST.map((st) => `<th>${st.ic} ${st.n}<br><small>${st.age}</small></th>`).join('')}<th>합계</th></tr>`;
for (const s of SUBJS) t1 += `<tr><td><b>${Qz.SUBJ[s].n}</b></td>${ST.map((_, i) => `<td>${cnt(s, i + 1)}</td>`).join('')}<td><b>${QUIZ[s].length}</b></td></tr>`;
t1 += `<tr class="sum"><td>합계</td>${ST.map((_, i) => `<td>${SUBJS.reduce((a, s) => a + cnt(s, i + 1), 0)}</td>`).join('')}<td><b>${total}</b></td></tr></table>`;

// 과목별: 유형 × 단계 표 + 유형마다 예시
function subjSection(s) {
  const qs = QUIZ[s];
  const tags = [...new Set(qs.map((q) => q.tag))];
  // 처음 나오는 단계 순, 같으면 많은 순
  const first = (t) => Math.min(...qs.filter((q) => q.tag === t).map((q) => q.level));
  const n = (t) => qs.filter((q) => q.tag === t).length;
  tags.sort((a, b) => first(a) - first(b) || n(b) - n(a));
  const kinds = {}; qs.forEach((q) => (kinds[kindOf(q)] = (kinds[kindOf(q)] || 0) + 1));
  let tb = `<table class="tag"><tr><th>유형</th>${ST.map((st) => `<th title="${st.n} ${st.age}">${st.ic}<br><small>${st.age}</small></th>`).join('')}<th>합계</th></tr>`;
  for (const t of tags) tb += `<tr><td><a href="#${s}-${encodeURIComponent(t)}">${esc(t)}</a></td>${ST.map((_, i) => { const c = qs.filter((q) => q.tag === t && q.level === i + 1).length; return `<td class="${c ? 'on' : ''}">${c || ''}</td>`; }).join('')}<td><b>${n(t)}</b></td></tr>`;
  tb += '</table>';
  // 예시: 유형마다 처음 단계 문제 1개 + (여러 단계에 걸치면) 가장 높은 단계 문제 1개
  const ex = tags.map((t) => {
    const list = qs.filter((q) => q.tag === t).sort((a, b) => a.level - b.level);
    const picks = [list[0]]; if (list[list.length - 1].level !== list[0].level) picks.push(list[list.length - 1]);
    return `<div class="tagbox" id="${s}-${encodeURIComponent(t)}"><h4>${esc(t)} <small>${list.length}문제 · ${[...new Set(list.map((q) => ST[q.level - 1].ic + ST[q.level - 1].age))].join(' ')}</small></h4><div class="cards">${picks.map(card).join('')}</div></div>`;
  }).join('');
  return `<section id="${s}"><h2 style="--c:${Qz.SUBJ[s].c}">${Qz.SUBJ[s].n} <small>${qs.length}문제 · 유형 ${tags.length}가지</small></h2>
    <p class="kinds">${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>${tb}<h3>유형별 예시</h3><div class="exgrid">${ex}</div></section>`;
}
function card(q) {
  const pic = q.svg ? `<div class="svg">${q.svg}</div>` : q.pic ? `<div class="pic">${esc(q.pic)}</div>` : '';
  const ch = q.choices.map((c, i) => `<li class="${i === q.answer ? 'ans' : ''}">${q.choiceSvg ? `<span class="csvg">${q.choiceSvg[i]}</span>` : esc(c)}${i === q.answer ? ' <b>⭕</b>' : ''}</li>`).join('');
  return `<div class="card"><div class="meta">${ST[q.level - 1].ic} ${ST[q.level - 1].n}(${ST[q.level - 1].age}) · <code>${esc(q.id)}</code></div>
    <div class="prompt">${esc(q.prompt).replace(/\n/g, '<br>')}</div>${pic}<ol class="ch">${ch}</ol><div class="ex">💡 ${esc(q.explain)}</div></div>`;
}

const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>몬스터볼 뽑기 배틀 — 퀴즈 문제 목록</title><style>
body{font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;margin:0;background:#f6f4ef;color:#222;line-height:1.5}
main{max-width:1100px;margin:0 auto;padding:24px}
h1{margin:0 0 4px} h2{border-left:8px solid var(--c);padding-left:10px;margin-top:48px} h2 small,h4 small{font-weight:400;color:#777;font-size:.75em}
nav a{margin-right:14px} .lead{color:#555}
table{border-collapse:collapse;background:#fff;margin:10px 0;font-size:14px} th,td{border:1px solid #ddd;padding:4px 8px;text-align:center} td:first-child{text-align:left}
tr.sum td{background:#f0ede4;font-weight:700} table.tag td.on{background:#eaf6ee} table.tag a{color:#222;text-decoration:none} table.tag a:hover{text-decoration:underline}
.rules{background:#fff;border:1px solid #ddd;border-radius:10px;padding:12px 18px} .rules li{margin:3px 0}
.kinds{color:#555;font-size:14px}
.exgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px;align-items:start} .tagbox h4{margin:0 0 6px}
.cards{display:flex;flex-direction:column;gap:8px}
.card{background:#fff;border:1px solid #ddd;border-radius:10px;padding:10px 14px}
.meta{font-size:12px;color:#888} .prompt{font-weight:700;margin:4px 0;white-space:normal}
.pic{font-size:30px;line-height:1.3;word-break:break-all} .svg svg{max-width:220px;max-height:160px;width:100%;height:auto}
.csvg svg{width:70px;height:70px;vertical-align:middle}
.ch{margin:6px 0;padding-left:22px} .ch li.ans{color:#0a7a3a;font-weight:700}
.ex{font-size:13px;color:#555;background:#faf8f2;border-radius:6px;padding:4px 8px}
</style></head><body><main>
<h1>🎮 몬스터볼 뽑기 배틀 — 퀴즈 문제 목록</h1>
<p class="lead">게임에 들어 있는 퀴즈 문제 <b>${total}개</b> (4과목 · 7단계). 유형마다 실제 문제를 그대로 보여 줍니다. ⭕ = 정답. 만든 날 ${new Date().toISOString().slice(0, 10)}, <code>node game/tools/quiz-catalog.js</code> 로 다시 만들 수 있어요.</p>
<nav>${SUBJS.map((s) => `<a href="#${s}">${Qz.SUBJ[s].n} ${QUIZ[s].length}</a>`).join('')}</nav>
<h2 style="--c:#555">한눈에 보기 — 과목 × 단계</h2>${t1}
<div class="rules"><b>퀴즈가 나오는 방식</b><ul>
<li>단계 7개: ${ST.map((st, i) => `${i + 1} ${st.ic}${st.n}(${st.age})`).join(' · ')}</li>
<li>과목마다 처음에 <b>실력 알아보기</b>를 해서 "기준 단계"를 정해요 (3단계부터 시작, 4문제씩 풀어 3개 이상 맞히면 한 단계 위로·못 맞히면 아래로, 기준 단계는 1~5단계 중에서 정해짐). 이때는 정답을 알려 주지 않고 🤔 모르겠어요 가 있어요.</li>
<li>그 뒤 퀴즈는 <b>레벨 1·2·3</b> = 기준 단계, +1, +2 단계 문제. 한 판 ${Qz.ROUND}문제, ${Qz.CLEAR}개 이상 맞히면 다음 레벨이 열려요.</li>
<li>코인: 10개 맞힘 4 · 8~9개 3 · 6~7개 2 · 그 밖 1 (하루 ${Qz.ROUNDS_PER_DAY}판까지), 사탕: 8개 이상 2 · 그 밖 1.</li>
<li>한글은 그 단계에 📖 글 읽기 문제가 있으면 <b>${Math.round(Qz.READ_SHARE * 100)}%</b>를 글 읽기에서 내요 (2026-12-09). 실력 알아보기는 골고루.</li>
<li>틀린 문제는 나중에 "다시 도전"으로 또 나오고, 맞히면 ⭐ 2개.</li></ul></div>
${SUBJS.map(subjSection).join('')}
</main></body></html>`;
const out = path.join(__dirname, '..', '..', '퀴즈-문제-목록.html');
fs.writeFileSync(out, html);
console.log(out, Math.round(html.length / 1024) + 'KB');
