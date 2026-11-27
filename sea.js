'use strict';
/* =====================================================================
   SEA  —  seabed terrain, islands, boats, underwater life, diving
   ===================================================================== */
const SX0 = WATER_X, SX1 = WATER_X + 700, SZ0 = -300, SZ1 = CITY + 300;
const ISLANDS = [
  { x: WATER_X + 170, z: 170, r: 75, top: 2.6 },
  { x: WATER_X + 310, z: 640, r: 100, top: 3.2 },
  { x: WATER_X + 480, z: 290, r: 65, top: 2.2 },
  { x: WATER_X + 540, z: 960, r: 85, top: 2.8 },
];
const MOUNTS = [
  { x: WATER_X + 250, z: 420, a: 18, s: 42 },
  { x: WATER_X + 420, z: 780, a: 20, s: 55 },
  { x: WATER_X + 160, z: 930, a: 14, s: 34 },
  { x: WATER_X + 580, z: 560, a: 19, s: 48 },
  { x: WATER_X + 360, z: 60, a: 15, s: 40 },
  { x: WATER_X + 110, z: 520, a: 9, s: 25 },
];
function mountC(x, z) {
  let m = 0;
  for (const o of MOUNTS) { const dx = x - o.x, dz = z - o.z; m += o.a * Math.exp(-(dx * dx + dz * dz) / (o.s * o.s)) * (.82 + .18 * Math.sin(dx * .21) * Math.cos(dz * .17)); }
  return m;
}
function seaH(x, z) {
  const d = x - WATER_X; if (d <= 0) return 0;
  let h = -.5 - Math.min(d * .11, 24);
  const nf = clamp(d / 50, 0, 1);
  h += nf * (Math.sin(x * .045 + 1.3) * Math.cos(z * .052) * 1.6 + Math.sin(x * .013 + z * .021) * 2.6 + Math.sin(z * .11 + x * .03) * .6);
  h += mountC(x, z);
  for (const is of ISLANDS) {
    const dx = x - is.x, dz = z - is.z;
    const r = Math.hypot(dx, dz) * (1 + .14 * Math.sin(Math.atan2(dz, dx) * 3 + is.x * .1));
    if (r < is.r) { const t = 1 - r / is.r, s = t * t * (3 - 2 * t); h = lerp(h, is.top + Math.sin(x * .2) * Math.cos(z * .25) * .3, Math.min(1, s * 1.7)); }
  }
  return h;
}
function groundH(x, z) { return x > WATER_X ? seaH(x, z) : 0; }

// ---------------------------------------------------------------- static build
function buildSeaStatic(P, addPalm) {
  // ----- terrain
  const g = new THREE.PlaneGeometry(SX1 - SX0, SZ1 - SZ0, 70, 150);
  g.rotateX(-Math.PI / 2); g.translate((SX0 + SX1) / 2, 0, (SZ0 + SZ1) / 2);
  const pos = g.attributes.position, cols = new Float32Array(pos.count * 3), c = new THREE.Color(), c2 = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = seaH(x, z); pos.setY(i, h);
    if (h > 1.4) c.set('#5f9a3f');
    else if (h > -.3) c.set('#ecdca6');
    else {
      c.set('#d8c48e').lerp(c2.set('#7d8a6a'), clamp(-h / 26, 0, 1));
      const m = mountC(x, z); if (m > 5) c.lerp(c2.set('#6e6a62'), clamp((m - 5) / 8, 0, .85));
    }
    const n = .9 + Math.random() * .2; cols[i * 3] = c.r * n; cols[i * 3 + 1] = c.g * n; cols[i * 3 + 2] = c.b * n;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));

  // ----- underwater decoration
  const CP = [];
  const cyl = (rt, rb, h, seg, c) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, h / 2, 0); return g; };
  const place = (g, x, y, z, ry = Math.random() * 6.28, col) => { g.rotateY(ry); g.translate(x, y, z); CP.push({ g, c: col }); };
  function coral(x, z) {
    const h = seaH(x, z); if (h > -1.6 || h < -26) return;
    const t = Math.random();
    if (t < .22) {
      const col = pick(['#ff5a8a', '#ff8a3a', '#c050ff', '#ffd040', '#ff3050', '#ff70d0']);
      for (let k = 0; k < 5; k++) { const len = rand(.7, 1.7), gg = cyl(.07, .12, len, 5); gg.rotateZ(rand(-.7, .7)); place(gg, x + rand(-.3, .3), h, z + rand(-.3, .3), undefined, col); }
    } else if (t < .37) {
      const gg = new THREE.SphereGeometry(rand(.5, 1.1), 7, 5); gg.scale(1, .6, 1); place(gg, x, h, z, 0, pick(['#e0a060', '#a0c060', '#d07090', '#f0c080']));
    } else if (t < .5) {
      const gg = new THREE.BoxGeometry(rand(1.2, 2), rand(1, 1.8), .05); gg.translate(0, .8, 0); place(gg, x, h, z, undefined, pick(['#b040d0', '#ff6040', '#ffb020']));
    } else if (t < .68) {
      const col = pick(['#3a7a2a', '#5a8a20', '#2e6a3a']);
      for (let k = 0; k < 4; k++) { const H = rand(3, 9), gg = new THREE.BoxGeometry(.28, H, .04); gg.translate(0, H / 2, 0); gg.rotateZ(rand(-.12, .12)); place(gg, x + rand(-1, 1), h, z + rand(-1, 1), undefined, col); }
    } else if (t < .78) {
      const col = pick(['#ffcc30', '#30d0ff', '#ff4aa0']);
      for (let k = 0; k < 4; k++) place(cyl(.12, .14, rand(.5, 1.3), 6), x + rand(-.4, .4), h, z + rand(-.4, .4), 0, col);
    } else if (t < .9) {
      const gg = new THREE.DodecahedronGeometry(rand(.8, 3.2), 0); gg.scale(1, rand(.5, 1), 1); place(gg, x, h, z, undefined, pick(['#6a665e', '#7a7468', '#5a5650']));
    } else {
      const col = pick(['#ff7a20', '#ff3040', '#ffd020']);
      const a = new THREE.BoxGeometry(.9, .06, .18), b = new THREE.BoxGeometry(.18, .06, .9);
      const r = Math.random() * 6.28; place(a, x, h + .04, z, r, col); place(b, x, h + .04, z, r, col);
      const an = new THREE.ConeGeometry(.35, .6, 6); an.translate(0, .3, 0); place(an, x + 1, h, z + .5, 0, '#ff8ad0');
    }
  }
  for (let k = 0; k < 1800; k++) coral(rand(SX0 + 10, SX1 - 10), rand(SZ0 + 10, SZ1 - 10));
  for (const m of [...MOUNTS, ...ISLANDS]) for (let k = 0; k < 110; k++) { const a = rand(0, 6.28), r = rand(5, (m.s || m.r) * 1.3); coral(m.x + Math.cos(a) * r, m.z + Math.sin(a) * r); }
  // big boulders on the underwater mountains ("berg")
  for (const m of MOUNTS) for (let k = 0; k < 9; k++) {
    const a = rand(0, 6.28), r = rand(0, m.s * .7), x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r, h = seaH(x, z);
    if (h > -2) continue;
    const gg = new THREE.DodecahedronGeometry(rand(3, 7), 0); gg.scale(1, rand(.6, 1.4), 1); place(gg, x, h - 1, z, undefined, pick(['#5e5a54', '#6e685e', '#4e4a46']));
  }
  // shipwreck
  { const x = WATER_X + 200, z = 560, h = seaH(x, z); const W = [];
    boxPart(W, 5, 2.4, 16, 0, 1.2, 0, '#5a3a22'); boxPart(W, 4.4, .2, 14, 0, 2.4, 0, '#6a4a2a'); boxPart(W, 3, 2, 4, 0, 3.4, -3, '#4a3020');
    boxPart(W, .4, 9, .4, 0, 6, 2, '#4a3020', .3); boxPart(W, 5, .3, .3, 0, 8, 2.5, '#4a3020');
    const wg = merge(W); wg.rotateZ(.35); wg.rotateY(.8); wg.translate(x, h - .4, z); CP.push({ g: wg, c: '#ffffff' });
    const chest = new THREE.BoxGeometry(1.2, .8, .8); chest.translate(x + 6, h + .4, z + 3); CP.push({ g: chest, c: '#c8961e' }); }
  // merge(CP) uses per-part colour; wreck part was merged with own colours -> re-merge keeps first colour, so add separately
  const wreck = CP.find(p => p.c === '#ffffff'); const rest = CP.filter(p => p !== wreck);
  scene.add(new THREE.Mesh(merge(rest), M.vc));
  if (wreck) scene.add(new THREE.Mesh(wreck.g, M.vc));

  // ----- islands: palms, hut, lighthouse
  for (const is of ISLANDS) {
    for (let k = 0; k < 40; k++) {
      const a = rand(0, 6.28), r = rand(0, is.r * .6), x = is.x + Math.cos(a) * r, z = is.z + Math.sin(a) * r, h = seaH(x, z);
      if (h > .6) addPalm(x, z, rand(.9, 1.25), h - .1);
    }
  }
  { const is = ISLANDS[0], h = seaH(is.x, is.z);
    const lh = new THREE.CylinderGeometry(1.3, 1.8, 15, 8); lh.translate(is.x, h + 7.5, is.z); P.push({ g: lh, c: '#f4f4f0' });
    for (const y of [3, 7, 11]) { const b = new THREE.CylinderGeometry(1.55, 1.6, 1.2, 8); b.translate(is.x, h + y, is.z); P.push({ g: b, c: '#e02a2a' }); }
    boxMM(P, is.x - 1.6, h + 15, is.z - 1.6, is.x + 1.6, h + 15.3, is.z + 1.6, '#333');
    const top = new THREE.ConeGeometry(1.4, 1.6, 8); top.translate(is.x, h + 17.4, is.z); P.push({ g: top, c: '#e02a2a' });
    addCol(is.x - 1.8, is.z - 1.8, is.x + 1.8, is.z + 1.8); }
  { const is = ISLANDS[1], x = is.x + 12, z = is.z - 8, h = seaH(x, z);
    boxMM(P, x - 3, h, z - 2.5, x + 3, h + 2.6, z + 2.5, '#c8a070'); boxPart(P, 7, .3, 6.4, x, h + 2.9, z, '#e8d090', .15);
    boxMM(P, x + 3, h + .8, z - .6, x + 3.05, h + 2, z + .6, '#5a3a22'); addCol(x - 3, z - 2.5, x + 3, z + 2.5);
    for (let k = 0; k < 4; k++) { const ux = x + rand(-10, 10), uz = z + rand(6, 14), uh = seaH(ux, uz); const cone = new THREE.ConeGeometry(1.6, .7, 8); cone.translate(ux, uh + 2.4, uz); P.push({ g: cone, c: pick(NEON) }); boxPart(P, .1, 2.4, .1, ux, uh + 1.2, uz, '#eee'); } }
}

// ---------------------------------------------------------------- dynamic objects
const boats = [], schools = [], sharks = [], octos = [];
let fishIM, bubIM, foamIM, rays = [];
const bubs = [], foams = [];
let S_under = false, S_hint = false, S_boatSnd = null, S_wave = null, S_biteCD = 0;
const S_m = new THREE.Matrix4(), S_q = new THREE.Quaternion(), S_e = new THREE.Euler(0, 0, 0, 'YXZ'), S_v = new THREE.Vector3(), S_s = new THREE.Vector3(), S_Z = new THREE.Matrix4().makeScale(0, 0, 0);
function S_compose(im, i, x, y, z, rx, ry, rz, s, sy = s) { S_e.set(rx, ry, rz, 'YXZ'); S_q.setFromEuler(S_e); S_v.set(x, y, z); S_s.set(s, sy, s); S_m.compose(S_v, S_q, S_s); im.setMatrixAt(i, S_m); }
function seaPoint(minDepth, maxDepth, tries = 200) {
  for (let t = 0; t < tries; t++) { const x = rand(SX0 + 30, SX1 - 30), z = rand(SZ0 + 60, SZ1 - 60), h = seaH(x, z); if (h < -minDepth && h > -maxDepth) return [x, z, h]; }
  return [SX0 + 300, 400, seaH(SX0 + 300, 400)];
}

function boatModel(kind) {
  const P = [], col = pick(NEON);
  if (kind === 'yacht') {
    boxPart(P, 3.4, 1.4, 10, 0, .2, 0, '#f6f6f6'); boxPart(P, 2.4, 1.4, 2.4, 0, .2, 5, '#f6f6f6', 0, Math.PI / 4);
    boxPart(P, 3.45, .2, 10.1, 0, .5, 0, '#1a3a7a');
    boxPart(P, 2.6, 1.3, 4.5, 0, 1.55, -.8, '#f0f0f0'); boxPart(P, 2.65, .45, 4.3, 0, 1.6, -.8, '#1d2b3a');
    boxPart(P, 2, .9, 2.6, 0, 2.65, -1.4, '#f0f0f0'); boxPart(P, 2.05, .35, 2.4, 0, 2.7, -1.4, '#1d2b3a');
    boxPart(P, .1, 2.5, .1, 0, 4.2, -1.6, '#ccc'); boxPart(P, 3, .08, 3, 0, .95, 3.2, '#c8a070');
  } else if (kind === 'jetski') {
    boxPart(P, .9, .5, 2.4, 0, .1, 0, col); boxPart(P, .9, .5, .8, 0, .1, 1.3, col, 0, Math.PI / 4);
    boxPart(P, .5, .3, 1, 0, .5, -.3, '#1a1a1a'); boxPart(P, .8, .08, .08, 0, .9, .45, '#333');
    boxPart(P, .42, .55, .26, 0, 1.0, -.2, pick(['#ff3a6a', '#30e0ff', '#ffe14a'])); boxPart(P, .24, .26, .24, 0, 1.45, -.15, pick(['#f0c8a0', '#8d5a36']));
    boxPart(P, .16, .5, .16, .18, .55, .05, '#2a3a6a'); boxPart(P, .16, .5, .16, -.18, .55, .05, '#2a3a6a');
  } else {
    boxPart(P, 2.2, .8, 5.6, 0, .1, 0, '#f6f6f6'); boxPart(P, 1.56, .8, 1.56, 0, .1, 2.8, '#f6f6f6', 0, Math.PI / 4);
    boxPart(P, 2.25, .18, 5.7, 0, .25, 0, col); boxPart(P, 1.9, .05, 4.6, 0, .52, -.2, '#c8a070');
    boxPart(P, 1.9, .5, .08, 0, .8, .9, '#1d2b3a', -.4); boxPart(P, .6, .45, .6, .4, .75, 0, '#333'); boxPart(P, .6, .45, .6, -.4, .75, -1.2, '#333');
    boxPart(P, .6, .8, .5, 0, .6, -2.95, '#1a1a1a');
    boxPart(P, .4, .55, .25, .4, 1.25, -.05, pick(['#ffffff', '#ff5a8a', '#30c8ff'])); boxPart(P, .24, .26, .24, .4, 1.68, -.05, pick(['#f0c8a0', '#c68a5a']));
  }
  return merge(P);
}
function routeBoat(b) {
  for (let t = 0; t < 120; t++) {
    const cx = rand(WATER_X + 70, WATER_X + 620), cz = rand(-200, CITY + 200), rx = rand(35, 110), rz = rand(35, 110);
    let ok = true;
    for (let i = 0; i < 24 && ok; i++) { const a = i / 24 * Math.PI * 2, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz; if (x < WATER_X + 25 || x > WATER_X + 665 || z < -235 || z > CITY + 235 || seaH(x, z) > -2.5) ok = false; }
    if (ok || t === 119) { Object.assign(b, { cx, cz, rx, rz }); break; }
  }
  const sp = b.kind === 'yacht' ? 6 : b.kind === 'jetski' ? 13 : 16, sg = Math.random() < .5 ? 1 : -1;
  b.a = rand(0, 6.28); b.w = sp / ((b.rx + b.rz) / 2) * sg; b.stunT = 0; b.spin = 0; b.foamT = 0;
}

function buildSeaDynamic() {
  // boats
  for (const k of ['speed', 'speed', 'speed', 'speed', 'yacht', 'yacht', 'jetski', 'jetski', 'jetski', 'speed']) {
    const m = new THREE.Mesh(boatModel(k), M.vc); m.rotation.order = 'YXZ'; scene.add(m);
    const b = { m, kind: k, r: k === 'yacht' ? 4.5 : k === 'jetski' ? 1.3 : 2.8, len: k === 'yacht' ? 11 : k === 'jetski' ? 2.5 : 6, h: 0, x: 0, z: 0 };
    routeBoat(b); boats.push(b);
  }
  // fish schools
  const fp = []; boxPart(fp, .12, .3, .6, 0, 0, 0, '#ffffff'); boxPart(fp, .03, .32, .22, 0, 0, -.38, '#ffffff'); boxPart(fp, .14, .06, .06, 0, .05, .28, '#222');
  const FS = 28, PER = 14;
  fishIM = new THREE.InstancedMesh(merge(fp), ps1(new THREE.MeshLambertMaterial({ color: 0xffffff })), FS * PER);
  fishIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); fishIM.frustumCulled = false; scene.add(fishIM);
  const fc = new THREE.Color();
  for (let s = 0; s < FS; s++) {
    let ax, az, y, R, ok = false;
    for (let t = 0; t < 60 && !ok; t++) {
      [ax, az] = seaPoint(7, 26); R = rand(8, 22);
      let maxG = -99; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; maxG = Math.max(maxG, seaH(ax + Math.cos(a) * R, az + Math.sin(a) * R)); }
      if (maxG + 2.5 < -2) { y = rand(maxG + 2.5, -2); ok = true; }
    }
    if (!ok) { y = -5; }
    const col = pick(['#ffd020', '#30a0ff', '#ff7020', '#ff40a0', '#40ffd0', '#c0c0ff', '#ffffff']);
    const sc = { ax, az, y, R, a: rand(0, 6.28), w: rand(.12, .3) * (Math.random() < .5 ? 1 : -1), offs: [], start: s * PER };
    for (let j = 0; j < PER; j++) { sc.offs.push([rand(-2.5, 2.5), rand(-1.2, 1.2), rand(-2.5, 2.5), rand(.8, 1.3)]); fishIM.setColorAt(s * PER + j, fc.set(col).offsetHSL(rand(-.03, .03), 0, rand(-.08, .08))); }
    schools.push(sc);
  }
  // sharks
  const sp = [];
  { const b = new THREE.SphereGeometry(1, 9, 6); b.scale(.5, .55, 2); sp.push({ g: b, c: '#6f7f8a' });
    const be = new THREE.SphereGeometry(1, 9, 6); be.scale(.42, .35, 1.7); be.translate(0, -.22, .1); sp.push({ g: be, c: '#e8eef0' });
    boxPart(sp, .08, 1.0, .7, 0, .75, -.1, '#5f6f7a', -.5); boxPart(sp, .08, 1.2, .5, 0, .2, -2.1, '#5f6f7a', .5);
    boxPart(sp, 1.6, .06, .5, 0, -.2, .5, '#5f6f7a', 0); boxPart(sp, .7, .08, .05, 0, -.18, 1.7, '#3a1a1a');
    boxPart(sp, .52, .08, .08, 0, .12, 1.35, '#111'); }
  const sg = merge(sp);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(sg, M.vc); m.rotation.order = 'YXZ'; m.scale.setScalar(rand(1, 1.5)); scene.add(m);
    const [ax, az, h] = seaPoint(10, 26);
    sharks.push({ m, ax, az, R: rand(15, 35), a: rand(0, 6.28), w: rand(.15, .25) * (Math.random() < .5 ? 1 : -1), y: rand(h + 3, -4), x: ax, z: az, h: 0, mode: 'patrol', backT: 0 });
  }
  // octopi
  for (let i = 0; i < 10; i++) {
    const grp = new THREE.Group(), col = pick(['#c04070', '#e05a30', '#9a40c0']);
    const hg = new THREE.SphereGeometry(.7, 8, 6); hg.scale(1, 1.25, 1); const head = new THREE.Mesh(merge([{ g: hg, c: col }, { g: (() => { const e = new THREE.BoxGeometry(.18, .18, .1); e.translate(.25, .1, .62); return e; })(), c: '#fff' }, { g: (() => { const e = new THREE.BoxGeometry(.18, .18, .1); e.translate(-.25, .1, .62); return e; })(), c: '#fff' }, { g: (() => { const e = new THREE.BoxGeometry(.08, .08, .05); e.translate(.25, .1, .68); return e; })(), c: '#000' }, { g: (() => { const e = new THREE.BoxGeometry(.08, .08, .05); e.translate(-.25, .1, .68); return e; })(), c: '#000' }]), M.vc);
    head.position.y = .6; grp.add(head);
    const tg = new THREE.BoxGeometry(.16, 1.5, .16); tg.translate(0, -.75, 0); const tm = new THREE.Mesh(merge([{ g: tg, c: col }]), M.vc);
    const tents = [];
    for (let k = 0; k < 8; k++) { const piv = new THREE.Group(), a = k / 8 * Math.PI * 2; piv.position.set(Math.cos(a) * .45, .1, Math.sin(a) * .45); piv.rotation.y = -a; const t = tm.clone(); piv.add(t); grp.add(piv); tents.push({ piv, a }); }
    const [x, z, h] = seaPoint(5, 24); grp.position.set(x, h + .9, z); scene.add(grp);
    octos.push({ grp, tents, x, z, h, ph: rand(0, 6) });
  }
  // bubbles & foam & god rays
  bubIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .09, .09), new THREE.MeshBasicMaterial({ color: "#c8f8ff", transparent: true, opacity: .7 }), 160);
  foamIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .25, .5), new THREE.MeshBasicMaterial({ color: '#f4feff' }), 260);
  for (const [im, arr, n] of [[bubIM, bubs, 160], [foamIM, foams, 260]]) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; for (let i = 0; i < n; i++) { im.setMatrixAt(i, S_Z); arr.push({ life: 0 }); } scene.add(im); }
  const rm = new THREE.MeshBasicMaterial({ color: '#bff6ff', transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 16; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(rand(2, 5), 46), rm); r.visible = false; r.userData = { ox: rand(-45, 45), oz: rand(-45, 45), ph: rand(0, 6) }; scene.add(r); rays.push(r); }
}

let bubI = 0, foamI = 0;
function spawnBubble(x, y, z) { const b = bubs[bubI = (bubI + 1) % bubs.length]; Object.assign(b, { x, y, z, life: rand(2, 4), s: rand(.6, 1.6), ph: rand(0, 6) }); }
function spawnFoam(x, z, s, vy = 0, vx = 0, vz = 0, life = 1.4) { const f = foams[foamI = (foamI + 1) % foams.length]; Object.assign(f, { x, y: .12, z, vx, vy, vz, s, life, max: life }); }
function splashBurst(x, z, n = 28) { for (let i = 0; i < n; i++) spawnFoam(x + rand(-1.5, 1.5), z + rand(-1.5, 1.5), rand(.6, 1.5), rand(3, 7), rand(-3, 3), rand(-3, 3), rand(.8, 1.4)); }

// ---------------------------------------------------------------- player water state
function seaPlayerPre(p) {
  const gh = groundH(p.x, p.z);
  let mode;
  if (p.dive && gh < -1.2) mode = 'under';
  else if (gh > -.9) { mode = 'land'; p.dive = false; }
  else mode = 'water';
  if (mode !== p.wmode) { onWaterMode(p, p.wmode, mode); p.wmode = mode; }
  const s = p.spec, b = p.baseSpec; Object.assign(s, b);
  if (mode === 'water') { s.grip = b.grip * .28; s.top = b.top * .8; s.accel = b.accel * .8; s.yawResp = 3.5; s.handling = b.handling * .85; }
  else if (mode === 'under') { s.top = b.top * .55; s.accel = b.accel * .6; s.grip = b.grip * .6; s.yawResp = 5; }
}
function seaPlayerPost(p, dt) {
  const gh = groundH(p.x, p.z);
  let ty, rate;
  if (p.wmode === 'land') { ty = gh; rate = 30; }
  else if (p.wmode === 'water') { ty = -p.obj.axleY + .12 + Math.sin(stats.time * 2.2) * .08; rate = 5; }
  else { ty = gh; rate = p.y - ty > 1.5 ? 6 : 25; }
  p.y += clamp(ty - p.y, -rate * dt, rate * dt);
  p.wheelTilt += ((p.wmode === 'water' ? 1 : 0) - p.wheelTilt) * Math.min(1, dt * 5);
  if (p.wmode === 'water' && Math.abs(p.vf) > 4 && Math.random() < dt * 30) { const fx = Math.sin(p.h), fz = Math.cos(p.h); spawnFoam(p.x - fx * p.L * .5 + rand(-.8, .8), p.z - fz * p.L * .5 + rand(-.8, .8), rand(.6, 1.2), rand(0, 2)); }
  if (p.wmode === 'under' && Math.random() < dt * 14) spawnBubble(p.x + rand(-1, 1), p.y + 1, p.z + rand(-1, 1));
}
function onWaterMode(p, from, to) {
  if (to === 'water' && from === 'land') {
    splashBurst(p.x, p.z); AudioSys.splash(.8);
    if (!S_hint) { S_hint = true; showMsg(IS_MOBILE ? 'TRYCK DYK FÖR ATT DYKA' : 'TRYCK 2 FÖR ATT DYKA', 3, '#30e8ff'); }
  }
  if (to === 'under') { for (let i = 0; i < 30; i++) spawnBubble(p.x + rand(-2, 2), p.y + rand(0, 2), p.z + rand(-2, 2)); AudioSys.splash(.4); }
  if (to === 'water' && from === 'under') { splashBurst(p.x, p.z, 18); AudioSys.splash(.6); }
}
function toggleDive() {
  const p = player; if (!p || screen !== 'play') return;
  if (p.wmode === 'water') { p.dive = true; showMsg('DYKER!', 1.2, '#30e8ff'); }
  else if (p.wmode === 'under') { p.dive = false; showMsg('UPP TILL YTAN', 1.2, '#30e8ff'); }
  else showMsg('KÖR UT PÅ VATTNET FÖRST', 1.5, '#ffe14a');
}
function applyPlayerTransform(p, dt) {
  const o = p.obj; o.root.position.set(p.x, p.y, p.z);
  let tp = 0, tr = 0;
  if (p.wmode === 'water') { tp = Math.sin(stats.time * 1.9) * .04 - clamp(p.vf * .003, 0, .09); tr = Math.sin(stats.time * 1.4 + 1) * .05; }
  else if (p.x > WATER_X - 2) {
    const fx = Math.sin(p.h), fz = Math.cos(p.h), rx = -fz, rz = fx, a = o.zW, b = o.xW;
    const hf = groundH(p.x + fx * a, p.z + fz * a), hb = groundH(p.x - fx * a, p.z - fz * a), hl = groundH(p.x - rx * b, p.z - rz * b), hr = groundH(p.x + rx * b, p.z + rz * b);
    tp = -Math.atan2(hf - hb, 2 * a); tr = Math.atan2(hl - hr, 2 * b);
  }
  p.tP = lerp(p.tP || 0, tp, Math.min(1, dt * 6)); p.tR = lerp(p.tR || 0, tr, Math.min(1, dt * 6));
  o.root.rotation.set(p.tP, p.h, p.tR);
}
function resetSea() {
  setUnderwater(false); S_hint = false;
  for (const b of bubs) b.life = 0; for (const f of foams) f.life = 0;
  for (const b of boats) routeBoat(b);
}

// ---------------------------------------------------------------- environment
function setUnderwater(on) {
  S_under = on;
  const sky = scene.userData.sky;
  if (on) { scene.fog.color.set('#0d5876'); scene.fog.near = 2; scene.fog.far = 80; scene.background = new THREE.Color('#0d5876'); if (sky) sky.visible = false; }
  else { scene.fog.color.set('#bfdbe6'); scene.fog.near = 70; scene.fog.far = 340; scene.background = new THREE.Color('#bfdbe6'); if (sky) sky.visible = true; }
  $('uw').classList.toggle('on', on);
  for (const r of rays) r.visible = on;
  AudioSys.setUnder(on);
}
function seaSilence() {
  if (S_boatSnd) S_boatSnd.setVol(0);
  if (S_wave) S_wave.gain.value = 0;
  if (AudioSys.ctx) AudioSys.setUnder(false);
  S_under = false;
}
function drawMapExtras(g) {
  g.fillStyle = '#ffffff';
  for (const b of boats) g.fillRect(b.x - 5, b.z - 5, 10, 10);
}

// ---------------------------------------------------------------- update
function updateSea(dt) {
  const p = player, T = stats.time;
  const camUnder = camera.position.y < 0 && camera.position.x > WATER_X - 1;
  if (camUnder !== S_under) setUnderwater(camUnder);
  S_biteCD -= dt;

  // boats
  for (const b of boats) {
    if (b.stunT > 0) { b.stunT -= dt; b.h += b.spin * dt; b.spin *= Math.exp(-dt * 1.5); }
    else { b.a += b.w * dt; const sg = Math.sign(b.w); b.h = Math.atan2(-Math.sin(b.a) * b.rx * sg, Math.cos(b.a) * b.rz * sg); }
    b.x = b.cx + Math.cos(b.a) * b.rx; b.z = b.cz + Math.sin(b.a) * b.rz;
    const bob = Math.sin(T * 1.7 + b.a * 3) * .15;
    b.m.position.set(b.x, .15 + bob, b.z);
    b.m.rotation.set(b.stunT > 0 ? 0 : -.06, b.h, (b.stunT > 0 ? 0 : -b.w * .8) + Math.sin(T * 1.3 + b.a) * .04);
    if (b.stunT <= 0 && (b.foamT -= dt) < 0) { b.foamT = b.kind === 'yacht' ? .12 : .06; spawnFoam(b.x - Math.sin(b.h) * b.len * .5 + rand(-.5, .5), b.z - Math.cos(b.h) * b.len * .5 + rand(-.5, .5), b.kind === 'yacht' ? 1.4 : .9, rand(0, 1.5)); }
    if (p.wmode === 'water') {
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), min = b.r + p.W * .8;
      if (d < min && d > .01) {
        const nx = dx / d, nz = dz / d; p.x += nx * (min - d); p.z += nz * (min - d);
        const vn = p.vx * nx + p.vz * nz;
        if (vn < 0) { p.vx -= nx * vn * 1.5; p.vz -= nz * vn * 1.5; const imp = -vn + 4; if (imp > 5 && b.stunT <= 0) { hurtPlayer(imp * .5, 1); b.stunT = 2.5; b.spin = rand(-2.5, 2.5); stats.hits++; splashBurst(b.x, b.z, 16); addFelony(.08); } }
      }
    }
  }
  // underwater life — only animate when the player is near the sea
  if (p.x > WATER_X - 150) {
    for (let s = 0; s < schools.length; s++) {
      const sc = schools[s]; sc.a += sc.w * dt;
      const cx = sc.ax + Math.cos(sc.a) * sc.R, cz = sc.az + Math.sin(sc.a) * sc.R, sg = Math.sign(sc.w);
      const h = Math.atan2(-Math.sin(sc.a) * sg, Math.cos(sc.a) * sg), ch = Math.cos(h), sh = Math.sin(h);
      // scatter from the car
      const dxp = cx - p.x, dzp = cz - p.z, near = p.wmode === 'under' && dxp * dxp + dzp * dzp < 100;
      for (let j = 0; j < sc.offs.length; j++) {
        const o = sc.offs[j], sp = near ? 2.2 : 1;
        const ox = o[0] * sp + Math.sin(T * 1.3 + j) * .4, oz = o[2] * sp;
        S_compose(fishIM, sc.start + j, cx + ox * ch + oz * sh, sc.y + o[1] + Math.sin(T * 2 + j) * .2, cz - ox * sh + oz * ch, 0, h + Math.sin(T * 7 + j) * .25, 0, o[3]);
      }
    }
    fishIM.instanceMatrix.needsUpdate = true;
    for (const k of sharks) {
      const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz);
      if (p.wmode === 'under' && d < 55 && k.backT <= 0) {
        const want = Math.atan2(dx, dz); k.h += angDiff(k.h, want) * Math.min(1, dt * 2);
        k.x += Math.sin(k.h) * 8 * dt; k.z += Math.cos(k.h) * 8 * dt; k.y += clamp(p.y + 1 - k.y, -3 * dt, 3 * dt);
        if (d < 3.5 && S_biteCD < 0) { S_biteCD = 2; k.backT = 2.5; hurtPlayer(9, 1); showMsg('HAJEN BET!', 1.5, '#ff4040'); for (let i = 0; i < 8; i++) spawnBubble(k.x, k.y, k.z); }
      } else {
        if (k.backT > 0) k.backT -= dt;
        k.a += k.w * dt; const tx = k.ax + Math.cos(k.a) * k.R, tz = k.az + Math.sin(k.a) * k.R;
        const want = Math.atan2(tx - k.x, tz - k.z); k.h += angDiff(k.h, want) * Math.min(1, dt * 1.5);
        k.x += Math.sin(k.h) * 4.5 * dt; k.z += Math.cos(k.h) * 4.5 * dt;
      }
      k.y = Math.min(-2.5, Math.max(k.y, groundH(k.x, k.z) + 1.8));
      k.m.position.set(k.x, k.y, k.z); k.m.rotation.set(0, k.h + Math.sin(T * 5 + k.a) * .15, 0);
    }
    for (const o of octos) {
      o.grp.position.y = o.h + 1 + Math.abs(Math.sin(T * .7 + o.ph)) * 1.4;
      o.grp.rotation.y += dt * .2;
      for (let k = 0; k < 8; k++) o.tents[k].piv.rotation.x = .5 + Math.sin(T * 2.5 + k * .8 + o.ph) * .45;
    }
    if (p.wmode === 'under' && Math.random() < dt * 6) { const a = rand(0, 6.28), r = rand(4, 25); spawnBubble(p.x + Math.cos(a) * r, groundH(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r) + .2, p.z + Math.sin(a) * r); }
  }
  // bubbles
  for (let i = 0; i < bubs.length; i++) {
    const b = bubs[i]; if (b.life <= 0) continue;
    b.life -= dt; b.y += dt * 2.2; b.x += Math.sin(T * 4 + b.ph) * dt * .6;
    if (b.y > -.1 || b.life <= 0) { b.life = 0; bubIM.setMatrixAt(i, S_Z); }
    else S_compose(bubIM, i, b.x, b.y, b.z, 0, 0, 0, b.s);
  }
  bubIM.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < foams.length; i++) {
    const f = foams[i]; if (f.life <= 0) continue;
    f.life -= dt; f.vy -= 14 * dt; f.x += f.vx * dt; f.z += f.vz * dt; f.y = Math.max(.1, f.y + f.vy * dt);
    if (f.life <= 0) foamIM.setMatrixAt(i, S_Z);
    else { const k = f.life / f.max; S_compose(foamIM, i, f.x, f.y, f.z, 0, f.x, 0, f.s * (1.6 - k * .6) * Math.min(1, k * 3), .3 + k * .3); }
  }
  foamIM.instanceMatrix.needsUpdate = true;
  if (S_under) for (const r of rays) {
    const u = r.userData; let x = camera.position.x + u.ox, z = camera.position.z + u.oz;
    r.position.set(x, -14, z); r.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), .25);
    r.material.opacity = .05 + Math.sin(T * .8 + u.ph) * .02;
  }
  // HUD
  const dv = $('depth'); dv.classList.toggle('hidden', p.wmode !== 'under');
  if (p.wmode === 'under') dv.textContent = `DJUP ${Math.max(0, Math.round(-p.y))} M`;
  $('tDive').classList.toggle('show', p.wmode !== 'land');
  $('tDive').textContent = p.wmode === 'under' ? 'UPP' : 'DYK';
  // audio
  if (AudioSys.ctx) {
    if (!S_boatSnd) { S_boatSnd = AudioSys.makeEngine(4, .8); const n = AudioSys.noise(), f = AudioSys.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; S_wave = AudioSys.gain(0); n.connect(f).connect(S_wave).connect(AudioSys.master); n.start(); }
    let bd = 1e9, bb = null; for (const b of boats) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; bb = b; } }
    if (bb) { S_boatSnd.update(bb.stunT > 0 ? 900 : 3800, .6); S_boatSnd.setVol(.22 * clamp(1 - bd / 70, 0, 1)); }
    const shore = Math.abs(p.x - WATER_X);
    S_wave.gain.setTargetAtTime(S_under ? .05 : .09 * clamp(1 - shore / 160, 0, 1) * (.55 + .45 * Math.sin(T * .6)), AudioSys.ctx.currentTime, .2);
  }
}
