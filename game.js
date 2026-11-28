'use strict';
/* =====================================================================
   OCEAN HEAT '99  —  retro PS1-style driving game
   ===================================================================== */

// ---------------------------------------------------------------- config
const CARS = [
  { id: 'cruiser', name: 'BRONCO CRUISER', desc: 'Lång 70-tals sedan med vinyltak. Tung, stabil och tål mycket stryk.', mass: 1.25, grip: 1.0, handling: 0.9, durability: 1.4 },
  { id: 'muscle', name: 'STALLION GT', desc: 'Amerikansk muskelbil med racingränder och luftintag. Brutal dragkraft.', mass: 1.1, grip: 0.95, handling: 1.0, durability: 1.1 },
  { id: 'sport', name: 'VECTRA 88', desc: 'Låg kilformad sportbil med vinge. Knivskarp styrning men ömtålig.', mass: 0.9, grip: 1.15, handling: 1.18, durability: 0.8 },
  { id: 'heli', air: 'heli', name: 'SKY RANGER', desc: 'Helikopter. SPACE stiger, SHIFT sjunker, W/S framåt/bakåt och A/D svänger. Landa var du vill.', mass: 1, grip: 1, handling: 1, durability: 1.0, top: 200, acc: .7, man: .95 },
  { id: 'seaplane', air: 'plane', name: 'PELICAN SJÖFLYG', desc: 'Sjöflygplan som startar från vattnet. Gasa över 100 km/h och håll SPACE för att lyfta.', mass: 1, grip: 1, handling: 1, durability: 0.9, top: 300, acc: .55, man: .62 },
];
const TIRES = [
  { id: 'sport', name: 'SPORT', desc: 'Bäst grepp', radius: 0.36, width: 0.32, grip: 1.0, top: 1.0, accel: 1.0 },
  { id: 'monster', name: 'MONSTER', desc: 'Kör över bilar', radius: 0.95, width: 0.75, grip: 0.74, top: 0.86, accel: 0.92 },
  { id: 'balloon', name: 'BALLONG', desc: 'Studsiga & glidiga', radius: 0.72, width: 0.85, grip: 0.52, top: 0.93, accel: 0.97 },
];
const ENGINES = [
  { id: 'r4', name: '1.8 R4', hp: 115, cyl: 4, top: 155, accel: 9, idle: 850, red: 7200, desc: '115 HK' },
  { id: 'v6', name: '3.5 V6', hp: 245, cyl: 6, top: 205, accel: 14.5, idle: 800, red: 6800, desc: '245 HK' },
  { id: 'v8', name: '5.7 V8', hp: 430, cyl: 8, top: 265, accel: 22, idle: 700, red: 6200, desc: '430 HK' },
];

const N = 10, CELL = 90, ROAD = 16, HALF = 8, LANE = 4;
const CITY = N * CELL;            // 900 m
const WATER_X = CITY + 95;        // shoreline
const PASTELS = ['#ff9ecf', '#8fe3cf', '#7fd8f0', '#fff09a', '#c9a8ff', '#ffc49a', '#a8f0a0', '#fafafa', '#f7d0e4', '#b8f4ff'];
const NEON = ['#ff3fa4', '#30e8ff', '#b04bff', '#39ff88', '#ffd23f', '#ff6a2a'];
const CARCOLS = ['#c0c0c8', '#222226', '#f0f0f0', '#8a1c1c', '#1c3a8a', '#2a6a3a', '#d8c08a', '#6a4a2a', '#3a8ac0', '#a05a90', '#e0e0d0', '#7a7a80', '#c46a2a', '#4a2a6a'];
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

// ---------------------------------------------------------------- utils
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const srand = mulberry32(1999);
const sr = (a, b) => a + srand() * (b - a);
const spick = a => a[Math.floor(srand() * a.length)];
const $ = id => document.getElementById(id);
const IS_MOBILE = /[?&]mobile=1/.test(location.search) || (window.matchMedia && matchMedia('(pointer: coarse)').matches) || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
if (IS_MOBILE) document.body.classList.add('mobile');
const touch = { steer: 0, gas: false, brake: false, up: false, down: false, web: false, shoot: false };
if (IS_MOBILE) $('ctrlBox').innerHTML = '<div><b>VÄNSTER SPAK</b> STYR</div><div><b>GAS</b> GASA</div><div><b>BROMS/BACK</b> BROMSA & BACKA</div><div><b>CAM</b> BYT KAMERA</div><div><b>II</b> PAUS</div><div style="color:#30e8ff">SPELA I LIGGANDE LÄGE</div>';

// ---------------------------------------------------------------- renderer (PS1 look)
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
let RES_H = 240;
const snapU = { value: new THREE.Vector2(160, 120) };
// vertex snapping = the classic PS1 "wobbly polygons"
function ps1(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uSnap = snapU;
    sh.vertexShader = 'uniform vec2 uSnap;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n if(gl_Position.w>0.0){ vec4 sp=gl_Position; sp.xy=floor(sp.xy/sp.w*uSnap+0.5)/uSnap*sp.w; gl_Position=sp; }');
  };
  return m;
}
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.5, 2600);
const showScene = new THREE.Scene();
const showCam = new THREE.PerspectiveCamera(40, 4 / 3, 0.1, 500);

function resize() {
  const h = RES_H, w = Math.round(h * innerWidth / innerHeight);
  renderer.setSize(w, h, false);
  snapU.value.set(w / 2, h / 2);
  for (const c of [camera, showCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
}
addEventListener('resize', resize);

const M = {
  vc: ps1(new THREE.MeshLambertMaterial({ vertexColors: true })),
  glow: ps1(new THREE.MeshBasicMaterial({ vertexColors: true })),
  lbR: new THREE.MeshBasicMaterial({ color: 0x440000 }),
  lbB: new THREE.MeshBasicMaterial({ color: 0x000044 }),
  lbOffR: new THREE.MeshBasicMaterial({ color: 0x551111 }),
  lbOffB: new THREE.MeshBasicMaterial({ color: 0x111155 }),
};

// ---------------------------------------------------------------- geometry helpers
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texFrom(c, repeat = false, mip = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = mip ? THREE.NearestMipmapLinearFilter : THREE.NearestFilter;
  t.generateMipmaps = mip;
  return t;
}
const _col = new THREE.Color();
function merge(parts) {
  let total = 0;
  const gs = parts.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g; total += g.attributes.position.count; return g; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  gs.forEach((g, i) => {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (parts[i].c === null && g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else { _col.set(parts[i].c); for (let k = 0; k < n; k++) { col[(o + k) * 3] = _col.r; col[(o + k) * 3 + 1] = _col.g; col[(o + k) * 3 + 2] = _col.b; } }
    o += n;
  });
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  bg.computeBoundingSphere();
  return bg;
}
function boxPart(arr, w, h, d, x, y, z, c, rx = 0, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  arr.push({ g, c });
}
// box from min/max corners
function boxMM(arr, x0, y0, z0, x1, y1, z1, c) { boxPart(arr, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, c); }

class QuadBuilder {
  constructor() { this.t = new Map(); }
  arr(x, z) { const k = tileKey(x, z); let a = this.t.get(k); if (!a) this.t.set(k, a = { p: [], n: [], uv: [], c: [] }); return a; }
  quad(a, b, c, d, n, uvs, col) {
    const T = [a, b, c, a, c, d], U = [uvs[0], uvs[1], uvs[2], uvs[0], uvs[2], uvs[3]], A = this.arr((a[0] + c[0]) / 2, (a[2] + c[2]) / 2);
    for (let i = 0; i < 6; i++) { A.p.push(T[i][0], T[i][1], T[i][2]); A.n.push(n[0], n[1], n[2]); A.uv.push(U[i][0], U[i][1]); A.c.push(col.r, col.g, col.b); }
  }
  // textured box walls (+roof optional)
  box(x0, y0, z0, x1, y1, z1, color, tw = 4, th = 3.5, roofColor = null) {
    const col = new THREE.Color(color);
    const v0 = y0 / th, v1 = y1 / th;
    const W = (x1 - x0) / tw, D = (z1 - z0) / tw;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[0, v0], [W, v0], [W, v1], [0, v1]], col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[0, v0], [W, v0], [W, v1], [0, v1]], col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[0, v0], [D, v0], [D, v1], [0, v1]], col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[0, v0], [D, v0], [D, v1], [0, v1]], col);
    if (roofColor) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], new THREE.Color(roofColor));
  }
  flat(x0, z0, x1, z1, y, uvs, color = '#ffffff') { // top-facing quad; uvs for (x0,z1),(x1,z1),(x1,z0),(x0,z0)
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], uvs, new THREE.Color(color));
  }
  addTo(sc, mat) {
    for (const A of this.t.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
      g.computeBoundingSphere();
      sc.add(new THREE.Mesh(g, mat));
    }
  }
}

// ---------------------------------------------------------------- collision grid
const CG = 30, colGrid = new Map();
function addCol(x0, z0, x1, z1, h = 1000) {
  const b = { x0, z0, x1, z1, h };
  for (let gx = Math.floor(x0 / CG); gx <= Math.floor(x1 / CG); gx++)
    for (let gz = Math.floor(z0 / CG); gz <= Math.floor(z1 / CG); gz++) {
      const k = gx * 10007 + gz;
      let a = colGrid.get(k); if (!a) colGrid.set(k, a = []); a.push(b);
    }
}
function pushCircle(x, z, r, y = -1e9) {
  let hit = false, nx = 0, nz = 0;
  const gx0 = Math.floor((x - r) / CG), gx1 = Math.floor((x + r) / CG), gz0 = Math.floor((z - r) / CG), gz1 = Math.floor((z + r) / CG);
  for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
    const a = colGrid.get(gx * 10007 + gz); if (!a) continue;
    for (const b of a) {
      if (b.h < y) continue;
      const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1);
      const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), p = r - d;
        x += dx / d * p; z += dz / d * p; nx += dx / d; nz += dz / d;
      } else { // centre inside box: push out the shortest way
        const l = x - b.x0, rr = b.x1 - x, t = z - b.z0, bb = b.z1 - z, m = Math.min(l, rr, t, bb);
        if (m === l) { x = b.x0 - r; nx -= 1; } else if (m === rr) { x = b.x1 + r; nx += 1; } else if (m === t) { z = b.z0 - r; nz -= 1; } else { z = b.z1 + r; nz += 1; }
      }
    }
  }
  return { x, z, hit, nx, nz };
}

// ---------------------------------------------------------------- textures
function noiseFill(g, w, h, n, a) {
  for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(Math.random() * w | 0, Math.random() * h | 0, 1, 1); }
}
function makeWindowTex() {
  const c = makeCanvas(32, 32), g = c.getContext('2d');
  g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, 32, 32);
  noiseFill(g, 32, 32, 120, .05);
  g.fillStyle = '#dcd8d0'; g.fillRect(0, 29, 32, 3);
  g.fillStyle = '#2b3d5c'; g.fillRect(6, 8, 20, 16);
  g.fillStyle = '#5b7fae'; g.fillRect(6, 8, 9, 7);
  g.fillStyle = '#e8e8e8'; g.fillRect(15, 8, 2, 16); g.fillRect(6, 23, 20, 2);
  return texFrom(c, true);
}
function makeGlassTex() {
  const c = makeCanvas(32, 32), g = c.getContext('2d');
  g.fillStyle = '#8e9aa8'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#e6f2ff'; g.fillRect(2, 3, 28, 24);
  const gr = g.createLinearGradient(0, 0, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(60,90,140,.45)');
  g.fillStyle = gr; g.fillRect(2, 3, 28, 24);
  g.fillStyle = '#9aa6b4'; g.fillRect(15, 3, 2, 24);
  return texFrom(c, true);
}
function makeRoadTex() {
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#4a4a50'; g.fillRect(0, 0, 128, 128);
  noiseFill(g, 128, 128, 2600, .09);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 5, 128); g.fillRect(123, 0, 5, 128);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(30,30,34,.35)'; g.fillRect(Math.random() * 110, Math.random() * 110, 6 + Math.random() * 18, 4 + Math.random() * 10); }
  g.fillStyle = '#e8e8e0'; g.fillRect(6, 0, 2, 128); g.fillRect(120, 0, 2, 128);
  g.fillStyle = '#e9c22a'; g.fillRect(60, 0, 2, 128); g.fillRect(66, 0, 2, 128);
  return texFrom(c, true);
}
function makeInterTex(plain = false) {
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#4a4a50'; g.fillRect(0, 0, 128, 128);
  noiseFill(g, 128, 128, 2600, .09);
  g.fillStyle = '#e8e8e0';
  if (!plain) for (let i = 18; i < 110; i += 10) { g.fillRect(i, 3, 5, 22); g.fillRect(i, 103, 5, 22); g.fillRect(3, i, 22, 5); g.fillRect(103, i, 22, 5); }
  return texFrom(c, false);
}
function makeWaterTex() {
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  g.fillStyle = '#1b97b8'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 40; i++) { g.fillStyle = Math.random() < .5 ? '#3fc0d8' : '#127a9a'; g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 4 + Math.random() * 10 | 0, 1); }
  return texFrom(c, true);
}
function makeSkyTex() {
  const c = makeCanvas(512, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#2f6cc0'); gr.addColorStop(.6, '#7fb6e6'); gr.addColorStop(1, '#cfe6ee');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#cfe6ee'; g.fillRect(0, 128, 512, 128);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 512, y = 60 + Math.random() * 60, w = 20 + Math.random() * 50;
    for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(255,255,255,${.25 + Math.random() * .3})`; g.beginPath(); g.ellipse(x + rand(-w, w) * .6, y + rand(-4, 4), w * rand(.3, .6), w * rand(.1, .2), 0, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- city
const palms = [];            // [x,z,scale,rotY,leanX,leanZ,y]
const bulbMeshes = {};
const BULB_ON = { r: '#ff2a1a', y: '#ffc21a', g: '#3aff5a' }, BULB_OFF = { r: '#3a0d0a', y: '#3a2e08', g: '#0b3312' };
const HELIPAD = [CITY + 40, CITY / 2 - 40];
let waterTex, mapCanvas;

function planBlocks() {
  for (let i = -8; i < IMAX; i++) for (let j = -4; j < 14; j++) {
    let t = 'res';
    if (cellZone(i, j) === 'city') {
      if (i === N - 1) t = 'deco';
      else if (i >= 2 && i <= 5 && j >= 3 && j <= 6) t = 'down';
      else { const r = srand(); if (r < 0.1) t = 'park'; else if (r < 0.16) t = 'lot'; }
    } else if (i === N - 1) t = 'deco';
    else { const r = srand(); t = r < .08 ? 'park' : r < .17 ? 'shop' : 'house'; }
    const b = { type: t, i, j }; BLK.set(i * 1000 + j, b); URBAN_CELLS.push(b);
  }
  for (const [i, j] of [[N - 2, 2], [1, 8], [6, 5], [-5, 3], [3, -3], [-3, 11]]) blockAt(i, j).type = 'park';
  for (const b of BLK.values()) if (b.type === 'house') b.houses = planHouses(b.i, b.j);
}
const lotRect = (i, j) => [i * CELL + HALF + 4, j * CELL + HALF + 4, (i + 1) * CELL - HALF - 4, (j + 1) * CELL - HALF - 4];

function paintGround() {
  const S = 2048, k = S / GS;
  const c = makeCanvas(S, S), g = c.getContext('2d');
  const X = v => (v - GX0) * k, Z = v => (v - GZ0) * k;
  g.fillStyle = '#6a9a40'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#bdb6a6'; g.fillRect(X(UX0 - HALF - 6), Z(UZ0 - HALF - 6), (CITY - UX0 + 2 * HALF + 12) * k, (UZ1 - UZ0 + 2 * HALF + 12) * k);
  const gr = g.createLinearGradient(X(CITY + HALF + 6), 0, X(WATER_X), 0);
  gr.addColorStop(0, '#efe0ad'); gr.addColorStop(.85, '#e6d29a'); gr.addColorStop(1, '#c9b27a');
  g.fillStyle = gr; g.fillRect(X(CITY + HALF + 6), 0, (WATER_X - CITY - HALF - 6) * k, S);
  g.fillStyle = '#c9a77a'; g.fillRect(X(CITY + HALF + 6), 0, 4 * k, S);
  g.fillStyle = '#1b8fb0'; g.fillRect(X(WATER_X), 0, S, S);
  for (const b of BLK.values()) {
    const [x0, z0, x1, z1] = lotRect(b.i, b.j), t = b.type, W = (x1 - x0) * k, D = (z1 - z0) * k;
    if (t === 'park') {
      g.fillStyle = '#5c9440'; g.fillRect(X(x0), Z(z0), W, D);
      g.fillStyle = '#d8cfb0'; g.fillRect(X((x0 + x1) / 2 - 2), Z(z0), 4 * k, D); g.fillRect(X(x0), Z((z0 + z1) / 2 - 2), W, 4 * k);
    } else if (t === 'lot' || t === 'shop') {
      g.fillStyle = '#56575c'; g.fillRect(X(x0), Z(z0), W, D);
      g.fillStyle = '#ddd';
      for (let x = x0 + 3; x < x1 - 2; x += 3.2) { g.fillRect(X(x), Z(z0 + (t === 'shop' ? 26 : 4)), 1, 6 * k); g.fillRect(X(x), Z(z1 - 10), 1, 6 * k); }
    } else if (t === 'house') {
      g.fillStyle = '#6c9c46'; g.fillRect(X(x0), Z(z0), W, D); paintHouses(g, X, Z, k, b);
    } else {
      g.fillStyle = t === 'down' ? '#9b9b98' : t === 'deco' ? '#d4c9b0' : '#aaa497'; g.fillRect(X(x0), Z(z0), W, D);
    }
  }
  g.fillStyle = '#9a9a96'; g.beginPath(); g.arc(X(HELIPAD[0]), Z(HELIPAD[1]), 7 * k, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.fillRect(X(HELIPAD[0] - 2.5), Z(HELIPAD[1] - 3), 1.2 * k, 6 * k); g.fillRect(X(HELIPAD[0] + 1.3), Z(HELIPAD[1] - 3), 1.2 * k, 6 * k); g.fillRect(X(HELIPAD[0] - 2.5), Z(HELIPAD[1] - .6), 5 * k, 1.2 * k);
  noiseFill(g, S, S, 90000, .07);
  return c;
}

function buildCity() {
  planBlocks();
  // ----- sky / lights / fog
  const fogCol = new THREE.Color('#bfdbe6');
  scene.background = fogCol;
  scene.fog = new THREE.Fog(fogCol, 70, 340);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 0.62));
  const sun = new THREE.DirectionalLight(0xfff0d8, 0.62); sun.position.set(0.6, 1, 0.35); scene.add(sun);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 16, 10), new THREE.MeshBasicMaterial({ map: makeSkyTex(), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -1; scene.add(sky); scene.userData.sky = sky;

  // ----- ground: painted urban canvas + terrain for the rest of the land
  const gtex = texFrom(paintGround(), false, true);
  const gw = WATER_X - GX0, gg = new THREE.PlaneGeometry(gw, GS), guv = gg.attributes.uv;
  for (let i = 0; i < guv.count; i++) guv.setX(i, guv.getX(i) * gw / GS);
  const ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ map: gtex }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(GX0 + gw / 2, 0, GZ0 + GS / 2); scene.add(ground);
  buildTerrain();
  waterTex = makeWaterTex(); waterTex.repeat.set(220, 220);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4400, 4400), new THREE.MeshLambertMaterial({ map: waterTex, transparent: true, opacity: .64, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  water.rotation.x = -Math.PI / 2; water.position.set(WATER_X + 2200, 0.06, (WZ0 + WZ1) / 2); scene.add(water);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(3, WZ1 - WZ0 + 200), new THREE.MeshBasicMaterial({ color: '#e8fbff', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(WATER_X + 1, 0.08, (WZ0 + WZ1) / 2); scene.add(foam);

  // ----- roads
  const rq = new QuadBuilder(), iq = new QuadBuilder(), pq = new QuadBuilder();
  for (let i = IMIN; i <= IMAX; i++) for (let j = JMIN; j <= JMAX; j++) {
    if (hasH(i, j)) { const s0 = i * CELL + HALF, s1 = (i + 1) * CELL - HALF, L = (s1 - s0) / 16, c = j * CELL; rq.flat(s0, c - HALF, s1, c + HALF, 0.05, [[1, 0], [1, L], [0, L], [0, 0]]); }
    if (hasV(i, j)) { const s0 = j * CELL + HALF, s1 = (j + 1) * CELL - HALF, L = (s1 - s0) / 16, c = i * CELL; rq.flat(c - HALF, s0, c + HALF, s1, 0.05, [[0, L], [1, L], [1, 0], [0, 0]]); }
    if (nodeDeg(i, j) > 0) (isLit(i, j) ? iq : pq).flat(i * CELL - HALF, j * CELL - HALF, i * CELL + HALF, j * CELL + HALF, 0.05, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  const roadMat = new THREE.MeshLambertMaterial({ map: makeRoadTex(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  rq.addTo(scene, roadMat);
  iq.addTo(scene, new THREE.MeshLambertMaterial({ map: makeInterTex(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
  pq.addTo(scene, new THREE.MeshLambertMaterial({ map: makeInterTex(true), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));

  // ----- buildings
  const WA = new QuadBuilder(), WB = new QuadBuilder();
  const P = [], GL = [];
  const tlBulbs = { 0: { r: [], y: [], g: [] }, 1: { r: [], y: [], g: [] } };

  const building = (q, x0, z0, x1, z1, h, col, roof = '#6a6560') => { q.box(x0, 0, z0, x1, h, z1, col, 4, 3.5, roof); addCol(x0, z0, x1, z1, h); };
  const parapet = (x0, z0, x1, z1, h, c) => { boxMM(P, x0 - .2, h, z0 - .2, x1 + .2, h + .7, z0 + .3, c); boxMM(P, x0 - .2, h, z1 - .3, x1 + .2, h + .7, z1 + .2, c); boxMM(P, x0 - .2, h, z0, x0 + .3, h + .7, z1, c); boxMM(P, x1 - .3, h, z0, x1 + .2, h + .7, z1, c); };

  function decoHotel(x0, z0, x1, z1, h) {
    const col = spick(PASTELS), trim = '#fbfbf6', neon = spick(NEON);
    building(WA, x0, z0, x1, z1, h, col, '#d8d0c0');
    for (let y = 3.4; y < h - 1; y += 3.5) boxMM(P, x0 - .5, y, z0 - .5, x1 + .5, y + .25, z1 + .5, trim);
    const zc = (z0 + z1) / 2, tw = Math.min(6, (z1 - z0) * .3);
    WA.box(x0 + 3, h, zc - tw, x1 - 2, h + 4, zc + tw, col, 4, 3.5, '#d8d0c0');
    boxMM(P, x1, 2, zc - .6, x1 + 1.3, h + 7, zc + .6, trim);
    boxMM(GL, x1 + 1.3, 2.5, zc - .7, x1 + 1.45, h + 6.5, zc - .45, neon);
    boxMM(GL, x1 + 1.3, 2.5, zc + .45, x1 + 1.45, h + 6.5, zc + .7, neon);
    boxMM(GL, x1 + .05, h - 1.1, z0 + .6, x1 + .2, h - .8, z1 - .6, neon);
    boxMM(GL, x1 + .05, 3.0, z0 + .6, x1 + .2, 3.25, z1 - .6, spick(NEON));
    boxMM(P, x1, 3.3, z0 + 1, x1 + 2.4, 3.55, z1 - 1, spick(NEON));
    addCol(x1, zc - .7, x1 + 1.5, zc + .7, h + 7);
  }
  function tower(x0, z0, x1, z1, h) {
    const col = spick(['#9ec4e8', '#8fd6d0', '#b8c4d0', '#d8b890', '#a0a8c8', '#c8e0f0']);
    if (srand() < .5) { building(WA, x0 - 3, z0 - 3, x1 + 3, z1 + 3, 8, '#e0dcd2', '#77736c'); }
    building(WB, x0, z0, x1, z1, h, col, '#5a5c62');
    if (srand() < .6) { WB.box(x0 + 3, h, z0 + 3, x1 - 3, h + h * .15, z1 - 3, col, 4, 3.5, '#5a5c62'); h *= 1.15; addCol(x0 + 3, z0 + 3, x1 - 3, z1 - 3, h); }
    if (srand() < .5) { boxMM(P, (x0 + x1) / 2 - .3, h, (z0 + z1) / 2 - .3, (x0 + x1) / 2 + .3, h + 12, (z0 + z1) / 2 + .3, '#888'); boxMM(GL, (x0 + x1) / 2 - .5, h + 12, (z0 + z1) / 2 - .5, (x0 + x1) / 2 + .5, h + 13, (z0 + z1) / 2 + .5, '#ff2020'); }
    else parapet(x0, z0, x1, z1, h, '#77777a');
  }
  function lowrise(x0, z0, x1, z1, h) {
    const col = srand() < .55 ? spick(PASTELS) : spick(['#e8e0d0', '#f2ecdc', '#d8cbb0', '#ffffff', '#c8bca8']);
    building(WA, x0, z0, x1, z1, h, col, '#8a847a');
    parapet(x0, z0, x1, z1, h, '#e8e4dc');
    for (let i = 0; i < 2; i++) if (srand() < .7) { const ax = sr(x0 + 2, x1 - 4), az = sr(z0 + 2, z1 - 4); boxMM(P, ax, h, az, ax + 2, h + 1.2, az + 1.6, '#a8a8a8'); }
    if (srand() < .5) { const c = spick(NEON); boxMM(P, x0 - 1.8, 3, z0, x0, 3.25, z1, c); boxMM(P, x1, 3, z0, x1 + 1.8, 3.25, z1, c); }
  }
  function addPalm(x, z, s = 1, y = 0) { palms.push([x, z, s * sr(.85, 1.2), sr(0, 6.28), sr(-.12, .12), sr(-.12, .12), y]); addCol(x - .4, z - .4, x + .4, z + .4, 8 * s); }
  const ctx = { P, GL, WA, WB, building, lowrise, addPalm };
  const nearPad = (x, z) => Math.hypot(x - HELIPAD[0], z - HELIPAD[1]) < 14;

  for (const b of BLK.values()) {
    const [x0, z0, x1, z1] = lotRect(b.i, b.j), t = b.type;
    if (t === 'deco') {
      const n = srand() < .5 ? 2 : 3, step = (z1 - z0) / n;
      for (let k = 0; k < n; k++) decoHotel(x0 + sr(6, 20), z0 + k * step + 1.5, x1 - 3, z0 + (k + 1) * step - 1.5, sr(11, 24));
    } else if (t === 'down') {
      if (srand() < .4) tower(x0 + 8, z0 + 8, x1 - 8, z1 - 8, sr(70, 120));
      else if (srand() < .5) { const m = (x0 + x1) / 2; tower(x0 + 4, z0 + 6, m - 4, z1 - 6, sr(35, 95)); tower(m + 4, z0 + 6, x1 - 4, z1 - 6, sr(35, 95)); }
      else { const m = (z0 + z1) / 2; tower(x0 + 6, z0 + 4, x1 - 6, m - 4, sr(35, 95)); tower(x0 + 6, m + 4, x1 - 6, z1 - 4, sr(35, 95)); }
    } else if (t === 'res') {
      const mx = sr(x0 + 24, x1 - 24), mz = sr(z0 + 24, z1 - 24);
      const subs = [[x0, z0, mx, mz], [mx, z0, x1, mz], [x0, mz, mx, z1], [mx, mz, x1, z1]];
      for (const [a, b2, c, d] of subs) if (srand() < .85) lowrise(a + sr(1, 3), b2 + sr(1, 3), c - sr(1, 3), d - sr(1, 3), sr(6, 17));
    } else if (t === 'park') {
      for (let k = 0; k < 12; k++) { const px = sr(x0 + 3, x1 - 3), pz = sr(z0 + 3, z1 - 3); if (Math.abs(px - (x0 + x1) / 2) > 4 && Math.abs(pz - (z0 + z1) / 2) > 4) { if (cellZone(b.i, b.j) === 'sub' && srand() < .5) { TREES.leafy.push([px, 0, pz, sr(0, 6.28), sr(.8, 1.3)]); addCol(px - .35, pz - .35, px + .35, pz + .35, 8); } else addPalm(px, pz); } }
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      boxPart(P, 7, .8, 7, cx, .4, cz, '#e8e0d0'); boxPart(P, 6, .1, 6, cx, .82, cz, '#3ab0d0'); boxPart(P, .8, 2.4, .8, cx, 1.2, cz, '#f0ece0');
      addCol(cx - 3.5, cz - 3.5, cx + 3.5, cz + 3.5, 2.4);
    } else if (t === 'lot') {
      for (let k = 0; k < 5; k++) {
        const px = sr(x0 + 4, x1 - 4), pz = srand() < .5 ? z0 + 7 : z1 - 7;
        const pc = buildCar(spick(['cruiser', 'muscle', 'van', 'sport']), TIRES[0], spick(CARCOLS));
        pc.root.position.set(px, 0, pz); pc.root.rotation.y = srand() < .5 ? 0 : Math.PI; scene.add(pc.root);
        addCol(px - 1.1, pz - 2.5, px + 1.1, pz + 2.5, 1.6);
      }
    } else if (t === 'house') buildHouses(ctx, b.i, b.j, b);
    else if (t === 'shop') buildShop(ctx, b.i, b.j);
  }
  // ----- sidewalk palms
  for (let i = IMIN; i <= IMAX; i++) for (let j = JMIN; j <= JMAX; j++) {
    if (hasH(i, j) && srand() < .3) { const sides = [-1, 1].filter(s => urbanCell(i, s < 0 ? j - 1 : j)); if (sides.length) { const side = spick(sides); for (let s = i * CELL + HALF + 8; s < (i + 1) * CELL - HALF - 6; s += 16) addPalm(s, j * CELL + side * (HALF + 2)); } }
    if (hasV(i, j) && srand() < .3) { const sides = [-1, 1].filter(s => urbanCell(s < 0 ? i - 1 : i, j)); if (sides.length) { const side = spick(sides); for (let s = j * CELL + HALF + 8; s < (j + 1) * CELL - HALF - 6; s += 16) addPalm(i * CELL + side * (HALF + 2), s); } }
  }
  // ----- beach: palm row, lifeguard towers, umbrellas, helipad
  for (let z = WZ0 + 10; z < WZ1 - 10; z += 14) if (!nearPad(CITY + HALF + 9, z)) addPalm(CITY + HALF + 9, z + sr(-2, 2), 1.15);
  for (let k = 0; k < 110; k++) { const x = sr(CITY + HALF + 18, WATER_X - 30), z = sr(WZ0 + 20, WZ1 - 20); if (!nearPad(x, z)) addPalm(x, z); }
  for (let z = -840; z < WZ1 - 60; z += 150) {
    const x = WATER_X - 24, c = spick(PASTELS), r = spick(NEON);
    for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) boxPart(P, .2, 2.2, .2, x + dx, 1.1, z + dz, '#e8e8e8');
    boxMM(P, x - 1.6, 2.2, z - 1.6, x + 1.6, 4.2, z + 1.6, c);
    boxMM(P, x - 2, 4.2, z - 2, x + 2, 4.5, z + 2, r);
    boxMM(P, x - 2.4, 2.1, z - 1.8, x + 2.4, 2.3, z + 1.8, '#d0c0a0');
    boxPart(P, 1.2, .15, 4, x - 1.6, 1.1, z, '#d0c0a0', 0.5, Math.PI / 2);
    addCol(x - 2, z - 2, x + 2, z + 2, 4.5);
  }
  for (let k = 0; k < 75; k++) {
    const x = sr(CITY + HALF + 20, WATER_X - 8), z = sr(-250, CITY + 250), c = spick(NEON);
    if (nearPad(x, z)) continue;
    const cone = new THREE.ConeGeometry(1.7, .7, 8); cone.translate(x, 2.4, z); P.push({ g: cone, c });
    boxPart(P, .1, 2.4, .1, x, 1.2, z, '#eeeeee');
    boxPart(P, 1, .04, 2, x + 1.3, .05, z, spick(PASTELS));
    BEACH_SPOTS.push([x + 1.3, z, 0]);
  }
  for (let k = 0; k < 50; k++) {
    const x = sr(CITY + HALF + 18, WATER_X - 6), z = sr(-250, CITY + 250), h = sr(0, 6.28);
    if (nearPad(x, z)) continue;
    boxPart(P, 1, .04, 2, x, .05, z, spick(PASTELS), 0, h);
    BEACH_SPOTS.push([x, z, h]);
  }
  { const [hx, hz] = HELIPAD; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; boxPart(GL, .3, .12, .3, hx + Math.cos(a) * 7.3, .1, hz + Math.sin(a) * 7.3, k % 2 ? '#ffe14a' : '#30ff60'); } }
  // ----- world borders
  addCol(WX0 - 400, WZ0 - 600, WX0, WZ1 + 600, 99999);
  addCol(WX0 - 400, WZ0 - 600, WATER_X + 1000, WZ0, 99999);
  addCol(WX0 - 400, WZ1, WATER_X + 1000, WZ1 + 600, 99999);
  addCol(WATER_X + 680, WZ0 - 600, WATER_X + 1000, WZ1 + 600, 99999);

  // ----- traffic lights
  for (const [i, j] of NODES) {
    if (!isLit(i, j)) continue;
    for (const s of [1, -1]) {
      const px = i * CELL + s * (HALF + 1.4), pz = j * CELL + s * (HALF + 1.4);
      boxPart(P, .25, 5.4, .25, px, 2.7, pz, '#3a3a3a');
      boxPart(P, .6, 1.25, .6, px, 4.85, pz, '#1d1d1d');
      addCol(px - .3, pz - .3, px + .3, pz + .3, 5.5);
      const ys = { r: 5.25, y: 4.85, g: 4.45 };
      for (const k of ['r', 'y', 'g']) {
        boxPart(tlBulbs[0][k], .06, .28, .28, px + .32, ys[k], pz, '#fff');
        boxPart(tlBulbs[0][k], .06, .28, .28, px - .32, ys[k], pz, '#fff');
        boxPart(tlBulbs[1][k], .28, .28, .06, px, ys[k], pz + .32, '#fff');
        boxPart(tlBulbs[1][k], .28, .28, .06, px, ys[k], pz - .32, '#fff');
      }
    }
  }
  for (const ax of [0, 1]) for (const k of ['r', 'y', 'g']) {
    const mat = ps1(new THREE.MeshBasicMaterial({ color: BULB_OFF[k] }));
    mergeTiled(tlBulbs[ax][k], mat); bulbMeshes[ax + k] = mat;
  }

  buildFarms(ctx);
  plantForests();
  buildSeaStatic(P, addPalm);

  // ----- finalize meshes (tiled so far-away parts are culled)
  WA.addTo(scene, ps1(new THREE.MeshLambertMaterial({ map: makeWindowTex(), vertexColors: true })));
  WB.addTo(scene, ps1(new THREE.MeshLambertMaterial({ map: makeGlassTex(), vertexColors: true })));
  mergeTiled(P, M.vc);
  mergeTiled(GL, M.glow);

  // ----- palms & trees (instanced per tile)
  const fp = [];
  { const tg = new THREE.CylinderGeometry(.16, .28, 7.2, 5); tg.translate(0, 3.6, 0); fp.push({ g: tg, c: '#8d6c48' }); }
  for (let k = 0; k < 8; k++) {
    const g = new THREE.BoxGeometry(.8, .06, 3.4); g.translate(0, 0, 1.7); g.rotateX(.5 + (k % 2) * .15); g.rotateY(k / 8 * Math.PI * 2); g.translate(0, 7.1, 0);
    fp.push({ g, c: k % 2 ? '#3f8f2e' : '#2b6e22' });
  }
  for (let k = 0; k < 3; k++) boxPart(fp, .32, .32, .32, Math.cos(k * 2.1) * .3, 6.8, Math.sin(k * 2.1) * .3, '#6a4a1a');
  instTiled(merge(fp), M.vc, palms.map(p => [p[0], p[6] || 0, p[1], p[3], p[2], p[4], p[5]]));
  buildTreeMeshes();

  mapCanvas = buildMapCanvas();
  buildSeaDynamic();
  buildLife();
  buildFauna();
  buildPoliceHeli();
}

// ---------------------------------------------------------------- traffic lights
let lightT = 0;
const LCYC = 24;
function lightState(axis) {
  const t = lightT % LCYC;
  if (axis === 0) return t < 9 ? 'g' : t < 11.5 ? 'y' : 'r';
  return t < 12 ? 'r' : t < 21 ? 'g' : t < 23.5 ? 'y' : 'r';
}
function updateBulbs() {
  for (const ax of [0, 1]) { const s = lightState(ax); for (const k of ['r', 'y', 'g']) bulbMeshes[ax + k].color.set(s === k ? BULB_ON[k] : BULB_OFF[k]); }
}

// ---------------------------------------------------------------- car models
const wheelGeoCache = {};
function wheelGeo(t) {
  if (wheelGeoCache[t.id]) return wheelGeoCache[t.id];
  const parts = [], r = t.radius, w = t.width;
  const cyl = (rad, wid, seg, c) => { const g = new THREE.CylinderGeometry(rad, rad, wid, seg); g.rotateZ(Math.PI / 2); parts.push({ g, c }); };
  if (t.id === 'sport') {
    cyl(r, w, 12, '#161616'); cyl(r * .62, w + .04, 8, '#cfcfd6'); cyl(r * .22, w + .08, 6, '#555');
    for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(w + .06, r * .9, .05); g.rotateX(k / 5 * Math.PI); parts.push({ g, c: '#9a9aa2' }); }
  } else if (t.id === 'monster') {
    cyl(r, w, 14, '#1a1a1a');
    for (let k = 0; k < 16; k++) { const g = new THREE.BoxGeometry(w + .06, .18, .32); g.translate(0, r, 0); g.rotateX(k / 16 * Math.PI * 2); parts.push({ g, c: '#2a2a2a' }); }
    cyl(r * .52, w + .06, 10, '#e0b820'); cyl(r * .2, w + .12, 6, '#c02020');
  } else {
    const g = new THREE.SphereGeometry(1, 12, 10); g.scale(w / 2, r, r); parts.push({ g, c: '#2d2d34' });
    for (const s of [-1, 1]) { const tg = new THREE.TorusGeometry(r * .8, .05, 4, 14); tg.rotateY(Math.PI / 2); tg.translate(s * w * .3, 0, 0); parts.push({ g: tg, c: '#f4f4f4' }); }
    cyl(r * .36, w * 1.02, 10, '#ff4aa0');
  }
  return (wheelGeoCache[t.id] = merge(parts));
}

function bodyParts(type, col) {
  const P = [], G = [];
  const B = (w, h, d, x, y, z, c, rx = 0) => boxPart(P, w, h, d, x, y, z, c, rx);
  const GLB = (w, h, d, x, y, z, c) => boxPart(G, w, h, d, x, y, z, c);
  const glass = '#1d2b3a', chrome = '#c9c9cf', black = '#141414';
  let L, W, roof;
  if (type === 'cruiser' || type === 'police' || type === 'taxi') {
    L = 5.0; W = 2.0; roof = 1.21;
    B(W, .62, L, 0, .31, 0, col);
    if (type === 'police') B(W + .02, .36, 2.1, 0, .36, -.1, '#f2f2f2');
    B(W + .03, .06, L * .92, 0, .5, 0, chrome);
    B(W * .86, .52, 2.5, 0, .88, -.25, glass);
    B(W * .88, .08, 2.3, 0, 1.17, -.25, type === 'cruiser' ? '#2a211c' : type === 'police' ? '#f2f2f2' : col);
    B(W + .06, .2, .2, 0, .24, L / 2, chrome); B(W + .06, .2, .2, 0, .24, -L / 2, chrome);
    B(W * .55, .22, .06, 0, .42, L / 2 + .01, black);
    for (const s of [-1, 1]) { GLB(.34, .18, .06, s * .68, .42, L / 2 + .02, '#fffbe0'); GLB(.42, .16, .06, s * .66, .44, -L / 2 - .02, '#ff2a2a'); }
    if (type === 'taxi') { B(.7, .25, .35, 0, 1.33, -.25, '#ffe14a'); GLB(.6, .15, .36, 0, 1.33, -.25, '#fff6a0'); }
  } else if (type === 'muscle') {
    L = 4.7; W = 1.95; roof = 1.12;
    B(W, .6, L, 0, .3, 0, col);
    B(W * .82, .46, 1.9, 0, .83, -.45, glass);
    B(W * .84, .07, 1.6, 0, 1.08, -.5, col);
    B(.6, .16, .9, 0, .68, 1.2, black);
    for (const s of [-1, 1]) { B(.22, .02, L * .98, s * .2, .605, 0, '#f4f4f4'); B(.22, .02, 1.6, s * .2, 1.12, -.5, '#f4f4f4'); }
    B(W * .95, .08, .3, 0, .66, -L / 2 + .2, col);
    B(W + .04, .18, .18, 0, .22, L / 2, chrome); B(W + .04, .18, .18, 0, .22, -L / 2, chrome);
    B(W * .6, .24, .06, 0, .4, L / 2 + .01, black);
    for (const s of [-1, 1]) { GLB(.3, .26, .06, s * .62, .4, L / 2 + .02, '#fffbe0'); GLB(.6, .14, .06, s * .5, .45, -L / 2 - .02, '#ff2a2a'); B(.12, .12, .5, s * .5, .1, -L / 2 - .1, '#777'); }
  } else if (type === 'sport') {
    L = 4.4; W = 1.9; roof = .88;
    B(W, .45, L, 0, .225, 0, col);
    B(W * .98, .12, 1.7, 0, .47, 1.25, col, .12);
    B(W * .8, .4, 1.7, 0, .63, -.35, glass);
    B(W * .82, .06, 1.1, 0, .85, -.45, col);
    B(W * .9, .1, 1.2, 0, .5, -1.5, col);
    B(W * .98, .06, .42, 0, 1.0, -L / 2 + .25, col);
    for (const s of [-1, 1]) { B(.08, .4, .12, s * .6, .75, -L / 2 + .3, black); B(.04, .18, .7, s * (W / 2 + .01), .3, -.6, black); GLB(.5, .08, .05, s * .6, .38, L / 2 + .02, '#fffbe0'); }
    GLB(W * .9, .1, .05, 0, .36, -L / 2 - .02, '#ff2a2a');
    B(W, .08, .12, 0, .06, L / 2, black);
  } else { // van
    L = 4.9; W = 2.05; roof = 1.7;
    B(W, 1.5, L - 1.0, 0, .95, -.5, col);
    B(W, .7, 1.0, 0, .55, L / 2 - .5, col);
    B(W * .94, .6, .08, 0, 1.15, L / 2 - 1.0 + .04, glass);
    B(W + .02, .45, 1.2, 0, 1.35, .6, glass);
    B(W * .7, .06, L - 1.4, 0, 1.73, -.5, '#aaa');
    B(W + .04, .2, .18, 0, .22, L / 2, '#333'); B(W + .04, .2, .18, 0, .22, -L / 2, '#333');
    for (const s of [-1, 1]) { GLB(.32, .2, .06, s * .7, .55, L / 2 + .02, '#fffbe0'); GLB(.2, .4, .06, s * .85, .7, -L / 2 - .02, '#ff2a2a'); }
  }
  return { P, G, L, W, roof };
}

function buildCar(type, tire, color) {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const { P, G, L, W, roof } = bodyParts(type, color);
  const mon = tire.id === 'monster';
  const lift = mon ? .55 : tire.id === 'balloon' ? .15 : 0;
  const axleY = tire.radius;
  const bodyBase = Math.max(.2, axleY - .12) + lift;
  const zW = L / 2 - .95 + (mon ? .15 : 0);
  const xW = tire.id === 'sport' ? W / 2 - .18 : W / 2 + tire.width * .25;
  if (mon) {
    const dy = axleY - bodyBase;
    boxPart(P, W * .6, .25, L * .75, 0, -.12, 0, '#333');
    for (const sz of [-1, 1]) {
      boxPart(P, xW * 2, .14, .14, 0, dy, sz * zW, '#444');
      for (const sx of [-1, 1]) boxPart(P, .16, -dy + .1, .16, sx * (W / 2 - .3), dy / 2, sz * zW + .3, '#e8c020');
    }
  }
  const body = new THREE.Mesh(merge(P), M.vc); body.position.y = bodyBase; tilt.add(body);
  const glow = new THREE.Mesh(merge(G), M.glow); glow.position.y = bodyBase; tilt.add(glow);
  const wheels = [];
  const wg = wheelGeo(tire);
  for (const sz of [1, -1]) for (const sx of [1, -1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * xW, axleY, sz * zW);
    const m = new THREE.Mesh(wg, M.vc); pivot.add(m); root.add(pivot);
    wheels.push({ pivot, mesh: m, front: sz > 0, sx, sz });
  }
  let lightbar = null;
  if (type === 'police') {
    const r = new THREE.Mesh(new THREE.BoxGeometry(.55, .16, .3), M.lbOffR); r.position.set(-.33, bodyBase + roof + .1, -.25);
    const b = new THREE.Mesh(new THREE.BoxGeometry(.55, .16, .3), M.lbOffB); b.position.set(.33, bodyBase + roof + .1, -.25);
    tilt.add(r, b); lightbar = { r, b };
  }
  return { root, tilt, body, glow, wheels, L, W, axleY, tire, xW, zW, lightbar };
}

// ---------------------------------------------------------------- audio
const AudioSys = {
  ctx: null, master: null, muted: false,
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain(); this.master.gain.value = .55;
    const comp = this.ctx.createDynamicsCompressor(); this.uwF = this.ctx.createBiquadFilter(); this.uwF.type = 'lowpass'; this.uwF.frequency.value = 20000; this.master.connect(this.uwF); this.uwF.connect(comp); comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = b;
    this.makeScreech(); this.makeSiren(); this.traffic = this.makeEngine(6, .5);
  },
  gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; },
  noise() { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; return s; },
  shaper(k) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } const s = this.ctx.createWaveShaper(); s.curve = c; return s; },
  makeEngine(cyl, vol = 1) {
    const c = this.ctx, out = this.gain(0);
    const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 700; filt.Q.value = 3;
    const am = this.gain(.55), sh = this.shaper(cyl === 8 ? 9 : cyl === 6 ? 6 : 4);
    const o1 = c.createOscillator(); o1.type = 'sawtooth';
    const o2 = c.createOscillator(); o2.type = 'square';
    const o3 = c.createOscillator(); o3.type = 'sawtooth';
    o1.connect(this.gain(.5)).connect(am); o2.connect(this.gain(.32)).connect(am); o3.connect(this.gain(.22)).connect(am);
    const lfo = c.createOscillator(); lfo.type = cyl === 8 ? 'square' : 'triangle'; lfo.connect(this.gain(cyl === 8 ? .45 : .3)).connect(am.gain);
    const n = this.noise(), nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 180; nf.Q.value = .7;
    const ng = this.gain(.25); n.connect(nf).connect(ng).connect(filt);
    am.connect(sh).connect(filt).connect(out).connect(this.master);
    [o1, o2, o3, lfo, n].forEach(o => o.start());
    return {
      update(rpm, load) {
        const t = c.currentTime, f = rpm / 60 * cyl / 2;
        o1.frequency.setTargetAtTime(f, t, .03); o2.frequency.setTargetAtTime(f * .5, t, .03); o3.frequency.setTargetAtTime(f * 1.007, t, .03);
        lfo.frequency.setTargetAtTime(rpm / 60, t, .03);
        filt.frequency.setTargetAtTime(260 + load * 1400 + rpm * .22, t, .05);
        out.gain.setTargetAtTime(vol * .55 * (.2 + load * .2), t, .05); // all engines a bit quieter
        ng.gain.setTargetAtTime(.15 + load * .35, t, .05);
      },
      setVol(v) { out.gain.setTargetAtTime(v, c.currentTime, .05); },
      stop() { out.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => { [o1, o2, o3, lfo, n].forEach(o => { try { o.stop(); } catch (e) { } }); out.disconnect(); }, 400); },
    };
  },
  makeScreech() {
    const c = this.ctx, n = this.noise(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 5;
    const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2600; f2.Q.value = 8;
    this.scrG = this.gain(0); n.connect(f).connect(this.scrG); n.connect(f2).connect(this.scrG); this.scrG.connect(this.master); n.start();
  },
  makeSiren() {
    const c = this.ctx; this.sirO = c.createOscillator(); this.sirO.type = 'square';
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    this.sirG = this.gain(0); this.sirO.connect(f).connect(this.sirG).connect(this.master); this.sirO.start();
  },
  crash(intensity) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, v = clamp(intensity / 20, .15, 1);
    const n = this.noise(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + v * 1500;
    const g = this.gain(v * .9); g.gain.setTargetAtTime(0, t + .05, .12);
    n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + .7);
    const o = c.createOscillator(); o.frequency.value = 70; o.frequency.setTargetAtTime(35, t, .1);
    const og = this.gain(v * .8); og.gain.setTargetAtTime(0, t + .02, .1); o.connect(og).connect(this.master); o.start(t); o.stop(t + .5);
    if (v > .4) { const n2 = this.noise(), f2 = c.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 5000; const g2 = this.gain(v * .35); g2.gain.setTargetAtTime(0, t + .1, .15); n2.connect(f2).connect(g2).connect(this.master); n2.start(t + .03); n2.stop(t + .8); }
  },
  horn(vol = .3) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, g = this.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.setValueAtTime(vol, t + .32); g.gain.linearRampToValueAtTime(0, t + .38);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; g.connect(f).connect(this.master);
    for (const fr of [370, 466]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = fr; o.connect(g); o.start(t); o.stop(t + .4); }
  },
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : .55; },
};

// ---------------------------------------------------------------- skid marks & smoke
const SKID_MAX = 900;
const skidPos = new Float32Array(SKID_MAX * 18);
const skidGeo = new THREE.BufferGeometry(); skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPos, 3)); skidGeo.setDrawRange(0, 0);
const skidMesh = new THREE.Mesh(skidGeo, new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
skidMesh.frustumCulled = false; scene.add(skidMesh);
let skidIdx = 0, skidCount = 0;
function addSkid(x1, z1, x2, z2, w) {
  const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz); if (l < .05 || l > 4) return;
  const nx = -dz / l * w / 2, nz = dx / l * w / 2, y = .05, o = skidIdx * 18;
  const v = [x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz, x2 - nx, y, z2 - nz, x1 + nx, y, z1 + nz, x2 - nx, y, z2 - nz, x2 + nx, y, z2 + nz];
  skidPos.set(v, o); skidIdx = (skidIdx + 1) % SKID_MAX; skidCount = Math.min(SKID_MAX, skidCount + 1);
  skidGeo.setDrawRange(0, skidCount * 6); skidGeo.attributes.position.needsUpdate = true;
}
const smoke = [];
for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .6), new THREE.MeshBasicMaterial({ color: 0x555555, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); smoke.push({ m, life: 0 }); }
let smokeIdx = 0;
function emitSmoke(x, y, z, dark) {
  const s = smoke[smokeIdx = (smokeIdx + 1) % smoke.length];
  s.life = 1; s.m.visible = true; s.m.position.set(x + rand(-.3, .3), y, z + rand(-.3, .3)); s.m.material.color.set(dark ? 0x2a2a2a : 0x8a8a8a); s.m.scale.setScalar(.6);
}
function updateSmoke(dt) {
  for (const s of smoke) { if (s.life <= 0) continue; s.life -= dt * .8; s.m.position.y += dt * 2.2; s.m.scale.multiplyScalar(1 + dt * 1.2); s.m.rotation.y += dt; s.m.material.opacity = Math.max(0, s.life * .6); if (s.life <= 0) s.m.visible = false; }
}

// ---------------------------------------------------------------- vehicle physics
function surfaceAt(x, z) {
  if (x > CITY + HALF + 6) return 'sand';
  const ix = Math.round(x / CELL), iz = Math.round(z / CELL), dx = Math.abs(x - ix * CELL), dz = Math.abs(z - iz * CELL);
  const fi = Math.floor(x / CELL), fj = Math.floor(z / CELL);
  if ((dx < HALF && dz < HALF && nodeDeg(ix, iz) > 0) || (dx < HALF && hasV(ix, fj)) || (dz < HALF && hasH(fi, iz))) return 'road';
  if (!urbanCell(fi, fj)) return 'grass';
  if (dx < HALF + 4 || dz < HALF + 4) return 'walk';
  const b = blockAt(fi, fj); if (b && (b.type === 'park' || b.type === 'house')) return 'grass';
  return 'walk';
}

function vehicleStep(v, inp, spec, dt) {
  const fx = Math.sin(v.h), fz = Math.cos(v.h), rx = -fz, rz = fx;
  const vf = v.vx * fx + v.vz * fz, vl = v.vx * rx + v.vz * rz;
  v.steer += (inp.steer - v.steer) * Math.min(1, dt * (inp.steer === 0 ? 10 : 6));
  const sAng = v.steer * .55 / (1 + Math.abs(vf) / 22);
  let yawT = vf * Math.tan(sAng) / 2.7 * spec.handling;
  if (inp.hb) yawT *= 1.4;
  v.yaw += (yawT - v.yaw) * Math.min(1, dt * spec.yawResp);
  v.h += v.yaw * dt;
  let a = 0;
  if (inp.thr) { if (vf < -.5) a += 16; else a += spec.accel * Math.max(0, 1 - Math.pow(Math.max(0, vf) / spec.top, 2)); }
  if (inp.brk) { if (vf > .5) a -= 18; else if (vf > -spec.revTop) a -= 7; }
  if (inp.hb && Math.abs(vf) > .3) a -= Math.sign(vf) * 5;
  a -= vf * .03 + (Math.abs(vf) > .1 ? Math.sign(vf) * .35 : 0) + vf * spec.surfDrag;
  let nvf = vf + a * dt;
  if (!inp.thr && !inp.brk && Math.abs(nvf) < .2) nvf = 0;
  if (inp.brk && vf > .5 && nvf < 0) nvf = 0;
  const nvl = vl * Math.exp(-spec.grip * (inp.hb ? .22 : 1) * dt);
  v.slip = Math.abs(nvl);
  v.vx = fx * nvf + rx * nvl; v.vz = fz * nvf + rz * nvl;
  v.x += v.vx * dt; v.z += v.vz * dt;
  v.acc = (nvf - vf) / dt; v.vf = nvf; v.latAcc = nvf * v.yaw;
}

function collideWorld(v, L, W) {
  const fx = Math.sin(v.h), fz = Math.cos(v.h), off = L / 2 - W / 2, r = W / 2;
  let impact = 0;
  for (const s of [off, 0, -off]) {
    const cx = v.x + fx * s, cz = v.z + fz * s, res = pushCircle(cx, cz, r);
    if (!res.hit) continue;
    v.x += res.x - cx; v.z += res.z - cz;
    const nl = Math.hypot(res.nx, res.nz) || 1, nx = res.nx / nl, nz = res.nz / nl, vn = v.vx * nx + v.vz * nz;
    if (vn < 0) {
      v.vx -= nx * vn * 1.3; v.vz -= nz * vn * 1.3; v.vx *= .97; v.vz *= .97;
      impact = Math.max(impact, -vn);
      v.yaw += (fx * nz - fz * nx) * Math.sign(s) * -vn * .04;
    }
  }
  return impact;
}

// ---------------------------------------------------------------- road graph
const nodePos = (i, j) => [i * CELL, j * CELL];

function planPath(c, i, j, d) {
  const [fx, fz] = DIRS[d], rx = -fz, rz = fx;
  const [ax, az] = nodePos(i, j), i2 = i + fx, j2 = j + fz, [bx, bz] = nodePos(i2, j2);
  const p0 = [ax + fx * (HALF + 1) + rx * LANE, az + fz * (HALF + 1) + rz * LANE];
  const p1 = [bx - fx * (HALF + 2) + rx * LANE, bz - fz * (HALF + 2) + rz * LANE];
  const opts = []; for (let k = 0; k < 4; k++) if (k !== (d + 2) % 4 && validDir(i2, j2, k)) opts.push(k);
  if (!opts.length) opts.push((d + 2) % 4);
  const d2 = opts.includes(d) && Math.random() < .55 ? d : pick(opts);
  const [gx, gz] = DIRS[d2], r2x = -gz, r2z = gx;
  const q0 = [bx + gx * (HALF + 1) + r2x * LANE, bz + gz * (HALF + 1) + r2z * LANE];
  const pts = [p0, p1];
  if (d2 === d) pts.push(q0);
  else { const C = [bx + rx * LANE + r2x * LANE, bz + rz * LANE + r2z * LANE]; for (let k = 1; k <= 6; k++) { const t = k / 6, u = 1 - t; pts.push([u * u * p1[0] + 2 * u * t * C[0] + t * t * q0[0], u * u * p1[1] + 2 * u * t * C[1] + t * t * q0[1]]); } }
  const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  Object.assign(c, { path: pts, cum, total: cum[cum.length - 1], stopS: cum[1], dir: d, next: [i2, j2, d2], turn: d2 !== d, lit: isLit(i2, j2), rural: !urbanNode(i, j) || !urbanNode(i2, j2) });
}
function pathPos(c) {
  const { path: p, cum } = c; let k = 0;
  while (k < cum.length - 2 && cum[k + 1] < c.s) k++;
  const t = clamp((c.s - cum[k]) / ((cum[k + 1] - cum[k]) || 1), 0, 1);
  c.x = lerp(p[k][0], p[k + 1][0], t); c.z = lerp(p[k][1], p[k + 1][1], t);
  return Math.atan2(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]);
}

// ---------------------------------------------------------------- game state
const sel = { car: 0, tire: 0, eng: 1, col: 0, colors: [] };
let screen = 'loading', player = null, engineSnd = null;
const traffic = [];   // all AI vehicles (civilians + police)
let wantedT = 0, felony = 0, wanted = false, reinfT = 0, bustT = 0, wreckT = 0, msgT = 0, shake = 0, camMode = 0, camYaw = 0, prevInter = false, honkCD = 0;
const stats = { time: 0, dist: 0, top: 0, hits: 0 };
const keys = {};

const POLICE_SPEC = { top: 54, accel: 13.5, grip: 9, handling: 1, yawResp: 9, revTop: 10, surfDrag: 0 };

function makeAI(type, police, reinforcement = false) {
  const color = police ? '#151515' : type === 'taxi' ? '#ffd21a' : pick(CARCOLS);
  const obj = buildCar(police ? 'police' : type, TIRES[0], color);
  scene.add(obj.root);
  const c = { obj, police, reinforcement, mode: 'path', x: 0, z: 0, h: 0, v: 0, vmax: police ? 13 : rand(10.5, 15), s: 0, vx: 0, vz: 0, yaw: 0, steer: 0, vf: 0, L: obj.L, W: obj.W, mass: type === 'van' ? 1.3 : 1, crushed: false, crashT: 0, waitT: 0, lostT: 0, stuckT: 0, revT: 0, tNode: null, spin: 0 };
  traffic.push(c);
  if (reinforcement) { c.mode = 'off'; obj.root.visible = false; }
  return c;
}
function resetCarVisual(c) { c.crushed = false; c.obj.tilt.scale.y = 1; c.obj.tilt.rotation.set(0, 0, 0); c.obj.tilt.position.y = 0; setLightbar(c, false); }
function setLightbar(c, on) { if (!c.obj.lightbar) return; c.obj.lightbar.r.material = on ? M.lbR : M.lbOffR; c.obj.lightbar.b.material = on ? M.lbB : M.lbOffB; }

function spawnPath(c, minDist = 110) {
  const cand = player ? nodesAround(player.x, player.z, Math.min(minDist, 200), 430) : NODES;
  for (let tries = 0; tries < 60; tries++) {
    const [i, j] = pick(cand.length ? cand : NODES);
    const ds = [0, 1, 2, 3].filter(d => validDir(i, j, d)); const d = pick(ds);
    planPath(c, i, j, d); c.s = rand(0, c.stopS - 6);
    c.h = pathPos(c);
    if (player && Math.hypot(c.x - player.x, c.z - player.z) < minDist) continue;
    if (traffic.some(o => o !== c && o.mode !== 'off' && Math.hypot(o.x - c.x, o.z - c.z) < 14)) continue;
    break;
  }
  resetCarVisual(c);
  c.mode = 'path'; c.v = c.vmax * .6; c.crashT = 0; c.waitT = 0; c.lostT = 0;
  c.obj.root.visible = true;
}

function startChase(c) {
  if (c.mode === 'chase') return;
  c.mode = 'chase'; c.vx = Math.sin(c.h) * c.v; c.vz = Math.cos(c.h) * c.v; c.yaw = 0; c.steer = 0; c.vf = c.v; c.tNode = null; c.lostT = 0; c.stuckT = 0; c.revT = 0;
  setLightbar(c, true);
}
function endChase(c) {
  if (c.reinforcement) { c.mode = 'off'; c.obj.root.visible = false; setLightbar(c, false); }
  else spawnPath(c, 200);
}
function spawnReinforcement() {
  const c = traffic.find(t => t.reinforcement && t.mode === 'off'); if (!c) return;
  const cands = nodesAround(player.x, player.z, 140, 300);
  if (!cands.length) return;
  const [i, j] = pick(cands); const [x, z] = nodePos(i, j);
  resetCarVisual(c);
  c.x = x; c.z = z; c.h = Math.atan2(player.x - x, player.z - z); c.v = 10; c.obj.root.visible = true; c.mode = 'path';
  startChase(c);
}

function playerSpec() {
  const car = CARS[sel.car], tire = TIRES[sel.tire], eng = ENGINES[sel.eng];
  return { top: eng.top / 3.6 * tire.top, accel: eng.accel * tire.accel / car.mass, grip: 9 * car.grip * tire.grip, handling: car.handling * (tire.id === 'balloon' ? .92 : 1), yawResp: tire.id === 'balloon' ? 5 : tire.id === 'monster' ? 7 : 10, revTop: 11, surfDrag: 0 };
}

function startGame() {
  AudioSys.init();
  spiderReset();
  if (player) scene.remove(player.obj.root);
  const car = CARS[sel.car], air = car.air || null, tire = air ? AIR_TIRE : TIRES[sel.tire], eng = air ? AIR_ENG : ENGINES[sel.eng];
  const obj = air ? buildAircraft(air, sel.colors[sel.col]) : buildCar(car.id, tire, sel.colors[sel.col]);
  if (!air) obj.topY = obj.body.position.y + bodyParts(car.id, '#fff').roof + .1;
  scene.add(obj.root);
  player = { air, obj, car, tire, eng, spec: playerSpec(), x: CITY - LANE, z: CITY / 2 + 20, h: 0, vx: 0, vz: 0, yaw: 0, steer: 0, vf: 0, slip: 0, acc: 0, latAcc: 0, rpm: eng.idle, gear: 1, load: 0, damage: 0, susY: 0, susV: 0, pitch: 0, roll: 0, L: obj.L, W: obj.W, mode: 'player', mass: car.mass * (tire.id === 'monster' ? 2.2 : 1), lastSurf: 'road', skidL: [null, null] };
  player.color = sel.colors[sel.col];
  player.baseSpec = { ...player.spec }; player.y = 0; player.wmode = 'land'; player.dive = false; player.wheelTilt = 0; player.tP = 0; player.tR = 0;
  obj.root.rotation.order = 'YXZ';
  if (air) airStart(player);
  startWorld();
  if (engineSnd) engineSnd.stop();
  engineSnd = null;
  if (AudioSys.ctx) engineSnd = air === 'heli' ? AudioSys.makeRotor(1.1) : AudioSys.makeEngine(eng.cyl, air ? 1.1 : 1);
  showHelp(air === 'heli' ? 'W/S FRAMÅT & BAKÅT · A/D SVÄNG<br>SPACE STIG · SHIFT SJUNK<br>V KAMERA · M LJUD · ESC PAUS' : air ? 'W/S GAS UPP/NER · A/D SVÄNG<br>SPACE STIG · SHIFT SJUNK · LYFT ÖVER 100 KM/H<br>V KAMERA · M LJUD · ESC PAUS' : 'W/S GAS & BROMS · A/D STYR<br>SPACE HANDBROMS · V KAMERA<br>H TUTA · 2 DYK · M LJUD · ESC PAUS');
  setScreen('play');
  showMsg(air === 'heli' ? 'HÅLL SPACE FÖR ATT LYFTA!' : air ? 'GASA MED W – LYFT MED SPACE!' : 'KÖR!', 2, '#ffe14a');
}
function showHelp(h) { $('help').innerHTML = h; $('help').style.opacity = 1; clearTimeout(showHelp.t); showHelp.t = setTimeout(() => { $('help').style.opacity = 0; }, 7000); }
function startWorld() {
  const air = player.air;
  document.body.classList.toggle('flying', !!air);
  document.body.classList.toggle('spider', !!player.spider);
  $('tUp').textContent = player.spider ? 'HOPP' : 'UPP';
  if (!traffic.length) {
    const types = ['cruiser', 'muscle', 'sport', 'van', 'taxi', 'cruiser', 'van'];
    for (let i = 0; i < 55; i++) makeAI(pick(types), false);
    for (let i = 0; i < 9; i++) makeAI('police', true);
    for (let i = 0; i < 5; i++) makeAI('police', true, true);
  }
  for (const c of traffic) { if (c.reinforcement) { c.mode = 'off'; c.obj.root.visible = false; resetCarVisual(c); } else spawnPath(c, 90); }
  resetLife(); resetSea(); resetFauna(); resetPoliceHeli(); resetPowerups(); resetWaves(); resetSeaBoss(); resetNuke();
  wantedT = 0; felony = 0; wanted = false; reinfT = 0; bustT = 0; wreckT = 0; shake = 0; prevInter = false;
  Object.assign(stats, { time: 0, dist: 0, top: 0, hits: 0, peds: 0, crowns: 0, cops: 0, hippos: 0, crocs: 0, boss: 0, seaKills: 0, mutants: 0 });
  skidCount = 0; skidGeo.setDrawRange(0, 0);
  camYaw = player.h;
  camera.position.set(player.x, 4, player.z - 9);
  setTimeout(() => { if (screen === 'play' && !PU.weapon) openChoice(true); }, 350); // pick a roof weapon to start with
}

function showMsg(t, d = 2.5, col = '#fff') { const m = $('msg'); m.textContent = t; m.style.color = col; msgT = d; }

function gameOver(reason) {
  setScreen('over');
  $('overTitle').textContent = reason === 'busted' ? 'TAGEN AV POLISEN!' : player.spider ? 'SPINDELN ÄR KROSSAD!' : player.air ? 'DU KRASCHADE!' : 'BILEN ÄR KVADDAD!';
  $('overTitle').style.color = reason === 'busted' ? '#3b8bff' : '#ff3b3b';
  const mm = Math.floor(stats.time / 60), ss = String(Math.floor(stats.time % 60)).padStart(2, '0');
  $('overStats').innerHTML = `TID <b>${mm}:${ss}</b><br>DISTANS <b>${(stats.dist / 1000).toFixed(2)} KM</b><br>TOPPFART <b>${Math.round(stats.top)} KM/H</b><br>KROCKAR <b>${stats.hits}</b><br>PÅKÖRDA <b>${stats.peds || 0}</b><br>NIVÅ <b>${LV.lvl}</b> · KRAKEN <b>${stats.boss ? 'BESEGRAD' : '-'}</b><br>FLODHÄSTAR <b>${stats.hippos || 0}</b> · KROKODILER <b>${stats.crocs || 0}</b> · MONSTER <b>${stats.mutants || 0}</b> · KRONOR <b>${stats.crowns || 0}</b> · POLISBILAR UTSLAGNA <b>${stats.cops || 0}</b>`;
  if (engineSnd) engineSnd.setVol(0);
  if (AudioSys.ctx) { AudioSys.sirG.gain.value = 0; AudioSys.scrG.gain.value = 0; AudioSys.traffic.setVol(0); }
  airSilence();
}

// ---------------------------------------------------------------- update
function update(dt) {
  stats.time += dt; lightT += dt; updateBulbs();
  const p = player;
  // ---- input
  const inp = {
    thr: !!(keys.KeyW || keys.ArrowUp), brk: !!(keys.KeyS || keys.ArrowDown), hb: !!keys.Space,
    steer: (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0),
    up: !!(keys.Space || keys.KeyE || touch.up), dn: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyQ || touch.down),
    web: !!(keys.Mouse0 || touch.web), shoot: !!(keys.KeyG || touch.shoot),
  };
  if (p.spider) { // spider: SPACE swings on the web, SHIFT jumps
    inp.web = !!(keys.Space || keys.Mouse0 || touch.web);
    inp.up = !!(keys.ShiftLeft || keys.ShiftRight || touch.up);
  }
  if (touch.gas) inp.thr = true;
  if (touch.brake) inp.brk = true;
  if (inp.steer === 0 && touch.steer !== 0) inp.steer = touch.steer;
  if (wreckT > 0) { inp.thr = inp.brk = false; inp.steer = 0; inp.hb = true; inp.up = false; inp.dn = p.air === 'heli'; }
  const ox = p.x, oz = p.z, sp0 = Math.abs(p.vf);
  if (p.form) updateForm(p, inp, dt);
  else if (p.spider) updateSpider(p, inp, dt);
  else if (p.air) updateAircraft(p, inp, dt);
  else {
  seaPlayerPre(p);
  const surf = surfaceAt(p.x, p.z);
  const mon = p.tire.id === 'monster', bal = p.tire.id === 'balloon';
  p.spec.surfDrag = surf === 'sand' ? (mon ? .03 : bal ? .06 : .3) : surf === 'grass' ? (mon ? .01 : .12) : 0;
  if (p.wmode !== 'land') p.spec.surfDrag = p.wmode === 'water' ? .02 : .06;
  vehicleStep(p, inp, p.spec, dt);
  const imp = collideWorld(p, p.L, p.W);
  if (imp > 3) hurtPlayer(imp, 1);
  if (p.wmode === 'land') { // gravity on hills
    const e = 1.2, gx = (groundH(p.x + e, p.z) - groundH(p.x - e, p.z)) / (2 * e), gz = (groundH(p.x, p.z + e) - groundH(p.x, p.z - e)) / (2 * e);
    if (gx || gz) { p.vx -= 9.8 * gx * dt * .85; p.vz -= 9.8 * gz * dt * .85; }
  }
  seaPlayerPost(p, dt);

  // curb bump
  if (p.wmode === 'land' && (surf === 'road') !== (p.lastSurf === 'road') && Math.abs(p.vf) > 3) p.susV += (bal ? 3.5 : mon ? 1.2 : 2) * Math.min(1, Math.abs(p.vf) / 15);
  p.lastSurf = surf;

  // ---- gearbox / rpm
  const ratios = [.22, .4, .6, .8, 1.0], sp = Math.abs(p.vf);
  if (p.vf < -.5 && inp.brk) p.gear = -1;
  else {
    if (p.gear < 1) p.gear = 1;
    const gt = p.spec.top * ratios[p.gear - 1] * 1.05;
    if (sp / gt > .95 && p.gear < 5) p.gear++;
    else if (p.gear > 1 && sp < p.spec.top * ratios[p.gear - 2] * .72) p.gear--;
  }
  let rpmT;
  if (p.gear === -1) rpmT = p.eng.idle + sp / 11 * 3500;
  else rpmT = p.eng.idle + (p.eng.red - p.eng.idle) * clamp(sp / (p.spec.top * ratios[p.gear - 1] * 1.05), 0, 1);
  if (inp.thr && sp < 4) rpmT = Math.max(rpmT, p.eng.idle + 2200 + Math.random() * 300);
  if (inp.hb && inp.thr) rpmT = Math.max(rpmT, p.eng.red * .85);
  p.rpm += (rpmT - p.rpm) * Math.min(1, dt * 9);
  p.load += ((inp.thr ? 1 : .12) - p.load) * Math.min(1, dt * 8);
  }
  stats.dist += Math.hypot(p.x - ox, p.z - oz);
  const sp = Math.abs(p.vf), kmh = sp * 3.6; stats.top = Math.max(stats.top, kmh);

  // ---- traffic
  updateTraffic(dt);
  collideVehicles();
  updatePeds(dt);


  // ---- police logic
  let nearPatrol = 1e9, chasers = 0;
  for (const c of traffic) {
    if (!c.police) continue;
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (c.mode === 'path') { nearPatrol = Math.min(nearPatrol, d); if (felony > .08 && d < 65) startChase(c); }
    if (c.mode === 'chase') {
      chasers++;
      if (d > 250 || (p.wmode !== 'land' && d > 50)) c.lostT += dt; else c.lostT = 0;
      if (c.lostT > 5) { endChase(c); chasers--; }
    }
  }
  const wasWanted = wanted; wanted = chasers > 0 || PH.st === 'chase';
  wantedT = wanted ? wantedT + dt : 0;
  updatePoliceHeli(dt, wantedT);
  updatePowerups(dt);
  updateShells(dt);
  updateWaves(dt);
  updateSeaBoss(dt);
  updateNuke(dt);
  if (wanted && !wasWanted) reinfT = 10;
  if (!wanted && wasWanted) { showMsg('DU KOM UNDAN!', 2.5, '#39ff88'); felony *= .6; }
  if (wanted) {
    reinfT -= dt;
    if (reinfT <= 0) { reinfT = 16 - felony * 8; if (chasers < 1 + Math.ceil(felony * 4)) spawnReinforcement(); }
    // busted?
    const close = traffic.some(c => c.mode === 'chase' && Math.hypot(c.x - p.x, c.z - p.z) < 7.5);
    if (close && sp < 2.5 && p.wmode === 'land') bustT += dt; else bustT = Math.max(0, bustT - dt * 2);
    if (bustT > 2.5) { gameOver('busted'); return; }
    if (bustT > .3) showMsg('STANNA INTE!', .2, '#3b8bff');
  } else { felony = Math.max(0, felony - dt * .004); bustT = 0; }

  // ---- damage / wreck
  if (p.damage >= 1 && wreckT === 0) { wreckT = .01; showMsg('KVADDAD!', 3, '#ff3b3b'); }
  if (wreckT > 0) { wreckT += dt; if (wreckT > 2.5) { gameOver('wrecked'); return; } }
  if (!p.spider && p.damage > .45 && Math.random() < dt * (p.damage * 14)) { const fx = Math.sin(p.h), fz = Math.cos(p.h); emitSmoke(p.x + fx * p.L * .35, p.y + p.obj.axleY + 1, p.z + fz * p.L * .35, p.damage > .8); }
  updateSmoke(dt);

  // ---- visuals
  if (p.form) updateFormVisual(p, dt); else if (p.spider) updateSpiderVisual(p, dt); else if (p.air) updateAircraftVisual(p, dt); else updatePlayerVisual(p, dt, inp);
  for (const c of traffic) updateAIVisual(c, dt);
  const flash = Math.floor(performance.now() / 120) % 2;
  M.lbR.color.set(flash ? 0xff1010 : 0x330000); M.lbB.color.set(flash ? 0x000822 : 0x2050ff);
  waterTex.offset.x = (waterTex.offset.x + dt * .02) % 1; waterTex.offset.y = Math.sin(stats.time * .5) * .02;
  updateCamera(dt);
  updateSea(dt);
  updateBirds(dt);
  updateAnimals(dt);
  updateBlood(dt);
  updateAudio(dt, inp);
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').textContent = ''; }
  honkCD -= dt;
}

function addFelony(v) { felony = Math.min(1, felony + v); }
// someone got killed: the nearest patrols are dispatched straight away
function policeAlert() {
  const p = player;
  const pats = traffic.filter(c => c.police && c.mode === 'path').map(c => [Math.hypot(c.x - p.x, c.z - p.z), c]).filter(a => a[0] < 700).sort((a, b) => a[0] - b[0]);
  for (const [, c] of pats.slice(0, 2)) startChase(c);
  if (!pats.length) spawnReinforcement();
}
function hurtPlayer(imp, mult) {
  const p = player;
  if (p.form && p.form.kind === 'tank') mult *= .25;
  p.damage = Math.min(1, p.damage + shieldTake(imp * .011 * mult / p.car.durability));
  shake = Math.min(1.2, shake + imp * .05);
  p.susV += imp * .08;
  AudioSys.crash(imp);
}

function updateTraffic(dt) {
  const p = player;
  let respawned = false;
  for (const c of traffic) {
    if (c.mode === 'off') continue;
    if (c.mode === 'path') {
      if (!respawned && Math.abs(c.x - p.x) + Math.abs(c.z - p.z) > 700) { respawned = true; spawnPath(c, 260); continue; }
      let vt = c.vmax * (c.rural ? 1.65 : 1);
      if (c.turn && c.s > c.stopS - 12) vt = Math.min(vt, 7);
      if (c.lit && c.s < c.stopS + .5) {
        const st = lightState(c.dir % 2), dS = c.stopS - c.s;
        if (st !== 'g' && dS > -.5 && !(st === 'y' && dS < c.v * c.v / 12)) vt = Math.min(vt, Math.max(0, dS - .5) * .9);
      }
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      let gap = 1e9, byPlayer = false;
      const check = (ox, oz, isP) => { const dx = ox - c.x, dz = oz - c.z, pr = dx * fx + dz * fz; if (pr > 0 && pr < 32) { const lat = Math.abs(dx * fz - dz * fx); if (lat < 2.6 && pr < gap) { gap = pr; byPlayer = isP; } } };
      for (const o of traffic) if (o !== c && o.mode !== 'off') check(o.x, o.z, false);
      check(p.x, p.z, true);
      for (const q of pedCrossers) check(q.x, q.z, false);
      if (gap < 1e9 && c.waitT < 9) vt = Math.min(vt, Math.max(0, gap - 6.5) * .8);
      if (c.v < .3 && vt < .3) { c.waitT += dt; if (byPlayer && c.waitT > 2.5 && honkCD < 0 && Math.hypot(p.x - c.x, p.z - c.z) < 20) { AudioSys.horn(.18); honkCD = 3.5; } } else if (c.waitT > 9) { c.waitT += dt; if (c.waitT > 11) c.waitT = 0; } else c.waitT = Math.max(0, c.waitT - dt);
      c.v += clamp(vt - c.v, -10 * dt, 3.2 * dt); c.v = Math.max(0, c.v);
      c.s += c.v * dt;
      while (c.s >= c.total) { c.s -= c.total; planPath(c, ...c.next); }
      const th = pathPos(c);
      c.h += angDiff(c.h, th) * Math.min(1, dt * 10);
    } else if (c.mode === 'crashed') {
      const f = Math.exp(-2 * dt); c.vx *= f; c.vz *= f; c.spin *= Math.exp(-2.5 * dt);
      c.x += c.vx * dt; c.z += c.vz * dt; c.h += c.spin * dt;
      collideWorld(c, c.L, c.W);
      c.crashT += dt;
      if (c.crashT > 6 && Math.hypot(c.x - p.x, c.z - p.z) > 140) { if (c.reinforcement) { c.mode = 'off'; c.obj.root.visible = false; } else spawnPath(c, 150); }
    } else if (c.mode === 'chase') {
      const inp = chaseAI(c, dt);
      POLICE_SPEC.surfDrag = surfaceAt(c.x, c.z) === 'sand' ? .3 : 0;
      const dpl = Math.hypot(c.x - p.x, c.z - p.z);
      const spec = dpl > 160 ? { ...POLICE_SPEC, top: 64, accel: 17 } : POLICE_SPEC;
      vehicleStep(c, inp, spec, dt);
      collideWorld(c, c.L, c.W);
      if (c.x > WATER_X - 3) { c.x = WATER_X - 3; if (c.vx > 0) c.vx = 0; }
      c.v = Math.abs(c.vf);
    }
  }
}

function chaseAI(c, dt) {
  const p = player, dx = p.x - c.x, dz = p.z - c.z, dist = Math.hypot(dx, dz);
  const onRoadX = Math.abs(c.x - Math.round(c.x / CELL) * CELL) < HALF, onRoadZ = Math.abs(c.z - Math.round(c.z / CELL) * CELL) < HALF;
  const sameX = onRoadX && Math.abs(c.x - p.x) < HALF, sameZ = onRoadZ && Math.abs(c.z - p.z) < HALF;
  let tx, tz;
  if (dist < 45 || sameX || sameZ) { tx = p.x + p.vx * .35; tz = p.z + p.vz * .35; c.tNode = null; }
  else {
    if (!c.tNode) c.tNode = nearestNode(c.x, c.z);
    let [nx, nz] = nodePos(...c.tNode);
    if (Math.hypot(nx - c.x, nz - c.z) < 12) {
      let best = null, bd = 1e9; const [i, j] = c.tNode;
      for (let d = 0; d < 4; d++) { if (!validDir(i, j, d)) continue; const ni = i + DIRS[d][0], nj = j + DIRS[d][1], [qx, qz] = nodePos(ni, nj), dd = Math.hypot(qx - p.x, qz - p.z); if (dd < bd) { bd = dd; best = [ni, nj]; } }
      if (!best) { c.tNode = null; nx = p.x; nz = p.z; } else { c.tNode = best;[nx, nz] = nodePos(...best); }
    }
    tx = nx; tz = nz;
  }
  const want = Math.atan2(tx - c.x, tz - c.z), diff = angDiff(c.h, want), sp = c.vf;
  const inp = { steer: clamp(diff * 2.4, -1, 1), thr: Math.abs(diff) < 1.3 || sp < 6, brk: Math.abs(diff) > .8 && sp > 17, hb: Math.abs(diff) > 1.0 && sp > 12 };
  if (c.revT > 0) { c.revT -= dt; inp.thr = false; inp.brk = true; inp.hb = false; inp.steer = -inp.steer; }
  else if (Math.abs(sp) < 1.5) { c.stuckT += dt; if (c.stuckT > 1.3) { c.revT = 1.1; c.stuckT = 0; } }
  else c.stuckT = 0;
  return inp;
}

function velOf(e) { return e.mode === 'path' ? [Math.sin(e.h) * e.v, Math.cos(e.h) * e.v] : [e.vx, e.vz]; }
function toCrashed(c) { const [vx, vz] = velOf(c); c.vx = vx; c.vz = vz; c.mode = 'crashed'; c.crashT = 0; c.spin = 0; setLightbar(c, false); }

function collideVehicles() {
  const p = player, ents = (p.wmode === 'air' ? [] : [p]).concat(traffic.filter(c => c.mode !== 'off'));
  for (let a = 0; a < ents.length; a++) for (let b = a + 1; b < ents.length; b++) {
    const A = ents[a], B = ents[b];
    if (A.mode === 'path' && B.mode === 'path') continue;
    if (Math.abs(A.x - B.x) > 7 || Math.abs(A.z - B.z) > 7) continue;
    const ra = A.W / 2, rb = B.W / 2, oa = A.L / 2 - ra, ob = B.L / 2 - rb;
    const afx = Math.sin(A.h), afz = Math.cos(A.h), bfx = Math.sin(B.h), bfz = Math.cos(B.h);
    let best = null;
    for (const sa of [oa, 0, -oa]) for (const sb of [ob, 0, -ob]) {
      const ax = A.x + afx * sa, az = A.z + afz * sa, bx = B.x + bfx * sb, bz = B.z + bfz * sb;
      const dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz), ov = ra + rb - d;
      if (ov > 0 && (!best || ov > best.ov)) best = { ov, nx: d > 1e-4 ? dx / d : 1, nz: d > 1e-4 ? dz / d : 0 };
    }
    if (!best) continue;
    const { ov, nx, nz } = best;
    const [avx, avz] = velOf(A), [bvx, bvz] = velOf(B);
    const vn = (avx - bvx) * nx + (avz - bvz) * nz;
    const impact = -vn;
    const involvesP = A === p || B === p, other = A === p ? B : A;
    // monster truck crush
    if (involvesP && (p.tire.id === 'monster' || isTank(p)) && other.mode !== 'chase' && !other.crushed && impact > 2) {
      other.crushed = true; other.obj.tilt.scale.y = .38; if (other.mode === 'path') toCrashed(other);
      const [ovx, ovz] = [other.vx, other.vz]; other.vx = ovx + p.vx * .3; other.vz = ovz + p.vz * .3;
      p.vx *= .9; p.vz *= .9; p.susV += 3; shake += .4; stats.hits++; AudioSys.crash(impact + 8);
      continue;
    }
    if (A.mode === 'path' && impact > 1.2) toCrashed(A);
    if (B.mode === 'path' && impact > 1.2) toCrashed(B);
    const ma = A.mode === 'path' ? 1e9 : (A.mass || 1), mb = B.mode === 'path' ? 1e9 : (B.mass || 1);
    const ia = 1 / ma, ib = 1 / mb, it = ia + ib;
    A.x += nx * ov * ia / it; A.z += nz * ov * ia / it; B.x -= nx * ov * ib / it; B.z -= nz * ov * ib / it;
    if (vn < 0) {
      const j = -(1.35) * vn / it;
      if (A.mode !== 'path') { A.vx += nx * j * ia; A.vz += nz * j * ia; }
      if (B.mode !== 'path') { B.vx -= nx * j * ib; B.vz -= nz * j * ib; }
      if (A.mode === 'crashed') A.spin += rand(-1, 1) * impact * .12;
      if (B.mode === 'crashed') B.spin += rand(-1, 1) * impact * .12;
      if (involvesP && impact > 2.5) {
        hurtPlayer(impact, other.mode === 'chase' ? .8 : 1); stats.hits++;
      } else if (impact > 4 && Math.hypot(A.x - p.x, A.z - p.z) < 80) AudioSys.crash(impact * .5);
    }
  }
}

// ---------------------------------------------------------------- visuals
function updatePlayerVisual(p, dt, inp) {
  const o = p.obj, bal = p.tire.id === 'balloon', mon = p.tire.id === 'monster';
  applyPlayerTransform(p, dt);
  const k = bal ? 38 : mon ? 55 : 90, dmp = bal ? 2.2 : mon ? 5 : 11;
  p.susV += (-k * p.susY - dmp * p.susV) * dt + (Math.random() - .5) * Math.abs(p.vf) * dt * (bal ? .9 : .25);
  p.susY += p.susV * dt;
  p.susY = clamp(p.susY, -.25, bal ? .7 : .4);
  const pt = clamp(-p.acc * .006, -.08, .08) * (bal ? 2 : 1), rl = clamp(p.latAcc * .008, -.09, .09) * (bal ? 2.2 : mon ? 1.6 : 1);
  p.pitch += (pt - p.pitch) * Math.min(1, dt * 6); p.roll += (rl - p.roll) * Math.min(1, dt * 6);
  o.tilt.position.y = p.susY; o.tilt.rotation.x = p.pitch; o.tilt.rotation.z = p.roll;
  for (const w of o.wheels) {
    w.mesh.rotation.x += p.vf * dt / o.tire.radius;
    if (w.front) w.pivot.rotation.y = p.steer * .5;
    w.pivot.rotation.z = w.sx * p.wheelTilt * Math.PI / 2;
    if (bal) w.mesh.scale.set(1, 1 - Math.max(0, -p.susY) * .5, 1 + Math.max(0, -p.susY) * .3);
  }
  // skid marks
  const skidding = p.wmode === 'land' && ((p.slip > 3.5 && Math.abs(p.vf) > 4) || (inp.hb && Math.abs(p.vf) > 5) || (inp.brk && p.vf > 14) || (inp.thr && p.gear === 1 && Math.abs(p.vf) < 8 && p.spec.accel > 12));
  p.skidding = skidding;
  const fx = Math.sin(p.h), fz = Math.cos(p.h), rx = -fz, rz = fx;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, wx = p.x - fx * o.zW + rx * o.xW * s, wz = p.z - fz * o.zW + rz * o.xW * s;
    if (skidding && surfaceAt(wx, wz) !== 'sand') { if (p.skidL[i]) addSkid(p.skidL[i][0], p.skidL[i][1], wx, wz, o.tire.width * .9); p.skidL[i] = [wx, wz]; }
    else p.skidL[i] = null;
  }
}
function updateAIVisual(c, dt) {
  if (c.mode === 'off') return;
  const o = c.obj;
  o.root.position.set(c.x, c.mode === 'path' ? 0 : groundH(c.x, c.z), c.z); o.root.rotation.y = c.h;
  const sp = c.mode === 'path' ? c.v : c.vf || Math.hypot(c.vx, c.vz);
  for (const w of o.wheels) { w.mesh.rotation.x += sp * dt / .36; if (w.front) w.pivot.rotation.y = c.mode === 'chase' ? c.steer * .5 : 0; }
  if (c.mode === 'chase') o.tilt.rotation.z = clamp(c.vf * c.yaw * .006, -.07, .07);
}

const _look = new THREE.Vector3(), _cp = new THREE.Vector3();
function updateCamera(dt) {
  const p = player, ride = p.air ? 0 : p.obj.axleY - .36;
  if (!p.spider) camYaw += angDiff(camYaw, p.h) * Math.min(1, dt * (camMode === 2 ? 20 : 4.5));
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  if (p.spider) spiderCamera(dt, _look);
  else if (camMode === 2 && (p.air || isUfo(p))) {
    const up = p.air === 'heli' ? 1.9 : 3.2, fw = p.air === 'heli' ? 1.4 : 1.6;
    camera.position.set(p.x + Math.sin(p.h) * fw, p.y + up, p.z + Math.cos(p.h) * fw);
    _look.set(p.x + Math.sin(p.h) * 30, p.y + up - 30 * Math.sin(p.lean || 0), p.z + Math.cos(p.h) * 30);
  } else if ((p.air && !isTank(p)) || isUfo(p)) {
    const far = camMode === 1, dist = (isUfo(p) ? 10.5 : p.air === 'heli' ? 13 : 18) * (far ? 1.8 : 1), hgt = (isUfo(p) ? 4.6 : p.air === 'heli' ? 5 : 5.5) * (far ? 2 : 1);
    _cp.set(p.x - fx * dist, p.y + hgt, p.z - fz * dist);
    camera.position.lerp(_cp, Math.min(1, dt * 6));
    _look.set(p.x + fx * 6, p.y + 1.6, p.z + fz * 6);
  } else if (camMode === 2) {
    _cp.set(p.x + Math.sin(p.h) * .3, p.y + 1.3 + ride + p.susY, p.z + Math.cos(p.h) * .3);
    camera.position.copy(_cp);
    _look.set(p.x + Math.sin(p.h) * 20, p.y + 1.1 + ride, p.z + Math.cos(p.h) * 20);
  } else {
    const tk = isTank(p) ? 1 : 0, dist = (camMode === 0 ? 8.5 : 14) + ride * 2.2 + tk * 4, hgt = (camMode === 0 ? 3.2 : 6) + ride * 1.6 + tk * 1.8;
    _cp.set(p.x - fx * dist, p.y + hgt, p.z - fz * dist);
    camera.position.lerp(_cp, Math.min(1, dt * 9));
    _look.set(p.x + fx * 4, p.y + 1.3 + ride, p.z + fz * 4);
  }
  if (shake > 0) { camera.position.x += rand(-1, 1) * shake * .4; camera.position.y += rand(-1, 1) * shake * .3; shake = Math.max(0, shake - dt * 2.2); }
  { let gy = groundH(camera.position.x, camera.position.z); if (p.air && camera.position.x > WATER_X) gy = Math.max(gy, .2); if (camera.position.y < gy + .8) camera.position.y = gy + .8; }
  camera.lookAt(_look);
  camera.fov = lerp(camera.fov, 60 + Math.min(18, Math.abs(p.vf) * .3), dt * 3);
  // view distance: longer in the countryside and when flying high
  if (!S_under) {
    const rural = p.x < CITY && !isUrbanXZ(p.x, p.z) && urbanDist(p.x, p.z) > 40;
    const alt = Math.max(0, p.y - Math.max(0, groundH(p.x, p.z)));
    const tf = Math.min(950, (rural ? 560 : 340) + alt * 2.2);
    scene.fog.far += (tf - scene.fog.far) * Math.min(1, dt * .8); scene.fog.near = scene.fog.far * .2;
  }
  camera.far = scene.fog.far + 60; camera.updateProjectionMatrix();
  const sky = scene.userData.sky; sky.position.copy(camera.position); sky.scale.setScalar(Math.min(1, camera.far * .9 / 2000));
}

function updateAudio(dt, inp) {
  if (!AudioSys.ctx) return;
  const p = player;
  if (engineSnd) { if (p.form && !(isTank(p) && !p.air)) engineSnd.setVol(0); else engineSnd.update(p.rpm, wreckT > 0 ? 0 : p.load); } // a car-tank keeps its own engine sound
  const t = AudioSys.ctx.currentTime;
  AudioSys.scrG.gain.setTargetAtTime(p.skidding && surfaceAt(p.x, p.z) !== 'sand' ? clamp(.08 + p.slip * .03, 0, .32) : 0, t, .04);
  let nd = 1e9, nc = null;
  for (const c of traffic) if (c.mode === 'chase') { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < nd) { nd = d; nc = c; } }
  if (nc) {
    const ph = (performance.now() / 1000) % 3.6;
    AudioSys.sirO.frequency.setTargetAtTime(ph < 2.4 ? 620 + 520 * Math.sin(ph / 2.4 * Math.PI) : (Math.floor(ph * 8) % 2 ? 1150 : 820), t, .02);
    AudioSys.sirG.gain.setTargetAtTime(.22 * clamp(1 - nd / 260, .08, 1), t, .1);
  } else AudioSys.sirG.gain.setTargetAtTime(0, t, .2);
  let td = 1e9, tc = null;
  for (const c of traffic) if (c.mode === 'path' && c.v > 2) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < td) { td = d; tc = c; } }
  if (tc) AudioSys.traffic.update(1100 + tc.v * 170, .3); AudioSys.traffic.setVol(tc ? .2 * clamp(1 - td / 45, 0, 1) : 0);
}

// ---------------------------------------------------------------- HUD
const spd = $('speedo').getContext('2d'), mm = $('minimap').getContext('2d');
function drawSpeedo() {
  const p = player, g = spd, cx = 120, cy = 120, R = 104;
  const kmh = Math.abs(p.vf) * 3.6, maxK = 280;
  g.clearRect(0, 0, 240, 240);
  g.fillStyle = 'rgba(10,6,20,.82)'; g.beginPath(); g.arc(cx, cy, R + 8, 0, 7); g.fill();
  g.lineWidth = 4; g.strokeStyle = '#d8d8e0'; g.beginPath(); g.arc(cx, cy, R + 8, 0, 7); g.stroke();
  g.lineWidth = 2; g.strokeStyle = '#555'; g.beginPath(); g.arc(cx, cy, R + 3, 0, 7); g.stroke();
  const a0 = Math.PI * .75, sw = Math.PI * 1.5;
  // rpm arc
  const rf = clamp(p.rpm / (p.eng.red * 1.08), 0, 1), redF = 1 / 1.08;
  g.lineWidth = 8; g.strokeStyle = '#222'; g.beginPath(); g.arc(cx, cy, 66, a0, a0 + sw); g.stroke();
  g.strokeStyle = '#7a1010'; g.beginPath(); g.arc(cx, cy, 66, a0 + sw * redF * .9, a0 + sw); g.stroke();
  g.strokeStyle = rf > redF * .9 ? '#ff3030' : '#30e8ff'; g.beginPath(); g.arc(cx, cy, 66, a0, a0 + sw * rf); g.stroke();
  // ticks
  g.font = '9px "Press Start 2P",monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let v = 0; v <= maxK; v += 10) {
    const a = a0 + sw * v / maxK, maj = v % 40 === 0, r1 = maj ? R - 14 : R - 8;
    g.strokeStyle = v >= 220 ? '#ff4040' : '#fff'; g.lineWidth = maj ? 3 : 1.5;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke();
    if (maj) { g.fillStyle = '#ffe14a'; g.fillText(v, cx + Math.cos(a) * (R - 28), cy + Math.sin(a) * (R - 28)); }
  }
  // needle
  const na = a0 + sw * Math.min(kmh, maxK) / maxK;
  g.strokeStyle = '#ff2a6a'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - Math.cos(na) * 12, cy - Math.sin(na) * 12); g.lineTo(cx + Math.cos(na) * (R - 6), cy + Math.sin(na) * (R - 6)); g.stroke();
  g.fillStyle = '#ddd'; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill();
  // digital
  g.fillStyle = '#000'; g.fillRect(cx - 42, cy + 30, 84, 26);
  g.font = '16px "Press Start 2P",monospace'; g.fillStyle = '#39ff88'; g.fillText(String(Math.round(kmh)).padStart(3, '0'), cx - 8, cy + 44);
  g.font = '12px "Press Start 2P",monospace'; g.fillStyle = '#ffe14a'; g.fillText(isUfo(p) ? 'U' : isTank(p) ? 'T' : p.spider ? 'S' : p.air ? (p.air === 'heli' ? 'H' : 'F') : p.gear === -1 ? 'R' : (Math.abs(p.vf) < .3 && !keys.KeyW && !touch.gas ? 'N' : p.gear), cx + 30, cy + 44);
  g.font = '7px "Press Start 2P",monospace'; g.fillStyle = '#aaa'; g.fillText('KM/H', cx, cy + 66); g.fillText('x1000 RPM', cx, cy - 30);
}
function drawMinimap() {
  const p = player, g = mm, S = 200, c = S / 2, k = .32 / (1 + ((p.air || isUfo(p)) && !isTank(p) ? Math.max(0, p.y - Math.max(0, groundH(p.x, p.z))) : 0) / 120);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S);
  g.save(); g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.clip();
  g.fillStyle = '#222'; g.fillRect(0, 0, S, S);
  const ch = Math.cos(p.h), sh = Math.sin(p.h);
  const a = -ch * k, b = -sh * k, cc = sh * k, d = -ch * k;
  g.setTransform(a, b, cc, d, c - (a * p.x + cc * p.z), c - (b * p.x + d * p.z));
  g.imageSmoothingEnabled = false;
  g.drawImage(mapCanvas, MAP_X0, MAP_Z0, MAPS, MAPS);
  drawMapExtras(g);
  drawHeliMap(g);
  drawWaveMap(g);
  drawBossMap(g);
  drawNukeMap(g);
  const blink = Math.floor(performance.now() / 200) % 2;
  for (const t of traffic) {
    if (t.mode === 'off') continue;
    if (t.police) g.fillStyle = t.mode === 'chase' ? (blink ? '#ff2020' : '#2060ff') : '#4a7aff';
    else g.fillStyle = t.mode === 'crashed' ? '#555' : '#bbb';
    const r = t.police ? 7 : 4; g.fillRect(t.x - r, t.z - r, r * 2, r * 2);
  }
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  drawCrownMap(g, c, c, c - 3, k);
  drawWaveRim(g, c, c, c - 3, k);
  drawBossRim(g, c, c, c - 3, k);
  drawNukeRim(g, c, c, c - 3, k);
  g.fillStyle = '#ffe14a'; g.strokeStyle = '#000'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(c, c - 9); g.lineTo(c + 6, c + 7); g.lineTo(c, c + 3); g.lineTo(c - 6, c + 7); g.closePath(); g.fill(); g.stroke();
  g.lineWidth = 4; g.strokeStyle = wanted ? (Math.floor(performance.now() / 200) % 2 ? '#ff2020' : '#2060ff') : '#d8d8e0';
  g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.stroke();
}
function drawHUD() {
  drawSpeedo(); drawMinimap();
  $('dmg').style.width = (player.damage * 100) + '%';
  $('fel').style.width = (felony * 100) + '%';
  if (isTank(player)) { const d = $('depth'); d.classList.remove('hidden'); d.textContent = player.form.cd > 0 ? 'TANK · LADDAR...' : 'TANK · SPACE = SKJUT'; }
  else if (isUfo(player)) { const d = $('depth'); d.classList.remove('hidden'); d.textContent = `RYMDSKEPP · HÖJD ${Math.max(0, Math.round(player.y - Math.max(0, groundH(player.x, player.z))))} M`; }
  else if (player.spider) { const d = $('depth'), agl = Math.max(0, Math.round(player.y - Math.max(0, groundH(player.x, player.z)))); d.classList.toggle('hidden', agl < 2); d.textContent = `HÖJD ${agl} M`; }
  else if (player.air) { const d = $('depth'); d.classList.remove('hidden'); d.textContent = `HÖJD ${Math.max(0, Math.round(player.y - Math.max(0, groundH(player.x, player.z))))} M` + (player.air === 'plane' ? ` · GAS ${Math.round(player.thr * 100)}%` : ''); }
}

// ---------------------------------------------------------------- showroom
const show = { table: new THREE.Group(), car: null, ang: 0 };
function buildShowroom() {
  const S = showScene;
  S.background = new THREE.Color('#12061e');
  S.fog = new THREE.Fog('#12061e', 30, 80);
  S.add(new THREE.HemisphereLight(0xffd0ff, 0x302040, .7));
  const d = new THREE.DirectionalLight(0xffffff, .7); d.position.set(3, 6, 4); S.add(d);
  const pl = new THREE.PointLight(0x30e8ff, 1.2, 25); pl.position.set(-5, 3, -3); S.add(pl);
  const pl2 = new THREE.PointLight(0xff3fa4, 1.2, 25); pl2.position.set(5, 3, 3); S.add(pl2);
  // backdrop: synthwave sunset
  const c = makeCanvas(512, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#12061e'); gr.addColorStop(.45, '#5a1a6a'); gr.addColorStop(.62, '#ff5a8a'); gr.addColorStop(.7, '#ffb03b'); gr.addColorStop(.71, '#1a0a2a'); gr.addColorStop(1, '#0a0412');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  for (const sx of [128, 384]) {
    const sg = g.createLinearGradient(0, 100, 0, 180); sg.addColorStop(0, '#ffe14a'); sg.addColorStop(1, '#ff3fa4');
    g.fillStyle = sg; g.beginPath(); g.arc(sx, 180, 52, Math.PI, 0); g.fill();
    g.fillStyle = '#5a1a6a'; for (let y = 150; y < 180; y += 7) g.fillRect(sx - 60, y, 120, 2 + (y - 150) / 8);
  }
  g.strokeStyle = '#ff3fa4'; g.lineWidth = 1;
  for (let y = 182; y < 256; y += (y - 175) * .35) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  for (let x = -512; x < 1024; x += 32) { g.beginPath(); g.moveTo(256 + (x - 256) * .15, 182); g.lineTo(x, 256); g.stroke(); }
  g.fillStyle = '#0a0412';
  for (const px of [40, 230, 300, 470]) { g.fillRect(px, 110, 4, 72); for (let k = 0; k < 6; k++) { g.save(); g.translate(px + 2, 110); g.rotate(k / 6 * Math.PI * 2); g.fillRect(0, -2, 26, 4); g.restore(); } }
  const bt = new THREE.CanvasTexture(c); bt.magFilter = THREE.NearestFilter; bt.wrapS = THREE.RepeatWrapping; bt.repeat.x = 2;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 36, 24, 1, true), new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide, fog: false }));
  back.position.y = 8; S.add(back);
  // floor
  const fc = makeCanvas(64, 64), fg = fc.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { fg.fillStyle = (x + y) % 2 ? '#1a0d2a' : '#2a1640'; fg.fillRect(x * 8, y * 8, 8, 8); }
  const ft = texFrom(fc, true); ft.repeat.set(8, 8);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), ps1(new THREE.MeshLambertMaterial({ map: ft })));
  floor.rotation.x = -Math.PI / 2; S.add(floor);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, .25, 24), ps1(new THREE.MeshLambertMaterial({ color: '#3a3a48' })));
  disc.position.y = .12; show.table.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.75, .07, 4, 32), new THREE.MeshBasicMaterial({ color: '#ff3fa4' }));
  ring.rotation.x = Math.PI / 2; ring.position.y = .2; S.add(ring);
  S.add(show.table);
}
function updatePreview() {
  if (show.car) show.table.remove(show.car.root);
  if (!sel.colors.length) rerollColors();
  const cv = CARS[sel.car];
  show.car = cv.air ? buildAircraft(cv.air, sel.colors[sel.col]) : buildCar(cv.id, TIRES[sel.tire], sel.colors[sel.col]);
  if (cv.air) show.car.root.scale.setScalar(cv.air === 'plane' ? .6 : .8);
  show.car.root.position.y = .25;
  show.table.add(show.car.root);
}
function updateShowroom(dt) {
  show.ang += dt * .35;
  show.table.rotation.y += dt * .5;
  if (show.car) { if (show.car.rotor) show.car.rotor.rotation.y += dt * 12; if (show.car.tailRotor) show.car.tailRotor.rotation.x += dt * 20; if (show.car.prop) show.car.prop.rotation.z += dt * 25; }
  if (show.car) { const t = performance.now() / 1000; for (const w of show.car.wheels) w.mesh.rotation.x += dt * 2; if (show.car.tire.id === 'balloon') show.car.tilt.position.y = Math.abs(Math.sin(t * 3)) * .12; else show.car.tilt.position.y = 0; }
  const r = 11, a = .6 + Math.sin(show.ang) * .35;
  const off = screen === 'garage' && innerWidth > 800 ? 3.2 : 0;
  showCam.position.set(Math.sin(a) * r + off * Math.cos(a), 3.4, Math.cos(a) * r - off * Math.sin(a));
  showCam.lookAt(off * Math.cos(a), 1.0, -off * Math.sin(a));
}

// ---------------------------------------------------------------- UI
const screens = { menu: 'sMenu', select: 'sSelect', garage: 'sGarage', pause: 'sPause', over: 'sOver' };
let menuIdx = 0, gRow = 0;
function setScreen(s) {
  screen = s;
  for (const k in screens) $(screens[k]).classList.toggle('on', k === s);
  $('hud').classList.toggle('hidden', !(s === 'play'));
  $('touch').classList.toggle('on', s === 'play');
  document.body.classList.toggle('playing', s === 'play');
  if (s !== 'play') { resetTouch(); seaSilence(); airSilence(); }
  if (s === 'menu' || s === 'select' || s === 'garage') clearBFX();
  if (s === 'select') refreshSelect();
  if (s === 'garage') refreshGarage();
  if (s === 'menu' || s === 'select' || s === 'garage') {
    if (engineSnd && AudioSys.ctx) engineSnd.setVol(0);
    if (AudioSys.ctx) { AudioSys.sirG.gain.value = 0; AudioSys.scrG.gain.value = 0; AudioSys.traffic.setVol(0); }
  }
  if (s === 'pause' && AudioSys.ctx) { if (engineSnd) engineSnd.setVol(0); AudioSys.sirG.gain.value = 0; AudioSys.scrG.gain.value = 0; AudioSys.traffic.setVol(0); }
}
function rerollColors() {
  const h0 = Math.random();
  sel.colors = [0, 1, 2].map(i => '#' + new THREE.Color().setHSL((h0 + i / 3 + rand(-.06, .06) + 1) % 1, rand(.6, .95), rand(.38, .58)).getHexString());
}
function statRows(car, tire, eng) {
  if (car.air) { const row = (n, f, v) => `<span>${n}</span><div class="sb"><i style="width:${clamp(f, 0, 1) * 100}%"></i></div><span class="sv">${v}</span>`; return row('TOPPFART', car.top / 300, car.top + ' KM/H') + row('ACCELERATION', car.acc, Math.round(car.acc * 100) + '%') + row('MANÖVRERING', car.man, Math.round(car.man * 100) + '%') + row('TÅLIGHET', car.durability / 1.4, Math.round(car.durability * 70) + '%'); }
  const top = Math.round(eng.top * tire.top), acc = eng.accel * tire.accel / car.mass, grip = car.grip * tire.grip;
  const row = (n, f, v) => `<span>${n}</span><div class="sb"><i style="width:${clamp(f, 0, 1) * 100}%"></i></div><span class="sv">${v}</span>`;
  return row('TOPPFART', top / 270, top + ' KM/H') + row('ACCELERATION', acc / 25, eng.hp + ' HK') + row('GREPP', grip / 1.15, Math.round(grip * 100) + '%') + row('TÅLIGHET', car.durability / 1.4, Math.round(car.durability * 70) + '%');
}
function refreshSelect() {
  const c = CARS[sel.car];
  $('carName').textContent = c.name; $('carDesc').textContent = c.desc; $('carIdx').textContent = `${sel.car + 1}/${CARS.length}`;
  $('carStats').innerHTML = statRows(c, TIRES[sel.tire], ENGINES[sel.eng]);
  updatePreview();
}
function refreshGarage() {
  const c = CARS[sel.car];
  const noParts = !!c.air;
  document.querySelectorAll('.grow[data-row="0"],.grow[data-row="1"]').forEach(r => r.classList.toggle('hidden', noParts));
  if (noParts) gRow = 2;
  document.querySelector('#sGarage .hdr').textContent = c.air ? 'HANGAREN' : 'GARAGET';
  $('gCarName').textContent = c.name;
  $('optTire').innerHTML = TIRES.map((t, i) => `<button class="opt ${i === sel.tire ? 'on' : ''}" data-tire="${i}">${t.name}<small>${t.desc}</small></button>`).join('');
  $('optEng').innerHTML = ENGINES.map((e, i) => `<button class="opt ${i === sel.eng ? 'on' : ''}" data-eng="${i}">${e.name}<small>${e.desc} · ${e.top} KM/H</small></button>`).join('');
  $('optCol').innerHTML = sel.colors.map((col, i) => `<button class="opt swatch ${i === sel.col ? 'on' : ''}" data-col="${i}" style="background:${col}"></button>`).join('');
  $('gStats').innerHTML = statRows(c, TIRES[sel.tire], ENGINES[sel.eng]);
  document.querySelectorAll('.grow').forEach(r => r.classList.toggle('cur', +r.dataset.row === gRow));
  updatePreview();
}
function changeCar(d) { sel.car = (sel.car + d + CARS.length) % CARS.length; refreshSelect(); }
function garageChange(d) {
  if (gRow === 0) sel.tire = (sel.tire + d + 3) % 3; else if (gRow === 1) sel.eng = (sel.eng + d + 3) % 3; else sel.col = (sel.col + d + 3) % 3;
  refreshGarage();
}
function doAct(act) {
  AudioSys.init();
  switch (act) {
    case 'start': setScreen('select'); break;
    case 'controls': $('ctrlBox').classList.toggle('hidden'); break;
    case 'back': setScreen('menu'); break;
    case 'toGarage': setScreen('garage'); break;
    case 'toSelect': setScreen('select'); break;
    case 'play': startGame(); break;
    case 'resume': setScreen('play'); break;
    case 'toGarageFromGame': setScreen('garage'); break;
    case 'toMenu': setScreen('menu'); break;
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act) doAct(b.dataset.act);
  if (b.dataset.tire !== undefined) { sel.tire = +b.dataset.tire; gRow = 0; refreshGarage(); }
  if (b.dataset.eng !== undefined) { sel.eng = +b.dataset.eng; gRow = 1; refreshGarage(); }
  if (b.dataset.col !== undefined) { sel.col = +b.dataset.col; gRow = 2; refreshGarage(); }
  if (b.id === 'reroll') { rerollColors(); gRow = 2; refreshGarage(); }
  if (b.id === 'prevCar') changeCar(-1);
  if (b.id === 'nextCar') changeCar(1);
  b.blur();
});
document.querySelectorAll('#mainList .mi').forEach((b, i) => b.addEventListener('mouseenter', () => { menuIdx = i; markMenu(); }));
function markMenu() { document.querySelectorAll('#mainList .mi').forEach((b, i) => b.classList.toggle('sel', i === menuIdx)); }

addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  const enter = e.code === 'Enter' || e.code === 'NumpadEnter';
  if (e.code === 'KeyP') { RES_H = RES_H === 240 ? 480 : 240; resize(); }
  if (e.code === 'KeyM') AudioSys.toggleMute();
  switch (screen) {
    case 'menu':
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { menuIdx = (menuIdx + 1) % 2; markMenu(); }
      if (enter) doAct(menuIdx === 0 ? 'start' : 'controls');
      break;
    case 'select':
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') changeCar(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') changeCar(1);
      if (enter) doAct('toGarage');
      if (e.code === 'Escape' || e.code === 'Backspace') doAct('back');
      break;
    case 'garage':
      if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !CARS[sel.car].air) { gRow = (gRow + 2) % 3; refreshGarage(); }
      if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !CARS[sel.car].air) { gRow = (gRow + 1) % 3; refreshGarage(); }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') garageChange(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') garageChange(1);
      if (e.code === 'KeyR') { rerollColors(); refreshGarage(); }
      if (enter) doAct('play');
      if (e.code === 'Escape' || e.code === 'Backspace') doAct('toSelect');
      break;
    case 'play':
      if (choiceKey(e)) break;
      if (e.code === 'Escape') setScreen('pause');
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') e.preventDefault();
      if (e.code === 'KeyV') camMode = (camMode + 1) % 3;
      if (e.code === 'KeyF') toggleForm('ufo');
      if (e.code === 'KeyC') toggleForm('tank');
      if (e.code === 'KeyX') toggleForm('spider');
      if (e.code === 'KeyB' && WV.st === 'idle' && !NK.active && !SEA.bossDead) startHippoWave(Math.random() < .5 ? 'hippo' : 'croc');
      if (e.code === 'KeyN' && WV.st === 'idle' && !NK.active) startNuke();
      if (e.code === 'KeyH') AudioSys.horn(.3);
      if (e.code === 'Digit2' || e.code === 'Numpad2') toggleDive();
      break;
    case 'pause':
      if (e.code === 'Escape' || enter) setScreen('play');
      break;
    case 'over':
      if (enter) doAct('play');
      break;
  }
});
addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('mousedown', e => { if (e.button === 0 && !IS_MOBILE) keys.Mouse0 = true; });
addEventListener('mouseup', e => { if (e.button === 0) keys.Mouse0 = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (screen === 'play') setScreen('pause'); });

// ---------------------------------------------------------------- touch controls
function resetTouch() {
  touch.steer = 0; touch.gas = false; touch.brake = false; touch.up = false; touch.down = false; touch.web = false; touch.shoot = false; stickId = null;
  $('stickKnob').style.transform = ''; for (const id of ['tGas', 'tBrake', 'tUp', 'tDn', 'tWeb', 'tShoot']) $(id).classList.remove('down');
}
let stickId = null, stickCx = 0, stickCy = 0;
const STICK_R = 50;
function stickMove(x, y) {
  let dx = x - stickCx, dy = y - stickCy; const d = Math.hypot(dx, dy);
  if (d > STICK_R) { dx *= STICK_R / d; dy *= STICK_R / d; }
  $('stickKnob').style.transform = `translate(${dx}px,${dy}px)`;
  let v = dx / STICK_R; v = Math.abs(v) < .08 ? 0 : v;           // dead zone
  touch.steer = -Math.sign(v) * Math.pow(Math.abs(v), 1.3);        // left = +1
}
(function setupTouch() {
  const zone = $('stickZone'), base = $('stickBase');
  zone.addEventListener('pointerdown', e => {
    e.preventDefault(); if (stickId !== null) return;
    stickId = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch (_) { }
    const r = base.getBoundingClientRect(); stickCx = r.left + r.width / 2; stickCy = r.top + r.height / 2;
    stickMove(e.clientX, e.clientY);
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === stickId) { e.preventDefault(); stickMove(e.clientX, e.clientY); } });
  const end = e => { if (e.pointerId === stickId) { stickId = null; touch.steer = 0; $('stickKnob').style.transform = ''; } };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('lostpointercapture', end);
  const btn = (el, key) => {
    const on = e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) { } touch[key] = true; el.classList.add('down'); AudioSys.init(); };
    const off = () => { touch[key] = false; el.classList.remove('down'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  };
  btn($('tGas'), 'gas'); btn($('tBrake'), 'brake'); btn($('tUp'), 'up'); btn($('tDn'), 'down'); btn($('tWeb'), 'web'); btn($('tShoot'), 'shoot');
  $('tDive').addEventListener('pointerdown', e => { e.preventDefault(); toggleDive(); });
  $('tUfo').addEventListener('pointerdown', e => { e.preventDefault(); toggleForm('ufo'); });
  $('tTank').addEventListener('pointerdown', e => { e.preventDefault(); toggleForm('tank'); });
  $('tSpd').addEventListener('pointerdown', e => { e.preventDefault(); toggleForm('spider'); });
  $('tPause').addEventListener('click', () => { if (screen === 'play') setScreen('pause'); });
  $('tCam').addEventListener('click', () => { camMode = (camMode + 1) % 3; });
  document.addEventListener('contextmenu', e => { if (IS_MOBILE) e.preventDefault(); });
  document.addEventListener('gesturestart', e => e.preventDefault());
})();

// ---------------------------------------------------------------- loop
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (screen === 'play' && PU.choosing) renderer.render(scene, camera);
  else if (screen === 'play') { update(dt); if (screen === 'play') drawHUD(); renderer.render(scene, camera); }
  else if (screen === 'pause' || screen === 'over') renderer.render(scene, camera);
  else if (screen !== 'loading') { updateShowroom(dt); renderer.render(showScene, showCam); }
}

// ---------------------------------------------------------------- boot
addEventListener('load', () => setTimeout(() => {
  buildCity();
  buildShowroom();
  rerollColors();
  updatePreview();
  resize();
  $('loading').remove();
  setScreen('menu');
  requestAnimationFrame(loop);
}, 30));
