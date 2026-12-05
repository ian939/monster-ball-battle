// 브라우저용 스크립트(전역 MBB 를 쓰는 파일들)를 Node 에서 불러 시험한다.
//   const MBB = require('./load.js')('data/pokemon.js', 'data/types.js', 'js/rng.js', ...)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

module.exports = function load(...files) {
  const ctx = { console, Math, Date, JSON, setTimeout, clearTimeout };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of files) {
    const p = path.join(__dirname, '..', f);
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
  }
  return ctx.MBB;
};
