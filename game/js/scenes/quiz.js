// 퀴즈 화면 — 진행 규칙은 js/quizcore.js (퀴즈 앱과 같음).
// 코인은 판이 끝날 때만 (문제 푸는 동안엔 코인을 숨기고 ⭐ 스탬프만 보여 준다 — 2026-12-05 사용자 결정)
import { h, bgStyle, resources, wait, toast } from '../ui.js?v=2026-12-10f';
const MBB = window.MBB;

const PRAISE = ['딩동댕!', '정답이에요!', '우와, 맞았어요!', '최고예요!', '척척박사!'];
const CHEER = ['괜찮아요!', '아깝다!', '다음엔 맞힐 수 있어요!'];
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

export default function quiz(root, { go, S, app }) {
  const Qz = MBB.Quiz, Store = MBB.Store;
  const Q = Qz.state(S);
  const rng = Store.rng('quiz');
  const perDay = () => (S.settings.quizRounds == null ? Qz.ROUNDS_PER_DAY : S.settings.quizRounds);
  const today = Store.today();
  try { if (Qz.importOld(S, localStorage.getItem('quiz-adventure-v2'))) app.toast('퀴즈 모험에서 푼 실력을 가져왔어요!', 2500); } catch (e) { /* 없음 */ }
  Store.save();

  const body = h('main', { class: 'qz-body' });
  const resBox = h('div', {});
  const top = h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => (session ? quit() : go('home')) }, '◀ 집'),
    h('h1', {}, '✏️ 퀴즈'), h('div', { class: 'grow' }), resBox);
  root.append(h('div', { class: 'scene quiz', style: bgStyle('lab', 0.78) }, top, body));
  // 코인은 고르기·결과 화면에서만 보인다
  const showRes = (on) => resBox.replaceChildren(...(on ? [resources(S)] : []));
  let session = null;

  const dots = (k) => h('span', { class: 'lvdots' }, [1, 2, 3].map((lv) => {
    const sb = Q.subj[k];
    return h('i', { class: sb.cleared[lv] ? 'done' : lv <= sb.open ? 'open' : '' }, ['', '①', '②', '③'][lv]);
  }));
  const left = () => Qz.roundsLeft(Q, perDay(), today);
  const rotate = () => S.settings.quizRotate !== false; // 돌아가며 하기 (부모 모드에서 끌 수 있음)
  const isLocked = (k) => Qz.locked(Q, k, rotate());
  const others = (k) => Qz.KEYS.filter((x) => x !== k && !Q.cycle.includes(x)).map((x) => Qz.SUBJ[x].n).join('·');
  const lockedToast = (k) => app.toast(`${Qz.SUBJ[k].n}은(는) 이번에 했어요! ${others(k)}을(를) 한 번씩 하면 다시 할 수 있어요.`, 3000);

  // ---------- 1. 과목 고르기 ----------
  // 🍬 스탬프판 완성 (2026-12-10): 한 장(30칸) 다 채우면 사탕 30개 — 스탬프판에서 🍬 를 눌러 받는다
  const anyGift = () => Qz.KEYS.some((k) => Qz.unclaimed(Q, k) > 0);

  function menu() {
    session = null;
    showRes(true);
    const anyBase = Qz.KEYS.some((k) => Q.subj[k].base);
    const l = left();
    body.replaceChildren(
      h('div', { class: 'qz-subjs' }, Qz.KEYS.map((k) => {
        const s = Qz.SUBJ[k], sb = Q.subj[k];
        const lk = isLocked(k);
        return h('button', { class: `qz-subj ${lk ? 'done' : ''}`, style: { '--sc': s.c }, onclick: () => (!sb.base ? testIntro([k]) : lk ? lockedToast(k) : levels(k)) },
          h('span', { class: 'qz-stampn' }, `⭐ ${Q.stamps[k] || 0}`),
          h('div', { class: 'qz-ic' }, s.ic), h('div', { class: 'qz-n' }, s.n),
          !sb.base ? h('div', { class: 'qz-s' }, '🔍 실력 알아보기') : lk ? h('div', { class: 'qz-s' }, '✅ 했어요! 다른 과목 먼저') : dots(k));
      })),
      h('div', { class: 'row qz-row' },
        anyBase ? h('button', { class: 'btn big blue', onclick: () => start('mix', null) }, '🌈 골고루 퀴즈') : null,
        h('button', { class: `btn big gold ${anyGift() ? 'has-gift' : ''}`, onclick: stampBoard }, '⭐ 스탬프판', anyGift() ? h('span', { class: 'gift-dot' }, '🍬!') : null),
        !Qz.KEYS.every((k) => Q.subj[k].base) ? h('button', { class: 'btn big ghost', onclick: () => testIntro(Qz.KEYS.filter((k) => !Q.subj[k].base)) }, '🔍 남은 과목 알아보기') : null),
      rotate() ? h('div', { class: 'qz-cycle' }, '이번 바퀴: ', ...Qz.KEYS.map((k) => h('span', { class: Q.cycle.includes(k) ? 'on' : '' }, `${Q.cycle.includes(k) ? '✅' : '⬜'} ${Qz.SUBJ[k].n}`)),
        h('small', {}, ' — 네 과목을 한 번씩 하면 다시 처음부터')) : '', // null 은 replaceChildren 에서 "null" 글자로 찍힘
      h('div', { class: 'qz-note' },
        h('div', {}, '10문제를 끝까지 풀면 코인을 받아요: 10개 🪙4 · 8~9개 🪙3 · 6~7개 🪙2 · 그 밖 🪙1 · 레벨 처음 통과 🪙+3'),
        h('div', { class: 'qz-dayleft' }, l === Infinity ? '오늘은 판 제한이 없어요' : l > 0 ? `오늘 코인 받는 판이 ${l}번 남았어요` : '오늘 코인 판은 다 했어요! 지금부터는 연습판 (⭐ 스탬프는 계속 모여요)')));
  }

  // ---------- 스탬프판 ----------
  function stampBoard() {
    showRes(false);
    body.replaceChildren(h('div', { class: 'qz-board' },
      h('h2', {}, '⭐ 스탬프판'),
      h('p', { class: 'muted' }, `맞히면 ⭐ 하나, 틀렸던 문제를 다시 맞히면 ⭐ 하나 더! ${Qz.BOARD}칸을 다 채우면 🍬 사탕 ${Qz.BOARD_CANDY}개!`),
      ...Qz.KEYS.map((k) => {
        const s = Qz.SUBJ[k], b = Qz.board(Q, k);
        return h('div', { class: 'qz-brow', style: { '--sc': s.c } },
          h('div', { class: 'qz-bname' }, h('b', {}, `${s.ic} ${s.n}`),
            // 받을 사탕이 있으면 '완성 N장' 자리에 받기 버튼 (줄 높이가 그대로라 화면 밖으로 안 밀림)
            ...(Qz.unclaimed(Q, k) ? [h('button', { class: 'btn small gold qz-claim', onclick: () => claim(k) }, `🍬 ${Qz.unclaimed(Q, k) * Qz.BOARD_CANDY}개 받기!`)]
              : [h('span', {}, `완성 ${b.boards}장 `, b.boards ? h('span', { class: 'qz-medals' }, '🏅'.repeat(Math.min(b.boards, 3))) : null), h('span', { class: 'qz-togo' }, `🍬까지 ${Qz.BOARD - b.cur}개`)])),
          h('div', { class: 'qz-slots' }, Array.from({ length: Qz.BOARD }, (_, i) => h('i', { class: i < b.cur ? 'on' : '' }, i < b.cur ? '⭐' : ''))));
      }),
      h('button', { class: 'btn big ghost', onclick: menu }, '돌아가기')));
    window.__quiz = { board: true, claim };
  }
  function claim(k) {
    const n = Qz.claimBoard(S, k);
    if (!n) return;
    Store.save();
    app.sfx('fanfare');
    toast(`🍬 사탕 ${n}개를 받았어요! 지금 사탕 ${S.candy}개`, 2600);
    stampBoard();
  }

  // ---------- 2. 레벨 고르기 ----------
  function levels(k) {
    const s = Qz.SUBJ[k], sb = Q.subj[k];
    body.replaceChildren(h('div', { class: 'qz-levels', style: { '--sc': s.c } },
      h('h2', {}, `${s.ic} ${s.n}`),
      h('div', { class: 'qz-lvrow' }, [1, 2, 3].map((lv) => {
        const open = lv <= sb.open;
        return h('button', { class: `qz-lv ${open ? '' : 'locked'} ${sb.cleared[lv] ? 'done' : ''}`, onclick: () => open && start(k, lv) },
          h('b', {}, `레벨 ${lv}`), h('span', {}, sb.cleared[lv] ? '⭐ 통과!' : open ? `최고 ${sb.best[lv] || 0}/10` : '🔒'));
      })),
      sb.cleared[3] ? h('button', { class: 'btn big gold', onclick: () => testIntro([k], Math.min(5, sb.base + 2)) }, '🔍 실력 다시 알아보기 (더 어려운 문제!)') : null,
      h('button', { class: 'btn big ghost', onclick: menu }, '과목 고르기')));
  }

  // ---------- 3. 실력 알아보기 ----------
  function testIntro(keys, startStage) {
    showRes(false);
    body.replaceChildren(h('div', { class: 'qz-card center' },
      h('div', { class: 'qz-big' }, '🔍'), h('h2', {}, `${keys.map((k) => Qz.SUBJ[k].n).join(', ')} 실력 알아보기`),
      h('p', {}, '정답은 알려 주지 않아요. 아는 만큼만 풀면 돼요.'),
      h('p', {}, '모르는 문제는 🤔 모르겠어요 를 눌러요. 그래야 딱 맞는 문제가 나와요!'),
      h('div', { class: 'row' }, h('button', { class: 'btn big red', onclick: () => { session = { mode: 'test', keys: keys.slice(), k: keys[0], st: Qz.newStair(startStage), startStage }; ask(); } }, '시작!'),
        h('button', { class: 'btn big ghost', onclick: menu }, '나중에'))));
  }

  // ---------- 4. 퀴즈 한 판 ----------
  // 🌈 골고루: 영어는 한 문제 걸러 한 번 (10문제 중 5문제) — 2026-12-10 사용자 요청 "영어 문장·단어에 많이 노출"
  function mixPool() {
    const ks = Qz.KEYS.filter((k) => Q.subj[k].base);
    if (!ks.includes('english') || ks.length < 2) return ks;
    return ks.filter((k) => k !== 'english').flatMap((k) => ['english', k]);
  }
  function start(which, lv) {
    session = { mode: 'play', which, lv, idx: 0, results: [], stamps: 0, pool: which === 'mix' ? mixPool() : [which] };
    ask();
  }

  function ask() {
    showRes(false);
    let q, label, progress;
    if (session.mode === 'test') {
      q = Qz.question({ ...Q, wrong: [] }, session.k, session.st.stage, rng, session.q && session.q.id, true); // 레벨 테스트는 골고루
      Q.seen[q.id] = (Q.seen[q.id] || 0) + 1;
      label = `${Qz.SUBJ[session.k].n} 실력 확인`;
      progress = Math.min(0.95, session.st.asked / 10);
    } else {
      if (session.idx >= Qz.ROUND) return end();
      const k = session.which === 'mix' ? session.pool[session.idx % session.pool.length] : session.which;
      const lv = session.lv || Q.subj[k].open;
      q = Qz.question(Q, k, Qz.stageOf(Q, k, lv), rng, session.q && session.q.id);
      label = `${Qz.SUBJ[k].n} 레벨 ${lv}${q.review ? ' · 다시 도전' : ''}`;
      progress = session.idx / Qz.ROUND;
    }
    session.q = q;
    session.answered = false;
    const s = Qz.SUBJ[q.subj];
    const picEl = q.svg ? h('div', { class: 'qz-svg', html: q.svg }) : q.pic ? h('div', { class: `qz-pic ${[...q.pic].length > 6 ? 'many' : ''}` }, q.pic) : null;
    const long = q.choices.some((c) => [...c].length > 7);
    // 영어는 소리로 같이 읽어 준다 (tools/gen-quiz-voice.py → MBB.QVOICE) — 2026-12-06 사용자 요청
    const qv = q.subj === 'english' && MBB.QVOICE ? MBB.QVOICE[q.id] : null;
    const vf = (f) => `assets/voice/quiz/${f}`;
    const sayChoice = (c) => qv && qv.c && qv.c[c] ? qv.c[c].map(vf) : null;
    const opts = h('div', { class: `qz-opts ${long ? 'one' : ''} n${q.choices.length}` }, q.choices.map((c, i) =>
      h('div', { class: 'qz-ow' },
        h('button', { class: `qz-opt ${q.choiceSvg ? 'pic' : ''} ${sayChoice(c) ? 'has-say' : ''}`, onclick: () => choose(i) }, q.choiceSvg ? h('span', { html: q.choiceSvg[i] }) : c),
        sayChoice(c) ? h('button', { class: 'qz-say', 'aria-label': '듣기', onclick: () => app.play(sayChoice(c)) }, '🔊') : null)));
    const fb = h('div', { class: 'qz-fb' });
    const got = session.mode === 'play' ? h('span', { class: 'qz-got' }, `⭐ ${session.stamps}`) : null;
    body.replaceChildren(h('div', { class: 'qz-q', style: { '--sc': s.c } },
      h('div', { class: 'qz-head' }, h('span', { class: 'qz-tag' }, label), h('div', { class: 'qz-prog' }, h('i', { style: { width: `${progress * 100}%` } })), got),
      // 패드 가로 화면 한 장에 다 들어가게: 왼쪽 = 질문·그림, 오른쪽 = 보기·피드백 (스크롤 없이)
      h('div', { class: `qz-card qz-left ${picEl ? '' : 'nopic'}` },
        qv ? h('button', { class: 'qz-sayq', onclick: () => speak() }, '🔊 다시 듣기') : null,
        h('div', { class: `qz-text ${q.prompt.length > 30 ? 'long' : ''}` }, q.prompt), picEl),
      h('div', { class: 'qz-right' }, opts,
        session.mode === 'test' ? h('button', { class: 'btn big ghost qz-dunno', onclick: () => choose(-1) }, '🤔 모르겠어요') : null,
        fb)));
    session.opts = opts; session.fb = fb;
    // 질문 → 보기 차례로 (화면에 보이는 순서)
    function speak() { if (!qv) return; app.play([...qv.p.map(vf), ...q.choices.flatMap((c) => sayChoice(c) || [])], 350); }
    session.sayAnswer = () => { const f = sayChoice(q.choices[q.answer]); if (f) setTimeout(() => app.play(f), 500); };
    if (qv) setTimeout(speak, 250);
    window.__quiz = { q, choose, mode: session.mode, voice: qv };
  }

  async function choose(i) {
    if (session.answered) return;
    session.answered = true;
    const q = session.q;
    const btns = [...session.opts.querySelectorAll('.qz-opt')];
    btns.forEach((b) => (b.disabled = true));
    if (session.mode === 'test') {
      if (i >= 0) btns[i].classList.add('picked');
      app.sfx('tap');
      await wait(350);
      const r = Qz.stairAnswer(session.st, i === q.answer);
      if (!r.done) return ask();
      Qz.place(Q, session.k, r.place, today);
      Store.save();
      session.keys.shift();
      return placed();
    }
    const r = Qz.answer(Q, q, i);
    session.stamps += r.stamps;
    session.results.push(r.ok);
    Store.save();
    // 30번째 ⭐: 판 완성 알림만 (사탕은 스탬프판에서 눌러 받기)
    if (r.stamps && Math.floor(Q.stamps[q.subj] / Qz.BOARD) > Math.floor((Q.stamps[q.subj] - r.stamps) / Qz.BOARD)) { app.sfx('fanfare'); toast(`🎉 ${Qz.SUBJ[q.subj].n} 스탬프판 완성! ⭐ 스탬프판에서 🍬 사탕을 받아요!`, 3200); }
    btns.forEach((b, j) => {
      if (j === q.answer) { b.classList.add('right'); b.append(h('b', { class: 'qz-mark' }, '⭕')); }
      else if (j === i) { b.classList.add('wrong'); b.append(h('b', { class: 'qz-mark' }, '❌')); }
      else b.classList.add('dim');
    });
    app.sfx(r.ok ? 'right' : 'wrong');
    if (r.ok) app.sfx('star');
    session.sayAnswer(); // 영어면 정답 단어를 한 번 더
    const gotEl = session.opts.parentNode.querySelector('.qz-got');
    if (gotEl) gotEl.textContent = `⭐ ${session.stamps}`;
    const ans = q.choiceSvg ? '⭕ 표시한 그림' : `"${q.choices[q.answer]}"`;
    session.fb.replaceChildren(h('div', { class: `qz-fbbox ${r.ok ? 'ok' : 'no'}` },
      h('div', { class: 'qz-fbt' }, r.ok ? (r.review ? '다시 도전 성공! ⭐⭐' : `${pickOne(PRAISE)} ⭐`) : `${pickOne(CHEER)} 정답은 ${ans}`),
      h('div', { class: 'qz-ex' }, q.explain),
      h('button', { class: 'btn big', onclick: () => { session.idx++; ask(); } }, session.idx + 1 >= Qz.ROUND ? '결과 보기 ▶' : '다음 ▶')));
    window.__quiz.next = () => { session.idx++; ask(); };
  }

  function placed() {
    const more = session.keys.length > 0;
    const unlocked = !!S.quizGate; // 실력 알아보기를 끝까지 해도 풀림
    delete S.quizGate;
    Store.save();
    body.replaceChildren(h('div', { class: 'qz-card center' },
      h('div', { class: 'qz-big' }, '🎒'), h('h2', {}, `${Qz.SUBJ[session.k].n} 끝! 끝까지 잘 풀었어요.`),
      h('p', {}, '이제 딱 맞는 레벨 1부터 시작해요. 10문제를 끝까지 풀면 🪙 코인을 받아요!'),
      unlocked ? h('div', { class: 'qz-clear' }, '🔓 배틀이 다시 열렸어요!') : null,
      h('div', { class: 'row' },
        more ? h('button', { class: 'btn big red', onclick: () => { session.k = session.keys[0]; session.st = Qz.newStair(session.startStage); session.q = null; ask(); } }, `다음: ${Qz.SUBJ[session.keys[0]].n} ▶`) : null,
        h('button', { class: `btn big ${more ? 'ghost' : 'blue'}`, onclick: menu }, more ? '쉬었다 할래요' : '퀴즈 하러 가기 ▶'))));
    window.__quiz = { placed: true };
  }

  function end() {
    const r = session.results, c = r.filter(Boolean).length;
    const single = session.which !== 'mix' ? session.which : null;
    const lv = session.lv;
    const res = Qz.roundEnd(Q, single, lv, c, r.length, perDay(), today);
    S.coins += res.coins;
    S.candy = (S.candy || 0) + res.candy;
    const unlocked = !!S.quizGate; // 관장을 이긴 뒤 잠긴 배틀이 풀림
    delete S.quizGate;
    Q.history = Q.history || [];
    Q.history.unshift({ d: today, subj: single || 'mix', lv: lv || 0, c, n: r.length, coins: res.coins, practice: res.practice });
    Q.history.length = Math.min(Q.history.length, 60);
    Store.save();
    showRes(true);
    const ratio = r.length ? c / r.length : 0;
    app.sfx(res.coins ? 'coin' : 'star');
    setTimeout(() => app.sfx(ratio >= 0.7 ? 'fanfare' : 'star'), 250);
    const icon = ratio >= 0.9 ? '🏆' : ratio >= 0.7 ? '🌟' : ratio >= 0.4 ? '😊' : '💪';
    const msg = ratio >= 0.9 ? '거의 다 맞혔어요! 대단해요!' : ratio >= 0.7 ? '아주 잘했어요!' : ratio >= 0.4 ? '잘하고 있어요. 틀린 문제는 다음에 또 나와요!' : '어려웠지요? 조금씩 하면 쑥쑥 늘어요!';
    const plays = Math.floor(S.coins / MBB.Gacha.PRICE);
    const l = left();
    body.replaceChildren(h('div', { class: 'qz-card center' },
      h('div', { class: 'qz-big' }, icon), h('h2', {}, `${r.length}문제 중 ${c}개 맞혔어요!`),
      h('div', { class: 'qz-dots' }, r.map((x) => h('span', { class: x ? 'o' : 'x' }, x ? '○' : '×'))),
      h('p', {}, msg, ` 스탬프 ⭐ ${session.stamps}개를 모았어요.`),
      res.cleared ? h('div', { class: 'qz-clear' }, res.all3 ? `🏆 레벨 3까지 모두 통과! 🪙+${Qz.CLEAR_COINS}` : `🎉 레벨 ${lv} 통과! 레벨 ${res.opened}이 열렸어요! 🪙+${Qz.CLEAR_COINS}`) : null,
      single && lv && !res.cleared && !Q.subj[single].cleared[lv] ? h('p', {}, `${Qz.CLEAR}개 맞히면 레벨 ${lv} 통과예요. 조금만 더!`) : null,
      h('p', { class: 'qz-earn' }, res.practice ? '오늘은 연습판이었어요 (코인·사탕 판은 내일 다시!)' : `이번 판 코인 🪙 ${res.coins}개 · 사탕 🍬 ${res.candy}개`, ` · 지금 뽑기 ${plays}번 할 수 있어요`),
      h('p', { class: 'muted' }, l === Infinity ? '' : l > 0 ? `오늘 코인 받는 판 ${l}번 남았어요` : '오늘 코인 판은 다 했어요'),
      unlocked ? h('div', { class: 'qz-clear' }, '🔓 배틀이 다시 열렸어요! 다음 체육관에 도전해요!') : null,
      h('div', { class: 'row' },
        unlocked ? h('button', { class: 'btn big red', onclick: () => go('adventure') }, '⚔️ 모험 가기') : null,
        res.opened && !isLocked(single) ? h('button', { class: 'btn big blue', onclick: () => start(single, res.opened) }, `레벨 ${res.opened} 도전! ▶`) : null,
        single && isLocked(single)
          ? h('button', { class: 'btn big blue', onclick: menu }, `다음 과목 (${others(single) || '아무거나'}) ▶`)
          : h('button', { class: 'btn big ghost', onclick: () => start(session.which, lv) }, '한 판 더!'),
        unlocked ? null : h('button', { class: `btn big ${plays ? 'red' : 'off'}`, onclick: () => go('catch') }, '🎰 뽑으러 가기'))));
    window.__quiz = { end: { c, coins: res.coins, candy: res.candy, practice: res.practice, stamps: session.stamps, res, unlocked } };
    session.done = true;
  }

  function quit() {
    // 중간에 그만두면 코인 없음 (10문제를 끝까지 풀어야 코인)
    if (session && !session.done && session.mode === 'play' && session.results.length) {
      body.replaceChildren(h('div', { class: 'qz-card center' }, h('h2', {}, '그만할까요?'), h('p', {}, '10문제를 끝까지 풀어야 코인을 받아요. ⭐ 스탬프는 그대로 남아요.'),
        h('div', { class: 'row' }, h('button', { class: 'btn big blue', onclick: () => ask() }, '계속 풀래요'), h('button', { class: 'btn big ghost', onclick: menu }, '그만할래요'))));
      return;
    }
    menu();
  }

  menu();
  return () => { window.__quiz = null; };
}
