// 퀴즈 규칙 — 퀴즈 앱(../quiz/js/app.js, README) 규칙을 그대로 옮김. DOM 모름 → node tools/test-quiz.js
// 문항: window.QUIZ.<과목> (../quiz/tools/export-quiz.js 가 만든 game/data/quiz/*.js, level = 단계 1~7)
// 레벨 테스트: 3단계부터 한 단계에 4문제, 3개 맞히면 위로·아니면 아래로 → 기준 단계(1~5)
// 아이 레벨: 레벨 1 = 기준, 2 = +1, 3 = +2. 10문제 중 8개 → 통과, 다음 레벨 열림. 틀린 문제는 20% 로 다시 (기준 이하 단계만)
// 코인 (2026-12-05 사용자 결정 — 코인이 많으면 학습에 나쁨): 문제마다 코인 없음, 판이 끝날 때만
//   10개 4 · 8~9개 3 · 6~7개 2 · 5개 이하 1, 레벨 처음 통과 +3, 코인 받는 판은 하루 3판까지 (그 뒤는 연습판)
// 스탬프: 맞히면 ⭐1, 틀렸던 문제를 다시 맞히면 ⭐1 더. 과목별로 쌓이고 30개마다 스탬프판 한 장 완성 (코인 아님)
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const SUBJ = {
    hangul: { n: '한글', ic: '가', c: '#ff7a59', old: 'kor' },
    math: { n: '수학', ic: '123', c: '#3d8bfd', old: 'math' },
    english: { n: '영어', ic: 'ABC', c: '#20b26b', old: 'eng' },
    science: { n: '과학', ic: '🔬', c: '#9b5de5', old: 'sci' },
  };
  const KEYS = Object.keys(SUBJ);
  const STAGES = [null,
    { n: '새싹', ic: '🌱', age: '5살' }, { n: '잎새', ic: '🌿', age: '6살' }, { n: '꽃봉오리', ic: '🌷', age: '7살' },
    { n: '꽃', ic: '🌸', age: '초1' }, { n: '열매', ic: '🍎', age: '초2' }, { n: '나무', ic: '🌳', age: '초3' }, { n: '숲', ic: '🌲', age: '초4' }];
  const ROUND = 10, CLEAR = 8, TEST_PER = 4, TEST_PASS = 3, TEST_START = 3, TEST_MAX = 5, MAX_STAGE = 7;
  const ROUND_COINS = (c) => (c >= 10 ? 4 : c >= 8 ? 3 : c >= 6 ? 2 : 1);
  const CLEAR_COINS = 3;
  // 🍬 사탕 (2026-12-06 사용자 요청): 코인 받는 판을 끝까지 풀면 8개 이상 2개, 그 밖 1개
  const ROUND_CANDY = (c) => (c >= 8 ? 2 : 1);
  const ROUNDS_PER_DAY = 10; // 2026-12-07 사용자 결정 (3 → 10)
  const BOARD = 30; // 스탬프판 한 장
  const BOARD_CANDY = 30; // 스탬프판 한 장 완성 = 🍬 30개 (2026-12-10 사용자 결정)

  const freshSubj = () => ({ base: null, tested: null, open: 1, cleared: {}, best: {}, c: 0, n: 0 });
  function state(S) {
    if (!S.quiz) {
      S.quiz = { subj: {}, streak: 0, seen: {}, wrong: [], day: '', dayRounds: 0, imported: false, stamps: {} };
      KEYS.forEach((k) => (S.quiz.subj[k] = freshSubj()));
    }
    KEYS.forEach((k) => (S.quiz.subj[k] = Object.assign(freshSubj(), S.quiz.subj[k])));
    S.quiz.stamps = S.quiz.stamps || {};
    S.quiz.cycle = S.quiz.cycle || []; // 이번 바퀴에 10문제를 끝낸 과목
    if (S.quiz.dayRounds == null) S.quiz.dayRounds = 0;
    return S.quiz;
  }
  // 따로 쓰던 퀴즈 앱(같은 사이트의 quiz/)의 레벨 테스트 결과를 한 번 가져온다
  function importOld(S, raw) {
    const Q = state(S);
    if (Q.imported || !raw) return false;
    Q.imported = true;
    try {
      const old = JSON.parse(raw);
      let got = false;
      for (const k of KEYS) {
        const o = old.subj && old.subj[SUBJ[k].old];
        if (o && o.base && !Q.subj[k].base) { Object.assign(Q.subj[k], { base: o.base, tested: o.tested, open: o.open || 1, cleared: o.cleared || {}, best: o.best || {} }); got = true; }
      }
      return got;
    } catch (e) { return false; }
  }

  const stageOf = (Q, k, lv) => Math.min(MAX_STAGE, Q.subj[k].base + lv - 1);
  const pool = (k, stage) => (window.QUIZ && window.QUIZ[k] ? window.QUIZ[k].filter((q) => q.level === stage) : []);

  // 📖 문해력 (2026-12-09 사용자 요청: 한글은 맞춤법보다 읽고 생각하는 문제를 더 자주) — 그 단계에 글 읽기 문제가 있으면
  //    한글 문제의 READ_SHARE 만큼은 글 읽기에서 낸다 (레벨 테스트는 골고루 — even)
  const READ_TAGS = new Set(['글 읽기']), READ_SHARE = 0.6;
  // 문제 하나: 덜 본 것부터. 보기는 섞는다 (그림 보기면 그림도 같이)
  function pick(Q, k, stage, rng, avoidId, even) {
    let list = pool(k, stage).filter((q) => q.id !== avoidId);
    if (!list.length) list = pool(k, Math.max(1, stage - 1));
    if (k === 'hangul' && !even) {
      const rd = list.filter((q) => READ_TAGS.has(q.tag));
      if (rd.length && rd.length < list.length) list = rng() < READ_SHARE ? rd : list.filter((q) => !READ_TAGS.has(q.tag));
    }
    const min = Math.min(...list.map((q) => Q.seen[q.id] || 0));
    const fresh = list.filter((q) => (Q.seen[q.id] || 0) === min);
    return shuffled(fresh[Math.floor(rng() * fresh.length)], rng, k);
  }
  function shuffled(q, rng, k) {
    const order = q.choices.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return {
      id: q.id, subj: k || q.id.split('-')[0], level: q.level, tag: q.tag, prompt: q.prompt, pic: q.pic, svg: q.svg, explain: q.explain,
      choices: order.map((i) => q.choices[i]),
      choiceSvg: q.choiceSvg ? order.map((i) => q.choiceSvg[i]) : null,
      answer: order.indexOf(q.answer),
    };
  }
  function question(Q, k, stage, rng, avoidId, even) {
    const reviews = Q.wrong.filter((w) => w.subj === k && w.level <= stage && w.id !== avoidId);
    if (reviews.length && rng() < 0.2) {
      const w = reviews[Math.floor(rng() * reviews.length)];
      const src = (window.QUIZ[k] || []).find((q) => q.id === w.id);
      if (src) return Object.assign(shuffled(src, rng, k), { review: true });
    }
    return pick(Q, k, stage, rng, avoidId, even);
  }

  // ---------- 레벨 테스트 (계단) ----------
  const newStair = (start = TEST_START) => ({ stage: start, passed: [], failed: [], block: [], asked: 0 });
  // 한 문제 답 → { done: false } 또는 { done: true, place }
  function stairAnswer(st, ok) {
    st.block.push(ok); st.asked++;
    if (st.block.length < TEST_PER) return { done: false };
    const c = st.block.filter(Boolean).length;
    st.block = [];
    if (c >= TEST_PASS) {
      st.passed.push(st.stage);
      if (st.stage >= TEST_MAX || st.failed.includes(st.stage + 1)) return { done: true, place: st.stage };
      st.stage++;
    } else {
      st.failed.push(st.stage);
      if (st.stage <= 1) return { done: true, place: 1 };
      if (st.passed.includes(st.stage - 1)) return { done: true, place: st.stage - 1 };
      st.stage--;
    }
    return { done: false };
  }
  function place(Q, k, stage, today) {
    Object.assign(Q.subj[k], { base: stage, tested: today, open: 1, cleared: {}, best: {} });
  }

  // ---------- 답하기 (퀴즈 판) ----------
  // → { ok, stamps } 코인은 없다 (판이 끝날 때 roundEnd). 틀렸던 문제를 다시 맞히면 스탬프 하나 더
  function answer(Q, q, i) {
    const ok = i === q.answer;
    const sb = Q.subj[q.subj];
    sb.n++; if (ok) sb.c++;
    Q.seen[q.id] = (Q.seen[q.id] || 0) + 1;
    const wasWrong = Q.wrong.some((w) => w.id === q.id);
    Q.wrong = Q.wrong.filter((w) => w.id !== q.id);
    if (!ok) { Q.wrong.push({ id: q.id, subj: q.subj, level: q.level }); if (Q.wrong.length > 60) Q.wrong.shift(); }
    Q.streak = ok ? Q.streak + 1 : 0;
    const stamps = ok ? (wasWrong ? 2 : 1) : 0;
    Q.stamps[q.subj] = (Q.stamps[q.subj] || 0) + stamps;
    return { ok, stamps, review: ok && wasWrong };
  }
  // 오늘 코인 받는 판이 남았나 (perDay 0 = 제한 없음)
  function roundsLeft(Q, perDay, today) {
    if (Q.day !== today) { Q.day = today; Q.dayRounds = 0; }
    return perDay ? Math.max(0, perDay - Q.dayRounds) : Infinity;
  }
  // 한 판 끝 → { coins, roundCoins, candy, cleared, opened, all3, practice }
  // 10문제를 다 풀어야 코인. 레벨 통과는 과목 하나·레벨 하나 판에서만
  function roundEnd(Q, k, lv, correct, total, perDay, today) {
    const res = { coins: 0, roundCoins: 0, candy: 0, cleared: false, opened: null, all3: false, practice: false };
    if (total < ROUND) return res;
    if (roundsLeft(Q, perDay, today) > 0) {
      Q.dayRounds++;
      res.roundCoins = ROUND_COINS(correct);
      res.coins = res.roundCoins;
      res.candy = ROUND_CANDY(correct);
    } else res.practice = true;
    markRound(Q, k);
    if (k && lv) {
      const sb = Q.subj[k];
      sb.best[lv] = Math.max(sb.best[lv] || 0, correct);
      if (correct >= CLEAR && !sb.cleared[lv]) {
        sb.cleared[lv] = today;
        res.cleared = true;
        res.coins += CLEAR_COINS; // 레벨 통과는 연습판이어도 준다 (한 번뿐)
        if (lv < 3) { sb.open = Math.max(sb.open, lv + 1); res.opened = lv + 1; } else res.all3 = true;
      }
    }
    return res;
  }
  // 돌아가며 하기 (2026-12-06 사용자 결정): 한 과목을 끝까지 풀면 나머지 과목을 한 번씩 해야 다시 열림
  const locked = (Q, k, on = true) => on && Q.cycle.includes(k);
  function markRound(Q, k) {
    if (!k || Q.cycle.includes(k)) return;
    Q.cycle.push(k);
    if (KEYS.every((x) => Q.cycle.includes(x))) Q.cycle = []; // 네 과목 다 했으면 새 바퀴
  }

  // 스탬프판: 과목별 → { total, boards(완성한 장), cur(지금 장에 찍힌 수) }
  function board(Q, k) {
    const t = Q.stamps[k] || 0;
    return { total: t, boards: Math.floor(t / BOARD), cur: t % BOARD };
  }

  // 🍬 다 채운 스탬프판 사탕 주기: 과목마다 몇 장째까지 줬는지 Q.paid 에 적어 두고, 새로 완성한 장마다 BOARD_CANDY.
  //    (이 규칙이 생기기 전에 완성한 장도 한 번 받는다) → [{ k, boards, candy }]
  function payBoards(S) {
    const Q = state(S), got = [];
    Q.paid = Q.paid || {};
    for (const k of KEYS) {
      const b = Math.floor((Q.stamps[k] || 0) / BOARD), p = Q.paid[k] || 0;
      if (b > p) { const candy = (b - p) * BOARD_CANDY; S.candy = (S.candy || 0) + candy; Q.paid[k] = b; got.push({ k, boards: b - p, candy }); }
    }
    return got;
  }

  MBB.Quiz = { BOARD_CANDY, payBoards, READ_SHARE, READ_TAGS, SUBJ, KEYS, STAGES, ROUND, CLEAR, TEST_START, MAX_STAGE, ROUND_COINS, ROUND_CANDY, CLEAR_COINS, ROUNDS_PER_DAY, BOARD, state, importOld, stageOf, question, newStair, stairAnswer, place, answer, roundsLeft, roundEnd, board, pool, locked, markRound };
})();
