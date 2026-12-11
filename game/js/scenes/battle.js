// 배틀 화면 (plan §6). params: { opp }  — opp 는 MBB.Progress 가 만든 상대
import { h, bgStyle, spriteSrc, typeChip, wait, toast, stars, modal } from '../ui.js?v=2026-12-11a';
import { spellBoard, finisherBoard, speed } from '../spellpad.js?v=2026-12-11a';
import { sentenceBoard } from '../sentpad.js?v=2026-12-11a';
import { chargeBoard } from '../chargepad.js?v=2026-12-11a';
import { evolveFlow } from './evolve.js?v=2026-12-11a';
import { VFX } from '../vfx.js?v=2026-12-11a';
const MBB = window.MBB;

export default function battle(root, { go, S, app, params }) {
  const { Battle: Bt, Growth: Gr, Store, Progress: P } = MBB;
  const opp = params.opp;
  // 체육관·리그는 지금 HP 로, 쓰러진 포켓몬은 빼고 (포켓몬 센터 js/center.js). 연습은 다치지 않음
  const Ctr = MBB.Center;
  const practice = opp.kind === 'practice';
  const PRACTICE_EXP = 0.3;
  const party = practice ? S.team.slice(0, opp.party).filter((id) => S.mons[id]) : Ctr.ready(S, opp.party);
  const toCenter = () => go('center', { back: { name: 'battle', params } });
  const name = (id) => MBB.MONS[id].n;
  // 💎 메가진화한 포켓몬은 메가 이름·그림으로
  const mName = (m) => (m.mega ? m.mega.n : name(m.id));
  const mSpr = (m) => (m.mega ? m.mega.f : m.id);
  let B = null;
  let alive = true;

  // ---------- 화면 뼈대 ----------
  const tc = opp.bg === 'stadium' ? '#c8a040' : (MBB.TYPES[opp.bg] || MBB.TYPES.normal).c;
  const foeImg = h('img', { class: 'bspr foe', alt: '' });
  const meImg = h('img', { class: 'bspr me', alt: '' });
  const trainerImg = h('img', { class: 'trainer-img', src: `assets/trainers/${opp.sprite}.png`, alt: '' });
  const foeBox = h('div', { class: 'hpbox foe-box hide' });
  const meBox = h('div', { class: 'hpbox me-box hide' });
  const fx = h('div', { class: 'fx' });
  // 배경: 결승 → final, 리그 → stadium, 체육관(제자 포함) → gym-<타입>, 나머지 → field
  const art = opp.final ? 'final' : opp.bg === 'stadium' ? 'stadium' : MBB.GYMS.some((g) => g.type === opp.bg) ? `gym-${opp.bg}` : 'field';
  const field = h('div', { class: `field ${opp.bg === 'stadium' ? 'stadium' : ''}`, style: { '--tc': tc, ...bgStyle(art) } },
    h('div', { class: 'plat plat-foe' }), h('div', { class: 'plat plat-me' }), trainerImg, foeImg, meImg, foeBox, meBox, fx);
  const msg = h('div', { class: 'bmsg' });
  const ctl = h('div', { class: 'bctl' });
  // 🏠 집 (2026-12-07 사용자 요청 — 배틀·관장 소개에서 나갈 방법이 없었음). 배틀 중이면 한 번 묻고, 다친 HP 는 그대로 (진 것으로 치지 않음)
  const homeBtn = h('button', { class: 'btn small ghost bhome', onclick: () => leave() }, '🏠 집');
  field.append(homeBtn);
  root.append(h('div', { class: 'scene battle' }, field, h('div', { class: 'dock' }, msg, ctl)));
  function leave() {
    if (!B || B.over) return go('home');
    if (window.__battle && window.__battle.result) return;
    modal({ title: '🏠 집으로 갈까요?', body: practice ? '연습 배틀을 그만두고 집으로 가요.' : '배틀을 그만두고 집으로 가요. 진 것으로 치지 않지만, 다친 포켓몬의 HP는 그대로예요.',
      buttons: [{ label: '계속 싸울래요', cls: 'ghost' }, { label: '집으로', cls: 'red', onClick: (c) => {
        c(); B.p.forEach((m) => Bt.gmaxOff(m)); if (!practice) { Ctr.afterBattle(S, opp, party, B); Store.save(); } alive = false; go('home'); } }] });
  }
  const vfx = new VFX(field); // 도트 이펙트 (js/vfx.js)

  const say = async (t, ms = 900) => { msg.textContent = t; await wait(ms * speed()); };
  const balls = (side) => h('div', { class: 'pballs' }, side.map((m) => h('i', { class: m.hp > 0 ? 'on' : '' })));

  function drawBox(side) {
    const isMe = side === 'p';
    const m = isMe ? B.p[B.pi] : B.e[B.ei];
    const box = isMe ? meBox : foeBox;
    const pct = (m.hp / m.max) * 100;
    box.classList.remove('hide');
    box.replaceChildren(...[
      h('div', { class: 'hpn' }, isMe ? null : h('span', { class: 'fi-hint' }, '🔍'), h('b', {}, mName(m)), h('span', {}, ` Lv${m.lv}`), m.big ? h('span', { class: 'bigtag' }, ' 거대!') : null, fastTag(side), ...(isMe ? powTags(m) : [])),
      h('div', { class: 'hpbar' }, h('span', {}, 'HP'), h('div', { class: 'hpt' }, h('i', { style: { width: `${pct}%` }, class: pct > 50 ? 'g' : pct > 20 ? 'y' : 'r' }))),
      h('div', { class: 'hpnum' }, `${m.hp} / ${m.max}`), // 상대 HP 숫자도 (2026-12-09 사용자 요청)
      balls(isMe ? B.p : B.e)].filter(Boolean));
  }
  // 켜져 있는 필살기 표시 (남은 차례)
  function powTags(m) {
    return [m.gmax ? h('span', { class: 'powtag gmax' }, `🌀${m.gmax}`) : null, m.mega ? h('span', { class: 'powtag mega' }, '💎') : null,
      Bt.zOn(B) ? h('span', { class: 'powtag z' }, `⚡Z${B.z}`) : null].filter(Boolean);
  }
  // 필살기 모습: 🌀 커진 채로 · 💎 반짝 · ⚡ 노란 기운
  function auras() {
    const me = B.p[B.pi];
    meImg.classList.toggle('gmaxon', !!me.gmax);
    meImg.classList.toggle('megaon', !!me.mega);
    field.classList.toggle('zon', Bt.zOn(B));
  }
  // 먼저 공격 표시: 두 포켓몬이 다 나와 있을 때 스피드가 더 높은 쪽에 ⚡ 빠름
  function fastTag(side) {
    if (!B || !B.p[B.pi] || !B.e[B.ei] || meBox.classList.contains('hide') || foeBox.classList.contains('hide')) return null;
    const ps = B.p[B.pi].st.spe, es = B.e[B.ei].st.spe;
    if (ps === es) return null;
    return (side === 'p') === ps > es ? h('span', { class: 'fasttag' }, '⚡빠름') : null;
  }
  function setHp(side, hp, max) {
    const box = side === 'p' ? meBox : foeBox;
    const i = box.querySelector('.hpt i');
    const pct = (hp / max) * 100;
    i.style.width = `${pct}%`;
    i.className = pct > 50 ? 'g' : pct > 20 ? 'y' : 'r';
    const num = box.querySelector('.hpnum');
    if (num) num.textContent = `${hp} / ${max}`;
  }
  // 🔍 상대 포켓몬 정보 (2026-12-08 사용자 요청): 상대 그림·이름 상자를 누르면 타입·설명·약점.
  //    정답이 보이지 않게: 상성 퀴즈 중엔 약점을, 문장 배틀에선 도감 설명을 숨긴다
  function foeInfo() {
    if (!B || !alive) return;
    const foe = B.e[B.ei], m = MBB.MONS[foe.id], me = B.p[B.pi];
    if (!foe || foe.hp <= 0) return;
    app.sfx('tap');
    const by = { x4: [], x2: [], half: [], zero: [] };
    for (const t of Object.keys(MBB.TYPES)) { const e = MBB.typeMult(t, m.t); (e >= 4 ? by.x4 : e >= 2 ? by.x2 : e === 0 ? by.zero : e < 1 ? by.half : []).push(t); }
    const chips = (list) => (list.length ? list.map(typeChip) : [h('span', { class: 'muted' }, '없어요')]);
    const row = (label, list, cls) => h('div', { class: `fi-row ${cls}` }, h('b', {}, label), h('div', { class: 'fi-chips' }, chips(list)));
    const sent = (MBB.SENT && MBB.SENT[foe.id]) || {};
    const desc = [6, 5, 4, 3].map((n) => (sent[n] || [])[0]).find(Boolean);
    const mine = Gr.movesAt(me.id, me.lv).filter((mid) => Bt.eff(mid, foe.id) >= 2).map((mid) => MBB.MOVES[mid].n);
    const hideWeak = !!B.quizNow;
    modal({
      cls: 'foe-info',
      title: `🔍 ${m.n} Lv${foe.lv}`,
      body: h('div', { class: 'fi' },
        h('div', { class: 'fi-top' }, h('img', { class: 'spr', src: spriteSrc(foe.id, 'front'), alt: '' }),
          h('div', {}, h('div', { class: 'meta' }, stars(m.g), ...m.t.map(typeChip)),
            h('p', { class: 'fi-desc' }, sentMode ? '📝 문장 배틀 중이라 설명은 숨겨 둘게요!' : desc || '아직 설명이 없어요.'))),
        hideWeak ? h('div', { class: 'fi-row quiz' }, '🤔 지금은 상성 퀴즈 중! 약점은 퀴즈가 끝나면 보여 줄게요.')
          : h('div', {},
            by.x4.length ? row('👍 아주 잘 들어요 (5배)', by.x4, 'x4') : null,
            row('👍 잘 들어요 (2.5배)', by.x2, 'x2'),
            row('👎 잘 안 들어요', by.half, 'half'),
            by.zero.length ? row('✖ 안 들어요', by.zero, 'zero') : null,
            h('div', { class: 'fi-mine' }, mine.length ? `💡 ${name(me.id)}의 기술 중 잘 듣는 것: ${mine.join(', ')}` : `💡 ${name(me.id)}에게는 잘 듣는 기술이 없어요. 교체해 볼까요?`))),
      buttons: [{ label: '알겠어요!', cls: 'red' }],
    });
  }
  foeImg.addEventListener('click', foeInfo);
  foeBox.addEventListener('click', foeInfo);

  function showMon(side) {
    const isMe = side === 'p';
    const m = isMe ? B.p[B.pi] : B.e[B.ei];
    const img = isMe ? meImg : foeImg;
    img.src = spriteSrc(isMe ? mSpr(m) : m.id, isMe ? 'back' : 'front');
    img.className = `bspr ${isMe ? 'me' : 'foe'} appear${m.big ? ' big' : ''}`;
    if (isMe) auras();
    drawBox(side);
    drawBox(isMe ? 'e' : 'p'); // ⚡ 빠름 표시를 양쪽 다시
  }
  // 💢 입힌 데미지 숫자 (2026-12-08 사용자 요청): 맞은 포켓몬 위에 "-47" 이 튀어 오른다. 잘 들으면 크고 빨갛게
  function dmgPop(target, n, eff) {
    const fr = field.getBoundingClientRect(), r = target.getBoundingClientRect();
    if (!fr.width) return;
    const cls = eff >= 2 ? 'good' : eff === 0 ? 'none' : eff < 1 ? 'bad' : '';
    const d = h('div', { class: `dmgpop ${cls}`, style: { left: `${((r.left + r.width / 2 - fr.left) / fr.width) * 100}%`, top: `${((r.top + r.height * 0.25 - fr.top) / fr.height) * 100}%` } },
      eff === 0 ? '0' : `-${n}`);
    fx.append(d);
    setTimeout(() => d.remove(), 1500 * speed());
  }
  function anim(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); return wait(ms * speed()); }
  // 튀어 오르는 글자: 동시에 여러 개(메가 1.3배·등장 1.3배·효과 굉장 …)면 겹치지 않게 빈 줄에 차례로 (2026-12-10 사용자 요청)
  const POP_LANES = [8, 23, 38, 53, 68]; // 필드 높이 % (위에서부터)
  const popLane = POP_LANES.map(() => 0); // 줄마다 비는 시각
  function pop(text, cls) {
    const now = Date.now();
    let i = popLane.findIndex((t) => t <= now);
    if (i < 0) i = popLane.indexOf(Math.min(...popLane)); // 다 차 있으면 가장 먼저 비는 줄
    popLane[i] = now + 1300;
    const p = h('div', { class: `pop ${cls || ''}`, style: { top: `${POP_LANES[i]}%` } }, text);
    fx.append(p);
    setTimeout(() => p.remove(), 1400);
  }

  // ---------- 팁 (js/tips.js) ----------
  const Tips = MBB.Tips;
  const lostBefore = Tips.losses(S, opp);
  const tipAct = { practice: ['연습 배틀', () => go('battle', { opp: P.practiceOpponent(S, Store.rng('opp')) })], team: ['내 포켓몬', () => go('team', { back: { name: 'battle', params } })], catch: ['뽑으러 가기', () => go('catch')], quiz: ['✏️ 퀴즈 풀러 가기', () => go('quiz')], center: ['🏥 포켓몬 센터', toCenter] };
  // 소개 화면 팁 (2026-12-07): 한 줄 + 📖 모두 보기 (규칙이 있으면 자리가 좁아 다 못 보여 줬음)
  const introTips = (tips) => h('div', { class: 'tipbox intro-tip' },
    h('div', { class: 'tiphead' }, h('b', {}, '💡 이기는 팁'), h('button', { class: 'btn small blue', onclick: () => {
      const close = modal({ cls: 'tips-modal', title: '💡 이기는 팁', body: h('div', {}, tips.map((t) => h('div', { class: 'tip' }, h('span', { class: 'tip-ic' }, t.ic), h('span', {}, t.text),
        t.act && tipAct[t.act] ? h('button', { class: 'btn small blue', onclick: () => { close(); tipAct[t.act][1](); } }, tipAct[t.act][0]) : null))), buttons: [{ label: '닫기', cls: 'ghost' }] });
    } }, `📖 팁 모두 보기 (${tips.length})`)),
    h('div', { class: 'tip clamp' }, h('span', { class: 'tip-ic' }, tips[0].ic), h('span', {}, tips[0].text)));
  const tipBox = (tips, withAct) => h('div', { class: 'tipbox' }, h('b', {}, '💡 이기는 팁'), tips.map((t) =>
    h('div', { class: 'tip' }, h('span', { class: 'tip-ic' }, t.ic), h('span', {}, t.text),
      withAct && t.act && tipAct[t.act] ? h('button', { class: 'btn small blue', onclick: () => { document.querySelectorAll('.result-wrap').forEach((x) => x.remove()); tipAct[t.act][1](); } }, tipAct[t.act][0]) : null)));

  // ---------- 1. 소개 ----------
  function intro() {
    root.firstChild.classList.add('intro-mode'); // 소개 땐 아래 칸을 넓게 (팁·규칙이 잘리지 않게)
    trainerImg.classList.remove('hide');
    msg.textContent = `${opp.n}: "${opp.hi}"`;
    const ace = opp.team[opp.team.length - 1].id;
    const good = Object.keys(MBB.TYPES).filter((t) => MBB.typeMult(t, MBB.MONS[ace].t) >= 2);
    ctl.replaceChildren(h('div', { class: 'intro' },
      h('div', { class: 'intro-l' },
        h('div', { class: 'label' }, `내 팀 (앞에서 ${opp.party}마리)`),
        h('div', { class: 'lineup' }, party.map((id) => h('div', { class: 'lu' }, h('img', { src: spriteSrc(id, 'still'), alt: '' }), h('span', {}, `Lv${S.mons[id].lv}`),
          practice ? null : h('div', { class: 'lu-hp' }, h('i', { style: { width: `${(Ctr.hp(S, id) / Ctr.maxHp(S, id)) * 100}%` } }))))),
        practice ? h('div', { class: 'pc-tip' }, '🏋️ 연습 배틀이라 다치지 않아요!')
          : sickTeam() ? h('div', { class: 'pc-tip' }, '🏥 다친 포켓몬이 있어요. ', h('button', { class: 'btn small blue', onclick: toCenter }, '포켓몬 센터')) : null,
        h('div', { class: 'hint' }, `상대는 ${opp.team.length}마리! 마지막 포켓몬 `, ...MBB.MONS[ace].t.map(typeChip),
          good.length ? h('span', {}, ' 에는 ', ...good.slice(0, 4).map(typeChip), ' 기술이 잘 들어요') : null),
        opp.rule ? h('div', { class: 'rulebox' }, h('span', { class: 'rule-ic' }, opp.rule.ic), h('div', {}, h('b', {}, `관장 특수 규칙: ${opp.rule.n}`), h('div', {}, P.ruleText(S, opp.rule)))) : null,
        lostBefore ? introTips(Tips.before(S, opp)) : null),
      h('div', { class: 'intro-r' },
        h('button', { class: 'btn ghost', onclick: () => go('help', { tab: 'battle', back: { name: 'battle', params } }) }, '❓ 배틀 방법'),
        h('button', { class: 'btn ghost', onclick: () => go('team', { back: { name: 'battle', params } }) }, '팀 바꾸기'),
        opp.kind === 'practice' ? h('button', { class: 'btn ghost', onclick: () => go('adventure') }, '그만하기') : null,
        h('button', { class: 'btn red big start', onclick: start }, '배틀 시작!'))));
  }

  // ---------- 2. 시작 ----------
  async function start() {
    app.sfx('coin');
    B = Bt.create({ player: party.map((id) => ({ id, lv: S.mons[id].lv, hp: practice ? undefined : Ctr.hp(S, id) })), enemy: opp.team, acc: opp.acc, ai: opp.ai, seed: `${S.seed}:b${S.stats.battles}:${Date.now() % 1e6}` });
    root.firstChild.classList.remove('intro-mode');
    window.__battle = { B, opp, vfx, meImg, foeImg, pop };
    if (opp.rule) field.append(h('div', { class: 'rulechip' }, `${opp.rule.ic} ${opp.rule.n}: ${P.ruleText(S, opp.rule)}`));
    ctl.replaceChildren();
    trainerImg.classList.add('leave');
    await wait(500 * speed());
    trainerImg.classList.add('hide');
    showMon('e');
    app.sfx('pop');
    await say(`상대: 가라, ${name(B.e[0].id)}!`);
    showMon('p');
    app.sfx('pop');
    await say(`가랏, ${name(B.p[0].id)}!`);
    if (Tips.cheer(S, opp)) await say('📣 응원 모드! 시간을 더 넉넉히 줄게요.', 1200);
    menu();
  }

  // ---------- 3. 기술 쓰기 (글자 배틀 — js/spell.js, js/spellpad.js) ----------
  const Sp = MBB.Spell;
  const rk = opp.rule ? opp.rule.k : null; // 관장 특수 규칙 (C) — 관장전에만
  const spellRule = { free: rk === 'calm', top: rk === 'focus' ? 1.8 : 1.5, reshuffle: rk === 'wave' || rk === 'storm', rocks: rk === 'heavy' ? 2 : 0, hintSec: rk === 'dark' ? 2 : 0 };
  const spellMul = () => (S.settings.showMul || 1) * (Tips.cheer(S, opp) ? Tips.CHEER_MUL : 1) * (rk === 'hot' || rk === 'storm' ? 0.6 : 1);
  const nFake = (opp.stage === 'league' || opp.stage === 'master' ? 4 : 2) + (rk === 'trick' ? 3 : 0); // 판은 10칸이 안 되면 가짜로 채움
  const srng = Store.rng('spell');
  // 배틀 방식 (부모 모드 ③): 📝 문장 맞추기(기본, 2026-12-07) · 🔤 글자 찾기
  const bmode = S.settings.battleMode || 'charge'; // 🇬🇧 영어 충전이 기본 (2026-12-08)
  const sentMode = bmode === 'sentence', chargeMode = bmode === 'charge';
  const Ch = MBB.Charge;
  const chargeRule = { forgive: rk === 'calm', boost: rk === 'focus' ? 1.5 : rk === 'heavy' ? 0.7 : 1, noPic: rk === 'dark', n: rk === 'trick' || rk === 'storm' || rk === 'hot' ? 4 : 3, qSec: 0, wave: rk === 'wave' || rk === 'storm' }; // 문제당 시간 제한은 없앰 (2026-12-08 사용자 요청 — 너무 짧았음)
  const wordLv = S.settings.wordLv || 1; // 배틀 영어 단어 레벨 (부모 모드 ③, 기본 Lv1)
  const recentWords = [];
  S.wordMiss = S.wordMiss || [];
  const wordStat = (ok, w) => {
    S.stats.words = S.stats.words || { c: 0, n: 0 }; S.stats.words.n++; if (ok) S.stats.words.c++;
    S.wordMiss = S.wordMiss.filter((x) => x !== w.id); if (!ok) { S.wordMiss.push(w.id); if (S.wordMiss.length > 40) S.wordMiss.shift(); }
  };
  let testWrong = false; // 시험용
  const Se = MBB.Sent;
  const sentRule = { free: rk === 'calm', top: rk === 'focus' ? 1.8 : 1.5, reshuffle: rk === 'wave' || rk === 'storm', hintSec: rk === 'dark' ? 2 : 0, longer: rk === 'heavy' ? 1 : 0, fakes: rk === 'trick' ? 2 : 0 };
  const usedSent = [];

  function menu() {
    if (!alive) return;
    const me = B.p[B.pi], foe = B.e[B.ei];
    const moves = Gr.movesAt(me.id, me.lv);
    // D. 상성 퀴즈: 상대 포켓몬이 새로 나올 때 한 번, 👍 기술과 아닌 기술이 섞여 있을 때만
    B.quizAsked = B.quizAsked || {};
    const goods = moves.filter((m) => Bt.eff(m, foe.id) >= 2);
    const quiz = !B.quizAsked[B.ei] && goods.length && goods.length < moves.length;
    if (quiz) { B.quizAsked[B.ei] = true; B.quizNow = true; }
    const full = (B.gauge || 0) >= GAUGE_MAX;
    const tip = !quiz && (lostBefore || B.p.some((m) => m.hp <= 0)) ? Tips.during(S, B) : null;
    if (quiz) msg.replaceChildren(h('b', { class: 'tq' }, '🤔 상성 퀴즈! '), `상대 `, ...MBB.MONS[foe.id].t.map(typeChip), ` 에 가장 잘 듣는 기술은? 그 기술을 쓰면 1.2배!`);
    else if (full) msg.replaceChildren(h('b', { class: 'fin-t' }, '✨ 필살기 준비 완료! '), '✨ 버튼을 눌러 🌀 거다이맥스 · 💎 메가진화 · ⚡ Z기술 중 하나를 골라요!');
    else msg.replaceChildren(chargeMode ? `${mName(me)}, 기술을 고르고 영어 단어로 위력을 모아요! ` : sentMode ? `${mName(me)}, 기술을 고르고 상대 ${name(foe.id)}의 도감 문장을 맞춰요! ` : `${mName(me)}, 기술을 골라 글자를 찾아 눌러요! `, speedLine(me, foe, moves), tip ? h('span', { class: 'tipline' }, ` 💡 ${tip.text}`) : '');

    // 기술 카드 특징 (2026-12-06 사용자 요청: 스킬명·데미지·어떤 타입에 강한지)
    const effMark = (mid) => {
      const e = Bt.eff(mid, foe.id);
      return quiz ? h('span', { class: 'effb quizq' }, '?') : e >= 2 ? h('span', { class: 'effb good' }, '👍2.5배') : e === 0 ? h('span', { class: 'effb none' }, '✖안 통해') : e < 1 ? h('span', { class: 'effb bad' }, '👎약해') : null;
    };
    const info = (mid, locked) => {
      const mv = MBB.MOVES[mid], st = Sp.stars(S.mastery[mid] || 0);
      const strong = Object.keys(MBB.TYPES).filter((t) => MBB.typeMult(mv.t, [t]) >= 2);
      return h('div', { class: 'sc-info' },
        h('div', { class: 'sc-l1' }, typeChip(mv.t), h('span', { class: 'sc-pow' }, `위력 ${mv.p}`), h('span', { class: 'sc-cat' }, mv.c === 'p' ? '👊물리' : '✨특수'),
          locked ? null : effMark(mid),
          Bt.light(mid) ? h('span', { class: 'priotag fast light' }, '🪶먼저') : Bt.prio(mid) > 0 ? h('span', { class: 'priotag fast' }, '⏩먼저') : Bt.prio(mid) < 0 ? h('span', { class: 'priotag slow' }, '⏪나중') : null,
          !locked && me.ki && !Bt.light(mid) ? h('span', { class: 'sc-ki' }, '💫1.5배') : null,
          !locked && mid === MBB.MONS[me.id].sig ? h('span', { class: 'sigst' }, '★') : null,
          !locked && Bt.fatigue(me, mid) < 1 ? h('span', { class: 'sc-tired' }, `😮‍💨${Math.round(Bt.fatigue(me, mid) * 100)}%`) : null, st ? h('span', { class: 'mst' }, '✦'.repeat(st)) : null),
        h('div', { class: 'sc-l2' }, ...l2(mid, locked, strong)));
    };
    // 5. 이 상대에게 실제로 몇이 되는지 (2026-12-08 사용자 결정): 위력 30 👍 → 75, 위력 90 👎 → 31
    const real = (mid) => Math.round(MBB.MOVES[mid].p * Bt.eff(mid, foe.id));
    function l2(mid, locked, strong) {
      const e = Bt.eff(mid, foe.id), out = [];
      if (!locked && !quiz && e !== 1) out.push(h('b', { class: `sc-real ${e >= 2 ? 'good' : e === 0 ? 'none' : 'bad'}` }, e === 0 ? '✖ 이 상대에겐 0' : `${e >= 2 ? '👍' : '👎'} 이 상대에겐 ${real(mid)}${e >= 2 ? '!' : ''}`));
      if (Bt.light(mid)) out.push(h('span', { class: 'sc-light' }, out.length ? ' 💫다음 1.5배' : '🪶 먼저 치고 💫 다음 기술 1.5배'));
      if (out.length) return out;
      return strong.length ? ['강해요 ', ...strong.map((t) => h('span', { class: 'sc-t', style: { background: MBB.TYPES[t].c } }, MBB.TYPES[t].n))] : ['잘 듣는 타입이 없어요'];
    }
    const sentBase = (n) => Se.baseSec(n, opp.stage, spellMul());
    const pad = chargeMode
      ? chargeBoard({ moves: MBB.MONS[me.id].mv, lv: me.lv, wordLv, info, rng: srng, vs: quiz ? null : (mid) => Bt.eff(mid, foe.id) * (me.ki && !Bt.light(mid) ? Bt.KI : 1), recent: recentWords, miss: S.wordMiss, stats: wordStat,
        play: (l) => app.play(l, 120), sfx: app.sfx, rule: chargeRule, onDone: (mid, sc) => doMove(mid, sc) })
      : sentMode
      ? sentenceBoard({ moves: MBB.MONS[me.id].mv, lv: me.lv, monId: foe.id, info, base: sentBase, rng: srng, avoid: usedSent,
        play: (l) => app.play(l, 120), sfx: app.sfx, rule: sentRule, onDone: (mid, sc, sent) => { usedSent.push(sent.text); doMove(mid, sc); } })
      : spellBoard({
        moves: MBB.MONS[me.id].mv, lv: me.lv, nFake, rng: srng, base: (n) => Sp.baseSec(n, opp.stage, spellMul()), info,
        play: (l) => app.play(l, 120), sfx: app.sfx, rule: spellRule, onDone: (mid, sc) => doMove(mid, sc),
      });
    // 5. 효과 굉장한 카드는 반짝, 약한 카드는 흐리게
    if (!quiz) pad.cards.forEach((c) => { const e = Bt.eff(c.mid, foe.id); const k = c.locked ? '' : e >= 2 ? 'eff-good' : e === 0 ? 'eff-none' : e < 1 ? 'eff-bad' : ''; if (k) c.el.classList.add(k); });
    const free = sentMode ? sentRule.free : spellRule.free;
    const hintLabel = () => chargeMode ? ['🔊 다시 듣기', null] : sentMode
      ? (pad.hint >= 2 ? ['🔊 다시 듣기', null] : [pad.hint === 1 ? '🔊 문장 듣기' : '💡 놓을 칩', h('small', {}, free ? '위력 그대로' : pad.hint === 1 ? '1배까지' : '1.2배까지')])
      : (pad.hint >= 2 ? ['💡 다 보여 줬어요', null] : [pad.hint === 1 ? '💡 이름 보기' : '💡 첫 글자', h('small', {}, free ? '위력 그대로' : pad.hint === 1 ? '1배까지' : '1.2배까지')]);
    const hintBtn = h('button', { class: 'btn small gold hintbtn', onclick: () => moreHint() }, ...hintLabel());
    const moreHint = () => {
      if ((sentMode || chargeMode) && !pad.cur) { toast('먼저 왼쪽 기술 카드를 눌러요!'); return; }
      if (chargeMode) { pad.moreHint(); return; }
      if (sentMode && pad.hint >= 2) { if (pad.cur.sent.audio) app.play([pad.cur.sent.audio]); return; }
      pad.moreHint(); hintBtn.replaceChildren(...hintLabel().filter(Boolean)); hintBtn.classList.toggle('off', !sentMode && pad.hint >= 2);
    };
    const canSwap = Bt.alive(B.p).length > 1;
    const side = h('div', { class: 'side' },
      gaugeEl(),
      full ? h('button', { class: 'btn red finbtn', onclick: () => pickPower(moves) }, '✨ 필살기!') : null,
      hintBtn,
      chargeMode ? null : h('button', { class: 'btn small ghost', onclick: () => pad.reset() }, '↩ 처음부터'),
      // 2026-12-11: 상성 퀴즈 차례에도 교체 가능(바꾸면 퀴즈는 넘어감), 못 바꿀 땐 이유를 알려 줌
      h('button', { class: `btn small ${canSwap ? 'ghost' : 'off'}`, onclick: () => (canSwap ? pickSwap(false) : toast('바꿀 수 있는 포켓몬이 없어요! 다른 포켓몬이 모두 쓰러졌거나 같이 오지 않았어요.', 2600)) }, '🔁 교체'),
      opp.kind === 'practice' ? h('button', { class: 'btn small ghost', onclick: () => go('adventure') }, '그만하기') : null);
    ctl.replaceChildren(h('div', { class: 'menu spell' }, pad.el, side));
    root.firstChild.classList.add('spell-mode');
    window.__spell = { mode: bmode, press: (s) => (chargeMode ? (testWrong = true) : pad.press(s)), hint: () => moreHint(), get wrong() { return chargeMode ? 'x' : pad.wrong; }, seqOf: (i) => Sp.word(moves[i]), pad,
      rule: sentMode ? sentRule : spellRule, nFake, base: sentMode ? sentBase : (n) => Sp.baseSec(n, opp.stage, spellMul()) };
    window.__battle.menu = { moves, quiz: !!quiz, pad, pick: (i) => (chargeMode ? (pad.select(i), pad.cur.st.k = testWrong ? 0 : 5, testWrong = false, pad.fire()) : sentMode ? pad.solve(i) : Sp.word(moves[i]).forEach((s) => pad.press(s))), finisher: (p = 'gmax', form = 0) => { finPow = mkPow(p, form); openFinisher(moves); }, power: () => pickPower(moves) }; // 시험용으로도 열 수 있게 (화면엔 게이지가 차야 버튼이 보임)
  }

  // ✨ 필살기 고르기 (2026-12-10 사용자 결정): 게이지 ⚡3칸이 차면 셋 중 하나. 쓰는 차례는 셋 다 아래 문제로 위력 2배
  const POWERS = {
    gmax: { ic: '🌀', n: '거다이맥스', d: `HP가 2배! (${Bt.GMAX_TURNS}차례)` },
    mega: { ic: '💎', n: '메가진화', d: '공격력 1.3배! (배틀 끝까지)' },
    z: { ic: '⚡', n: 'Z기술', d: `내 기술이 모두 먼저! (${Bt.Z_TURNS}차례)` },
  };
  let finPow = null; // { power, form, title }
  const mkPow = (power, form = 0) => ({ power, form, title: `${POWERS[power].ic} ${POWERS[power].n}` });
  function pickPower(moves) {
    window.__spell = null;
    const me = B.p[B.pi];
    const forms = (MBB.MEGA || {})[me.id] || [];
    const why = { gmax: me.gmax ? '지금 거다이맥스 중이에요' : '', mega: me.mega ? '벌써 메가진화했어요' : !forms.length ? '메가스톤이 없어요' : '', z: Bt.zOn(B) ? '지금 Z기술 중이에요' : '' };
    const go = (p, form) => { app.sfx('tap'); finPow = mkPow(p, form); openFinisher(moves); };
    const card = (p, extra) => h('div', { class: `pw-card ${p} ${why[p] ? 'off' : ''}` },
      h('div', { class: 'pw-ic' }, POWERS[p].ic), h('b', {}, POWERS[p].n), h('div', { class: 'pw-d' }, why[p] ? `🔒 ${why[p]}` : POWERS[p].d), extra || null);
    const megaPick = forms.length && !why.mega
      ? h('div', { class: 'pw-forms' }, forms.map((fm, i) => h('button', { class: 'pw-form', onclick: () => go('mega', i) },
        h('img', { src: spriteSrc(fm.f, 'still'), alt: '' }), h('span', {}, fm.k ? `${fm.k}` : fm.n))))
      : null;
    const btn = (p, el) => (why[p] ? el : (el.addEventListener('click', (ev) => { if (!ev.target.closest('.pw-form')) { if (p === 'mega') { if (forms.length === 1) go('mega', 0); } else go(p, 0); } }), el));
    msg.replaceChildren(h('b', { class: 'fin-t' }, '✨ 필살기! '), forms.length > 1 && !why.mega ? '하나를 골라요! 💎 메가진화는 X 와 Y 중 골라요.' : '하나를 골라요!');
    ctl.replaceChildren(h('div', { class: 'menu spell' }, h('div', { class: 'pw-pick' }, btn('gmax', card('gmax')), btn('mega', card('mega', megaPick)), btn('z', card('z'))),
      h('div', { class: 'side' }, gaugeEl(), h('button', { class: 'btn small ghost', onclick: () => menu() }, '보통 공격으로'))));
    window.__battle.menu = null;
    window.__power = { why, forms, pick: (p, form = 0) => !why[p] && go(p, form) };
  }

  // 🌀💎⚡ 필살기 문제 (2026-12-07 거다이맥스로 시작) = 영어 충전 2배 / 소리 듣고 긴 문장 / 받아쓰기
  function openFinisher(moves) {
    window.__spell = null; window.__power = null;
    finPow = finPow || mkPow('gmax');
    const T = finPow.title, isG = finPow.power === 'gmax';
    const foe = B.e[B.ei];
    if (chargeMode) { // 🌀 거다이맥스 충전: 오르는 폭 2배 + 맞힐 때마다 포켓몬이 커짐
      const me = B.p[B.pi];
      const info = (mid) => h('div', { class: 'sc-info' }, h('div', { class: 'sc-l1' }, typeChip(MBB.MOVES[mid].t), h('span', { class: 'sc-pow' }, `위력 ${MBB.MOVES[mid].p}`),
        Bt.eff(mid, foe.id) >= 2 ? h('span', { class: 'effb good' }, '👍2.5배') : null));
      const fb = chargeBoard({ moves: moves.map((m) => [m, 0]), lv: me.lv, wordLv, info, rng: srng, recent: recentWords, miss: S.wordMiss, stats: wordStat, gmax: true, title: T,
        onGrow: (k) => { if (!isG) { meImg.classList.toggle('charging', k > 0); return; } meImg.style.transform = `translateX(-${50 - 20 * (k / Ch.MAX_Q)}%) scale(${(2.8 + 2.4 * (k / Ch.MAX_Q)).toFixed(2)})`; field.classList.toggle('gmax-sky', k > 0); },
        play: (l) => app.play(l, 120), sfx: app.sfx, rule: chargeRule, onDone: (mid, sc) => doMove(mid, sc) });
      msg.replaceChildren(h('b', { class: 'fin-t' }, `${T}! `), isG ? '영어 문제를 맞힐 때마다 포켓몬이 커지고 위력이 2배로 올라요!' : '영어 문제를 맞힐 때마다 위력이 2배로 올라요!');
      ctl.replaceChildren(h('div', { class: 'menu spell' }, fb.el, h('div', { class: 'side' }, gaugeEl(),
        h('button', { class: 'btn small gold hintbtn', onclick: () => fb.moreHint() }, '🔊 다시 듣기'),
        h('button', { class: 'btn small ghost', onclick: () => { meImg.style.transform = ''; meImg.classList.remove('charging'); field.classList.remove('gmax-sky'); finPow = null; menu(); } }, '보통 공격으로'))));
      window.__battle.menu = null;
      window.__fin = fb;
      return;
    }
    if (sentMode) { // 🌀 거다이맥스 = 소리 듣고 가장 긴 문장 맞추기
      const me = B.p[B.pi];
      const info = (mid) => h('div', { class: 'sc-info' }, h('div', { class: 'sc-l1' }, typeChip(MBB.MOVES[mid].t), h('span', { class: 'sc-pow' }, `위력 ${MBB.MOVES[mid].p}`),
        Bt.eff(mid, foe.id) >= 2 ? h('span', { class: 'effb good' }, '👍2.5배') : null));
      const fb = sentenceBoard({ moves: moves.map((m) => [m, 0]), lv: me.lv, monId: foe.id, info, base: (n) => Se.baseSec(n, opp.stage, spellMul()), rng: srng, avoid: usedSent,
        play: (l) => app.play(l, 120), sfx: app.sfx, rule: {}, finisher: true, title: T, onDone: (mid, sc, sent) => { usedSent.push(sent.text); doMove(mid, sc); } });
      msg.replaceChildren(h('b', { class: 'fin-t' }, `${T}! `), '기술을 고르면 긴 문장을 들려줘요. 듣고 순서대로! 안 틀리면 2배!');
      ctl.replaceChildren(h('div', { class: 'menu spell' }, fb.el, h('div', { class: 'side' }, gaugeEl(),
        h('button', { class: 'btn small gold hintbtn', onclick: () => fb.cur && fb.cur.sent.audio && app.play([fb.cur.sent.audio]) }, '🔊 다시 듣기'),
        h('button', { class: 'btn small ghost', onclick: () => { finPow = null; menu(); } }, '보통 공격으로'))));
      window.__battle.menu = null;
      window.__fin = fb;
      return;
    }
    const badge = (mid) => { const e = Bt.eff(mid, foe.id); return h('span', { class: 'sbadge-in' }, typeChip(MBB.MOVES[mid].t), e >= 2 ? h('span', { class: 'effb good' }, '👍') : e === 0 ? h('span', { class: 'effb none' }, '✖') : e < 1 ? h('span', { class: 'effb bad' }, '👎') : null); };
    const fb = finisherBoard({ words: moves, badge, title: T, play: (l) => app.play(l, 120), sfx: app.sfx, rng: srng,
      onDone: (mid, mistakes) => doMove(mid, { mult: Sp.finisher(mistakes), perfect: !mistakes, hint: 0, gauge: 0, fin: true }), onCancel: () => { finPow = null; menu(); } });
    msg.replaceChildren(h('b', { class: 'fin-t' }, `${T}! `), '소리를 듣고 기술 이름을 써요. 안 틀리면 2배!');
    ctl.replaceChildren(h('div', { class: 'menu spell' }, fb.el, h('div', { class: 'side' }, gaugeEl())));
    window.__battle.menu = null;
    window.__fin = fb;
  }

  // 누가 먼저 치나 (상대가 보통 기술을 쓴다고 보고)
  function speedLine(me, foe, moves) {
    if (Bt.zOn(B)) return h('span', { class: 'spdline fast' }, `⚡ Z기술 ${B.z}차례 더! 내 기술이 모두 먼저!`);
    const f = Bt.first(me, null, foe, null);
    const hasFast = moves.some((m) => Bt.myPrio(m) > 0);
    if (f === 'p') return h('span', { class: 'spdline fast' }, '⚡ 내가 더 빨라서 먼저 공격해요!');
    if (f === 'e') return h('span', { class: 'spdline slow' }, hasFast ? '🐢 상대가 더 빨라요. ⏩ 기술은 먼저 나가요!' : '🐢 상대가 더 빨라서 먼저 공격해요.');
    return h('span', { class: 'spdline' }, '⚖️ 빠르기가 같아요. 누가 먼저일까?');
  }

  // ---------- 거다이맥스 게이지 ----------
  const GAUGE_MAX = 3; // 힌트 없이 안 틀리면 2칸, 힌트 보고 안 틀리면 1칸
  const gaugeEl = () => h('div', { class: `gauge ${(B.gauge || 0) >= GAUGE_MAX ? 'full' : ''}` }, h('small', {}, '필살기'),
    h('div', { class: 'gpips' }, Array.from({ length: GAUGE_MAX }, (_, i) => h('i', { class: i < (B.gauge || 0) ? 'on' : '' }, '⚡'))));

  // 다 썼다 → 공격. sc = Spell.judge 결과 (거다이맥스면 fin)
  async function doMove(mid, sc) {
    window.__battle.menu = null; window.__spell = null; window.__fin = null;
    const mv = MBB.MOVES[mid];
    const foe = B.e[B.ei];
    let bonus = 1;
    // D. 상성 퀴즈 답
    if (B.quizNow) {
      B.quizNow = false;
      S.stats.typeQuiz = S.stats.typeQuiz || { c: 0, n: 0 };
      S.stats.typeQuiz.n++;
      if (Bt.eff(mid, foe.id) >= 2) { S.stats.typeQuiz.c++; bonus = 1.2; app.sfx('right'); pop('정답! 1.2배!', 'perfect'); }
      else {
        const good = Gr.movesAt(B.p[B.pi].id, B.p[B.pi].lv).filter((m) => Bt.eff(m, foe.id) >= 2).map((m) => MBB.MOVES[m].n);
        await say(`👍 잘 듣는 기술은 ${good.join(', ')} 이었어요! 다음엔 그걸 써 봐요.`, 1600);
        if (!alive) return;
      }
    }
    B.spell = B.spell || { c: 0, n: 0 };
    B.spell.n++; if (sc.perfect) B.spell.c++;
    if (sc.perfect && !sc.hint && !sc.fin) {
      const before = Sp.stars(S.mastery[mid] || 0);
      S.mastery[mid] = (S.mastery[mid] || 0) + 1;
      S.stats.perfect++;
      const after = Sp.stars(S.mastery[mid]);
      if (after > before) toast(`${mv.n} 숙련 ${'✦'.repeat(after)}! 혼자서도 척척!`, 2600);
    }
    if (sc.fin) B.gauge = 0;
    else {
      const was = B.gauge || 0;
      B.gauge = Math.min(GAUGE_MAX, was + sc.gauge);
      if (was < GAUGE_MAX && B.gauge >= GAUGE_MAX) toast('⚡⚡⚡ 필살기 준비 완료! ✨ 버튼을 눌러 봐요!', 2200);
    }
    window.__battle.gauge = B.gauge;
    window.__battle.lastSc = { mid, ...sc, bonus };
    // 결과 한 줄
    const pct = Math.round(sc.mult * bonus * 100);
    msg.textContent = sc.k != null ? `${sc.why === 'full' ? '✨ 만점 충전! ' : ''}${mv.n}! 영어 ${sc.k}개 맞혀서 위력 ${Math.round(sc.power * bonus)}${sc.fin ? ` (${POWERS[(finPow || mkPow('gmax')).power].n})` : ''}`
      : sc.fin ? (sc.perfect ? `🔥 받아쓰기 성공! ${mv.n}! 위력 2배!` : `${mv.n}! 틀린 게 있어서 보통 위력이에요.`)
      : !sc.perfect ? `${mv.n}! 틀린 게 있어서 위력 ${pct}%`
      : sc.fast && !sc.hint ? `⚡ 빨라요! ${mv.n}! 위력 ${pct}%` : `${mv.n}! 위력 ${pct}%`;
    const pw = sc.fin ? finPow || mkPow('gmax') : null;
    finPow = null;
    B.my = { perfect: sc.perfect && !sc.fin, blind: sc.perfect && !sc.hint, fin: !!sc.fin, pw: pw && pw.power, quiz: bonus > 1 };
    await wait((sentMode ? 1400 : 700) * speed()); // 문장은 다 맞힌 문장을 잠깐 보여 준다
    if (!alive) return;
    ctl.replaceChildren();
    root.firstChild.classList.remove('spell-mode');
    meImg.classList.remove('charging');
    await play(Bt.turn(B, { move: mid, mult: sc.mult * bonus, ...(pw ? { power: pw.power, form: pw.form } : {}) }));
    next();
  }

  async function play(events) {
    for (const e of events) {
      if (!alive) return;
      if (e.t === 'hit') {
        const isMe = e.side === 'p';
        const att = isMe ? B.p[B.pi] : B.e[B.ei];
        const mv = MBB.MOVES[e.move];
        const jumped = e === events.find((x) => x.t === 'hit') && (isMe ? Bt.myPrio(e.move, Bt.zOn(B) || B.my && B.my.pw === 'z') : Bt.prio(e.move)) > 0 && att.st.spe <= (isMe ? B.e[B.ei] : B.p[B.pi]).st.spe;
        const feather = isMe && Bt.light(e.move);
        const zj = jumped && isMe && Bt.zOn(B);
        if (jumped) pop(zj ? '⚡ Z기술로 먼저!' : feather ? '🪶 가벼워서 먼저!' : '⏩ 먼저!', 'super');
        await say(`${isMe ? '' : '상대 '}${isMe ? mName(att) : name(att.id)}의 ${mv.n}!${jumped ? (zj ? ' (⚡ Z기술은 먼저!)' : feather ? ' (🪶 가벼운 기술은 먼저!)' : ' (⏩ 선제 기술)') : ''}`, 600);
        anim(isMe ? meImg : foeImg, 'lunge', 300);
        // 이펙트가 날아가 맞는 순간에 결과가 나온다 (누른 순간이 아니라)
        const my = isMe ? B.my || {} : {};
        if (isMe && e.entry > 1) pop('🔁 등장 공격! 1.3배', 'super');
        if (isMe && e.ki > 1) pop('💫 기 모은 공격! 1.5배', 'super');
        if (isMe && e.tired < 1) await say(`${mv.n}, 지쳤어요! 위력 ${Math.round(e.tired * 100)}%. 다른 기술도 써 봐요!`, 1000);
        if (my.fin && isMe) { // 필살기 한 방: 내 포켓몬이 크게 부풀었다가 공격 뒤 돌아온다 (🌀 이면 커진 채로 남음)
          meImg.style.transform = ''; meImg.classList.add('gmax'); field.classList.add('gmax-sky');
          pop(`${my.pw === 'mega' ? '💎' : my.pw === 'z' ? '⚡' : '🌀'} 필살기 2배!!`, 'finisher');
        }
        const shot = vfx.attack(mv.t, isMe ? meImg : foeImg, isMe ? foeImg : meImg,
          { strong: mv.p >= 90 || my.fin, perfect: my.perfect || my.fin, eff: my.fin ? 2 : e.eff });
        if (my.fin) setTimeout(() => vfx.attack(mv.t, meImg, foeImg, { strong: true, eff: 1 }), 120); // 두 겹으로 크게
        await shot.contact;
        app.sfx(e.eff >= 2 ? 'grab' : 'shake');
        if (my.perfect && !my.fin) { pop(my.blind ? '✨ 혼자 썼어요!' : '완벽!', 'perfect'); app.voice('perfect'); }
        if (e.eff > 0) anim(isMe ? foeImg : meImg, 'hurt', 400);
        if (isMe && e.mega > 1) pop('💎 메가 공격 1.3배', 'perfect');
        dmgPop(isMe ? foeImg : meImg, e.dmg, e.eff);
        setHp(isMe ? 'e' : 'p', e.hp, e.max);
        if (my.fin) setTimeout(() => { meImg.classList.remove('gmax'); field.classList.remove('gmax-sky'); }, 900 * speed());
        await wait(300 * speed());
        if (e.eff >= 2) { pop('효과가 굉장해요!', 'super'); if (!my.perfect && !my.fin) app.voice('super'); await say('효과가 굉장해요!', 800); }
        else if (e.eff === 0) await say('효과가 없어요…', 800);
        else if (e.eff < 1) await say('별로 효과가 없어요…', 700);
        else await wait(350 * speed());
        if (isMe && e.kiNext && !e.faint) { pop('💫 기를 모았어요!', 'perfect'); await say('💫 기를 모았어요! 다음 기술은 1.5배!', 900); }
      } else if (e.t === 'power') {
        const me = B.p[B.pi];
        app.voice(e.kind === 'mega' ? 'mega' : e.kind === 'z' ? 'zmove' : 'finisher');
        if (e.kind === 'gmax') {
          meImg.style.transform = ''; meImg.classList.add('gmax'); field.classList.add('gmax-sky');
          pop('🌀 거다이맥스!!', 'finisher'); app.sfx('grab');
          await wait(500 * speed());
          meImg.classList.remove('gmax'); field.classList.remove('gmax-sky'); auras(); setHp('p', e.hp, e.max); drawBox('p');
          await say(`${mName(me)}이(가) 거다이맥스! HP가 2배 ${e.hp}! (${Bt.GMAX_TURNS}차례)`, 1200);
        } else if (e.kind === 'mega') {
          meImg.style.transform = ''; meImg.classList.add('megaflash'); pop('💎 메가진화!!', 'finisher'); app.sfx('grab');
          await wait(700 * speed());
          meImg.src = spriteSrc(e.form.f, 'back');
          await wait(500 * speed());
          meImg.classList.remove('megaflash'); auras(); drawBox('p');
          await say(`${name(me.id)}이(가) ${e.form.n}(으)로 메가진화! 공격력 1.3배! (배틀 끝까지)`, 1300);
        } else if (e.kind === 'z') {
          auras(); drawBox('p'); pop('⚡ Z기술!!', 'finisher'); app.sfx('grab');
          await say(`⚡ Z기술! ${Bt.Z_TURNS}차례 동안 내 기술이 모두 먼저 나가요!`, 1200);
        }
      } else if (e.t === 'powerEnd') {
        auras();
        if (B.p[B.pi] && !meBox.classList.contains('hide')) drawBox('p');
        if (e.kind === 'gmax' && !B.over) await say(`🌀 거다이맥스가 끝났어요. HP가 반으로 (${e.hp}).`, 1000);
        else if (e.kind === 'z' && !B.over) await say('⚡ Z기술이 끝났어요.', 800);
      } else if (e.t === 'faint') {
        const isMe = e.side === 'p';
        const m = isMe ? B.p[e.idx] : B.e[e.idx];
        app.sfx('miss');
        await anim(isMe ? meImg : foeImg, 'faint', 600);
        drawBox(isMe ? 'p' : 'e');
        await say(`${isMe ? '' : '상대 '}${isMe ? mName(m) : name(m.id)}, 쓰러졌어요!`);
      } else if (e.t === 'send') {
        showMon('e');
        app.sfx('pop');
        await say(`상대: 가라, ${name(B.e[e.idx].id)}!`);
      } else if (e.t === 'swap') {
        showMon('p');
        app.sfx('pop');
        await say(`가랏, ${mName(B.p[e.idx])}!`);
      } else if (e.t === 'needSwap') {
        const i = await pickSwap(true);
        await play(Bt.swapAfterFaint(B, i));
      }
    }
  }

  function next() {
    if (!alive) return;
    if (B.over) result(B.over === 'win');
    else menu();
  }

  // 교체 고르기. forced = 쓰러져서 꼭 골라야 함
  function pickSwap(forced) {
    // 상성 퀴즈 차례에 교체를 열면 퀴즈는 잠시 내려놓음 — 취소하면 다시 퀴즈로
    const wasQuiz = !forced && B.quizNow;
    if (wasQuiz) B.quizNow = false;
    return new Promise((res) => {
      msg.textContent = forced ? '다음 포켓몬을 골라요! 나오자마자 첫 공격 1.3배!' : '누구로 바꿀까? 새로 나온 포켓몬은 첫 공격 1.3배!';
      const list = B.p.map((m, i) => h('button', {
        class: `swapbtn ${m.hp <= 0 || i === B.pi ? 'off' : ''}`,
        onclick: async () => {
          if (m.hp <= 0 || i === B.pi) return;
          if (forced) { res(i); return; }
          ctl.replaceChildren();
          await play(Bt.turn(B, { swap: i }));
          next();
          res(i);
        },
      }, h('img', { src: spriteSrc(mSpr(m), 'still'), alt: '' }), h('div', {}, h('b', {}, mName(m)), h('div', {}, `Lv${m.lv} · HP ${m.hp}/${m.max}`))));
      ctl.replaceChildren(h('div', { class: 'swaps' }, list, forced ? null : h('button', { class: 'btn ghost', onclick: () => { if (wasQuiz) B.quizAsked[B.ei] = false; menu(); } }, '취소')));
      window.__battle.swap = (i) => list[i].click();
    });
  }

  // ---------- 5. 결과 ----------
  async function result(win) {
    window.__battle.menu = null;
    const rng = Store.rng('prog');
    S.stats.battles++;
    if (win) S.stats.wins++;
    // 연습 배틀은 경험치 30% (2026-12-07 사용자 결정 — 연습으로 레벨이 너무 쉽게 올랐음)
    const expMul = practice ? PRACTICE_EXP : 1;
    // 경험치 (2026-12-09): 한 판 총량을 팀 전체가 나눠 갖고, 약한 포켓몬일수록 많이 (📈 따라잡기). 🪑 안 나간 팀 포켓몬도 조금
    const usedIds = [...B.used].map((i) => party[i]);
    const bench = [...new Set([...party, ...S.team])].filter((id) => S.mons[id] && !usedIds.includes(id));
    const shares = Bt.expShares(B, bench.map((id) => ({ lv: S.mons[id].lv })))
      .map((s) => ({ id: s.idx != null ? party[s.idx] : bench[s.bench], bench: s.role === 'bench', catch: s.catch, exp: Math.max(1, Math.round(s.exp * expMul)) }));
    const rows = shares.filter((s) => S.mons[s.id]).map((s) => ({ ...s, r: Gr.addExp(s.id, S.mons[s.id], s.exp) }));
    const pr = opp.kind === 'practice' ? {} : win ? P.onWin(S, opp, rng) : P.onLose(S, opp, rng);
    if (B.spell && B.spell.n) S.stats.lastAcc = +(B.spell.c / B.spell.n).toFixed(2);
    Tips.record(S, opp, win);
    Ctr.afterBattle(S, opp, party, B, win);
    Store.save();
    app.sfx(win ? 'fanfare' : 'miss');
    app.voice(...(win ? ['win', ...(pr.badge != null ? ['badge'] : []), ...(pr.promoted === 'master' ? ['masters'] : pr.promoted ? ['promo'] : [])] : ['lose']));

    const blocks = [];
    if (pr.badge != null) {
      const g = MBB.GYMS[pr.badge];
      blocks.push(h('div', { class: 'got-badge' }, h('div', { class: 'badge big', style: { '--tc': MBB.TYPES[g.type].c } }, g.badge.ic), h('div', {}, `${g.badge.n}를 받았어요!`)));
    }
    if (pr.rankFrom != null && pr.rankTo !== pr.rankFrom) {
      const num = h('b', { class: 'ranknum' }, `${pr.rankFrom}위`);
      blocks.push(h('div', { class: 'rankchg' }, '세계 순위 ', num, pr.rankTo < pr.rankFrom ? ' ⬆' : ' ⬇'));
      countRank(num, pr.rankFrom, pr.rankTo);
    }
    if (pr.promoted) blocks.push(h('div', { class: 'promo' }, pr.promoted === 'master' ? '🏆 마스터즈 에이트에 들어갔어요!' : `🎉 ${MBB.LEAGUE[pr.promoted].n}로 올라갔어요!`));
    if (pr.quizGate) blocks.push(h('div', { class: 'promo' }, '✏️ 이제 퀴즈를 한 판 해요! 끝까지 풀면 다음 체육관이 열려요.'));
    if (pr.leagueOpen) blocks.push(h('div', { class: 'promo' }, '🏟 배지 8개! 월드 챔피언십에 나갈 수 있어요!'));
    if (pr.rewards && pr.rewards.length) blocks.push(h('div', { class: 'rewards' }, '선물: ', pr.rewards.join(', ')));

    const wrap = h('div', { class: `result-wrap ${win ? 'win' : 'lose'}` }, h('div', { class: 'result' },
      h('h2', {}, win ? '이겼다!' : '아쉬워요…'),
      h('div', { class: 'res-tr' }, h('img', { src: `assets/trainers/${opp.sprite}.png`, alt: '' }),
        h('p', {}, win ? `${opp.n}: "${opp.bye}"` : '괜찮아요! 아래 팁을 보고 다시 해 봐요.')),
      win ? null : tipBox(Tips.before(S, opp), true),
      h('div', { class: 'exprows' }, rows.map((x) => h('div', { class: 'exprow' },
        h('img', { src: spriteSrc(x.id, 'still'), alt: '' }),
        h('div', {}, h('b', {}, name(x.id)), x.bench ? h('span', { class: 'exp-tag bench' }, '🪑응원') : null, x.catch > 1 ? h('span', { class: 'exp-tag up' }, `📈×${+x.catch.toFixed(1)}`) : null, ` +${x.exp} 경험치`,
          x.r.up ? h('span', { class: 'lvup' }, ` Lv${x.r.fromLv} → Lv${x.r.toLv}!`) : null,
          ...x.r.newMoves.map((m) => h('div', { class: 'newmv' }, `새 기술: ${MBB.MOVES[m].n}!`)))))),
      ...blocks,
      h('div', { class: 'row' }, win
        ? h('button', { class: 'btn red big', onclick: () => finish(pr) }, '계속')
        : [h('button', { class: 'btn ghost big', onclick: () => finish(pr, 'map') }, '모험 지도'),
           practice ? h('button', { class: 'btn red big', onclick: () => finish(pr, 'retry') }, '다시 도전!')
             : h('button', { class: 'btn red big', onclick: () => finish(pr, 'center') }, '🏥 치료하고 다시 도전')])));
    document.body.append(wrap);
    window.__battle.result = { win, pr, next: () => wrap.querySelector('.btn.red').click() };

    async function finish(prr, how) {
      wrap.remove();
      // 진화 (참가한 포켓몬)
      for (const x of rows) if (S.mons[x.id]) await evolveFlow(S, x.id, app);
      Store.save();
      if (prr.champion) go('ending');
      else if (how === 'retry') go('battle', { opp });
      else if (how === 'center') toCenter();
      else go('adventure');
    }
  }
  function countRank(el, from, to) {
    const t0 = performance.now(), dur = 1500 * speed();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = `${Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))}위`;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // 팀(앞 opp.party 마리 중)에 다친·쓰러진 포켓몬이 있나
  function sickTeam() { return S.team.slice(0, Math.max(opp.party, party.length)).some((id) => S.mons[id] && (S.mons[id].dmg || 0) > 0); }
  if (S.quizGate) {
    msg.textContent = '🔒 관장을 이겼어요! 퀴즈를 한 판 끝까지 풀면 다음 배틀이 열려요.';
    ctl.replaceChildren(h('div', { class: 'intro allfaint' }, h('div', { class: 'row' },
      h('button', { class: 'btn ghost big', onclick: () => go('adventure') }, '모험 지도'),
      h('button', { class: 'btn red big', onclick: () => go('quiz') }, '✏️ 퀴즈 하러 가기'))));
    window.__battle = { gated: true, opp };
    return () => { alive = false; vfx.destroy(); window.__battle = null; };
  }
  if (!party.length) {
    if (!S.team.length) { msg.textContent = '팀에 포켓몬이 없어요!'; return; }
    // 모두 쓰러졌으면 센터로
    msg.textContent = '포켓몬들이 모두 쓰러져서 싸울 수 없어요. 포켓몬 센터에서 치료해요!';
    ctl.replaceChildren(h('div', { class: 'intro allfaint' }, h('div', { class: 'row' },
      h('button', { class: 'btn ghost big', onclick: () => go('adventure') }, '모험 지도'),
      h('button', { class: 'btn red big', onclick: toCenter }, '🏥 포켓몬 센터'))));
    window.__battle = { allFainted: true, opp };
    return () => { alive = false; vfx.destroy(); window.__battle = null; };
  }
  intro();
  return () => { alive = false; vfx.destroy(); window.__battle = null; document.querySelectorAll('.result-wrap').forEach((x) => x.remove()); };
}
