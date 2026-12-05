// 배틀 이펙트 — 도트 파티클 (create-game-vfx 스킬 규칙에 맞춤)
//
// | 효과 | 계기 | 길이 | 뜻 | 상한 | 정리 | 동작 줄이기 |
// | 기 모으기 | 기술 시작 | 0.25s | 누가 쏘나 | 40 | 수명 | 반짝이 줄임 |
// | 날아가기 | 모으기 끝 | 0.3~0.4s | 어디로 가나 | 꼬리 120 | 도착하면 끝 | 그대로 (경로는 꼭 보여 줌) |
// | 맞는 순간 | 도착 | 0.08s 멈춤 + 번쩍 + 흔들림 | 맞았다·얼마나 셌나 | 번쩍임 초당 3회 | 클래스 제거 | 흔들림·번쩍임 없음 |
// | 남는 효과 | 맞은 뒤 | 0.4~0.7s | 타입 | 200 | 수명 | 개수 절반 |
// 전체 파티클은 MAX 개를 넘지 않고 배열을 재사용한다. clear() 는 몇 번 불러도 안전하다.
const MAX = 400;
const PX = 4; // 화면 4px = 캔버스 1칸
const SC = 1.8; // 퍼지는 속도·고리 크기 배율 (포켓몬 그림을 2.4~2.8배로 키워 놓아서)
const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 타입별 색 (밝은 → 어두운)
const PAL = {
  fire: ['#ffffff', '#fff3a0', '#ffc233', '#ff7a1a', '#d8361a', '#7a1a10'],
  water: ['#ffffff', '#c8f0ff', '#6cc8ff', '#2f86e8', '#1a4ab0'],
  electric: ['#ffffff', '#fffbc0', '#ffe74a', '#f8b800', '#8a6a00'],
  grass: ['#e8ffb0', '#9ae04a', '#4cb030', '#2a7a20', '#1a4a14'],
  ice: ['#ffffff', '#e0fbff', '#9ae8f8', '#5ab8e0', '#2a78b0'],
  fighting: ['#ffffff', '#ffe0a0', '#ff9a40', '#d84a20', '#7a2010'],
  poison: ['#f0c0ff', '#c070f0', '#9040c8', '#602090', '#301050'],
  ground: ['#f8e0a0', '#d8b060', '#a87830', '#704a20', '#402a10'],
  flying: ['#ffffff', '#e8f0ff', '#c0d0f8', '#90a8e0', '#6078b8'],
  psychic: ['#ffffff', '#ffd0e8', '#ff88c0', '#e04890', '#902860'],
  bug: ['#f0ffa0', '#c8e040', '#98b820', '#688010', '#405008'],
  rock: ['#f0e0c0', '#c8b080', '#a08850', '#706030', '#403820'],
  ghost: ['#f0d0ff', '#b080f0', '#7848c0', '#482890', '#281850'],
  dragon: ['#ffffff', '#c8b0ff', '#8860ff', '#5030d0', '#2a1890'],
  dark: ['#d0c0e0', '#8070a0', '#504070', '#302048', '#100818'],
  steel: ['#ffffff', '#e8ecf8', '#b8c0d8', '#8890b0', '#505878'],
  fairy: ['#ffffff', '#ffe0f0', '#ffb0d8', '#f080b8', '#c05090'],
  normal: ['#ffffff', '#f8f0e0', '#e0d0b0', '#b0a080', '#706048'],
};

export class VFX {
  constructor(field) {
    this.field = field;
    this.cv = document.createElement('canvas');
    this.cv.className = 'vfx-cv';
    field.append(this.cv);
    this.g = this.cv.getContext('2d');
    this.ps = [];
    this.bolts = [];
    this.rings = [];
    this.hold = 0;
    this.flashes = [];
    this.last = 0;
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(field);
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }
  resize() {
    const r = this.field.getBoundingClientRect();
    this.cv.width = Math.max(1, Math.floor(r.width / PX));
    this.cv.height = Math.max(1, Math.floor(r.height / PX));
  }
  // 요소(스프라이트) 가운데 → 캔버스 좌표
  at(el, dy = 0.5) {
    const f = this.field.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - f.left) / PX, y: (r.top + r.height * dy - f.top) / PX, w: r.width / PX, h: r.height / PX };
  }

  // ---------- 파티클 ----------
  emit(p) {
    if (this.ps.length >= MAX) return null;
    const q = Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, life: 0.5, t: 0, size: 1, pal: PAL.normal, shape: 'px', spin: 0, a: 0, fade: true }, p);
    q.vx *= SC; q.vy *= SC; q.ax *= SC; q.ay *= SC;
    this.ps.push(q);
    return q;
  }
  ring(x, y, pal, r1, dur, width = 1) { this.rings.push({ x, y, pal, r: 0, r1: r1 * SC, dur, t: 0, width }); }
  // 지그재그 번개 (한 번 정해진 모양이 몇 번 깜빡)
  bolt(x0, y0, x1, y1, pal, flick = 3) {
    const pts = [];
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const jit = i === 0 || i === n ? 0 : R(-6, 6);
      pts.push([x0 + (x1 - x0) * k + jit, y0 + (y1 - y0) * k + R(-2, 2)]);
    }
    const forks = [];
    for (let f = 0; f < 3; f++) {
      const s = pts[2 + Math.floor(Math.random() * 5)];
      forks.push([s, [s[0] + R(-10, 10), s[1] + R(4, 12)]]);
    }
    this.bolts.push({ pts, forks, pal, t: 0, dur: 0.12 * flick, flick });
  }

  loop(ts) {
    if (this.dead) return;
    const dt = Math.min(0.05, this.last ? (ts - this.last) / 1000 : 0);
    this.last = ts;
    if (this.hold > 0) this.hold -= dt; // 히트스톱: 그동안 파티클을 멈춘다
    else this.step(dt);
    this.draw();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }
  step(dt) {
    for (const p of this.ps) {
      p.t += dt;
      p.vx += p.ax * dt; p.vy += p.ay * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.a += p.spin * dt;
      if (p.onStep) p.onStep(p, dt);
    }
    this.ps = this.ps.filter((p) => p.t < p.life);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < r.dur);
    for (const b of this.bolts) b.t += dt;
    this.bolts = this.bolts.filter((b) => b.t < b.dur);
  }
  draw() {
    const g = this.g;
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    for (const p of this.ps) {
      const k = p.t / p.life;
      const col = p.pal[Math.min(p.pal.length - 1, Math.floor(k * p.pal.length))];
      g.fillStyle = col;
      const s = Math.max(1, Math.round(p.size * (p.fade ? 1 - k * 0.6 : 1)));
      const x = Math.round(p.x), y = Math.round(p.y);
      if (p.shape === 'px') g.fillRect(x - (s >> 1), y - (s >> 1), s, s);
      else if (p.shape === 'leaf') { const c = Math.cos(p.a) > 0; g.fillRect(x - 1, y, 3, 1); g.fillRect(c ? x : x - 1, y - 1, 2, 1); g.fillRect(c ? x - 1 : x, y + 1, 2, 1); }
      else if (p.shape === 'shard') { const L = p.size + 2; const dx = Math.cos(p.a), dy = Math.sin(p.a); for (let i = 0; i < L; i++) g.fillRect(Math.round(x + dx * i), Math.round(y + dy * i), 1, 1); g.fillStyle = p.pal[0]; g.fillRect(x, y, 1, 1); }
      else if (p.shape === 'star') { g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1); g.fillStyle = p.pal[0]; g.fillRect(x, y, 1, 1); }
      else if (p.shape === 'heart') { g.fillRect(x - 2, y - 1, 2, 2); g.fillRect(x + 1, y - 1, 2, 2); g.fillRect(x - 1, y + 1, 3, 1); g.fillRect(x, y + 2, 1, 1); }
      else if (p.shape === 'rock') { g.fillRect(x - s, y - s + 1, s * 2, s * 2 - 1); g.fillStyle = p.pal[0]; g.fillRect(x - s + 1, y - s + 1, 1, 1); }
      else if (p.shape === 'line') { const L = p.size; const dx = Math.cos(p.a), dy = Math.sin(p.a); for (let i = 0; i < L; i++) g.fillRect(Math.round(x + dx * i), Math.round(y + dy * i), 1, 1); }
    }
    for (const r of this.rings) {
      const k = r.t / r.dur;
      const rad = r.r1 * (1 - Math.pow(1 - k, 2));
      g.fillStyle = r.pal[Math.min(r.pal.length - 1, Math.floor(k * r.pal.length))];
      const n = Math.max(12, Math.floor(rad * 3));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        g.fillRect(Math.round(r.x + Math.cos(a) * rad), Math.round(r.y + Math.sin(a) * rad * 0.45), r.width, r.width);
      }
    }
    for (const b of this.bolts) {
      if (Math.floor((b.t / b.dur) * b.flick * 2) % 2) continue; // 깜빡
      const line = (a, c, col, w) => {
        const steps = Math.max(Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1]));
        g.fillStyle = col;
        for (let i = 0; i <= steps; i++) g.fillRect(Math.round(a[0] + ((c[0] - a[0]) * i) / steps) - (w >> 1), Math.round(a[1] + ((c[1] - a[1]) * i) / steps), w, w);
      };
      for (let i = 0; i < b.pts.length - 1; i++) { line(b.pts[i], b.pts[i + 1], b.pal[3], 3); }
      for (let i = 0; i < b.pts.length - 1; i++) { line(b.pts[i], b.pts[i + 1], b.pal[0], 1); }
      for (const f of b.forks) line(f[0], f[1], b.pal[2], 1);
    }
  }

  // ---------- 맞는 순간 (create-game-vfx: 번쩍임은 초당 3회까지) ----------
  impact(strong, negative) {
    this.hold = strong ? 0.12 : 0.07;
    if (reduced()) return;
    const now = performance.now();
    this.flashes = this.flashes.filter((t) => now - t < 1000);
    if (this.flashes.length < 3 && strong) {
      this.flashes.push(now);
      const cls = negative ? 'flash-neg' : 'flash-white';
      this.field.classList.remove(cls); void this.field.offsetWidth; this.field.classList.add(cls);
      setTimeout(() => this.field.classList.remove(cls), negative ? 90 : 110);
    }
    const sh = strong ? 'shake-big' : 'shake';
    this.field.classList.remove('shake', 'shake-big'); void this.field.offsetWidth; this.field.classList.add(sh);
    setTimeout(() => this.field.classList.remove(sh), 320);
  }

  // ---------- 한 번의 공격 ----------
  // from/to = 스프라이트 요소. → { contact: Promise (맞는 순간), done: Promise }
  attack(type, fromEl, toEl, { strong = false, perfect = false, eff = 1 } = {}) {
    const A = this.at(fromEl, 0.55), B = this.at(toEl, 0.55);
    const pal = PAL[type] || PAL.normal;
    const big = strong || perfect || eff >= 2;
    const n = reduced() ? 0.6 : 1.3;
    let resolveContact;
    const contact = new Promise((r) => (resolveContact = r));
    const recipe = RECIPES[type] || RECIPES.normal;
    // 1) 기 모으기
    for (let i = 0; i < 14 * n; i++) {
      const a = R(0, Math.PI * 2), d = R(8, 16);
      this.emit({ x: A.x + Math.cos(a) * d, y: A.y + Math.sin(a) * d, vx: -Math.cos(a) * d * 3, vy: -Math.sin(a) * d * 3, life: 0.28, pal, size: 1 });
    }
    const travel = recipe.travel === false ? 0 : recipe.travel || 0.34;
    setTimeout(() => {
      // 2) 날아가기
      if (travel) recipe.fly(this, A, B, pal, travel, n);
      setTimeout(() => {
        // 3) 맞는 순간
        recipe.hit(this, B, pal, big ? 1.5 : 1, n, A);
        this.impact(big, eff >= 2 && perfect); // 반전 번쩍임은 완벽 + 효과 굉장일 때만
        resolveContact();
      }, travel * 1000);
    }, 250);
    const done = contact.then(() => new Promise((r) => setTimeout(r, 450)));
    return { contact, done };
  }

  clear() { this.ps.length = 0; this.rings.length = 0; this.bolts.length = 0; }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.clear(); this.cv.remove(); }
}

// 날아가는 물체: 시작 → 끝을 dur 동안, 꼬리 emit
function projectile(fx, A, B, dur, trail, arc = 0) {
  const p = fx.emit({ x: A.x, y: A.y, life: dur, size: 0, pal: ['transparent'] });
  if (!p) return;
  p.onStep = (q) => {
    const k = Math.min(1, q.t / dur);
    q.x = A.x + (B.x - A.x) * k;
    q.y = A.y + (B.y - A.y) * k - Math.sin(k * Math.PI) * arc;
    trail(q.x, q.y, k);
  };
}
function burst(fx, B, pal, count, speed, o = {}) {
  for (let i = 0; i < count; i++) {
    const a = R(0, Math.PI * 2), v = R(speed * 0.4, speed);
    fx.emit(Object.assign({ x: B.x + R(-2, 2), y: B.y + R(-2, 2), vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3, life: R(0.3, 0.6), pal, size: R(1, 3) }, o));
  }
}

// ---------- 타입별 모양 ----------
const RECIPES = {
  fire: {
    fly(fx, A, B, pal, dur, n) {
      projectile(fx, A, B, dur, (x, y) => {
        for (let i = 0; i < 4 * n; i++) fx.emit({ x: x + R(-3, 3), y: y + R(-3, 3), vy: R(-30, -10), vx: R(-10, 10), life: R(0.2, 0.45), pal: PAL.fire, size: R(2, 4) });
      }, 8);
    },
    hit(fx, B, pal, s, n) {
      for (let i = 0; i < 50 * s * n; i++) fx.emit({ x: B.x + R(-10, 10) * s, y: B.y + R(0, 8), vy: R(-70, -25) * s, vx: R(-12, 12), drag: 1.5, life: R(0.35, 0.8), pal, size: R(2, 4) });
      for (let i = 0; i < 10 * n; i++) fx.emit({ x: B.x + R(-8, 8), y: B.y - R(4, 14), vy: R(-18, -8), vx: R(-6, 6), life: R(0.6, 1), pal: ['#7a7480', '#5a5460', '#3a3440'], size: R(3, 5) });
      fx.ring(B.x, B.y + 8, PAL.fire, 18 * s, 0.4);
    },
  },
  water: {
    fly(fx, A, B, pal, dur, n) {
      projectile(fx, A, B, dur, (x, y) => {
        fx.emit({ x, y, life: 0.08, pal: [pal[1]], size: 5, fade: false });
        for (let i = 0; i < 2 * n; i++) fx.emit({ x: x + R(-2, 2), y: y + R(-2, 2), vx: R(-10, 10), vy: R(-5, 15), ay: 60, life: R(0.2, 0.4), pal, size: R(1, 2) });
      }, 6);
    },
    hit(fx, B, pal, s, n) {
      for (let i = 0; i < 40 * s * n; i++) { const a = R(-Math.PI, 0), v = R(30, 80) * s; fx.emit({ x: B.x, y: B.y + 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 160, life: R(0.4, 0.8), pal, size: R(1, 3) }); }
      fx.ring(B.x, B.y + 10, pal, 20 * s, 0.5, 1);
      fx.ring(B.x, B.y + 10, pal, 12 * s, 0.35, 1);
    },
  },
  electric: {
    travel: 0.12,
    fly(fx, A, B, pal) { fx.bolt(A.x, A.y, B.x, B.y, pal, 2); },
    hit(fx, B, pal, s, n) {
      fx.bolt(B.x + R(-6, 6), B.y - 60, B.x, B.y, pal, 3);
      burst(fx, B, pal, 30 * s * n, 90 * s, { shape: 'line', size: 3, life: R(0.15, 0.35) });
      fx.ring(B.x, B.y, pal, 16 * s, 0.25, 1);
    },
  },
  grass: {
    fly(fx, A, B, pal, dur, n) {
      for (let i = 0; i < 12 * n; i++) {
        const off = R(0, Math.PI * 2), rad = R(4, 9);
        const p = fx.emit({ x: A.x, y: A.y, life: dur + 0.05, pal, size: 2, shape: 'leaf', spin: R(5, 12) });
        if (p) p.onStep = (q) => { const k = Math.min(1, q.t / dur); q.x = A.x + (B.x - A.x) * k + Math.cos(off + q.t * 14) * rad; q.y = A.y + (B.y - A.y) * k + Math.sin(off + q.t * 14) * rad * 0.6; };
      }
    },
    hit(fx, B, pal, s, n) { burst(fx, B, pal, 34 * s * n, 70 * s, { shape: 'leaf', spin: 10, ay: 20, life: R(0.5, 0.9) }); },
  },
  ice: {
    fly(fx, A, B, pal, dur, n) {
      const ang = Math.atan2(B.y - A.y, B.x - A.x);
      for (let i = 0; i < 5; i++) setTimeout(() => projectile(fx, { x: A.x + R(-4, 4), y: A.y + R(-4, 4) }, B, dur * 0.8, (x, y) => fx.emit({ x, y, life: 0.06, pal, size: 4, shape: 'shard', a: ang + Math.PI, fade: false })), i * 40);
    },
    hit(fx, B, pal, s, n) {
      for (let i = 0; i < 16 * s * n; i++) { const a = R(-Math.PI, 0); fx.emit({ x: B.x, y: B.y + 6, life: 0.6, pal, size: R(3, 7) * s, shape: 'shard', a, fade: false, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4 }); }
      burst(fx, B, pal, 24 * n, 50, { shape: 'star', size: 1, ay: 30, life: R(0.5, 0.9) });
    },
  },
  fighting: {
    travel: false,
    hit(fx, B, pal, s, n) {
      fx.emit({ x: B.x, y: B.y, life: 0.25, pal, size: 10 * s, shape: 'star' });
      for (let i = 0; i < 18 * n; i++) { const a = (i / 18) * Math.PI * 2; fx.emit({ x: B.x + Math.cos(a) * 10, y: B.y + Math.sin(a) * 10, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.2, pal, shape: 'line', size: 6, a }); }
      fx.ring(B.x, B.y, pal, 22 * s, 0.3, 2);
    },
  },
  poison: {
    fly(fx, A, B, pal, dur, n) { projectile(fx, A, B, dur, (x, y) => fx.emit({ x: x + R(-3, 3), y: y + R(-3, 3), vy: R(-15, 5), life: R(0.3, 0.5), pal, size: R(2, 4) }), 14); },
    hit(fx, B, pal, s, n) { for (let i = 0; i < 26 * s * n; i++) fx.emit({ x: B.x + R(-14, 14), y: B.y + R(-4, 10), vy: R(-40, -15), life: R(0.5, 1), pal, size: R(2, 5) }); },
  },
  ground: {
    travel: false,
    hit(fx, B, pal, s, n) {
      const base = B.y + B.h * 0.45;
      for (let i = 0; i < 10 * s * n; i++) fx.emit({ x: B.x + R(-18, 18), y: base, vy: R(-90, -40), ay: 220, life: R(0.5, 0.8), pal, size: R(2, 4), shape: 'rock' });
      for (let i = 0; i < 24 * n; i++) fx.emit({ x: B.x + R(-22, 22), y: base, vx: R(-30, 30), vy: R(-14, -4), drag: 2, life: R(0.5, 0.9), pal: ['#d8c090', '#b09870', '#887050'], size: R(3, 5) });
    },
  },
  flying: {
    fly(fx, A, B, pal, dur, n) { for (let j = 0; j < 3; j++) setTimeout(() => projectile(fx, A, B, dur, (x, y) => fx.emit({ x, y, life: 0.12, pal, size: 5, shape: 'line', a: Math.atan2(B.y - A.y, B.x - A.x) + Math.PI })), j * 60); },
    hit(fx, B, pal, s, n) { for (let i = 0; i < 3; i++) fx.ring(B.x, B.y, pal, (12 + i * 6) * s, 0.35 + i * 0.08); burst(fx, B, pal, 14 * n, 60, { shape: 'leaf', spin: 6 }); },
  },
  psychic: {
    fly(fx, A, B, pal, dur) { for (let i = 0; i < 4; i++) setTimeout(() => fx.ring(A.x + (B.x - A.x) * (i / 4), A.y + (B.y - A.y) * (i / 4), pal, 8, 0.3), i * (dur * 250)); },
    hit(fx, B, pal, s, n) { for (let i = 0; i < 4; i++) setTimeout(() => fx.ring(B.x, B.y, pal, (10 + i * 7) * s, 0.4), i * 70); burst(fx, B, pal, 20 * n, 50, { shape: 'star', size: 1 }); },
  },
  bug: {
    fly(fx, A, B, pal, dur, n) { for (let i = 0; i < 16 * n; i++) { const o = R(-8, 8), ph = R(0, 6); const p = fx.emit({ x: A.x, y: A.y, life: dur, pal, size: 2 }); if (p) p.onStep = (q) => { const k = Math.min(1, q.t / dur); q.x = A.x + (B.x - A.x) * k + Math.sin(ph + q.t * 30) * 3; q.y = A.y + (B.y - A.y) * k + o; }; } },
    hit(fx, B, pal, s, n) { burst(fx, B, pal, 30 * s * n, 70, { size: 2 }); },
  },
  rock: {
    travel: false,
    hit(fx, B, pal, s, n) {
      for (let i = 0; i < 6 * s; i++) { const p = fx.emit({ x: B.x + R(-14, 14), y: B.y - R(50, 80), vy: R(160, 220), life: 0.35, pal, size: R(3, 5), shape: 'rock', fade: false }); }
      setTimeout(() => burst(fx, B, PAL.ground, 26 * n, 60, { ay: 120, shape: 'rock', size: 2 }), 200);
    },
  },
  ghost: {
    fly(fx, A, B, pal, dur, n) { projectile(fx, A, B, dur, (x, y, k) => { for (let i = 0; i < 2; i++) fx.emit({ x: x + Math.sin(k * 20 + i) * 6, y: y + Math.cos(k * 20 + i) * 4, life: 0.4, pal, size: 3 }); }, 4); },
    hit(fx, B, pal, s, n) { for (let i = 0; i < 20 * s * n; i++) { const a = R(0, 6.3), d = R(4, 16); const p = fx.emit({ x: B.x, y: B.y, life: R(0.5, 0.9), pal, size: 3 }); if (p) p.onStep = (q) => { q.x = B.x + Math.cos(a + q.t * 6) * d * (1 + q.t); q.y = B.y + Math.sin(a + q.t * 6) * d * 0.6 - q.t * 20; }; } fx.ring(B.x, B.y, pal, 18 * s, 0.45, 2); },
  },
  dragon: {
    travel: 0.3,
    fly(fx, A, B, pal, dur, n) { projectile(fx, A, B, dur, (x, y) => { for (let i = 0; i < 4 * n; i++) fx.emit({ x: x + R(-4, 4), y: y + R(-4, 4), vx: R(-20, 20), vy: R(-20, 20), life: R(0.2, 0.4), pal, size: R(2, 4) }); }); },
    hit(fx, B, pal, s, n) { burst(fx, B, pal, 40 * s * n, 110 * s, { size: 3 }); fx.ring(B.x, B.y, pal, 24 * s, 0.45, 2); burst(fx, B, pal, 12, 40, { shape: 'star', size: 2 }); },
  },
  dark: {
    travel: false,
    hit(fx, B, pal, s, n) {
      for (let i = 0; i < 3; i++) setTimeout(() => { const a = R(0.6, 1.0) + (i % 2 ? Math.PI / 2 : 0); fx.emit({ x: B.x - Math.cos(a) * 16, y: B.y - Math.sin(a) * 16, life: 0.3, pal: ['#ffffff', '#c0a0e0', '#6040a0'], size: 32, shape: 'line', a, fade: false }); }, i * 70);
      burst(fx, B, pal, 24 * s * n, 60, { size: 3 });
    },
  },
  steel: {
    travel: false,
    hit(fx, B, pal, s, n) {
      for (let i = 0; i < 2; i++) setTimeout(() => fx.emit({ x: B.x - 16, y: B.y - 14 + i * 10, life: 0.25, pal, size: 34, shape: 'line', a: 0.7, fade: false }), i * 80);
      burst(fx, B, ['#ffffff', '#fff0a0', '#ffc040'], 26 * s * n, 120, { shape: 'line', size: 2, ay: 200, life: R(0.2, 0.4) });
    },
  },
  fairy: {
    fly(fx, A, B, pal, dur, n) { projectile(fx, A, B, dur, (x, y) => fx.emit({ x: x + R(-5, 5), y: y + R(-5, 5), life: 0.5, pal, size: 1, shape: 'star' }), 10); },
    hit(fx, B, pal, s, n) { burst(fx, B, pal, 18 * s * n, 60, { shape: 'star', size: 2, life: R(0.5, 0.9) }); burst(fx, B, pal, 8 * n, 40, { shape: 'heart', vy: -20, life: 0.8 }); },
  },
  normal: {
    travel: false,
    hit(fx, B, pal, s, n) { fx.emit({ x: B.x, y: B.y, life: 0.2, pal, size: 8 * s, shape: 'star' }); burst(fx, B, pal, 18 * s * n, 70, { size: 2 }); },
  },
};
