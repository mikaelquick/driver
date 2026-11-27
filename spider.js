'use strict';
/* =====================================================================
   SPIDER  —  a giant spider you pick like any other vehicle:
   procedural 8-leg gait, wall & roof climbing, web swinging, web shots
   ===================================================================== */
const SP_TIRE = { id: 'spider', name: '-', radius: .5, width: .3, grip: 1, top: 1, accel: 1 };
const SP_ENG = { id: 'spider', name: '-', hp: 0, cyl: 4, top: 45, accel: 10, idle: 0, red: 6000 };
const SP_CAR = { id: 'spider', name: 'SPINDEL', durability: 1.6, mass: .5 };
const SP_BH = 1.15;          // body centre above the surface
const SP_FEM = 1.6, SP_TIB = 1.95;

const SPD = {
  obj: null, legs: [], pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(),
  up: new THREE.Vector3(0, 1, 0), fwd: new THREE.Vector3(0, 0, 1), mode: 'ground', h: 0, spd: 0, wall: null, wa: 0,
  anchor: new THREE.Vector3(), rope: 0, prevJump: false, prevWeb: false, prevShoot: false, lvx: 0, lvz: 0, damage: 0,
  rope3: null, strands: null, strandI: 0, snap: true, tickCD: 0,
};
const _sv = new THREE.Vector3(), _sv2 = new THREE.Vector3(), _sv3 = new THREE.Vector3(), _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion();
const SP_Y = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- model
function buildSpider(accent = '#c8651c') {
  const root = new THREE.Group(), bodyG = new THREE.Group(); root.add(bodyG);
  const P = [], G = [];
  const sph = (r, sx, sy, sz, x, y, z, c, rx = 0) => { const g = new THREE.SphereGeometry(r, 9, 7); g.scale(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(x, y, z); P.push({ g, c }); };
  const B = (w, h, d, x, y, z, c, rx = 0, ry = 0) => boxPart(P, w, h, d, x, y, z, c, rx, ry);
  const dark = '#24170f', darker = '#150d08', orange = accent;
  sph(.62, 1, .62, 1.15, 0, .08, .42, dark);                       // cephalothorax
  sph(1, 1.08, .86, 1.32, 0, .42, -1.42, darker, -.18);             // abdomen
  B(.5, .08, .16, 0, 1.25, -1.12, '#d01818', 0, .5); B(.5, .08, .16, 0, 1.25, -1.12, '#d01818', 0, -.5); // hourglass
  B(.4, .08, .14, 0, 1.2, -1.62, '#d01818', 0, .55); B(.4, .08, .14, 0, 1.2, -1.62, '#d01818', 0, -.55);
  for (let i = 0; i < 4; i++) B(1.9 - i * .25, .05, .1, 0, 1.0 - i * .16, -2.1 - i * .18, orange, -.6 - i * .2); // stripes
  const hr = mulberry32(7);
  for (let i = 0; i < 40; i++) { // bristles
    const a = hr() * 6.28, e = hr() * 1.3, x = Math.cos(a) * Math.cos(e) * 1.05, y = .42 + Math.sin(e) * .82, z = -1.42 + Math.sin(a) * Math.cos(e) * 1.3;
    B(.05, .22, .05, x, y, z, hr() < .3 ? orange : '#3a2a1c', hr() - .5, hr() * 3);
  }
  B(.2, .42, .22, .14, -.18, 1.12, darker, .3); B(.2, .42, .22, -.14, -.18, 1.12, darker, .3); // chelicerae
  B(.07, .25, .07, .14, -.46, 1.24, '#e6d2a0', .6); B(.07, .25, .07, -.14, -.46, 1.24, '#e6d2a0', .6);   // fangs
  for (const s of [-1, 1]) { B(.12, .12, .62, s * .3, -.05, 1.25, dark, .5, s * .3); B(.11, .11, .45, s * .42, -.32, 1.48, orange, 1.1, s * .3); } // palps
  B(.24, .18, .3, 0, .1, -2.75, '#3a2a1c', .5); // spinnerets
  for (const [x, y, z, s] of [[.13, .38, .92, .13], [-.13, .38, .92, .13], [.3, .33, .85, .09], [-.3, .33, .85, .09], [.07, .5, .7, .07], [-.07, .5, .7, .07], [.36, .42, .62, .07], [-.36, .42, .62, .07]])
    boxPart(G, s, s, s * .6, x, y, z, '#ff2a1a');
  const body = new THREE.Mesh(merge(P), M.vc); bodyG.add(body);
  bodyG.add(new THREE.Mesh(merge(G), M.glow));
  // legs: femur + tibia stretched between joints each frame
  const fp = []; boxPart(fp, .22, .22, 1, 0, 0, .5, dark); boxPart(fp, .26, .26, .1, 0, 0, .95, orange);
  const tp = []; boxPart(tp, .16, .16, 1, 0, 0, .5, darker); boxPart(tp, .2, .2, .08, 0, 0, .05, orange); boxPart(tp, .09, .09, .14, 0, 0, .96, '#0a0604');
  const fG = merge(fp), tG = merge(tp);
  const legs = [];
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const a = [.5, 1.12, 1.9, 2.5][k], R = [3.0, 2.6, 2.6, 3.0][k];
    const fem = new THREE.Mesh(fG, M.vc), tib = new THREE.Mesh(tG, M.vc);
    fem.frustumCulled = tib.frustumCulled = false; root.add(fem); root.add(tib);
    legs.push({
      s, k, fem, tib, grp: (k + (s > 0 ? 1 : 0)) % 2,
      hip: new THREE.Vector3(s * .42, .02, .7 - k * .27),
      rest: new THREE.Vector3(s * Math.sin(a) * R, -SP_BH, .3 + Math.cos(a) * R),
      foot: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: -1,
    });
  }
  // web line (current swing rope)
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const rope3 = new THREE.Line(rg, new THREE.LineBasicMaterial({ color: 0xffffff })); rope3.frustumCulled = false; rope3.visible = false; root.add(rope3);
  const obj = { root, tilt: bodyG, body, wheels: [], L: 3.2, W: 2.6, axleY: 0, tire: SP_TIRE, xW: 1.3, zW: 1.6, lightbar: null, topY: 2.3, spider: true, legs, rope3 };
  // standing pose (used by the showroom; the game re-poses every frame)
  bodyG.position.set(0, SP_BH, 0); bodyG.updateMatrix();
  for (const L of legs) { L.foot.copy(L.rest); L.foot.y = 0; spLegIK(L, bodyG.matrix, SP_Y); }
  return obj;
}
function initWebs() {
  if (SPD.strands) return;
  // persistent web strands left in the world
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 6), 3)); sg.setDrawRange(0, 0);
  SPD.strands = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: .75 }));
  SPD.strands.frustumCulled = false; scene.add(SPD.strands);
  SPD.strandN = 0;
}
const _ikH = new THREE.Vector3(), _ikD = new THREE.Vector3(), _ikB = new THREE.Vector3(), _ikK = new THREE.Vector3();
function spLegIK(L, bodyM, up) { // hip -> knee -> foot, knee arches up like a real spider
  const H = _ikH.copy(L.hip).applyMatrix4(bodyM), F = L.foot;
  _ikD.subVectors(F, H); const d = _ikD.length();
  const a = SP_FEM, b = SP_TIB, dc = clamp(d, .4, a + b - .02);
  _ikD.divideScalar(d || 1);
  const x = (a * a - b * b + dc * dc) / (2 * dc), hh = Math.sqrt(Math.max(0, a * a - x * x));
  _ikB.copy(up).addScaledVector(_ikD, -up.dot(_ikD));
  if (_ikB.lengthSq() < 1e-4) _ikB.set(0, 1, 0); _ikB.normalize();
  const K = _ikK.copy(H).addScaledVector(_ikD, x).addScaledVector(_ikB, hh);
  L.fem.position.copy(H); L.fem.up.copy(up); L.fem.lookAt(K); L.fem.scale.set(1, 1, H.distanceTo(K));
  L.tib.position.copy(K); L.tib.up.copy(up); L.tib.lookAt(F); L.tib.scale.set(1, 1, Math.max(.2, K.distanceTo(F)));
}
function addStrand(a, b) {
  const arr = SPD.strands.geometry.attributes.position.array, i = SPD.strandI;
  arr.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
  SPD.strandI = (i + 1) % 60; SPD.strandN = Math.min(60, SPD.strandN + 1);
  SPD.strands.geometry.setDrawRange(0, SPD.strandN * 2); SPD.strands.geometry.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- world queries
function spGrid(x, z) { return colGrid.get(Math.floor(x / CG) * 10007 + Math.floor(z / CG)); }
function spSupport(x, z, feet) {
  let g = groundH(x, z); if (x > WATER_X) g = Math.max(g, 0);
  const a = spGrid(x, z);
  if (a) for (const b of a) if (b.h < 900 && b.h > g && b.h <= feet + 1.3 && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) g = b.h;
  return g;
}
function spBlock(x, z, r, feet) {
  let best = null, bp = 0;
  const gx0 = Math.floor((x - r) / CG), gx1 = Math.floor((x + r) / CG), gz0 = Math.floor((z - r) / CG), gz1 = Math.floor((z + r) / CG);
  for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
    const a = colGrid.get(gx * 10007 + gz); if (!a) continue;
    for (const b of a) {
      if (b.h <= feet + 1.3) continue;
      const dx = x - clamp(x, b.x0, b.x1), dz = z - clamp(z, b.z0, b.z1), d = Math.hypot(dx, dz);
      if (d < r && r - d >= bp) { bp = r - d; best = b; }
    }
  }
  return best;
}
function spInside(x, y, z) {
  const a = spGrid(x, z);
  if (a) for (const b of a) if (b.h < 900 && y < b.h && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return b;
  return null;
}

// ---------------------------------------------------------------- start / reset
function spiderPlayer(obj) {
  return {
    spider: true, air: null, obj, car: SP_CAR, tire: SP_TIRE, eng: SP_ENG, spec: { top: 12 }, baseSpec: { top: 12 },
    x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, yaw: 0, steer: 0, vf: 0, slip: 0, acc: 0, latAcc: 0, rpm: 0, gear: 1, load: 0,
    damage: 0, susY: 0, susV: 0, pitch: 0, roll: 0, L: 3.2, W: 2.6, mode: 'player', mass: SP_CAR.mass, lastSurf: 'road',
    skidL: [null, null], wmode: 'land', dive: false, wheelTilt: 0,
  };
}
function spiderStart(p) {
  initWebs();
  const S = SPD;
  S.obj = p.obj; S.legs = p.obj.legs; S.rope3 = p.obj.rope3;
  p.x = CITY - LANE; p.z = CITY / 2 + 20; p.h = 0;
  S.pos.set(p.x, spSupport(p.x, p.z, 0) + SP_BH, p.z); S.vel.set(0, 0, 0);
  S.h = 0; S.spd = 0; S.mode = 'ground'; S.wall = null; S.snap = true; S.prevJump = S.prevWeb = S.prevShoot = true; S.lvx = S.lvz = 0;
  p.y = S.pos.y - SP_BH;
}
function spiderReset() {
  if (SPD.strands) { SPD.strandN = 0; SPD.strandI = 0; SPD.strands.geometry.setDrawRange(0, 0); }
}

// ---------------------------------------------------------------- movement
function spAttachWall(b, px, pz) {
  const S = SPD;
  const ex = px < b.x0 ? b.x0 - px : px > b.x1 ? px - b.x1 : -1;
  const ez = pz < b.z0 ? b.z0 - pz : pz > b.z1 ? pz - b.z1 : -1;
  let nx = 0, nz = 0;
  if (ex < 0 && ez < 0) { // inside footprint: nearest face
    const m = Math.min(px - b.x0, b.x1 - px, pz - b.z0, b.z1 - pz);
    if (m === px - b.x0) nx = -1; else if (m === b.x1 - px) nx = 1; else if (m === pz - b.z0) nz = -1; else nz = 1;
  } else if (ex >= ez) nx = px < b.x0 ? -1 : 1; else nz = pz < b.z0 ? -1 : 1;
  S.wall = { b, nx, nz };
  // climb angle from current heading
  const fx = Math.sin(S.h), fz = Math.cos(S.h), Tx = nz, Tz = -nx;
  S.wa = Math.atan2(fx * Tx + fz * Tz, Math.max(.3, -(fx * nx + fz * nz)));
  S.mode = 'wall'; S.vel.set(0, 0, 0); S.spd = Math.max(2, S.spd * .6);
  spSnapWall();
  if (AudioSys.ctx) AudioSys.tick(.5);
}
function spSnapWall() {
  const S = SPD, { b, nx, nz } = S.wall, p = S.pos;
  if (nx) { p.x = (nx > 0 ? b.x1 : b.x0) + nx * SP_BH; p.z = clamp(p.z, b.z0, b.z1); }
  else { p.z = (nz > 0 ? b.z1 : b.z0) + nz * SP_BH; p.x = clamp(p.x, b.x0, b.x1); }
}
function spLand() {
  const S = SPD;
  const hv = Math.hypot(S.vel.x, S.vel.z);
  if (hv > 1) { const a = Math.atan2(S.vel.x, S.vel.z); S.spd = hv * Math.max(0, Math.cos(angDiff(S.h, a))) * .6; } else S.spd = 0;
  if (S.vel.y < -14) { shake = Math.min(1.2, shake + .3); if (AudioSys.ctx) AudioSys.crash(6); }
  S.mode = 'ground'; S.vel.set(0, 0, 0);
}
function spFindAnchor() {
  const S = SPD, p = S.pos;
  for (const el of [.95, .75, 1.15, .55, 1.35]) for (const yw of [0, .35, -.35, .7, -.7]) {
    const ce = Math.cos(el), dx = Math.sin(S.h + yw) * ce, dy = Math.sin(el), dz = Math.cos(S.h + yw) * ce;
    for (let t = 4; t < 95; t += 1.5) {
      const x = p.x + dx * t, y = p.y + 1 + dy * t, z = p.z + dz * t;
      if (spInside(x, y, z) || (t > 8 && y < groundH(x, z))) return _sv.set(x - dx * .3, y - dy * .3, z - dz * .3);
    }
  }
  // nothing to stick to: web into the sky like a true super-spider
  return _sv.set(p.x + Math.sin(S.h) * 20, p.y + 26, p.z + Math.cos(S.h) * 20);
}
function spStartSwing() {
  const S = SPD, a = spFindAnchor();
  S.anchor.copy(a);
  const d = S.pos.distanceTo(a);
  _sv2.subVectors(a, S.pos).normalize();
  if (S.mode === 'wall') { S.pos.x += S.wall.nx * .6; S.pos.z += S.wall.nz * .6; S.vel.copy(_sv2).multiplyScalar(12); S.wall = null; }
  else if (S.mode === 'ground') { S.vel.set(Math.sin(S.h) * S.spd, 0, Math.cos(S.h) * S.spd).addScaledVector(_sv2, 14); }
  else S.vel.addScaledVector(_sv2, 4);
  S.rope = S.rope0 = d * .92; S.mode = 'swing';
  if (AudioSys.ctx) AudioSys.thwip(.5);
}
function spRelease() {
  const S = SPD;
  addStrand(S.anchor, _sv.copy(S.pos).addScaledVector(S.up, -.3));
  S.vel.y += 4; S.mode = 'air';
}
function spWebShot() {
  const S = SPD, fx = Math.sin(S.h), fz = Math.cos(S.h);
  let best = null, bd = 48;
  for (const c of traffic) {
    if (c.mode === 'off') continue;
    const dx = c.x - S.pos.x, dz = c.z - S.pos.z, d = Math.hypot(dx, dz);
    if (d < bd && d > 1 && (dx * fx + dz * fz) / d > .8) { bd = d; best = c; }
  }
  if (AudioSys.ctx) AudioSys.thwip(.45);
  if (best) {
    if (best.mode === 'chase') { endChase(best); }
    toCrashed(best); best.vx = best.vz = 0; best.spin = 0; best.crashT = -8;
    addStrand(S.pos, _sv.set(best.x, groundH(best.x, best.z) + 1.4, best.z));
    for (let i = 0; i < 3; i++) addStrand(_sv2.set(best.x + rand(-2, 2), groundH(best.x, best.z) + rand(.3, 1.8), best.z + rand(-2, 2)), _sv3.set(best.x + rand(-2, 2), groundH(best.x, best.z) + rand(.3, 1.8), best.z + rand(-2, 2)));
    showMsg(best.police ? 'POLISBILEN FAST I NÄTET!' : 'FAST I NÄTET!', 1.6, '#ffffff');
    if (best.police) addFelony(.1);
  } else {
    // splat web on whatever is ahead
    for (let t = 3; t < 45; t += 1) {
      const x = S.pos.x + fx * t, y = S.pos.y + .2, z = S.pos.z + fz * t;
      if (spInside(x, y, z) || y < groundH(x, z) || t > 44) { addStrand(S.pos, _sv.set(x, y, z)); break; }
    }
  }
}
function updateSpider(p, inp, dt) {
  const S = SPD, pos = S.pos;
  pos.x = p.x; pos.z = p.z;
  if (S.mode === 'ground' && Math.hypot(p.vx - S.lvx, p.vz - S.lvz) > 4) { S.vel.set(p.vx, 7, p.vz); S.mode = 'air'; } // knocked by a car
  const jumpE = inp.up && !S.prevJump; S.prevJump = inp.up;
  const webE = inp.web && !S.prevWeb; S.prevWeb = inp.web;
  if (inp.shoot && !S.prevShoot) spWebShot(); S.prevShoot = inp.shoot;
  const fwdIn = (inp.thr ? 1 : 0) - (inp.brk ? .65 : 0);
  if (webE && S.mode !== 'swing') spStartSwing();
  if (S.mode === 'swing' && !inp.web) spRelease();
  const ox = pos.x, oz = pos.z;
  if (S.mode === 'ground') {
    S.h += inp.steer * 2.9 * dt;
    S.spd += clamp(fwdIn * 12.5 - S.spd, -45 * dt, 32 * dt);
    const fx = Math.sin(S.h), fz = Math.cos(S.h), feet = pos.y - SP_BH;
    let nx = pos.x + fx * S.spd * dt, nz = pos.z + fz * S.spd * dt;
    const b = spBlock(nx, nz, .95, feet);
    if (b && b.h < 900 && S.spd > .5) spAttachWall(b, ox, oz);
    else {
      if (b) { const r = pushCircle(nx, nz, .95, feet + 1.3); nx = r.x; nz = r.z; }
      pos.x = nx; pos.z = nz;
      const sup = spSupport(nx, nz, feet);
      if (sup < feet - 1.6) { S.mode = 'air'; S.vel.set(fx * S.spd, 0, fz * S.spd); }
      else pos.y += (sup + SP_BH - pos.y) * Math.min(1, dt * 14);
      if (jumpE) { S.vel.set(fx * S.spd * 1.1, 12, fz * S.spd * 1.1); S.mode = 'air'; if (AudioSys.ctx) AudioSys.tick(.6); }
    }
  } else if (S.mode === 'wall') {
    const W = S.wall, b = W.b, Tx = W.nz, Tz = -W.nx;
    S.wa += inp.steer * 2.6 * dt;
    S.spd += clamp(fwdIn * 8.5 - S.spd, -40 * dt, 30 * dt);
    const cw = Math.cos(S.wa), sw = Math.sin(S.wa);
    pos.y += cw * S.spd * dt; pos.x += Tx * sw * S.spd * dt; pos.z += Tz * sw * S.spd * dt;
    // wrap around building corners
    let nn = null;
    if (W.nx) { if (pos.z > b.z1) nn = [0, 1]; else if (pos.z < b.z0) nn = [0, -1]; }
    else { if (pos.x > b.x1) nn = [1, 0]; else if (pos.x < b.x0) nn = [-1, 0]; }
    if (nn) {
      if (W.nx) pos.x = W.nx > 0 ? b.x1 - .05 : b.x0 + .05; else pos.z = W.nz > 0 ? b.z1 - .05 : b.z0 + .05;
      W.nx = nn[0]; W.nz = nn[1];
    }
    spSnapWall();
    const sup = spSupport(pos.x + W.nx * 1.5, pos.z + W.nz * 1.5, pos.y);
    if (pos.y > b.h + .25) { // over the top onto the roof
      const inw = Math.min(1.6, (W.nx ? b.x1 - b.x0 : b.z1 - b.z0) * .45);
      pos.x -= W.nx * (SP_BH + inw); pos.z -= W.nz * (SP_BH + inw); pos.y = b.h + SP_BH;
      S.h = Math.atan2(-W.nx, -W.nz); S.mode = 'ground'; S.wall = null; S.spd = 4;
    } else if (pos.y - SP_BH * .5 <= sup && cw * S.spd < 0) { // back down on the street
      pos.x += W.nx * .6; pos.z += W.nz * .6; pos.y = sup + SP_BH; S.h = Math.atan2(W.nx, W.nz); S.mode = 'ground'; S.wall = null; S.spd = 2;
    } else {
      pos.y = Math.max(pos.y, sup + SP_BH * .5);
      if (jumpE) { S.vel.set(W.nx * 9, 7, W.nz * 9); S.h = Math.atan2(W.nx, W.nz); S.mode = 'air'; S.wall = null; if (AudioSys.ctx) AudioSys.tick(.6); }
    }
  } else { // air & swing
    const swing = S.mode === 'swing', v = S.vel;
    v.y -= 24 * dt;
    S.h += inp.steer * (swing ? 1.9 : 2.2) * dt;
    const fx = Math.sin(S.h), fz = Math.cos(S.h);
    v.x += fx * fwdIn * (swing ? 11 : 6) * dt; v.z += fz * fwdIn * (swing ? 11 : 6) * dt;
    if (inp.steer) { const r = inp.steer * 1.3 * dt, c = Math.cos(r), s = Math.sin(r), vx = v.x * c + v.z * s, vz = -v.x * s + v.z * c; v.x = vx; v.z = vz; }
    const hv = Math.hypot(v.x, v.z);
    if (hv > 5 && !inp.steer) S.h += angDiff(S.h, Math.atan2(v.x, v.z)) * Math.min(1, dt * 2.5);
    if (v.length() > 58) v.setLength(58);
    pos.addScaledVector(v, dt);
    if (swing) {
      _sv.subVectors(pos, S.anchor); const L = _sv.length();
      if (L > S.rope) { _sv.divideScalar(L); pos.copy(S.anchor).addScaledVector(_sv, S.rope); const vr = v.dot(_sv); if (vr > 0) v.addScaledVector(_sv, -vr); }
      S.rope = Math.max(S.rope0 * .7, S.rope - 1.2 * dt);
    }
    const feet = pos.y - SP_BH, b = spBlock(pos.x, pos.z, .95, feet);
    if (b) {
      if (b.h < 900) { if (swing) addStrand(S.anchor, pos); spAttachWall(b, ox, oz); }
      else { const r = pushCircle(pos.x, pos.z, .95, feet + 1.3); pos.x = r.x; pos.z = r.z; v.x *= -.2; v.z *= -.2; }
    }
    if (S.mode !== 'wall') {
      const sup = spSupport(pos.x, pos.z, feet + .6);
      if (feet <= sup) {
        pos.y = sup + SP_BH;
        if (swing) { if (v.y < 0) v.y = 0; }
        else spLand();
      }
    }
  }
  // world bounds
  pos.x = clamp(pos.x, WX0 + 2, WATER_X + 678); pos.z = clamp(pos.z, WZ0 + 2, WZ1 - 2);
  // publish to the shared player record
  const prevX = p.x, prevZ = p.z;
  p.x = pos.x; p.z = pos.z; p.y = pos.y - SP_BH;
  p.vx = (pos.x - prevX) / Math.max(dt, 1e-4); p.vz = (pos.z - prevZ) / Math.max(dt, 1e-4);
  if (S.mode === 'ground') { p.vx = Math.sin(S.h) * S.spd; p.vz = Math.cos(S.h) * S.spd; }
  S.lvx = p.vx; S.lvz = p.vz;
  p.vf = S.mode === 'wall' ? S.spd : S.mode === 'ground' ? S.spd : Math.hypot(S.vel.x, S.vel.z, S.vel.y * .5);
  p.h = S.mode === 'wall' ? Math.atan2(-S.wall.nx, -S.wall.nz) : S.h;
  p.rpm = Math.min(6000, Math.abs(p.vf) * 420); p.load = 0;
  const gh = groundH(p.x, p.z), onWater = p.x > WATER_X && gh < -.9;
  p.wmode = S.mode === 'ground' && p.y - Math.max(onWater ? 0 : gh, onWater ? 0 : -99) < 1.2 ? (onWater ? 'water' : 'land') : 'air';
}

// ---------------------------------------------------------------- visuals
const _up = new THREE.Vector3(), _fw = new THREE.Vector3(), _rt = new THREE.Vector3();
function updateSpiderVisual(p, dt) {
  const S = SPD, o = S.obj, pos = S.pos;
  // orientation frame
  if (S.mode === 'wall') {
    const W = S.wall; _up.set(W.nx, 0, W.nz);
    _fw.set(W.nz * Math.sin(S.wa), Math.cos(S.wa), -W.nx * Math.sin(S.wa));
  } else {
    _fw.set(Math.sin(S.h), 0, Math.cos(S.h));
    if (S.mode === 'ground') {
      const e = 1.4, f = pos.y - SP_BH;
      _up.set(spSupport(pos.x - e, pos.z, f) - spSupport(pos.x + e, pos.z, f), 2 * e, spSupport(pos.x, pos.z - e, f) - spSupport(pos.x, pos.z + e, f)).normalize();
      if (_up.y < .6) _up.set(0, 1, 0);
    } else if (S.mode === 'swing') { _up.subVectors(S.anchor, pos).normalize().add(SP_Y).normalize(); }
    else _up.set(-S.vel.x * .01, 1, -S.vel.z * .01).normalize();
  }
  _fw.addScaledVector(_up, -_fw.dot(_up)).normalize();
  _rt.crossVectors(_up, _fw);
  _sm.makeBasis(_rt, _up, _fw); _sq.setFromRotationMatrix(_sm);
  if (S.snap) S.q.copy(_sq); else S.q.slerp(_sq, Math.min(1, dt * 10));
  S.up.set(0, 1, 0).applyQuaternion(S.q);
  const moving = Math.abs(S.spd) > .3 && (S.mode === 'ground' || S.mode === 'wall');
  const bob = moving ? Math.sin(stats.time * 18) * .05 : Math.sin(stats.time * 2) * .02;
  o.tilt.position.copy(pos).addScaledVector(S.up, bob);
  o.tilt.quaternion.copy(S.q);
  o.tilt.updateMatrixWorld(true);
  // legs
  const planted = S.mode === 'ground' || S.mode === 'wall';
  const sp = Math.abs(S.spd), thr = .75 + sp * .06, dur = clamp(.2 - sp * .009, .085, .2);
  const busy = [0, 0];
  for (const L of S.legs) if (L.t >= 0) busy[L.grp]++;
  S.tickCD -= dt;
  for (const L of S.legs) {
    // desired foot
    _sv.copy(L.rest);
    if (!planted) { _sv.x *= .8; _sv.z *= .85; _sv.y = -.55 + Math.sin(stats.time * 6 + L.k) * .15; }
    _sv.applyQuaternion(S.q).add(pos);
    if (planted) {
      if (S.mode === 'ground') {
        _sv.x += Math.sin(S.h) * S.spd * dur * .7; _sv.z += Math.cos(S.h) * S.spd * dur * .7;
        const f = pos.y - SP_BH, g = spSupport(_sv.x, _sv.z, f + .4);
        _sv.y = g < f - 1.6 ? f - .4 : g;
      } else {
        const W = S.wall, b = W.b;
        _sv.y += Math.cos(S.wa) * S.spd * dur * .7;
        if (W.nx) { _sv.x = W.nx > 0 ? b.x1 : b.x0; _sv.z = clamp(_sv.z, b.z0, b.z1); } else { _sv.z = W.nz > 0 ? b.z1 : b.z0; _sv.x = clamp(_sv.x, b.x0, b.x1); }
        if (_sv.y > b.h) { const over = _sv.y - b.h; _sv.y = b.h; _sv.x -= W.nx * Math.min(over, 1.5); _sv.z -= W.nz * Math.min(over, 1.5); }
        _sv.y = Math.max(_sv.y, groundH(_sv.x, _sv.z));
      }
    }
    if (S.snap || !planted) {
      L.t = -1;
      if (S.snap) L.foot.copy(_sv); else L.foot.lerp(_sv, Math.min(1, dt * 12));
    } else if (L.t >= 0) {
      L.t += dt / dur; const u = Math.min(1, L.t);
      L.foot.lerpVectors(L.from, L.to, u).addScaledVector(S.up, Math.sin(u * Math.PI) * (.5 + sp * .03));
      if (u >= 1) { L.t = -1; L.foot.copy(L.to); if (S.tickCD < 0 && AudioSys.ctx && camera.position.distanceTo(L.foot) < 25) { AudioSys.tick(.12); S.tickCD = .05; } }
    } else {
      const d = L.foot.distanceTo(_sv);
      if (d > thr * 3.5) L.foot.copy(_sv);
      else if (d > thr && busy[1 - L.grp] === 0) { L.from.copy(L.foot); L.to.copy(_sv); L.t = 0; busy[L.grp]++; }
    }
    spLegIK(L, o.tilt.matrixWorld, S.up);
  }
  S.snap = false;
  // live web rope
  const r = S.rope3;
  if (S.mode === 'swing') {
    const a = r.geometry.attributes.position.array;
    _sv.set(0, .2, -2.7).applyQuaternion(S.q).add(o.tilt.position);
    a[0] = S.anchor.x; a[1] = S.anchor.y; a[2] = S.anchor.z; a[3] = _sv.x; a[4] = _sv.y; a[5] = _sv.z;
    r.geometry.attributes.position.needsUpdate = true; r.visible = true;
  } else r.visible = false;
}

// camera for the spider; returns true when it handled the camera position/look
function spiderCamera(dt, look) {
  const S = SPD, p = player, pos = S.pos;
  if (camMode === 2) { // spider eyes
    _sv.set(0, .55, 1.0).applyQuaternion(S.q).add(pos);
    camera.position.copy(_sv);
    _fw.set(0, 0, 1).applyQuaternion(S.q);
    look.copy(_sv).addScaledVector(_fw, 20).addScaledVector(S.up, -2);
    return;
  }
  const far = camMode === 1 ? 1.7 : 1;
  if (S.mode === 'wall') {
    const W = S.wall;
    _sv.set(W.nx, 0, W.nz);
    let k = 8 * far;
    for (; k > 2.5; k -= .5) { _cp.copy(pos).addScaledVector(_sv, k).addScaledVector(SP_Y, 1.8 * far); if (!spInside(_cp.x, _cp.y, _cp.z)) break; }
    camera.position.lerp(_cp, Math.min(1, dt * 5));
    look.copy(pos).addScaledVector(SP_Y, .8);
    camYaw = p.h;
  } else {
    const swing = S.mode !== 'ground';
    camYaw += angDiff(camYaw, S.h) * Math.min(1, dt * (swing ? 3 : 5));
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), dist = (swing ? 13 : 9) * far, hgt = (swing ? 4.5 : 4.2) * far;
    _cp.set(pos.x - fx * dist, pos.y + hgt, pos.z - fz * dist);
    camera.position.lerp(_cp, Math.min(1, dt * (swing ? 6 : 8)));
    look.set(pos.x + fx * 4, pos.y + .8, pos.z + fz * 4);
  }
}

// ---------------------------------------------------------------- sounds
AudioSys.thwip = function (vol = .4) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, n = this.noise(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
  f.frequency.setValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(900, t + .18);
  const g = this.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .22);
  n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + .25);
};
AudioSys.tick = function (vol = .2) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, o = c.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(rand(1400, 2200), t); o.frequency.exponentialRampToValueAtTime(300, t + .03);
  const g = this.gain(vol * .5); g.gain.exponentialRampToValueAtTime(.001, t + .05);
  o.connect(g).connect(this.master); o.start(t); o.stop(t + .06);
};
