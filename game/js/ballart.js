// 볼 4종을 픽셀 단위로 그린다 (그림 파일 없이). MBB.BallArt.get(kind, 지름) → canvas
(function () {
  const MBB = (window.MBB = window.MBB || {});
  const TOP = { monster: '#e83838', super: '#3a72e8', hyper: '#2e2e36', master: '#7d3fc8' };
  const cache = {};

  function draw(kind, D) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = D;
    const g = cv.getContext('2d');
    const c = (D - 1) / 2, r = D / 2;
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    for (let y = 0; y < D; y++) {
      for (let x = 0; x < D; x++) {
        const dx = x - c, dy = y - c;
        const d = Math.hypot(dx, dy);
        if (d > r - 0.15) continue;
        let col;
        if (d > r - 1.15) col = '#16141f'; // 테두리
        else if (Math.abs(dy) < Math.max(0.8, D * 0.07)) col = '#16141f'; // 가운데 띠
        else if (d < D * 0.21) col = d > D * 0.13 ? '#16141f' : d < D * 0.07 ? '#ffffff' : '#e8e8f0'; // 단추
        else if (dy < 0) {
          col = TOP[kind];
          const ax = Math.abs(dx);
          if (kind === 'super' && ax > D * 0.2 && ax < D * 0.33 && dy < -D * 0.1) col = '#e83838';
          if (kind === 'hyper' && ax > D * 0.17 && ax < D * 0.29 && dy < -D * 0.12) col = '#f8d030';
          if (kind === 'master') {
            if (Math.hypot(ax - D * 0.29, dy + D * 0.24) < D * 0.1) col = '#f06cb4';
            if (D >= 28 && Math.abs(dx) < D * 0.12 && dy < -D * 0.27 && dy > -D * 0.42) {
              // 작은 M
              const ix = Math.round(dx / (D / 32)), iy = Math.round((dy + D * 0.42) / (D / 32));
              if (Math.abs(ix) === 3 || (iy < 3 && Math.abs(ix) === iy)) col = '#ffffff';
            }
          }
          if (dx + dy > r * 0.55) col = shade(col); // 아래 오른쪽 그늘
        } else {
          col = dx + dy > r * 0.55 ? '#c4c4d2' : '#f4f4f8';
        }
        px(x, y, col);
      }
    }
    // 반짝이
    const s = Math.max(1, Math.round(D / 12));
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(Math.round(c - r * 0.5), Math.round(c - r * 0.62), s, s);
    return cv;
  }
  function shade(hex) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.round(v * 0.72);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  MBB.BallArt = {
    get(kind, D = 20) {
      const k = `${kind}:${D}`;
      return cache[k] || (cache[k] = draw(kind, D));
    },
    url(kind, D = 32) { return MBB.BallArt.get(kind, D).toDataURL(); },
  };
})();
