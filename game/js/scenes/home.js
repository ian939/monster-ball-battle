// 처음 화면 (볼 연구소)
import { h, bgStyle, sprite, resources, longPress, modal, ballImg } from '../ui.js?v=2026-12-05l';
const MBB = window.MBB;

export default function home(root, { go, S, app }) {
  const dexN = Object.keys(S.dex).length;
  const card = (cls, icon, title, sub, onClick, locked) =>
    h('button', { class: `card ${cls}${locked ? ' locked' : ''}`, onclick: locked ? () => app.toast('곧 열려요! 조금만 기다려 줘요') : onClick },
      h('div', { class: 'card-ic' }, icon), h('div', { class: 'card-t' }, title), h('div', { class: 'card-s' }, sub));

  const balls = h('div', { class: 'ballrow' }, ['monster', 'super', 'hyper', 'master'].map((k) => ballImg(k)));
  const lock = h('button', { class: 'lock-btn', title: '어른 화면 (길게 누르기)' }, '🔒');
  longPress(lock, 1500, () => parentGate(go));

  const team = h('div', { class: 'team' },
    S.team.length ? S.team.map((id) => h('div', { class: 'team-mon' }, sprite(id, 'front'),
      h('div', { class: 'team-n' }, `${MBB.MONS[id].n} Lv${S.mons[id].lv}`))) : h('div', { class: 'muted' }, '아직 포켓몬이 없어요'));

  const updBtn = h('button', { class: 'btn small gold upd hide', onclick: () => app.reloadNew() }, '🎁 새 버전으로 바꾸기');
  app.onUpdateFound = () => updBtn.classList.remove('hide');
  if (app.newVersion) updBtn.classList.remove('hide');

  root.append(h('div', { class: 'scene home', style: bgStyle('town', 0.55) },
    h('header', { class: 'top' },
      h('div', { class: 'logo' }, ballImg('monster', 'logo-ball'), h('span', {}, '몬스터볼'), h('b', {}, '뽑기 배틀')),
      resources(S)),
    h('main', { class: 'cards' },
      card('c-catch', balls, '몬스터볼 뽑기', `코인 ${MBB.Gacha.PRICE}개로 한 판!`, () => go('catch')),
      card('c-adv', '⚔️', '모험', advSub(S), () => go('adventure')),
      card('c-dex', '📖', '도감', `${dexN} / 649`, () => go('dex')),
      card('c-team', '🎒', '내 포켓몬', `🍬 사탕 ${S.candy}`, () => go('team')),
      card('c-quiz', '✏️', '퀴즈', '풀면 코인!', () => go('quiz'))),
    h('section', { class: 'team-box' }, h('div', { class: 'label' }, '내 팀'), team),
    h('footer', { class: 'foot' }, h('span', { class: 'ver' }, `v${window.APP_VERSION}`), h('button', { class: 'btn small gold', onclick: () => go('help') }, '❓ 게임 방법'), updBtn, lock)));

  if (!S.starter) setTimeout(() => starter(S, go), 300);
}

function advSub(S) {
  const P = MBB.Progress, p = P.get(S), ph = P.phase(S);
  if (ph === 'gym') return `배지 ${p.badges} / 8`;
  if (ph === 'league') return `${MBB.LEAGUE[p.league.cls].n} ${p.league.rank}위`;
  if (ph === 'master') return '마스터즈 에이트!';
  return '🏆 챔피언';
}

// 처음 한 번: 피카츄 + 무료권 3장 (plan §7.1)
function starter(S, go) {
  const body = h('div', { class: 'starter' }, h('img', { class: 'spr big', src: 'assets/sprites/25.gif', alt: '' }),
    h('p', {}, '지온이의 첫 포켓몬, ', h('b', {}, '피카츄'), '예요!'),
    h('p', {}, '선물로 ', h('b', {}, '🎟 무료 뽑기권 3장'), '도 줄게요.'));
  MBB.Store.addMon(25, 'starter');
  S.mons[25].lv = 5;
  S.tickets.free += 3;
  S.starter = true;
  MBB.Store.save();
  modal({ title: '볼 연구소에 온 걸 환영해요!', body, buttons: [{ label: '뽑으러 가기!', cls: 'red', onClick: (c) => { c(); go('catch'); } }] });
}

// 어른 확인: 두 자리 곱셈
function parentGate(go) {
  const a = 12 + Math.floor(Math.random() * 8), b = 3 + Math.floor(Math.random() * 6);
  const input = h('input', { type: 'number', inputmode: 'numeric', class: 'gate-in' });
  const close = modal({
    title: '어른 확인', body: h('div', {}, h('p', {}, `${a} × ${b} = ?`), input),
    buttons: [{ label: '취소', cls: 'ghost' }, {
      label: '확인', onClick: (c) => {
        if (Number(input.value) === a * b) { c(); go('parent'); } else { input.value = ''; input.placeholder = '다시'; }
      },
    }],
  });
  setTimeout(() => input.focus(), 50);
  return close;
}
