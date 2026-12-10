// 포켓몬 센터. 규칙은 js/center.js
// 2026-12-06 두 번째 결정: 다친 포켓몬(HP 남음)은 공짜로 모두 치료, 쓰러진 포켓몬(HP 0)은 한 마리에 코인 1개. 다음 날 자동 회복
// params: { back: { name, params } } — 치료한 뒤 돌아갈 곳 (배틀이면 "다시 도전!")
import { h, bgStyle, spriteSrc, resources, wait } from '../ui.js?v=2026-12-10g';
const MBB = window.MBB;

export default function center(root, { go, S, app, params }) {
  const C = MBB.Center, Store = MBB.Store;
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
    const down = hp <= 0, can = S.coins >= C.PRICE;
    return h('div', { class: `pc-mon ${down ? 'down' : ''}`, 'data-id': id },
      h('img', { src: spriteSrc(id, 'still'), alt: '' }),
      h('div', { class: 'pc-mi' }, h('b', {}, MBB.MONS[id].n), h('span', {}, ` Lv${S.mons[id].lv}`),
        h('div', { class: 'hpt' }, h('i', { style: { width: `${pct}%` }, class: pct > 50 ? 'g' : pct > 20 ? 'y' : 'r' })),
        h('small', {}, down ? '😵 쓰러졌어요' : `HP ${hp} / ${max}`)),
      down ? h('button', { class: `btn small ${can ? 'gold' : 'off'} pc-rev`, disabled: !can, onclick: () => revive(id) }, h('i', { class: 'ic-coin' }), ` ${C.PRICE} 살리기`) : null);
  };

  function menu(msg) {
    resBox.replaceChildren(resources(S));
    const sore = C.sore(S).length, down = C.down(S).length;
    const opt = (cls, ic, title, sub, on, fn) => h('button', { class: `pc-opt ${cls} ${on ? '' : 'off'}`, disabled: !on, onclick: fn },
      h('span', { class: 'pc-ic' }, ic), h('span', {}, h('b', {}, title), h('small', {}, sub)));
    const nurse = msg || (sore || down ? (down ? '쓰러진 포켓몬은 코인 1개로 살릴 수 있어요.' : '다친 포켓몬이 있네요. 치료해 줄까요?') : '모두 건강해요! 💚');
    body.replaceChildren(h('div', { class: 'pc-wrap' },
      h('div', { class: 'pc-left' }, h('div', { class: 'pc-nurse' }, nurse), h('div', { class: 'pc-mons' }, list().map(hpRow))),
      h('div', { class: 'pc-right' },
        sore ? opt('free', '💚', `다친 포켓몬 ${sore}마리 치료`, '공짜예요!', true, healSore) : null,
        down ? opt('coin', '🪙', `쓰러진 포켓몬 ${down}마리 살리기`, `한 마리에 코인 ${C.PRICE}개 · 지금 코인 ${S.coins}개`, S.coins >= C.PRICE * down, reviveAll) : null,
        down && S.coins < C.PRICE * down ? h('div', { class: 'pc-note' }, S.coins ? `코인이 ${S.coins}개라 ${S.coins}마리만 살릴 수 있어요. 왼쪽에서 골라요!` : '✏️ 퀴즈를 풀면 코인을 받아요!') : null,
        h('div', { class: 'pc-note' }, '🌙 내일이 되면 모두 저절로 나아요.'),
        h('div', { class: 'pc-note' }, '🏋️ 연습 배틀은 다치지 않아요.'),
        down && !S.coins ? h('button', { class: 'btn ghost', onclick: () => go('quiz') }, '✏️ 퀴즈 하러 가기') : null,
        h('button', { class: `btn big ${sore || down ? 'ghost' : 'red'} pc-back`, onclick: () => go(back.name, back.params) }, backLabel))));
  }

  async function done(text) {
    Store.save();
    app.sfx('fanfare');
    body.querySelectorAll('.pc-opt, .pc-rev').forEach((b) => (b.disabled = true));
    body.querySelector('.pc-mons').classList.add('healing');
    await wait(900);
    menu(text);
  }
  function healSore() { const n = C.healSore(S); if (n) done(`🎶 ${n}마리 다 나았어요! (공짜)`); }
  function revive(id) { if (C.revive(S, id)) { app.sfx('coin'); done(`✨ ${MBB.MONS[id].n}이(가) 다시 일어났어요!`); } }
  function reviveAll() {
    let n = 0;
    for (const id of C.down(S)) if (C.revive(S, id)) n++;
    if (n) { app.sfx('coin'); done(`✨ ${n}마리가 다시 일어났어요!`); }
  }

  window.__center = { healSore, revive, reviveAll, menu };
  menu();
  return () => { window.__center = null; };
}
