// 🔒 어른 화면 (plan §10)
import { h, toast } from '../ui.js?v=2026-12-05l';
const MBB = window.MBB;

export default function parent(root, { go, S }) {
  const Store = MBB.Store;
  const save = (t) => { Store.save(); toast(t); draw(); };
  const body = h('div', { class: 'parent-body' });

  function draw() {
    const diffBtn = (k, n) => h('button', { class: `btn small ${S.settings.craneDiff === k ? 'blue' : 'ghost'}`, onclick: () => { S.settings.craneDiff = k; save(`뽑기 난이도: ${n}`); } }, n);
    const handBtn = (k, n) => h('button', { class: `btn small ${S.settings.hand === k ? 'blue' : 'ghost'}`, onclick: () => { S.settings.hand = k; save(`조작 버튼: ${n}`); } }, n);
    const backup = h('textarea', { class: 'code', rows: 3, placeholder: '백업 코드를 여기에 붙여 넣기' });
    const resetIn = h('input', { class: 'reset-in', placeholder: '초기화' });
    const progIn = h('input', { class: 'reset-in', placeholder: '바꾸기' });
    const setProg = (v, n) => {
      if (progIn.value.trim() !== '바꾸기') { toast('"바꾸기" 라고 써 주세요'); return; }
      const P = MBB.Progress, p = (S.prog = P.fresh());
      if (typeof v === 'number') p.badges = v;
      else { p.badges = 8; p.league = v === 'master' ? { cls: 'master', rank: 8, wins: 0 } : { cls: v, rank: MBB.LEAGUE[v].start, wins: 0 }; }
      save(`진행 위치: ${n}`);
    };
    body.replaceChildren(
      h('section', {}, h('h3', {}, `코인 ${S.coins} · 🎟 ${S.tickets.free} · ✨ ${S.tickets.gold} · ⭐ ${S.shards}`),
        h('div', { class: 'row' },
          h('button', { class: 'btn small', onclick: () => { S.coins += 10; save('코인 +10'); } }, '코인 +10'),
          h('button', { class: 'btn small', onclick: () => { S.coins += 30; save('코인 +30'); } }, '코인 +30'),
          h('button', { class: 'btn small', onclick: () => { S.tickets.free++; save('무료권 +1'); } }, '🎟 무료권 +1'),
          h('button', { class: 'btn small', onclick: () => { S.tickets.gold++; save('황금집게권 +1'); } }, '✨ 황금집게권 +1'))),
      h('section', {}, h('h3', {}, '뽑기 난이도 (잡힐 확률 ×1.15 / ×1 / ×0.85)'),
        h('div', { class: 'row' }, diffBtn('easy', '쉬움'), diffBtn('normal', '보통'), diffBtn('hard', '어려움'))),
      h('section', {}, h('h3', {}, `화살표 보기 시간 ×${S.settings.showMul || 1} (길수록 쉬워요)`),
        h('div', { class: 'row' }, [0.7, 1, 1.5, 2].map((v) => h('button', { class: `btn small ${(S.settings.showMul || 1) === v ? 'blue' : 'ghost'}`, onclick: () => { S.settings.showMul = v; save(`보기 시간 ×${v}`); } }, `×${v}`)))),
      h('section', {}, h('h3', {}, `진행 위치 바꾸기 — 지금: 배지 ${MBB.Progress.get(S).badges}개 · ${MBB.Progress.phase(S)}  ("바꾸기" 라고 써야 실행)`),
        h('div', { class: 'row' }, progIn, ...[['처음', 0], ['배지 4', 4], ['리그(노멀)', 8], ['슈퍼', 'super'], ['하이퍼', 'hyper'], ['마스터즈', 'master']].map(([n, v]) =>
          h('button', { class: 'btn small ghost', onclick: () => setProg(v, n) }, n)))),
      h('section', {}, h('h3', {}, `퀴즈 — 하루 코인 받는 판 ${S.settings.quizRounds == null ? 3 : S.settings.quizRounds || '제한 없음'} (한 판 = 10문제: 10개 4 · 8~9개 3 · 6~7개 2 · 그 밖 1, 레벨 통과 +3)`),
        h('div', { class: 'row' }, [2, 3, 4, 0].map((v) => h('button', { class: `btn small ${(S.settings.quizRounds == null ? 3 : S.settings.quizRounds) === v ? 'blue' : 'ghost'}`, onclick: () => { S.settings.quizRounds = v; save(`하루 코인 판: ${v || '제한 없음'}`); } }, v ? `${v}판` : '제한 없음')))),
      h('section', {}, h('h3', {}, `퀴즈 실력 — ${MBB.Quiz ? MBB.Quiz.KEYS.map((k) => { const sb = MBB.Quiz.state(S).subj[k]; return `${MBB.Quiz.SUBJ[k].n} ${sb.base ? MBB.Quiz.STAGES[sb.base].n + '(' + MBB.Quiz.STAGES[sb.base].age + ') 레벨' + sb.open : '아직'}`; }).join(' · ') : ''}`)),
      h('section', {}, h('h3', {}, '조작 버튼 위치'), h('div', { class: 'row' }, handBtn('right', '오른쪽'), handBtn('left', '왼쪽'))),
      h('section', {}, h('h3', {}, '뽑기 기계'),
        h('div', { class: 'row' }, h('button', { class: 'btn small ghost', onclick: () => { S.machine = null; save('다음에 들어가면 새 기계로 채워요'); } }, '기계 새로 채우기'))),
      h('section', {}, h('h3', {}, '백업 (홈 화면에 추가하지 않은 Safari 는 7일 안 쓰면 저장이 지워질 수 있어요)'),
        h('div', { class: 'row' },
          h('button', { class: 'btn small ghost', onclick: () => { backup.value = Store.exportCode(); backup.select(); } }, '내보내기'),
          h('button', { class: 'btn small ghost', onclick: () => {
            try { Store.importCode(backup.value); location.reload(); } catch (e) { toast('백업 코드가 맞지 않아요'); }
          } }, '불러오기')),
        backup),
      h('section', { class: 'danger' }, h('h3', {}, '모두 지우기 — "초기화" 라고 써야 실행돼요'),
        h('div', { class: 'row' }, resetIn, h('button', { class: 'btn small red', onclick: () => {
          if (resetIn.value.trim() !== '초기화') { toast('"초기화" 라고 써 주세요'); return; }
          Store.reset();
          location.reload();
        } }, '모두 지우기'))));
  }

  root.append(h('div', { class: 'scene parent' },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go('home') }, '◀ 집'), h('h1', {}, '🔒 어른 화면')),
    body));
  draw();
}
