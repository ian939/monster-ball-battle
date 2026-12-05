// 배틀 규칙 (plan §6.4~6.6). DOM 모름 → node tools/test-battle.js, sim-battle.js
// 한 차례 = turn(B, 행동) → 일어난 일 목록(events). 화면은 events 를 차례로 연출만 한다.
(function () {
  const MBB = (window.MBB = window.MBB || {});

  function stats(id, lv, hpMul = 1) {
    const b = MBB.MONS[id].s;
    const o = (i) => Math.floor((b[i] * 2 * lv) / 100) + 5;
    return {
      hp: Math.floor((Math.floor((b[0] * 2 * lv) / 100) + lv + 10) * hpMul),
      atk: o(1), def: o(2), spa: o(3), spd: o(4), spe: o(5),
    };
  }
  // hp 를 주면 그 HP 로 시작 (포켓몬 센터: 배틀이 끝나도 HP 유지)
  function makeMon({ id, lv, hpMul = 1, hp }) {
    const st = stats(id, lv, hpMul);
    return { id, lv, st, hp: hp != null ? Math.max(1, Math.min(st.hp, hp)) : st.hp, max: st.hp, big: hpMul > 1 };
  }

  const eff = (moveId, defId) => MBB.typeMult(MBB.MOVES[moveId].t, MBB.MONS[defId].t);

  // 피해 (난수 0.9~1.0). mult = 화살표 배수
  function damage(att, def, moveId, mult, rng) {
    const mv = MBB.MOVES[moveId];
    const A = mv.c === 'p' ? att.st.atk : att.st.spa;
    const D = mv.c === 'p' ? def.st.def : def.st.spd;
    const e = eff(moveId, def.id);
    const stab = MBB.MONS[att.id].t.includes(mv.t) ? 1.5 : 1;
    const base = (((2 * att.lv) / 5 + 2) * mv.p * (A / D)) / 50 + 2;
    let dmg = Math.floor(base * stab * e * mult * (0.9 + (rng ? rng() : 0.95) * 0.1));
    if (e > 0) dmg = Math.max(1, dmg);
    return { dmg, eff: e };
  }

  // 상대가 고를 기술. ai 1 = 아무거나, 2 = 반쯤은 잘 듣는 것, 3 = 가장 아프게
  function enemyMove(B) {
    const E = B.e[B.ei], P = B.p[B.pi];
    const ms = MBB.Growth.movesAt(E.id, E.lv);
    const value = (m) => MBB.MOVES[m].p * eff(m, P.id) * (MBB.MONS[E.id].t.includes(MBB.MOVES[m].t) ? 1.5 : 1);
    const best = ms.slice().sort((a, b) => value(b) - value(a))[0];
    if (B.ai >= 3 || (B.ai === 2 && B.rng() < 0.5)) return best;
    return ms[Math.floor(B.rng() * ms.length)];
  }
  function enemyMult(B, moveId) {
    const [lo, hi] = B.acc;
    const acc = lo + B.rng() * (hi - lo);
    return MBB.Arrows.simulate(MBB.Arrows.lengthFor(MBB.MOVES[moveId].p), acc, B.rng);
  }

  // player/enemy: [{id, lv, hpMul?}]
  function create({ player, enemy, acc = [0.7, 0.85], ai = 1, seed = 'battle' }) {
    return {
      p: player.map(makeMon), e: enemy.map(makeMon), pi: 0, ei: 0,
      acc, ai, rng: MBB.rng(seed), over: null, needSwap: false,
      used: new Set([0]), defeated: [], turnNo: 0,
    };
  }

  const alive = (side) => side.map((m, i) => (m.hp > 0 ? i : -1)).filter((i) => i >= 0);

  function hit(B, side, moveId, mult, ev) {
    const att = side === 'p' ? B.p[B.pi] : B.e[B.ei];
    const def = side === 'p' ? B.e[B.ei] : B.p[B.pi];
    if (att.hp <= 0 || def.hp <= 0) return;
    const r = damage(att, def, moveId, mult, B.rng);
    def.hp = Math.max(0, def.hp - r.dmg);
    ev.push({ t: 'hit', side, move: moveId, mult, dmg: r.dmg, eff: r.eff, hp: def.hp, max: def.max, faint: def.hp === 0 });
  }

  function afterHits(B, ev) {
    const E = B.e[B.ei], P = B.p[B.pi];
    if (E.hp === 0 && !E.counted) {
      E.counted = true;
      B.defeated.push(E.lv);
      ev.push({ t: 'faint', side: 'e', idx: B.ei });
      const next = alive(B.e)[0];
      if (next === undefined) { B.over = 'win'; ev.push({ t: 'end', result: 'win' }); return; }
      B.ei = next;
      ev.push({ t: 'send', side: 'e', idx: next });
    }
    if (P.hp === 0 && !P.counted) {
      P.counted = true;
      ev.push({ t: 'faint', side: 'p', idx: B.pi });
      if (!alive(B.p).length) { B.over = 'lose'; ev.push({ t: 'end', result: 'lose' }); return; }
      B.needSwap = true;
      ev.push({ t: 'needSwap' });
    }
  }

  // action: { move, mult } 또는 { swap: i }
  function turn(B, action) {
    if (B.over || B.needSwap) return [];
    const ev = [];
    // 교체는 차례를 쓰지 않는다 — 상대가 공격하지 않음 (2026-12-06 사용자 결정)
    if (action.swap != null) {
      B.pi = action.swap;
      B.used.add(action.swap);
      ev.push({ t: 'swap', side: 'p', idx: action.swap });
      return ev;
    }
    B.turnNo++;
    const eMove = enemyMove(B);
    const eMult = enemyMult(B, eMove);
    {
      const P = B.p[B.pi], E = B.e[B.ei];
      // 순서: 기술 우선도(선제 기술 ⏩) → 스피드 → 같으면 반반 (2026-12-06)
      const pFirst = first(P, action.move, E, eMove, B.rng) === 'p';
      if (pFirst) { hit(B, 'p', action.move, action.mult, ev); hit(B, 'e', eMove, eMult, ev); }
      else { hit(B, 'e', eMove, eMult, ev); hit(B, 'p', action.move, action.mult, ev); }
    }
    afterHits(B, ev);
    return ev;
  }

  // 누가 먼저 치나: 'p' | 'e'. rng 가 없으면 같은 스피드는 'tie'
  const prio = (m) => (m && MBB.MOVES[m].pr) || 0;
  function first(P, pMove, E, eMove, rng) {
    const a = prio(pMove), b = prio(eMove);
    if (a !== b) return a > b ? 'p' : 'e';
    if (P.st.spe !== E.st.spe) return P.st.spe > E.st.spe ? 'p' : 'e';
    return rng ? (rng() < 0.5 ? 'p' : 'e') : 'tie';
  }

  // 쓰러진 뒤 고르기 (차례 안 씀)
  function swapAfterFaint(B, i) {
    if (!B.needSwap || B.p[i].hp <= 0) return [];
    B.needSwap = false;
    B.pi = i;
    B.used.add(i);
    return [{ t: 'swap', side: 'p', idx: i }];
  }

  // 끝난 뒤 경험치: 참가한 포켓몬 모두, 쓰러진 포켓몬·진 판은 절반
  function expShares(B) {
    // 상대가 몇 마리든 한 판 경험치는 3마리 기준으로 맞춘다 (리그 4~6마리에서 너무 빨리 크지 않게)
    const total = B.defeated.reduce((a, lv) => a + MBB.Growth.expFor(lv), 0) * (3 / B.e.length) * (B.over === 'win' ? 1 : 0.5);
    return [...B.used].map((i) => ({ idx: i, exp: Math.round(total * (B.p[i].hp > 0 ? 1 : 0.5)) }));
  }

  MBB.Battle = { stats, makeMon, damage, eff, create, turn, swapAfterFaint, expShares, alive, enemyMove, first, prio };
})();
