// 내 포켓몬: 팀 꾸리기·사탕·진화·기술 수첩 (plan §8). params.back = { name, params } 돌아갈 곳
import { h, bgStyle, spriteSrc, typeChip, stars, modal, toast, filterBar, passFilter, megaLine, megaBadge } from '../ui.js?v=2026-12-10g';
import { wordView, moveSrc } from '../spellpad.js?v=2026-12-10g';
import { evolveFlow } from './evolve.js?v=2026-12-10g';
const MBB = window.MBB;

export default function team(root, { go, S, app, params }) {
  const { Growth: Gr, Spell: Sp, Store } = MBB;
  const back = (params && params.back) || { name: 'home' };
  const teamBox = h('div', { class: 'tslots' });
  const grid = h('div', { class: 'mgrid' });
  const candyEl = h('span', { class: 'pill' });
  const countEl = h('span', { class: 'fcount' });
  const fb = filterBar('team', () => draw(), { evo: true, sorts: [['lv', '레벨순'], ['no', '번호순'], ['g', '등급순']] });

  function draw() {
    candyEl.textContent = `🍬 사탕 ${S.candy}`;
    teamBox.replaceChildren(...Array.from({ length: 6 }, (_, i) => {
      const id = S.team[i];
      const tag = i < 3 ? '체육관' : i < 4 ? '리그' : '마스터';
      return h('button', { class: `tslot ${id ? '' : 'empty'} ${i < 3 ? 't3' : i < 4 ? 't4' : 't6'}`, onclick: () => id && detail(id) },
        h('span', { class: 'tno' }, `${i + 1}`), h('span', { class: 'ttag' }, tag),
        id ? [h('img', { src: spriteSrc(id, 'front'), alt: '' }), h('div', { class: 'tn' }, `${MBB.MONS[id].n}`), h('div', { class: 'tl' }, `Lv${S.mons[id].lv}`), megaBadge(id),
          h('div', { class: `t-hp ${MBB.Center.fainted(S, id) ? 'down' : ''}` }, h('i', { style: { width: `${(MBB.Center.hp(S, id) / MBB.Center.maxHp(S, id)) * 100}%` } }))] : h('div', { class: 'tn muted' }, '비어 있어요'));
    }));
    const st = fb.st;
    const sorter = { lv: (a, b) => S.mons[b].lv - S.mons[a].lv || a - b, no: (a, b) => a - b, g: (a, b) => MBB.MONS[b].g - MBB.MONS[a].g || S.mons[b].lv - S.mons[a].lv };
    const ids = Object.keys(S.mons).map(Number).filter((id) => passFilter(st, id) && (!st.evo || Gr.evoOptions(id, S.mons[id]).length)).sort(sorter[st.sort]);
    countEl.textContent = `${ids.length}마리`;
    grid.replaceChildren(...ids.map((id) => h('button', { class: `mcell ${S.team.includes(id) ? 'in' : ''}`, onclick: () => detail(id) },
      h('img', { src: spriteSrc(id, 'still'), alt: '', loading: 'lazy' }), h('span', { class: 'ml' }, `Lv${S.mons[id].lv}`),
      Gr.evoOptions(id, S.mons[id]).length ? h('span', { class: 'evob' }, '✨') : null, megaBadge(id))));
  }

  function detail(id) {
    const m = MBB.MONS[id], me = S.mons[id];
    const inTeam = S.team.includes(id);
    const need = Gr.need(me.lv);
    let close;
    const act = (fn) => () => { fn(); Store.save(); close(); draw(); detail(S.mons[id] ? id : S.team.find((x) => !S.mons[x]) || id); };
    const feed = (n) => () => {
      if (!S.candy) { toast('사탕이 없어요. 뽑기에서 같은 포켓몬을 또 만나면 사탕을 받아요!'); return; }
      const r = Gr.feedCandy(S, id, n);
      app.sfx('coin');
      if (r && r.up) toast(`Lv${r.fromLv} → Lv${r.toLv}!${r.newMoves.length ? ' 새 기술: ' + r.newMoves.map((x) => MBB.MOVES[x].n).join(', ') : ''}`);
      Store.save(); close(); draw(); detail(id);
    };
    const evo = Gr.evoOptions(id, me);
    const hasEv = (m.ev || []).length;
    const moves = m.mv.map(([mid, at]) => {
      const mv = MBB.MOVES[mid];
      const ok = me.lv >= at;
      const st = Sp.stars(S.mastery[mid] || 0);
      return h('button', { class: `mrow ${ok ? '' : 'locked'}`, onclick: () => moveInfo(id, mid, at) }, typeChip(mv.t),
        h('b', {}, ` ${mv.n}`), mid === m.sig ? h('span', { class: 'sigst' }, ' ★') : null,
        ok ? wordView(mid) : h('span', { class: 'muted' }, ` Lv${at}에 배워요`),
        ok ? h('span', { class: 'mst' }, st ? '✦'.repeat(st) : '') : null,
        h('span', { class: 'mi-go' }, '📖'));
    });
    close = modal({
      cls: 'mon-modal',
      title: `${m.n}  Lv${me.lv}`,
      body: h('div', { class: 'mon-detail' },
        h('div', { class: 'md-l' }, h('img', { class: 'spr big', src: spriteSrc(id, 'front'), alt: '' }),
          h('div', { class: 'meta' }, stars(m.g), ...m.t.map(typeChip)), megaLine(id),
          h('div', { class: 'expbar' }, h('i', { style: { width: `${(me.exp / need) * 100}%` } })), h('small', {}, `다음 레벨까지 ${need - me.exp}`),
          hasEv ? h('small', { class: 'muted' }, `진화: ${(m.ev || []).map((e) => `${MBB.MONS[e.to].n} Lv${e.lv}`).join(' / ')}`) : null),
        h('div', { class: 'md-r' }, h('div', { class: 'label' }, '기술 수첩 — 기술을 누르면 설명이 나와요'), moves)),
      buttons: [
        inTeam ? { label: '팀에서 빼기', cls: 'ghost', onClick: act(() => { if (S.team.length > 1) S.team = S.team.filter((x) => x !== id); else toast('팀엔 한 마리는 있어야 해요'); }) }
          : { label: S.team.length < 6 ? '팀에 넣기' : '팀이 꽉 찼어요', cls: S.team.length < 6 ? 'blue' : 'off', onClick: act(() => { if (S.team.length < 6) S.team.push(id); }) },
        inTeam && S.team.indexOf(id) > 0 ? { label: '▲ 앞으로', cls: 'ghost', onClick: act(() => { const i = S.team.indexOf(id); [S.team[i - 1], S.team[i]] = [S.team[i], S.team[i - 1]]; }) } : null,
        { label: '🍬 1개', cls: 'gold', onClick: feed(1) },
        { label: '🍬 5개', cls: 'gold', onClick: feed(5) },
        evo.length || (me.noEvo === me.lv && hasEv) ? { label: '✨ 진화하기', cls: 'red', onClick: async (c) => { c(); delete me.noEvo; await evolveFlow(S, id, app); Store.save(); draw(); } } : null,
        { label: '닫기', cls: 'ghost' },
      ].filter(Boolean),
    });
  }

  // 📖 기술 설명 (2026-12-08 사용자 요청 — 예전 "연습" 버튼 대신). 기술 데이터엔 글 설명이 없어서 게임 규칙으로 만든다
  function moveInfo(id, mid, at) {
    const m = MBB.MONS[id], mv = MBB.MOVES[mid], Bt = MBB.Battle, lv = S.mons[id].lv;
    const T = MBB.TYPES, all = Object.keys(T);
    const vs = (pick) => all.filter((d) => pick(MBB.typeMult(mv.t, [d])));
    const good = vs((e) => e > 1), bad = vs((e) => e > 0 && e < 1), none = vs((e) => e === 0);
    const chips = (list) => (list.length ? list.map(typeChip) : [h('span', { class: 'muted' }, '없어요')]);
    const row = (label, list, cls) => h('div', { class: `fi-row ${cls}` }, h('b', {}, label), h('div', { class: 'fi-chips' }, chips(list)));
    const phys = mv.c === 'p', pr = mv.pr || 0;
    const pts = [
      phys ? '💥 몸으로 부딪치는 기술이에요. 내 ⚔️공격이 셀수록, 상대 🛡️방어가 약할수록 세요.'
        : '✨ 힘을 쏘는 특수 기술이에요. 내 ✨특수공격이 셀수록, 상대 🔰특수방어가 약할수록 세요.',
      m.t.includes(mv.t) ? `🔥 ${m.n}와(과) 같은 ${T[mv.t].n} 타입이라 1.5배 더 세요!` : null,
      Bt.light(mid) ? '🪶 가벼운 기술: 상대보다 먼저 치고, 💫 기를 모아 다음 센 기술이 1.5배!' : null,
      pr > 0 && !Bt.light(mid) ? '⏩ 빠른 기술이라 상대보다 먼저 나가요.' : null,
      pr < 0 ? '⏪ 느린 기술이라 상대 다음에 나가요.' : null,
      mid === m.sig ? `★ ${m.n}의 대표 기술이에요.` : null,
      lv < at ? `🔒 Lv${at}이 되면 배워요. (지금 Lv${lv})` : null,
    ].filter(Boolean);
    app.sfx('tap');
    modal({
      cls: 'move-info',
      title: `📖 ${mv.n}`,
      body: h('div', { class: 'fi' },
        h('div', { class: 'mi-top' }, typeChip(mv.t), h('b', { class: 'mi-pow' }, `위력 ${mv.p}`),
          h('div', { class: 'mi-bar' }, h('i', { style: { width: `${Math.min(100, (mv.p / 150) * 100)}%` } })),
          h('button', { class: 'btn small gold', onclick: () => app.play([moveSrc(mid)]) }, '🔊 듣기')),
        h('ul', { class: 'mi-pts' }, pts.map((t) => h('li', {}, t))),
        row('👍 잘 들어요 (2.5배)', good, 'x2'),
        row('👎 잘 안 들어요', bad, 'half'),
        none.length ? row('✖ 안 들어요', none, 'zero') : null),
      buttons: [{ label: '알겠어요!', cls: 'red' }],
    });
  }

  root.append(h('div', { class: 'scene team', style: bgStyle('lab', 0.72) },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go(back.name, back.params) }, back.name === 'battle' ? '◀ 배틀로' : '◀ 집'),
      h('h1', {}, '내 포켓몬'), h('div', { class: 'muted grow' }, '앞의 3마리는 체육관, 4마리는 리그, 6마리는 마스터즈에 나가요'), candyEl),
    h('div', { class: 'team-body' }, teamBox, h('div', { class: 'tright' }, h('div', { class: 'frow' }, fb.el, countEl), grid))));
  draw();
  window.__team = { detail };
}
