'use strict';
/* =====================================================================
   LIFE  —  pedestrians, dogs, blood
   ===================================================================== */
const randi = (a, b) => Math.floor(rand(a, b + 1));
const SKINS = ['#f5d0b0', '#e8b48a', '#c68a5a', '#8d5a36', '#5a3a22', '#f0c8a0', '#d9a070', '#ffdcc0'];
const SHIRTS = ['#ff5a8a', '#30c8ff', '#ffe14a', '#ffffff', '#7dff9a', '#ff8a2a', '#b070ff', '#ff3a3a', '#2a6aff', '#f4f4f4', '#ffb0d0', '#40e0c0', '#ffd0a0', '#a0e8ff'];
const PANTS = ['#2a3a6a', '#3a5a9a', '#e8e0c8', '#1a1a1a', '#6a8a4a', '#c0a070', '#ff6aa0', '#5ac8ff', '#ffffff', '#d04040'];
const HAIRS = ['#1a120a', '#3a2410', '#6a4020', '#d8b060', '#f0d890', '#a0a0a0', '#8a2a10', '#2a1a10'];
const BEACH_SPOTS = [];
const peds = [], dogs = [];
let pedCrossers = [];
let PIM = null, DIM = null, leashGeo = null;
const PED_MAX = 660, DOG_MAX = 40;
let CITY_CELLS = null;
const L_e = new THREE.Euler(0, 0, 0, 'YXZ'), L_pe = new THREE.Euler(), L_q = new THREE.Quaternion(), L_v = new THREE.Vector3(), L_s = new THREE.Vector3();
const L_B = new THREE.Matrix4(), L_P = new THREE.Matrix4(), L_O = new THREE.Matrix4(), L_ZERO = new THREE.Matrix4().makeScale(0, 0, 0), L_c = new THREE.Color(), L_hand = new THREE.Vector3();
let L_screamCD = 0;

function L_body(x, y, z, rx, ry, rz, sx, sy, sz) { L_e.set(rx, ry, rz, 'YXZ'); L_q.setFromEuler(L_e); L_v.set(x, y, z); L_s.set(sx, sy, sz); return L_B.compose(L_v, L_q, L_s); }
function L_part(im, idx, px, py, pz, rx, rz) { L_pe.set(rx, 0, rz); L_P.makeRotationFromEuler(L_pe); L_P.setPosition(px, py, pz); L_O.multiplyMatrices(L_B, L_P); im.setMatrixAt(idx, L_O); }

// ---------------------------------------------------------------- build
function buildLife() {
  const mk = (geo, n) => {
    const m = new THREE.InstancedMesh(geo, ps1(new THREE.MeshLambertMaterial({ color: 0xffffff })), n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    for (let i = 0; i < n; i++) { m.setMatrixAt(i, L_ZERO); m.setColorAt(i, L_c.set('#ffffff')); }
    scene.add(m); return m;
  };
  const G = (w, h, d, ty) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, ty, 0); return g; };
  PIM = { torso: mk(G(.44, .58, .24, .29), PED_MAX), hips: mk(G(.42, .2, .25, -.1), PED_MAX), head: mk(G(.25, .27, .25, .135), PED_MAX), hair: mk(G(.27, .1, .27, .05), PED_MAX), leg: mk(G(.17, .84, .18, -.42), PED_MAX * 2), arm: mk(G(.12, .6, .13, -.3), PED_MAX * 2) };
  const db = new THREE.BoxGeometry(.3, .3, .75); db.translate(0, .45, 0);
  const tl = new THREE.BoxGeometry(.06, .06, .34); tl.rotateX(-.7); tl.translate(0, .62, -.45);
  const hd = new THREE.BoxGeometry(.24, .24, .32); const ear1 = new THREE.BoxGeometry(.07, .12, .07); ear1.translate(.09, .15, -.05); const ear2 = ear1.clone(); ear2.translate(-.18, 0, 0);
  const sn = new THREE.BoxGeometry(.12, .1, .14); sn.translate(0, -.04, .2);
  DIM = { body: mk(merge([{ g: db, c: '#fff' }, { g: tl, c: '#fff' }]), DOG_MAX), head: mk(merge([{ g: hd, c: '#fff' }, { g: ear1, c: '#fff' }, { g: ear2, c: '#fff' }, { g: sn, c: '#fff' }]), DOG_MAX), leg: mk(G(.08, .36, .08, -.18), DOG_MAX * 4) };
  leashGeo = new THREE.BufferGeometry(); leashGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOG_MAX * 6), 3));
  const ln = new THREE.LineSegments(leashGeo, new THREE.LineBasicMaterial({ color: 0x151515 })); ln.frustumCulled = false; scene.add(ln);
  buildBlood();
  createPeds();
}

function newLook(kind) {
  const beach = kind === 'beach' || kind === 'lounge' || kind === 'bjog';
  const skin = pick(SKINS);
  const L = { skin, shirt: pick(SHIRTS), pants: pick(PANTS), hair: pick(HAIRS), bald: Math.random() < .1, cap: Math.random() < .14 ? pick(SHIRTS) : null, s: rand(.92, 1.08) };
  if (beach && Math.random() < .55) L.shirt = skin;
  L.legs = beach || Math.random() < .55 ? skin : L.pants;
  if (kind === 'jog' || kind === 'bjog') { L.shirt = pick(['#ff3a6a', '#30e0ff', '#ffe14a', '#ffffff', '#7dff5a']); L.legs = skin; L.pants = pick(['#1a1a1a', '#2a3aff', '#ff3a8a']); }
  if (kind === 'elder') { L.hair = pick(['#c8c8c8', '#e8e8e8', '#9a9a9a']); L.legs = L.pants; L.s = rand(.9, .98); }
  if (kind === 'kid') { L.s = rand(.55, .68); L.legs = skin; }
  return L;
}
function colorPed(p) {
  const I = PIM, L = p.look, i = p.idx;
  I.torso.setColorAt(i, L_c.set(L.shirt)); I.hips.setColorAt(i, L_c.set(L.pants)); I.head.setColorAt(i, L_c.set(L.skin));
  I.hair.setColorAt(i, L_c.set(L.cap || L.hair));
  for (const k of [0, 1]) { I.leg.setColorAt(i * 2 + k, L_c.set(L.legs)); I.arm.setColorAt(i * 2 + k, L_c.set(L.skin)); }
}
function addPed(kind, extra = {}) {
  if (peds.length >= PED_MAX) return null;
  const look = newLook(kind);
  const pathKind = kind === 'elder' || kind === 'kid' ? 'walk' : kind;
  const p = Object.assign({ idx: peds.length, kind: pathKind, home: pathKind, alive: true, x: 0, z: 0, y: 0, h: 0, px: 0, pz: 0, ox: 0, oz: 0, tox: 0, toz: 0, phase: rand(0, 6.28), speed: 1.3, look, panicT: 0, running: false, dead: null, leader: null, dog: null, dir: 1 }, extra);
  if (kind === 'elder') p.speed = rand(.6, .85);
  else if (pathKind === 'walk' || pathKind === 'dogw' || pathKind === 'board') p.speed = rand(1.05, 1.55);
  else if (pathKind === 'jog') p.speed = rand(3.1, 3.9);
  else if (pathKind === 'bjog') p.speed = rand(3.3, 4.1);
  else if (pathKind === 'beach') p.speed = rand(.9, 1.3);
  peds.push(p); colorPed(p); placePed(p, false);
  return p;
}
function createPeds() {
  for (let i = 0; i < 150; i++) addPed(Math.random() < .14 ? 'elder' : 'walk');
  for (let i = 0; i < 45; i++) { const L = addPed('walk'); const F = addPed(Math.random() < .3 ? 'kid' : 'walk', { kind: 'follow', home: 'follow' }); F.leader = L; L.speed = Math.min(L.speed, 1.25); }
  for (let i = 0; i < 34; i++) { const o = addPed('dogw'); addDog(o); }
  for (let i = 0; i < 30; i++) addPed('jog');
  for (let i = 0; i < 32; i++) addPed('board');
  for (let i = 0; i < 46; i++) addPed('beach');
  for (let i = 0; i < 16; i++) addPed('bjog');
  for (const s of BEACH_SPOTS) addPed('lounge', { spot: s });
  for (const I of Object.values(PIM)) { I.instanceColor.needsUpdate = true; }
}
function addDog(owner) {
  if (dogs.length >= DOG_MAX) return;
  const d = { idx: dogs.length, owner, alive: true, x: owner.x, z: owner.z, h: owner.h, phase: 0, col: pick(['#8a5a2a', '#1a1a1a', '#f0f0f0', '#d8a050', '#6a6a6a', '#c88040']) };
  DIM.body.setColorAt(d.idx, L_c.set(d.col)); DIM.head.setColorAt(d.idx, L_c.set(d.col));
  for (let k = 0; k < 4; k++) DIM.leg.setColorAt(d.idx * 4 + k, L_c.set(d.col));
  owner.dog = d; dogs.push(d);
}

// ---------------------------------------------------------------- placement / paths
function corners(bi, bj) {
  const x0 = bi * CELL + HALF + 3.2, z0 = bj * CELL + HALF + 3.2, x1 = (bi + 1) * CELL - HALF - 3.2, z1 = (bj + 1) * CELL - HALF - 3.2;
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
}
const CROSS = { 0: [[-1, 0, 1], [0, -1, 3]], 1: [[1, 0, 0], [0, -1, 2]], 2: [[1, 0, 3], [0, 1, 1]], 3: [[-1, 0, 2], [0, 1, 0]] };
const farFromPlayer = (x, z, d) => !player || Math.hypot(x - player.x, z - player.z) > d;
function newBeachTarget(p) { p.tx = rand(CITY + HALF + 12, WATER_X - 5); p.tz = clamp(p.pz + rand(-60, 60), -250, CITY + 250); }
function placePed(p, far) {
  const minD = far ? 130 : 12;
  for (let t = 0; t < 40; t++) {
    switch (p.kind) {
      case 'walk': case 'jog': case 'dogw':
        { let cell;
          if (!CITY_CELLS) CITY_CELLS = URBAN_CELLS.filter(b => cellZone(b.i, b.j) === 'city');
          if (p.near && player) { const ci = Math.floor(player.x / CELL), cj = Math.floor(player.z / CELL), opts = URBAN_CELLS.filter(b => Math.max(Math.abs(b.i - ci), Math.abs(b.j - cj)) <= 4); cell = opts.length ? pick(opts) : pick(URBAN_CELLS); }
          else cell = Math.random() < .6 ? pick(CITY_CELLS) : pick(URBAN_CELLS);
          p.bi = cell.i; p.bj = cell.j; }
        p.k = randi(0, 3); p.dir = Math.random() < .5 ? 1 : -1; p.t = rand(0, 60); p.cross = null;
        { const C = corners(p.bi, p.bj), a = C[p.k], b = C[(p.k + p.dir + 4) % 4]; const f = Math.min(1, p.t / Math.hypot(b[0] - a[0], b[1] - a[1])); p.px = lerp(a[0], b[0], f); p.pz = lerp(a[1], b[1], f); p.h = Math.atan2(b[0] - a[0], b[1] - a[1]); }
        break;
      case 'board': p.px = CITY + HALF + 3 + rand(-.8, .8); p.pz = rand(-250, CITY + 250); p.dir = Math.random() < .5 ? 1 : -1; break;
      case 'beach': p.px = rand(CITY + HALF + 12, WATER_X - 6); p.pz = rand(-250, CITY + 250); newBeachTarget(p); break;
      case 'bjog': p.px = WATER_X - rand(3, 8); p.pz = rand(-250, CITY + 250); p.dir = Math.random() < .5 ? 1 : -1; break;
      case 'lounge': {
        const [x, z, h] = p.spot; p.face = Math.random() < .7 ? 1 : -1; p.h = h;
        const off = p.face > 0 ? .9 : -.9; p.px = x + Math.sin(h) * off; p.pz = z + Math.cos(h) * off;
        t = 99; break;
      }
      case 'follow': if (p.leader) { p.px = p.leader.px; p.pz = p.leader.pz; } t = 99; break;
    }
    if (farFromPlayer(p.px, p.pz, minD)) break;
  }
  p.ox = p.oz = 0; p.x = p.px; p.z = p.pz;
}
function stepSidewalk(p, dist) {
  if (p.cross) {
    const c = p.cross; c.t += dist; const f = Math.min(1, c.t / c.len);
    p.px = lerp(c.ax, c.bx, f); p.pz = lerp(c.az, c.bz, f); p.h = Math.atan2(c.bx - c.ax, c.bz - c.az);
    if (f >= 1) { p.bi = c.bi; p.bj = c.bj; p.k = c.k; p.t = 0; p.cross = null; }
    return;
  }
  const C = corners(p.bi, p.bj), a = C[p.k], kb = (p.k + p.dir + 4) % 4, b = C[kb], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  p.t += dist;
  if (p.t >= len) {
    p.t -= len; p.px = b[0]; p.pz = b[1];
    if (Math.random() < .3) {
      const opts = CROSS[kb].filter(([dx, dz]) => urbanCell(p.bi + dx, p.bj + dz));
      if (opts.length) {
        const [dx, dz, nk] = pick(opts), ni = p.bi + dx, nj = p.bj + dz, tg = corners(ni, nj)[nk];
        p.cross = { ax: b[0], az: b[1], bx: tg[0], bz: tg[1], len: Math.hypot(tg[0] - b[0], tg[1] - b[1]), t: 0, bi: ni, bj: nj, k: nk };
        return;
      }
    }
    p.k = kb; return;
  }
  const f = p.t / len; p.px = lerp(a[0], b[0], f); p.pz = lerp(a[1], b[1], f); p.h = Math.atan2(b[0] - a[0], b[1] - a[1]);
}
function detachFollower(p) {
  const L = p.leader; p.leader = null; p.kind = 'walk';
  Object.assign(p, { bi: L.bi, bj: L.bj, k: L.k, t: L.t, dir: L.dir, cross: L.cross ? { ...L.cross } : null, speed: 1.3 });
  p.panicT = 6;
}

// ---------------------------------------------------------------- update
function stepPed(p, dt) {
  const fast = p.panicT > 0;
  const sp = p.speed * (fast ? (p.kind === 'jog' || p.kind === 'bjog' ? 1.25 : 2.7) : 1);
  p.running = p.kind === 'jog' || p.kind === 'bjog' || fast;
  switch (p.kind) {
    case 'walk': case 'jog': case 'dogw': stepSidewalk(p, sp * dt); break;
    case 'board':
      p.pz += p.dir * sp * dt; if (p.pz > CITY + 300) p.dir = -1; if (p.pz < -300) p.dir = 1; p.h = p.dir > 0 ? 0 : Math.PI; break;
    case 'bjog':
      p.pz += p.dir * sp * dt; if (p.pz > CITY + 300) p.dir = -1; if (p.pz < -300) p.dir = 1; p.h = p.dir > 0 ? 0 : Math.PI; break;
    case 'beach': {
      const dx = p.tx - p.px, dz = p.tz - p.pz, d = Math.hypot(dx, dz);
      if (d < 1) { if (Math.random() < .01) newBeachTarget(p); p.running = false; return; }
      p.px += dx / d * sp * dt; p.pz += dz / d * sp * dt; p.h = Math.atan2(dx, dz); break;
    }
    case 'follow': {
      const L = p.leader; if (!L || !L.alive) { if (L) detachFollower(p); break; }
      p.px = L.px - Math.cos(L.h) * .75; p.pz = L.pz + Math.sin(L.h) * .75; p.h = L.h; p.running = L.running;
      p.phase = L.phase + .9; return;
    }
  }
  p.phase += dt * sp * (p.running ? 2.6 : 4.2);
}
function killPed(p, vx, vz, speed, crush, noBlame = false) {
  p.alive = false; p.panicT = 0;
  const lying = p.kind === 'lounge';
  p.dead = { t: 0, vx: vx * rand(.6, 1.05) + rand(-1.5, 1.5), vz: vz * rand(.6, 1.05) + rand(-1.5, 1.5), vy: crush ? 0 : 2.5 + speed * .28, rx: lying ? -Math.PI / 2 : 0, ry: p.h, rz: 0, srx: rand(5, 11) * (Math.random() < .5 ? -1 : 1), sry: rand(-5, 5), landed: !!crush, crushed: !!crush, bounced: false, gy: 0 };
  p.y = lying ? .2 : .3;
  if (crush) spawnPool(p.x, p.z, rand(1.4, 2));
  spawnBlood(p.x, .9, p.z, Math.round(30 + speed * 2.2 + (crush ? 30 : 0)), vx, vz);
  if (noBlame) { if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 60) { AudioSys.splat(.4); AudioSys.scream(.5); } return; }
  screenSplat(clamp(speed / 22, .35, 1) + (crush ? .3 : 0));
  AudioSys.splat(clamp(speed / 20, .3, 1)); AudioSys.scream();
  shake = Math.min(1.2, shake + .25);
  addFelony(.22); policeAlert(); stats.peds = (stats.peds || 0) + 1;
}
function killDog(d, vx, vz, speed) {
  d.alive = false; d.flatT = 0;
  spawnBlood(d.x, .5, d.z, 18 + Math.round(speed), vx, vz); spawnPool(d.x, d.z, 1);
  screenSplat(.3); AudioSys.splat(.5);
}
function stepDead(p, dt) {
  const d = p.dead; d.t += dt;
  if (!d.landed) {
    d.vy -= 22 * dt; p.x += d.vx * dt; p.z += d.vz * dt; p.y += d.vy * dt; d.rx += d.srx * dt; d.ry += d.sry * dt;
    const r = pushCircle(p.x, p.z, .3);
    if (r.hit) { p.x = r.x; p.z = r.z; d.vx *= -.3; d.vz *= -.3; spawnBlood(p.x, p.y, p.z, 10, 0, 0); }
    if (Math.random() < dt * 25) spawnBlood(p.x, p.y + .5, p.z, 1, d.vx * .3, d.vz * .3);
    const gy = groundH(p.x, p.z);
    if (p.y <= gy + .15 && d.vy < 0) {
      if (!d.bounced && d.vy < -5) { d.bounced = true; d.vy *= -.3; d.vx *= .5; d.vz *= .5; spawnBlood(p.x, gy + .2, p.z, 12, 0, 0); }
      else { d.landed = true; d.gy = gy; p.y = gy; spawnPool(p.x, p.z, rand(1.1, 1.8)); }
    }
  }
  if (d.t > 30 && farFromPlayer(p.x, p.z, 150)) respawnPed(p);
}
function respawnPed(p) {
  p.alive = true; p.dead = null; p.panicT = 0; p.y = 0;
  if (p.home === 'follow') { p.kind = 'walk'; p.leader = null; }
  else p.kind = p.home;
  placePed(p, true);
  if (p.dog) { p.dog.alive = true; p.dog.x = p.x; p.dog.z = p.z; }
}
function resetLife() {
  for (const p of peds) {
    p.alive = true; p.dead = null; p.panicT = 0; p.y = 0; p.kind = p.home;
    if (p.home === 'follow' && !p.leader) p.kind = 'walk';
  }
  // re-link followers to their original leaders
  for (let i = 0; i < peds.length; i++) if (peds[i].home === 'follow') { peds[i].leader = peds[i - 1]; peds[i].kind = 'follow'; }
  for (const p of peds) placePed(p, false);
  for (const p of peds) if (p.kind === 'follow') placePed(p, false);
  for (const d of dogs) { d.alive = true; d.x = d.owner.x; d.z = d.owner.z; }
  for (const b of BL.parts) b.life = 0;
  for (const pl of BL.pools) pl.m.visible = false;
  BFX.splats.length = 0; BFX.dirty = true;
}

function updatePeds(dt) {
  const P = player, T = stats.time;
  const fx = Math.sin(P.h), fz = Math.cos(P.h), rx = -fz, rz = fx, spd = Math.abs(P.vf);
  const canHit = P.wmode === 'land' && wreckT === 0;
  const mon = P.tire.id === 'monster';
  L_screamCD -= dt;
  pedCrossers = [];
  const cx = camera.position.x, cz = camera.position.z;
  let moved = 0;
  for (const p of peds) {
    if (p.alive && moved < 4 && (p.kind === 'walk' || p.kind === 'jog' || p.kind === 'dogw') && Math.abs(p.x - P.x) + Math.abs(p.z - P.z) > 520) {
      p.near = true; placePed(p, true); p.near = false; moved++;
    }
    if (p.alive) {
      if (p.kind !== 'lounge') stepPed(p, dt);
      // panic / dodge
      if (p.kind !== 'lounge' && spd > 7) {
        const dx = p.x - P.x, dz = p.z - P.z;
        if (Math.abs(dx) < 22 && Math.abs(dz) < 22) {
          const pr = dx * fx + dz * fz, lat = dx * rx + dz * rz;
          if (pr > -2 && pr < 20 && Math.abs(lat) < 5) {
            if (p.panicT <= 0 && L_screamCD < 0 && Math.random() < .3) { AudioSys.scream(.5); L_screamCD = 1.2; }
            p.panicT = 3; const sd = lat >= 0 ? 1 : -1; p.tox = rx * sd * 3.5; p.toz = rz * sd * 3.5;
          }
        }
      }
      if (p.panicT > 0) {
        p.panicT -= dt;
        const ddx = p.tox - p.ox, ddz = p.toz - p.oz, dd = Math.hypot(ddx, ddz);
        if (dd > .05) { const m = Math.min(dd, 5 * dt); p.ox += ddx / dd * m; p.oz += ddz / dd * m; if (dd > .3) p.h = Math.atan2(ddx, ddz); }
        if (p.kind === 'lounge') p.panicT = 0;
      } else if (p.ox || p.oz) {
        const dd = Math.hypot(p.ox, p.oz), m = Math.min(dd, 1 * dt);
        if (dd < .02) p.ox = p.oz = 0; else { p.ox -= p.ox / dd * m; p.oz -= p.oz / dd * m; }
      }
      p.x = p.px + p.ox; p.z = p.pz + p.oz;
      if (p.cross) pedCrossers.push(p);
      // run over?
      if (canHit) {
        const dx = p.x - P.x, dz = p.z - P.z;
        if (Math.abs(dx) < 5 && Math.abs(dz) < 5) {
          const s = clamp(dx * fx + dz * fz, -P.L / 2, P.L / 2), ex = dx - fx * s, ez = dz - fz * s, d = Math.hypot(ex, ez), R = P.W / 2 + .3;
          if (d < R) {
            if (spd > 2.5 || (p.kind === 'lounge' && spd > 1)) { killPed(p, P.vx, P.vz, spd, mon); P.vx *= .93; P.vz *= .93; P.susV += 1.2; }
            else if (d > .01) { p.ox += ex / d * (R - d); p.oz += ez / d * (R - d); }
          }
        }
      }
    } else stepDead(p, dt);
    // render (skip far ones)
    if (Math.abs(p.x - cx) < 300 && Math.abs(p.z - cz) < 300) renderPed(p);
  }
  // dogs
  for (const d of dogs) {
    const o = d.owner;
    if (d.alive) {
      if (o.alive && Math.abs(d.x - o.x) + Math.abs(d.z - o.z) > 12) { d.x = o.x; d.z = o.z; }
      if (o.alive) {
        const tx = o.x + Math.sin(o.h) * 1.4 - Math.cos(o.h) * .45, tz = o.z + Math.cos(o.h) * 1.4 + Math.sin(o.h) * .45;
        const dx = tx - d.x, dz = tz - d.z, dd = Math.hypot(dx, dz);
        const mv = Math.min(dd, (o.running ? 6 : 2.5) * dt + dd * dt * 3);
        if (dd > .01) { d.x += dx / dd * mv; d.z += dz / dd * mv; }
        d.h += angDiff(d.h, dd > .1 ? Math.atan2(dx, dz) : o.h) * Math.min(1, dt * 8);
        d.phase += dt * (mv / dt) * 6;
      }
      if (canHit) {
        const dx = d.x - P.x, dz = d.z - P.z;
        if (Math.abs(dx) < 4 && Math.abs(dz) < 4) {
          const s = clamp(dx * fx + dz * fz, -P.L / 2, P.L / 2), d2 = Math.hypot(dx - fx * s, dz - fz * s);
          if (d2 < P.W / 2 + .3 && spd > 2.5) killDog(d, P.vx, P.vz, spd);
        }
      }
    }
    renderDog(d, T);
  }
  for (const I of Object.values(PIM)) I.instanceMatrix.needsUpdate = true;
  for (const I of Object.values(DIM)) I.instanceMatrix.needsUpdate = true;
  leashGeo.attributes.position.needsUpdate = true;
}

function renderPed(p) {
  const I = PIM, L = p.look, s = L.s, i = p.idx;
  let swing = 0, armSw = 0, armZ = .08, legZ = 0;
  if (p.alive && p.kind === 'lounge') { L_body(p.x, .17, p.z, p.face > 0 ? -Math.PI / 2 : Math.PI / 2, p.h, 0, s, s, s); armZ = .25; legZ = .06; }
  else if (!p.alive) {
    const d = p.dead;
    if (d.landed) { L_body(p.x, d.gy + .13, p.z, Math.PI / 2, d.ry, 0, s, s, s * (d.crushed ? .3 : 1)); armZ = 1.25; legZ = .3; }
    else { L_body(p.x, p.y, p.z, d.rx, d.ry, d.rz, s, s, s); armZ = .9; swing = .5; }
  } else {
    const run = p.running, amp = run ? .95 : .5;
    swing = Math.sin(p.phase) * amp; armSw = -Math.sin(p.phase) * (run ? .9 : .4);
    const bob = Math.abs(Math.cos(p.phase)) * (run ? .1 : .035);
    L_body(p.x, bob, p.z, run ? .12 : 0, p.h, 0, s, s, s);
  }
  L_part(I.torso, i, 0, .88, 0, 0, 0);
  L_part(I.hips, i, 0, .94, 0, 0, 0);
  L_part(I.head, i, 0, 1.47, 0, 0, 0);
  if (L.bald && !L.cap) I.hair.setMatrixAt(i, L_ZERO); else L_part(I.hair, i, 0, 1.72, 0, 0, 0);
  L_part(I.leg, i * 2, .11, .86, 0, swing, legZ); L_part(I.leg, i * 2 + 1, -.11, .86, 0, -swing, -legZ);
  L_part(I.arm, i * 2, .29, 1.42, 0, armSw, armZ); L_part(I.arm, i * 2 + 1, -.29, 1.42, 0, -armSw, -armZ);
}
function renderDog(d, T) {
  const o = d.owner, pos = leashGeo.attributes.position.array, j = d.idx * 6;
  if (d.alive) {
    L_body(d.x, 0, d.z, 0, d.h, 0, 1, 1, 1);
    const sw = Math.sin(d.phase) * .6;
    L_part(DIM.body, d.idx, 0, 0, 0, 0, 0);
    L_part(DIM.head, d.idx, 0, .66 + Math.sin(T * 3 + d.idx) * .02, .48, 0, 0);
    L_part(DIM.leg, d.idx * 4, .1, .36, .26, sw, 0); L_part(DIM.leg, d.idx * 4 + 1, -.1, .36, .26, -sw, 0);
    L_part(DIM.leg, d.idx * 4 + 2, .1, .36, -.26, -sw, 0); L_part(DIM.leg, d.idx * 4 + 3, -.1, .36, -.26, sw, 0);
  } else {
    L_body(d.x, .02, d.z, 0, d.h, Math.PI / 2, 1, 1, .5);
    L_part(DIM.body, d.idx, 0, 0, 0, 0, 0); L_part(DIM.head, d.idx, 0, .5, .48, 0, 0);
    for (let k = 0; k < 4; k++) L_part(DIM.leg, d.idx * 4 + k, k % 2 ? -.1 : .1, .36, k < 2 ? .26 : -.26, .3, 0);
  }
  if (d.alive && o.alive) {
    L_hand.set(-.3, .95, .15).applyMatrix4(L_body(o.x, 0, o.z, 0, o.h, 0, o.look.s, o.look.s, o.look.s));
    pos[j] = L_hand.x; pos[j + 1] = L_hand.y; pos[j + 2] = L_hand.z;
    pos[j + 3] = d.x + Math.sin(d.h) * .5; pos[j + 4] = .62; pos[j + 5] = d.z + Math.cos(d.h) * .5;
  } else for (let k = 0; k < 6; k++) pos[j + k] = 0;
}

// ---------------------------------------------------------------- blood
const BL = { parts: [], pools: [], idx: 0, pIdx: 0, im: null, active: 0 };
function buildBlood() {
  const n = 500;
  BL.im = new THREE.InstancedMesh(new THREE.BoxGeometry(.13, .13, .13), ps1(new THREE.MeshBasicMaterial({ color: '#8f0008' })), n);
  BL.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); BL.im.frustumCulled = false;
  for (let i = 0; i < n; i++) { BL.im.setMatrixAt(i, L_ZERO); BL.parts.push({ life: 0 }); }
  scene.add(BL.im);
  const pg = new THREE.CircleGeometry(1, 10); pg.rotateX(-Math.PI / 2);
  for (let i = 0; i < 60; i++) {
    const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: i % 2 ? '#5c0006' : '#6a000a', transparent: true, opacity: .92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
    m.visible = false; m.scale.set(.1, 1, .1); scene.add(m); BL.pools.push({ m, cur: .1, target: 1 });
  }
  BFX.cv = $('bloodfx'); BFX.g = BFX.cv.getContext('2d'); bfxResize(); addEventListener('resize', bfxResize);
}
function spawnBlood(x, y, z, n, vx, vz) {
  for (let i = 0; i < n; i++) {
    const b = BL.parts[BL.idx = (BL.idx + 1) % BL.parts.length];
    b.x = x + rand(-.3, .3); b.y = y + rand(-.3, .4); b.z = z + rand(-.3, .3);
    b.vx = vx * rand(.1, .65) + rand(-3.5, 3.5); b.vy = rand(1.5, 8.5); b.vz = vz * rand(.1, .65) + rand(-3.5, 3.5);
    b.life = rand(3, 7); b.s = rand(.5, 1.7); b.rest = false;
  }
}
function spawnPool(x, z, size) {
  const pl = BL.pools[BL.pIdx = (BL.pIdx + 1) % BL.pools.length];
  pl.m.position.set(x + rand(-.3, .3), groundH(x, z) + .06 + (BL.pIdx % 12) * .003, z + rand(-.3, .3));
  pl.m.rotation.y = rand(0, 6.28); pl.cur = .15; pl.target = size; pl.sx = rand(.8, 1.25); pl.m.visible = true;
}
function updateBlood(dt) {
  let any = false;
  for (let i = 0; i < BL.parts.length; i++) {
    const b = BL.parts[i]; if (b.life <= 0) continue;
    any = true; b.life -= dt;
    if (!b.rest) {
      b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const gy = groundH(b.x, b.z); if (b.y <= gy + .04) { b.y = gy + .04; b.rest = true; }
    }
    if (b.life <= 0) BL.im.setMatrixAt(i, L_ZERO);
    else { const k = Math.min(1, b.life) * b.s; L_body(b.x, b.y, b.z, 0, b.x * 3, 0, k * (b.rest ? 1.6 : 1), k * (b.rest ? .2 : 1), k * (b.rest ? 1.6 : 1)); BL.im.setMatrixAt(i, L_B); }
  }
  if (any || BL.active) BL.im.instanceMatrix.needsUpdate = true;
  BL.active = any;
  for (const pl of BL.pools) if (pl.m.visible && pl.cur < pl.target) { pl.cur += (pl.target - pl.cur) * dt * .7 + dt * .02; pl.m.scale.set(pl.cur * pl.sx, 1, pl.cur); }
  drawBFX(dt);
}

// ---------------------------------------------------------------- blood on the screen
const BFX = { cv: null, g: null, w: 320, h: 180, splats: [], dirty: false };
function bfxResize() { BFX.w = 320; BFX.h = Math.max(120, Math.round(320 * innerHeight / innerWidth)); BFX.cv.width = BFX.w; BFX.cv.height = BFX.h; BFX.dirty = true; }
function screenSplat(I, poop = false) {
  const n = Math.round(3 + I * 9);
  for (let i = 0; i < n; i++) {
    const x = rand(8, BFX.w - 8), y = rand(4, BFX.h * .72); let r = rand(5, 12) * (.7 + I * .8);
    const blobs = []; for (let k = 0, m = randi(5, 11); k < m; k++) blobs.push([rand(-r, r) * 1.1, rand(-r, r) * .9, rand(r * .22, r * .62)]);
    const dots = []; for (let k = 0, m = randi(4, 12); k < m; k++) { const a = rand(0, 6.28), dd = r * rand(1.3, 2.6); dots.push([Math.cos(a) * dd, Math.sin(a) * dd, rand(.8, 2.4)]); }
    const drips = []; for (let k = 0, m = randi(1, 4); k < m; k++) drips.push({ x: x + rand(-r * .7, r * .7), y0: y + rand(0, r * .4), len: 0, v: rand(2, 8), w: rand(1.5, 3.6), delay: rand(.1, 1) });
    if (poop) { r *= .8; drips.length = Math.min(drips.length, 1); }
    BFX.splats.push({ x, y, r, blobs, dots, drips, age: 0, c1: poop ? '#ecece4' : '#6e0008', c2: poop ? '#3a3a2c' : '#a3101a' });
    if (poop) break;
  }
  BFX.dirty = true;
}
function drawBFX(dt) {
  if (!BFX.splats.length && !BFX.dirty) return;
  const g = BFX.g; g.clearRect(0, 0, BFX.w, BFX.h); BFX.dirty = false;
  for (let i = BFX.splats.length - 1; i >= 0; i--) {
    const s = BFX.splats[i]; s.age += dt;
    const a = s.age < 3.5 ? 1 : Math.max(0, 1 - (s.age - 3.5) / 3);
    if (a <= 0) { BFX.splats.splice(i, 1); BFX.dirty = true; continue; }
    g.globalAlpha = a * .93;
    g.fillStyle = s.c1;
    for (const d of s.drips) {
      if (s.age > d.delay) { d.v += dt * 10; d.len += d.v * dt; }
      g.fillRect(Math.round(d.x - d.w / 2), Math.round(d.y0), Math.round(d.w), Math.round(d.len));
      g.beginPath(); g.arc(d.x, d.y0 + d.len, d.w * .85, 0, 7); g.fill();
    }
    for (const [bx, by, br] of s.blobs) { g.beginPath(); g.arc(s.x + bx, s.y + by, br, 0, 7); g.fill(); }
    for (const [bx, by, br] of s.dots) { g.beginPath(); g.arc(s.x + bx, s.y + by, br, 0, 7); g.fill(); }
    g.fillStyle = s.c2;
    for (const [bx, by, br] of s.blobs) { g.beginPath(); g.arc(s.x + bx - br * .25, s.y + by - br * .25, br * .45, 0, 7); g.fill(); }
    BFX.dirty = true;
  }
  g.globalAlpha = 1;
}
function clearBFX() { BFX.splats.length = 0; if (BFX.g) BFX.g.clearRect(0, 0, BFX.w, BFX.h); }

// ---------------------------------------------------------------- sounds
AudioSys.scream = function (vol = 1) {
  if (!this.ctx) return;
  const c = this.ctx, t = c.currentTime, base = rand(520, 950);
  const o = c.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(base * 1.35, t); o.frequency.exponentialRampToValueAtTime(base * .55, t + .75);
  const lfo = c.createOscillator(); lfo.frequency.value = rand(6, 9); lfo.connect(this.gain(base * .07)).connect(o.frequency);
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rand(1000, 1500); f.Q.value = 1.6;
  const g = this.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.24 * vol, t + .04); g.gain.setTargetAtTime(0, t + .5, .12);
  o.connect(f).connect(g).connect(this.master); o.start(t); lfo.start(t); o.stop(t + 1.1); lfo.stop(t + 1.1);
};
AudioSys.splat = function (v = 1) {
  if (!this.ctx) return;
  const c = this.ctx, t = c.currentTime;
  const n = this.noise(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
  const g = this.gain(.8 * v); g.gain.setTargetAtTime(0, t + .03, .08); n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + .4);
  const n2 = this.noise(), f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 900; f2.Q.value = 2;
  const g2 = this.gain(.5 * v); g2.gain.setTargetAtTime(0, t + .08, .15); n2.connect(f2).connect(g2).connect(this.master); n2.start(t + .02); n2.stop(t + .6);
  const o = c.createOscillator(); o.frequency.value = 90; o.frequency.setTargetAtTime(40, t, .06); const og = this.gain(.7 * v); og.gain.setTargetAtTime(0, t + .02, .07); o.connect(og).connect(this.master); o.start(t); o.stop(t + .35);
};
AudioSys.splash = function (v = 1) {
  if (!this.ctx) return;
  const c = this.ctx, t = c.currentTime;
  const n = this.noise(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1600; f.frequency.setTargetAtTime(400, t, .3);
  const g = this.gain(.6 * v); g.gain.setTargetAtTime(0, t + .1, .25); n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + 1.4);
};
AudioSys.setUnder = function (on) { if (this.ctx && this.uwF) this.uwF.frequency.setTargetAtTime(on ? 450 : 20000, this.ctx.currentTime, .1); };
