// 기술 화살표 줄 (plan §6.3). 기술마다 한 번 정해지면 고정 → 외우면 이득.
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const DIRS = ['U', 'D', 'L', 'R'];
  const SYM = { U: '↑', D: '↓', L: '←', R: '→' };

  const lengthFor = (power) => (power <= 50 ? 3 : power <= 80 ? 4 : power <= 110 ? 5 : 6);

  function valid(s) {
    for (let i = 2; i < s.length; i++) if (s[i] === s[i - 1] && s[i] === s[i - 2]) return false; // 같은 방향 3번 연속
    if (new Set(s).size < 2) return false;
    if (s.length >= 4 && s.every((d, i) => i < 2 || d === s[i - 2])) return false; // ↑↓↑↓ 같은 되풀이
    return true;
  }

  const cache = {};
  function seqFor(moveId) {
    if (cache[moveId]) return cache[moveId];
    const len = lengthFor(MBB.MOVES[moveId].p);
    const rng = MBB.rng('arrow:' + moveId);
    let s;
    do { s = Array.from({ length: len }, () => DIRS[Math.floor(rng() * 4)]); } while (!valid(s));
    return (cache[moveId] = s);
  }

  // 맞은 칸 수 → 위력 배수 (바닥 0.2, 완벽 1.2, 안 보고 완벽 1.5)
  // blind = 안 보고 바로 (완벽 1.5), hint = 힌트를 봄 (최대 1배 — 2026-12-06 사용자 결정), 둘 다 아니면 보고 외우기 (완벽 1.2, 기술 수첩 연습)
  function score(seq, input, blind, hint) {
    let c = 0;
    seq.forEach((d, i) => { if (input[i] === d) c++; });
    const perfect = c === seq.length;
    const top = hint ? 1 : blind ? 1.5 : 1.2;
    return { correct: c, len: seq.length, perfect, hint: !!hint, mult: perfect ? top : Math.max(0.2, Math.min(1, c / seq.length)) };
  }

  // 숙련도: 완벽 성공 3·10·25번 → ★1·2·3
  const stars = (n) => (n >= 25 ? 3 : n >= 10 ? 2 : n >= 3 ? 1 : 0);

  // 보기 시간 (초). stage: gymA(1~4관) gymB(5~8관) league master
  const PER = { gymA: 0.9, gymB: 0.7, league: 0.55, master: 0.45 };
  function showTime(len, stage, star, mul = 1) {
    const t = 0.8 + (PER[stage] || 0.9) * len - 0.3 * star;
    return Math.max(0.5 + 0.35 * len, t) * mul;
  }
  const inputTime = (len) => len * 2 + 1;

  // 상대의 "입력": 칸마다 acc 확률로 맞힌다
  function simulate(len, acc, rng) {
    let c = 0;
    for (let i = 0; i < len; i++) if (rng() < acc) c++;
    return c === len ? 1.2 : Math.max(0.2, c / len);
  }

  MBB.Arrows = { DIRS, SYM, lengthFor, seqFor, score, stars, showTime, inputTime, simulate, valid };
})();
