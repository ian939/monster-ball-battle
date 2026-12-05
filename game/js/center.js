// 포켓몬 HP 유지 + 포켓몬 센터 (2026-12-06 사용자 결정). DOM 모름 → node tools/test-center.js
// - 포켓몬마다 받은 피해(dmg)를 저장 → 지금 HP = 최대 HP − dmg (레벨이 올라 최대 HP 가 커져도 자연스럽게 맞음)
// - 체육관·리그 배틀은 지금 HP 로 시작하고 끝나도 그대로. 쓰러진 포켓몬(HP 0)은 데려가지 않음
// - 연습 배틀은 "연습이라 다치지 않아요" — HP 가득으로 하고 저장된 HP 는 안 바꿈 (공짜 치료 구멍 막기)
// - 치료: 진 다음 첫 치료 무료 · 퀴즈 1문제 맞히면 무료 · 1코인 · 다음 날 자동
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const PRICE = 1;

  const maxHp = (S, id) => MBB.Battle.stats(id, S.mons[id].lv).hp;
  const hp = (S, id) => Math.max(0, maxHp(S, id) - (S.mons[id].dmg || 0));
  const fainted = (S, id) => hp(S, id) <= 0;
  function setHp(S, id, v) {
    const m = S.mons[id];
    if (!m) return;
    m.dmg = Math.max(0, maxHp(S, id) - Math.max(0, Math.round(v)));
    if (!m.dmg) delete m.dmg;
  }
  const hurt = (S) => Object.keys(S.mons).map(Number).filter((id) => (S.mons[id].dmg || 0) > 0);
  // 팀에서 싸울 수 있는 포켓몬 (앞에서부터)
  const ready = (S, n) => S.team.filter((id) => S.mons[id] && !fainted(S, id)).slice(0, n);
  function healAll(S) {
    for (const id of Object.keys(S.mons)) delete S.mons[id].dmg;
    S.freeHeal = false;
  }
  // 날짜가 바뀌면 모두 회복 (앱을 켤 때·처음 화면)
  function dailyHeal(S, today) {
    if (S.healDay === today) return false;
    const any = hurt(S).length > 0;
    for (const id of Object.keys(S.mons)) delete S.mons[id].dmg;
    S.healDay = today;
    return any;
  }
  // 배틀 끝: 저장 (연습은 안 함). 지면 다음 첫 치료 무료
  function afterBattle(S, opp, partyIds, B, win) {
    if (opp.kind === 'practice') return;
    partyIds.forEach((id, i) => setHp(S, id, B.p[i].hp));
    if (!win) S.freeHeal = true;
  }
  // 치료 방법: 'free' | 'quiz' | 'coin' → 성공하면 true
  function heal(S, how) {
    if (how === 'free' && !S.freeHeal) return false;
    if (how === 'coin') { if (S.coins < PRICE) return false; S.coins -= PRICE; }
    healAll(S);
    return true;
  }

  MBB.Center = { PRICE, maxHp, hp, fainted, setHp, hurt, ready, healAll, dailyHeal, afterBattle, heal };
})();
