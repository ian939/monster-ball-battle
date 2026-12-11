// 도감 (plan §8)
import { h, bgStyle, sprite, stars, typeChip, modal, toast, GRADE_COL, GRADE_NAME, filterBar, passFilter, megaLine, megaBadge } from '../ui.js?v=2026-12-11a';
import { evolveFlow } from './evolve.js?v=2026-12-11a';
const MBB = window.MBB;

export default function dex(root, { go, S, app }) {
  const ids = Object.keys(MBB.MONS).map(Number).filter((id) => !MBB.MONS[id].x);
  const seen = ids.filter((id) => S.dex[id]).length;
  const grid = h('div', { class: 'dex-grid' });
  const countEl = h('span', { class: 'fcount' });
  const fb = filterBar('dex', () => draw(), { seen: true });
  if (!seen) fb.st.seen = false;

  function draw() {
    const st = fb.st;
    const list = ids.filter((id) => (!st.seen || S.dex[id]) && passFilter(st, id));
    const got = list.filter((id) => S.dex[id]).length;
    countEl.textContent = st.seen ? `${list.length}마리` : `${got} / ${list.length}`;
    grid.replaceChildren(...(list.length ? list : []).map((id) => {
      const m = MBB.MONS[id];
      const d = S.dex[id];
      return h('button', { class: `dex-cell ${d ? 'seen' : ''}`, style: d ? { borderBottomColor: GRADE_COL[m.g] } : null, onclick: () => d && detail(id) },
        h('span', { class: 'dex-no' }, String(id)),
        d ? h('img', { class: 'spr', src: `assets/sprites/${id}.png`, loading: 'lazy', alt: '' }) : h('span', { class: 'q' }, '?'),
        d ? megaBadge(id) : null);
    }));
  }

  // 📊 능력치 (2026-12-08 사용자 요청): 타고난 힘(기본 능력치) 6가지 막대 + 합계를 같은 등급 평균과 비교
  const STAT = [['❤️', '체력'], ['⚔️', '공격'], ['🛡️', '방어'], ['✨', '특수공격'], ['🔰', '특수방어'], ['💨', '스피드']];
  const STAT_MAX = 150; // 막대가 꽉 차는 값 (넘으면 꽉 참)
  const sum = (m) => m.s.reduce((a, b) => a + b, 0);
  const gradeAvg = {};
  for (const id of ids) { const m = MBB.MONS[id], g = (gradeAvg[m.g] = gradeAvg[m.g] || { t: 0, n: 0 }); g.t += sum(m); g.n++; }
  function statBox(m) {
    const t = sum(m), avg = Math.round(gradeAvg[m.g].t / gradeAvg[m.g].n);
    const cmp = t > avg + 10 ? '보다 세요 💪' : t < avg - 10 ? '보다 약해요' : '쯤이에요';
    return h('div', { class: 'dex-stats' },
      STAT.map(([ic, nm], i) => h('div', { class: 'dst' }, h('span', { class: 'dst-n' }, `${ic} ${nm}`),
        h('div', { class: 'dst-bar' }, h('i', { style: { width: `${Math.min(100, (m.s[i] / STAT_MAX) * 100)}%`, background: m.s[i] >= 100 ? '#3ec46d' : m.s[i] >= 70 ? '#ffc233' : '#ff7a5c' } })),
        h('b', { class: 'dst-v' }, String(m.s[i])))),
      h('div', { class: 'dst-sum' }, h('b', {}, `합계 ${t}`), h('small', {}, `${GRADE_NAME[m.g]} 평균 ${avg}${cmp}`)));
  }

  function detail(id) {
    const m = MBB.MONS[id], d = S.dex[id], own = S.mons[id];
    const Gr = MBB.Growth;
    // 🍬 도감에서도 사탕 주기 (2026-12-08 사용자 요청) — 가진 포켓몬만
    const feed = (n) => (c) => {
      if (!S.candy) { toast('사탕이 없어요. 퀴즈와 뽑기에서 받아요!'); return; }
      const r = Gr.feedCandy(S, id, n);
      if (!r) return;
      app.sfx('coin');
      toast(r.up ? `Lv${r.fromLv} → Lv${r.toLv}!${r.newMoves.length ? ' 새 기술: ' + r.newMoves.map((x) => MBB.MOVES[x].n).join(', ') : ''}` : `🍬 냠냠! 경험치 +${n * Gr.CANDY_EXP}`);
      MBB.Store.save(); c(); draw(); detail(id);
    };
    const need = own ? Gr.need(own.lv) : 0;
    const canEvo = own && Gr.evoOptions(id, own).length;
    modal({
      cls: 'dex-modal',
      title: `No.${String(id).padStart(3, '0')} ${m.n}`,
      body: h('div', { class: 'dex-detail' }, h('div', { class: 'dex-left' }, sprite(id, 'front', 'spr big'), statBox(m)),
        h('div', {}, h('div', { class: 'meta' }, stars(m.g), ...m.t.map(typeChip)), megaLine(id),
          h('p', {}, `처음 만난 날 ${d.first}`), h('p', {}, `만난 횟수 ${d.n}번`),
          own ? h('div', { class: 'dex-own' }, h('b', {}, `레벨 ${own.lv}`), h('div', { class: 'expbar' }, h('i', { style: { width: `${(own.exp / need) * 100}%` } })),
            h('small', {}, `다음 레벨까지 ${need - own.exp} · 🍬 사탕 ${S.candy}개`)) : h('p', { class: 'muted' }, '아직 가지고 있지 않아요'),
          h('div', { class: 'moves' }, m.mv.map(([mid, lv]) => {
            const mv = MBB.MOVES[mid];
            return h('div', { class: `mv ${mid === m.sig ? 'sig' : ''}` }, typeChip(mv.t), ` ${mv.n}`, mid === m.sig ? ' ★' : '', h('small', {}, ` Lv${lv}`));
          })))),
      buttons: [
        own ? { label: '🍬 1개', cls: S.candy ? 'gold' : 'off', onClick: feed(1) } : null,
        own ? { label: '🍬 5개', cls: S.candy ? 'gold' : 'off', onClick: feed(5) } : null,
        canEvo ? { label: '✨ 진화하기', cls: 'red', onClick: async (c) => { c(); await evolveFlow(S, id, app); MBB.Store.save(); draw(); } } : null,
        { label: '닫기', cls: 'ghost' }].filter(Boolean),
    });
  }

  root.append(h('div', { class: 'scene dex', style: bgStyle('lab', 0.72) },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go('home') }, '◀ 집'),
      h('h1', {}, '도감'), h('div', { class: 'dex-count' }, `만난 포켓몬 ${seen} / ${ids.length}`)),
    h('div', { class: 'frow' }, fb.el, countEl),
    grid));
  draw();
}
