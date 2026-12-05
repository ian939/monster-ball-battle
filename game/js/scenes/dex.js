// 도감 (plan §8)
import { h, bgStyle, sprite, stars, typeChip, modal, GRADE_COL } from '../ui.js?v=2026-12-05i';
const MBB = window.MBB;

export default function dex(root, { go, S }) {
  const ids = Object.keys(MBB.MONS).map(Number).filter((id) => !MBB.MONS[id].x);
  const seen = ids.filter((id) => S.dex[id]).length;
  let onlySeen = seen > 0;
  const grid = h('div', { class: 'dex-grid' });
  const toggle = h('button', { class: 'btn small ghost', onclick: () => { onlySeen = !onlySeen; draw(); } });

  function draw() {
    toggle.textContent = onlySeen ? '모두 보기' : '만난 것만';
    grid.replaceChildren(...ids.filter((id) => !onlySeen || S.dex[id]).map((id) => {
      const m = MBB.MONS[id];
      const d = S.dex[id];
      return h('button', { class: `dex-cell ${d ? 'seen' : ''}`, style: d ? { borderBottomColor: GRADE_COL[m.g] } : null, onclick: () => d && detail(id) },
        h('span', { class: 'dex-no' }, String(id)),
        d ? h('img', { class: 'spr', src: `assets/sprites/${id}.png`, loading: 'lazy', alt: '' }) : h('span', { class: 'q' }, '?'));
    }));
  }

  function detail(id) {
    const m = MBB.MONS[id], d = S.dex[id], own = S.mons[id];
    modal({
      cls: 'dex-modal',
      title: `No.${String(id).padStart(3, '0')} ${m.n}`,
      body: h('div', { class: 'dex-detail' }, sprite(id, 'front', 'spr big'),
        h('div', {}, h('div', { class: 'meta' }, stars(m.g), ...m.t.map(typeChip)),
          h('p', {}, `처음 만난 날 ${d.first}`), h('p', {}, `만난 횟수 ${d.n}번`),
          own ? h('p', {}, `레벨 ${own.lv}`) : null,
          h('div', { class: 'moves' }, m.mv.map(([mid, lv]) => {
            const mv = MBB.MOVES[mid];
            return h('div', { class: `mv ${mid === m.sig ? 'sig' : ''}` }, typeChip(mv.t), ` ${mv.n}`, mid === m.sig ? ' ★' : '', h('small', {}, ` Lv${lv}`));
          })))),
      buttons: [{ label: '닫기' }],
    });
  }

  root.append(h('div', { class: 'scene dex', style: bgStyle('lab', 0.72) },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go('home') }, '◀ 집'),
      h('h1', {}, '도감'), h('div', { class: 'dex-count' }, `만난 포켓몬 ${seen} / ${ids.length}`), toggle),
    grid));
  draw();
}
