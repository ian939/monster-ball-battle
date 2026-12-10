// 경험치·레벨·기술·진화 (plan §8). 포켓몬 하나 = { lv, exp, noEvo? }
(function () {
  const MBB = (window.MBB = window.MBB || {});

  const MAX_LV = 100;
  // 다음 레벨까지 필요한 경험치. 한 판 경험치 ≈ 상대 평균 레벨 × 30 (battle.expShares)
  // → 비슷한 레벨끼리면 Lv5 에선 한 판에 약 2.4 레벨, Lv40 에선 1, Lv60 에선 0.75. 낮으면 빨리 따라잡는다.
  // expFor 10 이면 늘 관장보다 5레벨 낮게 도착해서 20 으로 (sim-battle.js 로 맞춤, 2026-12-05)
  const need = (lv) => Math.round(lv * (10 + lv * 0.5));
  const expFor = (enemyLv) => 20 * enemyLv;
  const CANDY_EXP = 60; // 2026-12-10: 40 → 60 (Lv40 에서 사탕 20개 = 1레벨, need(40)=1200)

  // 그 레벨에서 쓸 수 있는 기술 id
  const movesAt = (id, lv) => MBB.MONS[id].mv.filter(([, at]) => lv >= at).map(([m]) => m);

  // 경험치 더하기 → 오른 레벨·새 기술
  function addExp(id, mon, amount) {
    const before = movesAt(id, mon.lv);
    const fromLv = mon.lv;
    mon.exp += Math.round(amount);
    while (mon.lv < MAX_LV && mon.exp >= need(mon.lv)) { mon.exp -= need(mon.lv); mon.lv++; }
    if (mon.lv >= MAX_LV) mon.exp = 0;
    const newMoves = movesAt(id, mon.lv).filter((m) => !before.includes(m));
    return { fromLv, toLv: mon.lv, up: mon.lv - fromLv, newMoves };
  }

  // 지금 진화할 수 있는 갈래들 (안 하겠다고 한 레벨이면 다음 레벨까지 안 물어봄)
  function evoOptions(id, mon) {
    const ev = MBB.MONS[id].ev || [];
    if (mon.noEvo === mon.lv) return [];
    return ev.filter((e) => mon.lv >= e.lv && MBB.MONS[e.to]);
  }

  // 진화: S.mons / S.team / S.dex 를 고친다. 이미 그 포켓몬이 있으면 높은 레벨을 남기고 사탕으로 보상
  function evolve(S, fromId, toId) {
    const mon = S.mons[fromId];
    delete S.mons[fromId];
    let candy = 0;
    if (S.mons[toId]) {
      const other = S.mons[toId];
      if (mon.lv > other.lv) S.mons[toId] = { lv: mon.lv, exp: mon.exp };
      candy = 5;
      S.candy += candy;
      S.team = S.team.filter((x) => x !== fromId || !S.team.includes(toId));
    } else {
      S.mons[toId] = { lv: mon.lv, exp: mon.exp };
    }
    S.team = S.team.map((x) => (x === fromId ? toId : x));
    S.team = S.team.filter((x, i) => S.team.indexOf(x) === i);
    if (!S.dex[toId]) S.dex[toId] = { first: MBB.Store ? MBB.Store.today() : '', n: 1 };
    return { candy };
  }

  function feedCandy(S, id, n) {
    n = Math.min(n, S.candy);
    if (n <= 0 || !S.mons[id]) return null;
    S.candy -= n;
    return addExp(id, S.mons[id], n * CANDY_EXP);
  }

  MBB.Growth = { MAX_LV, need, expFor, CANDY_EXP, movesAt, addExp, evoOptions, evolve, feedCandy };
})();
