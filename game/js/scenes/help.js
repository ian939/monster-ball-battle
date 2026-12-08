// 게임 방법 (탭 5개, 한 화면씩 — 스크롤 없이). params: { tab, back: { name, params } }
import { h, bgStyle, ballImg, typeChip } from '../ui.js?v=2026-12-08m';
const MBB = window.MBB;

const TABS = [
  ['flow', '① 하루 흐름'], ['crane', '② 뽑기 요령'], ['odds', '③ 볼 확률'], ['battle', '④ 배틀 방법'], ['types', '⑤ 상성표'],
];
const TYPE_IC = { fire: '🔥', water: '💧', grass: '🌿', electric: '⚡', ice: '❄️', fighting: '👊', ground: '⛰️', flying: '🕊️', rock: '🪨', dragon: '🐉', fairy: '🧚', ghost: '👻', psychic: '🔮', dark: '🌙', steel: '⚙️', bug: '🐛', poison: '☠️', normal: '⭐' };

export default function help(root, { go, params }) {
  const back = (params && params.back) || { name: 'home' };
  let tab = (params && params.tab) || 'flow';
  const body = h('div', { class: 'help-body' });
  const tabsEl = h('div', { class: 'help-tabs' });
  root.append(h('div', { class: 'scene help', style: bgStyle('lab', 0.8) },
    h('header', { class: 'top' }, h('button', { class: 'btn small ghost', onclick: () => go(back.name, back.params) }, '◀ 돌아가기'), h('h1', {}, '❓ 게임 방법')),
    tabsEl, body));

  function draw() {
    tabsEl.replaceChildren(...TABS.map(([k, n]) => h('button', { class: `btn small ${k === tab ? 'blue' : 'ghost'}`, onclick: () => { tab = k; draw(); } }, n)));
    body.replaceChildren(VIEWS[tab]());
  }

  const step = (ic, title, text, goTo) => h('div', { class: 'hstep' }, h('div', { class: 'hstep-ic' }, ic), h('b', {}, title), h('p', {}, text),
    goTo ? h('button', { class: 'btn small red', onclick: () => go(goTo) }, '가 보기') : null);
  const arrow = () => h('div', { class: 'harrow' }, '▶');
  const dot = (c) => h('i', { class: 'hdot', style: { background: c } });

  const VIEWS = {
    flow: () => h('div', { class: 'hflow' },
      step('✏️', '퀴즈', '10문제를 끝까지 풀면 코인 1~4개 + 🍬 사탕 1~2개. 하루 10판까지!', 'quiz'), arrow(),
      step('🪙', '코인', '코인 3개 = 뽑기 1번. 뽑기권으로도 할 수 있어요.', null), arrow(),
      step('🎰', '뽑기', '몬스터볼을 잡으면 포켓몬이 나와요. 도감에 모아요!', 'catch'), arrow(),
      step('⚔️', '배틀', '체육관 8곳 → 리그 → 챔피언! 관장을 이기면 퀴즈 한 판 하고 다음으로.', 'adventure')),

    crane: () => h('div', { class: 'hgrid' },
      h('div', { class: 'hcard' }, h('h3', {}, '1. 조준점 색을 봐요'),
        h('p', {}, dot('#40e070'), ' 초록 = 지금 잡으면 꼭 들려요!'), h('p', {}, dot('#ffd23f'), ' 노랑 = 조금 빗나갔어요. 톡톡 눌러 맞춰요'),
        h('p', {}, dot('#9a9ab0'), ' 회색 = 위에 다른 볼이 얹혀 있어서 못 들어요')),
      h('div', { class: 'hcard' }, h('h3', {}, '2. 위의 볼부터 꺼내요'),
        h('p', {}, '마스터볼·하이퍼볼은 맨 아래에 숨어 있어요.'), h('p', {}, '오른쪽 "위에서 본 모습"에서 어두운 볼은 아직 못 들어요. 위의 볼을 먼저 뽑으면 드러나요!')),
      h('div', { class: 'hcard' }, h('h3', {}, '3. 톡톡 미세 조정'),
        h('p', {}, '◀ ▶ 는 옆, ▲ ▼ 는 앞뒤.'), h('p', {}, '짧게 톡 누르면 조금, 꾹 누르면 빨리 움직여요.'), h('p', {}, '화살표를 한 번은 움직여야 잡기! 버튼이 켜져요.')),
      h('div', { class: 'hcard' }, h('h3', {}, '4. 놓쳐도 괜찮아요'),
        h('p', {}, '무거운 볼은 옮기다 미끄러질 수 있어요.'), h('p', {}, '놓치면 ⭐ 별조각! 5개 모으면 다음 판은 ✨ 황금 집게 (꼭 잡혀요).'))),

    odds: () => {
      const G = MBB.Gacha;
      const tolName = (t) => (t >= 0.4 ? '넓어요' : t >= 0.33 ? '보통' : t >= 0.25 ? '좁아요' : '아주 좁아요');
      return h('div', { class: 'hodds' },
        h('table', {}, h('tr', {}, h('th', {}, '볼'), ...[1, 2, 3, 4, 5].map((g) => h('th', {}, '★'.repeat(g))), h('th', {}, '맞추는 범위'), h('th', {}, '미끄러짐')),
          ...G.ORDER.map((k) => h('tr', {}, h('td', { class: 'hball' }, ballImg(k, 'hball-img'), G.BALLS[k].n),
            ...G.BALLS[k].odds.map((o) => h('td', { class: o ? '' : 'zero' }, o ? `${o}%` : '-')),
            h('td', {}, tolName(G.BALLS[k].tol)), h('td', {}, G.BALLS[k].slip ? `${Math.round(G.BALLS[k].slip * 100)}%` : '없음')))),
        h('p', {}, '★1 흔해요 · ★2 드물어요 · ★3 귀해요 · ★4 영웅 · ★5 전설. 같은 등급이면 아직 못 만난 포켓몬이 2배 더 잘 나와요.'),
        h('p', {}, `기계에는 몬스터볼 ${G.FULL.monster} · 슈퍼볼 ${G.FULL.super} · 하이퍼볼 ${G.FULL.hyper} · 마스터볼 ${G.FULL.master}개. ${G.REFILL_BELOW}개보다 적으면 새로 채워요. 🔄 버튼으로 언제든 다시 채울 수 있어요. 볼을 뽑으면 🍬 사탕도 받아요 (몬스터볼 ${G.BALL_CANDY.monster} · 슈퍼볼 ${G.BALL_CANDY.super} · 하이퍼볼 ${G.BALL_CANDY.hyper} · 마스터볼 ${G.BALL_CANDY.master}개).`),
        h('p', {}, '🎡 레벨 돌림판: 볼에서 나온 포켓몬은 돌림판으로 레벨을 정해요. 내 포켓몬 중 가장 높은 레벨에서 −20, −15, −10, −5, −4, −3, −2, −1 중 하나. 🌈 마스터볼은 +1 칸이 더 있어요! 이미 가진 포켓몬은 더 높게 나오면 레벨이 올라가요.'));
    },

    battle: () => h('div', { class: 'hgrid' },
      h('div', { class: 'hcard' }, h('h3', {}, '1. 👍 기술을 골라요'),
        h('p', {}, '👍 = 2.5배로 세요!'), h('p', {}, '👎 = 조금밖에 안 들어가요'), h('p', {}, '✖ = 하나도 안 통해요'),
        h('p', {}, '🤔 상성 퀴즈: 표시가 ? 로 가려지면 잘 듣는 기술을 맞혀요. 맞히면 1.2배!'),
        h('p', {}, '😮‍💨 같은 기술을 연달아 쓰면 지쳐요 (70% → 50%). 다른 기술을 섞어 써요!'),
        h('p', {}, '카드의 "이 상대에겐 75"는 상성까지 넣은 진짜 위력이에요. 위력 30도 👍면 위력 90 👎보다 세요!'),
        h('p', {}, '🔍 상대 포켓몬(그림이나 이름)을 누르면 타입·설명·약점을 볼 수 있어요.'),
        h('p', {}, '🪶 가벼운 기술 (위력 50 이하): 상대보다 먼저 치고, 💫 기를 모아 다음 기술이 1.5배! 작은 기술로 기 모으고 큰 기술 쾅!')),
      (MBB.Store.get().settings.battleMode || 'charge') === 'charge' ? h('div', { class: 'hcard' }, h('h3', {}, '2. 영어로 위력을 모아요'),
        h('p', {}, '기술 카드를 누르면 영어 단어 문제가 계속 나와요. 맞힐 때마다 위력이 올라요! 🚀 발사를 누르면 공격.'),
        h('p', {}, '⚡순발형은 처음부터 세고, 🌱대기만성형은 많이 맞히면 제일 세요. 틀리면 모은 위력으로 바로 발사돼요.'),
        h('p', {}, '8개 다 맞히면 ✨ 만점 충전! 3개 이상 맞히면 거다이맥스 게이지가 차요.'),
        h('p', {}, '🌀 거다이맥스: 맞힐 때마다 포켓몬이 커지고 위력이 2배로 올라요!')) :
      (MBB.Store.get().settings.battleMode || 'charge') === 'sentence' ? h('div', { class: 'hcard' }, h('h3', {}, '2. 문장을 맞춰 기술을 써요'),
        h('p', {}, '왼쪽 기술 카드를 누르면 상대 포켓몬의 도감 문장이 나와요. 낱말 칩을 순서대로 눌러요! 끝말은 미리 놓여 있어요.'),
        h('p', {}, '센 기술일수록 문장이 길어요. 빨리 맞히면 ⚡ 최대 1.5배, 틀리면 위력이 반!'),
        h('p', {}, '💡 한 번 = 놓을 칩 반짝 (1.2배까지), 두 번 = 🔊 문장 듣기 (1배까지).'),
        h('p', {}, '⚡ 안 틀리면 거다이맥스 게이지가 차요. 가득 차면 🌀 포켓몬이 거대해져요! 긴 문장을 듣고 맞히면 2배!')) :
      h('div', { class: 'hcard' }, h('h3', {}, '2. 글자를 찾아 기술을 써요'),
        h('p', {}, '왼쪽 카드에서 기술을 고르고, 섞인 글자 판에서 그 이름의 글자를 차례로 눌러요. 회색 카드는 아직 못 배운 기술!'),
        h('p', {}, '빨리 쓰면 ⚡ 최대 1.5배. 천천히 써도 괜찮아요. 틀리면 위력이 반이에요.'),
        h('p', {}, '💡 한 번 = 다음 글자 1개 반짝 (1.2배까지), 두 번 = 2개까지 (1배까지).'),
        h('p', {}, '⚡ 안 틀리면 거다이맥스 게이지가 차요. 가득 차면 🌀 포켓몬이 거대해져요! 소리 듣고 받아쓰기 성공하면 2배!')),
      h('div', { class: 'hcard' }, h('h3', {}, '3. 🔁 교체해요'),
        h('p', {}, '지금 포켓몬에 👍 기술이 없으면 교체해 봐요.'), h('p', {}, 'HP가 적을 때도 교체해서 쉬게 해요. 교체할 땐 상대가 공격하지 않고, 새로 나온 포켓몬은 첫 공격 1.3배!'),
        h('p', {}, '⚡빠름 = 더 빨라서 먼저 공격해요. ⏩ 먼저 기술은 느려도 먼저 나가요!'),
        h('p', {}, '🏟 관장마다 특수 규칙이 있어요! 배틀 전에 꼭 읽어 봐요.')),
      h('div', { class: 'hcard' }, h('h3', {}, '4. 자꾸 지면'),
        h('p', {}, '💡 팁이 나와요! 연습 배틀·🍬 사탕으로 레벨을 올리거나, 내 포켓몬 → 기술 수첩에서 연습해요.'),
        h('p', {}, '같은 상대에게 3번 지면 📣 응원 모드 (시간을 더 넉넉히 줘요).'),
        h('p', {}, '🏥 배틀이 끝나도 HP는 그대로예요. 포켓몬 센터에서 다친 포켓몬은 공짜로 치료, 쓰러진 포켓몬은 코인 1개로 살려요. 내일이면 저절로 나아요. 연습 배틀은 다치지 않아요.'))),

    types: () => {
      const pairs = [['fire', 'grass'], ['water', 'fire'], ['grass', 'water'], ['electric', 'water'], ['electric', 'flying'],
        ['ice', 'dragon'], ['fighting', 'rock'], ['ground', 'electric'], ['rock', 'flying'], ['fairy', 'dragon'], ['flying', 'grass'], ['ghost', 'ghost']];
      return h('div', { class: 'htypes' },
        h('div', { class: 'htri' },
          h('div', { class: 'htri-t' }, '가위바위보처럼!'),
          h('div', { class: 'htri-row' }, h('span', { class: 'hbig' }, '🔥'), h('span', {}, '→'), h('span', { class: 'hbig' }, '🌿'), h('span', {}, '→'), h('span', { class: 'hbig' }, '💧'), h('span', {}, '→'), h('span', { class: 'hbig' }, '🔥')),
          h('p', {}, '불꽃은 풀을, 풀은 물을, 물은 불꽃을 이겨요')),
        h('div', { class: 'hpairs' }, pairs.map(([a, b]) => h('div', { class: 'hpair' },
          h('span', { class: 'hic' }, TYPE_IC[a]), typeChip(a), h('b', {}, '→'), h('span', { class: 'hic' }, TYPE_IC[b]), typeChip(b), h('small', {}, '2.5배!')))),
        h('p', { class: 'muted' }, '배틀에서는 기술 버튼의 👍만 보면 돼요. 외울 필요 없어요!'));
    },
  };
  draw();
}
