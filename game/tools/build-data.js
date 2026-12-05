// tools/cache/ 의 PokeAPI 원본 → data/pokemon.js (게임이 읽는 정적 데이터)
//   node tools/build-data.js
// 규칙은 plan.md §3 (등급 §3.2, 기술 §3.3, 진화 §8).
'use strict';
const fs = require('fs');
const path = require('path');

const CACHE = path.join(__dirname, 'cache');
const OUT = path.join(__dirname, '..', 'data', 'pokemon.js');
const EXTRA = require('./extra-ids.js');
const BAN = new Set(require('../data/move-ban.js'));
const POOL_MAX = 649;

const read = (kind, id) => {
  const f = path.join(CACHE, kind, `${id}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const idOf = (u) => Number(u.split('/').filter(Boolean).pop());
const ko = (names) => (names.find((n) => n.language.name === 'ko') || {}).name;

// ---------- 기술 ----------
const moveCache = new Map();
function move(id) {
  if (moveCache.has(id)) return moveCache.get(id);
  const m = read('move', id);
  let v = null;
  if (m && m.power && m.damage_class && m.damage_class.name !== 'status' && ko(m.names) && !BAN.has(m.name)) {
    v = { id, key: m.name, n: ko(m.names), t: m.type.name, p: m.power, c: m.damage_class.name === 'physical' ? 'p' : 's', pr: m.priority || 0 };
  }
  moveCache.set(id, v);
  return v;
}

// 레벨업으로 배우는 공격 기술 [{mv, lv}].
// 5세대 이하는 블랙·화이트(없으면 블랙2·화이트2)에서 배우는 것만 — 뒤 세대 기술이 섞이지 않게.
// 그렇게 해서 하나도 없을 때만 아무 버전.
function learnset(p, id) {
  const pref = id <= POOL_MAX ? ['black-white', 'black-2-white-2'] : ['sword-shield', 'scarlet-violet'];
  const strict = [], loose = [];
  for (const m of p.moves) {
    const lu = m.version_group_details.filter((d) => d.move_learn_method.name === 'level-up');
    if (!lu.length) continue;
    const mv = move(idOf(m.move.url));
    if (!mv) continue;
    const d = pref.map((v) => lu.find((x) => x.version_group.name === v)).find(Boolean);
    if (d) strict.push({ mv, lv: d.level_learned_at });
    loose.push({ mv, lv: lu[lu.length - 1].level_learned_at });
  }
  return strict.length ? strict : loose;
}

const TACKLE = 33;
// 기술이 모자랄 때 채우는 타입별 기본기 (PokeAPI 이름)
const BASIC = {
  normal: 'tackle', fire: 'ember', water: 'water-gun', electric: 'thunder-shock', grass: 'vine-whip',
  ice: 'powder-snow', fighting: 'rock-smash', poison: 'poison-sting', ground: 'mud-slap', flying: 'gust',
  psychic: 'confusion', bug: 'bug-bite', rock: 'rock-throw', ghost: 'lick', dragon: 'dragon-breath',
  dark: 'bite', steel: 'metal-claw', fairy: 'fairy-wind',
};
const byName = new Map();
for (const f of fs.readdirSync(path.join(CACHE, 'move'))) {
  const m = JSON.parse(fs.readFileSync(path.join(CACHE, 'move', f), 'utf8'));
  byName.set(m.name, m.id);
}
const moveByName = (k) => (byName.has(k) ? move(byName.get(k)) : null);
const OVERRIDE = require('../data/move-override.js');

function pickMoves(types, ls) {
  const stab = ls.filter((x) => types.includes(x.mv.t)).sort((a, b) => b.mv.p - a.mv.p || b.lv - a.lv);
  const other = ls.filter((x) => !types.includes(x.mv.t)).sort((a, b) => b.mv.p - a.mv.p);
  const chosen = [];
  const has = (mv) => chosen.some((c) => c.id === mv.id);
  // ① 고유 기술 = 자기 타입 중 가장 센 것 (없으면 아무거나 가장 센 것)
  const sig = (stab[0] || other[0] || {}).mv || move(TACKLE);
  chosen.push(sig);
  // ② 자기 타입의 약한 기술 (가장 일찍 배우는 것)
  const weak = stab.filter((x) => x.mv.id !== sig.id).sort((a, b) => a.lv - b.lv || a.mv.p - b.mv.p)[0];
  if (weak) chosen.push(weak.mv);
  // ③④ 다른 타입 기술 — 타입이 겹치지 않게, 센 것부터
  const usedT = new Set(chosen.map((m) => m.t));
  for (const x of other) {
    if (chosen.length >= 4) break;
    if (usedT.has(x.mv.t) || has(x.mv)) continue;
    chosen.push(x.mv); usedT.add(x.mv.t);
  }
  // 그래도 모자라면 아무 기술로 채움 → 최소 2개 (자기 타입 기본기 → 몸통박치기)
  for (const x of [...stab, ...other]) { if (chosen.length >= 4) break; if (!has(x.mv)) chosen.push(x.mv); }
  for (const f of [moveByName(BASIC[types[0]]), types[1] && moveByName(BASIC[types[1]]), move(TACKLE), moveByName('quick-attack')]) {
    if (chosen.length >= 2) break;
    if (f && !has(f)) chosen.push(f);
  }
  return { sig, list: chosen.slice(0, 4) };
}
// 약한 기술부터 Lv1·1·20·35 에 열린다 → 고유 기술(가장 셈)은 보통 나중에 "새 기술을 배웠다!" (plan §3.3)
const UNLOCK = [1, 1, 20, 35];
function withUnlock({ sig, list }) {
  const sorted = list.slice().sort((a, b) => a.p - b.p);
  return { sig: sig.id, mv: sorted.map((m, i) => [m.id, UNLOCK[i]]), list };
}

// ---------- 등급 (plan §3.2) ----------
function grade(bst, s) {
  if (s.is_legendary || s.is_mythical) return 5;
  if (bst >= 535) return 4; // 580 이면 7마리뿐이라 낮춤 (2026-12-05)
  if (bst >= 500) return 3;
  if (bst >= 400) return 2;
  return 1;
}

// ---------- 진화 ----------
// 레벨 진화는 그 레벨, 돌·친밀도·교환 등은 30 (두 번째 진화면 40), 베이비는 15.
const evo = {};
function walk(node, depth) {
  const from = idOf(node.species.url);
  const fromSp = read('pokemon-species', from);
  for (const child of node.evolves_to) {
    const to = idOf(child.species.url);
    // 뽑기 포켓몬은 뽑기 범위 안으로만 진화 (파오리 → 창파나이트 같은 상대 전용으로 가지 않게)
    if (to <= POOL_MAX || (from > POOL_MAX && EXTRA.includes(to))) {
      const d = child.evolution_details[0] || {};
      let lv = d.trigger && d.trigger.name === 'level-up' && d.min_level ? d.min_level : null;
      if (!lv) lv = fromSp && fromSp.is_baby ? 15 : depth === 0 ? 30 : 40;
      (evo[from] = evo[from] || []).push({ to, lv });
    }
    walk(child, depth + 1);
  }
}

// ---------- 모으기 ----------
const ids = [...Array(POOL_MAX).keys()].map((i) => i + 1).concat(EXTRA);
const chains = new Set();
const mons = {};
const moves = {};
const problems = [];
for (const id of ids) {
  const p = read('pokemon', id), s = read('pokemon-species', id);
  if (!p || !s) { problems.push(`${id}: 캐시 없음`); continue; }
  const types = p.types.sort((a, b) => a.slot - b.slot).map((t) => t.type.name);
  const st = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']
    .map((k) => p.stats.find((x) => x.stat.name === k).base_stat);
  const bst = st.reduce((a, b) => a + b, 0);
  let pick;
  if (OVERRIDE[id]) {
    const list = OVERRIDE[id].map((k) => moveByName(k) || problems.push(`${id}: override 기술 ${k} 없음`)).filter((m) => m && m.id);
    const stab = list.filter((m) => types.includes(m.t)).sort((a, b) => b.p - a.p);
    pick = withUnlock({ sig: stab[0] || list[0], list });
  } else {
    pick = withUnlock(pickMoves(types, learnset(p, id)));
  }
  pick.list.forEach((m) => { moves[m.id] = { n: m.n, t: m.t, p: m.p, c: m.c, ...(m.pr ? { pr: m.pr } : {}) }; }); // pr = 우선도 (선제 기술)
  const name = ko(s.names);
  if (!name) problems.push(`${id}: 한국어 이름 없음`);
  mons[id] = {
    n: name || p.name, t: types, s: st, g: grade(bst, s),
    mv: pick.mv, sig: pick.sig,
    pre: s.evolves_from_species ? idOf(s.evolves_from_species.url) : 0,
  };
  if (id > POOL_MAX) mons[id].x = 1; // 뽑기에 안 나옴
  if (s.evolution_chain) chains.add(idOf(s.evolution_chain.url));
}
for (const c of chains) { const ch = read('evolution-chain', c); if (ch) walk(ch.chain, 0); }
for (const [from, list] of Object.entries(evo)) if (mons[from]) mons[from].ev = list;

const header = '// 자동 생성: node tools/build-data.js — 손으로 고치지 말 것 (규칙은 build-data.js, 기술 빼기는 move-ban.js)\n';
const body = 'window.MBB = window.MBB || {};\n'
  + `MBB.MONS = ${JSON.stringify(mons)};\n`
  + `MBB.MOVES = ${JSON.stringify(moves)};\n`;
fs.writeFileSync(OUT, header + body);
if (typeof module !== 'undefined' && require.main !== module) module.exports = { mons, moves };

const dist = [0, 0, 0, 0, 0, 0];
for (const [id, m] of Object.entries(mons)) if (!m.x) dist[m.g]++;
console.log(`포켓몬 ${Object.keys(mons).length} (뽑기 ${dist.reduce((a, b) => a + b)}), 기술 ${Object.keys(moves).length}`);
console.log(`등급 분포 ★1~★5: ${dist.slice(1).join(' / ')}`);
console.log(`쓴 바이트 ${fs.statSync(OUT).size}`);
if (problems.length) console.log('문제:\n' + problems.join('\n'));
