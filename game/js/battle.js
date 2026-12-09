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

  // 상성 (2026-12-06 사용자 결정 B: 상성 영향 키우기) — 잘 들으면 ×1.25 (2→2.5배), 약하면 ×0.7 (0.5→0.35배), 0 은 그대로
  const AMP_UP = 1.25, AMP_DOWN = 0.7;
  const amp = (e) => (e > 1 ? e * AMP_UP : e > 0 && e < 1 ? e * AMP_DOWN : e);
  const eff = (moveId, defId) => amp(MBB.typeMult(MBB.MOVES[moveId].t, MBB.MONS[defId].t));
  // A. 같은 기술을 연달아 쓰면 약해짐: 1번째 100% · 2번째 70% · 3번째부터 50% (다른 기술을 쓰거나 교체하면 다시 100%)
  const REP = [1, 0.7, 0.5];
  const fatigue = (mon, moveId) => (mon.last === moveId ? REP[Math.min(2, mon.rep || 1)] : 1);
  // C. 교체해서 나온 포켓몬의 첫 공격
  const ENTRY = 1.3;
  // 4. 🪶 가벼운 기술 (위력 50 이하, 2026-12-08 사용자 결정): 내 포켓몬만 — ⏩ 먼저 나가고, 💫 기를 모아 다음 공격 1.5배
  //    (센 기술만 쓰지 않게: "작은 기술로 기 모으고 큰 기술 쾅!"). 교체하면 모은 기는 사라진다
  const LIGHT = 50, KI = 1.5;
  const light = (m) => !!m && MBB.MOVES[m].p <= LIGHT;
  // 필살기 세 가지 (2026-12-10 사용자 결정, 게이지 ⚡3칸이 차면 하나 고름 — 쓰는 차례는 셋 다 위력 2배 공격)
  //   🌀 거다이맥스: HP·최대 HP 2배, 쓰는 차례 포함 2차례. 끝나거나 교체·쓰러지면 둘 다 반으로
  //   💎 메가진화: 메가스톤이 있는 포켓몬(data/mega.js)만, 이 배틀 끝까지 공격력 1.3배 (교체해도 유지)
  //   ⚡ Z기술: 쓰는 차례 포함 3차례 동안 내 기술이 모두 먼저 나감 (교체해도 유지)
  const GMAX_TURNS = 2, MEGA_ATK = 1.3, Z_TURNS = 3, Z_PRIO = 5;
  const canMega = (m) => !!(MBB.MEGA && MBB.MEGA[m.id]) && !m.mega;

  // 피해 (난수 0.9~1.0). mult = 글자 배틀 배수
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
    const value = (m) => MBB.MOVES[m].p * eff(m, P.id) * fatigue(E, m) * (MBB.MONS[E.id].t.includes(MBB.MOVES[m].t) ? 1.5 : 1);
    const best = ms.slice().sort((a, b) => value(b) - value(a))[0];
    if (B.ai >= 3 || (B.ai === 2 && B.rng() < 0.5)) return best;
    return ms[Math.floor(B.rng() * ms.length)];
  }
  function enemyMult(B, moveId) {
    const [lo, hi] = B.acc;
    const acc = lo + B.rng() * (hi - lo);
    return MBB.Spell.simulate(MBB.Spell.enemyLen(MBB.MOVES[moveId].p), acc, B.rng);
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
    const tired = fatigue(att, moveId);
    att.rep = att.last === moveId ? (att.rep || 1) + 1 : 1;
    att.last = moveId;
    const entry = att.fresh ? ENTRY : 1;
    att.fresh = false;
    // 모은 기는 센 기술(가벼운 기술이 아닌 것)에만 쓰인다. 가벼운 기술을 또 쓰면 그대로 남음
    const ki = side === 'p' && att.ki && !light(moveId) ? KI : 1;
    att.ki = side === 'p' && light(moveId);
    const mega = att.mega ? MEGA_ATK : 1;
    const r = damage(att, def, moveId, mult * tired * entry * ki * mega, B.rng);
    def.hp = Math.max(0, def.hp - r.dmg);
    ev.push({ t: 'hit', side, move: moveId, mult, tired, entry, ki, mega, kiNext: att.ki, dmg: r.dmg, eff: r.eff, hp: def.hp, max: def.max, faint: def.hp === 0 });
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

  // 필살기 켜기 (power: 'gmax' | 'mega' | 'z', form = 메가 모습 번호 0/1)
  function powerOn(B, P, power, form, ev) {
    if (power === 'gmax') {
      gmaxOff(P, null);
      P.gmax = GMAX_TURNS; P.gmaxBase = P.max;
      P.max *= 2; P.hp *= 2;
      ev.push({ t: 'power', kind: 'gmax', hp: P.hp, max: P.max });
    } else if (power === 'mega' && canMega(P)) {
      const forms = MBB.MEGA[P.id];
      P.mega = forms[Math.min(forms.length - 1, form || 0)];
      ev.push({ t: 'power', kind: 'mega', form: P.mega });
    } else if (power === 'z') {
      B.z = Z_TURNS;
      ev.push({ t: 'power', kind: 'z' });
    }
  }
  // 거다이맥스 끝: HP·최대 HP 반으로 (남은 HP 는 올림, 쓰러졌으면 0 그대로)
  function gmaxOff(m, ev) {
    if (m.gmaxBase == null) return;
    m.gmax = 0; m.max = m.gmaxBase; m.gmaxBase = null;
    m.hp = Math.min(m.max, Math.ceil(m.hp / 2));
    if (ev) ev.push({ t: 'powerEnd', kind: 'gmax', hp: m.hp, max: m.max });
  }
  // 차례가 끝날 때 남은 차례 세기
  function tick(B, P, ev) {
    if (P.gmaxBase != null && (P.hp <= 0 || B.over || --P.gmax <= 0)) gmaxOff(P, ev);
    if (B.z > 0 && --B.z <= 0) ev.push({ t: 'powerEnd', kind: 'z' });
  }
  const zOn = (B) => (B.z || 0) > 0;

  // action: { move, mult, power?, form? } 또는 { swap: i }
  function turn(B, action) {
    if (B.over || B.needSwap) return [];
    const ev = [];
    // 교체는 차례를 쓰지 않는다 — 상대가 공격하지 않음 (2026-12-06 사용자 결정)
    if (action.swap != null) {
      gmaxOff(B.p[B.pi], ev);
      B.pi = action.swap;
      enter(B.p[action.swap]);
      B.used.add(action.swap);
      ev.push({ t: 'swap', side: 'p', idx: action.swap });
      return ev;
    }
    B.turnNo++;
    const eMove = enemyMove(B);
    const eMult = enemyMult(B, eMove);
    const P = B.p[B.pi], E = B.e[B.ei];
    if (action.power) powerOn(B, P, action.power, action.form, ev);
    // 순서: 기술 우선도(선제 기술 ⏩, ⚡ Z기술) → 스피드 → 같으면 반반 (2026-12-06)
    const pFirst = first(P, action.move, E, eMove, B.rng, zOn(B)) === 'p';
    if (pFirst) { hit(B, 'p', action.move, action.mult, ev); hit(B, 'e', eMove, eMult, ev); }
    else { hit(B, 'e', eMove, eMult, ev); hit(B, 'p', action.move, action.mult, ev); }
    afterHits(B, ev);
    tick(B, P, ev);
    return ev;
  }

  // 누가 먼저 치나: 'p' | 'e'. rng 가 없으면 같은 스피드는 'tie'
  const prio = (m) => (m && MBB.MOVES[m].pr) || 0;
  // 내 🪶 가벼운 기술은 ⏩, ⚡ Z기술 중엔 모든 기술이 맨 먼저
  const myPrio = (m, z) => (z ? Z_PRIO : light(m) ? Math.max(1, prio(m)) : prio(m));
  function first(P, pMove, E, eMove, rng, z) {
    const a = myPrio(pMove, z), b = prio(eMove);
    if (a !== b) return a > b ? 'p' : 'e';
    if (P.st.spe !== E.st.spe) return P.st.spe > E.st.spe ? 'p' : 'e';
    return rng ? (rng() < 0.5 ? 'p' : 'e') : 'tie';
  }

  // 새로 나온 포켓몬: 지침 풀리고 첫 공격 1.3배
  function enter(m) { m.last = null; m.rep = 0; m.fresh = true; m.ki = false; }

  // 쓰러진 뒤 고르기 (차례 안 씀)
  function swapAfterFaint(B, i) {
    if (!B.needSwap || B.p[i].hp <= 0) return [];
    B.needSwap = false;
    B.pi = i;
    enter(B.p[i]);
    B.used.add(i);
    return [{ t: 'swap', side: 'p', idx: i }];
  }

  // 끝난 뒤 경험치: 참가한 포켓몬 모두, 쓰러진 포켓몬·진 판은 절반
  // 경험치 나누기 (2026-12-09 사용자 결정): 한 판 경험치 총량은 정해져 있고(= 한 마리 몫 × POOL, 몇 마리가 나가든 같음), 팀 전체가 나눠 갖는다.
  //   POOL 3 = 예전 난이도와 같음 (sim: 관장8 첫 도전 80→81%, 챔피언까지 45→41판. 나간 포켓몬 몫으로만 하면 32%·79판이라 너무 느림)
  //   몫 = 📈 따라잡기(팀에서 제일 높은 레벨보다 10 낮을 때마다 +1, 최대 3) × 역할(나가서 버팀 1 · 쓰러짐 0.5 · 🪑 안 나감 0.3)
  //   → 제일 약한 포켓몬이 가장 많이 가져간다. bench = 팀에 있지만 이번 배틀에 안 나간 포켓몬 [{ lv }]
  const POOL = 3, CATCH_MAX = 3, CATCH_PER = 10, ROLE = { ok: 1, down: 0.5, bench: 0.3 };
  const catchUp = (lv, top) => Math.min(CATCH_MAX, 1 + Math.max(0, top - lv) / CATCH_PER);
  function expShares(B, bench = []) {
    // 상대가 몇 마리든 한 판 경험치는 3마리 기준으로 맞춘다 (리그 4~6마리에서 너무 빨리 크지 않게)
    const per = B.defeated.reduce((a, lv) => a + MBB.Growth.expFor(lv), 0) * (3 / B.e.length) * (B.over === 'win' ? 1 : 0.5);
    const used = [...B.used];
    const pool = per * (MBB.EXP_POOL || POOL); // MBB.EXP_POOL = 시험용 덮어쓰기 (sim POOL=)
    const rec = [...used.map((i) => ({ idx: i, lv: B.p[i].lv, role: B.p[i].hp > 0 ? 'ok' : 'down' })), ...bench.map((b, j) => ({ bench: j, lv: b.lv, role: 'bench' }))];
    const top = Math.max(...rec.map((r) => r.lv));
    rec.forEach((r) => { r.catch = catchUp(r.lv, top); r.w = r.catch * ROLE[r.role]; });
    const sum = rec.reduce((a, r) => a + r.w, 0) || 1;
    return rec.map((r) => ({ ...r, exp: Math.round((pool * r.w) / sum) }));
  }

  MBB.Battle = { GMAX_TURNS, MEGA_ATK, Z_TURNS, canMega, zOn, gmaxOff, stats, makeMon, damage, eff, amp, fatigue, REP, ENTRY, LIGHT, KI, light, myPrio, create, turn, swapAfterFaint, expShares, catchUp, ROLE, POOL, CATCH_MAX, alive, enemyMove, first, prio };
})();
