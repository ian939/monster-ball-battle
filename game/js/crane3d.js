// 3D 인형뽑기 (plan §5). 볼 더미 = cannon-es 물리, 집게 = 스크립트 연출, 그림 = three.js 저해상도 + 툰 셰이딩 (도트 느낌).
// 집게는 좌우(x)·앞뒤(z) 로 움직이고 내려간다. 7살이 깊이를 맞출 수 있게 바로 아래 조준점·그림자·위에서 본 지도를 같이 그린다.
import * as THREE from '../vendor/three.module.min.js?v=2026-12-08j';
import * as CANNON from '../vendor/cannon-es.js?v=2026-12-08j';
const MBB = window.MBB;

export const W = 480, H = 360; // 내부 해상도 (정수배로 키워 보여 줌)
const R = 0.55; // 볼 반지름
const BOX = { x0: -5, x1: 5, z0: -3, z1: 3, top: 8 };
const CHUTE = { x0: -5, x1: -3.2, z0: 0.6, z1: 3 }; // 나오는 구멍 (앞 왼쪽)
const PART_H = 3.2; // 구멍 칸막이 높이 (볼 더미보다 높게 — 낮으면 볼이 저절로 굴러 들어감)
const HOME = { x: -4.1, z: 1.8 };
const LIM = { x0: -4.1, x1: 4.4, z0: -2.4, z1: 2.4 };
const RAIL_Y = 7;
const CLAW_R = 0.7; // 볼을 잡을 수 있는 가로 거리
const HOLD = 1.0; // 집게 몸통 높이 − 잡은 볼 중심
const FLOOR_STOP = 1.25;
export const MOVE_TIME = 25;
const SPD = { move: 2.6, fine: 0.7, drop: 3.6, lift: 3.0, carry: 3.4 };
const FINE_T = 0.35; // 누르고 처음 0.35초는 천천히 → 톡톡 쳐서 맞출 수 있게
const TOP = { monster: '#e83838', super: '#3a72e8', hyper: '#2e2e36', master: '#7d3fc8' };
const rnd = (a, b) => a + Math.random() * (b - a);
const hd = (a, x, z) => Math.hypot(a.x - x, a.z - z);

// ---------- 그림 재료 (픽셀 텍스처) ----------
function canvasTex(w, h, draw, repeat) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
// 볼 텍스처: 위 = 볼 색, 아래 = 흰색, 가운데 띠, 정면(u=0.25)에 단추
function ballTex(kind) {
  return canvasTex(64, 32, (g, w, h) => {
    g.fillStyle = TOP[kind]; g.fillRect(0, 0, w, h / 2);
    g.fillStyle = '#f4f4f8'; g.fillRect(0, h / 2, w, h / 2);
    if (kind === 'super') { g.fillStyle = '#e83838'; [8, 24].forEach((x) => g.fillRect(x - 2, 4, 4, 9)); }
    if (kind === 'hyper') { g.fillStyle = '#f8d030'; [9, 23].forEach((x) => g.fillRect(x - 2, 3, 4, 10)); }
    if (kind === 'master') {
      g.fillStyle = '#f06cb4'; [9, 23].forEach((x) => { g.fillRect(x - 3, 7, 6, 6); });
      g.fillStyle = '#ffffff'; g.fillRect(14, 3, 1, 6); g.fillRect(18, 3, 1, 6); g.fillRect(15, 4, 1, 1); g.fillRect(17, 4, 1, 1); g.fillRect(16, 5, 1, 1);
    }
    g.fillStyle = '#16141f'; g.fillRect(0, h / 2 - 2, w, 4);
    g.fillStyle = '#16141f'; g.fillRect(12, 11, 9, 10);
    g.fillStyle = '#ffffff'; g.fillRect(14, 13, 5, 6);
  });
}

export class Crane3D {
  constructor(canvas, opt) {
    this.opt = opt; // { balls, diff, minimap, onResult, onMiss, onState, onSettled }
    this.cv = canvas;
    this.t = 0; this.acc = 0; this.last = 0; this.settleWait = -1;
    this.claw = { x: HOME.x, z: HOME.z, y: RAIL_Y, open: 1, st: 'idle', dx: 0, dz: 0, t: 0, gold: false };
    this.carry = null;
    this.initGfx();
    this.initPhysics();
    const snap = opt.balls;
    if (snap && snap.length && snap.every((b) => b.z !== undefined)) this.loadSnap(snap);
    else this.layout(MBB.Gacha.refill([]), []);
    this.raf = requestAnimationFrame((ts) => this.frame(ts));
  }

  // ---------- 그래픽 ----------
  initGfx() {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.cv, antialias: false, alpha: true }));
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.BasicShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    const s = (this.scene = new THREE.Scene());
    this.camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 100);
    this.camera.position.set(0.3, 11.2, 15.2);
    this.camera.lookAt(0.3, 2.4, 0);

    const grad = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1);
    grad.magFilter = grad.minFilter = THREE.NearestFilter; grad.needsUpdate = true;
    this.toon = (o) => new THREE.MeshToonMaterial({ gradientMap: grad, ...o });

    s.add(new THREE.HemisphereLight(0xfff4e8, 0x40305a, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(0.4, 20, 1.2); // 거의 바로 위 → 집게 그림자가 바로 아래 볼에 떨어진다
    sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 4, bottom: -4, near: 1, far: 30 });
    s.add(sun, sun.target);

    const box = (w, h, d, mat, x, y, z, shadow = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.receiveShadow = shadow; s.add(m); return m;
    };
    // 바닥 (구멍 빼고)
    const floorTex = canvasTex(16, 16, (g) => { g.fillStyle = '#5a3a8a'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#6e4aa6'; g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8); }, [8, 5]);
    const floorMat = this.toon({ map: floorTex });
    box(BOX.x1 - CHUTE.x1, 0.4, 6, floorMat, (BOX.x1 + CHUTE.x1) / 2, -0.2, 0);
    box(CHUTE.x1 - BOX.x0, 0.4, CHUTE.z0 - BOX.z0, floorMat, (CHUTE.x1 + BOX.x0) / 2, -0.2, (CHUTE.z0 + BOX.z0) / 2);
    // 구멍 안쪽 (어둡게)
    box(CHUTE.x1 - CHUTE.x0, 0.1, CHUTE.z1 - CHUTE.z0, this.toon({ color: 0x0b0f1c }), (CHUTE.x0 + CHUTE.x1) / 2, -1.6, (CHUTE.z0 + CHUTE.z1) / 2);
    // 뒷벽·옆벽
    const wallTex = canvasTex(16, 16, (g) => { g.fillStyle = '#e8a0c8'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#f4c4dc'; g.fillRect(3, 3, 2, 2); g.fillRect(11, 10, 2, 2); g.fillStyle = '#d888b8'; g.fillRect(0, 15, 16, 1); }, [10, 8]);
    box(10.4, BOX.top, 0.2, this.toon({ map: wallTex }), 0, BOX.top / 2, BOX.z0 - 0.1);
    const sideTex = canvasTex(16, 16, (g) => { g.fillStyle = '#b8e4f8'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#d4f0ff'; g.fillRect(0, 0, 2, 16); }, [6, 8]);
    box(0.2, BOX.top, 6.2, this.toon({ map: sideTex }), BOX.x0 - 0.1, BOX.top / 2, 0);
    box(0.2, BOX.top, 6.2, this.toon({ map: sideTex }), BOX.x1 + 0.1, BOX.top / 2, 0);
    // 칸막이 (노랑·검정 줄)
    const stripe = canvasTex(16, 4, (g) => { for (let x = 0; x < 16; x += 4) { g.fillStyle = (x / 4) % 2 ? '#16141f' : '#ffd23f'; g.fillRect(x, 0, 4, 4); } }, [3, 1]);
    const pm = this.toon({ map: stripe });
    box(0.5, PART_H, CHUTE.z1 - CHUTE.z0 + 0.5, pm, CHUTE.x1, PART_H / 2, (CHUTE.z0 + CHUTE.z1) / 2);
    box(CHUTE.x1 - CHUTE.x0, PART_H, 0.5, pm, (CHUTE.x0 + CHUTE.x1) / 2, PART_H / 2, CHUTE.z0);
    // 앞 턱·기둥·머리판 (기계 테두리)
    const red = this.toon({ color: 0xc8313d }), dred = this.toon({ color: 0x8e1f30 });
    box(10.8, 0.7, 0.3, red, 0, 0.1, BOX.z1 + 0.15);
    box(10.8, 3, 0.3, dred, 0, -1.75, BOX.z1 + 0.15); // 기계 아래 몸통 (구멍 안쪽이 비쳐 보이지 않게)
    box(0.4, BOX.top + 1.4, 0.4, red, BOX.x0 - 0.2, (BOX.top + 1.4) / 2 - 0.3, BOX.z1 + 0.15);
    box(0.4, BOX.top + 1.4, 0.4, red, BOX.x1 + 0.2, (BOX.top + 1.4) / 2 - 0.3, BOX.z1 + 0.15);
    box(10.8, 1.3, 0.5, dred, 0, BOX.top + 0.4, BOX.z1 + 0.1);
    this.bulbs = [];
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.1), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
      b.position.set(-4.9 + i * 0.755, BOX.top + 0.4, BOX.z1 + 0.37);
      s.add(b); this.bulbs.push(b);
    }
    // 레일
    const metal = this.toon({ color: 0xb8bccc }), dmetal = this.toon({ color: 0x6a6e80 });
    box(10, 0.15, 0.2, dmetal, 0, RAIL_Y + 0.7, BOX.z0 + 0.3, false);
    box(10, 0.15, 0.2, dmetal, 0, RAIL_Y + 0.7, BOX.z1 - 0.3, false);
    this.bridge = box(0.25, 0.15, 6, metal, 0, RAIL_Y + 0.7, 0, false);
    // 집게
    const claw = (this.clawG = new THREE.Group());
    this.gold = this.toon({ color: 0xf8d030 });
    this.metal = metal;
    this.hub = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.4, 8), metal);
    this.hub.castShadow = true;
    claw.add(this.hub);
    this.prongs = [];
    for (let i = 0; i < 3; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i * Math.PI * 2) / 3;
      pivot.position.y = -0.18;
      const arm = new THREE.Group();
      arm.position.x = 0.25;
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), metal);
      up.position.y = -0.4; up.castShadow = true;
      const tipG = new THREE.Group(); tipG.position.y = -0.8;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.1), metal);
      tip.position.y = -0.22; tip.castShadow = true;
      tipG.add(tip); arm.add(up, tipG); pivot.add(arm); claw.add(pivot);
      this.prongs.push({ arm, tipG, meshes: [up, tip] });
    }
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 4), this.toon({ color: 0xd8dae6 }));
    s.add(claw, this.cable);
    // 조준점 (바로 아래 가장 높은 곳)
    // 볼에 가려지지 않게 맨 위에 그린다
    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.34, 12), new THREE.MeshBasicMaterial({ color: 0xff3050, side: THREE.DoubleSide, depthTest: false }));
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.renderOrder = 10;
    // 집게에서 바로 아래로 내리는 레이저 줄 (깊이 맞추기)
    this.laser = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 4), new THREE.MeshBasicMaterial({ color: 0xff3050, transparent: true, opacity: 0.75, depthTest: false }));
    this.laser.renderOrder = 9;
    s.add(this.marker, this.laser);
    // 볼 재료
    this.ballGeo = new THREE.SphereGeometry(R, 14, 10);
    this.ballMat = {};
    for (const k of Object.keys(TOP)) this.ballMat[k] = this.toon({ map: ballTex(k) });
    this.meshes = new Map();
    this.carryMesh = null;
  }

  // ---------- 물리 ----------
  initPhysics() {
    const w = (this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) }));
    w.allowSleep = true;
    w.solver.iterations = 25; // 기본 10 이면 구석에 눌린 볼이 바닥·칸막이를 뚫는다 (1/120초 간격과 함께)
    w.broadphase = new CANNON.SAPBroadphase(w);
    this.ballMatP = new CANNON.Material('ball');
    const wallMat = new CANNON.Material('wall');
    w.addContactMaterial(new CANNON.ContactMaterial(this.ballMatP, this.ballMatP, { friction: 0.25, restitution: 0.08 }));
    w.addContactMaterial(new CANNON.ContactMaterial(this.ballMatP, wallMat, { friction: 0.35, restitution: 0.08 }));
    const sbox = (hx, hy, hz, x, y, z) => {
      const b = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)) });
      b.position.set(x, y, z); w.addBody(b);
    };
    sbox((BOX.x1 - CHUTE.x1) / 2, 0.5, 3, (BOX.x1 + CHUTE.x1) / 2, -0.5, 0); // 바닥은 두껍게 (얇으면 뚫림)
    sbox((CHUTE.x1 - BOX.x0) / 2, 0.5, (CHUTE.z0 - BOX.z0) / 2, (CHUTE.x1 + BOX.x0) / 2, -0.5, (CHUTE.z0 + BOX.z0) / 2);
    sbox(1, 0.1, 1.5, (CHUTE.x0 + CHUTE.x1) / 2, -1.7, (CHUTE.z0 + CHUTE.z1) / 2); // 구멍 바닥
    sbox(5.5, 6, 0.2, 0, 4, BOX.z0 - 0.2);
    sbox(5.5, 6, 0.2, 0, 4, BOX.z1 + 0.2);
    sbox(0.2, 6, 3.5, BOX.x0 - 0.2, 4, 0);
    sbox(0.2, 6, 3.5, BOX.x1 + 0.2, 4, 0);
    // 칸막이는 두껍게 (0.16 이면 더미에 눌린 볼이 뚫고 구멍으로 들어감)
    sbox(0.25, PART_H / 2, (CHUTE.z1 - CHUTE.z0) / 2 + 0.25, CHUTE.x1, PART_H / 2, (CHUTE.z0 + CHUTE.z1) / 2);
    sbox((CHUTE.x1 - CHUTE.x0) / 2, PART_H / 2, 0.25, (CHUTE.x0 + CHUTE.x1) / 2, PART_H / 2, CHUTE.z0);
  }

  bodies() { return this.world.bodies.filter((b) => b.kind); }
  balls() { return this.bodies(); } // 시험용 (position.x/y/z)
  makeBall(kind, x, y, z) {
    const w = MBB.Gacha.BALLS[kind].w;
    const b = new CANNON.Body({ mass: 1 + w * 0.2, material: this.ballMatP, shape: new CANNON.Sphere(R), linearDamping: 0.12, angularDamping: 0.5 });
    b.position.set(x, y, z);
    b.kind = kind;
    b.sleepSpeedLimit = 0.15; b.sleepTimeLimit = 0.4;
    this.world.addBody(b);
    const m = new THREE.Mesh(this.ballGeo, this.ballMat[kind]);
    m.castShadow = m.receiveShadow = true;
    this.scene.add(m);
    this.meshes.set(b, m);
    return b;
  }
  removeBall(b) {
    this.world.removeBody(b);
    const m = this.meshes.get(b);
    if (m) this.scene.remove(m);
    this.meshes.delete(b);
  }
  wakeAll() { this.bodies().forEach((b) => b.wakeUp()); }
  // 집게 없이 물리만 돌려 쌓이게 한다. 그 사이 구멍으로 굴러간 볼은 결과로 치지 않고 더미 위로 되돌린다
  settle(steps) {
    for (let i = 0; i < steps * 2; i++) {
      this.world.step(1 / 120);
      if (i % 60 === 59) {
        for (const b of this.bodies()) {
          const p = b.position;
          if (p.x < CHUTE.x1 + 0.1 && p.z > CHUTE.z0 - 0.1) { p.set(rnd(0, 4), 3.2, rnd(-2, 2)); b.velocity.set(0, 0, 0); b.wakeUp(); }
          else if (p.y < R - 0.25) { p.y = R + 0.02; b.velocity.set(0, 0, 0); } // 바닥에 박힌 볼은 제자리로 (바닥층 순서 유지)
        }
      }
    }
    this.sync();
  }

  // 무거운 볼부터 바닥 층 → 마스터볼은 맨 아래. keepOnTop = 남아 있던 볼
  layout(newKinds, keepOnTop) {
    this.bodies().forEach((b) => this.removeBall(b));
    const w = (k) => MBB.Gacha.BALLS[k].w;
    const list = newKinds.slice().sort((a, b) => w(b) - w(a)).concat(keepOnTop);
    const x0 = CHUTE.x1 + 0.25 + R + 0.05, x1 = BOX.x1 - R - 0.05, z0 = BOX.z0 + R + 0.05, z1 = BOX.z1 - R - 0.05;
    const step = 2 * R + 0.06;
    let i = 0;
    for (let layer = 0; i < list.length; layer++) {
      const off = layer % 2 ? R / 2 : 0;
      const spots = [];
      for (let x = x0 + off; x <= x1 + 1e-6; x += step) for (let z = z0 + off; z <= z1 + 1e-6; z += step) spots.push([x, z]);
      const n = Math.min(spots.length, list.length - i);
      const kinds = list.slice(i, i + n);
      for (let j = kinds.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [kinds[j], kinds[k]] = [kinds[k], kinds[j]]; }
      for (let j = spots.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [spots[j], spots[k]] = [spots[k], spots[j]]; }
      kinds.forEach((k, j) => this.makeBall(k, spots[j][0] + rnd(-0.03, 0.03), R + 0.02 + layer * (2 * R + 0.08), spots[j][1] + rnd(-0.03, 0.03)));
      i += n;
    }
    this.settle(360);
    this.sinkHeavy(keepOnTop.length === 0);
  }
  // 쌓다가 위로 밀려 올라간 마스터·하이퍼볼을 바닥층 몬스터볼과 자리 바꿈 → 늘 맨 아래 (처음 채울 때만)
  sinkHeavy(all) {
    if (!all) return;
    // 배출구로 굴러떨어진 볼은 더미 위로 돌려놓고, 자리 바꾸기에서도 뺀다 (2026-12-08 — 배출구 안 몬스터볼이 '가장 낮은 볼'로 뽑혀 마스터볼이 배출구로 들어갔음)
    const inChute = (b) => (b.position.x < CHUTE.x1 + 0.1 && b.position.z > CHUTE.z0 - 0.1) || b.position.y < R - 0.25;
    for (const b of this.bodies().filter(inChute)) { b.position.set(rnd(0, 4), 3.2, rnd(-2, 2)); b.velocity.set(0, 0, 0); b.wakeUp(); }
    if (this.bodies().some((b) => b.position.y > 3)) this.settle(120);
    const bodies = this.bodies().filter((b) => !inChute(b));
    for (const heavy of bodies.filter((b) => (b.kind === 'master' || b.kind === 'hyper') && b.position.y > R + 0.25).sort((a, b) => (a.kind === 'master' ? -1 : 1) - (b.kind === 'master' ? -1 : 1))) {
      const low = bodies.filter((b) => b.kind === 'monster' && b.position.y < R + 0.2).sort((a, b) => a.position.y - b.position.y)[0];
      if (!low) break;
      [heavy.kind, low.kind] = [low.kind, heavy.kind];
      for (const b of [heavy, low]) {
        b.mass = 1 + MBB.Gacha.BALLS[b.kind].w * 0.2; b.updateMassProperties();
        this.meshes.get(b).material = this.ballMat[b.kind];
      }
    }
  }
  loadSnap(snap) {
    snap.forEach((s) => this.makeBall(s.k, s.x, s.y + 0.01, s.z));
    this.settle(40);
  }
  snapshot() { return this.bodies().map((b) => ({ k: b.kind, x: +b.position.x.toFixed(2), y: +b.position.y.toFixed(2), z: +b.position.z.toFixed(2) })); }
  kinds() { return this.bodies().map((b) => b.kind); }
  // force = 채우기 버튼: 모자란 볼을 모두 채움
  refillIfLow(force) {
    const add = MBB.Gacha.refill(this.kinds(), force);
    if (!add.length) return false;
    const keep = this.bodies().sort((a, b) => a.position.y - b.position.y).map((b) => b.kind);
    this.layout(add, keep);
    return true;
  }

  // 다시 채우기 (2026-12-07 사용자 결정): 싹 비우고 처음부터 가득. 최종 자리를 먼저 정하고(마스터·하이퍼볼은 맨 아래)
  // 아래층부터 위에서 떨어지는 모습을 보여 준다 (진짜 물리로 떨어뜨리면 무거운 볼이 튀어 위로 올라갈 수 있음)
  refillAll(onDone) {
    if (this.claw.st !== 'idle') return false;
    const G = MBB.Gacha;
    this.layout(G.ORDER.flatMap((k) => Array(G.FULL[k]).fill(k)), []);
    const list = this.bodies().sort((a, b) => a.position.y - b.position.y);
    const t0 = this.t + 0.2, gap = 0.03;
    this.drop = new Map(list.map((b, i) => [b, t0 + i * gap]));
    this.dropEnd = t0 + list.length * gap + 0.5;
    this.dropDone = onDone;
    this.claw.st = 'fill';
    this.sync();
    return true;
  }

  // ---------- 조작 ----------
  start(gold) {
    if (this.claw.st !== 'idle') return false;
    Object.assign(this.claw, { st: 'move', t: MOVE_TIME, gold: !!gold, dx: 0, dz: 0 });
    this.prongs.forEach((p) => p.meshes.forEach((m) => (m.material = gold ? this.gold : this.metal)));
    this.hub.material = gold ? this.gold : this.metal;
    return true;
  }
  setDir(dx, dz) { this.claw.dx = dx; this.claw.dz = dz; }
  grab() { if (this.claw.st === 'move') this.claw.st = 'drop'; }
  setPos(x, z) { this.claw.x = Math.max(LIM.x0, Math.min(LIM.x1, x)); this.claw.z = Math.max(LIM.z0, Math.min(LIM.z1, z)); } // 시험용
  get state() { return this.claw.st; }

  // 집게 바로 아래 가장 높은 볼
  under() {
    let best = null;
    for (const b of this.bodies()) {
      if (hd(b.position, this.claw.x, this.claw.z) >= CLAW_R) continue;
      if (!best || b.position.y > best.position.y) best = b;
    }
    return best;
  }
  // 바로 아래 가장 높은 표면 (조준점)
  surfaceY() {
    let y = 0.01;
    for (const b of this.bodies()) {
      const d = hd(b.position, this.claw.x, this.claw.z);
      if (d < R) y = Math.max(y, b.position.y + Math.sqrt(R * R - d * d));
    }
    return y;
  }
  covered(t) {
    return this.bodies().some((b) => b !== t && b.position.y > t.position.y + 0.35 && hd(b.position, t.position.x, t.position.z) < 2 * R * 0.85);
  }
  pickUp(b, fakeDropY) {
    this.carry = { kind: b.kind, ox: b.position.x - this.claw.x, oz: b.position.z - this.claw.z, fakeDropY };
    this.removeBall(b);
    this.carryMesh = new THREE.Mesh(this.ballGeo, this.ballMat[this.carry.kind]);
    this.carryMesh.castShadow = true;
    this.scene.add(this.carryMesh);
    this.wakeAll();
  }
  dropCarry(vx = 0, vz = 0) {
    if (!this.carry) return;
    const b = this.makeBall(this.carry.kind, this.claw.x + this.carry.ox, this.claw.y - HOLD, this.claw.z + this.carry.oz);
    b.velocity.set(vx, -0.5, vz);
    b.fromClaw = true;
    this.scene.remove(this.carryMesh);
    this.carryMesh = null;
    this.carry = null;
    this.wakeAll();
  }

  // ---------- 한 프레임 ----------
  frame(ts) {
    if (this.dead) return;
    const dt = Math.min(0.05, this.last ? (ts - this.last) / 1000 : 0);
    this.last = ts;
    this.t += dt;
    this.update(dt);
    this.acc += dt;
    let n = 0;
    while (this.acc >= 1 / 120 && n++ < 8) { this.world.step(1 / 120); this.acc -= 1 / 120; this.collect(); }
    this.sync();
    this.draw();
    this.raf = requestAnimationFrame((t2) => this.frame(t2));
  }
  // 구멍으로 떨어진 볼 → 결과. 구멍 밖에서 바닥 아래로 빠진 볼(물리 오차)은 더미 위로 되돌린다
  inChute(p) { return p.x < CHUTE.x1 && p.z > CHUTE.z0; }
  // 결과로 치는 건 칸막이 위를 넘어 들어왔거나 집게가 떨어뜨린 볼만 — 벽을 뚫고 들어온 볼(물리 오차)은 더미 위로
  collect() {
    for (const b of this.bodies()) {
      const p = b.position;
      if (this.inChute(p) && p.y > PART_H - 0.3) b.overWall = true;
      if (p.y >= -0.7) continue;
      if (this.inChute(p) && (b.overWall || b.fromClaw)) { this.removeBall(b); this.got = b.kind; }
      else { p.set(rnd(0, 4), 3.5, rnd(-2, 2)); b.velocity.set(0, 0, 0); b.overWall = false; b.wakeUp(); }
    }
  }
  sync() {
    for (const [b, m] of this.meshes) m.position.set(b.position.x, b.position.y, b.position.z); // 볼은 늘 정면 (회전 안 그림)
    if (this.drop) { // 다시 채우기: 자기 차례가 되면 위에서 떨어진다 (중력처럼 점점 빨리)
      for (const [b, m] of this.meshes) {
        const at = this.drop.get(b);
        if (at == null) continue;
        const k = (this.t - at) / 0.45;
        m.visible = k >= 0;
        if (k >= 0 && k < 1) m.position.y = b.position.y + (1 - k * k) * 6;
      }
      if (this.t >= this.dropEnd) {
        this.sinkHeavy(true); // 떨어지는 동안 물리로 조금 움직였어도 무거운 볼은 맨 아래로 (한 번 더)
        for (const m of this.meshes.values()) m.visible = true;
        this.drop = null; this.claw.st = 'idle';
        const f = this.dropDone; this.dropDone = null;
        if (f) f();
      }
    }
  }

  update(dt) {
    const c = this.claw;
    switch (c.st) {
      case 'move': {
        c.t -= dt;
        c.holdT = c.dx || c.dz ? (c.holdT || 0) + dt : 0;
        const sp = c.holdT < FINE_T ? SPD.fine : SPD.move;
        c.x = Math.max(LIM.x0, Math.min(LIM.x1, c.x + c.dx * sp * dt));
        c.z = Math.max(LIM.z0, Math.min(LIM.z1, c.z + c.dz * sp * dt));
        if (c.t <= 0) { c.t = 0; c.st = 'drop'; }
        break;
      }
      case 'drop': {
        const t = this.under();
        const stopY = t ? t.position.y + HOLD : FLOOR_STOP;
        c.y -= SPD.drop * dt;
        if (c.y <= stopY) { c.y = stopY; c.st = 'close'; this.target = t; }
        break;
      }
      case 'close':
        c.open = Math.max(0, c.open - dt * 3);
        if (c.open === 0) {
          const t = this.target;
          this.missInfo = null;
          this.slipAt = null;
          if (!t || Math.abs(t.position.y + HOLD - c.y) > 0.45 || hd(t.position, c.x, c.z) >= CLAW_R) {
            this.missInfo = { empty: !t, why: 'off', dx: t ? t.position.x - c.x : 0, dz: t ? t.position.z - c.z : 0 };
            if (t) { t.wakeUp(); t.velocity.set(rnd(-1, 1), 1.2, rnd(-1, 1)); }
          } else {
            // 확률 아님: 위가 비어 있고 허용 오차 안이면 반드시 들린다 (gacha.judge)
            const j = MBB.Gacha.judge({ kind: t.kind, dist: hd(t.position, c.x, c.z), covered: this.covered(t), diff: this.opt.diff, gold: c.gold });
            if (j.grip) {
              this.pickUp(t, null);
              const dist = Math.hypot(c.x - HOME.x, c.z - HOME.z);
              if (Math.random() < j.slip && dist > 2) this.slipAt = rnd(0.2, 0.8);
            } else {
              this.missInfo = { why: j.why, kind: t.kind, dx: t.position.x - c.x, dz: t.position.z - c.z };
              t.wakeUp(); t.velocity.set(rnd(-0.6, 0.6), j.why === 'covered' ? 0.6 : 1.4, rnd(-0.6, 0.6)); // 흔들리기만
            }
          }
          this.from = { x: c.x, z: c.z };
          c.st = 'lift';
        }
        break;
      case 'lift':
        c.y += SPD.lift * dt;
        if (this.carry && this.carry.fakeDropY != null && c.y >= this.carry.fakeDropY) { this.dropCarry(rnd(-0.5, 0.5), rnd(-0.5, 0.5)); this.missInfo = { near: true }; }
        if (this.carry) { this.carry.ox *= 0.9; this.carry.oz *= 0.9; }
        if (c.y >= RAIL_Y) { c.y = RAIL_Y; c.st = 'carry'; }
        break;
      case 'carry': {
        const tx = HOME.x - c.x, tz = HOME.z - c.z;
        const d = Math.hypot(tx, tz);
        const stepL = SPD.carry * dt;
        const total = Math.hypot(HOME.x - this.from.x, HOME.z - this.from.z) || 1;
        if (this.carry && this.slipAt != null && 1 - d / total >= this.slipAt) {
          this.dropCarry((tx / d) * 1.5, (tz / d) * 1.5);
          this.missInfo = { slip: true };
          this.slipAt = null;
        }
        if (d <= stepL) { c.x = HOME.x; c.z = HOME.z; c.st = 'release'; this.dropCarry(0, 0); }
        else { c.x += (tx / d) * stepL; c.z += (tz / d) * stepL; }
        break;
      }
      case 'release':
        c.open = Math.min(1, c.open + dt * 2.5);
        if (c.open === 1) { c.st = 'wait'; c.t = 0; }
        break;
      case 'wait':
        c.t += dt;
        if (this.got || c.t > 1.8) {
          c.st = 'idle';
          c.gold = false;
          const got = this.got;
          this.got = null;
          if (got) this.opt.onResult && this.opt.onResult(got);
          else this.opt.onMiss && this.opt.onMiss(this.missInfo || { empty: true });
          this.settleWait = 0;
        }
        break;
      case 'idle':
        if (this.got) { const g = this.got; this.got = null; this.opt.onResult && this.opt.onResult(g); }
        if (this.settleWait >= 0) {
          this.settleWait += dt;
          const still = this.bodies().every((b) => b.sleepState === CANNON.Body.SLEEPING || b.velocity.length() < 0.08);
          if ((still && this.settleWait > 0.6) || this.settleWait > 4) {
            this.settleWait = -1;
            this.opt.onSettled && this.opt.onSettled(this.snapshot());
          }
        }
        break;
    }
    this.opt.onState && this.opt.onState({ st: c.st, t: c.t, gold: c.gold });
  }

  draw() {
    const c = this.claw;
    this.clawG.position.set(c.x, c.y, c.z);
    const ang = 0.12 + 0.5 * c.open;
    for (const p of this.prongs) { p.arm.rotation.z = ang; p.tipG.rotation.z = -ang * 1.3 - 0.35; }
    const top = RAIL_Y + 0.7;
    this.cable.position.set(c.x, (top + c.y) / 2, c.z);
    this.cable.scale.y = Math.max(0.01, top - c.y);
    this.bridge.position.x = c.x;
    if (this.carryMesh) this.carryMesh.position.set(c.x + this.carry.ox, c.y - HOLD, c.z + this.carry.oz);
    const showMark = c.st === 'move' || c.st === 'idle';
    this.marker.visible = this.laser.visible = showMark;
    if (showMark) {
      const sy = this.surfaceY();
      this.marker.position.set(c.x, sy + 0.03, c.z);
      const ly = c.y - 0.9; // 집게 끝에서
      this.laser.position.set(c.x, (ly + sy) / 2, c.z);
      this.laser.scale.y = Math.max(0.01, ly - sy);
      // 조준점 색: 초록 = 이대로 잡힘 · 노랑 = 조금 빗나감 · 회색 = 위에 볼이 얹혀 못 듦 · 흰색 = 볼 없음
      const t = this.under();
      let col = 0xffffff;
      if (t) {
        const j = MBB.Gacha.judge({ kind: t.kind, dist: hd(t.position, c.x, c.z), covered: this.covered(t), diff: this.opt.diff, gold: c.gold });
        col = j.why === 'ok' ? 0x40e070 : j.why === 'covered' ? 0x9a9ab0 : 0xffd23f;
      }
      this.aim = col;
      this.marker.material.color.setHex(col);
      this.laser.material.color.setHex(col);
    }
    this.bulbs.forEach((b, i) => b.material.color.setHex((Math.floor(this.t * 4) + i) % 2 ? 0xffe066 : 0x8a5a20));
    this.renderer.render(this.scene, this.camera);
    if (this.opt.minimap) this.drawMap(this.opt.minimap);
  }

  // 위에서 본 작은 지도 (깊이 맞추기 도우미)
  drawMap(cv) {
    const g = cv.getContext('2d');
    const s = cv.width / (BOX.x1 - BOX.x0);
    const X = (x) => (x - BOX.x0) * s, Z = (z) => (z - BOX.z0) * s;
    g.fillStyle = '#5a3a8a'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#0b0f1c'; g.fillRect(X(CHUTE.x0), Z(CHUTE.z0), (CHUTE.x1 - CHUTE.x0) * s, (CHUTE.z1 - CHUTE.z0) * s);
    const bs = this.bodies().slice().sort((a, b) => a.position.y - b.position.y);
    for (const b of bs) {
      g.fillStyle = TOP[b.kind];
      g.beginPath(); g.arc(X(b.position.x), Z(b.position.z), R * s, 0, 7); g.fill();
      if (this.covered(b)) { g.fillStyle = 'rgba(10,8,24,.6)'; g.fill(); } // 덮인 볼은 어둡게 (못 듦)
      g.strokeStyle = '#16141f'; g.lineWidth = 1; g.stroke();
    }
    const c = this.claw;
    g.strokeStyle = c.gold ? '#f8d030' : '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(X(c.x), Z(c.z), CLAW_R * s, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(X(c.x) - 5, Z(c.z)); g.lineTo(X(c.x) + 5, Z(c.z)); g.moveTo(X(c.x), Z(c.z) - 5); g.lineTo(X(c.x), Z(c.z) + 5); g.stroke();
  }

  // 캔버스 크기 (내부 해상도). 넓으면 시야를 넓혀 기계가 잘리지 않게
  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1.2 ? 44 : 36;
    this.camera.updateProjectionMatrix();
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.renderer.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); });
  }
}
