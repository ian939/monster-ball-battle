// 뽑기 규칙 (DOM 모름 → node tools/sim-gacha.js 로 시험). plan §5
(function () {
  const MBB = (window.MBB = window.MBB || {});

  const BALLS = {
    monster: { n: '몬스터볼', grip: 0.9, slip: 0.05, odds: [70, 25, 5, 0, 0], w: 1 },
    super: { n: '슈퍼볼', grip: 0.8, slip: 0.1, odds: [35, 45, 18, 2, 0], w: 2 },
    hyper: { n: '하이퍼볼', grip: 0.65, slip: 0.15, odds: [0, 35, 45, 17, 3], w: 3 },
    master: { n: '마스터볼', grip: 0.5, slip: 0.2, odds: [0, 0, 30, 45, 25], w: 4 },
  };
  const ORDER = ['monster', 'super', 'hyper', 'master'];
  // 기계 한 통 (3D 기계, 2026-12-05): 60개면 두 층 넘게 쌓여 바닥의 마스터볼이 덮인다
  const FULL = { monster: 37, super: 16, hyper: 5, master: 2 };
  const REFILL_BELOW = 20;
  const DIFF = { easy: 1.15, normal: 1, hard: 0.85 };
  const CANDY = [0, 3, 5, 8, 12, 20]; // 중복일 때 등급별 사탕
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
    return { kind, grade, id, isNew, candy: isNew ? 0 : CANDY[grade] };
  }

  // 집게 판정. dx = 집게 중심과 볼 중심 거리, halfW = 집게 반폭 (plan §5.3)
  function chance({ kind, dx, halfW, covered, diff, gold }) {
    if (gold) return { grip: 1, slip: 0 };
    const b = BALLS[kind];
    const center = 1 - Math.min(1, Math.abs(dx) / halfW) * 0.6;
    const d = DIFF[diff] || 1;
    return {
      grip: Math.max(0, Math.min(0.98, b.grip * center * (covered ? 0.5 : 1) * d)),
      slip: Math.max(0, Math.min(1, b.slip / d)),
    };
  }

  // 기계에 남은 볼 종류 목록 → 새로 넣을 볼 (적으면 한 통 채움, 마스터볼은 기계에 최대 1개)
  function refill(kinds) {
    if (kinds.length >= REFILL_BELOW) return [];
    const add = [];
    for (const k of ORDER) {
      const have = kinds.filter((x) => x === k).length;
      for (let i = have; i < FULL[k]; i++) add.push(k);
    }
    return add;
  }

  MBB.Gacha = { BALLS, ORDER, FULL, CANDY, SHARDS_FOR_GOLD, PRICE, REFILL_BELOW, rollGrade, pickMon, open, chance, refill, pools };
})();
