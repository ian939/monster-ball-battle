// 지는 아이를 위한 팁 (DOM 모름 → node tools/test-tips.js). 2026-12-05 사용자 요청: "계속 지면 이길 수 있는 tip 을 게임 중간에도"
// - 상대마다 진 횟수를 센다 (S.prog.losses[key]). 이기면 0.
// - before(S, opp): 배틀 전·진 뒤에 보여 줄 팁 (상황에 맞는 것부터, 최대 3개)
// - during(S, B): 배틀 도중 한 줄 팁 (지금 포켓몬에 👍 기술이 없는데 동료에게 있으면 교체 등)
// - 같은 상대에게 3번 지면 '응원 모드' — 글자 쓰는 시간을 30% 더 준다
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const CHEER_AT = 3, CHEER_MUL = 1.3;

  const key = (opp) => (opp.kind === 'leader' || opp.kind === 'pupil' ? `gym${opp.gym}-${opp.kind}` : opp.kind === 'master' ? `master-${opp.round}` : opp.kind === 'promo' ? `promo-${opp.n}` : opp.kind);
  const losses = (S, opp) => ((S.prog && S.prog.losses) || {})[key(opp)] || 0;
  function record(S, opp, win) {
    if (opp.kind === 'practice') return;
    const p = MBB.Progress.get(S);
    p.losses = p.losses || {};
    if (win) delete p.losses[key(opp)];
    else p.losses[key(opp)] = (p.losses[key(opp)] || 0) + 1;
  }
  const cheer = (S, opp) => losses(S, opp) >= CHEER_AT;

  const T = (t) => MBB.TYPES[t].n;
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
  // 포켓몬 id 가 지금 레벨로 쓸 수 있는 기술 중 상대 타입들에 2배 이상인 기술 타입
  const goodTypesOf = (id, lv, defTypes) => MBB.Growth.movesAt(id, lv).map((m) => MBB.MOVES[m].t).filter((t) => MBB.typeMult(t, defTypes) >= 2);

  function before(S, opp) {
    const out = [];
    const party = S.team.slice(0, opp.party).filter((id) => S.mons[id]);
    // 0) 다친 포켓몬 → 포켓몬 센터
    const sick = MBB.Center && opp.kind !== 'practice' && party.some((id) => (S.mons[id].dmg || 0) > 0);
    const ace = opp.team[opp.team.length - 1];
    const aceTypes = MBB.MONS[ace.id].t;
    const avg = party.length ? Math.round(party.reduce((a, id) => a + S.mons[id].lv, 0) / party.length) : 5;
    // 1) 레벨
    // 마스터즈(2026-12-10 많이 어려워짐): 퀴즈 → ⭐ 스탬프 → 🍬 사탕으로 레벨 올리기 안내
    if (avg < ace.lv - 2 && opp.kind === 'master') out.push({ ic: '✏️', text: `내 팀은 Lv${avg}, ${opp.n}의 대장은 Lv${ace.lv}! 퀴즈를 풀어 ⭐ 스탬프판을 채우면 🍬 사탕 30개. 사탕으로 레벨을 올리고 다시 도전해요!`, act: 'quiz' });
    else if (avg < ace.lv - 2) out.push({ ic: '📈', text: `내 팀은 Lv${avg}, 상대 대장은 Lv${ace.lv}이에요. 연습 배틀이나 🍬 사탕으로 레벨을 올려 봐요!`, act: 'practice' });
    // 2) 잘 듣는 타입
    const good = Object.keys(MBB.TYPES).filter((t) => MBB.typeMult(t, aceTypes) >= 2);
    const inTeam = party.filter((id) => goodTypesOf(id, S.mons[id].lv, aceTypes).length);
    if (!inTeam.length && good.length) {
      const owned = Object.keys(S.mons).map(Number).filter((id) => !party.includes(id) && goodTypesOf(id, S.mons[id].lv, aceTypes).length)
        .sort((a, b) => S.mons[b].lv - S.mons[a].lv);
      if (owned.length) out.push({ ic: '🔁', text: `상대 대장 ${josa(MBB.MONS[ace.id].n, '은', '는')} ${good.slice(0, 3).map(T).join('·')} 기술에 약해요. 내 포켓몬 ${josa(MBB.MONS[owned[0]].n, '을', '를')} 팀에 넣어 봐요!`, act: 'team' });
      else out.push({ ic: '🎰', text: `상대 대장 ${josa(MBB.MONS[ace.id].n, '은', '는')} ${good.slice(0, 3).map(T).join('·')} 타입 기술에 약해요. 그런 포켓몬을 뽑으면 훨씬 쉬워져요!`, act: 'catch' });
    }
    // 3) 맨 앞 포켓몬이 상대 대장 타입에 약하면
    if (party.length > 1) {
      const lead = party[0];
      const hurt = aceTypes.some((t) => MBB.typeMult(t, MBB.MONS[lead].t) >= 2);
      const better = party.find((id) => !aceTypes.some((t) => MBB.typeMult(t, MBB.MONS[id].t) >= 2) && goodTypesOf(id, S.mons[id].lv, aceTypes).length);
      if (hurt && better && better !== lead) out.push({ ic: '🛡️', text: `${josa(MBB.MONS[lead].n, '은', '는')} 상대 ${aceTypes.map(T).join('·')} 기술에 아파요. 대장이 나오면 ${MBB.MONS[better].n}(으)로 🔁 교체해요!`, act: null });
    }
    // 4) 글자
    const acc = S.stats && S.stats.lastAcc;
    if (acc != null && acc < 0.6) out.push({ ic: '🎯', text: '많이 틀렸어요. 💡 힌트를 써도 괜찮아요. 천천히 맞혀 봐요!', act: null });
    // 5) 늘 쓸 수 있는 기본 팁
    out.push({ ic: '👍', text: '👍 표시가 있는 기술이 2.5배로 세요. 👎 기술은 피해요!', act: null });
    if (sick) out.unshift({ ic: '🏥', text: '포켓몬이 다쳤어요. 포켓몬 센터에서 치료하고 다시 도전해요!', act: 'center' });
    if (cheer(S, opp)) out.unshift({ ic: '📣', text: '응원 모드! 이번엔 시간을 더 넉넉히 줄게요.', act: null });
    return out.slice(0, 3);
  }

  // 배틀 도중 (메뉴가 뜰 때): 보여 줄 한 줄 또는 null
  function during(S, B) {
    const me = B.p[B.pi], foe = B.e[B.ei];
    const myGood = MBB.Growth.movesAt(me.id, me.lv).filter((m) => MBB.Battle.eff(m, foe.id) >= 2);
    if (!myGood.length) {
      const mate = B.p.findIndex((m, i) => i !== B.pi && m.hp > 0 && MBB.Growth.movesAt(m.id, m.lv).some((mv) => MBB.Battle.eff(mv, foe.id) >= 2));
      if (mate >= 0) return { ic: '🔁', text: `${josa(MBB.MONS[B.p[mate].id].n, '은', '는')} 👍 기술이 있어요. 교체해 볼까요?` };
    } else return { ic: '👍', text: `${MBB.MOVES[myGood[0]].n}! 👍 기술이 잘 들어요.` };
    if (me.hp / me.max < 0.3 && B.p.some((m, i) => i !== B.pi && m.hp / m.max > 0.6)) return { ic: '💦', text: 'HP가 얼마 안 남았어요. 🔁 교체해서 쉬게 해 줄까요?' };
    // 👍 도 교체할 동료도 없으면: 안 통하는 기술 말고 통하는 기술을
    const ms = MBB.Growth.movesAt(me.id, me.lv);
    const none = ms.filter((m) => MBB.Battle.eff(m, foe.id) === 0), weak = ms.filter((m) => MBB.Battle.eff(m, foe.id) < 1);
    const okMv = ms.filter((m) => MBB.Battle.eff(m, foe.id) >= 1).sort((a, b) => MBB.MOVES[b].p - MBB.MOVES[a].p);
    if (weak.length && okMv.length) return { ic: '✖', text: `${josa(MBB.MOVES[(none[0] || weak[0])].n, '은', '는')} ${none.length ? '✖ 안 통해요' : '👎 약해요'}. ${josa(MBB.MOVES[okMv[0]].n, '을', '를')} 써요!` };
    if (!okMv.length) return { ic: '🔁', text: '이 상대에게는 잘 안 들어요. 다음엔 다른 타입 포켓몬을 팀에 넣어 봐요.' };
    return { ic: '🎯', text: '기술 이름을 소리 내어 읽으며 차례로 눌러요. 모르면 💡 첫 글자!' };
  }

  MBB.Tips = { CHEER_AT, CHEER_MUL, key, losses, record, cheer, before, during };
})();
