// 내 포켓몬: 팀 꾸리기·사탕·진화·기술 수첩 (plan §8). params.back = { name, params } 돌아갈 곳
import { h, bgStyle, spriteSrc, typeChip, stars, modal, toast, filterBar, passFilter } from '../ui.js?v=2026-12-08j';
import { spellBoard, finisherBoard, wordView, moveSrc } from '../spellpad.js?v=2026-12-08j';
import { evolveFlow } from './evolve.js?v=2026-12-08j';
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
        id ? [h('img', { src: spriteSrc(id, 'front'), alt: '' }), h('div', { class: 'tn' }, `${MBB.MONS[id].n}`), h('div', { class: 'tl' }, `Lv${S.mons[id].lv}`),
          h('div', { class: `t-hp ${MBB.Center.fainted(S, id) ? 'down' : ''}` }, h('i', { style: { width: `${(MBB.Center.hp(S, id) / MBB.Center.maxHp(S, id)) * 100}%` } }))] : h('div', { class: 'tn muted' }, '비어 있어요'));
    }));
    const st = fb.st;
    const sorter = { lv: (a, b) => S.mons[b].lv - S.mons[a].lv || a - b, no: (a, b) => a - b, g: (a, b) => MBB.MONS[b].g - MBB.MONS[a].g || S.mons[b].lv - S.mons[a].lv };
    const ids = Object.keys(S.mons).map(Number).filter((id) => passFilter(st, id) && (!st.evo || Gr.evoOptions(id, S.mons[id]).length)).sort(sorter[st.sort]);
    countEl.textContent = `${ids.length}마리`;
    grid.replaceChildren(...ids.map((id) => h('button', { class: `mcell ${S.team.includes(id) ? 'in' : ''}`, onclick: () => detail(id) },
      h('img', { src: spriteSrc(id, 'still'), alt: '', loading: 'lazy' }), h('span', { class: 'ml' }, `Lv${S.mons[id].lv}`),
      Gr.evoOptions(id, S.mons[id]).length ? h('span', { class: 'evob' }, '✨') : null)));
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
      return h('div', { class: `mrow ${ok ? '' : 'locked'}` }, typeChip(mv.t),
        h('b', {}, ` ${mv.n}`), mid === m.sig ? h('span', { class: 'sigst' }, ' ★') : null,
        ok ? wordView(mid) : h('span', { class: 'muted' }, ` Lv${at}에 배워요`),
        ok ? h('span', { class: 'mst' }, st ? '✦'.repeat(st) : '') : null,
        ok ? h('button', { class: 'btn small ghost', onclick: () => practice(mid) }, '연습') : null);
    });
    close = modal({
      cls: 'mon-modal',
      title: `${m.n}  Lv${me.lv}`,
      body: h('div', { class: 'mon-detail' },
        h('div', { class: 'md-l' }, h('img', { class: 'spr big', src: spriteSrc(id, 'front'), alt: '' }),
          h('div', { class: 'meta' }, stars(m.g), ...m.t.map(typeChip)),
          h('div', { class: 'expbar' }, h('i', { style: { width: `${(me.exp / need) * 100}%` } })), h('small', {}, `다음 레벨까지 ${need - me.exp}`),
          hasEv ? h('small', { class: 'muted' }, `진화: ${(m.ev || []).map((e) => `${MBB.MONS[e.to].n} Lv${e.lv}`).join(' / ')}`) : null),
        h('div', { class: 'md-r' }, h('div', { class: 'label' }, '기술 수첩 — 글자를 빨리 찾으면 배틀에서 세져요!'), moves)),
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

  // 기술 연습 (보상 없음, 숙련도에도 안 들어감)
  function practice(mid) {
    const host = h('div', { class: 'practice-host' });
    const close = modal({ cls: 'practice-modal', title: `연습: ${MBB.MOVES[mid].n}`, body: host, buttons: [{ label: '그만', cls: 'ghost' }] });
    // 🔎 찾아 쓰기(배틀과 같음) · 👂 받아쓰기(거다이맥스 연습)
    const again = () => h('div', { class: 'row' }, h('button', { class: 'btn blue', onclick: () => run('find') }, '🔎 찾아 쓰기'),
      h('button', { class: 'btn red', onclick: () => run('dict') }, '👂 받아쓰기'));
    const run = (mode) => {
      if (!host.isConnected) return;
      const note = h('div', { class: 'anote' }, mode === 'find' ? '🔎 이름을 보고 글자를 찾아 차례로 눌러요' : '👂 이름을 듣고 써요! (거다이맥스 연습)');
      let pad;
      if (mode === 'find') {
        pad = spellBoard({ moves: [[mid, 0]], lv: 1, nFake: 3, min: 6, rng: Store.rng('practice'), base: (n) => Sp.baseSec(n, 'gymA', S.settings.showMul || 1),
          info: () => h('div', { class: 'sc-info' }, h('div', { class: 'sc-l1' }, typeChip(MBB.MOVES[mid].t), h('span', { class: 'sc-pow' }, `위력 ${MBB.MOVES[mid].p}`))), play: (l) => app.play(l, 120), sfx: app.sfx,
          onDone: (_, sc) => {
            note.textContent = !sc.perfect ? '틀린 글자가 있었어요. 한 번 더 해 봐요!' : sc.fast ? '🔥 빨리 찾았어요! 배틀에서 1.5배!' : '✨ 잘 썼어요! 더 빨리 찾으면 1.5배!';
            app.sfx(sc.perfect ? 'star' : 'wrong');
            host.append(again());
          } });
      } else {
        pad = finisherBoard({ words: [mid], badge: () => typeChip(MBB.MOVES[mid].t), play: (l) => app.play(l, 120), sfx: app.sfx, rng: Store.rng('practice'),
          onDone: (_, mistakes) => { note.textContent = mistakes ? '틀린 글자가 있었어요. 다시 들어 봐요!' : '🔥 받아쓰기 성공! 거다이맥스도 문제없어요!'; app.sfx(mistakes ? 'wrong' : 'star'); host.append(again()); },
          onCancel: () => run('find') });
        pad.pick(mid);
      }
      host.replaceChildren(h('div', { class: 'prac' }, h('div', { class: 'row' }, note, h('button', { class: 'btn small gold', onclick: () => app.play([moveSrc(mid)]) }, '🔊 이름 듣기')), pad.el));
      window.__practice = pad;
    };
    run('find');
  }

  root.append(h('div', { class: 'scene team', style: bgStyle('lab', 0.72) },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go(back.name, back.params) }, back.name === 'battle' ? '◀ 배틀로' : '◀ 집'),
      h('h1', {}, '내 포켓몬'), h('div', { class: 'muted grow' }, '앞의 3마리는 체육관, 4마리는 리그, 6마리는 마스터즈에 나가요'), candyEl),
    h('div', { class: 'team-body' }, teamBox, h('div', { class: 'tright' }, h('div', { class: 'frow' }, fb.el, countEl), grid))));
  draw();
  window.__team = { detail };
}
