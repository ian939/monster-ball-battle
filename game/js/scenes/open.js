// 볼 열기 연출: 흔들흔들 ×3 → 펑 → 그림자 "누구일까?" → 짠! (plan §5.5)
import { h, sprite, stars, typeChip, ballImg, wait, GRADE_NAME } from '../ui.js?v=2026-12-08a';
const MBB = window.MBB;

export async function showOpen(r, app, { again, dex }) {
  const m = MBB.MONS[r.id];
  const ball = ballImg(r.kind, 'open-ball');
  const stage = h('div', { class: 'open-stage' }, ball);
  const info = h('div', { class: 'open-info' });
  const btns = h('div', { class: 'row open-btns hide' });
  const wrap = h('div', { class: `open-wrap g${r.grade}` }, h('div', { class: 'rays' }), stage, info, btns);
  document.body.append(wrap);

  let skip = false;
  wrap.addEventListener('pointerdown', () => (skip = true));
  const pause = async (ms) => { const end = Date.now() + ms; while (Date.now() < end && !skip) await wait(40); skip = false; };

  for (let i = 0; i < 3; i++) {
    ball.classList.remove('shake'); void ball.offsetWidth; ball.classList.add('shake');
    app.sfx('shake');
    await wait(560);
  }
  app.sfx('pop');
  wrap.classList.add('flash');
  const spr = sprite(r.id, 'front', 'spr open-spr shadow');
  stage.replaceChildren(spr);
  info.replaceChildren(h('div', { class: 'who' }, '누구일까?'));
  if (app.voice) app.voice('who');
  await pause(1800);

  spr.classList.remove('shadow');
  wrap.classList.add('reveal');
  app.sfx(r.grade >= 4 ? 'rare' : 'fanfare');
  if (app.voice) app.voice(r.id, r.isNew ? 'new' : 'again');
  info.replaceChildren(
    h('div', { class: 'no' }, `No.${String(r.id).padStart(3, '0')}`),
    h('div', { class: 'name' }, m.n),
    h('div', { class: 'meta' }, stars(r.grade), h('span', { class: 'gname' }, GRADE_NAME[r.grade]), ...m.t.map(typeChip)),
    h('div', { class: 'note' }, r.isNew ? `새로 만났어요! 도감에 등록했어요 📖 사탕 🍬 ${r.candy}개!` : `또 만났네요! 사탕 🍬 ${r.candy}개를 받았어요`));
  if (r.isNew) stage.append(h('span', { class: 'new-badge' }, 'NEW'));
  await wait(400);
  btns.classList.remove('hide');
  btns.append(
    h('button', { class: 'btn red big', onclick: () => { wrap.remove(); again && again(); } }, '한 번 더!'),
    h('button', { class: 'btn ghost big', onclick: () => { wrap.remove(); dex && dex(); } }, '도감 보기'));
}
