// 진행: 체육관 → 월드 챔피언십 → 마스터즈 에이트 → 챔피언 (plan §7). 순수 함수 → node 로 시험.
// S.prog = { badges, gymStep, league{cls, rank, wins}, master, champion, defenses }
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const CLS = ['normal', 'super', 'hyper'];
  const GYM_REWARD = [{ free: 1 }, { free: 1 }, { free: 2 }, { free: 2 }, { gold: 1 }, { free: 2 }, { gold: 1 }, { gold: 2 }];

  function fresh() {
    return { badges: 0, gymStep: 0, league: { cls: 'normal', rank: 3200, wins: 0 }, master: 0, champion: false, defenses: 0 };
  }
  const get = (S) => (S.prog = S.prog || fresh());

  // 지금 어디에 있나: gym | league | master | champion
  function phase(S) {
    const p = get(S);
    if (p.champion) return 'champion';
    if (p.badges < 8) return 'gym';
    if (p.league.cls === 'master') return 'master';
    return 'league';
  }

  const team = (ids, aceLv, extra = {}) => ids.map((id, i) => ({ id, lv: i === ids.length - 1 ? aceLv : aceLv - 2, hpMul: i === ids.length - 1 ? extra.bigAce || 1 : 1 }));

  function gymOpponent(i, step) {
    const g = MBB.GYMS[i];
    const acc = [0.45 + 0.03 * i, 0.7 + 0.02 * i];
    const ai = i < 2 ? 1 : i < 6 ? 2 : 3;
    const stage = i < 4 ? 'gymA' : 'gymB';
    if (step === 0) {
      return { kind: 'pupil', gym: i, n: g.pupil.n, sprite: g.pupil.sprite, team: team(g.pupil.team, g.lv - 4),
        acc: [acc[0] - 0.05, acc[1] - 0.05], ai: 1, stage, party: 3, hi: `${g.n} 관장님을 만나려면 나부터 이겨야 해!`, bye: '관장님은 훨씬 세다구!', bg: g.type };
    }
    return { kind: 'leader', gym: i, n: `관장 ${g.n}`, sprite: g.sprite, team: team(g.team, g.lv), acc, ai, stage, party: 3, hi: g.hi, bye: g.bye, bg: g.type, rule: g.rule || null };
  }

  // 아무 트레이너 (연습·리그 일반 상대)
  function randomTrainer(rng) {
    const [kind, sprite] = MBB.TRAINER_KINDS[Math.floor(rng() * MBB.TRAINER_KINDS.length)];
    return { n: `${kind} ${MBB.TRAINER_NAMES[Math.floor(rng() * MBB.TRAINER_NAMES.length)]}`, sprite };
  }
  function randomMons(rng, n, maxGrade, minGrade = 1) {
    const out = [];
    const pools = MBB.Gacha.pools();
    while (out.length < n) {
      const g = minGrade + Math.floor(rng() * (maxGrade - minGrade + 1));
      const list = pools[g];
      const id = list[Math.floor(rng() * list.length)];
      if (!out.includes(id)) out.push(id);
    }
    return out;
  }
  function teamAvg(S) {
    const lv = S.team.slice(0, 3).map((id) => (S.mons[id] || {}).lv || 5);
    return lv.length ? Math.round(lv.reduce((a, b) => a + b, 0) / lv.length) : 5;
  }

  // 리그 상대엔 흔한 기술(노말·비행)을 막는 포켓몬을 한 마리는 넣는다 (2026-12-06 사용자 결정 B — 쪼기만 쓰면 막히게)
  const WALL = ['rock', 'steel', 'ghost'];
  function withWall(ids, rng, maxG, minG) {
    if (ids.some((id) => MBB.MONS[id].t.some((t) => WALL.includes(t)))) return ids;
    const pools = MBB.Gacha.pools();
    const cand = [];
    for (let g = minG; g <= maxG; g++) for (const id of pools[g]) if (MBB.MONS[id].t.some((t) => WALL.includes(t)) && !ids.includes(id)) cand.push(id);
    if (!cand.length) return ids;
    const out = ids.slice();
    out[Math.floor(rng() * (out.length - 1))] = cand[Math.floor(rng() * cand.length)]; // 대장(마지막)은 그대로
    return out;
  }

  function practiceOpponent(S, rng) {
    const p = get(S);
    const t = randomTrainer(rng);
    const avg = teamAvg(S);
    const maxG = p.badges < 2 ? 2 : p.badges < 5 ? 3 : 4;
    const n = 2 + (rng() < 0.5 ? 1 : 0);
    const ids = randomMons(rng, n, maxG);
    const i = Math.min(p.badges, 7);
    return { kind: 'practice', n: t.n, sprite: t.sprite, team: ids.map((id) => ({ id, lv: Math.max(3, avg - 2 + Math.floor(rng() * 3)) })),
      acc: [0.4 + 0.03 * i, 0.65 + 0.02 * i], ai: 1, stage: phase(S) === 'gym' ? (i < 4 ? 'gymA' : 'gymB') : 'league', party: 3,
      hi: '연습 배틀 하자!', bye: '좋은 연습이었어!', bg: 'normal' };
  }

  function leagueOpponent(S, rng) {
    const p = get(S);
    const ph = phase(S);
    if (ph === 'master' || ph === 'champion') {
      if (ph === 'champion') {
        const d = MBB.DEFENDERS[Math.floor(rng() * MBB.DEFENDERS.length)];
        // 방어전: 단델(80)을 이긴 뒤라 72부터 (2026-12-10)
        return { kind: 'defense', n: d.n, sprite: d.sprite, team: team(d.team, 72 + Math.min(8, p.defenses)), acc: [0.86, 0.95], ai: 3,
          stage: 'master', party: 6, hi: '새 챔피언, 실력을 보여 줘!', bye: '역시 챔피언이야!', bg: 'stadium' };
      }
      const m = MBB.MASTERS[p.master];
      return { kind: 'master', round: m.round, n: m.n, sprite: m.sprite, team: team(m.team, m.lv, m), acc: m.acc, ai: 3,
        stage: 'master', party: 6, hi: m.hi, bye: m.bye, bg: 'stadium', final: p.master === 2 };
    }
    const c = MBB.LEAGUE[p.league.cls];
    if (p.league.wins >= c.wins) {
      return { kind: 'promo', n: c.boss.n, sprite: c.boss.sprite, team: team(c.boss.team, c.boss.lv), acc: c.acc, ai: 3,
        stage: 'league', party: c.party, hi: c.boss.hi, bye: c.boss.bye, bg: 'stadium' };
    }
    const t = randomTrainer(rng);
    const lv = c.lv[0] + Math.floor(rng() * (c.lv[1] - c.lv[0] + 1));
    return { kind: 'league', n: t.n, sprite: t.sprite, team: withWall(randomMons(rng, c.party, 4, 2), rng, 4, 2).map((id, i) => ({ id, lv: i === c.party - 1 ? lv : lv - 2 })),
      acc: c.acc, ai: c.ai, stage: 'league', party: c.party, hi: '월드 챔피언십 승부다!', bye: '순위가 밀리겠네…', bg: 'stadium' };
  }

  function give(S, r, out) {
    if (r.free) { S.tickets.free += r.free; out.push(`🎟 무료권 ${r.free}장`); }
    if (r.gold) { S.tickets.gold += r.gold; out.push(`✨ 황금집게권 ${r.gold}장`); }
  }

  // 이겼을 때 → { badge, rankFrom, rankTo, promoted, champion, rewards[] }
  function onWin(S, opp, rng) {
    const p = get(S);
    const res = { rewards: [] };
    if (opp.kind === 'pupil') p.gymStep = 1;
    else if (opp.kind === 'leader') {
      res.badge = opp.gym;
      p.badges = Math.max(p.badges, opp.gym + 1);
      p.gymStep = 0;
      give(S, GYM_REWARD[opp.gym], res.rewards);
      if (p.badges === 8) res.leagueOpen = true;
      // 관장을 이기면 퀴즈 한 판을 끝낼 때까지 배틀 잠금 (2026-12-06 사용자 결정, 부모 모드에서 끌 수 있음)
      if (!S.settings || S.settings.quizGate !== false) { S.quizGate = true; res.quizGate = true; }
    } else if (opp.kind === 'league' || opp.kind === 'promo') {
      const c = MBB.LEAGUE[p.league.cls];
      res.rankFrom = p.league.rank;
      if (opp.kind === 'league') {
        p.league.wins++;
        const t = Math.min(1, p.league.wins / (c.wins + 1));
        p.league.rank = Math.max(c.end + 1, Math.round(c.start - (c.start - c.end) * t - rng() * (c.start - c.end) * 0.04));
      } else {
        const next = CLS[CLS.indexOf(p.league.cls) + 1];
        res.promoted = next || 'master';
        p.league = next ? { cls: next, rank: MBB.LEAGUE[next].start, wins: 0 } : { cls: 'master', rank: 8, wins: 0 };
        give(S, { gold: 1 }, res.rewards);
      }
      res.rankTo = p.league.rank;
    } else if (opp.kind === 'master') {
      res.rankFrom = p.league.rank;
      p.master++;
      p.league.rank = [8, 4, 2, 1][p.master];
      res.rankTo = p.league.rank;
      if (p.master >= 3) { p.champion = true; res.champion = true; give(S, { gold: 3 }, res.rewards); }
    } else if (opp.kind === 'defense') {
      p.defenses++;
      give(S, { free: 2 }, res.rewards);
    }
    return res;
  }

  function onLose(S, opp, rng) {
    const p = get(S);
    const res = {};
    if (opp.kind === 'league' && p.league.cls === 'hyper') {
      res.rankFrom = p.league.rank;
      p.league.rank = Math.min(MBB.LEAGUE.hyper.start, p.league.rank + 3 + Math.floor(rng() * 3));
      res.rankTo = p.league.rank;
    }
    // 마스터즈: 진 라운드부터 다시 (2026-12-10 — 많이 어려워진 대신 처음으로 돌아가지 않음)
    return res;
  }

  // 순위표: 내 위아래 2명씩 (이름은 순위로 정해진 가짜)
  function neighbors(S) {
    const p = get(S);
    const me = p.league.rank;
    const rows = [];
    const rival = Math.max(1, me + (MBB.hash('rival' + me) % 7) - 3);
    for (let r = Math.max(1, me - 2); r <= me + 2; r++) {
      if (r === me) { rows.push({ rank: r, n: '지온이', me: true }); continue; }
      if (r === rival && p.league.cls !== 'master') { rows.push({ rank: r, n: '호브', rival: true }); continue; }
      const h = MBB.hash('rank' + r);
      rows.push({ rank: r, n: `${MBB.TRAINER_KINDS[h % MBB.TRAINER_KINDS.length][0]} ${MBB.TRAINER_NAMES[(h >>> 5) % MBB.TRAINER_NAMES.length]}` });
    }
    return rows;
  }

  // 관장 규칙 설명: 배틀 방식(문장/글자)에 맞게 (2026-12-07)
  const ruleText = (S, r) => { if (!r) return ''; const m = S.settings.battleMode || 'charge'; return (m === 'charge' && r.dc) || (m === 'sentence' && r.ds) || r.d; };

  MBB.Progress = { ruleText, WALL, withWall, CLS, GYM_REWARD, fresh, get, phase, gymOpponent, practiceOpponent, leagueOpponent, onWin, onLose, neighbors, teamAvg };
})();
