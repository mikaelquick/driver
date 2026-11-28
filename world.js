'use strict';
/* =====================================================================
   WORLD  —  big map: zones, road network, terrain, suburbs, countryside
   ===================================================================== */
// road lattice (node indices, CELL spacing). City = 0..N, suburbs around it, countryside outside
const IMIN = -21, IMAX = 10, JMIN = -10, JMAX = 20, RI0 = -14;
const CI = [-14, -8, 0, 10], CJ = [-10, 4, 20];          // country roads (x = i*CELL / z = j*CELL)
const UX0 = -8 * CELL, UZ0 = -4 * CELL, UZ1 = 14 * CELL;  // urban (city + suburbs) bounds
const WX0 = IMIN * CELL - 90, WZ0 = JMIN * CELL - 60, WZ1 = JMAX * CELL + 60;  // world walls
const GX0 = UX0 - 50, GZ0 = UZ0 - 50, GS = 1760;          // painted urban ground canvas
const TS = 20, TX0 = -2300, TZ0 = -1300, TNX = Math.ceil((WATER_X - TX0) / TS), TNZ = Math.ceil((2200 - TZ0) / TS);
const MAP_X0 = -2000, MAP_Z0 = -1000, MAPS = 3720;        // minimap world range
const TILE = 240;
const HOUSE_COLS = ['#f4efe4', '#f8d8c0', '#cfe8e0', '#f6e7a8', '#e8d0e8', '#d8e8f8', '#ffffff', '#f0c8a8', '#c8dcc0', '#e8e0d0', '#ffd8e0', '#d0f0f0'];
const ROOF_COLS = ['#b4553a', '#a04a32', '#5a5a62', '#6a4a3a', '#3a5a6a', '#8a3a2a', '#c86a48'];
const BLK = new Map();
const blockAt = (i, j) => BLK.get(i * 1000 + j) || null;
const URBAN_CELLS = [];
const TREES = { pine: [], leafy: [], birch: [], bush: [], rock: [] };

// ---------------------------------------------------------------- zones
function cellZone(i, j) {
  if (i < IMIN || i >= IMAX || j < JMIN || j >= JMAX) return 'out';
  if (i >= 0 && i < N && j >= 0 && j < N) return 'city';
  if (i >= -8 && j >= -4 && j < 14) return 'sub';
  return 'country';
}
const urbanCell = (i, j) => { const z = cellZone(i, j); return z === 'city' || z === 'sub'; };
const isUrbanXZ = (x, z) => urbanCell(Math.floor(x / CELL), Math.floor(z / CELL));

// ---------------------------------------------------------------- road graph
const EW = JMAX - JMIN + 1, EH = new Uint8Array((IMAX - IMIN + 1) * EW), EV = new Uint8Array((IMAX - IMIN + 1) * EW);
const eIdx = (i, j) => (i - IMIN) * EW + (j - JMIN);
function hasH(i, j) { return i >= IMIN && i < IMAX && j >= JMIN && j <= JMAX && EH[eIdx(i, j)] === 1; }  // (i,j)-(i+1,j)
function hasV(i, j) { return i >= IMIN && i <= IMAX && j >= JMIN && j < JMAX && EV[eIdx(i, j)] === 1; }  // (i,j)-(i,j+1)
for (let i = IMIN; i <= IMAX; i++) for (let j = JMIN; j <= JMAX; j++) {
  if (i < IMAX) EH[eIdx(i, j)] = (urbanCell(i, j - 1) || urbanCell(i, j) || (CJ.includes(j) && i >= RI0)) ? 1 : 0;
  if (j < JMAX) EV[eIdx(i, j)] = (urbanCell(i - 1, j) || urbanCell(i, j) || CI.includes(i)) ? 1 : 0;
}
const validDir = (i, j, d) => d === 0 ? hasH(i, j) : d === 2 ? hasH(i - 1, j) : d === 1 ? hasV(i, j) : hasV(i, j - 1);
const nodeDeg = (i, j) => (validDir(i, j, 0) ? 1 : 0) + (validDir(i, j, 1) ? 1 : 0) + (validDir(i, j, 2) ? 1 : 0) + (validDir(i, j, 3) ? 1 : 0);
const urbanNode = (i, j) => urbanCell(i - 1, j - 1) || urbanCell(i, j - 1) || urbanCell(i - 1, j) || urbanCell(i, j);
const isLit = (i, j) => urbanNode(i, j) && nodeDeg(i, j) >= 3;
const NODES = [];
for (let i = IMIN; i <= IMAX; i++) for (let j = JMIN; j <= JMAX; j++) if (nodeDeg(i, j) > 0) NODES.push([i, j]);
function nearestNode(x, z) {
  const i = clamp(Math.round(x / CELL), IMIN, IMAX), j = clamp(Math.round(z / CELL), JMIN, JMAX);
  if (nodeDeg(i, j) > 0) return [i, j];
  let best = NODES[0], bd = 1e18;
  for (const n of NODES) { const d = (n[0] * CELL - x) ** 2 + (n[1] * CELL - z) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}
function nodesAround(x, z, d0, d1) { return NODES.filter(n => { const d = Math.hypot(n[0] * CELL - x, n[1] * CELL - z); return d > d0 && d < d1; }); }

// ---------------------------------------------------------------- noise & terrain
function hash2(a, b) { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) { return (vnoise(x, z) * .5 + vnoise(x * 2.03 + 17.1, z * 2.03 + 9.3) * .25 + vnoise(x * 4.07 + 3.7, z * 4.07 + 31.9) * .125) / .875; }
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const MTNS = [
  { x: -1620, z: -650, a: 150, s: 170 }, { x: -1580, z: -120, a: 195, s: 200 }, { x: -1720, z: 420, a: 170, s: 190 },
  { x: -1530, z: 930, a: 215, s: 210 }, { x: -1660, z: 1480, a: 165, s: 180 },
  { x: -990, z: -560, a: 95, s: 140 }, { x: -1000, z: 1040, a: 115, s: 150 }, { x: -1050, z: 1600, a: 60, s: 100 },
  { x: 460, z: -690, a: 40, s: 120 }, { x: -380, z: 1560, a: 48, s: 120 },
];
function urbanDist(x, z) { return Math.hypot(Math.max(UX0 - HALF - x, 0, x - CITY - HALF), Math.max(UZ0 - HALF - z, 0, z - UZ1 - HALF)); }
function lineDist(x, z) {
  let d = 1e9;
  const zl = Math.max(0, JMIN * CELL - z, z - JMAX * CELL);
  for (const i of CI) d = Math.min(d, Math.hypot(x - i * CELL, zl));
  const xl = Math.max(0, RI0 * CELL - x, x - IMAX * CELL);
  for (const j of CJ) d = Math.min(d, Math.hypot(z - j * CELL, xl));
  return d;
}
function landH(x, z) {
  const m = smooth(60, 140, urbanDist(x, z)) * smooth(30, 95, lineDist(x, z)) * (1 - smooth(700, 860, x));
  if (m <= 0) return 0;
  let h = (fbm(x * .0035 + 5.3, z * .0035 + 11.7) - .5) * 30 + (fbm(x * .012 + 1.1, z * .012 + 2.2) - .5) * 7;
  for (const o of MTNS) { const dx = x - o.x, dz = z - o.z, q = (dx * dx + dz * dz) / (o.s * o.s); if (q < 8) h += o.a * Math.exp(-q) * (.68 + .5 * fbm(x * .016 + o.x * .01, z * .016 + o.z * .01)); }
  const fade = 1 - smooth(560, 860, x);
  h += (smooth(-1840, -2120, x) + (smooth(-930, -1190, z) + smooth(1830, 2090, z)) * fade) * (190 + 150 * fbm(x * .009 + 3, z * .009 + 8));
  return h * m;
}
const TW1 = TNX + 1, TH = new Float32Array(TW1 * (TNZ + 1));
const tgx = ix => Math.min(TX0 + ix * TS, WATER_X);
function landGround(x, z) {
  if (x > UX0 - 28 && z > UZ0 - 28 && z < UZ1 + 28) return 0;
  const fx = (x - TX0) / TS, fz = (z - TZ0) / TS, ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0 || iz < 0 || ix >= TNX || iz >= TNZ) return 0;
  const u = fx - ix, v = fz - iz, b = iz * TW1 + ix;
  const h00 = TH[b], h10 = TH[b + 1], h01 = TH[b + TW1], h11 = TH[b + TW1 + 1];
  return u + v <= 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
}
function fieldAt(x, z) {
  if (x < RI0 * CELL - 40 || x > CITY - 70 || isUrbanXZ(x, z) || urbanDist(x, z) < 40) return -1;
  const fx = Math.floor((x + 4000) / 130), fz = Math.floor((z + 4000) / 95);
  if (hash2(fx, fz) > .5) return -1;
  const lx = x + 4000 - fx * 130, lz = z + 4000 - fz * 95;
  if (lx < 5 || lx > 125 || lz < 5 || lz > 90) return -2;
  return Math.floor(hash2(fz + 7, fx + 3) * 5);
}
const CROPS = ['#e2cc2a', '#d6b65a', '#86a83c', '#7a5634', '#c9b46a'];
const forestD = (x, z) => fbm(x * .0055 + 40, z * .0055 - 20);
function terrainColor(x, z, h, slope, c) {
  if (x > CITY + HALF + 6) return c.set('#e6d29a');
  const n = fbm(x * .05, z * .05);
  if (lineDist(x, z) < 12 && Math.abs(h) < 1.5) return c.set('#9d927e');
  if (h > 128 + n * 30) return c.set(slope > .55 ? '#c8ccd0' : '#f2f4f6');
  if (h > 62 + n * 30 || slope > .62) return c.set(n > .5 ? '#7c776e' : '#6a665e');
  const f = fieldAt(x, z);
  if (f >= 0 && slope < .25 && Math.abs(h) < 30) { c.set(CROPS[f]); return c.offsetHSL(0, 0, (n - .5) * .06); }
  if (forestD(x, z) > .55) { c.set('#3e5e2c'); return c.offsetHSL(0, 0, (n - .5) * .06); }
  c.set('#6a9a40').offsetHSL((n - .5) * .04, 0, (n - .5) * .1);
  const fl = hash2(Math.floor(x * 3), Math.floor(z * 3));
  if (fl < .05) c.lerp(_col.set(fl < .02 ? '#f4f0ff' : fl < .035 ? '#ff6aa0' : '#ffe14a'), .35);
  return c;
}
function inGroundRect(x, z) { return x > GX0 && x <= WATER_X + 1 && z > GZ0 && z < GZ0 + GS; }

function buildTerrain() {
  for (let iz = 0; iz <= TNZ; iz++) for (let ix = 0; ix <= TNX; ix++) TH[iz * TW1 + ix] = landH(tgx(ix), TZ0 + iz * TS);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const CH = 12, c = new THREE.Color(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3();
  const vy = (ix, iz) => { const h = TH[iz * TW1 + ix]; return inGroundRect(tgx(ix), TZ0 + iz * TS) ? h - .6 : h; };
  for (let cz = 0; cz < TNZ; cz += CH) for (let cx = 0; cx < TNX; cx += CH) {
    const pos = [], nor = [], col = [];
    const tri = (a, b, d) => {
      e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); nn.crossVectors(e1, e2).normalize();
      const mx = (a[0] + b[0] + d[0]) / 3, mz = (a[2] + b[2] + d[2]) / 3;
      terrainColor(mx, mz, (a[3] + b[3] + d[3]) / 3, 1 - nn.y, c);
      for (const p of [a, b, d]) { pos.push(p[0], p[1], p[2]); nor.push(nn.x, nn.y, nn.z); col.push(c.r, c.g, c.b); }
    };
    for (let iz = cz; iz < Math.min(TNZ, cz + CH); iz++) for (let ix = cx; ix < Math.min(TNX, cx + CH); ix++) {
      const x0 = tgx(ix), x1 = tgx(ix + 1), z0 = TZ0 + iz * TS, z1 = z0 + TS;
      if (x1 - x0 < .01) continue;
      const P = (i, k, x, z) => [x, vy(i, k), z, TH[k * TW1 + i]];
      const a = P(ix, iz, x0, z0), b = P(ix + 1, iz, x1, z0), d = P(ix, iz + 1, x0, z1), e = P(ix + 1, iz + 1, x1, z1);
      tri(a, d, b); tri(b, d, e);
    }
    if (!pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    const tm = new THREE.Mesh(g, mat); tm.userData.noCast = true; scene.add(tm);
  }
}

// ---------------------------------------------------------------- tiling helpers
const tileKey = (x, z) => Math.floor(x / TILE) * 1000 + Math.floor(z / TILE);
function mergeTiled(parts, mat) {
  const groups = new Map();
  for (const p of parts) {
    p.g.computeBoundingBox(); const bb = p.g.boundingBox;
    const k = tileKey((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2);
    let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(p);
  }
  for (const a of groups.values()) scene.add(new THREE.Mesh(merge(a), mat));
}
const _im = new THREE.Matrix4(), _iq = new THREE.Quaternion(), _ie = new THREE.Euler(), _iv = new THREE.Vector3(), _is = new THREE.Vector3();
function instTiled(geo, mat, list) { // entries: [x, y, z, rotY, scale, rotX, rotZ]
  if (!list.length) return;
  geo.computeBoundingSphere();
  const gr = geo.boundingSphere.radius + geo.boundingSphere.center.length();
  const groups = new Map();
  for (const it of list) { const k = tileKey(it[0], it[2]); let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(it); }
  for (const a of groups.values()) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, ms = 1;
    for (const it of a) { x0 = Math.min(x0, it[0]); x1 = Math.max(x1, it[0]); y0 = Math.min(y0, it[1]); y1 = Math.max(y1, it[1]); z0 = Math.min(z0, it[2]); z1 = Math.max(z1, it[2]); ms = Math.max(ms, it[4] || 1); }
    const g = geo.clone();
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + gr * ms);
    const im = new THREE.InstancedMesh(g, mat, a.length);
    a.forEach((it, i) => { _ie.set(it[5] || 0, it[3] || 0, it[6] || 0); _iq.setFromEuler(_ie); _iv.set(it[0], it[1], it[2]); _is.setScalar(it[4] || 1); _im.compose(_iv, _iq, _is); im.setMatrixAt(i, _im); });
    scene.add(im);
  }
}

// ---------------------------------------------------------------- suburbs
function roofGeo(L, W, H) { // ridge along X, base y=0, centred
  const x0 = -L / 2, x1 = L / 2, z0 = -W / 2, z1 = W / 2;
  const p = [x0, 0, z0, x0, H, 0, x1, H, 0, x0, 0, z0, x1, H, 0, x1, 0, z0,
    x0, 0, z1, x1, H, 0, x0, H, 0, x0, 0, z1, x1, 0, z1, x1, H, 0,
    x0, 0, z0, x0, 0, z1, x0, H, 0, x1, 0, z1, x1, 0, z0, x1, H, 0];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
function addRoof(P, cx, y, cz, L, W, H, col, alongZ) { const g = roofGeo(L, W, H); if (alongZ) g.rotateY(Math.PI / 2); g.translate(cx, y, cz); P.push({ g, c: col }); }

function planHouses(i, j) {
  const [x0, z0, x1, z1] = lotRect(i, j), pw = (x1 - x0) / 3, pd = (z1 - z0) / 3, out = [];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    if (a === 1 && b === 1) continue;
    if (srand() < .07) continue;
    const px0 = x0 + a * pw, pz0 = z0 + b * pd, px1 = px0 + pw, pz1 = pz0 + pd, pcx = (px0 + px1) / 2, pcz = (pz0 + pz1) / 2;
    let fx = 0, fz = 0; if (a === 0) fx = -1; else if (a === 2) fx = 1; else fz = b === 0 ? -1 : 1;
    const w = sr(10, 14), d = sr(8, 10.5), two = srand() < .3, sb = sr(5, 6.5);
    const ex = fx ? (fx < 0 ? px0 : px1) : pcx, ez = fz ? (fz < 0 ? pz0 : pz1) : pcz;
    const hcx = fx ? ex - fx * (sb + d / 2) : pcx, hcz = fz ? ez - fz * (sb + d / 2) : pcz;
    const hx = fx ? d / 2 : w / 2, hz = fx ? w / 2 : d / 2;
    const hs = { x0: hcx - hx, z0: hcz - hz, x1: hcx + hx, z1: hcz + hz, h: two ? 6.2 : 3.3, rh: sr(2, 3.2), col: spick(HOUSE_COLS), roof: spick(ROOF_COLS), fx, fz, chim: srand() < .35, parcel: [px0, pz0, px1, pz1] };
    const gs = srand() < .5 ? 1 : -1, lat = (w / 2 - 1.9) * gs; hs.lat = lat;
    if (fx) { const dz = hcz + lat; hs.drive = fx < 0 ? [px0 - 4, dz - 1.6, hs.x0, dz + 1.6] : [hs.x1, dz - 1.6, px1 + 4, dz + 1.6]; hs.tree = [ex - fx * 2.6, hcz - lat * .85]; }
    else { const dx = hcx + lat; hs.drive = fz < 0 ? [dx - 1.6, pz0 - 4, dx + 1.6, hs.z0] : [dx - 1.6, hs.z1, dx + 1.6, pz1 + 4]; hs.tree = [hcx - lat * .85, ez - fz * 2.6]; }
    hs.palm = srand() < .6;
    if (srand() < .35) { const bx = fx ? pcx - fx * (pw / 2 - 4) : pcx + sr(-4, 4), bz = fz ? pcz - fz * (pd / 2 - 4) : pcz + sr(-4, 4); hs.pool = fx ? [bx - 2, bz - 3.5, bx + 2, bz + 3.5] : [bx - 3.5, bz - 2, bx + 3.5, bz + 2]; }
    out.push(hs);
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  out.center = srand() < .5 ? { pool: [cx - 4, cz - 2.5, cx + 4, cz + 2.5] } : { pool: null };
  return out;
}
function paintHouses(g, X, Z, k, blk) {
  for (const hs of blk.houses) {
    const [a, b, c, d] = hs.parcel;
    g.fillStyle = (Math.round(a + b) % 2) ? '#6c9c46' : '#74a44c'; g.fillRect(X(a), Z(b), (c - a) * k, (d - b) * k);
    const [p, q, r, s] = hs.drive; g.fillStyle = '#b8b2a6'; g.fillRect(X(p), Z(q), (r - p) * k, (s - q) * k);
    if (hs.pool) { const [u, v, w, y] = hs.pool; g.fillStyle = '#f0ece0'; g.fillRect(X(u - 1), Z(v - 1), (w - u + 2) * k, (y - v + 2) * k); g.fillStyle = '#3ab4d8'; g.fillRect(X(u), Z(v), (w - u) * k, (y - v) * k); }
  }
  const cp = blk.houses.center && blk.houses.center.pool;
  if (cp) { const [u, v, w, y] = cp; g.fillStyle = '#e8e0d0'; g.fillRect(X(u - 2), Z(v - 2), (w - u + 4) * k, (y - v + 4) * k); g.fillStyle = '#2aa8d0'; g.fillRect(X(u), Z(v), (w - u) * k, (y - v) * k); }
}
function buildHouses(ctx, i, j, blk) {
  const { P, WA } = ctx;
  for (const hs of blk.houses) {
    WA.box(hs.x0, 0, hs.z0, hs.x1, hs.h, hs.z1, hs.col, 4, 3.5, null);
    const cx = (hs.x0 + hs.x1) / 2, cz = (hs.z0 + hs.z1) / 2, lx = hs.x1 - hs.x0, lz = hs.z1 - hs.z0, alongZ = hs.fx !== 0;
    addRoof(P, cx, hs.h, cz, (alongZ ? lz : lx) + 1, (alongZ ? lx : lz) + 1, hs.rh, hs.roof, alongZ);
    const door = (lat, w, h, col) => {
      if (hs.fx) { const x = hs.fx < 0 ? hs.x0 : hs.x1; boxMM(P, x - .08, 0, cz + lat - w / 2, x + .08, h, cz + lat + w / 2, col); }
      else { const z = hs.fz < 0 ? hs.z0 : hs.z1; boxMM(P, cx + lat - w / 2, 0, z - .08, cx + lat + w / 2, h, z + .08, col); }
    };
    door(hs.lat, 2.8, 2.3, '#e8e8e4'); door(-hs.lat * .35, 1, 2.1, spick(['#5a3a22', '#2a4a7a', '#8a2a2a', '#f0f0f0']));
    if (hs.chim) boxMM(P, cx + (alongZ ? 0 : lx * .25) - .4, hs.h, cz + (alongZ ? lz * .25 : 0) - .4, cx + (alongZ ? 0 : lx * .25) + .4, hs.h + hs.rh + .6, cz + (alongZ ? lz * .25 : 0) + .4, '#8a6a5a');
    addCol(hs.x0, hs.z0, hs.x1, hs.z1, hs.h + hs.rh);
    // hedge on one side of the parcel
    const [a, b, c, d] = hs.parcel;
    if (srand() < .6) {
      if (hs.fx) { boxMM(P, a + 1, 0, d - .5, c - 1, 1.1, d + .1, '#3a6a2a'); addCol(a + 1, d - .5, c - 1, d + .1, 1.1); }
      else { boxMM(P, c - .5, 0, b + 1, c + .1, 1.1, d - 1, '#3a6a2a'); addCol(c - .5, b + 1, c + .1, d - 1, 1.1); }
    }
    if (hs.palm) ctx.addPalm(hs.tree[0], hs.tree[1], .9); else { TREES.leafy.push([hs.tree[0], 0, hs.tree[1], sr(0, 6.28), sr(.7, 1.05)]); addCol(hs.tree[0] - .35, hs.tree[1] - .35, hs.tree[0] + .35, hs.tree[1] + .35, 7); }
  }
  const ce = blk.houses.center, [x0, z0, x1, z1] = lotRect(i, j), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (ce && ce.pool) { for (const [dx, dz] of [[-7, -5], [7, 5], [7, -5]]) ctx.addPalm(cx + dx, cz + dz, .9); }
  else for (let k = 0; k < 3; k++) { const tx = cx + sr(-6, 6), tz = cz + sr(-6, 6); TREES.leafy.push([tx, 0, tz, sr(0, 6.28), sr(.8, 1.2)]); addCol(tx - .35, tz - .35, tx + .35, tz + .35, 7); }
}
function buildShop(ctx, i, j) {
  const [x0, z0, x1, z1] = lotRect(i, j);
  const side = srand() < .5;
  if (side) { ctx.lowrise(x0 + 2, z0 + 2, x0 + 22, z1 - 2, sr(5, 8)); }
  else { ctx.lowrise(x0 + 2, z0 + 2, x1 - 2, z0 + 20, sr(5, 8)); }
  const sx = side ? x0 + 23 : (x0 + x1) / 2, sz = side ? (z0 + z1) / 2 : z0 + 21;
  boxPart(ctx.P, .4, 7, .4, sx + (side ? 1 : 0), 3.5, sz + (side ? 0 : 1), '#888');
  boxPart(ctx.GL, 3.4, 1.4, .3, sx + (side ? 1 : 0), 7.4, sz + (side ? 0 : 1), spick(NEON));
}

// ---------------------------------------------------------------- countryside
function buildFarms(ctx) {
  const { P } = ctx, cands = [];
  for (const j of CJ) for (let x = RI0 * CELL + 120; x < CITY - 160; x += 230) for (const s of [-1, 1]) cands.push([x + sr(-40, 40), j * CELL, 1, 0, s]);
  for (const i of CI) if (i !== 10) for (let z = JMIN * CELL + 120; z < JMAX * CELL - 120; z += 230) for (const s of [-1, 1]) cands.push([i * CELL, z + sr(-40, 40), 0, 1, s]);
  let n = 0;
  for (const [rx, rz, ux, uz, s] of cands) {
    if (srand() > .3) continue;
    const vx = uz * s, vz = -ux * s;  // away from road (perpendicular)
    const fx = rx + vx * 48, fz = rz + vz * 48;
    if (urbanDist(fx, fz) < 70 || isUrbanXZ(fx, fz) || fx > CITY - 80 || Math.abs(landH(fx, fz)) > 8 || lineDist(fx, fz) < 40) continue;
    if (FARMS.some(f => Math.hypot(f.x - fx, f.z - fz) < 140)) continue;
    const at = (u, v) => [fx + ux * u + vx * v, fz + uz * u + vz * v];
    const rot = Math.atan2(ux, uz);
    const base = (x, z) => landGround(x, z);
    // barn
    { const [bx, bz] = at(6, 4), y = base(bx, bz) - .4, L = 16, W = 10, H = 6;
      const parts = [];
      boxPart(parts, W, H + 1, L, 0, (H + 1) / 2 - 1, 0, '#8b2a1e');
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) boxPart(parts, .3, H + 1, .3, a * W / 2, (H + 1) / 2 - 1, b * L / 2, '#f4f4f0');
      boxPart(parts, .2, 3.6, 4, W / 2 + .05, 1.6, 0, '#7a2218'); boxPart(parts, .25, .3, 4.3, W / 2 + .08, 3.5, 0, '#f4f4f0');
      boxPart(parts, .25, 3.8, .3, W / 2 + .08, 1.7, -2.05, '#f4f4f0'); boxPart(parts, .25, 3.8, .3, W / 2 + .08, 1.7, 2.05, '#f4f4f0');
      boxPart(parts, .25, .3, 5.5, W / 2 + .1, 1.7, 0, '#f4f4f0', 0.75); boxPart(parts, .25, .3, 5.5, W / 2 + .1, 1.7, 0, '#f4f4f0', -0.75);
      const g = merge(parts); g.rotateY(rot); g.translate(bx, y, bz); P.push({ g, c: '#ffffff' });
      const r = roofGeo(L + 1, W + 1.2, 4); r.rotateY(rot + Math.PI / 2); r.translate(bx, y + H, bz); P.push({ g: r, c: '#3a3a3c' });
      const [cx0, cz0] = at(6 - L / 2, 4 - W / 2), [cx1, cz1] = at(6 + L / 2, 4 + W / 2);
      addCol(Math.min(cx0, cx1), Math.min(cz0, cz1), Math.max(cx0, cx1), Math.max(cz0, cz1), H + 4); }
    // farmhouse
    { const [hx, hz] = at(-22, -4), y = base(hx, hz) - .4, L = 10, W = 8, H = 5, col = spick(['#e8c860', '#f4f0e8', '#c8d8e8', '#e8b080']);
      const parts = []; boxPart(parts, W, H + 1, L, 0, (H + 1) / 2 - 1, 0, col);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) boxPart(parts, .25, H + 1, .25, a * W / 2, (H + 1) / 2 - 1, b * L / 2, '#ffffff');
      for (const z of [-2.5, 2.5]) for (const yy of [1.6, 3.8]) boxPart(parts, .1, 1, .9, W / 2 + .05, yy, z, '#2b3d5c');
      boxPart(parts, .12, 2.1, 1, W / 2 + .05, 1, 0, '#5a3a22');
      const g = merge(parts); g.rotateY(rot); g.translate(hx, y, hz); P.push({ g, c: '#ffffff' });
      const r = roofGeo(L + 1, W + 1, 3); r.rotateY(rot + Math.PI / 2); r.translate(hx, y + H, hz); P.push({ g: r, c: '#6a2a1a' });
      const [cx0, cz0] = at(-22 - L / 2, -4 - W / 2), [cx1, cz1] = at(-22 + L / 2, -4 + W / 2);
      addCol(Math.min(cx0, cx1), Math.min(cz0, cz1), Math.max(cx0, cx1), Math.max(cz0, cz1), H + 3);
      TREES.leafy.push([hx + vx * 9, base(hx + vx * 9, hz + vz * 9), hz + vz * 9, 0, 1.2]); }
    // silo
    { const [sx, sz] = at(20, 10), y = base(sx, sz) - .4;
      const c1 = new THREE.CylinderGeometry(2.6, 2.6, 13, 10); c1.translate(sx, y + 6.5, sz); P.push({ g: c1, c: '#b8bcc0' });
      const c2 = new THREE.SphereGeometry(2.6, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); c2.translate(sx, y + 13, sz); P.push({ g: c2, c: '#9a9ea4' });
      addCol(sx - 2.6, sz - 2.6, sx + 2.6, sz + 2.6, 15.6); }
    // tractor
    { const [tx, tz] = at(-6, -10), y = base(tx, tz), parts = [];
      boxPart(parts, 1.3, 1, 2.4, 0, 1.2, .2, '#2e8a2e'); boxPart(parts, 1.2, 1.3, 1.1, 0, 2.2, -.6, '#2e8a2e'); boxPart(parts, 1.1, .9, .9, 0, 2.2, -.6, '#1d2b3a');
      for (const sx of [-1, 1]) { const w1 = new THREE.CylinderGeometry(.75, .75, .5, 10); w1.rotateZ(Math.PI / 2); w1.translate(sx * .8, .75, -.7); parts.push({ g: w1, c: '#1a1a1a' }); const w2 = new THREE.CylinderGeometry(.45, .45, .35, 8); w2.rotateZ(Math.PI / 2); w2.translate(sx * .75, .45, 1.1); parts.push({ g: w2, c: '#1a1a1a' }); }
      boxPart(parts, .12, .8, .12, .3, 2.2, 1.0, '#333');
      const g = merge(parts); g.rotateY(rot + sr(-.5, .5)); g.translate(tx, y, tz); P.push({ g, c: '#ffffff' }); addCol(tx - 1.3, tz - 1.3, tx + 1.3, tz + 1.3, 3); }
    // hay bales & fence posts
    for (let k = 0; k < 8; k++) { const [hx, hz] = at(sr(-40, 40), sr(22, 60)); if (fieldAt(hx, hz) < 0) continue; const y = base(hx, hz); const cy = new THREE.CylinderGeometry(.75, .75, 1.2, 9); cy.rotateZ(Math.PI / 2); cy.rotateY(sr(0, 3)); cy.translate(hx, y + .7, hz); P.push({ g: cy, c: spick(['#e8dca0', '#f0f0e8']) }); addCol(hx - .7, hz - .7, hx + .7, hz + .7, 1.5); }
    for (let u = -34; u <= 34; u += 4) { const [px, pz] = at(u, 16); boxPart(P, .15, 1.1, .15, px, base(px, pz) + .5, pz, '#7a5a3a'); }
    { const [a0, b0] = at(-34, 16), [a1, b1] = at(34, 16); const g = new THREE.BoxGeometry(68, .1, .08); g.rotateY(rot + Math.PI / 2); g.translate((a0 + a1) / 2, base((a0 + a1) / 2, (b0 + b1) / 2) + .8, (b0 + b1) / 2); P.push({ g, c: '#8a6a4a' }); }
    FARMS.push({ x: fx, z: fz }); n++;
  }
}
const FARMS = [];

function plantForests() {
  const ok = (x, z) => !(x > UX0 - 60 && z > UZ0 - 60 && z < UZ1 + 60) && x < 840;
  for (let x = TX0 + 15; x < 860; x += 15) for (let z = TZ0 + 15; z < 2190; z += 15) {
    const px = x + sr(-6, 6), pz = z + sr(-6, 6);
    if (!ok(px, pz)) continue;
    const fd = forestD(px, pz), forest = fd > .56;
    if (!forest && srand() > .014) continue;
    if (fieldAt(px, pz) !== -1 || lineDist(px, pz) < 16 || FARMS.some(f => Math.abs(f.x - px) < 45 && Math.abs(f.z - pz) < 45)) continue;
    const h = landGround(px, pz); if (h > 118) continue;
    if (Math.abs(landGround(px + 3, pz) - h) > 2.4 || Math.abs(landGround(px, pz + 3) - h) > 2.4) continue;
    const r = srand(), kind = h > 50 || fd > .7 ? (r < .85 ? 'pine' : 'birch') : r < .5 ? 'pine' : r < .8 ? 'leafy' : 'birch';
    const s = sr(.75, 1.45);
    TREES[kind].push([px, h - .2, pz, sr(0, 6.28), s]);
    addCol(px - .35, pz - .35, px + .35, pz + .35, 8 * s);
    if (srand() < .1) TREES.bush.push([px + sr(-3, 3), h - .1, pz + sr(-3, 3), sr(0, 6.28), sr(.7, 1.4)]);
  }
  // rocks on mountains & in meadows
  for (let k = 0; k < 2600; k++) {
    const x = sr(TX0 + 40, 820), z = sr(TZ0 + 40, 2160); if (!ok(x, z) || lineDist(x, z) < 14) continue;
    const h = landGround(x, z); if (h < 30 && srand() > .15) continue;
    const s = h > 40 ? sr(1, 4.5) : sr(.5, 1.4);
    TREES.rock.push([x, h - s * .3, z, sr(0, 6.28), s, sr(-.3, .3), sr(-.3, .3)]);
    if (s > 1) addCol(x - s * .7, z - s * .7, x + s * .7, z + s * .7, s * 1.2);
  }
}
function buildTreeMeshes() {
  const pine = [], leafy = [], birch = [], bush = [], rock = [];
  boxPart(pine, .35, 1.8, .35, 0, .9, 0, '#5a3e24');
  for (const [r, h, y, c] of [[2.3, 3.6, 3.2, '#1f4a28'], [1.75, 3.0, 4.9, '#24552c'], [1.1, 2.4, 6.5, '#2b6332']]) { const g = new THREE.ConeGeometry(r, h, 7); g.translate(0, y, 0); pine.push({ g, c }); }
  boxPart(leafy, .4, 3, .4, 0, 1.5, 0, '#5a4028');
  { const g = new THREE.IcosahedronGeometry(2.5, 0); g.translate(0, 4.3, 0); leafy.push({ g, c: '#3f7a2a' }); const g2 = new THREE.IcosahedronGeometry(1.7, 0); g2.translate(1.1, 5.4, .6); leafy.push({ g: g2, c: '#4a8a30' }); }
  boxPart(birch, .26, 4.6, .26, 0, 2.3, 0, '#ece8e0'); boxPart(birch, .28, .14, .28, 0, 1.4, 0, '#222'); boxPart(birch, .28, .14, .28, 0, 2.9, 0, '#222');
  { const g = new THREE.IcosahedronGeometry(1.6, 0); g.scale(1, 1.4, 1); g.translate(0, 5, 0); birch.push({ g, c: '#7ab040' }); }
  { const g = new THREE.IcosahedronGeometry(1, 0); g.scale(1.2, .8, 1.2); g.translate(0, .5, 0); bush.push({ g, c: '#3e7028' }); }
  { const g = new THREE.DodecahedronGeometry(1, 0); g.scale(1, .7, 1); rock.push({ g, c: '#7a766e' }); }
  instTiled(merge(pine), M.vc, TREES.pine); instTiled(merge(leafy), M.vc, TREES.leafy); instTiled(merge(birch), M.vc, TREES.birch);
  instTiled(merge(bush), M.vc, TREES.bush); instTiled(merge(rock), M.vc, TREES.rock);
}

// ---------------------------------------------------------------- minimap
function buildMapCanvas() {
  const S = 1024, k = S / MAPS, c = makeCanvas(S, S), g = c.getContext('2d');
  const X = v => (v - MAP_X0) * k, Z = v => (v - MAP_Z0) * k, st = 10, col = new THREE.Color();
  for (let x = MAP_X0; x < MAP_X0 + MAPS; x += st) for (let z = MAP_Z0; z < MAP_Z0 + MAPS; z += st) {
    if (x > WATER_X) {
      const h = (x < SX1 && z > SZ0 && z < SZ1) ? seaH(x, z) : -20;
      g.fillStyle = h > 0 ? (h > 1.4 ? '#4f8a3a' : '#d9c88e') : h > -4 ? '#2a8ab0' : '#1a6e9a';
    } else {
      const h = landGround(x, z), sl = Math.min(1, (Math.abs(landGround(x + 4, z) - h) + Math.abs(landGround(x, z + 4) - h)) / 6);
      terrainColor(x, z, h, sl * .7, col); col.multiplyScalar(.78); g.fillStyle = '#' + col.getHexString();
    }
    g.fillRect(X(x), Z(z), st * k + 1, st * k + 1);
  }
  for (const [key, b] of BLK) {
    const i = Math.round(key / 1000), j = key - i * 1000, [x0, z0, x1, z1] = lotRect(i, j), t = b.type;
    g.fillStyle = t === 'park' ? '#3f7a32' : t === 'down' ? '#5a5f70' : t === 'deco' ? '#8a5a7a' : t === 'house' ? '#6a8a58' : t === 'shop' ? '#6a6a78' : '#5b6058';
    g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k);
  }
  g.fillStyle = '#e8e8e8';
  for (let i = IMIN; i <= IMAX; i++) for (let j = JMIN; j <= JMAX; j++) {
    if (hasH(i, j)) g.fillRect(X(i * CELL - HALF), Z(j * CELL - HALF), (CELL + ROAD) * k, ROAD * k);
    if (hasV(i, j)) g.fillRect(X(i * CELL - HALF), Z(j * CELL - HALF), ROAD * k, (CELL + ROAD) * k);
  }
  return c;
}
