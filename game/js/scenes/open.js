// 볼 열기 연출: 흔들흔들 ×3 → 펑 → 그림자 "누구일까?" → 짠! (plan §5.5)
import { h, sprite, stars, typeChip, ballImg, wait, GRADE_NAME } from '../ui.js?v=2026-12-09c';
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
  await lvWheel(r, app, wrap);
  btns.classList.remove('hide');
  btns.append(
    h('button', { class: 'btn red big', onclick: () => { wrap.remove(); again && again(); } }, '한 번 더!'),
    h('button', { class: 'btn ghost big', onclick: () => { wrap.remove(); dex && dex(); } }, '도감 보기'));
}

// 🎯 레벨 돌림판 (2026-12-08 사용자 결정): 가진 포켓몬 최고 레벨 −20 −15 −10 −5 −4 −3 −2 −1 (마스터볼은 +1 칸 더). 아이가 "멈춰!"를 누른다
function lvWheel(r, app, wrap) {
  const G = MBB.Gacha, Store = MBB.Store, S = Store.get();
  if (!S.mons[r.id]) return Promise.resolve(null);
  const roll = G.rollLv(S, r.id, r.kind, r.isNew, Store.rng ? Store.rng('lvwheel') : Math.random);
  const n = roll.wheel.length, seg = 360 / n;
  // 칸마다 밝기를 번갈아 (같은 색끼리 붙어도 칸이 보이게)
  const top = G.WHEEL_MAX, k = (d) => top - d; // k = 가장 좋은 칸에서 몇 칸 아래
  const col = (d) => (d > 0 ? '#c86bff' : d === top ? '#ffc233' : k(d) <= 3 ? (d % 2 ? '#3ec46d' : '#2fa45a') : k(d) <= 6 ? (d % 2 ? '#4a8cff' : '#3770d8') : (d % 2 ? '#7a7a9a' : '#5e5e7c'));
  const grad = roll.wheel.map((d, i) => `${col(d)} ${i * seg}deg ${(i + 1) * seg}deg`).join(', ');
  const disc = h('div', { class: 'lvw-disc', style: { background: `conic-gradient(${grad})` } },
    roll.wheel.map((d, i) => h('div', { class: 'lvw-lab', style: { transform: `rotate(${(i + 0.5) * seg}deg)` } },
      h('b', { class: d > 0 ? 'plus' : d === top ? 'best' : '' }, String(G.wheelLv(roll.base, d))))),
    h('div', { class: 'lvw-hub' }, 'Lv'));
  const res = h('div', { class: 'lvw-res' }, r.isNew ? '몇 레벨일까?' : `지금 Lv${roll.was}. 더 높게 나오면 올라가요!`);
  const stopBtn = h('button', { class: 'btn red big lvw-stop' }, '🎯 멈춰!');
  const box = h('div', { class: 'lvw-box' }, h('div', { class: 'lvw-title' }, `🎡 레벨 돌림판${r.kind === 'master' ? ' 🌈+1' : ''}`),
    h('div', { class: 'lvw-wheel' }, disc, h('i', { class: 'lvw-ptr' }, '▼')), res, stopBtn);
  wrap.append(box);
  wrap.classList.add('with-wheel'); // 가운데 내용을 왼쪽으로 비켜 줌
  let ang = 0, last = performance.now(), spinning = true;
  const loop = (t) => { if (!spinning) return; ang = (ang + (t - last) * 0.6) % 360; last = t; disc.style.transform = `rotate(${ang}deg)`; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return new Promise((done) => {
    const stop = async () => {
      if (!spinning) return;
      spinning = false; stopBtn.disabled = true; app.sfx('tap');
      // 바늘(위) 아래에 roll.idx 칸 가운데가 오도록: 돌린 각 ≡ −(idx+0.5)·seg
      const want = (((-(roll.idx + 0.5) * seg) % 360) + 360) % 360;
      let to = ang - (ang % 360) + want; if (to < ang + 360) to += 360;
      const ms = 2200 * (MBB.SPEED || 1);
      disc.style.transition = `transform ${ms}ms cubic-bezier(.12,.75,.2,1)`;
      disc.style.transform = `rotate(${to}deg)`;
      await wait(ms + 150);
      Store.applyLv(r.id, roll);
      const big = roll.d >= top;
      app.sfx(big ? 'rare' : 'fanfare');
      box.classList.add(roll.up ? 'won' : 'same', big ? 'big' : 'x');
      res.replaceChildren(roll.was == null
        ? `${roll.d > 0 ? '🌈 최고보다 +1! ' : roll.d === top ? '🎉 가장 좋은 칸! ' : ''}레벨이 정해졌어요: Lv${roll.lv}!`
        : roll.up ? `⬆️ 레벨이 올랐어요! Lv${roll.was} → Lv${roll.lv}` : `Lv${roll.lv} 나왔어요. 지금 레벨(Lv${roll.was})이 더 높아서 그대로예요`);
      stopBtn.remove();
      window.__wheel = { roll, done: true };
      done(roll);
    };
    stopBtn.onclick = stop;
    setTimeout(stop, 8000 * (MBB.SPEED || 1)); // 안 누르면 8초 뒤 저절로 멈춤
    window.__wheel = { roll, stop, done: false };
  });
}
