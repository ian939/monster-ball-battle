// 글자 배틀 (2026-12-06 사용자 결정 — 화살표 배틀 대신). DOM 모름 → node tools/test-spell.js
// 기술 이름을 한 글자씩 눌러 쓰면 그 기술이 나간다. plan §6.2·6.3
// - 배운 기술 글자를 모두 한 판에 섞고(10~20칸, 매번 새로) 헷갈리는 가짜 글자를 섞는다. 기술 이름·특징은 카드로 보임
// - 위력 = min(속도 배수, 힌트 상한) × (틀렸으면 0.5)
(function () {
  const MBB = (window.MBB = window.MBB || {});

  // ---------- 낱말 ----------
  const DIG = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  function numKo(n) { // 0~99 → 소리대로
    const t = Math.floor(n / 10), o = n % 10;
    return (t ? (t > 1 ? DIG[t] : '') + '십' : '') + DIG[o] || '영';
  }
  const HAN = /[가-힣]/;
  const cache = {};
  // 기술 → 글자 배열 (숫자는 소리대로: 10만볼트 → 십만볼트)
  function word(mid) {
    if (cache[mid]) return cache[mid];
    const n = MBB.MOVES[mid].n.replace(/\d+/g, (d) => numKo(+d));
    return (cache[mid] = [...n].filter((c) => HAN.test(c)));
  }

  // ---------- 헷갈리는 글자 ----------
  const split = (s) => { const c = s.charCodeAt(0) - 0xac00; return [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28]; };
  const join = (a, b, c) => String.fromCharCode(0xac00 + a * 588 + b * 28 + c);
  // 비슷한 것끼리 (번호: 초성 19 · 중성 21 · 종성 28)
  const CHO = [[0, 1, 15], [3, 4, 16], [7, 8, 17], [9, 10], [12, 13, 14], [2, 5], [6, 7], [11, 18]];
  const JUNG = [[0, 4], [1, 5], [8, 13], [4, 8], [13, 18], [2, 6], [12, 17], [18, 20], [11, 10, 15], [19, 18], [0, 1]];
  const JONG = [[0, 4], [0, 21], [0, 8], [0, 16], [0, 1], [0, 17], [1, 2, 24], [4, 21], [16, 21], [7, 19, 22, 23, 25], [17, 26], [1, 21], [4, 8]];
  const near = (groups, x) => [...new Set(groups.filter((g) => g.includes(x)).flat())].filter((y) => y !== x);
  let SYL = null; // 기술 이름에 나오는 글자 모두 (가짜 글자는 여기서만 — 소리 파일이 있게)
  function syllables() {
    if (SYL) return SYL;
    const ids = new Set();
    for (const m of Object.values(MBB.MONS)) for (const [mid] of m.mv || []) ids.add(mid);
    SYL = new Set([...ids].flatMap((mid) => word(mid)));
    return SYL;
  }
  // s 와 헷갈리는 글자들 (받침 바꾸기 먼저)
  function confusable(s) {
    const [a, b, c] = split(s);
    const out = [...near(JONG, c).map((x) => join(a, b, x)), ...near(JUNG, b).map((x) => join(a, x, c)), ...near(CHO, a).map((x) => join(x, b, c))];
    return out.filter((x) => syllables().has(x));
  }
  // 낱말에 섞을 가짜 글자 n개 (그 낱말에 없는 글자)
  function fakes(w, n, rng) {
    const own = new Set(w);
    const pool = [...new Set(w.flatMap(confusable))].filter((x) => !own.has(x));
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    const all = [...syllables()].filter((x) => !own.has(x) && !out.includes(x));
    while (out.length < n && all.length) out.push(all.splice(Math.floor(rng() * all.length), 1)[0]);
    return out;
  }
  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // 섞되 원래 순서 그대로는 피한다 (그냥 왼쪽부터 누르면 되니까)
  function scramble(tiles, rng) {
    const key = (t) => t.map((x) => x.s).join('');
    const orig = tiles.filter((t) => t.real).map((t) => t.s).join('');
    for (let k = 0; k < 8; k++) {
      shuffle(tiles, rng);
      if (key(tiles.filter((t) => t.real)) !== orig || tiles.filter((t) => t.real).length < 2) break;
    }
    return tiles;
  }

  // ---------- 글자 판 (2026-12-06 사용자 결정: 모든 기술 글자를 한 판에 섞기) ----------
  // words: [글자 배열] 배운 기술들. 같은 글자는 한 낱말 안에서 필요한 만큼만 (한 번에 한 기술만 쓰니까)
  // 가짜 글자로 min~max 칸을 맞춘다. 매번 새로 섞는다
  function pool(words, nFake, rng, min = 10, max = 20) {
    const need = {};
    for (const w of words) { const c = {}; w.forEach((x) => (c[x] = (c[x] || 0) + 1)); for (const x in c) need[x] = Math.max(need[x] || 0, c[x]); }
    const tiles = [];
    for (const x in need) for (let i = 0; i < need[x]; i++) tiles.push({ s: x, real: true });
    const nf = Math.max(0, Math.min(Math.max(nFake, min - tiles.length), max - tiles.length));
    fakes(Object.keys(need), nf, rng).forEach((x) => tiles.push({ s: x, real: false }));
    return shuffle(tiles, rng);
  }

  // ---------- 쓰기 (누를 때마다) ----------
  // words: [{ mid, word }] 배운 기술들
  const newInput = (words) => ({ words, typed: [], mistakes: 0, miss: 0 });
  const cands = (st) => st.words.filter((w) => st.typed.every((s, i) => w.word[i] === s));
  const nextOf = (st) => [...new Set(cands(st).map((w) => w.word[st.typed.length]).filter(Boolean))];
  // → 'ok' | 'bad' | { done: mid }
  function press(st, s) {
    if (!nextOf(st).includes(s)) { st.mistakes++; st.miss++; return 'bad'; }
    st.typed.push(s);
    st.miss = 0;
    const full = cands(st).find((w) => w.word.length === st.typed.length);
    return full ? { done: full.mid } : 'ok';
  }
  const reset = (st) => { st.typed = []; st.miss = 0; };

  // ---------- 위력 ----------
  const PER = { gymA: 1.4, gymB: 1.2, league: 1.0, master: 0.9 };
  const baseSec = (n, stage, mul = 1) => (2 + (PER[stage] || 1.4) * n) * mul;
  // sec 걸린 시간, base 기본 시간, hint 0 없음 · 1 첫 글자 · 2 이름, top 빠를 때 최대(👊 1.8), free 힌트 상한 없음(🌿)
  function speedMult(sec, base, top = 1.5) {
    const r = sec / base;
    if (r <= 0.5) return top;
    if (r <= 1) return 1 + (top - 1) * ((1 - r) / 0.5);
    return Math.max(0.8, 1 - 0.2 * (r - 1));
  }
  const CAP = [Infinity, 1.2, 1];
  function judge({ sec, base, mistakes = 0, hint = 0, top = 1.5, free = false }) {
    const sp = speedMult(sec, base, top);
    const cap = free ? Infinity : CAP[hint];
    const mult = Math.min(sp, cap) * (mistakes ? 0.5 : 1);
    const perfect = !mistakes;
    return { mult: +mult.toFixed(3), speed: +sp.toFixed(3), perfect, fast: sec / base <= 0.5, hint, gauge: perfect ? (hint ? 1 : 2) : 0 };
  }
  const finisher = (mistakes) => (mistakes ? 1 : 2);

  // 숙련도: 힌트 없이 안 틀리고 3·10·25번 → ✦1·2·3
  const stars = (n) => (n >= 25 ? 3 : n >= 10 ? 2 : n >= 3 ? 1 : 0);

  // 상대의 "입력" (예전 화살표 모델 그대로 — 기술이 셀수록 칸이 많다)
  const enemyLen = (power) => (power <= 50 ? 3 : power <= 80 ? 4 : power <= 110 ? 5 : 6);
  function simulate(len, acc, rng) {
    let c = 0;
    for (let i = 0; i < len; i++) if (rng() < acc) c++;
    return c === len ? 1.2 : Math.max(0.2, c / len);
  }

  MBB.Spell = { word, numKo, split, join, confusable, fakes, syllables, scramble, shuffle, pool, newInput, cands, nextOf, press, reset, PER, baseSec, speedMult, judge, finisher, stars, enemyLen, simulate };
})();
