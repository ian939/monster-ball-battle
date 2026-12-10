// 글자 판 (2026-12-06 — 화살표 입력판 대신). 규칙은 js/spell.js, plan §6.2·6.3
// 기술 카드(이름·특징) + 모든 기술 글자를 섞은 판. 아이는 판에서 글자를 찾아 차례로 누른다 → 다 쓰면 onDone(mid, 판정)
import { h, wait } from './ui.js?v=2026-12-10b';
const MBB = window.MBB;

export const speed = () => MBB.SPEED || 1; // ?fast 시험용
export const sylSrc = (s) => `assets/voice/syl/${s.charCodeAt(0).toString(16)}.mp3`;
export const moveSrc = (mid) => `assets/voice/move/${mid}.mp3`;

// 글자를 작게 보여 주기 (기술 수첩)
export function wordView(mid) {
  return h('span', { class: 'wordv' }, MBB.Spell.word(mid).map((s) => h('i', {}, s)));
}

/**
 * 글자 판 (2026-12-06 두 번째 결정): 왼쪽 = 기술 카드(이름·특징이 보임), 오른쪽 = 모든 기술 글자 + 가짜 글자를 섞은 판(10~20칸, 매번 새로).
 * 아이는 카드의 이름을 보고 판에서 글자를 찾아 차례로 누른다. 누른 글자는 카드 이름에 초록으로 채워진다.
 * @param {object} o
 *  moves [[mid, 배우는 레벨]] · lv · nFake · rng · base(n) 기본 시간(초) · info(mid) 카드 특징 줄
 *  play(srcs) 소리 · sfx(k) · onDone(mid, 판정, {mistakes, hint, sec}) · min/max 판 칸 수
 *  rule { free 힌트 상한 없음, top 최대 배수, reshuffle 누를 때마다 섞기, rocks 바위 칸 수, hintSec 힌트 보이는 시간 }
 */
export function spellBoard(o) {
  const Sp = MBB.Spell;
  const rule = o.rule || {};
  const cards = o.moves.map(([mid, at]) => ({ mid, at, word: Sp.word(mid), locked: o.lv < at }));
  const learned = cards.filter((c) => !c.locked);
  const st = Sp.newInput(learned.map((c) => ({ mid: c.mid, word: c.word })));
  const tiles = Sp.pool(learned.map((c) => c.word), o.nFake, o.rng, o.min == null ? 10 : o.min, o.max || 20);
  let hint = 0, hintOn = true, t0 = 0, done = false, hintTimer = null;

  // 바위 (🪨 마쿠와): 진짜 글자 몇 칸을 덮는다. 누르면 깨진다
  const real = tiles.filter((t) => t.real);
  for (let k = 0; k < (rule.rocks || 0) && real.length; k++) real.splice(Math.floor(o.rng() * real.length), 1)[0].rock = true;

  const bar = h('div', { class: 'sbar' }, h('i'));
  const cardEls = cards.map((c) => {
    c.syl = c.word.map((s) => h('i', {}, s));
    c.el = h('div', { class: `scard ${c.locked ? 'locked' : ''}`, style: { '--mc': MBB.TYPES[MBB.MOVES[c.mid].t].c } },
      h('div', { class: 'sc-top' }, h('span', { class: 'sc-name' }, c.syl), c.locked ? h('span', { class: 'slv' }, `🔒 Lv${c.at}`) : null),
      o.info(c.mid, c.locked));
    return c.el;
  });
  const tileEls = tiles.map((t) => (t.el = h('button', { class: `stile ${t.rock ? 'rock' : ''}`, onpointerdown: (e) => { e.preventDefault(); tap(t); } },
    h('span', { class: 'sg' }, t.rock ? '🪨' : t.s))));
  const grid = h('div', { class: `spool n${Math.min(24, Math.max(10, tiles.length))}` }, tileEls);
  const el = h('div', { class: 'spad on' }, h('div', { class: 'scards' }, cardEls), h('div', { class: 'spool-wrap' }, grid, bar));

  function breakRock(t) { t.rock = false; t.el.classList.remove('rock'); t.el.firstChild.textContent = t.s; }
  function tap(t) {
    if (done || t.used) return;
    if (t.rock) { breakRock(t); o.sfx('shake'); return; }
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
    el.querySelectorAll('.stile.glow').forEach((x) => x.classList.remove('glow'));
    markCards();
    if (r.done) return finish(r.done);
    if (rule.reshuffle) Sp.shuffle(tiles.filter((x) => !x.used), o.rng).forEach((x) => grid.append(x.el));
    showHint();
  }
  // 카드: 지금 쓰는 낱말이 될 수 있는 것만 밝게, 쓴 글자는 초록
  function markCards() {
    const c = new Set(Sp.cands(st).map((w) => w.mid));
    learned.forEach((k) => {
      const on = c.has(k.mid);
      k.el.classList.toggle('dim', st.typed.length > 0 && !on);
      k.syl.forEach((x, i) => x.classList.toggle('typed', on && i < st.typed.length));
    });
  }
  // 판에서 글자 s 칸 (안 쓴 것)
  const tilesOf = (s) => tiles.filter((x) => !x.used && x.s === s);
  // 두 번 틀리면 다음 글자를 반짝 (끝까지 맞게 쓰고 끝나게)
  function glowNext() {
    const w = Sp.cands(st)[0] || learned[0];
    const t = tilesOf(w.word[st.typed.length])[0];
    if (t) { if (t.rock) breakRock(t); t.el.classList.add('glow'); }
  }
  // 💡 힌트 k 단계 = 쓸 수 있는 기술들의 다음 글자 k 개를 판에서 반짝 (글자 순서 번호도)
  function showHint() {
    tiles.forEach((t) => { t.el.classList.remove('first'); const n = t.el.querySelector('.hno'); if (n) n.remove(); });
    learned.forEach((c) => c.syl.forEach((x) => x.classList.remove('hinted')));
    if (!hint || !hintOn || done) return;
    const n = st.typed.length;
    for (const w of Sp.cands(st)) {
      const card = learned.find((c) => c.mid === w.mid);
      for (let i = n; i < Math.min(w.word.length, n + hint); i++) {
        card.syl[i].classList.add('hinted');
        tilesOf(w.word[i]).forEach((t) => { if (t.rock) breakRock(t); t.el.classList.add('first'); });
      }
    }
  }
  function startBar() {
    const i = bar.firstChild;
    const sec = o.base(Math.max(...learned.map((c) => c.word.length)));
    i.style.transition = 'none'; i.style.width = '100%'; void i.offsetWidth;
    i.style.transition = `width ${sec}s linear`; i.style.width = '0%';
  }
  function finish(mid) {
    done = true;
    el.classList.remove('on');
    clearTimeout(hintTimer);
    showHint();
    learned.find((c) => c.mid === mid).el.classList.add('done');
    const sec = (performance.now() - t0) / 1000;
    const w = learned.find((c) => c.mid === mid).word;
    const sc = Sp.judge({ sec, base: o.base(w.length), mistakes: st.mistakes, hint, top: rule.top, free: rule.free });
    o.play([moveSrc(mid)]);
    o.onDone(mid, sc, { mistakes: st.mistakes, hint, sec });
  }

  const api = {
    el, cards, learned, tiles, st,
    get hint() { return hint; },
    moreHint() {
      if (done || hint >= 2) return hint;
      hint++; o.sfx('tap'); hintOn = true; showHint();
      clearTimeout(hintTimer);
      if (rule.hintSec) hintTimer = setTimeout(() => { hintOn = false; showHint(); }, rule.hintSec * 1000 * speed()); // 🌙 두송: 잠깐만
      return hint;
    },
    reset() { if (done) return; Sp.reset(st); tiles.forEach((t) => { t.used = false; t.el.classList.remove('used', 'glow'); const n = t.el.querySelector('.sno'); if (n) n.remove(); }); markCards(); showHint(); },
    // 시험용: 글자로 누르기 (바위면 깨고)
    press(s) {
      const t = tilesOf(s)[0];
      if (!t) { st.mistakes++; st.miss++; return; }
      if (t.rock) tap(t);
      tap(t);
    },
    get wrong() { const nx = Sp.nextOf(st); return (tiles.find((t) => !t.used && !nx.includes(t.s)) || { s: '뷁' }).s; },
    destroy() { done = true; clearTimeout(hintTimer); },
  };
  return api;
}

/**
 * 🌀 거다이맥스 — 받아쓰기. 기술 카드(이름 없이)를 고르면 이름 소리만 듣고 글자를 눌러 쓴다.
 * o: words [mid] · badge(mid) · play · sfx · rng · onDone(mid, mistakes) · onCancel · title
 */
export function finisherBoard(o) {
  const Sp = MBB.Spell;
  const el = h('div', { class: 'fpad' });
  let cur = null;
  function cards() {
    el.replaceChildren(h('div', { class: 'fhead' }, `${o.title || '🌀 거다이맥스'}! 기술을 고르면 이름을 들려줄게요. 듣고 글자를 눌러 써요!`),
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
