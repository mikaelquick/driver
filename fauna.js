'use strict';
/* =====================================================================
   FAUNA  —  birds (that poop on you) and wild animals in the countryside
   ===================================================================== */
const BIRD_KINDS = {
  gull: { body: '#f4f4f4', wing: '#b8c0c8', head: '#ffffff', beak: '#f0c020', s: 1.05 },
  pigeon: { body: '#8a8e9a', wing: '#6a6e7a', head: '#4a5a72', beak: '#333333', s: .78 },
  crow: { body: '#1c1c20', wing: '#121216', head: '#1c1c20', beak: '#222222', s: .95 },
  sparrow: { body: '#8a6a4a', wing: '#5a4a3a', head: '#6a4a2a', beak: '#d8b060', s: .55 },
  magpie: { body: '#f0f0f0', wing: '#101018', head: '#101018', beak: '#222222', s: .85 },
  duck: { body: '#7a6248', wing: '#5a4a38', head: '#1e7a3a', beak: '#e0b020', s: .9 },
};
const BIRD_N = 300;
const birds = [];
let BIM = null, F_poopIM = null, F_gDecal = null, F_cDecal = null, F_chirpCD = 0, F_flapCD = 0;
const poops = [];
const F_m = new THREE.Matrix4(), F_q = new THREE.Quaternion(), F_e = new THREE.Euler(0, 0, 0, 'YXZ'), F_v = new THREE.Vector3(), F_s = new THREE.Vector3(), F_up = new THREE.Vector3(0, 1, 0);
const F_ray = new THREE.Raycaster(), F_o = new THREE.Vector3(), F_d = new THREE.Vector3(0, -1, 0);
function F_part(im, idx, px, py, pz, rx, ry, rz, sx, sy, sz) {
  F_e.set(rx, ry, rz, 'YXZ'); F_q.setFromEuler(F_e); F_v.set(px, py, pz); F_s.set(sx, sy, sz); F_m.compose(F_v, F_q, F_s);
  L_O.multiplyMatrices(L_B, F_m); im.setMatrixAt(idx, L_O);
}

// ---------------------------------------------------------------- build
function buildFauna() {
  const mk = (geo, n, mat) => {
    const m = new THREE.InstancedMesh(geo, mat || ps1(new THREE.MeshLambertMaterial({ color: 0xffffff })), n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    for (let i = 0; i < n; i++) { m.setMatrixAt(i, L_ZERO); m.setColorAt(i, L_c.set('#ffffff')); }
    scene.add(m); return m;
  };
  const B = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const body = merge([{ g: B(.22, .2, .46, 0, .14, 0), c: '#fff' }, { g: B(.16, .04, .18, 0, .17, -.3), c: '#fff' }]);
  BIM = {
    body: mk(body, BIRD_N), head: mk(B(.15, .15, .15, 0, .28, .25), BIRD_N), beak: mk(B(.05, .05, .11, 0, .26, .37), BIRD_N),
    wl: mk(B(.42, .03, .2, .21, 0, 0), BIRD_N), wr: mk(B(.42, .03, .2, -.21, 0, 0), BIRD_N),
  };
  for (let i = 0; i < BIRD_N; i++) {
    const b = { idx: i, kind: 'pigeon', x: 0, y: 0, z: 0, h: 0, vx: 0, vy: 0, vz: 0, st: 'sit', t: rand(1, 5), flap: rand(0, 6), peck: 0, cx: 0, cz: 0, r: 20, alt: 20, w: .5, ang: 0, tx: 0, tz: 0, ty: 0, poopCD: rand(2, 8), water: false };
    birds.push(b);
  }
  // droppings
  F_poopIM = mk(new THREE.BoxGeometry(.09, .12, .09), 40, new THREE.MeshBasicMaterial({ color: '#f4f4f0' }));
  for (let i = 0; i < 40; i++) poops.push({ life: 0 });
  const tex = poopTex();
  const dmat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10, side: THREE.DoubleSide });
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
  F_gDecal = { im: new THREE.InstancedMesh(pg, dmat, 160), i: 0 };
  F_gDecal.im.frustumCulled = false; for (let i = 0; i < 160; i++) F_gDecal.im.setMatrixAt(i, L_ZERO); scene.add(F_gDecal.im);
  F_cDecal = { im: new THREE.InstancedMesh(pg, dmat, 30), i: 0 };
  F_cDecal.im.frustumCulled = false; for (let i = 0; i < 30; i++) F_cDecal.im.setMatrixAt(i, L_ZERO);
  buildAnimals();
}
function poopTex() {
  const c = makeCanvas(32, 32), g = c.getContext('2d');
  g.fillStyle = '#f6f6f2';
  for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(16 + rand(-6, 6), 16 + rand(-6, 6), rand(3, 7), 0, 7); g.fill(); }
  for (let k = 0; k < 7; k++) { const a = rand(0, 6.28), d = rand(10, 14); g.beginPath(); g.arc(16 + Math.cos(a) * d, 16 + Math.sin(a) * d, rand(1, 2.2), 0, 7); g.fill(); }
  g.fillStyle = '#d8d8d0'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(16 + rand(-5, 5), 16 + rand(-5, 5), rand(1.5, 3), 0, 7); g.fill(); }
  for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? '#1a1a14' : '#4a4a3a'; g.beginPath(); g.arc(16 + rand(-4, 4), 16 + rand(-4, 4), rand(.8, 2.2), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
}

// ---------------------------------------------------------------- birds
function birdSpot(x, z) {
  if (x > WATER_X) {
    if (x > SX1 - 20 || z < SZ0 + 20 || z > SZ1 - 20) return null;
    const h = seaH(x, z);
    if (h < -.6) return { y: .1, water: true, kind: Math.random() < .75 ? 'gull' : 'duck' };
    return { y: Math.max(0, h), water: false, kind: 'gull' };
  }
  if (x < WX0 + 30 || z < WZ0 + 30 || z > WZ1 - 30) return null;
  if (pushCircle(x, z, .4).hit) return null;
  const y = groundH(x, z);
  if (x > CITY + HALF + 6) return { y, water: false, kind: Math.random() < .85 ? 'gull' : 'pigeon' };
  if (isUrbanXZ(x, z) || urbanDist(x, z) < 10) { const r = Math.random(); return { y, water: false, kind: r < .5 ? 'pigeon' : r < .72 ? 'sparrow' : r < .88 ? 'gull' : 'crow' }; }
  if (y > 140) return null;
  const r = Math.random(); return { y, water: false, kind: r < .35 ? 'crow' : r < .6 ? 'magpie' : 'sparrow' };
}
function setBirdKind(b, kind) {
  b.kind = kind; const K = BIRD_KINDS[kind], i = b.idx;
  BIM.body.setColorAt(i, L_c.set(K.body)); BIM.head.setColorAt(i, L_c.set(K.head)); BIM.beak.setColorAt(i, L_c.set(K.beak));
  BIM.wl.setColorAt(i, L_c.set(K.wing)); BIM.wr.setColorAt(i, L_c.set(K.wing));
  F_colorDirty = true;
}
let F_colorDirty = false;
function placeBird(b, cx, cz, d0, d1, flock) {
  for (let t = 0; t < 14; t++) {
    const a = rand(0, 6.28), d = rand(d0, d1), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, s = birdSpot(x, z);
    if (!s) continue;
    setBirdKind(b, s.kind);
    b.x = x; b.z = z; b.h = rand(0, 6.28); b.water = s.water; b.gy = s.y; b.y = s.y;
    if (flock || Math.random() < .22) { b.st = 'glide'; b.cx = x; b.cz = z; b.r = rand(12, 32); b.alt = s.y + rand(14, 34); b.y = b.alt; b.ang = rand(0, 6.28); b.w = rand(.25, .5) * (Math.random() < .5 ? 1 : -1); b.t = rand(10, 30); }
    else { b.st = 'sit'; b.t = rand(1, 4); }
    return true;
  }
  return false;
}
function resetFauna() {
  const p = player;
  for (const b of birds) { if (!placeBird(b, p.x, p.z, 20, 280, false)) placeBird(b, p.x, p.z, 0, 120, true); b.poopCD = rand(2, 9); }
  // a few flocks right around the start
  for (let k = 0; k < 24; k++) { const b = birds[k]; const a = rand(0, 6.28); placeBird(b, p.x + Math.cos(a) * 30, p.z + Math.sin(a) * 30, 0, 12, false); }
  for (const q of poops) q.life = 0;
  F_gDecal.i = 0; for (let i = 0; i < 160; i++) F_gDecal.im.setMatrixAt(i, L_ZERO); F_gDecal.im.instanceMatrix.needsUpdate = true;
  F_cDecal.i = 0; for (let i = 0; i < 30; i++) F_cDecal.im.setMatrixAt(i, L_ZERO); F_cDecal.im.instanceMatrix.needsUpdate = true;
  if (F_cDecal.im.parent) F_cDecal.im.parent.remove(F_cDecal.im);
  p.obj.tilt.add(F_cDecal.im);
  resetAnimals();
}
function takeOff(b, fx, fz) {
  b.st = 'fly'; b.t = rand(2.2, 4);
  let dx = b.x - fx, dz = b.z - fz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  const a = Math.atan2(dx, dz) + rand(-.7, .7), sp = rand(7, 11);
  b.vx = Math.sin(a) * sp; b.vz = Math.cos(a) * sp; b.vy = rand(4, 6.5); b.h = a;
  if (F_flapCD < 0 && AudioSys.ctx) { AudioSys.flap(); F_flapCD = .35; }
  if (b.kind === 'gull' && Math.random() < .3) AudioSys.gull(.5);
}
function updateBirds(dt) {
  const p = player, T = stats.time, spd = Math.abs(p.vf), cx = camera.position.x, cz = camera.position.z;
  F_chirpCD -= dt; F_flapCD -= dt;
  const pTop = p.y + (p.obj.topY || 2);
  let nearSit = null, nd = 1e9;
  for (const b of birds) {
    const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
    if (d > 340 && (b.st === 'sit' || b.st === 'glide')) { if (!placeBird(b, p.x, p.z, 110, 300, Math.random() < .3)) placeBird(b, p.x, p.z, 0, 150, true); continue; }
    b.poopCD -= dt;
    if (b.st === 'sit') {
      b.t -= dt; b.peck = Math.max(0, b.peck - dt);
      if (b.t < 0) { b.t = rand(.6, 3); const r = Math.random(); if (r < .45) b.peck = .4; else if (r < .8) b.h += rand(-1.2, 1.2); else if (!b.water) { const nx = b.x + Math.sin(b.h) * .5, nz = b.z + Math.cos(b.h) * .5; if (!pushCircle(nx, nz, .3).hit) { b.x = nx; b.z = nz; b.gy = groundH(nx, nz); } } }
      b.y = b.water ? .08 + Math.sin(T * 1.6 + b.idx) * .06 : b.gy;
      const trig = 8 + spd * .9 + (p.air && p.wmode === 'air' ? 10 : 0);
      if (d < trig && Math.abs(p.y - b.y) < 25 && !(spd < 1 && d > 4)) takeOff(b, p.x, p.z);
      else if (d < nd) { nd = d; nearSit = b; }
    } else if (b.st === 'fly') {
      b.t -= dt; b.vy += (1.4 - b.vy) * Math.min(1, dt * .9);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.h = Math.atan2(b.vx, b.vz);
      if (b.t < 0) { b.st = 'glide'; b.cx = b.x + Math.sin(b.h) * 20; b.cz = b.z + Math.cos(b.h) * 20; b.r = rand(14, 30); b.alt = Math.max(b.y, groundH(b.x, b.z) + 10) + rand(0, 10); b.ang = Math.atan2(b.x - b.cx, b.z - b.cz); b.w = rand(.3, .5) * (Math.random() < .5 ? 1 : -1); b.t = rand(8, 20); }
    } else if (b.st === 'glide') {
      b.t -= dt; b.ang += b.w * dt;
      const tx = b.cx + Math.sin(b.ang) * b.r, tz = b.cz + Math.cos(b.ang) * b.r;
      const mx = (tx - b.x), mz = (tz - b.z); b.x += mx * Math.min(1, dt * 1.5); b.z += mz * Math.min(1, dt * 1.5);
      b.y += (b.alt - b.y) * Math.min(1, dt * .5);
      b.h = b.ang + (b.w > 0 ? Math.PI / 2 : -Math.PI / 2);
      if (b.t < 0) {
        let ok = false;
        for (let k = 0; k < 8 && !ok; k++) { const a = rand(0, 6.28), dd = rand(30, 110), x = b.x + Math.cos(a) * dd, z = b.z + Math.sin(a) * dd, s = birdSpot(x, z); if (!s || (s.water && b.kind !== 'gull' && b.kind !== 'duck') || Math.hypot(x - p.x, z - p.z) < 30) continue; b.tx = x; b.tz = z; b.ty = s.y; b.tw = s.water; ok = true; }
        if (ok) b.st = 'land'; else b.t = rand(5, 10);
      }
    } else if (b.st === 'land') {
      const dx2 = b.tx - b.x, dz2 = b.tz - b.z, dd = Math.hypot(dx2, dz2), sp = 9;
      b.h = Math.atan2(dx2, dz2);
      if (dd > .5) { b.x += dx2 / dd * Math.min(dd, sp * dt); b.z += dz2 / dd * Math.min(dd, sp * dt); }
      b.y += (b.ty + .05 - b.y) * Math.min(1, dt * (dd < 15 ? 2.5 : .6));
      if (dd < .6 && Math.abs(b.y - b.ty) < .4) { b.st = 'sit'; b.t = rand(1, 4); b.water = b.tw; b.gy = b.ty; }
      if (Math.hypot(b.x - p.x, b.z - p.z) < 10 + spd * .5) takeOff(b, p.x, p.z);
    }
    // droppings
    if (b.st !== 'sit' && b.poopCD < 0) {
      const over = d < 3.6 && b.y > pTop + .5;
      if ((over && Math.random() < dt * 3) || Math.random() < dt * .02) { dropPoop(b); b.poopCD = over ? rand(1.2, 3) : rand(8, 20); }
    }
    if (Math.abs(b.x - cx) < 260 && Math.abs(b.z - cz) < 260) renderBird(b, T, dt); else for (const k in BIM) BIM[k].setMatrixAt(b.idx, L_ZERO);
  }
  for (const k in BIM) { BIM[k].instanceMatrix.needsUpdate = true; if (F_colorDirty) BIM[k].instanceColor.needsUpdate = true; }
  F_colorDirty = false;
  if (nearSit && nd < 35 && F_chirpCD < 0 && AudioSys.ctx && p.wmode !== 'under') { F_chirpCD = rand(.7, 2.4); AudioSys.chirp(nearSit.kind, clamp(1 - nd / 35, .15, 1)); }
  updatePoops(dt);
}
function renderBird(b, T, dt) {
  const K = BIRD_KINDS[b.kind], s = K.s, i = b.idx;
  const flying = b.st !== 'sit';
  let flap = 0, pitch = 0;
  if (flying) {
    const glideFlap = b.st === 'glide' ? (Math.sin(T * .7 + i) > .3 ? 1 : 0) : 1;
    b.flap += (b.st === 'fly' ? 24 : 15) * dt;
    flap = glideFlap ? Math.sin(b.flap) * .9 : .12;
    pitch = b.st === 'fly' ? -.3 : b.st === 'land' ? .15 : 0;
  }
  L_body(b.x, b.y, b.z, pitch, b.h, b.st === 'glide' ? -b.w * .9 : 0, s, s, s);
  const hp = b.peck > 0 ? Math.sin(b.peck * 20) * .08 - .06 : 0;
  F_part(BIM.body, i, 0, 0, 0, 0, 0, 0, 1, 1, 1);
  F_part(BIM.head, i, 0, hp, hp * .6, 0, 0, 0, 1, 1, 1);
  F_part(BIM.beak, i, 0, hp, hp * .6, 0, 0, 0, 1, 1, 1);
  if (flying) { F_part(BIM.wl, i, .09, .2, 0, 0, 0, flap, 1, 1, 1); F_part(BIM.wr, i, -.09, .2, 0, 0, 0, -flap, 1, 1, 1); }
  else { F_part(BIM.wl, i, .1, .16, -.05, 0, -1.35, 0, .6, 1, 1); F_part(BIM.wr, i, -.1, .16, -.05, 0, 1.35, 0, .6, 1, 1); }
}

// ---------------------------------------------------------------- droppings
let F_pi = 0;
function dropPoop(b) {
  const q = poops[F_pi = (F_pi + 1) % poops.length];
  Object.assign(q, { x: b.x, y: b.y + .05, z: b.z, vx: (b.vx || 0) * .25, vz: (b.vz || 0) * .25, vy: 0, life: 6 });
  if (b.st === 'glide') { q.vx = Math.sin(b.h) * 2; q.vz = Math.cos(b.h) * 2; }
}
function updatePoops(dt) {
  const p = player, fx = Math.sin(p.h), fz = Math.cos(p.h), rx = -fz, rz = fx, top = p.y + (p.obj.topY || 2) + .3;
  for (let i = 0; i < poops.length; i++) {
    const q = poops[i]; if (q.life <= 0) continue;
    q.life -= dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    const dx = q.x - p.x, dz = q.z - p.z, lx = dx * rx + dz * rz, lz = dx * fx + dz * fz;
    if (q.y < top && q.y > p.y - .5 && Math.abs(lx) < p.W / 2 + .2 && Math.abs(lz) < p.L / 2 + .2 && poopOnCar(q.x, q.z)) { q.life = 0; F_poopIM.setMatrixAt(i, L_ZERO); continue; }
    const gy = groundH(q.x, q.z), wy = q.x > WATER_X && gy < 0 ? .06 : gy;
    if (q.y <= wy + .03 || q.life <= 0) {
      if (q.life > 0 && !(q.x > WATER_X && gy < 0)) poopOnGround(q.x, gy, q.z);
      q.life = 0; F_poopIM.setMatrixAt(i, L_ZERO); continue;
    }
    L_body(q.x, q.y, q.z, 0, 0, 0, 1, 1.3, 1); F_poopIM.setMatrixAt(i, L_B);
  }
  F_poopIM.instanceMatrix.needsUpdate = true;
}
function poopOnGround(x, y, z) {
  const k = F_gDecal.i = (F_gDecal.i + 1) % 160, s = rand(.45, .95);
  L_body(x, y + .07 + (k % 7) * .002, z, 0, rand(0, 6.28), 0, s, 1, s);
  F_gDecal.im.setMatrixAt(k, L_B); F_gDecal.im.instanceMatrix.needsUpdate = true;
}
const F_hitList = [];
function poopOnCar(x, z) {
  const p = player, o = p.obj;
  if (p.spider) return false;
  F_hitList.length = 0; o.root.traverse(m => { if (m.isMesh && !m.isInstancedMesh && !m.userData.noHit) F_hitList.push(m); });
  o.root.updateMatrixWorld(true);
  F_o.set(x, p.y + 15, z); F_ray.set(F_o, F_d); F_ray.far = 30;
  const hit = F_ray.intersectObjects(F_hitList, false)[0];
  if (!hit) return false;
  const nW = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : F_up.clone();
  const loc = o.tilt.worldToLocal(hit.point.clone());
  const inv = new THREE.Quaternion(); o.tilt.getWorldQuaternion(inv); inv.invert();
  const nL = nW.applyQuaternion(inv).normalize(); if (nL.y < 0) nL.negate();
  F_q.setFromUnitVectors(F_up, nL);
  const s = rand(.32, .55); F_s.set(s, 1, s); loc.addScaledVector(nL, .03);
  F_m.compose(loc, F_q, F_s);
  const k = F_cDecal.i = (F_cDecal.i + 1) % 30; F_cDecal.im.setMatrixAt(k, F_m); F_cDecal.im.instanceMatrix.needsUpdate = true;
  showMsg('FÅGELBAJS PÅ BILEN!', 1.6, '#ffffff');
  if (AudioSys.ctx) AudioSys.splat(.12);
  if (camMode === 2) screenSplat(.25, true);
  return true;
}

// ---------------------------------------------------------------- wild animals
const SPECIES = {
  moose: { n: 16, name: 'ÄLG', bw: 1.05, bh: 1.3, bl: 2.5, leg: 1.3, lw: .2, neck: [.5, .85, .55], head: [.45, .5, 1.0], col: '#3b2a1e', legc: '#6a5a48', horn: 'palm', walk: .9, run: 9, flee: 24, grp: [1, 2], hurt: 1.1 },
  deer: { n: 30, name: 'HJORT', bw: .5, bh: .6, bl: 1.3, leg: .85, lw: .1, neck: [.22, .6, .26], head: [.22, .26, .48], col: '#9c6b3c', legc: '#7a5230', horn: 'branch', walk: 1, run: 12.5, flee: 34, grp: [3, 5], hurt: .35 },
  boar: { n: 22, name: 'VILDSVIN', bw: .55, bh: .62, bl: 1.25, leg: .4, lw: .14, neck: [.42, .42, .3], head: [.34, .38, .55], col: '#3c3128', legc: '#2a221c', horn: 'tusk', walk: .7, run: 8.5, flee: 18, grp: [3, 6], hurt: .4 },
  fox: { n: 14, name: 'RÄV', bw: .26, bh: .28, bl: .72, leg: .34, lw: .07, neck: [.16, .2, .16], head: [.2, .18, .32], col: '#d2641c', legc: '#2a1a10', tail: 'bushy', walk: 1.3, run: 11, flee: 26, grp: [1, 1], hurt: .1 },
  hare: { n: 20, name: 'HARE', bw: .24, bh: .26, bl: .42, leg: .17, lw: .06, neck: null, head: [.16, .17, .22], col: '#8a7a62', legc: '#7a6a52', ears: 'long', walk: .5, run: 12, flee: 16, grp: [1, 1], hop: true, hurt: .05 },
};
const animals = [], herds = [];
let AIM = null;
function buildAnimals() {
  let total = 0; for (const k in SPECIES) total += SPECIES[k].n;
  const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, ps1(new THREE.MeshLambertMaterial({ color: 0xffffff })), n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; for (let i = 0; i < n; i++) { m.setMatrixAt(i, L_ZERO); m.setColorAt(i, L_c.set('#fff')); } scene.add(m); return m; };
  const C = new THREE.BoxGeometry(1, 1, 1), TOP = C.clone().translate(0, -.5, 0), BOT = C.clone().translate(0, .5, 0), BACK = C.clone().translate(0, 0, -.5), FRONT = C.clone().translate(0, 0, .5);
  AIM = { body: mk(C, total), neck: mk(BOT, total), head: mk(FRONT, total), snout: mk(FRONT, total), leg: mk(TOP, total * 4), tail: mk(BACK, total), horn: mk(BOT, total * 2), ear: mk(BOT, total * 2), belly: mk(C, total) };
  let idx = 0;
  for (const key in SPECIES) {
    const S = SPECIES[key];
    for (let n = 0; n < S.n;) {
      const herd = { sp: key, cx: 0, cz: 0, members: [] }; herds.push(herd);
      const g = randi(S.grp[0], S.grp[1]);
      for (let k = 0; k < g && n < S.n; k++, n++) {
        const a = { idx: idx++, sp: key, S, herd, x: 0, z: 0, y: 0, h: 0, st: 'graze', t: rand(1, 6), tx: 0, tz: 0, phase: rand(0, 6), head: 0, male: Math.random() < .5, alive: true, deadT: 0, v: 0, roll: 0 };
        herd.members.push(a); animals.push(a);
        const i = a.idx, dark = new THREE.Color(S.col).multiplyScalar(.7);
        AIM.body.setColorAt(i, L_c.set(S.col)); AIM.neck.setColorAt(i, L_c.set(S.col)); AIM.head.setColorAt(i, L_c.set(S.col));
        AIM.snout.setColorAt(i, key === 'moose' ? dark : key === 'boar' ? L_c.set('#5a4a44') : key === 'fox' ? L_c.set('#1a1410') : L_c.set('#3a2a1e'));
        AIM.tail.setColorAt(i, key === 'fox' ? L_c.set('#e07a2a') : key === 'deer' || key === 'hare' ? L_c.set('#f4f0e8') : L_c.set(S.col));
        AIM.belly.setColorAt(i, key === 'fox' ? L_c.set('#f4f0e8') : key === 'deer' ? L_c.set('#c89a6a') : dark);
        for (let q = 0; q < 4; q++) AIM.leg.setColorAt(i * 4 + q, L_c.set(S.legc));
        for (let q = 0; q < 2; q++) { AIM.horn.setColorAt(i * 2 + q, L_c.set(S.horn === 'tusk' ? '#f4f0e0' : '#c8b088')); AIM.ear.setColorAt(i * 2 + q, L_c.set(key === 'fox' ? '#2a1a10' : S.col)); }
      }
    }
  }
}
function animalSpot(cx, cz, d0, d1) {
  for (let t = 0; t < 25; t++) {
    const a = rand(0, 6.28), d = rand(d0, d1), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (x < WX0 + 40 || x > CITY - 60 || z < WZ0 + 40 || z > WZ1 - 40) continue;
    if (isUrbanXZ(x, z) || urbanDist(x, z) < 40 || lineDist(x, z) < 20) continue;
    const h = groundH(x, z); if (h > 105) continue;
    if (Math.abs(groundH(x + 3, z) - h) > 2 || Math.abs(groundH(x, z + 3) - h) > 2) continue;
    if (pushCircle(x, z, 1.5).hit) continue;
    return [x, z];
  }
  return null;
}
function placeHerd(hd, cx, cz, d0, d1) {
  const s = animalSpot(cx, cz, d0, d1); if (!s) return false;
  hd.cx = s[0]; hd.cz = s[1];
  for (const a of hd.members) {
    a.x = hd.cx + rand(-6, 6); a.z = hd.cz + rand(-6, 6); a.h = rand(0, 6.28); a.st = 'graze'; a.t = rand(1, 6); a.alive = true; a.deadT = 0; a.v = 0; a.roll = 0;
    a.y = groundH(a.x, a.z);
  }
  return true;
}
function resetAnimals() {
  for (const hd of herds) {
    // spread over the whole countryside, but make sure a few start near the player's route
    if (!placeHerd(hd, -600, 450, 0, 1500)) placeHerd(hd, -1100, 450, 0, 900);
  }
}
function killAnimal(a, P, spd) {
  a.alive = false; a.deadT = 0; a.st = 'dead'; a.roll = Math.PI / 2 * (Math.random() < .5 ? 1 : -1);
  const S = a.S, big = a.sp === 'moose';
  spawnBlood(a.x, a.y + S.leg, a.z, Math.round(20 + spd * 1.5 + (big ? 30 : 0)), P.vx, P.vz); spawnPool(a.x, a.z, big ? 2.4 : rand(.8, 1.5));
  screenSplat(clamp(spd / 25, .25, .9) * (big ? 1.3 : S.hurt > .2 ? 1 : .5));
  AudioSys.splat(clamp(spd / 20, .3, 1));
  a.x += P.vx * .05; a.z += P.vz * .05;
  if (S.hurt > .3) { hurtPlayer(spd * S.hurt, 1); P.vx *= big ? .3 : .75; P.vz *= big ? .3 : .75; P.susV += big ? 4 : 1.5; shake = Math.min(1.4, shake + (big ? .9 : .3)); }
  showMsg(big ? 'ÄLGKROCK!' : 'PÅKÖRD ' + S.name + '!', 1.8, big ? '#ff4040' : '#ffb03b');
}
function updateAnimals(dt) {
  const P = player, spd = Math.abs(P.vf), T = stats.time, cx = camera.position.x, cz = camera.position.z;
  const fx = Math.sin(P.h), fz = Math.cos(P.h);
  const canHit = P.wmode === 'land' && wreckT === 0 && (!P.air || P.y - groundH(P.x, P.z) < 1);
  for (const hd of herds) {
    const lead = hd.members[0], d = Math.hypot(lead.x - P.x, lead.z - P.z);
    if (d > 700 && hd.members.every(a => Math.hypot(a.x - P.x, a.z - P.z) > 500)) placeHerd(hd, P.x, P.z, 160, 600);
  }
  for (const a of animals) {
    const S = a.S;
    if (a.alive) {
      const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz);
      const scare = S.flee + spd * .7;
      if (d < scare && (P.wmode === 'land' || (P.air && P.y - groundH(P.x, P.z) < 25)) && (spd > 2 || d < S.flee * .5)) {
        if (a.st !== 'flee') { a.st = 'flee'; a.t = rand(3, 6); a.h = Math.atan2(dx, dz) + rand(-.6, .6); }
      }
      a.t -= dt;
      let sp = 0;
      if (a.st === 'graze') { a.head += (1 - a.head) * Math.min(1, dt * 2); if (a.t < 0) { a.st = 'walk'; a.t = rand(2, 6); a.tx = a.herd.cx + rand(-14, 14); a.tz = a.herd.cz + rand(-14, 14); } }
      else if (a.st === 'walk') {
        a.head += (0 - a.head) * Math.min(1, dt * 3); sp = S.walk;
        const wx = a.tx - a.x, wz = a.tz - a.z; a.h += angDiff(a.h, Math.atan2(wx, wz)) * Math.min(1, dt * 2);
        if (Math.hypot(wx, wz) < 1 || a.t < 0) { a.st = 'graze'; a.t = rand(3, 9); }
      } else if (a.st === 'flee') {
        a.head += (-.25 - a.head) * Math.min(1, dt * 4); sp = S.run;
        const away = Math.atan2(a.x - P.x, a.z - P.z); a.h += angDiff(a.h, away) * Math.min(1, dt * 1.5);
        if (a.t < 0 && d > scare + 10) { a.st = 'graze'; a.t = rand(2, 5); a.herd.cx = a.x; a.herd.cz = a.z; }
      }
      a.v += (sp - a.v) * Math.min(1, dt * 3);
      if (a.v > .01) {
        let nx = a.x + Math.sin(a.h) * a.v * dt, nz = a.z + Math.cos(a.h) * a.v * dt;
        if (nx > CITY - 40 || isUrbanXZ(nx, nz) || groundH(nx, nz) > 110) { a.h += Math.PI * .7; nx = a.x; nz = a.z; }
        const r = pushCircle(nx, nz, S.bw * .6); a.x = r.x; a.z = r.z; if (r.hit && a.st !== 'flee') a.h += rand(1, 2);
        a.phase += dt * a.v * (S.hop ? 2.2 : 3.2) / Math.max(.3, S.leg);
      }
      a.y = groundH(a.x, a.z);
      // car hits animal
      if (canHit && Math.abs(dx) < 5 && Math.abs(dz) < 5) {
        const s = clamp(dx * fx + dz * fz, -P.L / 2, P.L / 2), ex = dx - fx * s, ez = dz - fz * s, dd = Math.hypot(ex, ez), R = P.W / 2 + S.bw * .6;
        if (dd < R) {
          if (spd > 3) killAnimal(a, P, spd);
          else if (dd > .01) { a.x += ex / dd * (R - dd); a.z += ez / dd * (R - dd); if (a.sp === 'moose') { P.vx *= .5; P.vz *= .5; } }
        }
      }
    } else {
      a.deadT += dt;
      if (a.deadT > 40 && Math.hypot(a.x - P.x, a.z - P.z) > 300) { a.alive = true; a.st = 'graze'; a.roll = 0; const s = animalSpot(P.x, P.z, 220, 450); if (s) { a.x = s[0]; a.z = s[1]; a.y = groundH(a.x, a.z); } }
    }
    if (Math.abs(a.x - cx) < 330 && Math.abs(a.z - cz) < 330) renderAnimal(a, T); else hideAnimal(a);
  }
  for (const k in AIM) AIM[k].instanceMatrix.needsUpdate = true;
}
function hideAnimal(a) { const i = a.idx; for (const k of ['body', 'neck', 'head', 'snout', 'tail', 'belly']) AIM[k].setMatrixAt(i, L_ZERO); for (let q = 0; q < 4; q++) AIM.leg.setMatrixAt(i * 4 + q, L_ZERO); for (let q = 0; q < 2; q++) { AIM.horn.setMatrixAt(i * 2 + q, L_ZERO); AIM.ear.setMatrixAt(i * 2 + q, L_ZERO); } }
function renderAnimal(a, T) {
  const S = a.S, i = a.idx, L = S.leg, bh = S.bh, bl = S.bl, bw = S.bw;
  const run = a.v > S.walk * 1.5;
  let bob = 0, sw = 0;
  if (a.alive) {
    if (S.hop) { bob = run ? Math.abs(Math.sin(a.phase)) * .35 : 0; sw = run ? Math.sin(a.phase) * .9 : 0; }
    else { sw = Math.sin(a.phase) * (run ? .75 : .35); bob = run ? Math.abs(Math.cos(a.phase)) * L * .12 : 0; }
  }
  const dead = !a.alive;
  L_body(a.x, a.y + (dead ? bw * .5 : bob), a.z, S.hop && run ? -Math.sin(a.phase) * .2 : 0, a.h, dead ? a.roll : 0, 1, 1, 1);
  const by = dead ? 0 : L + bh / 2;
  F_part(AIM.body, i, 0, by, 0, 0, 0, 0, bw, bh, bl);
  F_part(AIM.belly, i, 0, by - bh * .32, 0, 0, 0, 0, bw * .92, bh * .4, bl * .8);
  const hd = a.head;
  if (S.neck) {
    const nk = S.neck, nx = 0, ny = by + bh * .2, nz = bl / 2 - nk[2] * .4, lean = .55 + hd * 1.9;
    F_part(AIM.neck, i, nx, ny, nz, lean, 0, 0, nk[0], nk[1], nk[2]);
    const hy = ny + Math.cos(lean) * nk[1], hz = nz + Math.sin(lean) * nk[1];
    const hp = -.2 + hd * 1.3;
    F_part(AIM.head, i, 0, hy, hz - S.head[2] * .2, hp, 0, 0, S.head[0], S.head[1], S.head[2]);
    const sx = Math.sin(hp), cx2 = Math.cos(hp);
    F_part(AIM.snout, i, 0, hy - S.head[1] * .1 - sx * S.head[2] * .75, hz - S.head[2] * .2 + cx2 * S.head[2] * .75, hp, 0, 0, S.head[0] * .7, S.head[1] * .7, S.head[2] * .35);
    const ey = hy + S.head[1] * .4, ez = hz - S.head[2] * .1;
    for (let q = 0; q < 2; q++) {
      const sd = q ? 1 : -1;
      if (S.horn === 'palm' && a.male) F_part(AIM.horn, i * 2 + q, sd * .2, ey, ez, -.2, 0, sd * -1.15, .12, .75, .45);
      else if (S.horn === 'branch' && a.male) F_part(AIM.horn, i * 2 + q, sd * .08, ey, ez, -.35, 0, sd * -.45, .05, .7, .05);
      else if (S.horn === 'tusk') F_part(AIM.horn, i * 2 + q, sd * .12, hy - S.head[1] * .3 - sx * S.head[2] * .9, hz + cx2 * S.head[2] * .85, -.6, 0, sd * -.3, .04, .14, .04);
      else AIM.horn.setMatrixAt(i * 2 + q, L_ZERO);
      F_part(AIM.ear, i * 2 + q, sd * S.head[0] * .4, ey - .02, ez - .03, -.25, 0, sd * -.5, S.head[0] * .25, S.ears ? .32 : S.head[1] * .6, .04);
    }
  } else {
    const hy = by + bh * .35, hz = bl / 2 - .02;
    F_part(AIM.head, i, 0, hy, hz, .1, 0, 0, S.head[0], S.head[1], S.head[2]);
    F_part(AIM.snout, i, 0, hy - .02, hz + S.head[2] * .8, .1, 0, 0, S.head[0] * .6, S.head[1] * .6, .06);
    F_part(AIM.neck, i, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (let q = 0; q < 2; q++) { const sd = q ? 1 : -1; F_part(AIM.ear, i * 2 + q, sd * .05, hy + S.head[1] * .4, hz + .05, -.35 + (a.v > 1 ? -.5 : 0), 0, sd * -.15, .05, .34, .03); AIM.horn.setMatrixAt(i * 2 + q, L_ZERO); }
  }
  // tail
  if (S.tail === 'bushy') F_part(AIM.tail, i, 0, by + bh * .1, -bl / 2 + .02, -.5 + Math.sin(T * 3 + i) * .1, Math.sin(T * 2 + i) * .3, 0, .18, .18, .62);
  else F_part(AIM.tail, i, 0, by + bh * .3, -bl / 2 + .02, -1 + Math.sin(T * 4 + i) * .2, 0, 0, bw * .25, bw * .2, bl * .12);
  // legs
  const lx = bw / 2 - S.lw * .6, lz = bl / 2 - S.lw;
  const legs = [[lx, lz, sw], [-lx, lz, -sw], [lx, -lz, -sw], [-lx, -lz, sw]];
  for (let q = 0; q < 4; q++) {
    const [px, pz, s] = legs[q];
    const hl = S.hop && q >= 2 ? L * 1.15 : L;
    F_part(AIM.leg, i * 4 + q, px, dead ? bh * .2 : L + bh * .15, pz, dead ? 1.2 + q * .2 : (S.hop && q >= 2 ? s - .4 : s), 0, 0, S.lw, hl + bh * .15, S.lw);
  }
}

// ---------------------------------------------------------------- sounds
AudioSys.chirp = function (kind, v = 1) {
  if (!this.ctx) return;
  const c = this.ctx, t = c.currentTime;
  if (kind === 'gull') return this.gull(v * .6);
  if (kind === 'crow' || kind === 'magpie') {
    for (let k = 0; k < (kind === 'crow' ? 2 : 4); k++) {
      const t0 = t + k * (kind === 'crow' ? .32 : .09), o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(kind === 'crow' ? 520 : 1400, t0); o.frequency.exponentialRampToValueAtTime(kind === 'crow' ? 380 : 1100, t0 + .2);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = kind === 'crow' ? 900 : 1800; f.Q.value = 2;
      const g = this.gain(0); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.09 * v, t0 + .02); g.gain.setTargetAtTime(0, t0 + (kind === 'crow' ? .16 : .05), .04);
      o.connect(f).connect(g).connect(this.master); o.start(t0); o.stop(t0 + .4);
    }
    return;
  }
  if (kind === 'duck') { for (let k = 0; k < 3; k++) { const t0 = t + k * .18, o = c.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(420, t0); o.frequency.linearRampToValueAtTime(300, t0 + .12); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3; const g = this.gain(0); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.08 * v, t0 + .02); g.gain.setTargetAtTime(0, t0 + .09, .03); o.connect(f).connect(g).connect(this.master); o.start(t0); o.stop(t0 + .3); } return; }
  const n = kind === 'pigeon' ? 2 : randi(2, 5);
  for (let k = 0; k < n; k++) {
    const t0 = t + k * rand(.08, .16), o = c.createOscillator(); o.type = 'sine';
    const base = kind === 'pigeon' ? 380 : rand(3200, 4800);
    o.frequency.setValueAtTime(base, t0); o.frequency.exponentialRampToValueAtTime(kind === 'pigeon' ? 300 : base * rand(1.2, 1.5), t0 + (kind === 'pigeon' ? .25 : .06));
    const g = this.gain(0); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime((kind === 'pigeon' ? .1 : .05) * v, t0 + .01); g.gain.setTargetAtTime(0, t0 + (kind === 'pigeon' ? .2 : .04), .03);
    o.connect(g).connect(this.master); o.start(t0); o.stop(t0 + .35);
  }
};
AudioSys.gull = function (v = 1) {
  if (!this.ctx) return;
  const c = this.ctx, t = c.currentTime;
  for (let k = 0; k < randi(2, 4); k++) {
    const t0 = t + k * .22, o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(1300, t0); o.frequency.linearRampToValueAtTime(1750, t0 + .06); o.frequency.exponentialRampToValueAtTime(900, t0 + .2);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1.5;
    const g = this.gain(0); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.07 * v, t0 + .03); g.gain.setTargetAtTime(0, t0 + .15, .04);
    o.connect(f).connect(g).connect(this.master); o.start(t0); o.stop(t0 + .35);
  }
};
AudioSys.flap = function () {
  if (!this.ctx) return;
  const c = this.ctx, t = c.currentTime;
  for (let k = 0; k < 6; k++) {
    const t0 = t + k * .07, n = this.noise(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .8;
    const g = this.gain(0); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.12, t0 + .015); g.gain.setTargetAtTime(0, t0 + .02, .02);
    n.connect(f).connect(g).connect(this.master); n.start(t0); n.stop(t0 + .12);
  }
};
