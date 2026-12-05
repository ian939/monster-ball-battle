/* 수학 — 도형·공간 감각 문제 생성기 (단계 3·4·5)
 * questions.js 가 MATH[단계] 끝에 덧붙인다 (끝에만 덧붙여야 수학 '종류' 번호가 안 바뀐다).
 *
 * 생성기는 { tag, text, pic, opts, exp, optSvg? } 를 돌려준다.
 *   - pic: { svg } 그림
 *   - optSvg: 보기가 그림일 때 { 'A': svg, 'B': svg, ... } — opts 는 'A','B','C' 같은 열쇠, 첫 번째가 정답
 */
(function () {
  'use strict';
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (a) => a.slice().sort(() => Math.random() - 0.5);
  const Q = (tag, text, pic, opts, exp, optSvg) => (optSvg ? { tag, text, pic, opts, exp, optSvg } : { tag, text, pic, opts, exp });
  function numOpts(ans, unit) {
    const s = new Set([ans]);
    for (const d of shuffle([unit || 1, -(unit || 1), 2, -2, 1, -1])) { if (s.size >= 3) break; if (ans + d >= 0) s.add(ans + d); }
    let x = ans + 3; while (s.size < 3) s.add(x++);
    return [...s].map((v) => `${v}개`);
  }
  const ORD = ['첫째', '둘째', '셋째', '넷째'];
  const COLORS = ['#ff7a59', '#3d8bfd', '#20b26b', '#9b5de5', '#f5b400'];
  const svgWrap = (vb, body, cls) => `<svg viewBox="${vb}" class="${cls || 'geo'}" aria-hidden="true">${body}</svg>`;
  /** 그림 보기 3개: 첫째가 정답. 열쇠 A·B·C 로 바꿔 돌려준다 */
  function picOpts(svgs) { const keys = ['A', 'B', 'C', 'D'].slice(0, svgs.length); const m = {}; keys.forEach((k, i) => { m[k] = svgs[i]; }); return { opts: keys, optSvg: m }; }

  /* ---------- 칸 모양(폴리오미노) ---------- */
  const SHAPES = [ // 돌려도 같지 않고, 뒤집으면 다른 모양만
    [[0, 0], [1, 0], [2, 0], [2, 1]],
    [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]],
    [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]],
    [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1]],
    [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]],
  ];
  const norm = (cells) => { const r0 = Math.min(...cells.map((c) => c[0])), c0 = Math.min(...cells.map((c) => c[1]));
    return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); };
  const key = (cells) => norm(cells).map((c) => c.join(',')).join(' ');
  const rot = (cells, k) => { let out = cells; for (let i = 0; i < ((k % 4) + 4) % 4; i++) out = out.map(([r, c]) => [c, -r]); return norm(out); }; // 시계 방향 ¼바퀴씩
  const flipH = (cells) => norm(cells.map(([r, c]) => [r, -c])); // 왼쪽↔오른쪽
  function poly(cells, color, extra) {
    const n = norm(cells), s = 20, h = Math.max(...n.map((c) => c[0])) + 1, w = Math.max(...n.map((c) => c[1])) + 1;
    const ox = (100 - w * s) / 2, oy = (100 - h * s) / 2;
    const rects = n.map(([r, c]) => `<rect x="${ox + c * s}" y="${oy + r * s}" width="${s}" height="${s}" fill="${color}" stroke="#2b2b3a" stroke-width="2"/>`).join('');
    return svgWrap('0 0 100 100', rects + (extra || ''), 'geo sm');
  }

  /* ---------- 쌓기나무 (등각 그림) ---------- */
  function cubes(cells) {
    const s = 22, P = (x, y, z) => [(x - y) * 0.866 * s, (x + y) * 0.5 * s - z * s];
    const sorted = cells.slice().sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
    let body = '', xs = [], ys = [];
    const face = (pts, fill) => { pts.forEach(([x, y]) => { xs.push(x); ys.push(y); });
      body += `<polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}" stroke="#5a3d1e" stroke-width="1.6" stroke-linejoin="round"/>`; };
    for (const [x, y, z] of sorted) {
      face([P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], '#ffe2a8'); // 윗면
      face([P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1)], '#e0a85a'); // 오른쪽 면
      face([P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], '#f4c27a'); // 왼쪽 면
    }
    const x0 = Math.min(...xs) - 4, y0 = Math.min(...ys) - 4, w = Math.max(...xs) - x0 + 4, h = Math.max(...ys) - y0 + 4;
    return svgWrap(`${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`, body);
  }
  function cubeRow(len, maxH) {
    const hs = Array.from({ length: len }, () => rnd(1, maxH));
    const cells = []; hs.forEach((h, x) => { for (let z = 0; z < h; z++) cells.push([x, 0, z]); });
    const n = cells.length;
    return Q('쌓기나무', '쌓기나무는 모두 몇 개일까요?', { svg: cubes(cells) }, numOpts(n),
      `한 줄씩 세어 봐요. ${hs.join(' + ')} = ${n}, 모두 ${n}개예요.`);
  }

  /* ---------- 단계 3 (7살) ---------- */
  function shapeCount() {
    const types = [['세모', 'tri'], ['네모', 'sq'], ['동그라미', 'cir']];
    const target = pick(types);
    const cellsAll = shuffle([...Array(12).keys()]).slice(0, rnd(8, 11));
    let kinds = cellsAll.map(() => pick(types)[1]);
    if (!kinds.includes(target[1])) kinds[0] = target[1];
    let body = '';
    cellsAll.forEach((cell, i) => {
      const cx = 40 + (cell % 4) * 74 + rnd(-6, 6), cy = 38 + Math.floor(cell / 4) * 68 + rnd(-5, 5), r = rnd(19, 26), col = pick(COLORS);
      const k = kinds[i];
      if (k === 'cir') body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>`;
      else if (k === 'sq') body += `<rect x="${cx - r * 0.85}" y="${cy - r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" fill="${col}" transform="rotate(${rnd(-12, 12)} ${cx} ${cy})"/>`;
      else body += `<polygon points="${cx},${cy - r} ${cx - r * 0.95},${cy + r * 0.7} ${cx + r * 0.95},${cy + r * 0.7}" fill="${col}" transform="rotate(${rnd(0, 359)} ${cx} ${cy})"/>`;
    });
    const n = kinds.filter((k) => k === target[1]).length;
    return Q('모양 세기', `${target[0]}는 모두 몇 개일까요?`, { svg: svgWrap('0 0 300 210', body) }, numOpts(n),
      `기울어져 있어도 ${target[0]}는 ${target[0]}예요. 하나씩 짚으며 세면 ${n}개예요.`);
  }

  function polygon(maxN) {
    const n = rnd(3, maxN), base = rnd(0, 359), pts = [];
    for (let i = 0; i < n; i++) { const a = (base + i * 360 / n + rnd(-8, 8)) * Math.PI / 180, r = rnd(36, 44); pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`); }
    const svg = svgWrap('0 0 100 100', `<polygon points="${pts.join(' ')}" fill="${pick(COLORS)}" stroke="#2b2b3a" stroke-width="2.5" stroke-linejoin="round"/>`);
    return Math.random() < 0.5
      ? Q('도형', '이 도형의 꼭짓점(뾰족한 곳)은 몇 개일까요?', { svg }, numOpts(n), `뾰족한 곳을 하나씩 짚으며 세면 ${n}개예요. 꼭짓점과 변의 수는 같아요.`)
      : Q('도형', '이 도형의 변(곧은 선)은 몇 개일까요?', { svg }, numOpts(n), `곧은 선을 하나씩 따라가며 세면 ${n}개예요. 변과 꼭짓점의 수는 같아요.`);
  }

  const ANIMALS = ['🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🐸', '🐵', '🐷', '🐯', '🐮', '🐔'];
  function gridSvg(cells, n) { // cells: [[r,c,emoji]]
    const s = 70; let body = `<rect x="2" y="2" width="${n * s}" height="${n * s}" rx="10" fill="#fff" stroke="#c9bfa8" stroke-width="3"/>`;
    for (let i = 1; i < n; i++) body += `<line x1="${2 + i * s}" y1="2" x2="${2 + i * s}" y2="${2 + n * s}" stroke="#e3d9c3" stroke-width="2"/><line x1="2" y1="${2 + i * s}" x2="${2 + n * s}" y2="${2 + i * s}" stroke="#e3d9c3" stroke-width="2"/>`;
    for (const [r, c, e] of cells) body += `<text x="${2 + c * s + s / 2}" y="${2 + r * s + s / 2 + 15}" font-size="40" text-anchor="middle">${e}</text>`;
    return svgWrap(`0 0 ${n * s + 4} ${n * s + 4}`, body);
  }
  function position() {
    const em = shuffle(ANIMALS).slice(0, 9), at = (r, c) => em[r * 3 + c];
    const dirs = [['오른쪽', 0, 1], ['왼쪽', 0, -1], ['위', -1, 0], ['아래', 1, 0]];
    let r, c, d;
    do { r = rnd(0, 2); c = rnd(0, 2); d = pick(dirs); } while (r + d[1] < 0 || r + d[1] > 2 || c + d[2] < 0 || c + d[2] > 2);
    const A = at(r, c), B = at(r + d[1], c + d[2]);
    const others = shuffle(em.filter((e) => e !== A && e !== B)).slice(0, 2);
    const cells = []; for (let i = 0; i < 9; i++) cells.push([Math.floor(i / 3), i % 3, em[i]]);
    return Q('위치', `${A} 바로 ${d[0]}에 있는 동물은 누구일까요?`, { svg: gridSvg(cells, 3) }, [B, ...others],
      `${A}에서 ${d[0]}으로 딱 한 칸 가 보면 ${B} 자리예요.`.replace('위으로', '위로').replace('아래으로', '아래로'));
  }

  function sameShape(withMirror) {
    const i = rnd(0, SHAPES.length - 1), base = SHAPES[i], col = pick(COLORS);
    const right = rot(base, rnd(1, 3));
    const wrong = [];
    if (withMirror) wrong.push(rot(flipH(base), rnd(0, 3)));
    for (const j of shuffle([...SHAPES.keys()].filter((j) => j !== i))) {
      if (wrong.length >= 2) break;
      wrong.push(rot(SHAPES[j], rnd(0, 3)));
    }
    const { opts, optSvg } = picOpts([right, ...wrong].map((c) => poly(c, col)));
    return Q('같은 모양', '위의 모양을 돌려 놓은 것은 어느 것일까요?', { svg: poly(base, col) }, opts,
      withMirror ? '머릿속으로 빙글 돌려 봐요. 뒤집힌 모양은 돌리기만 해서는 만들 수 없어요.' : '머릿속으로 빙글 돌려 봐요. 칸의 수와 생김새가 똑같은 것을 찾아요.', optSvg);
  }

  /* ---------- 단계 4 (초1) ---------- */
  function coord() {
    let r = rnd(0, 3), c = rnd(0, 3);
    const cells = [[r, c, '⭐']];
    const used = new Set([`${r},${c}`]);
    for (const e of shuffle(['🍎', '🎈', '🚗', '🐟']).slice(0, 3)) { let rr, cc; do { rr = rnd(0, 3); cc = rnd(0, 3); } while (used.has(`${rr},${cc}`)); used.add(`${rr},${cc}`); cells.push([rr, cc, e]); }
    const lab = (a, b) => `위에서 ${ORD[a]} 줄, 왼쪽에서 ${ORD[b]} 칸`;
    const cand = shuffle([[c, r], [r, (c + 1) % 4], [(r + 1) % 4, c], [r, (c + 3) % 4], [(r + 3) % 4, c]]);
    const out = [lab(r, c)];
    for (const [a, b] of cand) { const l = lab(a, b); if (out.length >= 3) break; if (!out.includes(l)) out.push(l); }
    return Q('위치', '⭐는 어디에 있을까요?', { svg: gridSvg(cells, 4) }, out,
      `위에서부터 줄을 세고, 왼쪽에서부터 칸을 세요. ⭐는 위에서 ${ORD[r]} 줄, 왼쪽에서 ${ORD[c]} 칸에 있어요.`);
  }

  const FOLD = (() => {
    const rect = '<rect x="18" y="30" width="64" height="40" fill="COL" stroke="#2b2b3a" stroke-width="2.5"/>';
    const tri = '<polygon points="50,14 14,86 86,86" fill="COL" stroke="#2b2b3a" stroke-width="2.5" stroke-linejoin="round"/>';
    const heart = '<path d="M50 86 C 12 58, 8 22, 34 20 C 44 20, 50 28, 50 34 C 50 28, 56 20, 66 20 C 92 22, 88 58, 50 86 Z" fill="COL" stroke="#2b2b3a" stroke-width="2.5"/>';
    const L = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2b2b3a" stroke-width="3" stroke-dasharray="6 5"/>`;
    return {
      good: [rect + L(50, 20, 50, 80), rect + L(10, 50, 90, 50), tri + L(50, 6, 50, 94), heart + L(50, 10, 50, 94)],
      bad: [rect + L(18, 30, 82, 70), rect + L(34, 20, 34, 80), tri + L(6, 62, 94, 62), heart + L(6, 50, 94, 50), tri + L(14, 86, 68, 50)],
    };
  })();
  function fold() {
    const col = pick(COLORS), mk = (b) => svgWrap('0 0 100 100', b.replace('COL', col), 'geo sm');
    const { opts, optSvg } = picOpts([pick(FOLD.good), ...shuffle(FOLD.bad).slice(0, 2)].map(mk));
    return Q('대칭', '점선을 따라 반으로 접으면 꼭 겹치는 것은 어느 것일까요?', '', opts,
      '점선 양쪽이 거울처럼 똑같이 생겨야 접었을 때 꼭 겹쳐요. 네모를 대각선으로 접으면 삐져나와요.', optSvg);
  }

  const SOLIDS = [
    ['공처럼 어느 쪽으로든 잘 굴러가는 모양은 무엇일까요?', '', ['⚽ 공 모양', '📦 상자 모양', '🥫 둥근기둥 모양'], '공 모양은 평평한 곳이 없어서 어느 쪽으로든 굴러가요.'],
    ['쌓기 가장 좋은 모양은 무엇일까요?', '', ['📦 상자 모양', '⚽ 공 모양', '🥫 둥근기둥 모양'], '상자 모양은 평평한 면만 있어서 어느 쪽으로든 잘 쌓여요.'],
    ['눕히면 굴러가고, 세우면 쌓을 수 있는 모양은 무엇일까요?', '', ['🥫 둥근기둥 모양', '⚽ 공 모양', '📦 상자 모양'], '둥근기둥 모양은 옆은 둥글고 위아래는 평평해요.'],
    ['뾰족한 곳이 있는 모양은 무엇일까요?', '', ['📦 상자 모양', '⚽ 공 모양', '🥫 둥근기둥 모양'], '상자 모양에는 뾰족한 꼭짓점이 8개 있어요.'],
    ['네모 종이를 대각선으로 한 번 자르면 어떤 모양이 2개 생길까요?', '✂️', ['세모', '네모', '동그라미'], '네모의 마주 보는 꼭짓점끼리 자르면 세모 2개가 생겨요.'],
    ['동그라미에는 꼭짓점이 몇 개 있을까요?', '⚪', ['0개', '1개', '4개'], '동그라미는 둥글둥글해서 뾰족한 곳이 하나도 없어요.'],
    ['물감을 묻혀 상자 바닥을 찍으면 어떤 모양이 나올까요?', '📦', ['네모', '동그라미', '세모'], '상자의 평평한 면은 네모라서 네모 모양이 찍혀요.'],
    ['물감을 묻혀 통조림 바닥을 찍으면 어떤 모양이 나올까요?', '🥫', ['동그라미', '네모', '세모'], '통조림 바닥은 둥글어서 동그라미 모양이 찍혀요.'],
    ['네모 종이를 반으로 접었다 펴면 작은 네모가 몇 개 생길까요?', '📄', ['2개', '3개', '4개'], '반으로 접으면 똑같은 작은 네모 2개로 나뉘어요.'],
  ];
  const solids = () => { const f = pick(SOLIDS); return Q('여러 가지 모양', f[0], f[1], f[2], f[3]); };

  /* ---------- 단계 5 (초2) ---------- */
  function cubeTwoRows() {
    const len = rnd(2, 3), back = Array.from({ length: len }, () => rnd(1, 3)), front = Array.from({ length: len }, () => (Math.random() < 0.6 ? 1 : 0));
    if (!front.some(Boolean)) front[rnd(0, len - 1)] = 1;
    const cells = [];
    back.forEach((h, x) => { for (let z = 0; z < h; z++) cells.push([x, 0, z]); });
    front.forEach((h, x) => { if (h) cells.push([x, 1, 0]); });
    const nb = back.reduce((a, b) => a + b, 0), nf = front.reduce((a, b) => a + b, 0), n = nb + nf;
    return Q('쌓기나무', '쌓기나무는 모두 몇 개일까요? (위에 놓인 쌓기나무 밑에는 받쳐 주는 쌓기나무가 있어요)', { svg: cubes(cells) }, numOpts(n),
      `뒷줄은 ${back.join(' + ')} = ${nb}개, 앞줄은 ${nf}개예요. 앞에 가려서 안 보이는 것도 세면 모두 ${n}개예요.`);
  }

  function triCount() {
    const k = rnd(1, 2), A = [150, 14], B = [24, 190], C = [276, 190];
    let body = `<polygon points="${A} ${B} ${C}" fill="#fff3d6" stroke="#2b2b3a" stroke-width="3" stroke-linejoin="round"/>`;
    for (let i = 1; i <= k; i++) { const x = B[0] + (C[0] - B[0]) * i / (k + 1) + rnd(-12, 12); body += `<line x1="${A[0]}" y1="${A[1]}" x2="${x.toFixed(0)}" y2="${B[1]}" stroke="#2b2b3a" stroke-width="3"/>`; }
    const n = (k + 1) * (k + 2) / 2;
    const exp = k === 1 ? '작은 삼각형 2개, 둘을 합친 큰 삼각형 1개 — 모두 3개예요.' : '작은 삼각형 3개, 2개를 합친 삼각형 2개, 3개를 합친 큰 삼각형 1개 — 모두 6개예요.';
    return Q('도형 세기', '크고 작은 삼각형은 모두 몇 개일까요?', { svg: svgWrap('0 0 300 204', body) }, numOpts(n), exp);
  }

  function rectCount() {
    const n = rnd(2, 4), s = 64, w = n * s;
    let body = `<rect x="4" y="4" width="${w}" height="${s}" fill="#e6efff" stroke="#2b2b3a" stroke-width="3"/>`;
    for (let i = 1; i < n; i++) body += `<line x1="${4 + i * s}" y1="4" x2="${4 + i * s}" y2="${4 + s}" stroke="#2b2b3a" stroke-width="3"/>`;
    const parts = []; for (let i = 1; i <= n; i++) parts.push(`${i}칸짜리 ${n - i + 1}개`);
    const t = n * (n + 1) / 2;
    return Q('도형 세기', '크고 작은 사각형은 모두 몇 개일까요?', { svg: svgWrap(`0 0 ${w + 8} ${s + 8}`, body) }, numOpts(t),
      `${parts.join(', ')} — 모두 ${t}개예요. 붙어 있는 칸을 합친 것도 사각형이에요.`);
  }

  function mirror() {
    const base = pick(SHAPES), col = pick(COLORS);
    const n = norm(base), s = 18, h = Math.max(...n.map((c) => c[0])) + 1, w = Math.max(...n.map((c) => c[1])) + 1;
    const oy = (100 - h * s) / 2, ox = 60 - w * s;
    const pic = n.map(([r, c]) => `<rect x="${ox + c * s}" y="${oy + r * s}" width="${s}" height="${s}" fill="${col}" stroke="#2b2b3a" stroke-width="2"/>`).join('')
      + '<rect x="74" y="8" width="8" height="84" rx="3" fill="#bfe3ff" stroke="#3d8bfd" stroke-width="2"/>';
    const { opts, optSvg } = picOpts([flipH(base), norm(base), rot(base, 2)].map((c) => poly(c, col)));
    return Q('거울', '오른쪽에 거울을 세웠어요. 거울에 비친 모양은 어느 것일까요?', { svg: svgWrap('0 0 100 100', pic, 'geo sm') }, opts,
      '거울에 비치면 왼쪽과 오른쪽이 바뀌어요. 위아래는 그대로예요.', optSvg);
  }

  function turn() {
    const base = pick(SHAPES), col = pick(COLORS);
    const { opts, optSvg } = picOpts([rot(base, 1), rot(base, 3), flipH(base)].map((c) => poly(c, col)));
    return Q('돌리기', '위의 모양을 시계 바늘이 도는 쪽으로 ¼바퀴 돌리면 어떤 모양이 될까요?', { svg: poly(base, col, '<text x="92" y="16" font-size="16" text-anchor="end">↻</text>') }, opts,
      '시계 바늘 쪽으로 ¼바퀴 돌리면 위쪽에 있던 부분이 오른쪽으로 가요.', optSvg);
  }

  /* 도형 성질 — 그림은 문제에 맞는 것만. 그림이 답을 알려 주는 문제(어떤 도형?)는 그림 없음 */
  const ST = 'stroke="#2b2b3a" stroke-width="2.5" stroke-linejoin="round"';
  const hexSvg = () => { const p = []; for (let i = 0; i < 6; i++) { const a = (i * 60 - 90) * Math.PI / 180; p.push(`${(50 + 42 * Math.cos(a)).toFixed(1)},${(50 + 42 * Math.sin(a)).toFixed(1)}`); }
    return svgWrap('0 0 100 100', `<polygon points="${p.join(' ')}" fill="${pick(COLORS)}" ${ST}/>`, 'geo sm'); };
  const squareSvg = () => svgWrap('0 0 100 100', `<rect x="16" y="16" width="68" height="68" fill="${pick(COLORS)}" ${ST}/>`, 'geo sm');
  const tangramSvg = () => { // 정사각형 하나를 일곱 조각으로 (삼각형 5 · 정사각형 1 · 평행사변형 1)
    const pieces = ['0,0 100,0 50,50', '0,0 50,50 0,100', '100,0 100,50 75,75 75,25', '50,50 75,25 75,75', '50,50 75,75 50,100 25,75', '0,100 25,75 50,100', '100,50 100,100 50,100'];
    return svgWrap('-4 -4 108 108', pieces.map((pt, i) => `<polygon points="${pt}" fill="${['#ff7a59', '#3d8bfd', '#20b26b', '#f5b400', '#9b5de5', '#ff9fb5', '#5ccfe6'][i]}" ${ST}/>`).join(''), 'geo sm'); };
  const twoTriSvg = () => svgWrap('0 0 200 100', `<polygon points="10,88 50,14 92,88" fill="${pick(COLORS)}" ${ST}/><polygon points="110,30 190,18 150,90" fill="${pick(COLORS)}" ${ST}/>`);
  const FIGS = [
    ['꼭짓점이 3개인 도형은 무엇일까요?', '', ['삼각형', '사각형', '원'], '꼭짓점과 변이 3개씩 있으면 삼각형이에요.'],
    ['변이 5개인 도형은 무엇일까요?', '', ['오각형', '사각형', '육각형'], '변이 5개면 오각형, 6개면 육각형이에요.'],
    ['육각형의 꼭짓점은 몇 개일까요?', hexSvg, ['6개', '5개', '8개'], '육각형은 변도 6개, 꼭짓점도 6개예요.'],
    ['곧은 선 없이 둥글게 생긴 도형은 무엇일까요?', '', ['원', '삼각형', '오각형'], '원은 곧은 선도 꼭짓점도 없어요.'],
    ['사각형의 변과 꼭짓점을 모두 더하면 몇 개일까요?', squareSvg, ['8개', '4개', '6개'], '변 4개 + 꼭짓점 4개 = 8개예요.'],
    ['칠교판 조각은 모두 몇 개일까요?', tangramSvg, ['7개', '5개', '6개'], '칠교판은 이름처럼 일곱(칠) 조각이에요.'],
    ['칠교판 조각 중에서 삼각형은 몇 개일까요?', tangramSvg, ['5개', '3개', '7개'], '칠교판은 삼각형 5개, 사각형 2개로 되어 있어요.'],
    ['삼각형 2개의 꼭짓점을 모두 세면 몇 개일까요?', twoTriSvg, ['6개', '3개', '5개'], '삼각형 하나에 꼭짓점이 3개니까 3 + 3 = 6개예요.'],
  ];
  const figs = () => { const f = pick(FIGS); return Q('도형', f[0], f[1] ? { svg: f[1]() } : '', f[2], f[3]); };

  window.QUIZ_GEO = {
    3: [shapeCount, () => polygon(4), position, () => sameShape(false), () => cubeRow(rnd(2, 3), 2)],
    4: [() => cubeRow(rnd(3, 4), 3), fold, solids, coord, () => sameShape(true), () => polygon(6)],
    5: [cubeTwoRows, triCount, rectCount, mirror, turn, figs],
  };
})();
