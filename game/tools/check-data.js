// 데이터·그림이 다 갖춰졌는지 검사.  node tools/check-data.js  (문제 있으면 exit 1)
'use strict';
const fs = require('fs');
const path = require('path');
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js');
const SPR = path.join(__dirname, '..', 'assets', 'sprites');

const errs = [];
const has = (f) => fs.existsSync(path.join(SPR, f)) && fs.statSync(path.join(SPR, f)).size > 100;
let pool = 0;
for (const [idS, m] of Object.entries(MBB.MONS)) {
  const id = Number(idS);
  const tag = `${id} ${m.n}`;
  if (!/[가-힣]/.test(m.n)) errs.push(`${tag}: 한국어 이름 아님`);
  if (!m.t.every((t) => MBB.TYPES[t])) errs.push(`${tag}: 모르는 타입 ${m.t}`);
  if (m.s.length !== 6 || m.s.some((v) => !(v > 0))) errs.push(`${tag}: 능력치 이상`);
  if (!(m.g >= 1 && m.g <= 5)) errs.push(`${tag}: 등급 이상`);
  if (m.mv.length < 2 || m.mv.length > 4) errs.push(`${tag}: 기술 ${m.mv.length}개`);
  if (!m.mv.some(([mid]) => mid === m.sig)) errs.push(`${tag}: 고유 기술이 목록에 없음`);
  for (const [mid, lv] of m.mv) {
    const mv = MBB.MOVES[mid];
    if (!mv) { errs.push(`${tag}: 기술 ${mid} 없음`); continue; }
    if (!(mv.p > 0) || !MBB.TYPES[mv.t] || !/[가-힣]/.test(mv.n)) errs.push(`${tag}: 기술 ${mid} 데이터 이상`);
    if (![1, 20, 35].includes(lv)) errs.push(`${tag}: 기술 열림 레벨 ${lv}`);
  }
  if (m.mv.filter(([, lv]) => lv === 1).length < 2) errs.push(`${tag}: 처음 쓸 기술이 2개 미만`);
  for (const e of m.ev || []) if (!MBB.MONS[e.to]) errs.push(`${tag}: 진화 대상 ${e.to} 없음`);
  if (m.x) {
    if (!has(`${id}.png`) || !has(`${id}-b.png`)) errs.push(`${tag}: 상대용 그림 없음`);
  } else {
    pool++;
    for (const f of [`${id}.gif`, `${id}-b.gif`, `${id}.png`]) if (!has(f)) errs.push(`${tag}: 그림 ${f} 없음`);
  }
}
const names = Object.values(MBB.MONS).map((m) => m.n);
const dup = names.filter((n, i) => names.indexOf(n) !== i);
if (dup.length) errs.push(`이름 겹침: ${dup.join(', ')}`);
if (pool !== 649) errs.push(`뽑기 포켓몬 ${pool}마리 (649 이어야 함)`);
for (const g of [1, 2, 3, 4, 5]) {
  const n = Object.values(MBB.MONS).filter((m) => !m.x && m.g === g).length;
  if (n < 20) errs.push(`★${g} 가 ${n}마리뿐 (20 이상 권장)`);
}

console.log(`포켓몬 ${Object.keys(MBB.MONS).length} (뽑기 ${pool}), 기술 ${Object.keys(MBB.MOVES).length}`);
if (errs.length) { console.log(`문제 ${errs.length}개:\n` + errs.slice(0, 60).join('\n')); process.exit(1); }
console.log('OK — 데이터·그림 모두 갖춤');
