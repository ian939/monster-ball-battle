// 영어 충전 판 (2026-12-08 사용자 결정 — 배틀 방식 "🇬🇧 영어 충전"). 규칙은 js/charge.js
// 왼쪽 = 기술 카드(성장 유형·위력 그래프), 오른쪽 = 충전: 영어 단어 문제를 계속 풀며 위력을 모으고 🚀 발사.
// 틀리면 모은 위력으로 바로 발사, 8개 다 맞히면 자동 발사. 거다이맥스면 오르는 폭 2배 + 맞힐 때마다 포켓몬이 커진다
import { h } from './ui.js?v=2026-12-10b';
const MBB = window.MBB;
const speed = () => MBB.SPEED || 1;
const wait = (ms) => new Promise((r) => setTimeout(r, ms * speed()));
export const wordSrc = (w) => `assets/voice/word/${w.id}.mp3`;

/**
 * o: moves [[mid, 배우는 레벨]] · lv(내 포켓몬 레벨) · wordLv(1~3) · info(mid, locked) · rng · play(srcs) · sfx(k)
 *    recent(이번 배틀에 낸 단어 id, 고쳐 씀) · miss(틀렸던 단어 id, 고쳐 씀) · gmax · onGrow(k) · onDone(mid, sc)
 *    rule { forgive, boost, noPic, n(보기 수), qSec(문제당 초), wave(보기 섞임) }
 *    vs(mid) → 이 상대에게 곱해지는 배수 (상성 × 💫기 모으기). 1 이 아니면 위력 아래에 "상대에겐 N" (상성 퀴즈 중엔 null)
 */
export function chargeBoard(o) {
  const C = MBB.Charge;
  const rule = o.rule || {};
  const po = { gmax: !!o.gmax, boost: rule.boost };
  const cards = o.moves.map(([mid, at]) => ({ mid, at, locked: o.lv < at }));
  const learned = cards.filter((c) => !c.locked);
  let cur = null, done = false, busy = false, qTimer = null, waveTimer = null;

  const right = h('div', { class: 'chg-area' });
  const cardEls = cards.map((c) => {
    const kd = C.KIND[C.kindOf(c.mid)];
    const cv = C.curve(c.mid, po), top = Math.max(...cv);
    c.el = h('button', { class: `scard pick ${c.locked ? 'locked' : ''}`, disabled: c.locked, style: { '--mc': MBB.TYPES[MBB.MOVES[c.mid].t].c }, onclick: () => select(c) },
      h('div', { class: 'sc-top' }, h('span', { class: 'sc-name' }, MBB.MOVES[c.mid].n), c.locked ? h('span', { class: 'slv' }, `🔒 Lv${c.at}`) : null,
        h('span', { class: `chg-kind k-${C.kindOf(c.mid)}` }, `${kd.ic}${kd.n}`),
        h('span', { class: 'chg-curve' }, cv.filter((_, i) => i % 2 === 0).map((v) => h('i', { style: { height: `${Math.max(12, (v / top) * 100)}%` } })))),
      o.info(c.mid, c.locked));
    return c.el;
  });
  const el = h('div', { class: 'spad chgpad on' }, h('div', { class: 'scards' }, cardEls), h('div', { class: 'spool-wrap' }, right));
  right.replaceChildren(h('div', { class: 'sent-prompt' }, o.gmax ? `${o.title || '🌀 거다이맥스'} 충전! 기술을 고르면 영어 문제가 나와요. 맞힐 때마다 위력이 2배로 올라요!` : '👈 기술을 고르면 영어 충전 시작! 맞힐수록 위력이 세져요.'));

  const powNow = () => C.power(cur.c.mid, cur.st.k, po);
  const vsNow = () => (o.vs ? o.vs(cur.c.mid) : 1);
  const realTxt = () => `${vsNow() >= 2 ? '👍' : vsNow() < 1 ? '👎' : '💫'}상대에겐 ${Math.round(powNow() * vsNow())}`;
  const realEl = () => (vsNow() !== 1 ? h('em', { class: `chg-real ${vsNow() >= 2 ? 'good' : vsNow() < 1 ? 'bad' : 'ki'}` }, realTxt()) : null);
  function select(c) {
    if (done || c.locked) return;
    if (cur && cur.st.k > 0) return; // 충전을 시작했으면 기술을 못 바꿈
    learned.forEach((k) => k.el.classList.toggle('sel', k === c));
    cur = { c, st: C.newCharge(c.mid, { forgive: rule.forgive }), max: Math.max(...C.curve(c.mid, po)) };
    api.cur = cur;
    ask();
  }

  function head() {
    const p = powNow();
    return h('div', { class: 'chg-head' },
      h('div', { class: 'chg-pow' }, h('small', {}, '위력'), h('b', {}, String(p)), realEl()),
      h('div', { class: 'chg-bar' }, h('i', { style: { width: `${(p / cur.max) * 100}%` } })),
      h('div', { class: 'chg-dots' }, Array.from({ length: C.MAX_Q }, (_, i) => h('i', { class: i < cur.st.k ? 'on' : '' }))),
      h('button', { class: 'btn red chg-fire', onclick: () => fire('stop') }, `🚀 발사!`));
  }

  function ask() {
    clearTimeout(qTimer); clearInterval(waveTimer);
    // 마지막(8번째) 문제는 한 단계 위 레벨 도전 문제 (2026-12-08 사용자 결정)
    const last = cur.st.k === C.MAX_Q - 1, lv = last ? C.challengeLv(o.wordLv) : o.wordLv;
    const q = C.question(lv, o.rng, { recent: o.recent, miss: last ? [] : o.miss, noPic: rule.noPic, n: rule.n || 3, exact: last });
    q.challenge = last;
    o.recent.push(q.w.id); if (o.recent.length > 40) o.recent.shift();
    cur.q = q;
    const say = () => o.play([wordSrc(q.w)]);
    const prompt = q.type === 'pic' ? h('div', { class: 'chg-q' }, h('span', { class: 'chg-emo' }, q.w.emo), h('span', {}, '영어로 뭘까요?'))
      : q.type === 'listen' ? h('div', { class: 'chg-q' }, h('button', { class: 'btn gold chg-say', onclick: say }, '🔊'), h('span', {}, '잘 듣고 골라요!'))
        : h('div', { class: 'chg-q' }, h('span', { class: 'chg-word' }, q.w.en), h('button', { class: 'btn small gold', onclick: say }, '🔊'), h('span', {}, '무슨 뜻일까요?'));
    const btns = q.choices.map((w, i) => h('button', { class: 'chg-opt', onclick: () => choose(i) }, q.type === 'meaning' ? w.ko : w.en));
    const optBox = h('div', { class: `chg-opts n${btns.length}` }, btns);
    const tbar = rule.qSec ? h('div', { class: 'sbar chg-time' }, h('i')) : null;
    const chal = last ? h('div', { class: 'chg-chal' }, `⭐ 마지막 도전 문제! Lv${lv}`) : null;
    right.replaceChildren(...[head(), chal, prompt, optBox, tbar].filter(Boolean)); // null 을 넘기면 "null" 글자가 찍힘
    cur.btns = btns;
    if (q.type !== 'pic') setTimeout(say, 150);
    if (rule.qSec) {
      const i = tbar.firstChild; i.style.transition = 'none'; i.style.width = '100%'; void i.offsetWidth;
      i.style.transition = `width ${rule.qSec * speed()}s linear`; i.style.width = '0%';
      qTimer = setTimeout(() => choose(-1), rule.qSec * 1000 * speed()); // 🔥 시간이 다 되면 틀린 것
    }
    if (rule.wave) waveTimer = setInterval(() => C.shuffle([...btns], Math.random).forEach((b) => optBox.append(b)), 1600); // 🌊 보기가 자리를 바꿈
    busy = false;
  }

  async function choose(i) {
    if (busy || done || !cur) return;
    busy = true;
    clearTimeout(qTimer); clearInterval(waveTimer);
    const q = cur.q, okA = i === q.answer;
    cur.btns.forEach((b, j) => { b.disabled = true; if (j === q.answer) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
    const r = C.answer(cur.st, okA);
    o.stats(okA, q.w);
    if (okA) {
      o.sfx('right'); o.play([wordSrc(q.w)]);
      if (o.gmax && o.onGrow) o.onGrow(cur.st.k);
      const pw = right.querySelector('.chg-pow b'); if (pw) { pw.textContent = String(powNow()); pw.parentNode.classList.add('up'); }
      const rl = right.querySelector('.chg-real'); if (rl) rl.textContent = realTxt();
      await wait(650);
      if (r === 'full') { right.prepend(h('div', { class: 'chg-full' }, '✨ 만점 충전!')); await wait(700); return fire('full'); }
      return ask();
    }
    o.sfx('wrong'); o.play([wordSrc(q.w)]);
    if (r === 'forgiven') { right.append(h('div', { class: 'chg-msg' }, `🌿 괜찮아요! 정답은 ${q.w.en} (${q.w.ko}). 한 번 봐줄게요`)); await wait(1500); return ask(); }
    right.append(h('div', { class: 'chg-msg' }, `정답은 ${q.w.en} (${q.w.ko})! 모은 위력으로 발사!`));
    await wait(1500);
    fire('miss');
  }

  function fire(why) {
    if (done || !cur) return;
    done = true;
    clearTimeout(qTimer); clearInterval(waveTimer);
    el.classList.remove('on');
    const k = cur.st.k;
    const sc = { mult: C.mult(cur.c.mid, k, po), perfect: k >= C.MAX_Q, hint: 0, gauge: o.gmax ? 0 : C.gaugeGain(k), fast: false, k, power: C.power(cur.c.mid, k, po), why, fin: !!o.gmax };
    o.onDone(cur.c.mid, sc);
  }

  const api = {
    el, cards, learned, cur: null, get hint() { return 0; },
    moreHint() { if (cur && cur.q) o.play([wordSrc(cur.q.w)]); return 0; },
    reset() {},
    select: (i) => select(learned[i]),
    // 시험용
    answerRight: () => cur && cur.q && choose(cur.q.answer),
    answerWrong: () => cur && cur.q && choose((cur.q.answer + 1) % cur.q.choices.length),
    fire: () => fire('stop'),
    get busy() { return busy; },
    destroy() { done = true; clearTimeout(qTimer); clearInterval(waveTimer); },
  };
  return api;
}
