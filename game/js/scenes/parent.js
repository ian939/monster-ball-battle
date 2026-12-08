// 🔒 부모 모드 — 5탭: 기록 · 코인·보상 · 난이도·설정 · 놀이 시간 · 저장·초기화
// 되돌릴 수 없는 일은 모두 글자를 직접 써야 실행 (typedConfirm)
import { h, toast, typedConfirm } from '../ui.js?v=2026-12-08i';
const MBB = window.MBB;

const TABS = [['rec', '① 기록'], ['coin', '② 코인·보상'], ['set', '③ 난이도·설정'], ['time', '④ 놀이 시간'], ['data', '⑤ 저장·초기화']];

export default function parent(root, { go, S, app, params }) {
  const Store = MBB.Store, Qz = MBB.Quiz, P = MBB.Progress;
  const Q = Qz.state(S);
  const today = Store.today();
  let tab = (params && params.tab) || 'rec';
  const save = (t) => { Store.save(); if (t) toast(t); draw(); };
  const tabsEl = h('div', { class: 'help-tabs' });
  const body = h('div', { class: 'parent-body' });
  root.append(h('div', { class: 'scene parent' },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go('home') }, '◀ 집'), h('h1', {}, '🔒 부모 모드'),
      h('div', { class: 'grow' }), h('span', { class: 'muted' }, `v${window.APP_VERSION}`)),
    tabsEl, body));

  const sec = (title, ...kids) => h('section', {}, h('h3', {}, title), ...kids);
  const row = (...kids) => h('div', { class: 'row' }, ...kids);
  const pick = (cur, opts, set) => row(...opts.map(([v, n]) => h('button', { class: `btn small ${cur === v ? 'blue' : 'ghost'}`, onclick: () => set(v, n) }, n)));
  const btn = (label, fn, cls = '') => h('button', { class: `btn small ${cls}`, onclick: fn }, label);
  const pct = (c, n) => (n ? `${Math.round((c / n) * 100)}% (${c}/${n})` : '-');
  const play = () => (S.play && S.play.day === today ? S.play : { sec: 0, extra: 0 });

  // ---------- ① 기록 ----------
  function rec() {
    const p = P.get(S), ph = P.phase(S);
    const where = ph === 'gym' ? `체육관 ${p.badges + 1}번째 (배지 ${p.badges}/8)` : ph === 'league' ? `${MBB.LEAGUE[p.league.cls].n} ${p.league.rank}위` : ph === 'master' ? `마스터즈 에이트 (${['8강', '4강', '결승'][p.master]})` : '🏆 챔피언';
    const dexN = Object.keys(S.dex).filter((k) => !(MBB.MONS[k] || {}).x).length;
    const tq = S.stats.typeQuiz || { c: 0, n: 0 };
    const subjRows = Qz.KEYS.map((k) => {
      const sb = Q.subj[k], st = sb.base ? Qz.STAGES[sb.base] : null;
      return h('tr', {}, h('td', {}, Qz.SUBJ[k].n), h('td', {}, st ? `${st.ic} ${st.n} (${st.age})` : '아직 안 함'),
        h('td', {}, sb.base ? `레벨 ${sb.open} · ${[1, 2, 3].map((l) => (sb.cleared[l] ? '⭐' : '·')).join('')}` : '-'), h('td', {}, pct(sb.c, sb.n)), h('td', {}, `⭐ ${Q.stamps[k] || 0}`));
    });
    const hist = (Q.history || []).slice(0, 8).map((x) => h('tr', {}, h('td', {}, x.d.slice(5)), h('td', {}, x.subj === 'mix' ? '골고루' : Qz.SUBJ[x.subj].n), h('td', {}, x.lv ? `레벨 ${x.lv}` : '-'),
      h('td', {}, `${x.c}/${x.n}`), h('td', {}, x.practice ? '연습판' : `🪙 ${x.coins}`)));
    const pulls = (S.log || []).filter((x) => x.kind !== 'starter').slice(0, 8).map((x) => h('span', { class: 'pill' }, `${x.date.slice(5)} ${MBB.Gacha.BALLS[x.kind] ? MBB.Gacha.BALLS[x.kind].n : ''} → ${(MBB.MONS[x.id] || {}).n || ''}`));
    const rounds = Q.day === today ? Q.dayRounds : 0;
    return h('div', { class: 'pgrid' },
      sec('오늘', h('p', {}, `놀이 시간 ${Math.round(play().sec / 60)}분${S.settings.dailyMin ? ` / ${S.settings.dailyMin + play().extra}분` : ' (제한 없음)'}`),
        h('p', {}, `퀴즈 코인 판 ${rounds}/${S.settings.quizRounds == null ? MBB.Quiz.ROUNDS_PER_DAY : S.settings.quizRounds || '∞'}`), h('p', {}, `코인 ${S.coins} · 🎟 ${S.tickets.free} · ✨ ${S.tickets.gold} · 🍬 ${S.candy}`)),
      sec('게임 진행', h('p', {}, where), h('p', {}, `배틀 ${S.stats.battles}번 · 이긴 판 ${S.stats.wins}번`), h('p', {}, `도감 ${dexN}/649 · 가진 포켓몬 ${Object.keys(S.mons).length}마리`),
        h('p', {}, `상성 퀴즈 ${pct(tq.c, tq.n)} · 완벽 입력 ${S.stats.perfect}번 · 배틀 영어 단어 ${pct((S.stats.words || {}).c || 0, (S.stats.words || {}).n || 0)}`), h('p', {}, `최근 글자 배틀 안 틀린 비율 ${S.stats.lastAcc != null ? Math.round(S.stats.lastAcc * 100) + '%' : '-'}`)),
      sec('과목별 실력', h('table', { class: 'ptable' }, h('tr', {}, h('th', {}, '과목'), h('th', {}, '기준 단계'), h('th', {}, '레벨'), h('th', {}, '정답률'), h('th', {}, '스탬프')), ...subjRows)),
      sec('최근 퀴즈', hist.length ? h('table', { class: 'ptable' }, ...hist) : h('p', { class: 'muted' }, '아직 없어요')),
      sec('최근 뽑기', pulls.length ? h('div', { class: 'row' }, ...pulls) : h('p', { class: 'muted' }, '아직 없어요')));
  }

  // ---------- ② 코인·보상 ----------
  function coin() {
    const r = S.settings.quizRounds == null ? MBB.Quiz.ROUNDS_PER_DAY : S.settings.quizRounds;
    return h('div', { class: 'pcol' },
      sec(`코인 ${S.coins}개 (뽑기 1번 = ${MBB.Gacha.PRICE}코인)`, row(
        btn('코인 +3', () => { S.coins += 3; save('코인 +3'); }), btn('코인 +10', () => { S.coins += 10; save('코인 +10'); }),
        btn('코인 −3', () => { S.coins = Math.max(0, S.coins - 3); save('코인 −3'); }, 'ghost'), btn('코인 0으로', () => { S.coins = 0; save('코인 0'); }, 'ghost'))),
      sec(`뽑기권 — 🎟 무료권 ${S.tickets.free} · ✨ 황금집게권 ${S.tickets.gold}`, row(
        btn('🎟 무료권 +1', () => { S.tickets.free++; save('무료권 +1'); }), btn('✨ 황금집게권 +1', () => { S.tickets.gold++; save('황금집게권 +1'); }),
        btn('뽑기권 모두 0', () => { S.tickets.free = 0; S.tickets.gold = 0; save('뽑기권 0'); }, 'ghost'))),
      sec(`🍬 사탕 ${S.candy}개 (포켓몬 레벨 올리기)`, row(btn('사탕 +5', () => { S.candy += 5; save('사탕 +5'); }), btn('사탕 +20', () => { S.candy += 20; save('사탕 +20'); }))),
      sec('퀴즈 — 하루 코인 받는 판 (한 판 = 10문제: 10개 4 · 8~9개 3 · 6~7개 2 · 그 밖 1, 레벨 통과 +3)',
        pick(r, [[3, '3판'], [5, '5판'], [10, '10판'], [0, '제한 없음']], (v, n) => { S.settings.quizRounds = v; save(`하루 코인 판: ${n}`); })),
      sec('퀴즈 돌아가며 하기 — 한 과목을 끝까지 풀면 나머지 과목을 한 번씩 해야 다시 열려요',
        pick(S.settings.quizRotate === false ? 'off' : 'on', [['on', '켜기 (추천)'], ['off', '끄기']], (v) => { S.settings.quizRotate = v === 'on'; save(v === 'on' ? '돌아가며 하기 켬' : '돌아가며 하기 끔'); })),
      h('p', { class: 'muted' }, '코인을 너무 많이 주면 퀴즈보다 뽑기가 목적이 되기 쉬워요. 상으로 줄 땐 뽑기권이 좋아요.'));
  }

  // ---------- ③ 난이도·설정 ----------
  function set() {
    const progRow = row(...[['처음', 0], ['배지 4', 4], ['리그(노멀)', 8], ['슈퍼', 'super'], ['하이퍼', 'hyper'], ['마스터즈', 'master']].map(([n, v]) =>
      btn(n, () => typedConfirm('진행 위치 바꾸기', `게임 진행을 "${n}"(으)로 옮겨요. 포켓몬·도감·코인은 그대로예요.`, '바꾸기', () => {
        const p = (S.prog = P.fresh());
        if (typeof v === 'number') p.badges = v;
        else { p.badges = 8; p.league = v === 'master' ? { cls: 'master', rank: 8, wins: 0 } : { cls: v, rank: MBB.LEAGUE[v].start, wins: 0 }; }
        save(`진행 위치: ${n}`);
      }), 'ghost')));
    return h('div', { class: 'pcol' },
      sec('뽑기 난이도 (맞추는 범위 ×1.15 / ×1 / ×0.85)', pick(S.settings.craneDiff, [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']], (v, n) => { S.settings.craneDiff = v; save(`뽑기 난이도: ${n}`); })),
      sec('배틀 방식 — 기술을 쓰는 방법', pick(S.settings.battleMode || 'charge', [['charge', '🇬🇧 영어 충전 (단어로 위력 모으기)'], ['sentence', '📝 문장 맞추기 (도감 문장)'], ['letter', '🔤 글자 찾기 (기술 이름)']], (v, n) => { S.settings.battleMode = v; save(`배틀 방식: ${n}`); })),
      sec('배틀 영어 단어 레벨 (🇬🇧 영어 충전) — 충전의 마지막 문제는 한 단계 위 레벨', pick(S.settings.wordLv || 1, [[1, 'Lv1 영어유치원'], [2, 'Lv2 초등 1학년'], [3, 'Lv3 초등 2학년']], (v, n) => { S.settings.wordLv = v; save(`단어 레벨: ${n}`); })),
      sec('배틀 시간 (길수록 쉬워요)', pick(S.settings.showMul || 1, [[0.7, '×0.7'], [1, '×1'], [1.5, '×1.5'], [2, '×2']], (v, n) => { S.settings.showMul = v; save(`글자 시간 ${n}`); })),
      sec('관장을 이기면 퀴즈 한 판을 해야 다음 배틀 (끄면 계속 배틀 가능)', pick(S.settings.quizGate === false ? 'off' : 'on', [['on', '켜기'], ['off', '끄기']], (v) => { S.settings.quizGate = v === 'on'; if (v === 'off') delete S.quizGate; save(v === 'on' ? '관장 뒤 퀴즈 켬' : '관장 뒤 퀴즈 끔'); })),
      sec('소리', pick(S.settings.sound === false ? 'off' : 'on', [['on', '🔊 켜기'], ['off', '🔇 끄기']], (v) => { S.settings.sound = v === 'on'; app.setMuted(!S.settings.sound); save(v === 'on' ? '소리 켬' : '소리 끔'); })),
      sec('뽑기 조작 버튼 위치', pick(S.settings.hand, [['right', '오른쪽'], ['left', '왼쪽']], (v, n) => { S.settings.hand = v; save(`조작 버튼: ${n}`); })),
      sec(`진행 위치 바꾸기 — 지금: ${{ gym: '체육관', league: '월드 챔피언십', master: '마스터즈 에이트', champion: '챔피언' }[P.phase(S)]} · 배지 ${P.get(S).badges}개 ("바꾸기" 라고 써야 실행)`, progRow));
  }

  // ---------- ④ 놀이 시간 ----------
  function time() {
    const pl = play();
    return h('div', { class: 'pcol' },
      sec(`오늘 논 시간 ${Math.round(pl.sec / 60)}분`, h('p', {}, '패드 화면이 켜져 있고 게임이 보일 때만 세요. 이 부모 화면은 안 세요.')),
      sec('하루 놀이 시간 제한 — 다 되면 "오늘은 여기까지!" 화면이 떠요 (하던 판은 끝까지)',
        pick(S.settings.dailyMin || 0, [[0, '제한 없음'], [20, '20분'], [30, '30분'], [45, '45분'], [60, '60분']], (v, n) => { S.settings.dailyMin = v; save(`놀이 시간 제한: ${n}`); })),
      sec(`오늘만 더 놀기 — 지금 연장 ${pl.extra || 0}분`, row(
        btn('15분 더', () => { addExtra(15); save('오늘 15분 연장'); }), btn('30분 더', () => { addExtra(30); save('오늘 30분 연장'); }),
        btn('오늘 시간 0으로', () => { S.play = { day: today, sec: 0, extra: 0 }; save('오늘 놀이 시간 0'); }, 'ghost'))));
  }
  function addExtra(m) { const pl = play(); S.play = { day: today, sec: pl.sec, extra: (pl.extra || 0) + m }; }

  // ---------- ⑤ 저장·초기화 ----------
  function data() {
    const backup = h('textarea', { class: 'code', rows: 3, placeholder: '백업 코드를 여기에 붙여 넣기' });
    const subjReset = Qz.KEYS.map((k) => btn(`${Qz.SUBJ[k].n}`, () => typedConfirm(`${Qz.SUBJ[k].n} 실력 다시 알아보기`,
      `${Qz.SUBJ[k].n}의 기준 단계·레벨을 지워요. 다음에 퀴즈를 열면 실력 알아보기부터 해요. 스탬프·코인은 그대로예요.`, '초기화',
      () => { Object.assign(Q.subj[k], { base: null, tested: null, open: 1, cleared: {}, best: {} }); save(`${Qz.SUBJ[k].n} 실력 초기화`); }), 'ghost'));
    return h('div', { class: 'pcol' },
      sec('백업 — 홈 화면에 추가하지 않은 Safari 는 7일 안 쓰면 저장이 지워질 수 있어요', row(
        btn('내보내기', () => { backup.value = Store.exportCode(); backup.select(); toast('코드를 복사해 메모장 등에 보관하세요'); }, 'ghost'),
        btn('불러오기', () => typedConfirm('백업 불러오기', '지금 기록을 백업 코드의 기록으로 바꿔요.', '불러오기', () => {
          try { Store.importCode(backup.value); location.reload(); } catch (e) { toast('백업 코드가 맞지 않아요'); }
        }), 'ghost')), backup),
      sec('가볍게 되돌리기 (바로 실행)', row(
        S.quizGate ? btn('배틀 잠금 풀기 (퀴즈 안 해도)', () => { delete S.quizGate; save('배틀 잠금을 풀었어요'); }, 'ghost') : null,
        btn('포켓몬 모두 치료', () => { MBB.Center.healAll(S); save('포켓몬을 모두 치료했어요'); }, 'ghost'),
        btn('뽑기 기계 새로 채우기', () => { S.machine = null; save('다음에 들어가면 새 기계로 채워요'); }, 'ghost'),
        btn('오늘 퀴즈 코인 판 수 0으로', () => { Q.dayRounds = 0; Q.day = today; save('오늘 코인 판 수를 0으로'); }, 'ghost'))),
      sec('퀴즈 실력 다시 알아보기 (과목별, "초기화" 입력)', row(...subjReset)),
      sec('부분 초기화 ("초기화" 입력)', row(
        btn('게임 진행만 처음으로', () => typedConfirm('게임 진행 초기화', '배지·리그·챔피언 기록을 지우고 1번째 체육관부터 해요. 포켓몬·도감·코인·퀴즈는 그대로예요.', '초기화',
          () => { S.prog = P.fresh(); save('게임 진행 초기화'); }), 'ghost'),
        btn('퀴즈 기록 모두', () => typedConfirm('퀴즈 기록 초기화', '모든 과목 실력·레벨·스탬프·정답률·틀린 문제를 지워요. 코인·포켓몬은 그대로예요.', '초기화',
          () => { delete S.quiz; Qz.state(S); Store.save(); try { localStorage.removeItem('quiz-adventure-v2'); } catch (e) { /* */ } save('퀴즈 기록 초기화'); }), 'ghost'))),
      h('section', { class: 'danger' }, h('h3', {}, '전체 초기화 — 포켓몬·도감·코인·진행·퀴즈 모두 지워요'),
        row(btn('모두 지우기', () => typedConfirm('전체 초기화', '모든 기록을 지우고 처음부터 시작해요. 되돌릴 수 없어요. (지우기 전에 백업을 권해요)', '초기화',
          () => { Store.reset(); location.reload(); }), 'red'))));
  }

  const VIEWS = { rec, coin, set, time, data };
  function draw() {
    tabsEl.replaceChildren(...TABS.map(([k, n]) => h('button', { class: `btn small ${k === tab ? 'blue' : 'ghost'}`, onclick: () => { tab = k; draw(); } }, n)));
    body.replaceChildren(VIEWS[tab]());
  }
  window.__parent = { tab: (t) => { tab = t; draw(); } };
  draw();
}
