"""퀴즈 문제가 iPad 가로 화면 한 장에 다 들어가는지 (스크롤 없이). 서버 켠 뒤:
    py game/tools/test-quiz-fit.py
iPad 크기 3가지(Safari 주소창 뺀 높이)에서 과목마다 1~7단계 문제를 풀며, 문제 화면·피드백 화면 둘 다 잰다."""
import sys, os, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
URL = os.environ.get('MBB_URL', 'http://localhost:8765/index.html?test')
SIZES = [(1180, 740), (1080, 740), (1024, 690)]
# 넘친 양: 스크롤 높이 + 각 요소가 자기 칸·화면 밖으로 나간 정도 (가운데 정렬로 위쪽이 잘리는 것도 잡는다)
FIT = '''(() => { const out = (el, box) => { if (!el || !box) return 0; const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    return Math.max(b.top - r.top, r.bottom - b.bottom, 0, r.bottom - window.innerHeight, -r.top); };
  const L = document.querySelector('.qz-left'), Rt = document.querySelector('.qz-right');
  let m = document.documentElement.scrollHeight - window.innerHeight;
  if (L) for (const c of L.children) m = Math.max(m, out(c, L));
  if (Rt) for (const c of Rt.querySelectorAll('.qz-opt, .qz-fbbox, .qz-dunno')) m = Math.max(m, out(c, Rt));
  const t = document.querySelector('.qz-text'); if (t && t.getBoundingClientRect().height < 10) m = Math.max(m, 99);
  if (t && getComputedStyle(t).color === getComputedStyle(t.parentNode).backgroundColor) m = Math.max(m, 97); // 글자색 = 배경색 (안 보임)
  const sv = document.querySelector('.qz-left svg'); if (sv && sv.getBoundingClientRect().height < 60) m = Math.max(m, 98);
  return Math.round(m); })()'''
bad, checked = [], 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for (w, hgt) in SIZES:
        page = b.new_page(viewport={'width': w, 'height': hgt}, has_touch=True)
        page.goto(URL)
        page.evaluate('localStorage.clear(); localStorage.setItem("mbb.save", JSON.stringify({starter: true, settings: {quizRotate: false, quizRounds: 0}}))')
        page.reload(); page.wait_for_selector('.scene.home')
        for subj in ['hangul', 'math', 'english', 'science']:
            for base in [1, 3, 5]:
                page.evaluate(f'''(() => {{ const S = __T.S(); const Q = MBB.Quiz.state(S); MBB.Quiz.place(Q, "{subj}", {base}, "x");
                    Q.subj["{subj}"].open = 3; __T.save(); __T.go("quiz"); }})()''')
                page.wait_for_selector('.qz-subj')
                page.locator('.qz-subj').nth(['hangul', 'math', 'english', 'science'].index(subj)).click()
                for lv in range(3):
                    page.locator('.qz-lv').nth(lv).click()
                    for i in range(10):
                        page.wait_for_function('window.__quiz && (window.__quiz.q || window.__quiz.end)')
                        if page.evaluate('!!__quiz.end'): break
                        time.sleep(0.05)
                        q = page.evaluate('__quiz.q')
                        o1 = page.evaluate(FIT)
                        page.evaluate('__quiz.choose((__quiz.q.answer + 1) % __quiz.q.choices.length)')  # 틀린 답 → 피드백이 가장 길다
                        time.sleep(0.05)
                        o2 = page.evaluate(FIT)
                        checked += 1
                        if o1 > 2 or o2 > 2:
                            bad.append(f'{w}x{hgt} {q["id"]} 문제 +{o1}px 피드백 +{o2}px')
                            page.screenshot(path=os.path.join(os.path.dirname(__file__), 'shots', f'fit-{q["id"]}-{w}.png'))
                        page.evaluate('(() => { const n = __quiz.next; window.__quiz = null; n(); })()')
                    page.wait_for_function('window.__quiz && window.__quiz.end')
                    page.evaluate('__T.go("quiz")'); page.wait_for_selector('.qz-subj')
                    page.locator('.qz-subj').nth(['hangul', 'math', 'english', 'science'].index(subj)).click()
        page.close()
    b.close()
print(f'문제 {checked}개 확인')
print('\n'.join(bad[:40]) if bad else 'OK — 모두 한 화면에 들어감')
sys.exit(1 if bad else 0)
