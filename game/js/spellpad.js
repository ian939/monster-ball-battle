// 글자 판 (2026-12-06 — 화살표 입력판 대신). 규칙은 js/spell.js, plan §6.2·6.3
// 줄 = 기술 하나. 배운 기술은 글자를 섞어 놓고, 못 배운 기술은 회색.
// 아이는 기술 이름을 떠올려 글자를 차례로 누른다 → 다 쓰면 onDone(mid, 판정)
import { h, wait } from './ui.js?v=2026-12-06t';
const MBB = window.MBB;

export const speed = () => MBB.SPEED || 1; // ?fast 시험용
export const sylSrc = (s) => `assets/voice/syl/${s.charCodeAt(0).toString(16)}.mp3`;
export const moveSrc = (mid) => `assets/voice/move/${mid}.mp3`;

// 글자를 작게 보여 주기 (기술 수첩)
export function wordView(mid) {
  return h('span', { class: 'wordv' }, MBB.Spell.word(mid).map((s) => h('i', {}, s)));
}

/**
 * @param {object} o
 *  moves [[mid, 배우는 레벨]] · lv · nFake · rng · base(n) 기본 시간(초) · badge(mid) 줄 왼쪽 표시
 *  play(srcs) 소리 · sfx(k) · onDone(mid, 판정, {mistakes, hint, sec})
 *  rule { free 힌트 상한 없음, top 최대 배수, reshuffle 누를 때마다 섞기, rocks 바위 칸 수, hintSec 힌트 보이는 시간 }
 *  hint 처음 힌트 단계 (연습용)
 */
export function spellBoard(o) {
  const Sp = MBB.Spell;
  const rule = o.rule || {};
  const rows = Sp.board(o.moves, o.lv, o.nFake, o.rng);
  const learned = rows.filter((r) => !r.locked);
  const st = Sp.newInput(learned.map((r) => ({ mid: r.mid, word: r.word })));
  let hint = o.hint || 0, t0 = 0, done = false, hintTimer = null;

  // 바위 (🪨 마쿠와): 배운 줄의 진짜 글자 몇 칸을 덮는다. 누르면 깨진다
  const realTiles = learned.flatMap((r) => r.tiles.filter((t) => t.real));
  for (let k = 0; k < (rule.rocks || 0) && realTiles.length; k++) realTiles.splice(Math.floor(o.rng() * realTiles.length), 1)[0].rock = true;

  const bar = h('div', { class: 'sbar' }, h('i'));
  const rowEls = rows.map((r) => {
    r.el = h('div', { class: `srow ${r.locked ? 'locked' : ''}`, style: { '--mc': MBB.TYPES[MBB.MOVES[r.mid].t].c } });
    r.nameEl = h('div', { class: 'sname' }, MBB.MOVES[r.mid].n);
    r.tileBox = h('div', { class: 'stiles' }, r.tiles.map((t) => {
      t.row = r;
      t.el = h('button', { class: `stile ${t.rock ? 'rock' : ''}`, disabled: r.locked, onpointerdown: (e) => { e.preventDefault(); tap(t); } },
        h('span', { class: 'sg' }, t.rock ? '🪨' : t.s));
      return t.el;
    }));
    r.el.append(h('div', { class: 'sbadge' }, r.locked ? h('span', { class: 'slv' }, `🔒Lv${r.at}`) : o.badge(r.mid)), r.nameEl, r.tileBox);
    return r.el;
  });
  const el = h('div', { class: 'spad on' }, h('div', { class: 'srows' }, rowEls), bar);

  function tap(t) {
    if (done || t.row.locked || t.used) return;
    if (t.rock) { t.rock = false; t.el.classList.remove('rock'); t.el.firstChild.textContent = t.s; o.sfx('shake'); return; }
    if (!t0) { t0 = performance.now(); startBar(); }
    const r = Sp.press(st, t.s);
    if (r === 'bad') {
      t.el.classList.remove('shake'); void t.el.offsetWidth; t.el.classList.add('shake');
      o.sfx('wrong');
      if (st.miss >= 2) glowNext();
      return;
    }
    t.used = true;
    t.el.classList.add('used');
    t.el.append(h('b', { class: 'sno' }, String(st.typed.length)));
    o.play([sylSrc(t.s)]);
    clearGlow();
    markRows();
    if (r.done) return finish(r.done);
    if (rule.reshuffle) learned.forEach((rw) => { const free = rw.tiles.filter((x) => !x.used); Sp.shuffle(free, o.rng).forEach((x) => rw.tileBox.append(x.el)); });
  }
  // 지금 쓰는 낱말이 될 수 있는 줄만 밝게
  function markRows() {
    const c = new Set(Sp.cands(st).map((w) => w.mid));
    learned.forEach((r) => r.el.classList.toggle('dim', st.typed.length > 0 && !c.has(r.mid)));
  }
  function clearGlow() { el.querySelectorAll('.stile.glow').forEach((x) => x.classList.remove('glow')); }
  // 두 번 틀리면 다음 글자를 반짝 (끝까지 맞게 쓰고 끝나게)
  function glowNext() {
    const w = Sp.cands(st)[0] || learned[0];
    const s = w.word[st.typed.length];
    const row = learned.find((r) => r.mid === w.mid);
    const t = row.tiles.find((x) => x.real && !x.used && x.s === s) || learned.flatMap((r) => r.tiles).find((x) => !x.used && x.s === s);
    if (t) { if (t.rock) { t.rock = false; t.el.classList.remove('rock'); t.el.firstChild.textContent = t.s; } t.el.classList.add('glow'); }
  }
  function startBar() {
    const i = bar.firstChild;
    const sec = o.base(Math.max(...learned.map((r) => r.word.length)));
    i.style.transition = 'none'; i.style.width = '100%'; void i.offsetWidth;
    i.style.transition = `width ${sec}s linear`; i.style.width = '0%';
  }
  function finish(mid) {
    done = true;
    el.classList.remove('on');
    clearTimeout(hintTimer);
    const row = learned.find((r) => r.mid === mid);
    row.el.classList.add('done');
    row.nameEl.classList.add('show');
    const sec = (performance.now() - t0) / 1000;
    const sc = Sp.judge({ sec, base: o.base(row.word.length), mistakes: st.mistakes, hint, top: rule.top, free: rule.free });
    o.play([moveSrc(mid)]);
    o.onDone(mid, sc, { mistakes: st.mistakes, hint, sec });
  }

  // 💡 1번 = 첫 글자 반짝(최대 1.2배), 2번 = 이름 보기(최대 1배)
  function showHint() {
    rows.forEach((r) => {
      if (r.locked) return;
      r.tiles.forEach((t) => t.el.classList.toggle('first', hint >= 1 && t.real && t.i === 0));
      r.nameEl.classList.toggle('show', hint >= 2);
    });
    clearTimeout(hintTimer);
    if (rule.hintSec && hint) hintTimer = setTimeout(() => { // 🌙 두송: 힌트가 잠깐만
      rows.forEach((r) => { r.tiles.forEach((t) => t.el.classList.remove('first')); if (!r.el.classList.contains('done')) r.nameEl.classList.remove('show'); });
    }, rule.hintSec * 1000 * speed());
  }
  if (hint) showHint();

  const api = {
    el, rows, learned, st,
    get hint() { return hint; },
    moreHint() { if (done || hint >= 2) return hint; hint++; o.sfx('tap'); showHint(); return hint; },
    reset() { if (done) return; Sp.reset(st); learned.forEach((r) => r.tiles.forEach((t) => { t.used = false; t.el.classList.remove('used'); const n = t.el.querySelector('.sno'); if (n) n.remove(); })); clearGlow(); markRows(); },
    // 시험용: 글자로 누르기 (같은 글자 칸 중 아직 안 쓴 것, 바위면 깨고)
    press(s) {
      const t = learned.flatMap((r) => r.tiles).find((x) => !x.used && x.s === s && (Sp.nextOf(st).includes(s) ? Sp.cands(st).some((w) => w.mid === x.row.mid) : true))
        || learned.flatMap((r) => r.tiles).find((x) => !x.used && x.s === s);
      if (!t) { st.mistakes++; st.miss++; return; }
      if (t.rock) tap(t);
      tap(t);
    },
    get wrong() { const nx = Sp.nextOf(st); return learned.flatMap((r) => r.tiles).map((t) => t.s).find((s) => !nx.includes(s)) || '뷁'; },
    destroy() { done = true; clearTimeout(hintTimer); },
  };
  return api;
}

/**
 * 🔥 필살기 — 받아쓰기. 기술 카드(이름 없이)를 고르면 이름 소리만 듣고 글자를 눌러 쓴다.
 * o: words [mid] · badge(mid) · play · sfx · rng · onDone(mid, mistakes) · onCancel
 */
export function finisherBoard(o) {
  const Sp = MBB.Spell;
  const el = h('div', { class: 'fpad' });
  let cur = null;
  function cards() {
    el.replaceChildren(h('div', { class: 'fhead' }, '🔥 필살기! 기술을 고르면 이름을 들려줄게요. 듣고 글자를 눌러 써요!'),
      h('div', { class: 'fcards' }, o.words.map((mid) => h('button', { class: 'fcard', style: { '--mc': MBB.TYPES[MBB.MOVES[mid].t].c }, onclick: () => pick(mid) },
        o.badge(mid), h('span', { class: 'fsay' }, '🔊')))),
      h('button', { class: 'btn ghost', onclick: () => o.onCancel() }, '보통 공격으로'));
    api.stage = 'cards';
  }
  function pick(mid) {
    const w = Sp.word(mid);
    const st = Sp.newInput([{ mid, word: w }]);
    const tiles = Sp.shuffle([...w.map((s) => ({ s, real: true })), ...Sp.fakes(w, 3, o.rng).map((s) => ({ s }))], o.rng);
    const slots = w.map(() => h('i', { class: 'fslot' }, ''));
    const say = () => o.play([moveSrc(mid)]);
    let done = false;
    const tileEls = tiles.map((t) => (t.el = h('button', { class: 'stile', onpointerdown: (e) => { e.preventDefault(); tap(t); } }, h('span', { class: 'sg' }, t.s))));
    function tap(t) {
      if (done || t.used) return;
      const r = Sp.press(st, t.s);
      if (r === 'bad') {
        t.el.classList.remove('shake'); void t.el.offsetWidth; t.el.classList.add('shake');
        o.sfx('wrong');
        if (st.miss >= 2) { const g = tiles.find((x) => !x.used && x.s === w[st.typed.length]); if (g) g.el.classList.add('glow'); }
        return;
      }
      t.used = true; t.el.classList.add('used');
      tiles.forEach((x) => x.el.classList.remove('glow'));
      slots[st.typed.length - 1].textContent = t.s;
      o.play([sylSrc(t.s)]);
      if (r.done) { done = true; o.onDone(mid, st.mistakes); }
    }
    el.replaceChildren(h('div', { class: 'fhead' }, h('button', { class: 'btn small gold fagain', onclick: say }, '🔊 다시 듣기'), ' 들은 이름을 써요!'),
      h('div', { class: 'fslots', style: { '--mc': MBB.TYPES[MBB.MOVES[mid].t].c } }, slots),
      h('div', { class: 'stiles fpool' }, tileEls),
      h('button', { class: 'btn ghost small', onclick: () => cards() }, '◀ 다른 기술'));
    cur = { mid, st, press: (s) => { const t = tiles.find((x) => !x.used && x.s === s); if (t) tap(t); else { st.mistakes++; } }, seq: w };
    api.cur = cur; api.stage = 'spell';
    say();
  }
  const api = { el, stage: 'cards', cur: null, pick };
  cards();
  return api;
}
