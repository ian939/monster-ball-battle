// 배포 전: APP_VERSION 과 모든 ?v= (index.html + js 의 import 경로) 를 한 번에 올린다.
//   node tools/bump-version.js            → 오늘 날짜 + 다음 글자 (2026-12-05a → b)
//   node tools/bump-version.js 2026-12-06a
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cur = html.match(/APP_VERSION = '([^']+)'/)[1];
let next = process.argv[2];
if (!next) {
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  next = cur.startsWith(day) ? day + String.fromCharCode(cur.charCodeAt(cur.length - 1) + 1) : day + 'a';
}

const files = ['index.html'];
(function walk(dir) {
  for (const f of fs.readdirSync(path.join(ROOT, dir))) {
    const rel = path.join(dir, f);
    if (fs.statSync(path.join(ROOT, rel)).isDirectory()) walk(rel);
    else if (f.endsWith('.js')) files.push(rel);
  }
})('js');

let n = 0;
for (const rel of files) {
  const p = path.join(ROOT, rel);
  let s = fs.readFileSync(p, 'utf8');
  const before = s;
  s = s.replace(/APP_VERSION = '[^']+'/, `APP_VERSION = '${next}'`);
  s = s.replace(/\?v=\d{4}-\d{2}-\d{2}[a-z]/g, `?v=${next}`);
  // import 경로에 ?v= 가 빠진 것 채우기
  s = s.replace(/(from\s+'\.{1,2}\/[^'?]+\.js)'/g, `$1?v=${next}'`);
  if (s !== before) { fs.writeFileSync(p, s); n++; }
}
console.log(`${cur} → ${next} (파일 ${n}개)`);
