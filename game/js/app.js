// 화면 전환 + 새 버전 감지 + 시험 손잡이
import * as A from './audio.js?v=2026-12-05l';
import { h, modal, toast } from './ui.js?v=2026-12-05l';
import home from './scenes/home.js?v=2026-12-05l';
import catchScene from './scenes/catch.js?v=2026-12-05l';
import dex from './scenes/dex.js?v=2026-12-05l';
import parent from './scenes/parent.js?v=2026-12-05l';
import battle from './scenes/battle.js?v=2026-12-05l';
import adventure from './scenes/adventure.js?v=2026-12-05l';
import team from './scenes/team.js?v=2026-12-05l';
import ending from './scenes/ending.js?v=2026-12-05l';
import quiz from './scenes/quiz.js?v=2026-12-05l';
import help from './scenes/help.js?v=2026-12-05l';

const MBB = window.MBB;
const scenes = { home, catch: catchScene, dex, parent, battle, adventure, team, ending, quiz, help };
const root = document.getElementById('app');
let unmount = null;
let curName = '';

const app = {
  sfx: (k) => A.sfx(k),
  // 미리 녹음한 음성 (tools/gen-voice.py). 여러 개면 차례로
  voice: (...keys) => A.play(keys.map((k) => (typeof k === 'number' ? `assets/voice/mon/${k}.mp3` : `assets/voice/line/${k}.mp3`))),
  toast,
  newVersion: null,
  onUpdateFound: null,
  reloadNew: () => location.replace(location.pathname + '?v=' + Date.now()),
};

function go(name, params) {
  if (unmount) { try { unmount(); } catch (e) { console.error(e); } }
  document.querySelectorAll('.modal-wrap, .open-wrap, .evo-wrap').forEach((m) => m.remove());
  root.replaceChildren();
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

go('home');
