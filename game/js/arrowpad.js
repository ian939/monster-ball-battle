// 화살표 입력판. 배틀 = hintMode: 가려진 채 바로 입력, 💡 힌트를 보면 위력 최대 1배 (2026-12-06)
// 기술 수첩 연습 = 보기 → 가리기 → 입력.
import { h, wait } from './ui.js?v=2026-12-06p';
const MBB = window.MBB;
const GLYPH = { U: '▲', D: '▼', L: '◀', R: '▶' };
const KEYS = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R' };

export const speed = () => MBB.SPEED || 1; // ?fast 시험용

// host 안에 그린다. → Promise<{correct, len, perfect, mult}>
// 관장 특수 규칙용: mask = 힌트에서 ✨로 가릴 칸 번호, hintFree = 힌트를 봐도 위력이 안 줄어듦
export function runArrows(host, { seq, showSec, inputSec, blind = false, hintMode = false, sequential = false, mask = null, hintFree = false, sfx = () => {}, label = '' }) {
  return new Promise((resolve) => {
    const tiles = seq.map((d) => h('div', { class: 'tile' }, h('span', { class: 'g' }, GLYPH[d])));
    const bar = h('div', { class: 'abar' }, h('i'));
    const note = h('div', { class: 'anote' }, hintMode ? '외운 화살표를 바로 눌러요! 다 맞히면 1.5배!' : blind ? '🙈 안 보고 쓰기! 외운 대로 눌러요' : '잘 보고 외워요!');
    let hintUsed = false;
    const hintBtn = hintMode ? h('button', { class: 'btn small gold hintbtn', onclick: () => hint() }, hintFree ? '💡 힌트 보기 (위력 그대로!)' : '💡 힌트 보기 (위력 1배)') : null;
    const glyph = (i) => (i === mask ? '✨' : GLYPH[seq[i]]); // 요정의 장난: 이 칸은 힌트에서도 숨김
    const pad = h('div', { class: 'dpad' }, ['U', 'L', 'R', 'D'].map((d) =>
      h('button', { class: `dk dk-${d}`, 'aria-label': d, onpointerdown: (e) => { e.preventDefault(); press(d); } }, GLYPH[d])));
    host.replaceChildren(h('div', { class: 'arrows' }, h('div', { class: 'aleft' }, label ? h('div', { class: 'alabel' }, label) : null,
      h('div', { class: 'tiles' }, tiles), bar, h('div', { class: 'arow' }, note, hintBtn)), pad));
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
      if (blind || hintMode) { hideAll(); return startInput(); }
      await reveal();
      startInput();
    }
    // 화살표를 보여 줬다가 가린다
    async function reveal() {
      const sp = speed();
      if (sequential) {
        hideAll();
        setBar(showSec * sp);
        const per = (showSec * sp * 1000) / seq.length;
        for (let i = 0; i < seq.length; i++) {
          tiles[i].classList.remove('hidden'); tiles[i].firstChild.textContent = glyph(i);
          sfx('tap');
          await wait(per * 0.75);
          tiles[i].classList.add('hidden'); tiles[i].firstChild.textContent = '?';
          await wait(per * 0.25);
        }
      } else {
        tiles.forEach((t, i) => { t.classList.remove('hidden'); t.firstChild.textContent = glyph(i); });
        setBar(showSec * sp);
        await wait(showSec * sp * 1000);
        hideAll();
      }
    }
    // 💡 힌트: 첫 화살표를 누르기 전에만. 보여 준 뒤 다시 입력, 위력은 최대 1배
    async function hint() {
      if (phase !== 'input' || input.length || hintUsed) return;
      hintUsed = true;
      clearTimeout(timer);
      phase = 'show';
      pad.classList.remove('on');
      hintBtn.disabled = true; hintBtn.classList.add('off');
      note.textContent = hintFree ? '💡 잘 보고 외워요! (이 체육관은 위력 그대로)' : '💡 잘 보고 외워요! (위력 최대 1배)';
      sfx('tap');
      await reveal();
      startInput();
    }
    function startInput() {
      phase = 'input';
      note.textContent = hintMode && !hintUsed ? '외운 화살표를 바로 눌러요! 다 맞히면 1.5배!' : '이제 눌러요!';
      pad.classList.add('on');
      setBar(inputSec * speed());
      timer = setTimeout(finish, inputSec * speed() * 1000);
      window.__arrows = { seq, press, hint: hintMode && !hintUsed ? hint : null, inputSec, mask, sequential, tiles };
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
      if (hintBtn) { hintBtn.disabled = true; hintBtn.classList.add('off'); }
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
      const sc = MBB.Arrows.score(seq, input, (blind || hintMode) && (!hintUsed || hintFree), hintUsed && !hintFree);
      sc.hint = hintUsed; // 힌트를 봤는지 (느긋한 바람이어도 게이지는 힌트 기준)
      note.textContent = sc.perfect ? (hintUsed ? '✨ 완벽! (힌트를 봐서 위력 1배)' : blind || hintMode ? '🔥 안 보고 완벽! 위력 ×1.5!' : '✨ 완벽! 위력 ×1.2!') : `${sc.len}개 중 ${sc.correct}개! 위력 ${Math.round(sc.mult * 100)}%`;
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
