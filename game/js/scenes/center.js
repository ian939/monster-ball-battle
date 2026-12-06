// 포켓몬 센터 (2026-12-06 사용자 결정). 규칙은 js/center.js
// params: { back: { name, params } } — 치료한 뒤 돌아갈 곳 (배틀이면 "다시 도전!")
import { h, bgStyle, spriteSrc, resources, wait } from '../ui.js?v=2026-12-06t';
const MBB = window.MBB;

export default function center(root, { go, S, app, params }) {
  const C = MBB.Center, Qz = MBB.Quiz, Store = MBB.Store;
  const back = (params && params.back) || { name: 'adventure' };
  const backLabel = back.name === 'battle' ? '⚔️ 다시 도전!' : back.name === 'home' ? '◀ 집' : '◀ 모험 지도';
  const resBox = h('div', {});
  const body = h('main', { class: 'pc-body qz-body' });
  root.append(h('div', { class: 'scene quiz pcenter', style: bgStyle('town', 0.7) },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go(back.name, back.params) }, '◀ 돌아가기'),
      h('h1', {}, '🏥 포켓몬 센터'), h('div', { class: 'grow' }), resBox), body));

  // 보여 줄 포켓몬: 팀 + 다친 포켓몬
  const list = () => [...new Set([...S.team.filter((id) => S.mons[id]), ...C.hurt(S)])];
  const hpRow = (id) => {
    const hp = C.hp(S, id), max = C.maxHp(S, id), pct = (hp / max) * 100;
    return h('div', { class: `pc-mon ${hp <= 0 ? 'down' : ''}` },
      h('img', { src: spriteSrc(id, 'still'), alt: '' }),
      h('div', { class: 'pc-mi' }, h('b', {}, MBB.MONS[id].n), h('span', {}, ` Lv${S.mons[id].lv}`),
        h('div', { class: 'hpt' }, h('i', { style: { width: `${pct}%` }, class: pct > 50 ? 'g' : pct > 20 ? 'y' : 'r' })),
        h('small', {}, hp <= 0 ? '😵 쓰러졌어요' : `HP ${hp} / ${max}`)));
  };

  function menu(msg) {
    resBox.replaceChildren(resources(S));
    const sick = C.hurt(S).length > 0;
    const opt = (cls, ic, title, sub, on, fn) => h('button', { class: `pc-opt ${cls} ${on ? '' : 'off'}`, disabled: !on, onclick: fn },
      h('span', { class: 'pc-ic' }, ic), h('span', {}, h('b', {}, title), h('small', {}, sub)));
    body.replaceChildren(h('div', { class: 'pc-wrap' },
      h('div', { class: 'pc-left' }, h('div', { class: 'pc-nurse' }, msg || (sick ? '다친 포켓몬이 있네요. 치료해 줄까요?' : '모두 건강해요! 💚')),
        h('div', { class: 'pc-mons' }, list().map(hpRow))),
      h('div', { class: 'pc-right' },
        sick ? [
          S.freeHeal ? opt('free', '🎁', '무료 치료', '아까 졌으니까 이번엔 공짜!', true, () => heal('free')) : null,
          opt('quiz', '✏️', '퀴즈 1문제 맞히고 치료', '맞히면 공짜! 틀리면 다른 문제로 다시', true, () => ask()),
          opt('coin', '🪙', `코인 ${C.PRICE}개로 치료`, S.coins >= C.PRICE ? `지금 코인 ${S.coins}개` : '코인이 모자라요', S.coins >= C.PRICE, () => heal('coin')),
        ] : null,
        h('div', { class: 'pc-note' }, '🌙 내일이 되면 모두 저절로 나아요.'),
        h('div', { class: 'pc-note' }, '🏋️ 연습 배틀은 다치지 않아요.'),
        h('button', { class: `btn big ${sick ? 'ghost' : 'red'} pc-back`, onclick: () => go(back.name, back.params) }, backLabel))));
  }

  async function heal(how) {
    if (!C.heal(S, how)) return;
    Store.save();
    app.sfx('fanfare');
    body.querySelectorAll('.pc-opt').forEach((b) => (b.disabled = true));
    body.querySelector('.pc-mons').classList.add('healing');
    await wait(900);
    menu('🎶 다 나았어요! 포켓몬들이 힘이 넘쳐요!');
  }

  // 퀴즈 1문제 (코인·스탬프·돌아가며 하기에는 안 들어감)
  const rng = Store.rng('quiz');
  let lastId = null;
  function ask(again) {
    const Q = Qz.state(S);
    const keys = Qz.KEYS.filter((k) => Q.subj[k].base && Qz.pool(k, Qz.stageOf(Q, k, 1)).length);
    const k = (keys.length ? keys : Qz.KEYS)[Math.floor(rng() * (keys.length || Qz.KEYS.length))];
    const stage = Q.subj[k].base ? Qz.stageOf(Q, k, Q.subj[k].open) : 1;
    const q = Qz.question({ ...Q, wrong: [] }, k, stage, rng, lastId);
    lastId = q.id;
    const s = Qz.SUBJ[q.subj];
    const picEl = q.svg ? h('div', { class: 'qz-svg', html: q.svg }) : q.pic ? h('div', { class: `qz-pic ${[...q.pic].length > 6 ? 'many' : ''}` }, q.pic) : null;
    const long = q.choices.some((c) => [...c].length > 7);
    const qv = q.subj === 'english' && MBB.QVOICE ? MBB.QVOICE[q.id] : null;
    const vf = (f) => `assets/voice/quiz/${f}`;
    const opts = h('div', { class: `qz-opts ${long ? 'one' : ''} n${q.choices.length}` }, q.choices.map((c, i) =>
      h('div', { class: 'qz-ow' }, h('button', { class: `qz-opt ${q.choiceSvg ? 'pic' : ''}`, onclick: () => choose(i) }, q.choiceSvg ? h('span', { html: q.choiceSvg[i] }) : c))));
    const fb = h('div', { class: 'qz-fb' });
    body.replaceChildren(h('div', { class: 'qz-q', style: { '--sc': s.c } },
      h('div', { class: 'qz-head' }, h('span', { class: 'qz-tag' }, `🏥 치료 퀴즈 · ${s.n}${again ? ' · 다시!' : ''}`), h('div', { class: 'grow' }),
        h('button', { class: 'btn small ghost', onclick: () => menu() }, '그만')),
      h('div', { class: `qz-card qz-left ${picEl ? '' : 'nopic'}` },
        qv ? h('button', { class: 'qz-sayq', onclick: () => app.play(qv.p.map(vf), 350) }, '🔊 다시 듣기') : null,
        h('div', { class: `qz-text ${q.prompt.length > 30 ? 'long' : ''}` }, q.prompt), picEl),
      h('div', { class: 'qz-right' }, opts, fb)));
    if (qv) setTimeout(() => app.play(qv.p.map(vf), 350), 250);
    let done = false;
    function choose(i) {
      if (done) return;
      done = true;
      const ok = i === q.answer;
      const btns = [...opts.querySelectorAll('.qz-opt')];
      btns.forEach((b, j) => {
        b.disabled = true;
        if (j === q.answer) { b.classList.add('right'); b.append(h('b', { class: 'qz-mark' }, '⭕')); }
        else if (j === i) { b.classList.add('wrong'); b.append(h('b', { class: 'qz-mark' }, '❌')); }
        else b.classList.add('dim');
      });
      app.sfx(ok ? 'right' : 'wrong');
      const ans = q.choiceSvg ? '⭕ 표시한 그림' : `"${q.choices[q.answer]}"`;
      fb.replaceChildren(h('div', { class: `qz-fbbox ${ok ? 'ok' : 'no'}` },
        h('div', { class: 'qz-fbt' }, ok ? '딩동댕! 치료해 줄게요 💚' : `아깝다! 정답은 ${ans}`),
        h('div', { class: 'qz-ex' }, q.explain),
        ok ? h('button', { class: 'btn big red', onclick: () => { menu(); heal('quiz'); } }, '치료하기 ▶')
          : h('button', { class: 'btn big', onclick: () => ask(true) }, '다른 문제 ▶')));
      window.__center.q = { ok, next: () => fb.querySelector('.btn').click() };
    }
    window.__center.q = { q, choose };
  }

  window.__center = { heal, ask, menu, q: null };
  menu();
  return () => { window.__center = null; };
}
