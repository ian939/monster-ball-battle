// 문장 판 (2026-12-07 사용자 결정 — 배틀 방식 "📝 문장 맞추기"). 규칙은 js/sentence.js
// 왼쪽 = 기술 카드(누르면 그 기술로), 오른쪽 = 상대 포켓몬의 도감 문장 칩 (2026-12-07: 내 포켓몬 문장은 외워져서 상대로). 서술어는 끝 칸에 미리 놓여 있다.
// 칩을 차례로 누르면 빈칸에 들어가고, 다 맞히면 문장을 읽어 주고 onDone(mid, 판정, 문장)
import { h } from './ui.js?v=2026-12-11a';
const MBB = window.MBB;
const speed = () => MBB.SPEED || 1;

/**
 * o: moves [[mid, 배우는 레벨]] · lv · monId(문장을 가져올 포켓몬 = 상대) · info(mid, locked) · base(n) 기본 시간 · rng · play · sfx
 *    onDone(mid, sc, sent) · avoid(이번 배틀에 쓴 문장들) · rule { free, top, reshuffle, hintSec, longer(어절 +1), fakes(가짜 칩 수) }
 *    finisher: true 면 가장 긴 문장 + 고르자마자 소리 (안 틀리면 2배)
 */
export function sentenceBoard(o) {
  const Se = MBB.Sent, Sp = MBB.Spell;
  const rule = o.rule || {};
  const cards = o.moves.map(([mid, at]) => ({ mid, at, locked: o.lv < at }));
  const learned = cards.filter((c) => !c.locked);
  let cur = null, hint = 0, hintOn = true, t0 = 0, done = false, hintTimer = null, pending = 0;

  const bar = h('div', { class: 'sbar' }, h('i'));
  const right = h('div', { class: 'sent-area' });
  const cardEls = cards.map((c) => {
    c.el = h('button', { class: `scard pick ${c.locked ? 'locked' : ''}`, disabled: c.locked, style: { '--mc': MBB.TYPES[MBB.MOVES[c.mid].t].c }, onclick: () => select(c) },
      h('div', { class: 'sc-top' }, h('span', { class: 'sc-name' }, MBB.MOVES[c.mid].n), c.locked ? h('span', { class: 'slv' }, `🔒 Lv${c.at}`) : null),
      o.info(c.mid, c.locked));
    return c.el;
  });
  const el = h('div', { class: 'spad sentpad on' }, h('div', { class: 'scards' }, cardEls), h('div', { class: 'spool-wrap' }, right, bar));
  right.replaceChildren(h('div', { class: 'sent-prompt' }, o.finisher ? `${o.title || '🌀 거다이맥스'}! 기술을 고르면 문장을 들려줘요. 듣고 순서대로 놓아요!` : '👈 기술 카드를 눌러요! 상대 포켓몬의 도감 문장이 나와요. 위력이 셀수록 길어요.'));

  function select(c) {
    if (done || c.locked) return;
    learned.forEach((k) => k.el.classList.toggle('sel', k === c));
    const n = o.finisher ? 6 : Math.min(6, Se.lenFor(MBB.MOVES[c.mid].p) + (rule.longer || 0));
    const sent = Se.pick(o.monId, n, o.rng, o.avoid || []);
    const st = Se.newInput(sent.P);
    st.mistakes += pending; // 카드를 고르기 전에 틀린 것 (시험용)
    const words = sent.P.words.slice(0, sent.P.pred);
    const chips = words.map((w) => ({ w }));
    for (let k = 0; k < (rule.fakes || 0); k++) { const f = Se.fake(sent.P, o.rng); if (f && !chips.some((x) => x.w === f)) chips.push({ w: f, fake: true }); }
    Sp.shuffle(chips, o.rng);
    // 원래 순서 그대로 나오지 않게 한 번 더
    if (chips.map((x) => x.w).join(' ') === words.join(' ') && chips.length > 1) chips.push(chips.shift());
    const slots = words.map(() => h('i', { class: 'sslot' }));
    const grid = h('div', { class: 'schips' }, chips.map((x) => (x.el = h('button', { class: 'schip', onpointerdown: (e) => { e.preventDefault(); tap(x); } }, x.w))));
    right.replaceChildren(
      h('div', { class: 'sslots' }, slots, h('i', { class: 'sslot pred' }, sent.P.words[sent.P.pred])),
      grid);
    cur = { c, sent, st, chips, slots, grid };
    api.cur = cur;
    if (o.finisher) o.play([sent.audio].filter(Boolean));
    showHint();
  }

  function tap(x) {
    if (done || !cur || x.used) return;
    const { st, slots } = cur;
    if (!t0) { t0 = performance.now(); startBar(); }
    const r = Se.press(st, x.w);
    if (r === 'bad') {
      x.el.classList.remove('shake'); void x.el.offsetWidth; x.el.classList.add('shake');
      o.sfx('wrong');
      if (st.miss >= 2) glowNext();
      return;
    }
    x.used = true;
    x.el.classList.add('used');
    slots[st.placed.length - 1].textContent = x.w;
    slots[st.placed.length - 1].classList.add('on');
    o.sfx('tap');
    cur.grid.querySelectorAll('.glow').forEach((e) => e.classList.remove('glow'));
    if (r === 'done') return finish();
    if (rule.reshuffle) Sp.shuffle(cur.chips.filter((k) => !k.used), o.rng).forEach((k) => cur.grid.append(k.el));
    showHint();
  }
  const nextChips = () => { const nx = Se.nextOf(cur.st); return cur.chips.filter((k) => !k.used && nx.includes(k.w)); };
  function glowNext() { const t = nextChips()[0]; if (t) t.el.classList.add('glow'); }
  // 💡 1번(이상): 지금 놓을 수 있는 칩을 반짝
  function showHint() {
    if (!cur) return;
    cur.chips.forEach((k) => k.el.classList.remove('first'));
    if (!hint || !hintOn || done) return;
    nextChips().forEach((k) => k.el.classList.add('first'));
  }
  function startBar() {
    const i = bar.firstChild, sec = o.base(cur.sent.P.words.length);
    i.style.transition = 'none'; i.style.width = '100%'; void i.offsetWidth;
    i.style.transition = `width ${sec}s linear`; i.style.width = '0%';
  }
  function finish() {
    done = true;
    el.classList.remove('on');
    clearTimeout(hintTimer);
    cur.c.el.classList.add('done');
    right.classList.add('solved');
    const sec = (performance.now() - t0) / 1000;
    const sc = o.finisher ? { mult: Sp.finisher(cur.st.mistakes), perfect: !cur.st.mistakes, hint: 0, gauge: 0, fin: true }
      : Sp.judge({ sec, base: o.base(cur.sent.P.words.length), mistakes: cur.st.mistakes, hint, top: rule.top, free: rule.free });
    if (cur.sent.audio) o.play([cur.sent.audio]);
    o.onDone(cur.c.mid, sc, cur.sent);
  }

  const api = {
    el, cards, learned, cur: null,
    get hint() { return hint; },
    // 💡 1번 = 놓을 칩 반짝 (1.2배까지) · 2번 = 🔊 문장 듣기 (1배까지)
    moreHint() {
      if (done || !cur || hint >= 2) return hint;
      hint++; o.sfx('tap'); hintOn = true;
      if (hint === 2 && cur.sent.audio) o.play([cur.sent.audio]);
      showHint();
      clearTimeout(hintTimer);
      if (rule.hintSec) hintTimer = setTimeout(() => { hintOn = false; showHint(); }, rule.hintSec * 1000 * speed()); // 🌙 두송
      return hint;
    },
    reset() { if (done || !cur) return; Se.reset(cur.st); cur.chips.forEach((k) => { k.used = false; k.el.classList.remove('used', 'glow'); }); cur.slots.forEach((s) => { s.textContent = ''; s.classList.remove('on'); }); showHint(); },
    select: (i) => select(learned[i]),
    // 시험용
    press(w) { if (!cur) { pending++; return; } const x = cur.chips.find((k) => !k.used && k.w === w); if (x) tap(x); else { cur.st.mistakes++; cur.st.miss++; } },
    get wrong() { if (!cur) return '__x'; const nx = Se.nextOf(cur.st); const k = cur.chips.find((c) => !c.used && !nx.includes(c.w)); return k ? k.w : '__x'; },
    solve(i) { select(learned[i]); const o2 = Se.orders(cur.sent.P)[0]; o2.forEach((w) => api.press(w)); },
    destroy() { done = true; clearTimeout(hintTimer); },
  };
  return api;
}
