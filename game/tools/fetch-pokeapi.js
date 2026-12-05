// PokeAPI 원본 JSON 을 tools/cache/ 에 받아 둔다 (이미 있으면 건너뜀).
// 게임 데이터로 바꾸는 건 build-data.js 가 한다 — 규칙을 고칠 때 다시 받을 필요 없음.
//   node tools/fetch-pokeapi.js
'use strict';
const fs = require('fs');
const path = require('path');

const CACHE = path.join(__dirname, 'cache');
const API = 'https://pokeapi.co/api/v2';
const POOL_MAX = 649; // 뽑기 범위 1~5세대 (plan Q1)
const EXTRA = require('./extra-ids.js'); // 리그 상대 전용 (6세대 이후)
const CONCURRENCY = 4;
const GAP_MS = 120;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fetched = 0, cached = 0;

async function get(kind, id, url) {
  const dir = path.join(CACHE, kind);
  const file = path.join(dir, `${id}.json`);
  if (fs.existsSync(file)) { cached++; return JSON.parse(fs.readFileSync(file, 'utf8')); }
  fs.mkdirSync(dir, { recursive: true });
  for (let tryNo = 1; ; tryNo++) {
    try {
      const res = await fetch(url || `${API}/${kind}/${id}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      fs.writeFileSync(file, JSON.stringify(json));
      fetched++;
      await sleep(GAP_MS);
      return json;
    } catch (e) {
      if (tryNo >= 4) throw new Error(`${kind}/${id}: ${e.message}`);
      await sleep(1000 * tryNo);
    }
  }
}

async function pool(items, fn) {
  let i = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (i < items.length) { const it = items[i++]; await fn(it); }
  });
  await Promise.all(workers);
}

const idFromUrl = (u) => Number(u.split('/').filter(Boolean).pop());

(async () => {
  const ids = [...Array(POOL_MAX).keys()].map((i) => i + 1).concat(EXTRA);
  const moveIds = new Set();
  const chainIds = new Set();

  console.log(`포켓몬 ${ids.length}마리 받기…`);
  await pool(ids, async (id) => {
    const p = await get('pokemon', id);
    const s = await get('pokemon-species', id);
    for (const m of p.moves) {
      if (m.version_group_details.some((d) => d.move_learn_method.name === 'level-up')) moveIds.add(idFromUrl(m.move.url));
    }
    if (s.evolution_chain) chainIds.add(idFromUrl(s.evolution_chain.url));
    if ((fetched + cached) % 200 < 2) console.log(`  ${fetched + cached}…`);
  });

  console.log(`기술 ${moveIds.size}개 받기…`);
  await pool([...moveIds], (id) => get('move', id));

  console.log(`진화 사슬 ${chainIds.size}개 받기…`);
  await pool([...chainIds], (id) => get('evolution-chain', id));

  console.log(`끝: 새로 받음 ${fetched}, 캐시 ${cached}`);
})().catch((e) => { console.error(e); process.exit(1); });
