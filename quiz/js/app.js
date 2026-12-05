/* 퀴즈 모험 — 레벨 테스트로 아이 자리를 정하고, 그 자리에서부터 레벨 1·2·3 문제를 낸다.
 *
 * 단계(stage)와 레벨(level)은 다르다
 *   단계 1~7 = 문제 은행의 절대 난이도 (5살 … 초4). 부모 화면에만 보인다.
 *   레벨 1~3 = 아이에게 보이는 레벨. 레벨 1 = 테스트로 정한 단계(기준 단계),
 *              레벨 2 = 기준 + 1, 레벨 3 = 기준 + 2.
 *
 * 레벨 테스트 (과목마다) — 코인 없음, 맞았는지 보여 주지 않음
 *   3단계(7살)에서 시작, 한 단계에 4문제. 3개 이상 맞히면 통과.
 *   통과 → 한 단계 위로 (5단계가 끝, 또는 위 단계에서 이미 떨어졌으면 여기로 정함)
 *   불통 → 한 단계 아래로 (1단계면 1, 아래 단계를 이미 통과했으면 그 단계로 정함)
 *   "🤔 모르겠어요" 는 틀린 것으로 센다 — 찍어서 통과하는 것을 줄인다.
 *
 * 퀴즈 — 과목 → 레벨 고르기 → 10문제. 8개 이상 맞히면 그 레벨 통과, 다음 레벨이 열린다.
 *   골고루 퀴즈는 과목마다 열린 가장 높은 레벨에서 섞어 내는 연습(레벨은 안 열린다).
 *   틀린 문제는 모아 두었다가 가끔(20%) 다시 낸다.
 *   레벨 3까지 통과하면 실력을 다시 확인해 기준 단계를 올린다.
 */
(function () {
  'use strict';

  const APP_VERSION = window.APP_VERSION || 'dev';
  const { LEVELS, SUBJECTS, LEVEL_GOALS, TEST_MAX, makeQuestion } = window.QUIZ_DATA;
  const SUBJ_KEYS = ['kor', 'math', 'eng', 'sci'];
  const ROUND_SIZE = 10;
  const CLEAR_SCORE = 8;          // 한 판에서 이만큼 맞히면 레벨 통과
  const TEST_PER_STAGE = 4;
  const TEST_PASS = 3;
  const TEST_START = 3;
  const STORE_KEY = 'quiz-adventure-v2';

  /* ------------------------------------------------------------ 저장 */
  const freshSubj = () => ({ base: null, tested: null, testLog: [], open: 1, best: {}, cleared: {}, plays: {}, c: 0, n: 0 });
  function freshState() {
    const subj = {};
    SUBJ_KEYS.forEach((k) => { subj[k] = freshSubj(); });
    return { name: '지온이', tokens: 0, streak: 0, bestStreak: 0, subj, tags: {}, seen: {}, wrong: [], history: [], levelLog: [] };
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return freshState();
      const s = Object.assign(freshState(), JSON.parse(raw));
      SUBJ_KEYS.forEach((k) => { s.subj[k] = Object.assign(freshSubj(), s.subj[k]); });
      return s;
    } catch (e) { return freshState(); }
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* 저장 못 해도 놀이는 계속 */ } }
  let S = load();

  /* ------------------------------------------------------------ 도움 함수 */
  const $app = document.getElementById('app');
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const stageOf = (k, lv) => S.subj[k].base + lv - 1;
  const stageLabel = (st) => `${LEVELS[st].icon} ${LEVELS[st].name}(${LEVELS[st].age})`;
  const isEmojiOnly = (t) => !/[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ?.!\[\]]/.test(t);
  const PRAISE = ['딩동댕!', '정답이에요!', '우와, 맞았어요!', '최고예요!', '척척박사!'];
  const CHEER = ['괜찮아요!', '아깝다!', '다음엔 맞힐 수 있어요!'];
  const LV_BADGE = ['', '①', '②', '③'];

  function render(html) { $app.innerHTML = `<div class="wrap">${html}</div>`; $app.scrollTop = 0; }
  function on(sel, fn) { $app.querySelectorAll(sel).forEach((el) => el.addEventListener('click', fn)); }
  function addTokens(n) {
    S.tokens += n; save();
    const el = document.querySelector('.coin');
    if (el) { el.querySelector('b').textContent = S.tokens; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  }
  const coinHTML = () => `<span class="coin">🪙 <b>${S.tokens}</b></span>`;
  /** 레벨 1·2·3 상태 점 (✓ 통과 / ● 열림 / 🔒 잠김) */
  function levelDots(k) {
    const sb = S.subj[k];
    return [1, 2, 3].map((lv) => `<span class="ld ${sb.cleared[lv] ? 'done' : lv <= sb.open ? 'open' : 'lock'}">${sb.cleared[lv] ? '✓' : lv <= sb.open ? lv : '🔒'}</span>`).join('');
  }

  /* ------------------------------------------------------------ 처음 화면 */
  function home() {
    session = null;
    const untested = SUBJ_KEYS.filter((k) => !S.subj[k].base);
    const allUntested = untested.length === SUBJ_KEYS.length;
    const cards = SUBJ_KEYS.map((k) => {
      const sb = S.subj[k], info = SUBJECTS[k];
      const lv = sb.base
        ? `<div class="lvdots">${levelDots(k)}</div><div class="lv">레벨 ${sb.open}${sb.cleared[3] ? ' 🏆' : ''}</div>`
        : `<div class="lv">실력 확인 전</div>`;
      return `<button class="subj" style="--c:${info.color}" data-subj="${k}">
        <div class="ic">${info.icon}</div><div class="nm">${info.name}</div>${lv}</button>`;
    }).join('');

    render(`
      <div class="top"><div class="who">🧒 ${esc(S.name)}</div>${coinHTML()}
        <button class="icon-btn" id="parentBtn" aria-label="어른 화면">🔒</button></div>
      ${updateReady ? `<div class="update-bar"><button class="btn blue" id="updBtn">🎁 새 버전으로 바꾸기</button></div>` : ''}
      <div class="hero"><h1>퀴즈 모험</h1>
        <p>${allUntested ? '먼저 실력을 알아볼까요?' : '문제를 맞히고 코인을 모아요!'}</p></div>
      ${untested.length
        ? `<button class="btn big" id="testBtn">🔍 실력 알아보기${allUntested ? ' 시작!' : ` (${untested.map((k) => SUBJECTS[k].name).join('·')})`}</button><div style="height:18px"></div>`
        : ''}
      <div class="subjects">${cards}</div>
      ${untested.length < SUBJ_KEYS.length ? `<button class="btn big blue" id="mixBtn">🎲 골고루 퀴즈</button>` : ''}
      <div class="ver">v${APP_VERSION}</div>
    `);
    on('#testBtn', () => testIntro(untested));
    on('#mixBtn', () => startPlay('mix'));
    on('#parentBtn', parent);
    on('#updBtn', doUpdate);
    on('.subj', (e) => {
      const k = e.currentTarget.dataset.subj;
      if (S.subj[k].base) levelSelect(k); else testIntro([k]);
    });
    if (updateReady && !updateDismissed) showUpdateModal();
    checkUpdate();
  }

  /* 과목 → 레벨 고르기 */
  function levelSelect(k) {
    const sb = S.subj[k], info = SUBJECTS[k];
    const btns = [1, 2, 3].map((lv) => {
      const locked = lv > sb.open;
      const best = sb.best[lv];
      return `<button class="lvbtn ${locked ? 'locked' : ''} ${sb.cleared[lv] ? 'cleared' : ''}" data-lv="${lv}" ${locked ? 'disabled' : ''}>
        <span class="lvnum">레벨 ${lv}</span>
        <span class="lvsub">${locked ? `🔒 레벨 ${lv - 1}에서 ${CLEAR_SCORE}개 맞히면 열려요` : sb.cleared[lv] ? `✓ 통과! 최고 ${best}/${ROUND_SIZE}` : best != null ? `최고 ${best}/${ROUND_SIZE} · ${CLEAR_SCORE}개면 통과` : `${CLEAR_SCORE}개 맞히면 통과`}</span>
      </button>`;
    }).join('');
    render(`
      <div class="top"><button class="icon-btn" id="back" aria-label="처음으로">🏠</button>
        <div class="who" style="color:${info.color}">${info.name}</div>${coinHTML()}</div>
      <div class="lvlist2" style="--c:${info.color}">${btns}</div>
      ${sb.cleared[3] ? `<div class="result-card"><div class="bigicon">🏆</div><h2>레벨 3까지 다 통과했어요!</h2>
        <p>실력을 다시 알아보면 더 높은 문제가 나와요.</p>
        <button class="btn big" id="retest">🔍 실력 다시 알아보기</button></div>` : ''}`);
    on('#back', home);
    on('.lvbtn', (e) => startPlay(k, Number(e.currentTarget.dataset.lv)));
    on('#retest', () => testIntro([k], Math.min(TEST_MAX, sb.base + 2)));
  }

  /* ------------------------------------------------------------ 레벨 테스트 */
  let session = null;

  function testIntro(subjects, start) {
    session = { mode: 'test', queue: subjects.slice(), subj: subjects[0], start: start || TEST_START, placed: {}, testSeen: {} };
    session.st = newStair(session.start);
    render(`
      <div class="result-card"><div class="bigicon burst">🔍</div>
        <h2>${esc(S.name)} 실력 알아보기</h2>
        <p>${subjects.map((k) => SUBJECTS[k].name).join(', ')} 문제를 풀어 봐요.</p>
        <p>정답은 알려 주지 않아요. 아는 만큼만 풀면 돼요.</p>
        <p>모르는 문제는 <b>🤔 모르겠어요</b>를 눌러요. 그래야 ${esc(S.name)}에게 딱 맞는 문제를 고를 수 있어요!</p></div>
      <button class="btn big" id="go">시작!</button>
      <div style="height:12px"></div><button class="btn big ghost" id="back">처음으로</button>`);
    on('#go', testQuestion);
    on('#back', home);
  }
  const newStair = (start) => ({ stage: start, passed: [], failed: [], block: [], log: [], asked: 0 });

  function testQuestion() {
    const st = session.st, k = session.subj;
    const q = makeQuestion(k, st.stage, session.testSeen);
    session.testSeen[q.seenKey] = (session.testSeen[q.seenKey] || 0) + 1;
    S.seen[q.seenKey] = (S.seen[q.seenKey] || 0) + 1; // 테스트에서 본 문제는 퀴즈에서 나중에 나오게
    session.q = q;
    session.answered = null;
    const info = SUBJECTS[k];
    const done = Object.keys(session.placed).length, total = done + session.queue.length;
    // 과목 하나에 보통 8~12문제 — 진행 막대는 대략적으로
    const progress = Math.min(0.97, (done + Math.min(st.asked / 10, 0.95)) / total);
    renderQuestion(q, `${info.name} 실력 확인`, progress, true);
    on('.opt', (e) => testAnswer(e.currentTarget, q.options[Number(e.currentTarget.dataset.i)] === q.answer));
    on('#dunno', (e) => testAnswer(e.currentTarget, false));
  }

  function testAnswer(btn, ok) {
    if (session.answered === session.q) return;
    session.answered = session.q;
    $app.querySelectorAll('.opt, #dunno').forEach((b) => { b.disabled = true; });
    btn.classList.add('picked');
    const st = session.st;
    st.block.push(ok); st.asked += 1;
    setTimeout(() => {
      if (st.block.length < TEST_PER_STAGE) return testQuestion();
      const c = st.block.filter(Boolean).length;
      st.log.push({ stage: st.stage, c, n: st.block.length });
      st.block = [];
      let place = null;
      if (c >= TEST_PASS) {
        st.passed.push(st.stage);
        if (st.stage >= TEST_MAX || st.failed.includes(st.stage + 1)) place = st.stage;
        else st.stage += 1;
      } else {
        st.failed.push(st.stage);
        if (st.stage <= 1) place = 1;
        else if (st.passed.includes(st.stage - 1)) place = st.stage - 1;
        else st.stage -= 1;
      }
      if (place === null) return testQuestion();
      subjectPlaced(place);
    }, 350);
  }

  function subjectPlaced(place) {
    const k = session.subj, sb = S.subj[k], st = session.st;
    const prev = sb.base;
    sb.base = place; sb.tested = today(); sb.testLog = st.log;
    sb.open = 1; sb.best = {}; sb.cleared = {}; sb.plays = {};
    S.levelLog.push({ date: today(), subj: k, to: place, why: prev ? `실력 다시 확인 (전: ${LEVELS[prev].name})` : '실력 알아보기' });
    session.placed[k] = place;
    save();
    session.queue.shift();
    const more = session.queue.length > 0;
    render(`
      <div class="top"><div class="who"></div>${coinHTML()}</div>
      <div class="result-card"><div class="bigicon burst">🎒</div>
        <h2>${SUBJECTS[k].name} 끝!</h2>
        <p style="font-size:24px;color:var(--ink);font-weight:800">끝까지 잘 풀었어요.</p>
        <p>이제 ${esc(S.name)}에게 딱 맞는 <b>레벨 1</b>부터 시작해요!</p></div>
      ${more
        ? `<button class="btn big" id="go">다음: ${SUBJECTS[session.queue[0]].name} ▶</button>
           <div style="height:12px"></div><button class="btn big ghost" id="rest">쉬었다 할래요</button>`
        : `<button class="btn big" id="done">다 했어요! ▶</button>`}`);
    on('#go', () => { session.subj = session.queue[0]; session.st = newStair(session.start); testQuestion(); });
    on('#rest', home);
    on('#done', testEnd);
  }

  function testEnd() {
    const names = Object.keys(session.placed).map((k) => SUBJECTS[k].name);
    S.history.push({ date: today(), mode: '실력 알아보기', subj: names.join('·'), c: null, n: null, earned: 0 });
    save();
    render(`
      <div class="top"><div class="who"></div>${coinHTML()}</div>
      <div class="result-card"><div class="bigicon burst">🏅</div>
        <h2>실력 알아보기 완료!</h2>
        <p>${names.join(', ')} 모두 레벨 1이 열렸어요.</p>
        <p>이제 문제를 맞히면 🪙 코인을 받아요!</p></div>
      <button class="btn big blue" id="home">퀴즈 하러 가기 ▶</button>`);
    on('#home', home);
  }

  /* ------------------------------------------------------------ 퀴즈 */
  function startPlay(which, lv) {
    const pool = which === 'mix' ? SUBJ_KEYS.filter((k) => S.subj[k].base) : [which];
    session = { mode: 'play', which, lv: lv || null, pool, idx: 0, results: [], earned: 0 };
    playQuestion();
  }

  function playQuestion() {
    if (session.idx >= ROUND_SIZE) return roundEnd();
    const k = session.which === 'mix' ? session.pool[session.idx % session.pool.length] : session.which;
    const lv = session.lv || S.subj[k].open;
    const stage = stageOf(k, lv);
    let q;
    const reviews = S.wrong.filter((w) => w.subj === k && w.level <= stage && w.id !== (session.q && session.q.id));
    if (reviews.length && Math.random() < 0.2) {
      const w = pick(reviews);
      q = Object.assign({}, w, { options: [...w.options].sort(() => Math.random() - 0.5), review: true });
    } else {
      q = makeQuestion(k, stage, S.seen);
    }
    q.kidLv = lv;
    session.q = q;
    session.answered = null;
    const label = session.which === 'mix' ? `${SUBJECTS[k].name} · 레벨 ${lv}` : `${SUBJECTS[k].name} 레벨 ${lv}`;
    renderQuestion(q, q.review ? `${label} · 다시 도전` : label, session.idx / ROUND_SIZE, false);
    on('.opt', (e) => playAnswer(Number(e.currentTarget.dataset.i)));
  }

  function renderQuestion(q, label, progress, isTest) {
    const info = SUBJECTS[q.subj];
    let pic = '';
    if (q.pic && typeof q.pic === 'object' && q.pic.svg) pic = `<div>${q.pic.svg}</div>`;
    else if (q.pic) pic = `<div class="qpic ${[...q.pic].length > 8 ? 'many' : ''}">${esc(q.pic)}</div>`;
    const longOpt = q.options.some((o) => [...o].length > 7);
    const optCls = longOpt ? 'one' : (q.options.length === 3 && q.options.every((o) => [...o].length <= 4) ? 'three' : '');
    const isEq = /^[0-9 +−×÷.=?]+$/.test(q.text);
    const opts = q.options.map((o, i) => (q.optSvg && q.optSvg[o]
      ? `<button class="opt picopt" data-i="${i}" aria-label="그림 ${i + 1}">${q.optSvg[o]}</button>`
      : `<button class="opt ${isEmojiOnly(o) ? 'emoji' : ''}" data-i="${i}">${esc(o)}</button>`)).join('');
    render(`
      <div class="top"><button class="icon-btn" id="quit" aria-label="그만하기">🏠</button>
        <div class="who"></div>${coinHTML()}</div>
      <div class="qhead" style="--c:${info.color}"><span class="tagpill">${esc(label)}</span>
        <div class="progress"><i style="width:${progress * 100}%"></i></div></div>
      <div class="qcard"><div class="qtext ${isEq ? 'eq' : q.text.length > 30 ? 'long' : ''}">${esc(q.text)}</div>${pic}</div>
      <div class="opts ${optCls}">${opts}</div>
      ${isTest ? '<button class="btn big ghost dunno" id="dunno">🤔 모르겠어요</button>' : ''}
      <div id="fb"></div>`);
    on('#quit', () => { if (session.mode === 'play' && session.results.length) roundEnd(); else home(); });
  }

  function playAnswer(i) {
    const q = session.q;
    if (session.answered === q) return;
    session.answered = q;
    const ok = q.options[i] === q.answer;
    $app.querySelectorAll('.opt').forEach((b, j) => {
      b.disabled = true;
      const o = q.options[j];
      if (o === q.answer) { b.classList.add('right'); b.insertAdjacentHTML('beforeend', '<span class="mark">⭕</span>'); }
      else if (j === i) { b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', '<span class="mark">❌</span>'); }
      else b.classList.add('dim');
    });
    record(q, ok);
    let gain = 0, extra = '';
    if (ok) {
      gain = 1;
      S.streak += 1; S.bestStreak = Math.max(S.bestStreak, S.streak);
      if (S.streak % 5 === 0) { gain += 2; extra = `<br>🔥 ${S.streak}개 연속! 보너스 🪙+2`; }
    } else S.streak = 0;
    if (gain) { addTokens(gain); session.earned += gain; }
    session.results.push(ok);
    save();
    const fb = document.getElementById('fb');
    fb.innerHTML = ok
      ? `<div class="fb ok"><div class="t">${pick(PRAISE)} 🪙+1</div><div class="ex">${esc(q.exp)}${extra}</div>
         <button class="btn" id="next" style="background:var(--good)">다음 ▶</button></div>`
      : `<div class="fb no"><div class="t">${pick(CHEER)} ${q.optSvg ? '정답은 ⭕ 표시한 그림' : `정답은 "${esc(q.answer)}"`}</div><div class="ex">${esc(q.exp)}</div>
         <button class="btn" id="next">다음 ▶</button></div>`;
    on('#next', () => { session.idx += 1; playQuestion(); });
    setTimeout(() => fb.scrollIntoView({ behavior: 'smooth', block: 'end' }), 60);
  }

  function record(q, ok) {
    const sb = S.subj[q.subj];
    sb.n += 1; if (ok) sb.c += 1;
    const tk = `${q.subj}|${q.tag}`;
    S.tags[tk] = S.tags[tk] || { c: 0, n: 0 };
    S.tags[tk].n += 1; if (ok) S.tags[tk].c += 1;
    if (q.seenKey) S.seen[q.seenKey] = (S.seen[q.seenKey] || 0) + 1;
    S.wrong = S.wrong.filter((w) => w.id !== q.id);
    if (!ok) {
      const { id, seenKey, subj, level, tag, text, pic, options, answer, exp, optSvg } = q;
      S.wrong.push({ id, seenKey, subj, level, tag, text, pic, options, answer, exp, optSvg: optSvg || null, date: today() });
      if (S.wrong.length > 60) S.wrong.shift();
    }
  }

  function roundEnd() {
    const r = session.results, c = r.filter(Boolean).length;
    const single = session.which !== 'mix' ? session.which : null;
    const lv = session.lv;
    let clearMsg = '';
    if (single && lv && r.length >= ROUND_SIZE) {
      const sb = S.subj[single];
      sb.plays[lv] = (sb.plays[lv] || 0) + 1;
      sb.best[lv] = Math.max(sb.best[lv] || 0, c);
      if (c >= CLEAR_SCORE && !sb.cleared[lv]) {
        sb.cleared[lv] = today();
        addTokens(5); session.earned += 5;
        if (lv < 3) {
          sb.open = Math.max(sb.open, lv + 1);
          clearMsg = `<div class="lvlist"><div>🎉 레벨 ${lv} 통과! 레벨 ${lv + 1}이 열렸어요! 🪙+5</div></div>`;
        } else {
          clearMsg = `<div class="lvlist"><div>🏆 레벨 3까지 모두 통과! 🪙+5<br>실력을 다시 알아보면 더 높은 문제가 나와요.</div></div>`;
        }
        S.levelLog.push({ date: today(), subj: single, to: stageOf(single, lv), why: `레벨 ${lv} 통과 (${c}/${r.length})` });
      } else if (c < CLEAR_SCORE && !sb.cleared[lv]) {
        clearMsg = `<p>${CLEAR_SCORE}개 맞히면 레벨 ${lv} 통과예요. 조금만 더!</p>`;
      }
    }
    S.history.push({ date: today(), mode: lv ? `레벨 ${lv}` : '골고루', subj: single ? SUBJECTS[single].name : '골고루', c, n: r.length, earned: session.earned });
    if (S.history.length > 150) S.history.shift();
    save();
    const ratio = r.length ? c / r.length : 0;
    const icon = ratio >= 0.9 ? '🏆' : ratio >= 0.7 ? '🌟' : ratio >= 0.4 ? '😊' : '💪';
    const msg = ratio >= 0.9 ? '거의 다 맞혔어요! 대단해요!' : ratio >= 0.7 ? '아주 잘했어요!' : ratio >= 0.4 ? '잘하고 있어요. 틀린 문제는 다음에 또 나와요!' : '어려웠지요? 조금씩 하면 쑥쑥 늘어요!';
    const which = session.which;
    const nextLv = single && lv && S.subj[single].open > lv && c >= CLEAR_SCORE && lv < 3 ? lv + 1 : null;
    render(`
      <div class="top"><div class="who"></div>${coinHTML()}</div>
      <div class="result-card"><div class="bigicon burst">${icon}</div>
        <h2>${r.length}문제 중 ${c}개 맞혔어요!</h2>
        <div class="dots">${r.map((x) => `<span class="${x ? 'o' : 'x'}">${x ? '○' : '×'}</span>`).join('')}</div>
        <p>${msg}</p>
        ${clearMsg}
        <p style="font-size:26px;color:var(--ink);font-weight:800">받은 코인 🪙 ${session.earned}개</p></div>
      ${nextLv ? `<button class="btn big blue" id="nextLv">레벨 ${nextLv} 도전! ▶</button><div style="height:12px"></div>` : ''}
      <button class="btn big" id="again">한 판 더!</button>
      <div style="height:12px"></div><button class="btn big ghost" id="home">${single ? '레벨 고르기' : '처음으로'}</button>`);
    on('#nextLv', () => startPlay(which, nextLv));
    on('#again', () => startPlay(which, lv));
    on('#home', () => (single ? levelSelect(single) : home()));
  }

  /* ------------------------------------------------------------ 어른 화면 */
  function parent() {
    const subjCards = SUBJ_KEYS.map((k) => {
      const sb = S.subj[k], info = SUBJECTS[k];
      const acc = sb.n ? Math.round((sb.c / sb.n) * 100) : null;
      const tags = Object.entries(S.tags).filter(([t]) => t.startsWith(k + '|'))
        .map(([t, v]) => ({ tag: t.split('|')[1], ...v, acc: v.c / v.n }));
      const weak = tags.filter((t) => t.n >= 3 && t.acc < 0.6).sort((a, b) => a.acc - b.acc);
      const strong = tags.filter((t) => t.n >= 4 && t.acc >= 0.85);
      const lvRows = sb.base ? [1, 2, 3].map((lv) => {
        const st = stageOf(k, lv);
        const state = sb.cleared[lv] ? '✓ 통과' : lv <= sb.open ? '열림' : '잠김';
        const info2 = [sb.cleared[lv] ? sb.cleared[lv].slice(5) : '', sb.best[lv] != null ? `최고 ${sb.best[lv]}/${ROUND_SIZE} · ${sb.plays[lv] || 0}판` : ''].filter(Boolean).join(' · ');
        return `<tr><td style="white-space:nowrap"><b>레벨 ${lv}</b></td><td>${stageLabel(st)}<div class="small">${esc(LEVEL_GOALS[k][st])}</div></td>
          <td style="white-space:nowrap">${state}${info2 ? `<div class="small">${info2}</div>` : ''}</td></tr>`;
      }).join('') : '';
      const testRows = (sb.testLog || []).map((t) => `${LEVELS[t.stage].name} ${t.c}/${t.n}${t.c >= TEST_PASS ? '✓' : '✗'}`).join(' → ');
      return `<div class="pcard" style="--c:${info.color}">
        <div class="h"><span style="color:${info.color}">●</span><span class="grow">${info.name}</span>
          ${sb.base ? `<span>기준: ${stageLabel(sb.base)}</span>` : '<span class="small">실력 확인 전</span>'}</div>
        ${sb.base ? `<div class="small">실력 확인 ${sb.tested} · 테스트 과정: ${testRows}</div>
          <table style="margin:8px 0">${lvRows}</table>` : ''}
        ${acc !== null ? `<div>퀴즈 정답률 ${acc}% (${sb.c}/${sb.n})</div><div class="bar"><i style="width:${acc}%"></i></div>` : ''}
        ${weak.length ? `<div>약한 부분: ${weak.map((t) => `<span class="weak">${esc(t.tag)} ${t.c}/${t.n}</span>`).join('')}</div>` : ''}
        ${strong.length ? `<div>잘하는 부분: ${strong.map((t) => `<span class="strong">${esc(t.tag)} ${t.c}/${t.n}</span>`).join('')}</div>` : ''}
        <div class="row" style="margin-top:8px">
          <button class="btn ghost" data-retest="${k}">실력 다시 확인</button>
          ${sb.base ? `<button class="btn ghost" data-down="${k}">기준 −</button><button class="btn ghost" data-up="${k}">기준 +</button>` : ''}
        </div></div>`;
    }).join('');

    const wrongRows = S.wrong.slice(-12).reverse().map((w) =>
      `<tr><td>${SUBJECTS[w.subj].name}</td><td>${esc(w.text)}${w.pic && typeof w.pic === 'string' ? ' ' + esc(w.pic) : ''}</td><td><b>${w.optSvg ? '(그림)' : esc(w.answer)}</b></td></tr>`).join('');
    const histRows = S.history.slice(-10).reverse().map((h) =>
      `<tr><td>${h.date}</td><td>${esc(h.subj)} · ${esc(h.mode)}</td><td>${h.n ? `${h.c}/${h.n}` : '-'}</td><td>${h.earned ? `🪙${h.earned}` : ''}</td></tr>`).join('');
    const logRows = S.levelLog.slice(-10).reverse().map((l) =>
      `<tr><td>${l.date}</td><td>${SUBJECTS[l.subj].name}</td><td>${LEVELS[l.to].name}</td><td class="small">${esc(l.why)}</td></tr>`).join('');

    render(`<div class="parent">
      <div class="top"><button class="icon-btn" id="back" aria-label="돌아가기">◀</button>
        <div class="who">어른 화면</div>${coinHTML()}</div>
      <div class="pcard">
        <div class="h">아이 이름</div>
        <div class="row" style="align-items:center;margin-top:8px">
          <input type="text" id="nameIn" value="${esc(S.name)}" maxlength="10">
          <button class="btn" id="saveName" style="flex:0 0 auto">저장</button></div>
        <div class="small" style="margin-top:8px">모은 코인 🪙 ${S.tokens} · 최고 연속 정답 ${S.bestStreak}개</div>
        <div class="row" style="margin-top:8px;align-items:center">
          <span class="small">코인 쓰기(보상으로 바꿔 줄 때):</span>
          <button class="btn ghost spend" data-spend="1">−1</button><button class="btn ghost spend" data-spend="5">−5</button><button class="btn ghost spend" data-spend="10">−10</button></div>
      </div>

      <h2>과목별 수준</h2>
      ${subjCards}
      <div class="pcard small">
        <b>단계</b>(문제 난이도): 🌱새싹 5살 · 🌿잎새 6살 · 🌷꽃봉오리 7살·입학 준비 · 🌸꽃 초1 · 🍎열매 초2 · 🌳나무 초3 · 🌲숲 초4<br>
        <b>실력 확인</b>: 꽃봉오리부터 한 단계에 ${TEST_PER_STAGE}문제, ${TEST_PASS}개 이상이면 통과해서 위로, 아니면 아래로. 통과한 가장 높은 단계(최고 열매)가 <b>기준</b>이에요. 코인은 주지 않아요.<br>
        <b>아이 레벨</b>: 레벨 1 = 기준 단계, 레벨 2 = 한 단계 위, 레벨 3 = 두 단계 위. 한 판 ${ROUND_SIZE}문제 중 ${CLEAR_SCORE}개 이상이면 다음 레벨이 열려요.<br>
        "기준 −/+"로 바꾸면 그 과목의 레벨 통과 기록이 처음부터 시작해요.</div>

      <h2>최근 틀린 문제 (다음 판에 가끔 다시 나와요)</h2>
      <div class="pcard">${wrongRows ? `<table>${wrongRows}</table>` : '<span class="small">아직 없어요.</span>'}</div>

      <h2>최근 기록</h2>
      <div class="pcard">${histRows ? `<table>${histRows}</table>` : '<span class="small">아직 없어요.</span>'}</div>

      <h2>기준·레벨 바뀐 기록</h2>
      <div class="pcard">${logRows ? `<table>${logRows}</table>` : '<span class="small">아직 없어요.</span>'}</div>

      <h2>전부 지우기</h2>
      <div class="pcard">
        <div class="small">레벨·코인·기록이 모두 지워져요. 아래 칸에 <b>초기화</b> 라고 써야 버튼이 눌려요.</div>
        <div class="row" style="align-items:center;margin-top:8px">
          <input type="text" id="resetIn" placeholder="초기화" maxlength="5">
          <button class="btn" id="resetBtn" style="flex:0 0 auto;background:var(--bad)" disabled>지우기</button></div>
      </div>
      <div class="ver">v${APP_VERSION}</div>
    </div>`);

    on('#back', home);
    on('#saveName', () => { const v = document.getElementById('nameIn').value.trim(); if (v) { S.name = v; save(); parent(); } });
    on('[data-spend]', (e) => { S.tokens = Math.max(0, S.tokens - Number(e.currentTarget.dataset.spend)); save(); parent(); });
    on('[data-retest]', (e) => testIntro([e.currentTarget.dataset.retest]));
    const shift = (k, d) => {
      const sb = S.subj[k], nb = sb.base + d;
      if (nb < 1 || nb > TEST_MAX) return;
      sb.base = nb; sb.open = 1; sb.best = {}; sb.cleared = {}; sb.plays = {};
      S.levelLog.push({ date: today(), subj: k, to: nb, why: `어른이 기준을 ${d > 0 ? '올림' : '내림'}` });
      save(); parent();
    };
    on('[data-up]', (e) => shift(e.currentTarget.dataset.up, 1));
    on('[data-down]', (e) => shift(e.currentTarget.dataset.down, -1));
    const resetIn = document.getElementById('resetIn'), resetBtn = document.getElementById('resetBtn');
    resetIn.addEventListener('input', () => { resetBtn.disabled = resetIn.value.trim() !== '초기화'; });
    resetBtn.addEventListener('click', () => { if (resetIn.value.trim() !== '초기화') return; S = freshState(); save(); home(); });
  }

  /* ------------------------------------------------------------ 새 버전 감지 */
  let updateReady = null, updateDismissed = false, lastCheck = 0;
  async function checkUpdate() {
    if (location.protocol === 'file:' || !navigator.onLine) return;
    if (Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    try {
      const res = await fetch(location.pathname + '?v=' + Date.now(), { cache: 'no-store' });
      const txt = await res.text();
      const m = txt.match(/APP_VERSION\s*=\s*'([^']+)'/);
      if (m && m[1] !== APP_VERSION) { updateReady = m[1]; if (!session) home(); }
    } catch (e) { /* 오프라인이면 그냥 넘어간다 */ }
  }
  function showUpdateModal() {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);display:grid;place-items:center;z-index:9;padding:16px';
    box.innerHTML = `<div class="result-card" style="max-width:480px;width:100%"><div class="bigicon">🎁</div>
      <h2>새 버전이 나왔어요!</h2><p>지금 v${APP_VERSION} → 새 버전 v${esc(updateReady)}</p>
      <button class="btn big blue" id="mUpd">🔄 새 버전으로 바꾸기</button><div style="height:10px"></div>
      <button class="btn big ghost" id="mLater">나중에</button></div>`;
    document.body.appendChild(box);
    box.querySelector('#mUpd').addEventListener('click', doUpdate);
    box.querySelector('#mLater').addEventListener('click', () => { updateDismissed = true; box.remove(); });
  }
  function doUpdate() { location.replace(location.pathname + '?v=' + Date.now()); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  window.addEventListener('online', checkUpdate);
  setInterval(checkUpdate, 10 * 60 * 1000);

  // 자동 검증용 손잡이 — 주소에 ?test 가 있을 때만
  if (/[?&]test\b/.test(location.search)) window.__T = { get q() { return session && session.q; }, get S() { return S; } };

  home();
})();
