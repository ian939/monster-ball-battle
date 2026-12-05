// 화살표 입력판: 보기 → 가리기 → 입력 → 결과 (plan §6.2). 배틀·기술 연습이 같이 쓴다.
import { h, wait } from './ui.js?v=2026-12-06c';
const MBB = window.MBB;
const GLYPH = { U: '▲', D: '▼', L: '◀', R: '▶' };
const KEYS = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R' };

export const speed = () => MBB.SPEED || 1; // ?fast 시험용

// host 안에 그린다. → Promise<{correct, len, perfect, mult}>
export function runArrows(host, { seq, showSec, inputSec, blind = false, sequential = false, sfx = () => {}, label = '' }) {
  return new Promise((resolve) => {
    const tiles = seq.map((d) => h('div', { class: 'tile' }, h('span', { class: 'g' }, GLYPH[d])));
    const bar = h('div', { class: 'abar' }, h('i'));
    const note = h('div', { class: 'anote' }, blind ? '🙈 안 보고 쓰기! 외운 대로 눌러요' : '잘 보고 외워요!');
    const pad = h('div', { class: 'dpad' }, ['U', 'L', 'R', 'D'].map((d) =>
      h('button', { class: `dk dk-${d}`, 'aria-label': d, onpointerdown: (e) => { e.preventDefault(); press(d); } }, GLYPH[d])));
    host.replaceChildren(h('div', { class: 'arrows' }, h('div', { class: 'aleft' }, label ? h('div', { class: 'alabel' }, label) : null,
      h('div', { class: 'tiles' }, tiles), bar, note), pad));
    const input = [];
    let phase = 'show';
    let timer = null;

    const setBar = (sec) => {
      const i = bar.firstChild;
      i.style.transition = 'none'; i.style.width = '100%'; void i.offsetWidth;
      i.style.transition = `width ${sec}s linear`; i.style.width = '0%';
    };
    const hideAll = () => tiles.forEach((t) => { t.classList.add('hidden'); t.firstChild.textContent = '?'; });

    async function show() {
      const sp = speed();
      if (blind) { hideAll(); return startInput(); }
      if (sequential) {
        hideAll();
        setBar(showSec * sp);
        const per = (showSec * sp * 1000) / seq.length;
        for (let i = 0; i < seq.length; i++) {
          tiles[i].classList.remove('hidden'); tiles[i].firstChild.textContent = GLYPH[seq[i]];
          sfx('tap');
          await wait(per * 0.75);
          tiles[i].classList.add('hidden'); tiles[i].firstChild.textContent = '?';
          await wait(per * 0.25);
        }
      } else {
        setBar(showSec * sp);
        await wait(showSec * sp * 1000);
        hideAll();
      }
      startInput();
    }
    function startInput() {
      phase = 'input';
      note.textContent = '이제 눌러요!';
      pad.classList.add('on');
      setBar(inputSec * speed());
      timer = setTimeout(finish, inputSec * speed() * 1000);
      window.__arrows = { seq, press };
    }
    function press(d) {
      if (phase !== 'input') return;
      const i = input.length;
      input.push(d);
      const good = d === seq[i];
      tiles[i].classList.remove('hidden');
      tiles[i].classList.add(good ? 'ok' : 'ng');
      tiles[i].firstChild.textContent = GLYPH[d];
      tiles[i].append(h('b', { class: 'mark' }, good ? '✓' : '✗'));
      sfx(good ? 'right' : 'wrong');
      if (input.length >= seq.length) finish();
    }
    async function finish() {
      if (phase === 'done') return;
      phase = 'done';
      clearTimeout(timer);
      window.__arrows = null;
      pad.classList.remove('on');
      // 틀린 칸엔 정답을 작게 보여 준다 (다음엔 외울 수 있게)
      seq.forEach((d, i) => {
        if (input[i] !== d) {
          tiles[i].classList.remove('hidden');
          if (input[i] === undefined) { tiles[i].classList.add('ng'); tiles[i].firstChild.textContent = '·'; }
          tiles[i].append(h('small', { class: 'ans' }, GLYPH[d]));
        }
      });
      const sc = MBB.Arrows.score(seq, input, blind);
      note.textContent = sc.perfect ? (blind ? '🙈 완벽! 위력 ×1.5!' : '✨ 완벽! 위력 ×1.2!') : `${sc.len}개 중 ${sc.correct}개! 위력 ${Math.round(sc.mult * 100)}%`;
      note.classList.add(sc.perfect ? 'perfect' : 'partial');
      if (sc.perfect) sfx('star');
      await wait(1000 * Math.max(0.4, speed()));
      resolve(sc);
    }

    const key = (e) => { const d = KEYS[e.key]; if (d) { e.preventDefault(); press(d); } };
    window.addEventListener('keydown', key);
    const done = resolve;
    resolve = (v) => { window.removeEventListener('keydown', key); done(v); };
    show();
  });
}

// 화살표 줄을 작게 보여 주기 (기술 수첩)
export function seqView(seq) {
  return h('span', { class: 'seqv' }, seq.map((d) => h('i', {}, GLYPH[d])));
}
