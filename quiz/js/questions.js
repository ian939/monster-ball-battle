/* 문제 은행 — 한글·영어·과학은 손으로 쓴 문제, 수학은 그때그때 만들어 낸다.
 *
 * 레벨 (만 나이가 아니라 '이 정도 하면 이 레벨' 기준)
 *   1 새싹      — 5살 수준 (글자·숫자 알아보기)
 *   2 잎새      — 6살 수준 (받침 없는 낱말, 10까지 더하기)
 *   3 꽃봉오리  — 7살·입학 준비 (받침 낱말, 10 가르기, 몇 시)
 *   4 꽃        — 초1 (맞춤법, 받아올림, 30분)
 *   5 열매      — 초2 (높임말, 두 자리 셈, 곱셈 생각)
 *   6 나무      — 초3 (속담·관용 표현, 세 자리 셈, 구구단, 분수)
 *   7 숲        — 초4 (사실과 의견, 나머지 있는 나눗셈, 큰 수, 소수)
 *
 * 레벨 테스트는 1~5 안에서 아이 자리를 정하고, 그 자리가 아이의 '레벨 1',
 * 한 칸 위가 '레벨 2', 두 칸 위가 '레벨 3' 이 된다 → 문제는 7단계까지 있어야 한다.
 * 한글·영어·과학 문제는 js/bank/<과목>.js 에 있다.
 *
 * 손으로 쓴 문제 형식: Q(태그, 질문, 그림, [정답, 오답, 오답...], 해설)
 *   - 보기의 첫 번째가 정답이다. 화면에 낼 때 섞는다.
 *   - 그림은 이모지 (없으면 '').
 *   - 해설은 아이가 읽는 글이라 해요체.
 */
(function () {
  'use strict';

  const Q = (tag, text, pic, opts, exp) => ({ tag, text, pic, opts, exp });

  const LEVELS = [
    null,
    { name: '새싹', icon: '🌱', age: '5살 수준' },
    { name: '잎새', icon: '🌿', age: '6살 수준' },
    { name: '꽃봉오리', icon: '🌷', age: '7살·입학 준비' },
    { name: '꽃', icon: '🌸', age: '초등 1학년' },
    { name: '열매', icon: '🍎', age: '초등 2학년' },
    { name: '나무', icon: '🌳', age: '초등 3학년' },
    { name: '숲', icon: '🌲', age: '초등 4학년' },
  ];
  const MAX_STAGE = 7;      // 문제가 있는 가장 높은 단계
  const TEST_MAX = 5;       // 레벨 테스트가 정할 수 있는 가장 높은 단계 (그 위로 두 칸이 있어야 하니까)

  const SUBJECTS = {
    kor: { name: '한글', icon: '가', color: '#ff7a59' },
    math: { name: '수학', icon: '123', color: '#3d8bfd' },
    eng: { name: '영어', icon: 'ABC', color: '#20b26b' },
    sci: { name: '과학', icon: '🔬', color: '#9b5de5' },
  };

  /* 레벨마다 부모가 보는 설명 — 이 레벨에서 무엇을 연습하는지 */
  const LEVEL_GOALS = {
    kor: [null,
      '자음 이름(기역·니은)과 낱말의 첫 글자를 알아봐요.',
      '받침 없는 낱말(포도·우유)을 읽고, 자음+모음을 합쳐요.',
      '받침 있는 낱말(달·풍선)을 읽고, 반대말을 알아요.',
      '소리와 다르게 쓰는 말(같이·먹어요), 겹받침, 짧은 글 이해.',
      '높임말, 반대말, 이어 주는 말, 글의 순서 이해.',
      '쉬운 속담·관용 표현, 문단의 중심 생각, 높임 낱말, 헷갈리는 말(맞히다/맞추다).',
      '사실과 의견, 글의 종류, 기본형, 안/않·되/돼, 글 읽고 짐작하기.'],
    math: [null,
      '10까지 세기, 많고 적음, 세모·네모·동그라미.',
      '그림으로 10까지 더하고 빼기, 규칙 찾기, 20까지 수 순서.',
      '숫자로 10까지 더하고 빼기, 10 가르기, 몇 시, 50까지 크기 비교.',
      '받아올림·받아내림(20까지), 뛰어 세기, 30분, 몇십 몇.',
      '두 자리 덧셈·뺄셈, 묶어 세기(곱셈 생각), 짝수·홀수, 몇 분.',
      '세 자리 덧셈·뺄셈, 곱셈구구, 똑같이 나누기, 분수 읽기, 시간 더하기, m·cm.',
      '두 자리×한 자리, 나머지 있는 나눗셈, 큰 수 자릿값, 분수 크기, 각도, 소수 덧셈.'],
    eng: [null,
      '알파벳 순서, 대문자·소문자 짝, 낱말의 첫 글자.',
      '그림 보고 쉬운 낱말 고르기(cat·red·sun), 헷갈리는 b·d.',
      '인사말 뜻, 첫소리로 낱말 찾기, 빈 글자 채우기.',
      '짧은 문장 뜻, 반대말, 여러 개(apples), 요일.',
      '문장 완성(can·played), 사물 위치(in), 달 이름.',
      '날씨·시각 묻기, Do you like~?, 지금 하는 중(-ing), 11~20, my/your/his/her.',
      '불규칙 과거(went), 비교(bigger), 장소 묻기, 직업, 의문사, 짧은 대화.'],
    sci: [null,
      '동물 울음소리·사는 곳, 눈·귀가 하는 일, 날씨.',
      '동물이 자라는 모습(올챙이→개구리), 계절, 얼음이 녹는 것.',
      '뿌리·뼈가 하는 일, 곤충 다리, 그림자, 화석, 해 뜨는 쪽.',
      '심장·허파, 물이 어는 온도, 자석, 소리의 떨림, 씨앗 퍼뜨리기.',
      '낮과 밤, 증발·응결, 먹이사슬, 전기가 통하는 물체.',
      '물질의 성질, 동물의 한살이, 자석과 나침반, 지구와 달, 공기, 소리의 높낮이.',
      '지층과 화석, 식물의 한살이, 무게 재기, 혼합물 나누기, 물의 순환, 화산·지진.'],
  };

  const BANK = window.QUIZ_BANK || {};

  /* ------------------------------------------------------------ 수학 (만들어 내기) */
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const FRUITS = ['🍎', '🍓', '🍪', '🍊', '⭐', '🐥', '🍩', '🎈'];

  /** 정답 주변 숫자로 보기 3개 (겹치지 않게, 0 이상) */
  function numOpts(ans, spread) {
    const s = new Set([ans]);
    const cand = [];
    for (let d = 1; d <= (spread || 2); d++) cand.push(ans + d, ans - d);
    cand.sort(() => Math.random() - 0.5);
    for (const c of cand) { if (s.size >= 3) break; if (c >= 0) s.add(c); }
    let extra = ans + 3;
    while (s.size < 3) s.add(extra++);
    const arr = [...s].map(String);
    return [String(ans), ...arr.filter((x) => x !== String(ans))];
  }
  const rep = (e, n) => Array(n).fill(e).join('');

  /** 숫자 뒤 조사 — 숫자를 소리 내어 읽은 끝소리에 맞춘다 (일·삼·육·칠·팔·십·백은 받침 있음) */
  function josa(n, kind) {
    const d = n % 10;
    const has = d === 0 ? true : [1, 3, 6, 7, 8].includes(d);
    if (kind === '으로') return `${n}${has && ![1, 7, 8].includes(d) ? '으로' : '로'}`; // ㄹ 받침(일·칠·팔)은 '로'
    const pair = { '이에요': ['이에요', '예요'], '을': ['을', '를'], '과': ['과', '와'], '이': ['이', '가'] }[kind];
    return `${n}${has ? pair[0] : pair[1]}`;
  }

  /** 시계 그림 (SVG 문자열) */
  function clock(h, m) {
    const ha = ((h % 12) + m / 60) * 30;
    const ma = m * 6;
    let ticks = '';
    for (let i = 1; i <= 12; i++) {
      const a = (i * 30 - 90) * Math.PI / 180;
      ticks += `<text x="${50 + 37 * Math.cos(a)}" y="${50 + 37 * Math.sin(a) + 4.5}" font-size="12" font-weight="700" text-anchor="middle" fill="#333">${i}</text>`;
    }
    return `<svg viewBox="0 0 100 100" class="clock" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="#fff" stroke="#3d8bfd" stroke-width="4"/>
      ${ticks}
      <line x1="50" y1="50" x2="50" y2="31" stroke="#222" stroke-width="5" stroke-linecap="round" transform="rotate(${ha} 50 50)"/>
      <line x1="50" y1="50" x2="50" y2="23" stroke="#ff7a59" stroke-width="3" stroke-linecap="round" transform="rotate(${ma} 50 50)"/>
      <circle cx="50" cy="50" r="3.5" fill="#222"/></svg>`;
  }
  const timeLabel = (h, m) => (m === 0 ? `${h}시` : `${h}시 ${m}분`);
  function timeOpts(h, m, step) {
    const s = new Set([timeLabel(h, m)]);
    const wrap = (x) => ((x - 1 + 12) % 12) + 1;
    const cands = [[wrap(h + 1), m], [wrap(h - 1), m], [h, (m + step) % 60]];
    if (step === 5) cands.push([wrap(m / 5 || 12), (h * 5) % 60]); // 바늘을 거꾸로 읽은 답
    for (const [hh, mm] of cands.sort(() => Math.random() - 0.5)) { if (s.size >= 3) break; s.add(timeLabel(hh, mm)); }
    return [...s];
  }

  /** 분수 그림: n 조각 중 k 조각 색칠한 원 */
  function pie(n, k) {
    let parts = '';
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
      const x0 = 50 + 44 * Math.cos(a0), y0 = 50 + 44 * Math.sin(a0), x1 = 50 + 44 * Math.cos(a1), y1 = 50 + 44 * Math.sin(a1);
      parts += `<path d="M50 50 L${x0.toFixed(2)} ${y0.toFixed(2)} A44 44 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${i < k ? '#ffb020' : '#fff'}" stroke="#3d8bfd" stroke-width="2.5"/>`;
    }
    return `<svg viewBox="0 0 100 100" class="clock" aria-hidden="true">${parts}</svg>`;
  }
  const frac = (n, k) => `${n}분의 ${k}`;
  /** 겹치지 않는 보기 3개 (정답 먼저) */
  function uniq(ans, cands) {
    const out = [String(ans)];
    for (const c of cands) { const v = String(c); if (out.length >= 3) break; if (!out.includes(v)) out.push(v); }
    return out;
  }

  const MATH = [null,
    [ // 1 새싹
      () => { const e = pick(FRUITS), n = rnd(3, 9); return Q('수 세기', '그림을 세어 봐요. 모두 몇 개일까요?', rep(e, n), numOpts(n, 1), `하나, 둘, 셋… 손가락으로 짚으며 세어 보면 ${n}개예요.`); },
      () => { const e = pick(FRUITS); let a = rnd(2, 7), b = rnd(2, 7); while (a === b) b = rnd(2, 7);
        const big = Math.max(a, b), small = Math.min(a, b);
        return Q('많고 적음', '어느 쪽이 더 많을까요?', '', [rep(e, big), rep(e, small)], `${big}개가 ${small}개보다 많아요.`); },
      () => { const s = pick([['세모', '🔺', '뾰족한 꼭짓점이 3개 있는'], ['네모', '🟦', '반듯한 변이 4개 있는'], ['동그라미', '🔵', '둥글둥글 모서리가 없는']]);
        const all = ['🔺', '🟦', '🔵'];
        return Q('도형', `${s[0]}는 어느 것일까요?`, '', [s[1], ...all.filter((x) => x !== s[1])], `${s[0]}는 ${s[2]} 모양이에요.`); },
      () => { const n = rnd(1, 7); return Q('수 순서', `${n}, ${n + 1}, ${n + 2}, 다음 수는 무엇일까요?`, '', numOpts(n + 3, 2), `하나씩 커지니까 ${n + 2} 다음은 ${josa(n + 3, '이에요')}.`); },
    ],
    [ // 2 잎새
      () => { const e = pick(FRUITS), a = rnd(1, 5), b = rnd(1, 10 - a); return Q('모으기', `${e} ${a}개와 ${b}개를 모으면 모두 몇 개일까요?`, `${rep(e, a)} ➕ ${rep(e, b)}`, numOpts(a + b, 2), `${a}개에 ${b}개를 더하면 ${a + b}개예요.`); },
      () => { const e = pick(['🍪', '🍩', '🍓']), a = rnd(4, 9), b = rnd(1, a - 1); return Q('덜어내기', `${e} ${a}개 중에서 ${b}개를 먹었어요. 남은 것은 몇 개일까요?`, rep(e, a), numOpts(a - b, 2), `${a}개에서 ${b}개를 빼면 ${a - b}개가 남아요.`); },
      () => { const pair = pick([['🔴', '🔵'], ['🍎', '🍌'], ['⭐', '🌙'], ['🐶', '🐱']]); const third = pick(['🟢', '🍇', '☁️', '🐰']);
        return Q('규칙', '규칙에 맞게 다음에 올 것은 무엇일까요?', `${pair[0]}${pair[1]}${pair[0]}${pair[1]}${pair[0]} ❓`, [pair[1], pair[0], third], `두 그림이 번갈아 나와요. 그래서 다음은 ${pair[1]} 차례예요.`); },
      () => { const n = rnd(8, 16); return Q('수 순서', `빈칸에 알맞은 수는? ${n}, ${n + 1}, ___, ${n + 3}`, '', numOpts(n + 2, 2), `${n + 1} 다음은 ${josa(n + 2, '이에요')}.`); },
    ],
    [ // 3 꽃봉오리
      () => { const a = rnd(1, 8), b = rnd(1, 10 - a); return Q('덧셈', `${a} + ${b} = ?`, '', numOpts(a + b, 2), `${a}에서 ${b}만큼 더 세면 ${josa(a + b, '이에요')}.`); },
      () => { const a = rnd(4, 10), b = rnd(1, a - 1); return Q('뺄셈', `${a} − ${b} = ?`, '', numOpts(a - b, 2), `${a}에서 ${b}만큼 거꾸로 세면 ${josa(a - b, '이에요')}.`); },
      () => { const a = rnd(1, 9); return Q('10 가르기', `10은 ${josa(a, '과')} 몇으로 가를 수 있을까요?`, '🔟', numOpts(10 - a, 2), `${a} + ${10 - a} = 10. 10의 짝꿍 수는 ${josa(10 - a, '이에요')}.`); },
      () => { const h = rnd(1, 12); return Q('시계', '몇 시일까요?', { svg: clock(h, 0) }, timeOpts(h, 0, 30), `짧은바늘이 ${h}, 긴바늘이 12를 가리키면 ${h}시예요.`); },
      () => { let a = rnd(10, 50), b = rnd(10, 50); while (a === b) b = rnd(10, 50);
        return Q('수 크기', '더 큰 수는 무엇일까요?', '', [String(Math.max(a, b)), String(Math.min(a, b))], `먼저 십의 자리를 비교하고, 같으면 일의 자리를 비교해요. ${josa(Math.max(a, b), '이')} 더 커요.`); },
    ],
    [ // 4 꽃
      () => { const a = rnd(5, 9), b = rnd(11 - a, 9); return Q('받아올림', `${a} + ${b} = ?`, '', numOpts(a + b, 2), `${a}에 ${josa(10 - a, '을')} 더하면 10, 남은 ${josa(b - (10 - a), '을')} 더하면 ${josa(a + b, '이에요')}.`); },
      () => { const a = rnd(11, 18), b = rnd(a - 9, 9); return Q('받아내림', `${a} − ${b} = ?`, '', numOpts(a - b, 2), `${a}에서 ${josa(a - 10, '을')} 빼면 10, 10에서 ${josa(b - (a - 10), '을')} 더 빼면 ${josa(a - b, '이에요')}.`); },
      () => { const step = pick([2, 5, 10]), s = step * rnd(1, 3), ans = s + step * 3;
        return Q('뛰어 세기', `규칙에 맞는 수는? ${s}, ${s + step}, ${s + step * 2}, ___`, '', [String(ans), String(ans + 1), String(ans + step)], `${step}씩 커지고 있어요. 다음은 ${josa(ans, '이에요')}.`); },
      () => { const h = rnd(1, 12); return Q('시계', '몇 시 몇 분일까요?', { svg: clock(h, 30) }, timeOpts(h, 30, 30), `긴바늘이 6을 가리키면 30분이에요. 짧은바늘이 ${josa(h, '과')} ${h % 12 + 1} 사이에 있으니 ${h}시 30분이에요.`); },
      () => { const t = rnd(2, 9), o = rnd(1, 9), ans = t * 10 + o;
        const wrong = new Set([o * 10 + t, t + o, ans + 10]); wrong.delete(ans);
        return Q('몇십 몇', `10개씩 묶음 ${t}개와 낱개 ${o}개는 얼마일까요?`, '', [String(ans), ...[...wrong].slice(0, 2).map(String)], `10개씩 ${t}묶음은 ${t * 10}, 낱개 ${o}개를 더하면 ${josa(ans, '이에요')}.`); },
      () => { const who = pick(['사탕이', '구슬이', '스티커가']), a = rnd(5, 9), b = rnd(11 - a, 9);
        return Q('문장제', `${who} ${a}개 있었는데 친구가 ${b}개를 더 주었어요. 모두 몇 개일까요?`, '🎁', numOpts(a + b, 2), `${a} + ${b} = ${a + b}, 모두 ${a + b}개예요.`); },
    ],
    [ // 5 열매
      () => { let a, b; do { a = rnd(15, 68); b = rnd(12, 99 - a); } while ((a % 10) + (b % 10) < 10);
        return Q('두 자리 덧셈', `${a} + ${b} = ?`, '', [String(a + b), String(a + b - 10), String(a + b + 1)], `일의 자리 ${a % 10}+${b % 10}=${(a % 10) + (b % 10)}에서 10을 받아올려요. ${a} + ${b} = ${josa(a + b, '이에요')}.`); },
      () => { let a, b; do { a = rnd(31, 95); b = rnd(12, a - 10); } while ((a % 10) >= (b % 10)); return Q('두 자리 뺄셈', `${a} − ${b} = ?`, '', [String(a - b), String(a - b + 10), String(a - b - 1)], `일의 자리에서 뺄 수 없으니 십의 자리에서 10을 받아내려요. ${a} − ${b} = ${josa(a - b, '이에요')}.`); },
      () => { const e = pick(['🍩', '🍪', '🍓']), per = rnd(2, 5), g = rnd(2, 5);
        return Q('묶어 세기', `${e} ${per}개씩 담은 접시가 ${g}개 있어요. 모두 몇 개일까요?`, Array(g).fill(rep(e, per)).join('  '), numOpts(per * g, per), `${per}씩 ${g}번 뛰어 세면 ${josa(per * g, '이에요')}. ${per} × ${g} = ${per * g}`); },
      () => { const even = rnd(5, 49) * 2, o1 = rnd(5, 49) * 2 + 1, o2 = rnd(5, 49) * 2 + 1;
        return Q('짝수·홀수', '짝수는 어느 것일까요?', '', [String(even), String(o1), String(o2 === o1 ? o1 + 2 : o2)], `일의 자리가 0, 2, 4, 6, 8이면 짝수예요. ${josa(even, '이')} 짝수지요.`); },
      () => { const h = rnd(1, 12), m = pick([5, 10, 15, 20, 25, 35, 40, 45, 50, 55]);
        return Q('시계', '몇 시 몇 분일까요?', { svg: clock(h, m) }, timeOpts(h, m, 5), `긴바늘이 가리키는 숫자 × 5 = 분이에요. 긴바늘이 ${m / 5}에 있으니 ${m}분, ${h}시 ${m}분이에요.`); },
    ],
    [ // 6 나무 (초3)
      () => { let a, b; do { a = rnd(120, 589); b = rnd(110, 399); } while (a + b > 999 || ((a % 10) + (b % 10) < 10 && (a % 100) + (b % 100) < 100));
        const ans = a + b; return Q('세 자리 덧셈', `${a} + ${b} = ?`, '', uniq(ans, [ans - 10, ans + 100, ans - 100]), `일의 자리부터 차례로 더하고, 10이 넘으면 윗자리로 받아올려요. ${a} + ${b} = ${josa(ans, '이에요')}.`); },
      () => { let a, b; do { a = rnd(300, 980); b = rnd(110, a - 60); } while ((a % 10) >= (b % 10) && (a % 100) >= (b % 100));
        const ans = a - b; return Q('세 자리 뺄셈', `${a} − ${b} = ?`, '', uniq(ans, [ans + 10, ans + 100, ans - 10]), `일의 자리부터 빼고, 모자라면 윗자리에서 10을 받아내려요. ${a} − ${b} = ${josa(ans, '이에요')}.`); },
      () => { const a = rnd(2, 9), b = rnd(2, 9), ans = a * b;
        return Q('곱셈구구', `${a} × ${b} = ?`, '', uniq(ans, [a * (b + 1), a * (b - 1), ans + 1]), `${a}단을 외워 봐요. ${a} × ${b} = ${josa(ans, '이에요')}.`); },
      () => { const d = rnd(2, 5), q = rnd(2, 9), n = d * q, thing = pick(['사탕', '쿠키', '구슬']);
        return Q('나눗셈', `${thing} ${n}개를 ${d}명이 똑같이 나누면 한 명이 몇 개씩 가질까요?`, '', numOpts(q, 2), `${d} × ${q} = ${josa(n, '이에요')}. 그래서 ${n} ÷ ${d} = ${josa(q, '이에요')}.`); },
      () => { const n = pick([2, 3, 4, 6, 8]), k = rnd(1, n - 1);
        return Q('분수', '색칠한 부분은 전체의 얼마일까요?', { svg: pie(n, k) }, uniq(frac(n, k), [frac(k, n), frac(n, n - k), frac(n + 1, k), frac(n, k + 1)]), `똑같이 ${n}조각으로 나눈 것 중에 ${k}조각을 색칠했으니 ${n}분의 ${josa(k, '이에요')}.`); },
      () => { const h = rnd(1, 11), m = pick([0, 10, 20, 30, 40]), add = pick([10, 20, 30, 40]);
        const t = h * 60 + m + add, hh = Math.floor(t / 60), mm = t % 60;
        return Q('시간 더하기', `${timeLabel(h, m)}에서 ${add}분이 지나면 몇 시 몇 분일까요?`, '⏰', uniq(timeLabel(hh, mm), [timeLabel(hh, (mm + 10) % 60), timeLabel(hh % 12 + 1, mm), timeLabel(h, (m + add - 10 + 60) % 60), timeLabel(hh, (mm + 50) % 60)]), `${timeLabel(h, m)}에서 ${add}분을 더하면 ${timeLabel(hh, mm)}이 돼요. 60분이 되면 1시간이 늘어나요.`); },
      () => { const m = rnd(1, 4), c = pick([10, 20, 30, 45, 50, 75]), ans = m * 100 + c;
        return Q('길이', `${m} m ${c} cm는 몇 cm일까요?`, '📏', uniq(ans, [m * 10 + c, `${m}0${c}`, ans + 100]), `1 m는 100 cm예요. ${m} m는 ${m * 100} cm, 여기에 ${c} cm를 더하면 ${ans} cm예요.`); },
    ],
    [ // 7 숲 (초4)
      () => { let a; do { a = rnd(12, 49); } while (a % 10 === 0); const b = rnd(3, 9), ans = a * b, t = Math.floor(a / 10) * 10, o = a % 10;
        return Q('곱셈', `${a} × ${b} = ?`, '', uniq(ans, [ans + b, ans - 10, ans + 10]), `${josa(a, '을')} ${t}과 ${josa(o, '으로')} 나눠서 곱한 뒤 더해요. ${t * b} + ${o * b} = ${ans}`); },
      () => { const d = rnd(3, 9), q = rnd(2, 9), r = rnd(1, d - 1), n = d * q + r;
        const lab = (qq, rr) => `몫 ${qq}, 나머지 ${rr}`;
        return Q('나머지', `${n} ÷ ${d}의 몫과 나머지는?`, '', uniq(lab(q, r), [lab(q, r + 1 < d ? r + 1 : r - 1), lab(q + 1, r), lab(q - 1, r + d)]), `${d} × ${q} = ${d * q}, ${n}에서 ${josa(d * q, '을')} 빼면 ${r}만큼 남아요. 나머지는 나누는 수 ${d}보다 작아야 해요.`); },
      () => { const ds = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5).slice(0, 5); const num = Number(ds.join(''));
        const names = ['만', '천', '백', '십', '일']; const pos = rnd(0, 3);
        return Q('큰 수', `${num.toLocaleString('en-US')}에서 숫자 ${ds[pos]}은(는) 어느 자리일까요?`, '', [names[pos] + '의 자리', ...names.filter((_, i) => i !== pos).slice(0, 3).map((x) => x + '의 자리')], `왼쪽부터 만, 천, 백, 십, 일의 자리예요. ${ds[pos]}은(는) ${names[pos]}의 자리에 있어요.`); },
      () => { if (Math.random() < 0.5) { const n = rnd(4, 9), a = rnd(1, n - 2), b = rnd(a + 1, n - 1);
          return Q('분수 크기', '더 큰 분수는 무엇일까요?', '', [frac(n, b), frac(n, a)], `분모가 ${josa(n, '으로')} 같으면 분자가 큰 쪽이 커요. ${n}분의 ${josa(b, '이')} 더 커요.`); }
        const a = rnd(2, 4), b = rnd(a + 1, 9);
        return Q('분수 크기', '더 큰 분수는 무엇일까요?', '', [frac(a, 1), frac(b, 1)], `피자를 ${a}조각으로 나눈 한 조각이 ${b}조각으로 나눈 한 조각보다 커요. 그래서 ${a}분의 1이 더 커요.`); },
      () => { const f = pick([['직각은 몇 도일까요?', 90, '📐', '직각은 90도예요. 공책 모서리처럼 반듯한 각이지요.'], ['한 바퀴는 몇 도일까요?', 360, '🔄', '한 바퀴를 빙 돌면 360도예요.'], ['반 바퀴는 몇 도일까요?', 180, '↩️', '반 바퀴는 한 바퀴 360도의 반이라서 180도예요.']]);
        return Q('각도', f[0], f[2], uniq(`${f[1]}도`, ['90도', '180도', '360도', '45도']), f[3]); },
      () => { const a = rnd(1, 6), b = rnd(1, 8 - a), t = a + b;
        return Q('소수', `0.${a} + 0.${b} = ?`, '', [`0.${t}`, `0.${t - 1}`, `0.${t + 1}`], `0.1이 ${a}개, 0.1이 ${b}개면 0.1이 ${t}개예요. 그래서 0.${t}예요.`); },
    ],
  ];

  // 도형·공간 감각 생성기(js/geo.js) — 끝에 덧붙여야 기존 종류 번호가 안 바뀐다
  const GEO = window.QUIZ_GEO || {};
  for (const s of Object.keys(GEO)) MATH[s].push(...GEO[s]);

  // ---- 2026-12-10 추가: 7~8세(꽃봉오리·꽃) 문제 종류 늘리기 (사용자 요청 "수학을 단계별로 더 채우고 7~8세를 제일 많이") ----
  const ANIMALS = ['🐶', '🐱', '🐰', '🐻', '🐼', '🐸', '🐷', '🐯', '🦊', '🐵'];
  const ORD = ['첫', '두', '세', '네', '다섯'];
  MATH[1].push(
    () => { const e = pick(FRUITS), n = rnd(1, 5), m = n + rnd(1, 3); return Q('하나 더', `${e} ${n}개보다 하나 더 많은 수는?`, rep(e, n), numOpts(n + 1, 1), `${n} 다음 수는 ${josa(n + 1, '이에요')}. 하나 더 많으면 ${n + 1}개!`); },
    () => { const n = rnd(4, 9); return Q('수 순서', `${n}, ${n - 1}, ${n - 2}, 다음 수는 무엇일까요?`, '', numOpts(n - 3, 2), `하나씩 작아져요. 거꾸로 세면 ${n - 2} 다음은 ${josa(n - 3, '이에요')}.`); },
  );
  MATH[2].push(
    () => { const a = rnd(2, 6), b = rnd(1, 3); const e = pick(['🐦', '🐟', '🦋']); return Q('문장제', `${e} ${a}마리가 있었는데 ${b}마리가 더 왔어요. 모두 몇 마리일까요?`, `${rep(e, a)} ➕ ${rep(e, b)}`, numOpts(a + b, 2), `${a}에 ${b}를 더하면 ${a + b}마리예요.`); },
    () => { const row = [...ANIMALS].sort(() => Math.random() - 0.5).slice(0, 5), k = rnd(1, 5);
      return Q('몇째', `왼쪽에서 ${ORD[k - 1]} 번째 동물은 누구일까요?`, row.join(' '), [row[k - 1], ...row.filter((_, i) => i !== k - 1).sort(() => Math.random() - 0.5).slice(0, 2)], `왼쪽부터 하나, 둘… 세어 보면 ${ORD[k - 1]} 번째는 ${row[k - 1]}예요.`); },
  );
  MATH[3].push(
    () => { const [e, go] = pick([['🐦', '날아갔어요'], ['🐟', '헤엄쳐 갔어요'], ['🦋', '날아갔어요'], ['🐝', '날아갔어요'], ['🐰', '뛰어갔어요']]), a = rnd(5, 10), b = rnd(1, a - 2);
      return Q('문장제', `${e} ${a}마리가 있었는데 ${b}마리가 ${go}. 남은 것은 몇 마리일까요?`, rep(e, a), numOpts(a - b, 2), `${a} − ${b} = ${a - b}, ${a - b}마리가 남아요.`); },
    () => { const e = pick(FRUITS), a = rnd(2, 6), b = rnd(1, 10 - a);
      return Q('문장제', `${e} ${a}개가 있는데 엄마가 ${b}개를 더 주셨어요. 모두 몇 개일까요?`, `${rep(e, a)} ➕ ${rep(e, b)}`, numOpts(a + b, 2), `${a} + ${b} = ${a + b}, 모두 ${a + b}개예요.`); },
    () => { const a = rnd(1, 5), b = rnd(1, 4), c = rnd(1, Math.max(1, 10 - a - b));
      return Q('세 수 덧셈', `${a} + ${b} + ${c} = ?`, '', numOpts(a + b + c, 2), `앞에서부터 차례로: ${a} + ${b} = ${a + b}, ${a + b} + ${c} = ${josa(a + b + c, '이에요')}.`); },
    () => { const n = rnd(5, 10), a = rnd(1, n - 1);
      return Q('빈칸 덧셈', `${a} + □ = ${n}, □에 알맞은 수는?`, '', numOpts(n - a, 2), `${a}에서 ${n}까지 몇 개 더 세면 될까요? ${n} − ${a} = ${josa(n - a, '이에요')}.`); },
    () => { const row = [...ANIMALS].sort(() => Math.random() - 0.5).slice(0, 5), k = rnd(2, 5);
      return Q('몇째', `오른쪽에서 ${ORD[k - 1]} 번째 동물은 누구일까요?`, row.join(' '), [row[5 - k], ...row.filter((_, i) => i !== 5 - k).sort(() => Math.random() - 0.5).slice(0, 2)], `오른쪽 끝부터 하나, 둘… 세어요. ${ORD[k - 1]} 번째는 ${row[5 - k]}예요.`); },
    () => { const n = rnd(13, 30); return Q('수 순서', `${n}, ${n - 1}, ${n - 2}, 다음 수는 무엇일까요?`, '', numOpts(n - 3, 2), `하나씩 작아지는 거꾸로 세기예요. ${n - 2} 다음은 ${josa(n - 3, '이에요')}.`); },
    () => { const s = new Set(); while (s.size < 3) s.add(rnd(5, 50)); const a = [...s]; const min = Math.min(...a);
      return Q('수 크기', `가장 작은 수는 무엇일까요? ${a.join(', ')}`, '', [String(min), ...a.filter((x) => x !== min).map(String)], `십의 자리부터 비교해요. 가장 작은 수는 ${josa(min, '이에요')}.`); },
    () => { const a = rnd(3, 30); const b = a + rnd(2, 4);
      const mids = []; for (let x = a + 1; x < b; x++) mids.push(x); const ans = pick(mids);
      return Q('수 순서', `${josa(a, '과')} ${b} 사이에 있는 수는 무엇일까요?`, '', [String(ans), String(a - 1), String(b + 1)], `${a}보다 크고 ${b}보다 작은 수는 ${mids.join(', ')}예요.`); },
    () => { const a = rnd(2, 5), b = rnd(2, 5), e1 = pick(['🔴', '🍎', '🐶']), e2 = pick(['🔵', '🍌', '🐱']);
      return Q('모으기', `${e1} ${a}개와 ${e2} ${b}개를 모두 모으면 몇 개일까요?`, `${rep(e1, a)} ${rep(e2, b)}`, numOpts(a + b, 2), `${a} + ${b} = ${a + b}개예요.`); },
  );
  MATH[4].push(
    () => { const a = rnd(3, 9), n = rnd(11, 9 + a); return Q('빈칸 덧셈', `${a} + □ = ${n}, □에 알맞은 수는?`, '', numOpts(n - a, 2), `${n} − ${a} = ${n - a}. 그래서 □는 ${josa(n - a, '이에요')}.`); },
    () => { const n = rnd(11, 18), b = rnd(n - 9, 9); return Q('빈칸 뺄셈', `${n} − □ = ${n - b}, □에 알맞은 수는?`, '', numOpts(b, 2), `${n}에서 얼마를 빼야 ${n - b}이(가) 될까요? ${n} − ${n - b} = ${josa(b, '이에요')}.`); },
    () => { const a = rnd(2, 7), b = rnd(2, 7), c = rnd(2, 6); return Q('세 수 덧셈', `${a} + ${b} + ${c} = ?`, '', numOpts(a + b + c, 2), `${a} + ${b} = ${a + b}, ${a + b} + ${c} = ${josa(a + b + c, '이에요')}.`); },
    () => { const a = rnd(10, 18), b = rnd(2, 8), c = rnd(1, 6); return Q('세 수 계산', `${a} − ${b} + ${c} = ?`, '', numOpts(a - b + c, 2), `앞에서부터 차례로: ${a} − ${b} = ${a - b}, ${a - b} + ${c} = ${josa(a - b + c, '이에요')}.`); },
    () => { const a = rnd(10, 99); let b = rnd(10, 99); if (Math.random() < 0.2) b = a; const sign = a > b ? '>' : a < b ? '<' : '=';
      return Q('비교 기호', `${a} ○ ${b}, ○ 안에 알맞은 것은?`, '', [sign, ...['>', '<', '='].filter((x) => x !== sign)], `${a > b ? `${josa(a, '이')} 더 커요` : a < b ? `${josa(b, '이')} 더 커요` : '두 수가 같아요'}. 벌린 입(> <)은 큰 쪽을 향해요.`); },
    () => { const big = rnd(9, 18), small = rnd(3, big - 2), c1 = pick(['빨간 구슬', '사과', '딱지']), c2 = pick(['파란 구슬', '배', '스티커']);
      return Q('얼마나 더', `${c1} ${big}개, ${c2} ${small}개가 있어요. ${c1}이(가) 몇 개 더 많을까요?`, '', numOpts(big - small, 2), `차이를 구할 때는 빼기! ${big} − ${small} = ${josa(big - small, '이에요')}.`); },
    () => { const a = rnd(12, 18), b = rnd(a - 9, 9), thing = pick(['사탕', '쿠키', '딸기']);
      return Q('문장제', `${thing} ${a}개 중에서 ${b}개를 먹었어요. 남은 ${thing}은(는) 몇 개일까요?`, '🍬', numOpts(a - b, 2), `${a} − ${b} = ${a - b}, ${a - b}개가 남아요.`); },
    () => { const n = rnd(40, 98); return Q('수 순서', `${n} 다음 수는 무엇일까요?`, '', numOpts(n + 1, 2), `1 큰 수는 다음 수예요. ${n} 다음은 ${josa(n + 1, '이에요')}.`); },
    () => { const n = rnd(41, 99); return Q('수 순서', `${n}보다 1 작은 수는 무엇일까요?`, '', numOpts(n - 1, 2), `1 작은 수는 바로 앞의 수예요. ${josa(n - 1, '이에요')}.`); },
    () => { const t = rnd(2, 9) * 10; return Q('몇십', `10개씩 묶음 ${t / 10}개는 얼마일까요?`, rep('🔟', t / 10), uniq(t, [t / 10, t + 10, t - 10]), `10이 ${t / 10}개면 ${josa(t, '이에요')}.`); },
    () => { const a = rnd(2, 8), b = rnd(2, 9 - Math.min(a, 7)); const e = pick(['🐟', '🐦', '🌸']);
      return Q('가르기', `${e} ${a + b}마리 중에서 ${a}마리가 왼쪽에 있어요. 오른쪽에는 몇 마리 있을까요?`, rep(e, a + b), numOpts(b, 2), `${a + b}를 ${josa(a, '과')} ${b}로 가를 수 있어요. ${a + b} − ${a} = ${b}`); },
  );
  MATH[5].push(
    () => { const a = rnd(20, 60), b = rnd(10, 30), [thing, ga, u] = pick([['색종이', '가', '장'], ['구슬', '이', '개'], ['스티커', '가', '장']]);
      return Q('문장제', `${thing}${ga} ${a}${u} 있었는데 ${b}${u}을 더 샀어요. 모두 몇 ${u}일까요?`, '', [String(a + b), String(a + b - 10), String(a + b + 10)], `${a} + ${b} = ${josa(a + b, '이에요')}.`); },
    () => { const per = rnd(2, 5), g = rnd(3, 6); return Q('곱셈식', '덧셈식을 곱셈식으로 바꾸면 무엇일까요?', Array(g).fill(per).join(' + '), [`${per} × ${g}`, `${per} + ${g}`, `${per} × ${g + 1}`], `같은 수를 여러 번 더하는 것은 곱셈이에요. ${per} × ${g} = ${per * g}`); },
  );
  MATH[6].push(
    () => { const a = rnd(2, 9), b = rnd(2, 9); return Q('곱셈구구', `${a}단: ${a} × ${b} = ?`, '', uniq(a * b, [a * b + a, a * b - a, a * b + 1]), `${a}씩 ${b}번 뛰어 세면 ${josa(a * b, '이에요')}.`); },
  );
  MATH[7].push(
    () => { const a = rnd(2, 9) * 10, b = rnd(2, 9); return Q('곱셈', `${a} × ${b} = ?`, '', uniq(a * b, [a * b + 10, a * b - 10, (a / 10) * b]), `${a / 10} × ${b} = ${(a / 10) * b}에 0을 붙여요. ${a * b}`); },
  );

  /** 문제 하나 고르기. seen = {id: 본 횟수} — 덜 본 문제부터 */
  function makeQuestion(subj, level, seen) {
    let q, id, seenKey;
    if (subj === 'math') {
      // 덜 낸 종류부터 (수학은 숫자가 매번 바뀌니 '종류' 단위로 센다)
      const gens = MATH[level];
      const counts = gens.map((_, i) => (seen && seen[`math-${level}-${i}`]) || 0);
      const min = Math.min(...counts);
      const gi = pick(counts.map((c, i) => (c === min ? i : -1)).filter((i) => i >= 0));
      q = gens[gi]();
      seenKey = `math-${level}-${gi}`;
      id = `${seenKey}-${q.text}-${q.optSvg ? JSON.stringify(q.optSvg).length + '-' + Math.random().toString(36).slice(2, 8) : q.opts.join('|')}`;
    } else {
      const pool = BANK[subj][level];
      const counts = pool.map((_, i) => (seen && seen[`${subj}-${level}-${i}`]) || 0);
      const min = Math.min(...counts);
      const idxs = counts.map((c, i) => (c === min ? i : -1)).filter((i) => i >= 0);
      const i = pick(idxs);
      q = pool[i];
      id = seenKey = `${subj}-${level}-${i}`;
    }
    const answer = q.opts[0];
    const options = [...q.opts].sort(() => Math.random() - 0.5);
    return { id, seenKey, subj, level, tag: q.tag, text: q.text, pic: q.pic, options, answer, exp: q.exp, optSvg: q.optSvg || null };
  }

  window.QUIZ_DATA = { LEVELS, SUBJECTS, LEVEL_GOALS, BANK, MATH, MAX_STAGE, TEST_MAX, makeQuestion };
})();
