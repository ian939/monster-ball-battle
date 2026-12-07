// 인형뽑기 화면 — 3D 기계 (plan §5). 좌우·앞뒤로 옮기고 잡기
import { h, hold, resources, bgStyle, modal } from '../ui.js?v=2026-12-07e';
import { showOpen } from './open.js?v=2026-12-07e';
import { Crane3D, MOVE_TIME } from '../crane3d.js?v=2026-12-07e';
const MBB = window.MBB;
const G = MBB.Gacha;

export default function catchScene(root, { go, S, app }) {
  const Store = MBB.Store;
  const cv = h('canvas', { class: 'crane-cv' });
  // 오락실 배경 (CSS 변수 url 은 css/ 기준으로 풀려서 404 → 요소에 직접)
  const cvWrap = h('div', { class: 'crane-wrap', style: bgStyle('arcade') }, cv);
  const msg = h('div', { class: 'bubble' });
  const resBox = h('div', { class: 'res-slot' });
  const timer = h('div', { class: 'timer' }, h('i'));
  const startBox = h('div', { class: 'start-box' });
  const map = h('canvas', { class: 'minimap', width: 200, height: 120 });
  const btn = (d, t) => h('button', { class: `pad-btn pb-${d}`, 'aria-label': d }, t);
  const pads = { L: btn('L', '◀'), R: btn('R', '▶'), U: btn('U', '▲'), D: btn('D', '▼') };
  const grabBtn = h('button', { class: 'btn red grab' }, '잡기!');
  const shardBox = h('div', { class: 'shards' });
  const ctrl = h('div', { class: 'ctrl hide' },
    h('div', { class: 'cross' }, pads.U, pads.L, pads.R, pads.D), grabBtn);

  const panel = h('aside', { class: 'panel' },
    h('div', { class: 'panel-top' }, h('button', { class: 'btn small ghost back', onclick: () => go('home') }, '◀ 집'), h('button', { class: 'btn small gold', onclick: () => go('help', { tab: 'crane', back: { name: 'catch' } }) }, '❓'), resBox),
    msg, h('div', { class: 'mapbox' }, h('span', { class: 'label' }, '위에서 본 모습 · 어두운 볼은 못 들어요'), map), startBox, timer, ctrl, shardBox);
  root.append(h('div', { class: `scene catch ${S.settings.hand === 'left' ? 'lefty' : ''}` }, cvWrap, panel));

  let pay = null; // 이번 판에 낸 것 (빈 바닥이면 돌려줌)
  let crane = null;
  const say = (t) => (msg.textContent = t);
  const refresh = () => {
    resBox.replaceChildren(resources(S));
    shardBox.replaceChildren(h('span', { class: 'label' }, '별조각'),
      ...Array.from({ length: G.SHARDS_FOR_GOLD }, (_, i) => h('span', { class: `shard-dot ${i < S.shards ? 'on' : ''}` }, '★')));
    const busy = crane && crane.state !== 'idle';
    startBox.replaceChildren();
    ctrl.classList.toggle('hide', !busy || crane.state === 'fill'); // 다시 채우는 동안엔 조작 없음
    startBox.classList.toggle('hide', busy);
    if (busy) return;
    const goldNext = S.shards >= G.SHARDS_FOR_GOLD;
    if (S.tickets.gold) startBox.append(h('button', { class: 'btn gold big', onclick: () => begin('goldTicket') }, '✨ 황금집게권 쓰기'));
    if (S.tickets.free) startBox.append(h('button', { class: 'btn red big', onclick: () => begin('free') }, `🎟 무료권 쓰기${goldNext ? ' ✨' : ''}`));
    const can = S.coins >= G.PRICE;
    startBox.append(h('button', { class: `btn big ${can ? 'blue' : 'off'}`, onclick: () => (can ? begin('coin') : say('코인이 모자라요. 퀴즈를 풀면 코인을 받아요!')) },
      h('i', { class: 'ic-coin' }), ` ${G.PRICE}개 넣고 시작${goldNext ? ' ✨' : ''}`));
    // 🔄 다시 채우기 (2026-12-07): 모자란 볼이 있으면 언제든 (마스터볼을 다 뽑았어도 다시 도전)
    const ks = crane ? crane.kinds() : [];
    const lack = G.ORDER.filter((k) => ks.filter((x) => x === k).length < G.FULL[k]);
    if (crane && lack.length) startBox.append(h('button', { class: 'btn ghost refill', onclick: refillNow },
      `🔄 다시 채우기 · ${lack.map((k) => `${G.BALLS[k].n} ${ks.filter((x) => x === k).length}/${G.FULL[k]}`).slice(-1)[0]}`));
  };

  // 🔄 다시 채우기: 한 번 더 묻고, 예 → 싹 비우고 처음부터 (떨어지는 모습)
  function refillNow() {
    if (crane.state !== 'idle') return;
    modal({ title: '🔄 볼 다시 채우기', body: '지금 기계에 있는 볼을 모두 빼고, 처음부터 새로 가득 채울까요? (마스터볼은 맨 아래로 들어가요)',
      buttons: [{ label: '아니요', cls: 'ghost' }, { label: '예, 다시 채워요', cls: 'blue', onClick: (c) => { c(); doRefill(); } }] });
  }
  function doRefill() {
    const ok = crane.refillAll(() => {
      S.machine = crane.snapshot(); Store.save();
      say('볼을 가득 채웠어요! 마스터볼은 맨 아래에 있어요.');
      refresh();
    });
    if (!ok) return;
    app.sfx('coin'); say('볼이 쏟아져요! 🎉');
    refresh();
  }
  // 처음에 화살표를 안 움직이고 잡기를 누르는 실수 막기 (2026-12-07)
  let moved = false;
  const lockGrab = (on) => { grabBtn.disabled = on; grabBtn.classList.toggle('off', on); grabBtn.textContent = on ? '먼저 움직여요 ◀▶' : '잡기!'; };
  function begin(kind) {
    app.sfx('coin');
    let gold = false;
    if (kind === 'goldTicket') { S.tickets.gold--; gold = true; }
    else if (kind === 'free') S.tickets.free--;
    else S.coins -= G.PRICE;
    let usedShards = false;
    if (!gold && S.shards >= G.SHARDS_FOR_GOLD) { S.shards = 0; gold = true; usedShards = true; }
    pay = { kind, usedShards };
    Store.save();
    crane.start(gold);
    moved = false; lockGrab(true);
    if (gold) app.voice('gold');
    say(gold ? '✨ 황금 집게! 이번엔 꼭 잡혀요!' : '◀▶ 옆 · ▲▼ 앞뒤. 톡톡 누르면 조금씩! 점이 🟢 초록이면 잡기!');
    refresh();
  }
  function refund() {
    if (!pay) return;
    if (pay.kind === 'goldTicket') S.tickets.gold++;
    else if (pay.kind === 'free') S.tickets.free++;
    else S.coins += G.PRICE;
    if (pay.usedShards) S.shards = G.SHARDS_FOR_GOLD;
  }
  function milestone(ms) {
    const t = ms.reward.gold ? `✨ 황금집게권 ${ms.reward.gold}장` : `🎟 무료권 ${ms.reward.free}장`;
    app.toast(`📖 도감 ${ms.milestone}마리 달성! 선물: ${t}`, 3000);
    refresh();
  }

  // 왜 못 잡았는지 (확률이 아니라 이유가 있다 — 2026-12-05)
  function missWhy(info) {
    if (info.slip) return '앗, 무거워서 옮기다 미끄러졌어요!';
    if (info.why === 'covered') return `${G.BALLS[info.kind].n} 위에 다른 볼이 얹혀 있어서 못 들었어요. 위에 있는 볼부터 꺼내 봐요!`;
    const p = [];
    if (info.dx > 0.08) p.push('오른쪽(▶)'); else if (info.dx < -0.08) p.push('왼쪽(◀)');
    if (info.dz > 0.08) p.push('앞(▼)'); else if (info.dz < -0.08) p.push('뒤(▲)');
    return `조금 빗나갔어요! ${p.length ? p.join('·') + '으로 조금만 더' : '가운데를 더 정확히'} 맞춰 봐요.`;
  }
  let lastSt = '';
  crane = new Crane3D(cv, {
    balls: S.machine,
    diff: S.settings.craneDiff,
    minimap: map,
    onState(st) {
      if (st.st === 'move') timer.firstChild.style.width = `${(st.t / MOVE_TIME) * 100}%`;
      if (st.st !== lastSt) {
        if (st.st === 'drop') { app.sfx('drop'); timer.firstChild.style.width = '0%'; ctrl.classList.add('hide'); say('내려간다…!'); }
        if (st.st === 'close') app.sfx('grab');
        if (st.st === 'carry' && crane.carry) say('잡았다! 조심조심…');
        lastSt = st.st;
      }
    },
    onResult(kind) {
      pay = null;
      const r = G.open(kind, S.dex, Store.rng('open'));
      const ms = Store.addMon(r.id, kind);
      if (r.candy) S.candy += r.candy;
      Store.save();
      say(`${G.BALLS[kind].n}을 뽑았어요!`);
      showOpen(r, app, { again: () => { refresh(); if (ms) milestone(ms); }, dex: () => go('dex') });
      refresh();
    },
    onMiss(info) {
      if (info.empty) {
        refund();
        say('아무것도 안 잡혔어요. 다시 해 봐요! (돌려줬어요)');
      } else {
        S.shards = Math.min(G.SHARDS_FOR_GOLD, S.shards + 1);
        app.sfx('miss');
        const full = S.shards >= G.SHARDS_FOR_GOLD;
        say(missWhy(info) + (full ? ' ⭐ 별조각 5개! 다음 판은 황금 집게예요!' : ' (별조각 +1)'));
      }
      pay = null;
      Store.save();
      refresh();
    },
    onSettled(snap) {
      S.machine = snap;
      if (crane.refillIfLow()) { S.machine = crane.snapshot(); say('새 볼이 들어왔어요!'); }
      Store.save();
    },
  });
  if (!S.machine || !S.machine.length || S.machine[0].z === undefined) { S.machine = crane.snapshot(); Store.save(); }

  // 조작: 누르고 있는 방향들을 모아 x·z 로
  const held = new Set();
  const apply = () => { if (held.size && !moved) { moved = true; lockGrab(false); } doDir(); };
  const doDir = () => crane.setDir((held.has('R') ? 1 : 0) - (held.has('L') ? 1 : 0), (held.has('D') ? 1 : 0) - (held.has('U') ? 1 : 0));
  const stops = Object.entries(pads).map(([d, el]) => hold(el, () => { held.add(d); apply(); }, () => { held.delete(d); apply(); }));
  grabBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (moved) crane.grab(); });
  const KEYS = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D' };
  const key = (e) => {
    const d = KEYS[e.key];
    if (d) { e.preventDefault(); if (e.type === 'keydown') held.add(d); else held.delete(d); apply(); return; }
    if (e.type === 'keydown' && !e.repeat && (e.key === ' ' || e.key === 'Enter') && moved) crane.grab();
  };
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', key);

  // 내부 해상도를 화면에 맞춰 정한다 → 늘 2배·3배 정수배 (픽셀이 고르게)
  const fit = () => {
    const r = cvWrap.getBoundingClientRect();
    const s = r.width >= 1500 ? 3 : 2;
    const w = Math.max(160, Math.floor(r.width / s)), hh = Math.max(120, Math.floor(r.height / s));
    crane.resize(w, hh);
    cv.style.width = `${w * s}px`;
    cv.style.height = `${hh * s}px`;
  };
  const ro = new ResizeObserver(fit);
  ro.observe(cvWrap);

  say(`코인 ${G.PRICE}개로 한 판! 마스터볼은 맨 아래 숨어 있어요.`);
  refresh();
  window.__crane = crane; // 시험용

  return () => {
    if (crane.state === 'move') refund();
    S.machine = crane.snapshot();
    Store.save();
    crane.destroy();
    ro.disconnect();
    stops.forEach((f) => f());
    window.removeEventListener('keydown', key);
    window.removeEventListener('keyup', key);
  };
}
