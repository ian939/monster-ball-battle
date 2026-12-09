// 포켓몬 도트 그림을 assets/sprites/ 에 받는다 (이미 있으면 건너뜀).
//   1~649 : {id}.gif 앞(움직임) · {id}-b.gif 뒤(움직임) · {id}.png 앞(정지, 도감용)
//   EXTRA : {id}.png 앞 · {id}-b.png 뒤 (정지, 리그 상대 전용)
//   MEGA  : 메가·원시 모습 {폼id}.gif · {폼id}-b.gif · {폼id}.png (data/mega.js)
//   node tools/fetch-sprites.js
'use strict';
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'assets', 'sprites');
const B = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const ANIM = `${B}/versions/generation-v/black-white/animated`;
const EXTRA = require('./extra-ids.js');
const MEGA = require('./load.js')('data/mega.js').MEGA;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const jobs = [];
for (let id = 1; id <= 649; id++) {
  jobs.push([`${ANIM}/${id}.gif`, `${id}.gif`]);
  jobs.push([`${ANIM}/back/${id}.gif`, `${id}-b.gif`]);
  jobs.push([`${B}/${id}.png`, `${id}.png`]);
}
for (const id of EXTRA) {
  jobs.push([`${B}/${id}.png`, `${id}.png`]);
  jobs.push([`${B}/back/${id}.png`, `${id}-b.png`]);
}

for (const forms of Object.values(MEGA)) for (const { f } of forms) {
  jobs.push([`${ANIM}/${f}.gif`, `${f}.gif`]);
  jobs.push([`${ANIM}/back/${f}.gif`, `${f}-b.gif`]);
  jobs.push([`${B}/${f}.png`, `${f}.png`]);
}

let done = 0, skip = 0;
const missing = [];
async function one([url, name]) {
  const file = path.join(OUT, name);
  if (fs.existsSync(file)) { skip++; return; }
  for (let t = 1; t <= 4; t++) {
    try {
      const res = await fetch(url);
      if (res.status === 404) { missing.push(name); return; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      done++;
      return;
    } catch (e) {
      if (t === 4) { missing.push(`${name} (${e.message})`); return; }
      await sleep(800 * t);
    }
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (i < jobs.length) await one(jobs[i++]);
  }));
  console.log(`받음 ${done}, 건너뜀 ${skip}, 없음 ${missing.length}`);
  if (missing.length) console.log(missing.join('\n'));
})();
