// 영어 충전 배틀 (2026-12-08 사용자 결정). DOM 모름 → node tools/test-charge.js
// 기술 카드를 고르면 충전: 영어 단어 문제를 계속 풀고, 맞힐 때마다 위력이 오른다. 아무 때나 🚀 발사,
// 틀리면 지금까지 모은 위력으로 바로 발사 (C-1), 8개 다 맞히면 자동 발사.
// 기술마다 크는 방식이 다르다 (PokeAPI PP): PP 25↑ ⚡순발형 · 15~20 ⚖️균형형 · 10↓ 🌱대기만성형. 거다이맥스는 오르는 폭 2배
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const MAX_Q = 8;

  const KIND = {
    quick: { ic: '⚡', n: '순발형', d: '처음 몇 문제에 확 세져요' },
    even: { ic: '⚖️', n: '균형형', d: '맞힐수록 고르게 세져요' },
    slow: { ic: '🌱', n: '대기만성형', d: '처음엔 조금씩, 많이 맞히면 제일 세요' },
  };
  const kindOf = (mid) => { const pp = (MBB.MOVE_PP && MBB.MOVE_PP[mid]) || 20; return pp >= 25 ? 'quick' : pp <= 10 ? 'slow' : 'even'; };

  // k 개 맞혔을 때 위력 = 원래 위력 + 맞힌 만큼 더하기 (2026-12-08 사용자 결정: 낮은 데서 시작하면 아이가 어려워함)
  // ⚡ 처음 3개 +20%씩 그 뒤 +5% (8개 1.85배) · ⚖️ +12%씩 (1.96배) · 🌱 갈수록 많이 (+1·+2·+3… × P/30, 2.2배)
  // o: gmax(오르는 폭 2배), boost(👊 1.5 · 🪨 0.7 — 오르는 폭에 곱함)
  function power(mid, k, o = {}) {
    const P = MBB.MOVES[mid].p, kind = kindOf(mid), g = (o.gmax ? 2 : 1) * (o.boost || 1);
    let add;
    if (kind === 'quick') add = 0.2 * P * Math.min(k, 3) + 0.05 * P * Math.max(0, k - 3);
    else if (kind === 'even') add = 0.12 * P * k;
    else add = (P / 30) * (k * (k + 1)) / 2;
    return Math.round(P + add * g);
  }
  const mult = (mid, k, o) => power(mid, k, o) / MBB.MOVES[mid].p;
  const curve = (mid, o) => Array.from({ length: MAX_Q + 1 }, (_, k) => power(mid, k, o));
  const gaugeGain = (k) => (k >= 6 ? 2 : k >= 3 ? 1 : 0); // 거다이맥스 게이지

  // ---------- 단어 문제 ----------
  // 영어 실력 단계(퀴즈 실력 알아보기, 1~7) → 단어 레벨 1 영유 · 2 초1 · 3 초2
  // 단어 레벨: 부모 모드 ③에서 고름 (기본 Lv1, 2026-12-08). 충전의 마지막(8번째) 문제는 한 단계 위 레벨 = 도전 문제
  const challengeLv = (lv) => Math.min(3, lv + 1);
  const lvFromStage = (stage) => (!stage ? 1 : stage <= 3 ? 1 : stage === 4 ? 2 : 3);
  function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // o: recent(최근 낸 단어 id), miss(틀렸던 단어 id), noPic(🌙 그림 문제 없음), n(보기 수), exact(그 레벨 단어만 — 도전 문제)
  function question(lv, rng, o = {}) {
    const all = (MBB.WORDS || []).filter((w) => (o.exact ? w.lv === lv : w.lv <= lv));
    const recent = o.recent || [];
    const fresh = all.filter((w) => !recent.includes(w.id));
    const miss = (o.miss || []).map((id) => all.find((x) => x.id === id)).filter((x) => x && !recent.includes(x.id));
    let w;
    if (miss.length && rng() < 0.35) w = miss[Math.floor(rng() * miss.length)]; // 틀렸던 단어 다시
    else {
      const mine = fresh.filter((x) => x.lv === lv);
      const src = mine.length && rng() < 0.6 ? mine : fresh.length ? fresh : all;
      w = src[Math.floor(rng() * src.length)];
    }
    const types = [w.emo && !o.noPic ? 'pic' : null, 'listen', 'meaning'].filter(Boolean);
    const type = types[Math.floor(rng() * types.length)];
    const n = o.n || 3;
    // 보기: 같은 뜻·같은 그림은 빼고 (답이 둘이 되지 않게), 같은 주제부터
    const ok = (x) => x.id !== w.id && x.ko !== w.ko && (!w.emo || x.emo !== w.emo);
    const cand = [...shuffle(all.filter((x) => ok(x) && x.topic === w.topic), rng), ...shuffle(all.filter((x) => ok(x) && x.topic !== w.topic), rng)];
    const picks = [];
    for (const x of cand) {
      if (picks.length >= n - 1) break;
      if (picks.some((p) => p.ko === x.ko || p.en === x.en || (x.emo && p.emo === x.emo))) continue;
      picks.push(x);
    }
    const choices = shuffle([w, ...picks], rng);
    return { w, type, choices, answer: choices.indexOf(w) };
  }

  // ---------- 충전 ----------
  // forgive: 🌿 처음 한 번 틀려도 봐줌
  const newCharge = (mid, o = {}) => ({ mid, k: 0, wrong: 0, done: false, forgive: o.forgive ? 1 : 0 });
  // → 'up' | 'full'(8개 다) | 'forgiven' | 'fire'(틀려서 발사)
  function answer(st, correct) {
    if (st.done) return 'fire';
    if (correct) { st.k++; if (st.k >= MAX_Q) { st.done = true; return 'full'; } return 'up'; }
    st.wrong++;
    if (st.forgive) { st.forgive--; return 'forgiven'; }
    st.done = true;
    return 'fire';
  }

  MBB.Charge = { MAX_Q, KIND, challengeLv, kindOf, power, mult, curve, gaugeGain, lvFromStage, question, newCharge, answer, shuffle };
})();
