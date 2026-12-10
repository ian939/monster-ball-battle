// 화면 공용 도우미
const MBB = window.MBB;

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      // --변수 는 Object.assign 으로 안 들어간다 → setProperty
      for (const [sk, sv] of Object.entries(v)) if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv;
    }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : String(kid));
  return el;
}

// 그림 경로. still = 정지 그림(도감), front/back = 움직이는 도트 (리그 상대 전용은 정지 그림뿐)
export function spriteSrc(id, kind = 'front') {
  const m = MBB.MONS[id];
  if (m && m.x) return `assets/sprites/${id}${kind === 'back' ? '-b' : ''}.png`;
  if (kind === 'still') return `assets/sprites/${id}.png`;
  return `assets/sprites/${id}${kind === 'back' ? '-b' : ''}.gif`;
}
// 도트 배경 (tools/pixelize.py 가 만든 assets/bg/<name>.png). 없으면 빈 스타일 → 원래 배경 그대로
export const hasArt = (name) => (MBB.ART || []).includes(name);
export function bgStyle(name, dim = 0) {
  if (!hasArt(name)) return {};
  const shade = `linear-gradient(rgba(14,12,32,${dim}), rgba(14,12,32,${dim}))`;
  return { backgroundImage: `${dim ? shade + ', ' : ''}url(assets/bg/${name}.png)`, backgroundSize: 'cover', backgroundPosition: 'center', imageRendering: 'pixelated' };
}
export const sprite = (id, kind, cls = 'spr') => h('img', { class: cls, src: spriteSrc(id, kind), alt: '', draggable: 'false' });

export const GRADE_COL = ['', '#9aa0b8', '#4cc36a', '#4a90ff', '#b05cff', '#ffc233'];
export const GRADE_NAME = ['', '흔해요', '드물어요', '귀해요', '영웅', '전설'];
export function stars(g) {
  return h('span', { class: 'stars', style: { color: GRADE_COL[g] } }, '★'.repeat(g));
}
export function typeChip(t) {
  const T = MBB.TYPES[t];
  return h('span', { class: 'chip', style: { background: T.c } }, T.n);
}
export function ballImg(kind, cls = 'ball-img') {
  return h('img', { class: cls, src: MBB.BallArt.url(kind, 32), alt: '', draggable: 'false' });
}

// 누르고 있는 동안 (◀ ▶)
export function hold(el, onDown, onUp) {
  let on = false;
  const up = () => { if (on) { on = false; el.classList.remove('down'); onUp(); } };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    on = true;
    el.classList.add('down');
    try { el.setPointerCapture(e.pointerId); } catch (_) { /* 시험 환경 */ }
    onDown();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach((ev) => el.addEventListener(ev, up));
  return up;
}

// 길게 누르기 (부모 화면 들어가기)
export function longPress(el, ms, fn) {
  let t = null;
  const cancel = () => { clearTimeout(t); el.classList.remove('pressing'); };
  el.addEventListener('pointerdown', () => { el.classList.add('pressing'); t = setTimeout(() => { cancel(); fn(); }, ms); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.addEventListener(ev, cancel));
}

// 가운데 창. buttons: [{label, cls, onClick(close)}]
export function modal({ title, body, buttons = [], cls = '' }) {
  const box = h('div', { class: `modal ${cls}` });
  const wrap = h('div', { class: 'modal-wrap' }, box);
  const close = () => wrap.remove();
  if (title) box.append(h('h2', {}, title));
  if (body) box.append(body.nodeType ? body : h('p', {}, body));
  if (buttons.length) {
    box.append(h('div', { class: 'row' }, buttons.map((b) =>
      h('button', { class: `btn ${b.cls || ''}`, onclick: () => (b.onClick ? b.onClick(close) : close()) }, b.label))));
  }
  document.body.append(wrap);
  return close;
}

export function toast(msg, ms = 1800) {
  const t = h('div', { class: 'toast' }, msg);
  document.body.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 위쪽 자원 띠 (코인·별조각·뽑기권)
export function resources(S) {
  const t = S.tickets;
  return h('div', { class: 'res' },
    h('span', { class: 'pill coin', title: '코인' }, h('i', { class: 'ic-coin' }), String(S.coins)),
    h('span', { class: 'pill shard', title: '별조각' }, '⭐', `${S.shards}/${MBB.Gacha.SHARDS_FOR_GOLD}`),
    t.free ? h('span', { class: 'pill' }, '🎟', String(t.free)) : null,
    t.gold ? h('span', { class: 'pill gold' }, '✨', String(t.gold)) : null);
}

// 부모 확인: 두 자리 곱셈 (아이가 혼자 못 들어오게). 맞히면 onPass()
export function parentGate(onPass) {
  const a = 12 + Math.floor(Math.random() * 8), b = 3 + Math.floor(Math.random() * 6);
  const input = h('input', { type: 'number', inputmode: 'numeric', class: 'gate-in' });
  const close = modal({
    title: '🔒 부모 확인', body: h('div', {}, h('p', {}, `${a} × ${b} = ?`), input),
    buttons: [{ label: '취소', cls: 'ghost' }, {
      label: '확인', onClick: (c) => {
        if (Number(input.value) === a * b) { c(); onPass(); } else { input.value = ''; input.placeholder = '다시'; }
      },
    }],
  });
  window.__gate = { answer: a * b, input };
  setTimeout(() => input.focus(), 50);
  return close;
}

// 되돌릴 수 없는 일: 글자를 직접 써야 실행 (전역 규칙)
export function typedConfirm(title, desc, word, onOk) {
  const input = h('input', { class: 'reset-in', placeholder: word });
  modal({
    title, body: h('div', {}, h('p', {}, desc), h('p', {}, `실행하려면 "${word}" 라고 써 주세요.`), input),
    buttons: [{ label: '취소', cls: 'ghost' }, {
      label: '실행', cls: 'red', onClick: (c) => {
        if (input.value.trim() !== word) { input.value = ''; input.placeholder = `"${word}" 라고 써 주세요`; return; }
        c(); onOk();
      },
    }],
  });
  window.__confirm = { input };
}

// ---------- 필터 줄 (도감·내 포켓몬) — 등급·타입·정렬 (2026-12-06) ----------
const FILTERS = {}; // 화면마다 고른 값을 기억 (나갔다 와도 그대로)
// opts: { seen: true → 만난 것만/모두, evo: true → ✨ 진화 가능, sorts: [[값, 이름], ...] }
export function filterBar(key, onChange, opts = {}) {
  const st = (FILTERS[key] = FILTERS[key] || { g: 0, t: '', seen: !!opts.seen, evo: false, sort: opts.sorts ? opts.sorts[0][0] : null });
  const el = h('div', { class: 'fbar' });
  const fire = () => { draw(); onChange(st); };
  const chip = (on, label, fn, style, cls = '') => h('button', { class: `fchip ${cls} ${on ? 'on' : ''}`, style, onclick: fn }, label);
  function pickType() {
    if (st.t) { st.t = ''; fire(); return; }
    const close = modal({
      cls: 'type-pick', title: '어떤 타입을 볼까요?',
      body: h('div', { class: 'tgrid' }, Object.keys(MBB.TYPES).map((t) =>
        h('button', { class: 'tbtn', style: { background: MBB.TYPES[t].c }, onclick: () => { st.t = t; close(); fire(); } }, MBB.TYPES[t].n))),
      buttons: [{ label: '닫기', cls: 'ghost' }],
    });
  }
  function draw() {
    el.replaceChildren(...[
      ...[0, 1, 2, 3, 4, 5].map((g) => chip(st.g === g, g ? '★'.repeat(g) : '전체', () => { st.g = g; fire(); }, g ? { '--fc': GRADE_COL[g] } : null, g ? 'fstar' : '')),
      chip(!!st.t, st.t ? `${MBB.TYPES[st.t].n} ✕` : '타입 ▾', pickType, st.t ? { '--fc': MBB.TYPES[st.t].c } : null, 'ftype'),
      opts.seen ? chip(st.seen, st.seen ? '만난 것만' : '모두', () => { st.seen = !st.seen; fire(); }, null, 'fseen') : null,
      opts.evo ? chip(st.evo, '✨ 진화 가능', () => { st.evo = !st.evo; fire(); }, null, 'fevo') : null,
      opts.sorts ? h('span', { class: 'fsorts' }, opts.sorts.map(([v, n]) => chip(st.sort === v, n, () => { st.sort = v; fire(); }, null, 'fsort'))) : null,
    ].filter(Boolean)); // null 을 넘기면 "null" 글자가 찍힌다
  }
  draw();
  return { el, st };
}
export function passFilter(st, id) {
  const m = MBB.MONS[id];
  return (!st.g || m.g === st.g) && (!st.t || m.t.includes(st.t));
}

// 💎 메가진화할 수 있는 포켓몬 표시 (2026-12-10): 메가 모습 그림 + 이름. 배틀에서 필살기 게이지가 차면 쓸 수 있다
export function megaLine(id) {
  const forms = (MBB.MEGA || {})[id];
  if (!forms) return null;
  return h('div', { class: 'mega-line' }, h('b', {}, '💎 메가진화할 수 있어요!'),
    h('div', { class: 'mega-forms' }, forms.map((f) => h('span', { class: 'mega-f' }, h('img', { src: spriteSrc(f.f, 'still'), alt: '' }), f.n))));
}
// 💎 메가진화 배지 (2026-12-10 사용자 요청): 도감·내 포켓몬 칸 모서리에 (그림을 덮지 않게)
export const megaBadge = (id) => ((MBB.MEGA || {})[id] ? h('span', { class: 'megab', title: '메가진화할 수 있어요' }, '💎') : null);
