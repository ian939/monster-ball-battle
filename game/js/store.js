// 저장 (localStorage 한 키). plan §13.3
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const KEY = 'mbb.save';
  const V = 1;

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  function fresh() {
    return {
      v: V,
      created: today(),
      seed: Math.floor(Math.random() * 2 ** 31),
      rolls: 0,
      coins: 0,
      shards: 0,
      tickets: { free: 0, gold: 0 },
      dex: {}, // id: { first: 날짜, n: 만난 횟수 }
      mons: {}, // id: { lv, exp }
      candy: 0,
      team: [],
      machine: null, // [{k, x, y, a}]
      settings: { craneDiff: 'normal', hand: 'right', showMul: 1, swipe: false },
      starter: false,
      log: [], // 최근 뽑기 20개 [{date, kind, id}]
      prog: null, // MBB.Progress.fresh()
      mastery: {}, // 기술 id: 완벽 성공 횟수
      stats: { battles: 0, wins: 0, perfect: 0 },
      dexClaimed: [], // 받은 도감 이정표
    };
  }

  function migrate(s) {
    const base = fresh();
    for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
    s.settings = Object.assign(base.settings, s.settings);
    s.tickets = Object.assign(base.tickets, s.tickets);
    s.v = V;
    return s;
  }

  let cur = null;
  const Store = {
    today,
    get() {
      if (cur) return cur;
      try {
        const raw = localStorage.getItem(KEY);
        cur = raw ? migrate(JSON.parse(raw)) : fresh();
      } catch (e) {
        cur = fresh();
      }
      return cur;
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) { /* 저장 실패해도 놀이는 계속 */ }
    },
    reset() { cur = fresh(); Store.save(); return cur; },
    // 백업 코드 (부모 화면)
    exportCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(Store.get())))); },
    importCode(code) {
      const s = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      if (!s || typeof s !== 'object' || !s.dex) throw new Error('백업 코드가 아니에요');
      cur = migrate(s);
      Store.save();
      return cur;
    },
    rng(tag) {
      const s = Store.get();
      const r = MBB.rng(`${s.seed}:${tag}:${s.rolls++}`);
      return r;
    },
  };

  // ---------- 포켓몬 얻기 ----------
  // 새로 얻은 포켓몬 레벨 = 팀 평균 −2 (최소 5). plan P5
  Store.newMonLevel = function () {
    const s = Store.get();
    const lv = s.team.map((id) => (s.mons[id] || {}).lv || 5);
    const avg = lv.length ? lv.reduce((a, b) => a + b, 0) / lv.length : 5;
    return Math.max(5, Math.round(avg) - 2);
  };
  // 레벨 돌림판 결과 적용 (Gacha.rollLv). 올라갈 때만 바꾸고 경험치는 0 부터
  Store.applyLv = function (id, roll) {
    const s = Store.get(), m = s.mons[id];
    if (!m || !roll.up) return false;
    m.lv = roll.lv; m.exp = 0;
    Store.save();
    return true;
  };
  // 도감 이정표 보상 (plan §8)
  const MILESTONES = [[10, { free: 1 }], [30, { free: 2 }], [50, { free: 2 }], [100, { free: 3 }], [151, { gold: 2 }], [251, { gold: 2 }], [386, { gold: 3 }], [649, { gold: 5 }]];
  Store.addMon = function (id, kind) {
    const s = Store.get();
    const d = s.dex[id];
    if (d) d.n++;
    else s.dex[id] = { first: today(), n: 1 };
    if (!s.mons[id]) {
      s.mons[id] = { lv: Store.newMonLevel(), exp: 0 };
      if (s.team.length < 3) s.team.push(id);
    }
    s.log.unshift({ date: today(), kind, id });
    s.log.length = Math.min(s.log.length, 20);
    // 이정표
    const n = Object.keys(s.dex).filter((k) => !(MBB.MONS[k] || {}).x).length;
    for (const [at, r] of MILESTONES) {
      if (n >= at && !s.dexClaimed.includes(at)) {
        s.dexClaimed.push(at);
        if (r.free) s.tickets.free += r.free;
        if (r.gold) s.tickets.gold += r.gold;
        return { milestone: at, reward: r };
      }
    }
    return null;
  };

  MBB.Store = Store;
})();
