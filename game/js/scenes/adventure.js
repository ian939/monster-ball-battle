// 모험 지도: 체육관 길 → 월드 챔피언십 → 마스터즈 에이트 (plan §7)
import { h, bgStyle, spriteSrc, typeChip } from '../ui.js?v=2026-12-10g';
const MBB = window.MBB;

export default function adventure(root, { go, S }) {
  const P = MBB.Progress;
  const p = P.get(S);
  const ph = P.phase(S);
  const rng = MBB.Store.rng('opp');
  const avg = P.teamAvg(S);

  // 다음 상대 (리그 일반 상대는 화면에 들어올 때마다 새로 정한다)
  const opp = ph === 'gym' ? P.gymOpponent(p.badges, p.gymStep) : P.leagueOpponent(S, rng);
  const ace = opp.team[opp.team.length - 1];

  const badges = h('div', { class: 'badges' }, MBB.GYMS.map((g, i) => {
    const got = i < p.badges, cur = ph === 'gym' && i === p.badges;
    return h('div', { class: `bnode ${got ? 'got' : ''} ${cur ? 'cur' : ''}` },
      h('div', { class: 'badge', style: { '--tc': MBB.TYPES[g.type].c } }, got || cur ? g.badge.ic : '?'),
      h('div', { class: 'bn' }, `${i + 1}. ${g.n}`));
  }), h('div', { class: `bnode league ${ph !== 'gym' ? 'cur' : ''}` }, h('div', { class: 'badge stadium' }, '🏟'), h('div', { class: 'bn' }, '리그')));

  let title, sub;
  if (ph === 'gym') {
    const g = MBB.GYMS[p.badges];
    title = `${p.badges + 1}번째 체육관 · ${g.n}`;
    sub = h('div', { class: 'steps' }, h('span', { class: p.gymStep === 0 ? 'on' : 'done' }, '① 제자'), ' → ', h('span', { class: p.gymStep === 1 ? 'on' : '' }, '② 관장'), ' ', typeChip(g.type));
  } else if (ph === 'league') {
    const c = MBB.LEAGUE[p.league.cls];
    title = `월드 챔피언십 · ${c.n}`;
    sub = h('div', { class: 'steps' }, '승급전까지 ', ...Array.from({ length: c.wins }, (_, i) => h('span', { class: `wdot ${i < p.league.wins ? 'on' : ''}` }, '●')),
      p.league.wins >= c.wins ? h('b', { class: 'promo-t' }, ' 승급전!') : null);
  } else if (ph === 'master') {
    title = '마스터즈 에이트 토너먼트';
    sub = h('div', { class: 'bracket' }, MBB.MASTERS.map((m, i) => h('div', { class: `br ${i < p.master ? 'done' : i === p.master ? 'on' : ''}` },
      h('span', {}, m.round), h('img', { src: `assets/trainers/${m.sprite}.png`, alt: '' }), h('b', {}, m.n), i < p.master ? ' ✓' : '')));
  } else {
    title = '🏆 챔피언 방어전';
    sub = h('div', { class: 'steps' }, `지금까지 방어 ${p.defenses}번`);
  }

  const rec = Math.max(5, ace.lv - 1);
  const sick = MBB.Center.hurt(S).some((id) => S.team.includes(id));
  // 이 상대에게 진 적이 있으면 팁 (js/tips.js)
  const lost = MBB.Tips.losses(S, opp);
  const tips = lost ? MBB.Tips.before(S, opp).slice(0, 2) : [];
  const card = h('div', { class: 'oppcard' },
    h('img', { class: 'opp-tr', src: `assets/trainers/${opp.sprite}.png`, alt: '' }),
    h('div', { class: 'opp-info' },
      h('div', { class: 'opp-n' }, opp.n),
      opp.rule ? h('div', { class: 'rulechip-adv' }, `${opp.rule.ic} 특수 규칙: ${opp.rule.n} — ${P.ruleText(S, opp.rule)}`) : null,
      h('div', { class: 'opp-mons' }, opp.team.map((t) => h('img', { src: spriteSrc(t.id, 'still'), alt: '', class: 'silh' }))),
      h('div', { class: `rec ${avg >= rec ? 'ok' : 'low'}` }, `추천 Lv${rec} · 내 팀 Lv${avg}`, avg >= rec ? ' 👍' : ' — 연습 배틀로 레벨을 올려도 좋아요'),
      S.quizGate ? h('div', { class: 'gatebox' }, h('b', {}, '🔒 관장을 이겼어요! 이제 퀴즈를 한 판 해요.'), h('span', {}, '10문제를 끝까지 풀면 다음 배틀이 열려요.'),
          h('button', { class: 'btn red big', onclick: () => go('quiz') }, '✏️ 퀴즈 하러 가기'))
        : h('div', { class: 'row' },
          h('button', { class: 'btn red big', onclick: () => go('battle', { opp }) }, '도전!'),
          h('button', { class: 'btn ghost', onclick: () => go('battle', { opp: P.practiceOpponent(S, rng) }) }, '연습 배틀')),
      tips.length ? h('div', { class: 'tipbox' }, h('b', {}, `💡 지난번엔 졌어요 (${lost}번). 이렇게 해 봐요!`), tips.map((t) => h('div', { class: 'tip' }, h('span', { class: 'tip-ic' }, t.ic), h('span', {}, t.text)))) : null));

  const rankBox = ph === 'gym' ? null : h('div', { class: 'rankbox' },
    h('div', { class: 'myrank' }, h('small', {}, '세계 순위'), h('b', {}, `${p.league.rank}위`)),
    ph === 'league' ? h('div', { class: 'ranklist' }, P.neighbors(S).map((r) =>
      h('div', { class: `rr ${r.me ? 'me' : ''} ${r.rival ? 'rival' : ''}` }, h('span', {}, `${r.rank}위`), h('span', {}, r.n), r.rival ? h('small', {}, ' 라이벌') : null))) : null,
    h('div', { class: 'm8' }, h('small', {}, '마스터즈 에이트'), h('div', {}, ['단델', '난천', '목호', '성호', '카르네', '알랭', '아이리스', ph === 'gym' || ph === 'league' ? '???' : '지온이'].join(' · '))));

  root.append(h('div', { class: 'scene adventure', style: bgStyle('map', 0.62) },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go('home') }, '◀ 집'),
      h('h1', {}, '모험'), h('div', { class: 'grow' }),
      h('button', { class: `btn small ${sick ? 'blue' : 'ghost'} pc-btn`, onclick: () => go('center', { back: { name: 'adventure' } }) }, '🏥 포켓몬 센터', sick ? h('i', { class: 'pc-badge' }, '!') : null),
      h('button', { class: 'btn small ghost', onclick: () => go('team', { back: { name: 'adventure' } }) }, '내 포켓몬')),
    badges,
    h('div', { class: 'adv-body' }, h('div', { class: 'adv-main' }, h('h2', {}, title), sub, card), rankBox)));
  window.__adv = { opp, start: () => go('battle', { opp }), practice: () => go('battle', { opp: P.practiceOpponent(S, rng) }) };
}
