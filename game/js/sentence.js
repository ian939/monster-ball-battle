// 문장 배틀 (2026-12-07 사용자 결정): 공격하는 포켓몬의 도감 문장을 어절 칩으로 섞고, 순서대로 놓으면 공격. DOM 모름 → node tools/test-sentence.js
// - 위력 → 길이: ≤50 3어절 · ≤80 4 · ≤110 5 · 그 이상 6 (그 길이 문장이 없으면 가까운 길이)
// - 어순 자유: 서술어(끝 어절)는 끝 칸에 미리 놓는다. 조사(을·를·에서·와…)로 끝나는 덩어리끼리는 순서를 바꿔도 정답,
//   그 밖의 어절(꾸미는 말·은/는 등)은 뒷말과 한 덩어리. 서술어 바로 앞의 덩어리(조사로 안 끝남)는 자리 고정
// - 위력 판정은 MBB.Spell.judge 를 같이 쓴다 (빠르면 최대 1.5, 느려도 0.8, 틀리면 반)
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const FREE = /(을|를|에|에서|에게|와|과|으로|로|이|가|도|만|처럼|부터|까지|보다|하고|에는|에도|으로도|에서는|와는)$/;
  const bare = (w) => w.replace(/[.!,]+$/, '');
  const free = (w) => FREE.test(bare(w));


  // 문장 → { text, words, pred, head, units, tail } (head: 이음말까지 고정, units: 자유롭게 움직이는 덩어리들, tail: 서술어 앞 고정 덩어리)
  // 이음말(~면·~고·~서·~여·~지만…)로 끝나는 어절: 거기까지는 한 마디라 원문 순서로 고정
  const JOIN = /(면|고|서|며|여|니|지만|도록|려고|러|아|어|해|져|워|나|자|는데|지|게)$/;
  const joins = (w) => !free(w) && JOIN.test(bare(w));
  function parse(text) {
    const words = text.split(' ');
    const pred = words.length - 1;
    const units = [];
    let start = 0;
    for (let i = pred - 1; i >= 0; i--) if (joins(words[i])) { start = i + 1; break; }
    const head = Array.from({ length: start }, (_, i) => i); // 고정된 앞마디
    let cur = [];
    for (let i = start; i < pred; i++) {
      cur.push(i);
      if (free(words[i])) { units.push(cur); cur = []; }
    }
    return { text, words, pred, head, units, tail: cur };
  }
  function perms(a) {
    if (a.length <= 1) return [a.slice()];
    const out = [];
    a.forEach((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).forEach((p) => out.push([x, ...p])));
    return out;
  }
  // 정답이 되는 순서들 (서술어 앞까지, 어절 글 배열)
  function orders(P) {
    const seen = new Set(), out = [];
    for (const p of perms(P.units)) {
      const seq = [...P.head, ...p.flat(), ...P.tail].map((i) => P.words[i]);
      const k = seq.join(' ');
      if (!seen.has(k)) { seen.add(k); out.push(seq); }
    }
    return out;
  }

  // ---------- 고르기 ----------
  const lenFor = (power) => (power <= 50 ? 3 : power <= 80 ? 4 : power <= 110 ? 5 : 6);
  // 포켓몬 id 의 n 어절 문장 (없으면 가까운 길이). avoid: 이번 배틀에 쓴 문장
  function pick(id, n, rng, avoid = []) {
    const S = (MBB.SENT && MBB.SENT[id]) || {};
    const tries = [n, n - 1, n + 1, n - 2, n + 2, n - 3, n + 3].filter((x) => x >= 3 && x <= 6);
    for (const m of tries) {
      const list = (S[m] || []).map((t, k) => ({ text: t, n: m, k }));
      if (!list.length) continue;
      const fresh = list.filter((s) => !avoid.includes(s.text));
      const c = (fresh.length ? fresh : list)[Math.floor(rng() * (fresh.length ? fresh : list).length)];
      return { ...c, id, audio: `assets/voice/sent/${id}-${c.n}-${c.k}.mp3`, P: parse(c.text) };
    }
    const t = `${MBB.MONS[id].n} 포켓몬이 공격한다.`;
    return { text: t, n: 3, k: 0, id, audio: null, P: parse(t) };
  }
  // 헷갈리는 가짜 칩 (🎀 포플러): 조사를 바꾼 어절
  const SWAP = [['에서', '에'], ['에게', '에'], ['으로', '을'], ['을', '이'], ['를', '가'], ['이', '을'], ['가', '를'], ['와', '로'], ['과', '으로'], ['로', '와'], ['도', '만'], ['은', '이'], ['는', '가'], ['에', '에서']];
  function fake(P, rng) {
    const cand = [];
    P.words.slice(0, P.pred).forEach((w) => {
      const b = bare(w);
      for (const [a, z] of SWAP) if (b.endsWith(a) && b.length > a.length) { cand.push(b.slice(0, -a.length) + z); break; }
    });
    const ok = cand.filter((c) => !P.words.includes(c));
    return ok.length ? ok[Math.floor(rng() * ok.length)] : null;
  }

  // ---------- 놓기 ----------
  const newInput = (P) => ({ P, ords: orders(P), placed: [], mistakes: 0, miss: 0 });
  const nextOf = (st) => [...new Set(st.ords.filter((o) => st.placed.every((w, i) => o[i] === w)).map((o) => o[st.placed.length]).filter(Boolean))];
  // → 'ok' | 'bad' | 'done'
  function press(st, w) {
    if (!nextOf(st).includes(w)) { st.mistakes++; st.miss++; return 'bad'; }
    st.placed.push(w);
    st.miss = 0;
    return st.placed.length >= st.P.pred ? 'done' : 'ok';
  }
  const reset = (st) => { st.placed = []; st.miss = 0; };

  // 기본 시간: 어절 하나에 2.4초 (체육관 1~4관 기준, 뒤로 갈수록 짧게)
  const baseSec = (n, stage, mul = 1) => (2 + 2.4 * ((MBB.Spell.PER[stage] || 1.4) / 1.4) * n) * mul;

  MBB.Sent = { FREE, parse, orders, lenFor, pick, fake, newInput, nextOf, press, reset, baseSec };
})();
