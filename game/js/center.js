// 포켓몬 HP 유지 + 포켓몬 센터. DOM 모름 → node tools/test-center.js
// - 포켓몬마다 받은 피해(dmg)를 저장 → 지금 HP = 최대 HP − dmg (레벨이 올라 최대 HP 가 커져도 자연스럽게 맞음)
// - 체육관·리그 배틀은 지금 HP 로 시작하고 끝나도 그대로. 쓰러진 포켓몬(HP 0)은 데려가지 않음
// - 연습 배틀은 "연습이라 다치지 않아요" — HP 가득으로 하고 저장된 HP 는 안 바꿈 (공짜 치료 구멍 막기)
// - 치료 (2026-12-06 두 번째 결정): 다친 포켓몬(HP 가 남음)은 공짜로 모두 치료,
//   쓰러진 포켓몬(HP 0)은 한 마리에 코인 1개. 다음 날 앱을 켜면 모두 자동 회복
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const PRICE = 1; // 쓰러진 포켓몬 한 마리

  const maxHp = (S, id) => MBB.Battle.stats(id, S.mons[id].lv).hp;
  const hp = (S, id) => Math.max(0, maxHp(S, id) - (S.mons[id].dmg || 0));
  const fainted = (S, id) => hp(S, id) <= 0;
  function setHp(S, id, v) {
    const m = S.mons[id];
    if (!m) return;
    m.dmg = Math.max(0, maxHp(S, id) - Math.max(0, Math.round(v)));
    if (!m.dmg) delete m.dmg;
  }
  const ids = (S) => Object.keys(S.mons).map(Number);
  const hurt = (S) => ids(S).filter((id) => (S.mons[id].dmg || 0) > 0);
  const down = (S) => hurt(S).filter((id) => fainted(S, id)); // 쓰러진 포켓몬
  const sore = (S) => hurt(S).filter((id) => !fainted(S, id)); // 다쳤지만 HP 가 남음
  // 팀에서 싸울 수 있는 포켓몬 (앞에서부터)
  const ready = (S, n) => S.team.filter((id) => S.mons[id] && !fainted(S, id)).slice(0, n);
  function healAll(S) { for (const id of ids(S)) delete S.mons[id].dmg; }
  // 다친 포켓몬 모두 공짜로 → 치료한 수
  function healSore(S) { const l = sore(S); l.forEach((id) => delete S.mons[id].dmg); return l.length; }
  // 쓰러진 포켓몬 하나 살리기 (코인 1) → 성공하면 true
  function revive(S, id) {
    if (!S.mons[id] || !fainted(S, id) || S.coins < PRICE) return false;
    S.coins -= PRICE;
    delete S.mons[id].dmg;
    return true;
  }
  // 날짜가 바뀌면 모두 회복 (앱을 켤 때)
  function dailyHeal(S, today) {
    if (S.healDay === today) return false;
    const any = hurt(S).length > 0;
    healAll(S);
    S.healDay = today;
    return any;
  }
  // 배틀 끝: 저장 (연습은 안 함)
  function afterBattle(S, opp, partyIds, B) {
    if (opp.kind === 'practice') return;
    partyIds.forEach((id, i) => setHp(S, id, B.p[i].hp));
  }

  MBB.Center = { PRICE, maxHp, hp, fainted, setHp, hurt, down, sore, ready, healAll, healSore, revive, dailyHeal, afterBattle };
})();
