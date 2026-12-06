// 글자 배틀 규칙 시험.  node tools/test-spell.js
'use strict';
const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'js/rng.js', 'js/spell.js');
const Sp = MBB.Spell;
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const idOf = (n) => Number(Object.keys(MBB.MOVES).find((k) => MBB.MOVES[k].n === n));

// 낱말
ok(Sp.word(idOf('10만볼트')).join('') === '십만볼트', '10만볼트 → 십만볼트');
ok(Sp.numKo(25) === '이십오' && Sp.numKo(10) === '십' && Sp.numKo(3) === '삼', '숫자 소리');
const used = new Set(Object.values(MBB.MONS).flatMap((m) => m.mv.map(([mid]) => mid)));
ok([...used].every((mid) => Sp.word(mid).length >= 2 && Sp.word(mid).every((c) => /[가-힣]/.test(c))), '쓰는 기술 이름은 모두 한글 2글자 이상');

// 헷갈리는 글자
ok(Sp.confusable('볼').includes('불') || Sp.confusable('볼').includes('보'), `볼 ↔ 불/보 (${Sp.confusable('볼')})`);
const rng = MBB.rng('t');
let fakeOk = true, fakeNear = 0, fakeN = 0;
for (const mid of used) {
  const w = Sp.word(mid), f = Sp.fakes(w, 2, rng);
  if (f.length !== 2 || f.some((x) => w.includes(x) || !Sp.syllables().has(x))) fakeOk = false;
  fakeN += 2; fakeNear += f.filter((x) => w.some((y) => Sp.confusable(y).includes(x))).length;
}
ok(fakeOk, '가짜 글자: 2칸, 그 낱말에 없고, 소리 파일이 있는 글자');
ok(fakeNear / fakeN > 0.8, `가짜 글자 대부분이 헷갈리는 글자 (${Math.round((fakeNear / fakeN) * 100)}%)`);

// 글자 판: 모든 기술 글자 + 가짜, 10~20칸
const ws = [[...'몸통박치기'], [...'박치기'], [...'화염방사']];
const pl = Sp.pool(ws, 2, rng);
const cnt = (a, x) => a.filter((y) => y === x).length;
ok(pl.length >= 10 && pl.length <= 20, `판 크기 10~20 (${pl.length})`);
ok(ws.every((w) => w.every((x) => cnt(pl.map((t) => t.s), x) >= cnt(w, x))), '어느 기술이든 만들 수 있음');
ok(cnt(pl.filter((t) => t.real).map((t) => t.s), '박') === 1, '같은 글자는 한 낱말에 필요한 만큼만 (박 1칸)');
ok(pl.filter((t) => !t.real).every((t) => !ws.flat().includes(t.s)), '가짜 글자는 기술 글자와 겹치지 않음');
{ const big = Sp.pool([[...'몸통박치기'], [...'사이코키네시스'], [...'플레어드라이브'], [...'하이드로펌프']], 2, rng); ok(big.every((t) => t.real) && big.length <= 24, `진짜 글자가 20칸을 넘으면 가짜 없이 (${big.length})`); }
ok(Sp.pool([[...'박치기']], 2, rng, 6, 20).length === 6, '연습: 최소 칸 수 맞춤');

// 쓰기
const words = [{ mid: 1, word: [...'몸통박치기'] }, { mid: 2, word: [...'박치기'] }, { mid: 3, word: [...'몸부림'] }];
let st = Sp.newInput(words);
ok(Sp.press(st, '몸') === 'ok' && Sp.cands(st).length === 2, '첫 글자: 후보 2개');
ok(Sp.press(st, '치') === 'bad' && st.mistakes === 1 && st.typed.length === 1, '틀리면 안 들어감');
ok(Sp.press(st, '통') === 'ok' && Sp.press(st, '박') === 'ok' && Sp.press(st, '치') === 'ok', '이어 쓰기');
ok(Sp.press(st, '기').done === 1, '다 쓰면 그 기술');
st = Sp.newInput(words);
Sp.press(st, '박'); Sp.press(st, '치');
ok(Sp.press(st, '기').done === 2, '다른 기술');
st = Sp.newInput(words);
Sp.press(st, '몸'); Sp.reset(st);
ok(!st.typed.length && Sp.nextOf(st).sort().join() === '몸,박', '처음부터');

// 위력
const base = Sp.baseSec(4, 'gymA');
ok(Math.abs(base - 7.6) < 1e-9 && Sp.baseSec(4, 'master') < base, `기본 시간 (${base})`);
const J = (o) => Sp.judge(Object.assign({ base: 10 }, o));
ok(J({ sec: 3 }).mult === 1.5 && J({ sec: 3 }).gauge === 2, '빠르고 힌트 없이 = 1.5배, ⚡2칸');
ok(J({ sec: 10 }).mult === 1, '기본 시간 = 1배');
ok(J({ sec: 7.5 }).mult === 1.25, '중간 = 1.25배');
ok(J({ sec: 15 }).mult === 0.9 && J({ sec: 60 }).mult === 0.8, '느리면 0.8배까지만');
ok(J({ sec: 3, hint: 1 }).mult === 1.2 && J({ sec: 3, hint: 2 }).mult === 1 && J({ sec: 3, hint: 2 }).gauge === 1, '💡 첫 글자 1.2 · 이름 1 · ⚡1칸');
ok(J({ sec: 3, mistakes: 1 }).mult === 0.75 && J({ sec: 3, mistakes: 3 }).mult === 0.75 && J({ sec: 3, mistakes: 1 }).gauge === 0, '틀리면 반 (한 번만), ⚡ 없음');
ok(J({ sec: 3, top: 1.8 }).mult === 1.8 && J({ sec: 3, hint: 2, free: true }).mult === 1.5, '👊 1.8배 · 🌿 힌트 상한 없음');
ok(Sp.finisher(0) === 2 && Sp.finisher(1) === 1, '필살기: 안 틀리면 2배');
ok(Sp.stars(2) === 0 && Sp.stars(3) === 1 && Sp.stars(25) === 3, '숙련 ✦');

console.log('예: 몸통박치기 가짜', Sp.fakes(Sp.word(idOf('몸통박치기')), 3, MBB.rng('x')).join(' '), '· 화염방사 가짜', Sp.fakes(Sp.word(idOf('화염방사')), 3, MBB.rng('y')).join(' '));
console.log(fail ? `\n실패 ${fail}개 (통과 ${pass})` : `\nOK (${pass}개)`);
process.exit(fail ? 1 : 0);
