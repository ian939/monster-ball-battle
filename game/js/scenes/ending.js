// 엔딩: 챔피언 (plan §7.3)
import { h, bgStyle, spriteSrc } from '../ui.js?v=2026-12-09e';
const MBB = window.MBB;

export default function ending(root, { go, S, app }) {
  const dexN = Object.keys(S.dex).filter((k) => !(MBB.MONS[k] || {}).x).length;
  const best = Object.entries(S.mastery).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([id]) => MBB.MOVES[id]);
  app.sfx('rare');
  setTimeout(() => { app.sfx('fanfare'); app.voice('champion'); }, 900);
  const confetti = h('div', { class: 'confetti' }, Array.from({ length: 40 }, (_, i) =>
    h('i', { style: { left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.25}s`, background: ['#ffd23f', '#e83b4b', '#3b7bf0', '#3ec46d', '#9a5cf0'][i % 5] } })));
  root.append(h('div', { class: 'scene ending', style: bgStyle('podium', 0.45) }, confetti,
    h('div', { class: 'trophy' }, '🏆'),
    h('h1', {}, '지온이가 포켓몬 월드 챔피언이 되었어요!'),
    h('p', {}, '단델을 이기고 마스터즈 에이트 토너먼트에서 우승했답니다!'),
    h('div', { class: 'end-team' }, S.team.map((id) => h('div', {}, h('img', { src: spriteSrc(id, 'front'), alt: '' }), h('small', {}, `${MBB.MONS[id].n} Lv${S.mons[id].lv}`)))),
    h('div', { class: 'end-stats' },
      h('div', {}, `📖 도감 ${dexN} / 649`),
      h('div', {}, `⚔️ 배틀 ${S.stats.battles}번 · 이긴 판 ${S.stats.wins}번`),
      h('div', {}, `✨ 완벽 입력 ${S.stats.perfect}번`),
      best.length ? h('div', {}, '가장 많이 외운 기술: ', best.map(([id, n]) => `${MBB.MOVES[id].n}(${n})`).join(', ')) : null),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost big', onclick: () => go('home') }, '집으로'),
      h('button', { class: 'btn red big', onclick: () => go('adventure') }, '챔피언 방어전 하러 가기'))));
}
