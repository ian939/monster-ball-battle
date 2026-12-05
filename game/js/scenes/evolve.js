// 진화 연출 (plan §8). 갈래가 여럿이면 고르고, "그대로 있을래" 도 된다 (지우 피카츄처럼).
import { h, spriteSrc, wait } from '../ui.js?v=2026-12-06p';
import { speed } from '../arrowpad.js?v=2026-12-06p';
const MBB = window.MBB;

export function evolveFlow(S, id, app) {
  const opts = MBB.Growth.evoOptions(id, S.mons[id]);
  if (!opts.length) return Promise.resolve(null);
  return new Promise((resolve) => {
    const nm = MBB.MONS[id].n;
    const img = h('img', { class: 'evo-spr', src: spriteSrc(id, 'front'), alt: '' });
    const text = h('div', { class: 'evo-t' }, `어? ${nm}의 모습이…!`);
    const btns = h('div', { class: 'row evo-btns' });
    const wrap = h('div', { class: 'evo-wrap' }, img, text, btns);
    document.body.append(wrap);
    app.sfx('rare');
    if (app.voice) app.voice('evolve');
    opts.forEach((o) => btns.append(h('button', { class: 'btn red evo-opt', onclick: () => go(o.to) },
      h('img', { src: spriteSrc(o.to, 'still'), alt: '' }), opts.length > 1 ? MBB.MONS[o.to].n : '진화!')));
    btns.append(h('button', { class: 'btn ghost', onclick: stay }, '그대로 있을래'));
    window.__evolve = { opts, go, stay };

    async function go(to) {
      btns.replaceChildren();
      text.textContent = `${nm}이(가) 진화하고 있어요…`;
      img.classList.add('evolving');
      for (let i = 0; i < 6; i++) { app.sfx('shake'); await wait(260 * speed()); }
      MBB.Growth.evolve(S, id, to);
      img.src = spriteSrc(to, 'front');
      img.classList.remove('evolving');
      img.classList.add('evolved');
      app.sfx('fanfare');
      text.textContent = `짜잔! ${MBB.MONS[to].n}(으)로 진화했어요!`;
      if (app.voice) app.voice('evolved', to);
      MBB.Store.save();
      btns.append(h('button', { class: 'btn red big', onclick: () => done(to) }, '와!'));
      window.__evolve = { done: () => done(to) };
    }
    function stay() {
      S.mons[id].noEvo = S.mons[id].lv;
      MBB.Store.save();
      done(null);
    }
    function done(v) { window.__evolve = null; wrap.remove(); resolve(v); }
  });
}
