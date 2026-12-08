// 뽑기 규칙 (DOM 모름 → node tools/sim-gacha.js 로 시험). plan §5
(function () {
  const MBB = (window.MBB = window.MBB || {});

  const BALLS = {
    // tol = 집게 가운데와 볼 가운데가 이만큼 안이면 반드시 들림 (기계 단위, 볼 반지름 0.55)
    // slip = 들고 옮기다 미끄러질 확률 (무거운 볼만). 2026-12-05 사용자 결정: 확률 → 실력 + 보이는 이유. 마스터볼 15 → 40% (2026-12-08 사용자 결정)
    monster: { n: '몬스터볼', tol: 0.45, slip: 0, odds: [70, 25, 5, 0, 0], w: 1 },
    super: { n: '슈퍼볼', tol: 0.36, slip: 0.05, odds: [35, 45, 18, 2, 0], w: 2 },
    hyper: { n: '하이퍼볼', tol: 0.27, slip: 0.1, odds: [0, 35, 45, 17, 3], w: 3 },
    master: { n: '마스터볼', tol: 0.2, slip: 0.4, odds: [0, 0, 30, 45, 25], w: 4 },
  };
  const ORDER = ['monster', 'super', 'hyper', 'master'];
  // 기계 한 통 (3D 기계, 2026-12-05): 60개면 두 층 넘게 쌓여 바닥의 마스터볼이 덮인다
  const FULL = { monster: 37, super: 16, hyper: 5, master: 2 };
  const REFILL_BELOW = 20;
  const DIFF = { easy: 1.15, normal: 1, hard: 0.85 };
  const CANDY = [0, 3, 5, 8, 12, 20]; // 중복일 때 등급별 사탕 (더 받음)
  // 볼을 뽑으면 늘 받는 사탕 (2026-12-07 사용자 결정 — 퀴즈 → 뽑기를 자주 하게)
  const BALL_CANDY = { monster: 5, super: 6, hyper: 8, master: 10 }; // 2026-12-07 사용자 결정
  const SHARDS_FOR_GOLD = 5;
  const PRICE = 3;

  // 등급별 뽑기 후보 (리그 상대 전용 x 제외)
  let byGrade = null;
  function pools() {
    if (byGrade) return byGrade;
    byGrade = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const [id, m] of Object.entries(MBB.MONS)) if (!m.x) byGrade[m.g].push(Number(id));
    return byGrade;
  }

  function rollGrade(kind, rng) {
    const o = BALLS[kind].odds;
    let r = rng() * 100;
    let last = 1;
    for (let g = 0; g < 5; g++) {
      if (!o[g]) continue;
      last = g + 1;
      if ((r -= o[g]) < 0) return g + 1;
    }
    return last;
  }

  // 아직 도감에 없는 포켓몬은 2배 가중 (plan §5.4)
  function pickMon(grade, dex, rng) {
    const list = pools()[grade];
    let total = 0;
    const w = list.map((id) => (total += dex && dex[id] ? 1 : 2));
    const r = rng() * total;
    let i = 0;
    while (w[i] <= r) i++;
    return list[i];
  }

  function open(kind, dex, rng) {
    const grade = rollGrade(kind, rng);
    const id = pickMon(grade, dex, rng);
    const isNew = !(dex && dex[id]);
    return { kind, grade, id, isNew, candy: BALL_CANDY[kind] + (isNew ? 0 : CANDY[grade]), extra: isNew ? 0 : CANDY[grade] };
  }

  // 집게 판정 (확률 아님). dist = 집게 가운데와 볼 가운데 가로 거리
  // → { grip: 들리나, slip: 옮기다 미끄러질 확률, why: 'ok' | 'covered' | 'off' }
  //   위에 볼이 얹혀 있으면 못 든다 (먼저 걷어내기). 허용 오차 밖이면 빗나감. 황금 집게는 무조건.
  function judge({ kind, dist, covered, diff, gold }) {
    if (gold) return { grip: true, slip: 0, why: 'ok' };
    const b = BALLS[kind];
    const d = DIFF[diff] || 1;
    if (covered) return { grip: false, slip: 0, why: 'covered' };
    if (dist > b.tol * d) return { grip: false, slip: 0, why: 'off' };
    return { grip: true, slip: Math.min(1, b.slip / d), why: 'ok' };
  }
  const tolOf = (kind, diff) => BALLS[kind].tol * (DIFF[diff] || 1);

  // 기계에 남은 볼 종류 목록 → 새로 넣을 볼 (적으면 한 통 채움, 마스터볼은 기계에 최대 1개)
  // force: 채우기 버튼 (2026-12-07) — 적지 않아도 모자란 만큼 채움
  function refill(kinds, force) {
    if (!force && kinds.length >= REFILL_BELOW) return [];
    const add = [];
    for (const k of ORDER) {
      const have = kinds.filter((x) => x === k).length;
      for (let i = have; i < FULL[k]; i++) add.push(k);
    }
    return add;
  }

  // ---------- 레벨 돌림판 (2026-12-08 사용자 결정) ----------
  // 볼에서 나온 포켓몬의 레벨 = 가진 포켓몬 최고 레벨 + 돌림판 칸 (−20 −15 −10 −5 −4 −3 −2 −1 여덟 칸, 칸 크기 모두 같음 — 2026-12-08 −10~0 → −12~−2 → 지금). 마스터볼만 +1 칸 하나 더. 최소 Lv5
  // 이미 가진 포켓몬이면 지금보다 높게 나올 때만 올려 줌. 새 포켓몬은 기준에서 자기를 뺀다
  const WHEEL = [-20, -15, -10, -5, -4, -3, -2, -1], WHEEL_MIN = WHEEL[0], WHEEL_MAX = WHEEL[WHEEL.length - 1], LV_FLOOR = 5;
  const wheelOf = (kind) => (kind === 'master' ? [...WHEEL, 1] : [...WHEEL]);
  function wheelBase(S, id, isNew) {
    const lv = Object.entries(S.mons || {}).filter(([k]) => !(isNew && +k === +id)).map(([, m]) => m.lv || 5);
    return lv.length ? Math.max(...lv) : LV_FLOOR;
  }
  const wheelLv = (base, d) => Math.max(LV_FLOOR, Math.min(100, base + d));
  // → { wheel, base, idx(멈출 칸), d, lv, was(가진 레벨·새 포켓몬은 null), up(레벨이 바뀜) }
  function rollLv(S, id, kind, isNew, rng) {
    const wheel = wheelOf(kind), base = wheelBase(S, id, isNew);
    const idx = Math.floor(rng() * wheel.length), d = wheel[idx], lv = wheelLv(base, d);
    const was = isNew ? null : (S.mons[id] || {}).lv || null;
    return { wheel, base, idx, d, lv, was, up: was == null || lv > was };
  }

  MBB.Gacha = { BALLS, ORDER, FULL, CANDY, BALL_CANDY, SHARDS_FOR_GOLD, PRICE, REFILL_BELOW, rollGrade, pickMon, open, judge, tolOf, refill, pools, WHEEL, WHEEL_MIN, WHEEL_MAX, LV_FLOOR, wheelOf, wheelBase, wheelLv, rollLv };
})();
