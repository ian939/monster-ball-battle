// 화면 전환 + 새 버전 감지 + 시험 손잡이
import * as A from './audio.js?v=2026-12-07c';
import { h, modal, toast, parentGate, bgStyle } from './ui.js?v=2026-12-07c';
import home from './scenes/home.js?v=2026-12-07c';
import catchScene from './scenes/catch.js?v=2026-12-07c';
import dex from './scenes/dex.js?v=2026-12-07c';
import parent from './scenes/parent.js?v=2026-12-07c';
import battle from './scenes/battle.js?v=2026-12-07c';
import adventure from './scenes/adventure.js?v=2026-12-07c';
import team from './scenes/team.js?v=2026-12-07c';
import ending from './scenes/ending.js?v=2026-12-07c';
import quiz from './scenes/quiz.js?v=2026-12-07c';
import help from './scenes/help.js?v=2026-12-07c';
import center from './scenes/center.js?v=2026-12-07c';

const MBB = window.MBB;
const scenes = { home, catch: catchScene, dex, parent, battle, adventure, team, ending, quiz, help, center };
const root = document.getElementById('app');
let unmount = null;
let curName = '';

const app = {
  sfx: (k) => A.sfx(k),
  setMuted: (m) => A.setMuted(m),
  play: (list, gap = 300) => A.play(list, { gap }), // 소리 파일 여러 개를 차례로
  // 미리 녹음한 음성 (tools/gen-voice.py). 여러 개면 차례로
  voice: (...keys) => A.play(keys.map((k) => (typeof k === 'number' ? `assets/voice/mon/${k}.mp3` : `assets/voice/line/${k}.mp3`))),
  toast,
  newVersion: null,
  onUpdateFound: null,
  reloadNew: () => location.replace(location.pathname + '?v=' + Date.now()),
};

function go(name, params) {
  if (unmount) { try { unmount(); } catch (e) { console.error(e); } }
  unmount = null;
  document.querySelectorAll('.modal-wrap, .open-wrap, .evo-wrap, .toast').forEach((m) => m.remove()); // 이전 화면 알림도 지움
  root.replaceChildren();
  if (name !== 'parent' && timeUp()) { curName = 'timeup'; return showTimeUp(name, params); }
  curName = name;
  unmount = scenes[name](root, { go, params, S: MBB.Store.get(), app }) || null;
  if (name === 'home') checkUpdate();
}

// 첫 터치에서 소리 깨우기 (iPad)
document.addEventListener('pointerdown', () => A.unlock(), { capture: true });

// iPad Safari 주소창 때문에 100vh 가 넘치는 문제 → 보이는 높이를 --vh 로
function setVh() {
  const vv = window.visualViewport;
  document.documentElement.style.setProperty('--vh', `${(vv ? vv.height : window.innerHeight)}px`);
}
setVh();
(window.visualViewport || window).addEventListener('resize', setVh);

// ---------- 새 버전 감지 (common-kid-web-version-check) ----------
let lastCheck = 0;
let shownFor = null;
async function checkUpdate() {
  if (location.protocol === 'file:' || !navigator.onLine) return;
  if (Date.now() - lastCheck < 60000) { maybeShowUpdate(); return; }
  lastCheck = Date.now();
  try {
    const res = await fetch(location.pathname + '?v=' + Date.now(), { cache: 'no-store' });
    const m = (await res.text()).match(/APP_VERSION\s*=\s*'([^']+)'/);
    if (m && m[1] !== window.APP_VERSION) {
      app.newVersion = m[1];
      if (app.onUpdateFound) app.onUpdateFound();
      maybeShowUpdate();
    }
  } catch (e) { /* 오프라인 */ }
}
function maybeShowUpdate() {
  // 알림은 처음 화면에서만 (뽑기 중 방해 금지)
  if (!app.newVersion || curName !== 'home' || shownFor === app.newVersion) return;
  shownFor = app.newVersion;
  modal({
    title: '🎁 새 버전이 나왔어요!',
    body: `지금 v${window.APP_VERSION} → 새 버전 v${app.newVersion}`,
    buttons: [{ label: '나중에', cls: 'ghost' }, { label: '🔄 새 버전으로 바꾸기', cls: 'red', onClick: app.reloadNew }],
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
window.addEventListener('online', checkUpdate);
setInterval(checkUpdate, 10 * 60 * 1000);

// ---------- 시험 손잡이 (?test) ----------
if (/[?&]fast\b/.test(location.search)) MBB.SPEED = 0.15; // 시험용: 연출 빠르게
if (/[?&]test\b/.test(location.search)) {
  window.__T = { go, S: () => MBB.Store.get(), save: () => MBB.Store.save(), reset: () => MBB.Store.reset(), crane: () => window.__crane };
}

// ---------- 소리 설정 ----------
A.setMuted(MBB.Store.get().settings.sound === false);

// ---------- 하루 놀이 시간 (부모 모드 ④) ----------
// 화면이 보이고 부모 화면이 아닐 때만 10초씩 센다. 다 되면 하던 판(배틀·집게)이 끝난 뒤 "오늘은 여기까지!"
const TICK = 10;
function playState() {
  const S = MBB.Store.get(), d = MBB.Store.today();
  if (!S.play || S.play.day !== d) S.play = { day: d, sec: 0, extra: 0 };
  return S.play;
}
function timeUp() {
  const S = MBB.Store.get();
  if (!S.settings.dailyMin) return false;
  const pl = playState();
  return pl.sec >= (S.settings.dailyMin + (pl.extra || 0)) * 60;
}
setInterval(() => {
  if (document.hidden || curName === 'parent' || curName === 'timeup') return;
  playState().sec += TICK;
  MBB.Store.save();
  const busy = curName === 'battle' || (curName === 'catch' && window.__crane && window.__crane.state !== 'idle') || document.querySelector('.open-wrap, .evo-wrap, .result-wrap');
  if (timeUp() && !busy) go(curName === 'timeup' ? 'home' : curName);
}, TICK * 1000);
function showTimeUp(name, params) {
  root.append(h('div', { class: 'scene timeup', style: bgStyle('town', 0.7) },
    h('div', { class: 'tu-card' }, h('div', { class: 'tu-moon' }, '🌙'), h('h1', {}, '오늘 놀이 시간이 끝났어요!'),
      h('p', {}, '오늘도 잘했어요. 포켓몬들도 이제 쉬어야 해요.'), h('p', {}, '내일 또 만나요! 👋'),
      h('button', { class: 'btn small ghost', onclick: () => parentGate(() => modal({
        title: '🔒 부모', body: '오늘 놀이 시간을 어떻게 할까요?',
        buttons: [{ label: '15분 더', cls: 'blue', onClick: (c) => { const pl = playState(); pl.extra = (pl.extra || 0) + 15; MBB.Store.save(); c(); go(name, params); } },
          { label: '부모 모드', onClick: (c) => { c(); go('parent', { tab: 'time' }); } }, { label: '닫기', cls: 'ghost' }],
      })) }, '🔒 부모'))));
  window.__timeup = true;
}
window.__timeUpTest = { tick: (n) => { playState().sec += n; }, check: () => timeUp() };

// 날짜가 바뀌면 포켓몬 모두 회복 (포켓몬 센터 🌙)
if (MBB.Center.dailyHeal(MBB.Store.get(), MBB.Store.today())) setTimeout(() => toast('🌙 하룻밤 푹 쉬었더니 포켓몬들이 모두 나았어요!', 2500), 600);
MBB.Store.save();
go('home');
