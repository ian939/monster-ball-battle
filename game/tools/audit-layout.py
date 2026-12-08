"""화면 점검: 모든 화면을 여러 크기로 열고 잘린 글자·화면 밖으로 나간 요소를 찾는다.
    py tools/audit-layout.py [--only 화면이름] [--size 1024x690]     (서버 켠 뒤, game 폴더에서)
→ tools/shots/audit/<화면>-<크기>.png, 문제는 화면에 출력. 문제 0개면 종료 코드 0.

찾는 것
  cut   : overflow hidden 상자 안의 글자가 상자 밖으로 넘쳐 잘림 (가로·세로)
  clip  : 글자가 overflow hidden 인 조상 상자 밖으로 나감
  spill : 높이가 정해진 상자에서 글자가 흘러넘쳐 다른 것과 겹침
  off   : 스크롤도 안 되는데 화면 밖으로 나감
  scroll: 아이 화면인데 스크롤해야 보임 (목록·부모 화면 빼고)
  stretch: 그림이 원래 비율과 다르게 늘어남
  small : 누르는 것이 44px 보다 작음 (일곱 살 손가락)"""
import sys, os, json, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test&fast')
OUT = os.path.join(os.path.dirname(__file__), 'shots', 'audit')
os.makedirs(OUT, exist_ok=True)
SIZES = [(1024, 690), (1080, 740), (1180, 740), (1180, 820), (1366, 950), (1893, 850)]
args = sys.argv[1:]
ONLY = args[args.index('--only') + 1] if '--only' in args else None
if '--size' in args:
    w, hh = args[args.index('--size') + 1].split('x'); SIZES = [(int(w), int(hh))]

AUDIT = r'''(() => {
  const W = innerWidth, H = innerHeight, out = [];
  const vis = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return true; };
  const desc = (e) => { const c = (typeof e.className === 'string' ? e.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.');
    return e.tagName.toLowerCase() + (c ? '.' + c : '') + ' "' + (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30) + '"'; };
  const ownText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const scroller = (e) => { for (let x = e.parentElement; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x);
      if (/(auto|scroll)/.test(s.overflowY + s.overflowX) && (x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1)) return x; } return null; };
  const clipper = (e) => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x);
      if (/(hidden|clip)/.test(s.overflowY + s.overflowX)) return x; } return null; };
  const skip = (e) => e.closest('.toast, canvas, .rays, .field, .stage3d, .bspr') ;
  // stretch: 그림(img·canvas)이 원래 비율과 다르게 늘어남 (object-fit 으로 맞춘 건 괜찮음)
  for (const e of document.querySelectorAll('img, canvas')) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
    const s = getComputedStyle(e); if (s.objectFit && s.objectFit !== 'fill') continue;
    const nw = e.naturalWidth || e.width, nh = e.naturalHeight || e.height; if (!nw || !nh) continue;
    const d = (r.width / r.height) / (nw / nh);
    if (Math.abs(d - 1) > 0.04) out.push(['stretch', desc(e) + ' ' + (e.getAttribute('src') || '').split('/').pop().slice(0, 20), `${Math.round(r.width)}×${Math.round(r.height)} (원래 ${nw}×${nh}, ${d > 1 ? '가로' : '세로'}로 ${Math.round(Math.abs(d - 1) * 100)}%)`]);
  }
  for (const e of document.querySelectorAll('body *')) {
    if (skip(e) || !vis(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const s = getComputedStyle(e);
    const text = (e.innerText || '').trim();
    // cut: 이 상자가 숨김인데 안의 글자가 넘침
    if (text && /(hidden|clip)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2 && !scroller(e) && !e.querySelector(':scope > .rays')) out.push(['cut', desc(e), `세로 ${e.scrollHeight - e.clientHeight}px`]);
    if (text && /(hidden|clip)/.test(s.overflowX) && s.textOverflow !== 'ellipsis' && !e.querySelector(':scope > .rays') && e.scrollWidth > e.clientWidth + 2) out.push(['cut', desc(e), `가로 ${e.scrollWidth - e.clientWidth}px`]);
    // spill: 높이가 정해진 상자(overflow visible)의 글자가 상자 밖으로 흘러넘침 → 다른 것에 덮이거나 겹침
    if (text && s.overflowY === 'visible' && e.scrollHeight > e.clientHeight + 3 && e.clientHeight > 0 && !/(inline)/.test(s.display) && ownText(e)) out.push(['spill', desc(e), `세로 ${e.scrollHeight - e.clientHeight}px`]);
    // clip: 글자가 조상 숨김 상자 밖으로
    if (ownText(e)) {
      const c = clipper(e);
      if (c) { const cr = c.getBoundingClientRect(); const o = Math.max(r.bottom - cr.bottom, cr.top - r.top, r.right - cr.right, cr.left - r.left);
        if (o > 2 && !scroller(e)) out.push(['clip', desc(e), `${Math.round(o)}px (${desc(c).slice(0, 40)})`]); }
    }
    // off: 화면 밖 (스크롤 상자 안이면 괜찮음)
    if ((ownText(e) || /^(BUTTON|IMG|INPUT)$/.test(e.tagName)) && !scroller(e)) {
      const o = Math.max(r.right - W, r.bottom - H, -r.left, -r.top);
      if (o > 2) out.push(['off', desc(e), `${Math.round(o)}px`]);
    }
    // scroll: 아이 화면인데 스크롤해야 보이는 곳 (아이는 스크롤할 줄 모름) — 목록(도감·내 포켓몬)·부모 화면은 괜찮음
    if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 4 && !e.closest('.scene.parent, .dex-grid, .mgrid, .grid, .pc-mons') && !e.querySelector(':scope > .dex-cell, :scope > .mcell')) out.push(['scroll', desc(e), `세로 ${e.scrollHeight - e.clientHeight}px 숨음`]);
    // small: 누르는 것
    if ((e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') && !e.disabled && (r.width < 43 || r.height < 43) && !scroller(e)) out.push(['small', desc(e), `${Math.round(r.width)}×${Math.round(r.height)}`]);
  }
  const seen = new Set();
  return out.filter((x) => { const k = x[0] + x[1]; if (seen.has(k)) return false; seen.add(k); return true; });
})()'''

SAVE = {'starter': True, 'coins': 12, 'shards': 3, 'candy': 8, 'tickets': {'free': 1, 'gold': 1},
        'mons': {6: {'lv': 36, 'exp': 0}, 25: {'lv': 22, 'exp': 0}, 7: {'lv': 15, 'exp': 0}, 4: {'lv': 16, 'exp': 0}, 150: {'lv': 50, 'exp': 0}, 12: {'lv': 20, 'exp': 0}, 65: {'lv': 40, 'exp': 0}},
        'team': [6, 25, 7, 150, 65, 12], 'dex': {str(i): {'n': 1, 'first': 'x'} for i in [6, 25, 7, 4, 150, 12, 65, 1, 4, 5]},
        'prog': {'badges': 3, 'gymStep': 1, 'league': {'cls': 'normal', 'rank': 3200, 'wins': 0}, 'master': 0, 'champion': False, 'defenses': 0, 'losses': {'gym3-leader': 2}},
        'stats': {'battles': 9, 'wins': 6, 'perfect': 12, 'lastAcc': 0.5}}
STUB = '{ sfx() {}, voice() {}, play() {}, toast() {} }'

def go(page, name, params='{}'):
    page.evaluate(f'__T.go("{name}", {params})')

def battle_menu(page):
    go(page, 'battle', '{ opp: MBB.Progress.gymOpponent(3, 1) }'); page.wait_for_selector('.scene.battle .intro'); time.sleep(0.3)
def sentence(page):
    page.evaluate('(() => { const s = __T.S(); s.settings.battleMode = "sentence"; __T.save(); })()')

def letter(page):
    page.evaluate('(() => { const s = __T.S(); s.settings.battleMode = "letter"; __T.save(); })()')

def to_menu(page):
    battle_menu(page); page.click('.start'); page.wait_for_function('window.__battle && __battle.menu', timeout=20000)

def finish_battle(page, win):
    """배틀을 결과 창까지 (이기기: 상대 HP 1 / 지기: 내 HP 1·상대 HP 많이)"""
    to_menu(page)
    page.evaluate('(w) => { const B = __battle.B; if (w) B.e.forEach((m) => (m.hp = 1)); else { B.p.forEach((m) => (m.hp = 1)); B.e.forEach((m) => (m.hp = m.max = 9999)); } }', win)
    for _ in range(40):
        page.wait_for_function('window.__battle && (__battle.menu || __battle.result || document.querySelector(".swaps"))', timeout=30000)
        if page.evaluate('!!__battle.result'): return
        if page.evaluate('!__battle.menu'):
            time.sleep(0.3); page.evaluate('(() => { const i = __battle.B.p.findIndex((m) => m.hp > 0); if (i >= 0 && __battle.swap) __battle.swap(i); })()'); time.sleep(0.3); continue
        page.evaluate('__battle.menu.pick(0)')
        page.wait_for_function('!__battle.menu', timeout=5000)

def quiz_q(page, subj, wrong=False):
    go(page, 'quiz')
    page.evaluate(f'''(() => {{ const S = __T.S(); S.settings.quizRotate = false; const Q = MBB.Quiz.state(S); MBB.Quiz.KEYS.forEach((k) => MBB.Quiz.place(Q, k, 3, "x")); __T.save(); }})()''')
    go(page, 'quiz'); page.wait_for_selector('.qz-subj')
    page.locator('.qz-subj').nth(['hangul', 'math', 'english', 'science'].index(subj)).click()
    page.locator('.qz-lv').first.click()
    page.wait_for_function('window.__quiz && __quiz.q', timeout=10000)
    if wrong: page.evaluate('__quiz.choose((__quiz.q.answer + 1) % __quiz.q.choices.length)'); time.sleep(0.3)

# (이름, 준비 함수) — 준비가 끝나면 그 화면을 검사한다
STATES = [
    ('home', lambda p: go(p, 'home')),
    ('catch', lambda p: (go(p, 'catch'), p.wait_for_function('window.__crane', timeout=20000), time.sleep(1.2))),
    ('catch-play', lambda p: (go(p, 'catch'), p.wait_for_function('window.__crane', timeout=20000), p.click('.btn:has-text("넣고 시작")'), time.sleep(0.8))),
    ('catch-refill', lambda p: (go(p, 'catch'), p.wait_for_function('window.__crane', timeout=20000), p.evaluate('(() => { const snap = __crane.snapshot().filter((b) => b.k !== "master"); __T.go("home"); const s = __T.S(); s.machine = snap; __T.save(); __T.go("catch"); })()'), p.wait_for_function('window.__crane', timeout=20000), time.sleep(0.8))),
    ('catch-msg', lambda p: (go(p, 'catch'), p.wait_for_function('window.__crane', timeout=20000),
        p.evaluate("document.querySelector('.scene.catch .bubble').textContent = '하이퍼볼 위에 다른 볼이 얹혀 있었어요. 위의 볼부터 먼저 꺼내 봐요! ⭐ 별조각 5개! 다음 판은 황금 집게예요!'"), time.sleep(0.2))),
    ('dex', lambda p: go(p, 'dex')),
    ('dex-modal', lambda p: (go(p, 'dex'), p.locator('.dex-cell').first.click(), time.sleep(0.4))),
    ('team', lambda p: go(p, 'team')),
    ('team-modal', lambda p: (go(p, 'team'), p.evaluate('__team.detail(6)'), time.sleep(0.3))),
    ('practice', lambda p: (go(p, 'team'), p.evaluate('__team.detail(6)'), p.locator('.mon-modal .mrow:not(.locked) .btn:has-text("연습")').first.click(), p.wait_for_selector('.practice-modal .stile'))),
    ('adventure', lambda p: go(p, 'adventure')),
    ('adventure-league', lambda p: (p.evaluate('(() => { const s = __T.S(); s.prog.badges = 8; __T.save(); })()'), go(p, 'adventure'))),
    ('battle-intro', battle_menu),
    ('battle-menu', to_menu),
    # 📝 문장 맞추기 (기본)
    ('battle-sent', lambda p: (sentence(p), to_menu(p), p.locator('.scard.pick:not([disabled])').last.click(), time.sleep(0.2))),
    ('battle-sent-hint', lambda p: (sentence(p), to_menu(p), p.locator('.scard.pick:not([disabled])').last.click(), p.evaluate('__spell.hint(); __spell.hint()'))),
    ('battle-finisher', lambda p: (to_menu(p), p.evaluate('__battle.B.gauge = 3'), p.evaluate('__battle.menu.finisher()'), time.sleep(0.2))),
    ('battle-finisher-sent', lambda p: (sentence(p), to_menu(p), p.evaluate('__battle.B.gauge = 3'), p.evaluate('__battle.menu.finisher()'), p.locator('.sentpad .scard.pick').first.click(), time.sleep(0.2))),
    # 🇬🇧 영어 충전 (기본, 2026-12-08)
    ('battle-charge', lambda p: (to_menu(p), p.locator('.scard.pick:not([disabled])').last.click(), p.wait_for_function('__battle.menu.pad.cur && __battle.menu.pad.cur.q'), time.sleep(0.3))),
    ('battle-charge-4', lambda p: (p.evaluate('(() => { const s = __T.S(); s.settings.wordLv = 3; __T.save(); })()'), go(p, 'battle', '{ opp: MBB.Progress.gymOpponent(4, 1) }'), p.wait_for_selector('.scene.battle .intro'), p.click('.start'), p.wait_for_function('window.__battle && __battle.menu', timeout=20000), p.locator('.scard.pick:not([disabled])').last.click(), p.wait_for_function('__battle.menu.pad.cur && __battle.menu.pad.cur.q'), time.sleep(0.3))),
    ('battle-charge-gmax', lambda p: (to_menu(p), p.evaluate('__battle.B.gauge = 3'), p.evaluate('__battle.menu.finisher()'), p.locator('.chgpad .scard.pick').first.click(), p.wait_for_function('__fin.cur && __fin.cur.q'), time.sleep(0.3))),
    # 🔤 글자 찾기 (부모 모드에서 고름)
    ('battle-letter', lambda p: (letter(p), to_menu(p))),
    ('battle-letter-hint', lambda p: (letter(p), to_menu(p), p.evaluate('__spell.hint(); __spell.hint()'))),
    ('battle-letter-finisher', lambda p: (letter(p), to_menu(p), p.evaluate('__battle.B.gauge = 3'), p.evaluate('__battle.menu.finisher()'), p.locator('.fcard').first.click(), time.sleep(0.2))),
    ('battle-swap', lambda p: (to_menu(p), p.click('.side .btn:has-text("교체")'), time.sleep(0.2))),
    ('quiz', lambda p: go(p, 'quiz')),
    ('quiz-stamps', lambda p: (go(p, 'quiz'), p.click('.btn:has-text("스탬프판")'))),
    ('quiz-hangul', lambda p: quiz_q(p, 'hangul', True)),
    ('quiz-math', lambda p: quiz_q(p, 'math', True)),
    ('quiz-english', lambda p: quiz_q(p, 'english', True)),
    ('quiz-science', lambda p: quiz_q(p, 'science', True)),
    ('battle-win', lambda p: finish_battle(p, True)),
    ('battle-lose', lambda p: finish_battle(p, False)),
    ('adventure-gate', lambda p: (p.evaluate('(() => { const s = __T.S(); s.quizGate = true; __T.save(); })()'), go(p, 'adventure'))),
    ('adventure-master', lambda p: (p.evaluate('(() => { const s = __T.S(); s.prog.badges = 8; s.prog.league = { cls: "master", rank: 8, wins: 0 }; s.prog.master = 1; __T.save(); })()'), go(p, 'adventure'))),
    ('battle-practice', lambda p: (go(p, 'battle', '{ opp: MBB.Progress.practiceOpponent(__T.S(), MBB.Store.rng("a")) }'), p.wait_for_selector('.scene.battle .intro'))),
    ('timeup', lambda p: (p.evaluate('(() => { const s = __T.S(); s.settings.dailyMin = 1; __T.save(); __timeUpTest.tick(999); })()'), go(p, 'home'))),
    ('center', lambda p: (p.evaluate('(() => { const s = __T.S(); MBB.Center.setHp(s, 6, 0); MBB.Center.setHp(s, 7, 0); MBB.Center.setHp(s, 25, 3); __T.save(); })()'), go(p, 'center'))),
    ('ending', lambda p: go(p, 'ending')),
    ('open', lambda p: (go(p, 'home'), p.evaluate(f'void import("./js/scenes/open.js?v=" + APP_VERSION).then((m) => {{ m.showOpen({{ id: 150, kind: "master", grade: 5, candy: 3 }}, {STUB}, {{ again: false, dex: {{}} }}); }})'), time.sleep(4))),
    ('evolve', lambda p: (go(p, 'home'), p.evaluate(f'void import("./js/scenes/evolve.js?v=" + APP_VERSION).then((m) => {{ m.evolveFlow(__T.S(), 4, {STUB}); }})'), time.sleep(1))),
] + [(f'help-{i}', (lambda i: lambda p: (go(p, 'help'), p.locator('.help-tabs .btn').nth(i).click()))(i)) for i in range(5)] \
  + [(f'parent-{i}', (lambda i: lambda p: (go(p, 'parent'), p.locator('.help-tabs .btn').nth(i).click()))(i)) for i in range(5)]

problems = {}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for w, hh in SIZES:
        page = b.new_page(viewport={'width': w, 'height': hh}, has_touch=True)
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(URL)
        for name, prep in STATES:
            if ONLY and not name.startswith(ONLY): continue
            page.evaluate(f'localStorage.setItem("mbb.save", {json.dumps(json.dumps(SAVE))})')
            page.reload(); page.wait_for_selector('.scene.home')
            try:
                prep(page); time.sleep(0.35)
            except Exception as e:  # noqa
                print(f'  ! {name} {w}x{hh} 준비 실패: {str(e)[:120]}'); continue
            t0 = time.time(); found = page.evaluate(AUDIT)
            if '--time' in args: print(f'  {name} {w}x{hh} 검사 {time.time() - t0:.1f}s')
            page.screenshot(path=os.path.join(OUT, f'{name}-{w}x{hh}.png'))
            for k, d, v in found:
                problems.setdefault((name, k, d), []).append(f'{w}x{hh} {v}')
        if errs: print(f'  ! {w}x{hh} 콘솔 오류: {errs[:3]}')
        page.close()
    b.close()

for (name, k, d), where in sorted(problems.items()):
    print(f'{name:22} {k:5} {d}  ← {", ".join(where)}')
print(f'\n문제 {len(problems)}개' if problems else '\nOK — 잘림·넘침 없음')
sys.exit(1 if problems else 0)
