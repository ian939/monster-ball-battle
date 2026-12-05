# 몬스터볼 뽑기 배틀 — 게임 코드

기획·결정은 상위 폴더 `../plan.md`. 이 폴더만 게임 코드다 (상위 폴더의 `index.html`·`js/questions.js` 는 퀴즈 쪽 작업).

## 실행
```
py -m http.server 8765 --directory game      # 26 폴더에서
→ http://localhost:8765/index.html   (?test 붙이면 window.__T 시험 손잡이)
```
`file://` 로는 ES 모듈이 안 열린다.

## 데이터 다시 만들기
```
node tools/fetch-pokeapi.js   # PokeAPI 원본 → tools/cache/ (있으면 건너뜀, git 제외)
node tools/fetch-sprites.js   # 그림 → assets/sprites/ (있으면 건너뜀)
node tools/build-data.js      # 캐시 → data/pokemon.js  (등급·기술·진화 규칙은 여기)
node tools/check-data.js      # 빠진 것 검사
```
기술을 손으로 정하려면 `data/move-override.js`, 빼려면 `data/move-ban.js`.

## 시험
```
node tools/test-quiz.js               # 퀴즈 규칙 162개 (계단·코인·레벨 통과·퀴즈 앱 기록 가져오기)
py tools/test-quiz-ui.py --shots      # 퀴즈 화면
node tools/test-logic.js              # 화살표·배틀·성장·진화·진행(체육관→챔피언) 규칙 877개
node tools/sim-battle.js [정확도] [판마다뽑기]   # 밸런스: 관장별 첫 도전 승률, 챔피언까지 배틀 수
py tools/test-flow.py --shots         # 서버 켠 뒤. 1관 → 리그 → 마스터즈 → 단델 → 엔딩 자동 진행 (?test&fast)
node tools/sim-gacha.js               # 볼별 등급 확률·집게 판정·채우기
py tools/test-ui.py --shots           # 서버 켠 뒤. 처음 화면→뽑기→볼 열기→도감→어른 화면 (tools/shots/)
py ~/.claude/skills/pad-input-lock/scripts/verify_lock.py http://localhost:8765/index.html
```

## 배포할 때
`node tools/bump-version.js` — `APP_VERSION` 과 모든 `?v=`(ES 모듈 import 경로 포함)를 한 번에 올린다. 안 올리면 iPad 가 예전 파일을 붙든다.

## 음성
`py tools/gen-voice.py` — 포켓몬 이름(649)·짧은 대사를 Edge TTS 로 미리 녹음 (없는 것만). 대사는 파일 안 `LINES`.

## 구조
- `js/` 일반 스크립트(전역 `MBB`, Node 로 시험 가능): `rng` `gacha` `store` `ballart` `crane` `arrows` `growth` `battle` `progress`
- `data/trainers.js` 관장·리그·마스터즈·방어전 상대 (레벨은 sim-battle 로 맞춘 값)
- `js/app.js` + `js/ui.js` + `js/scenes/*` 는 ES 모듈 (화면)
- `js/lock.js`·`js/audio.js` 는 스킬(pad-input-lock, pad-mic-record)에서 복사. `audio.js` 의 `sfx()` 에 칩튠 효과음을 덧붙였다
- 글꼴 Galmuri11 (OFL), 물리 Matter.js 0.20 (MIT)
