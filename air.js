'use strict';
/* =====================================================================
   AIR  —  player helicopter & seaplane, police helicopter that shoots
   ===================================================================== */
const AIR_TIRE = { id: 'air', name: '-', radius: .5, width: .3, grip: 1, top: 1, accel: 1 };
const AIR_ENG = { id: 'air', name: '-', hp: 600, cyl: 4, top: 290, accel: 10, idle: 1500, red: 6200 };

// ---------------------------------------------------------------- models
function buildAircraft(kind, color, police = false) {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const P = [], G = [], glass = '#1d2b3a', dark = '#1a1a1a';
  const B = (w, h, d, x, y, z, c, rx = 0, ry = 0) => boxPart(P, w, h, d, x, y, z, c, rx, ry);
  let rotor = null, tailRotor = null, prop = null, L, W, topY;
  const accent = police ? '#f4f4f4' : new THREE.Color(color).getHSL({}).l > .55 ? '#202024' : '#f4f4f4';
  if (kind === 'heli') {
    L = 5; W = 2.4; topY = 3.1;
    B(1.9, 1.7, 3.2, 0, 1.55, .3, color); B(1.8, .6, 1.1, 0, .95, 2.15, color); B(1.7, 1.1, 1.0, 0, 1.75, 2.15, glass);
    B(1.94, .55, 1.0, 0, 1.95, .5, glass); B(1.92, .22, 3.22, 0, 1.15, .3, accent);
    B(1.2, .6, 2.0, 0, 2.65, -.3, color); B(.8, .4, .5, 0, 2.55, -1.4, dark);
    B(.42, .42, 4.7, 0, 1.95, -3.6, color); B(.12, 1.4, .8, 0, 2.6, -5.8, color); B(1.5, .08, .45, 0, 1.95, -5.2, color);
    B(.44, .1, 4.7, 0, 1.75, -3.6, accent);
    for (const s of [-1, 1]) { B(.12, .12, 3.9, s * 1.02, .07, .3, '#2a2a2a'); B(.1, .8, .1, s * .96, .45, 1.2, '#2a2a2a'); B(.1, .8, .1, s * .96, .45, -.7, '#2a2a2a'); B(.16, .16, .3, s * 1.02, .14, 2.3, '#2a2a2a', -.6); }
    if (police) { boxPart(G, .3, .14, .3, .5, .72, 1.4, '#ff2020'); boxPart(G, .3, .14, .3, -.5, .72, 1.4, '#2040ff'); B(.5, .5, .6, 0, .55, 2.3, '#333'); boxPart(G, .4, .4, .05, 0, .55, 2.62, '#fff8d0'); B(.15, .15, .9, .7, .7, 1.8, '#222'); }
    rotor = new THREE.Group(); rotor.position.set(0, 3.0, -.2);
    const rp = []; boxPart(rp, .16, .45, .16, 0, -.1, 0, '#333'); boxPart(rp, 9.8, .05, .34, 0, .12, 0, dark); boxPart(rp, .34, .05, 9.8, 0, .12, 0, dark);
    const rm = new THREE.Mesh(merge(rp), M.vc); rm.userData.noHit = true; rotor.add(rm); tilt.add(rotor);
    tailRotor = new THREE.Group(); tailRotor.position.set(.22, 2.6, -5.8);
    const tp = []; boxPart(tp, .06, 1.5, .16, 0, 0, 0, dark); boxPart(tp, .06, .16, 1.5, 0, 0, 0, dark);
    const tm = new THREE.Mesh(merge(tp), M.vc); tm.userData.noHit = true; tailRotor.add(tm); tilt.add(tailRotor);
  } else {
    L = 8; W = 3.2; topY = 3.9;
    B(1.3, 1.4, 6.2, 0, 2.5, 0, color); B(1.12, 1.12, 1.0, 0, 2.45, 3.5, color); B(1.2, 1.2, .5, 0, 2.45, 4.0, '#2a2a2a');
    B(1.22, .62, 1.7, 0, 3.32, 1.4, glass); B(1.32, .24, 6.22, 0, 2.25, 0, accent);
    B(.72, .8, 2.4, 0, 2.7, -4.2, color); B(.1, 1.8, 1.3, 0, 3.75, -5.0, color); B(3.8, .08, .95, 0, 2.95, -5.0, color);
    B(12.4, .16, 1.75, 0, 3.78, 1.0, '#f4f4f0'); B(1.0, .17, 1.76, 5.7, 3.78, 1.0, color); B(1.0, .17, 1.76, -5.7, 3.78, 1.0, color);
    for (const s of [-1, 1]) {
      B(.66, .55, 6.4, s * 1.5, .38, .4, '#f2f2f2'); B(.56, .42, .9, s * 1.5, .55, 3.85, '#f2f2f2', -.35); B(.67, .1, 6.42, s * 1.5, .62, .4, accent);
      B(.08, 1.7, .08, s * 1.05, 1.3, 1.9, '#555', 0, 0); B(.08, 1.7, .08, s * 1.05, 1.3, -1.3, '#555');
      boxPart(P, .07, 2.3, .07, s * 1.9, 2.9, 1.0, '#666', 0, 0);
      boxPart(G, .12, .1, .2, s * 6.2, 3.78, 1.0, s > 0 ? '#30ff50' : '#ff2020');
    }
    prop = new THREE.Group(); prop.position.set(0, 2.45, 4.3);
    const pp = []; boxPart(pp, .32, .32, .4, 0, 0, 0, '#ddd'); boxPart(pp, .16, 2.7, .06, 0, 0, .1, dark);
    const pm = new THREE.Mesh(merge(pp), M.vc); pm.userData.noHit = true; prop.add(pm); tilt.add(prop);
  }
  const body = new THREE.Mesh(merge(P), M.vc); tilt.add(body);
  if (G.length) tilt.add(new THREE.Mesh(merge(G), M.glow));
  return { root, tilt, body, wheels: [], L, W, axleY: 0, tire: AIR_TIRE, xW: W / 2, zW: L / 2, lightbar: null, rotor, tailRotor, prop, topY, kind };
}

// ---------------------------------------------------------------- player flight
let A_stallCD = 0;
function airStart(p) {
  p.vy = 0; p.rotor = p.air === 'heli' ? .35 : 1; p.lean = 0; p.bank = 0; p.thr = 0; p.spd = 0;
  if (p.air === 'heli') { p.x = CITY + 40; p.z = CITY / 2 - 40; p.h = -Math.PI / 2; p.y = groundH(p.x, p.z); }
  else { p.x = WATER_X + 28; p.z = CITY / 2 + 60; p.h = Math.PI / 2; p.y = 0; }
  p.wmode = p.air === 'plane' ? 'water' : 'land';
}
function updateAircraft(p, inp, dt) {
  const heli = p.air === 'heli';
  const gH = groundH(p.x, p.z), ow = p.x > WATER_X && gH < -.3, floor = ow ? 0 : gH;
  const onSurf = p.y <= floor + .1;
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  const lift = (inp.up ? 1 : 0) - (inp.dn ? 1 : 0);
  A_stallCD -= dt;
  if (heli) {
    p.rotor = Math.min(1, p.rotor + dt * .55);
    const fwd = (inp.thr ? 1 : 0) - (inp.brk ? 1 : 0);
    if (!onSurf || (lift > 0 && p.rotor > .6)) {
      p.h += inp.steer * 1.6 * dt;
      const k = Math.min(1, dt * (fwd ? .7 : .45));
      p.vx += (fx * fwd * 56 - p.vx) * k; p.vz += (fz * fwd * 56 - p.vz) * k;
      p.vy += (lift * 12 - p.vy) * Math.min(1, dt * 2.4);
    } else {
      p.vx *= Math.exp(-5 * dt); p.vz *= Math.exp(-5 * dt); p.vy = Math.max(0, p.vy);
      p.h += inp.steer * .5 * dt;
      if (lift > 0 && p.rotor <= .6 && A_stallCD < 0) { showMsg('ROTORN VARVAR UPP...', 1, '#ffe14a'); A_stallCD = 1.2; }
    }
    const fsp = p.vx * fx + p.vz * fz;
    p.lean += (clamp(fsp / 56, -1, 1) * .26 + fwd * .07 - p.lean) * Math.min(1, dt * 3);
    p.bank += (-inp.steer * .32 * clamp(Math.hypot(p.vx, p.vz) / 20, .25, 1) - p.bank) * Math.min(1, dt * 3);
    p.vf = fsp; p.thr = Math.abs(fwd);
    p.rpm = 1800 + 3600 * p.rotor + Math.abs(lift) * 500 + Math.abs(fwd) * 300; p.load = .45 + Math.abs(lift) * .3 + Math.abs(fwd) * .25;
  } else {
    if (inp.thr) p.thr = Math.min(1, p.thr + dt * .7);
    if (inp.brk) p.thr = Math.max(0, p.thr - dt * 1.1);
    let a = p.thr * 17 - .0026 * p.spd * p.spd;
    if (onSurf) a -= (ow ? .12 : .45) * p.spd + (inp.brk && !ow ? 5 : 0);
    p.spd = clamp(p.spd + a * dt, 0, 85);
    const liftF = clamp((p.spd - 25) / 20, 0, 1);
    p.h += inp.steer * (onSurf ? .35 + .5 * Math.min(1, p.spd / 10) : .78) * dt;
    if (onSurf) {
      if (lift > 0 && liftF > .2) { p.vy = 3; p.y = floor + .15; showMsg('LYFT!', 1, '#39ff88'); }
      else { p.vy = 0; if (lift > 0 && A_stallCD < 0) { showMsg('GASA! LYFTER ÖVER 100 KM/H', 1.2, '#ffe14a'); A_stallCD = 1.5; } }
    } else {
      const tvy = lift * 16 * liftF - (1 - liftF) * 15;
      p.vy += (tvy - p.vy) * Math.min(1, dt * 1.6);
      if (liftF < .35 && A_stallCD < 0) { showMsg('STALL! GASA!', 1, '#ff4040'); A_stallCD = 1.5; }
    }
    p.vx = fx * p.spd; p.vz = fz * p.spd; p.vf = p.spd;
    p.lean += (-Math.atan2(p.vy, Math.max(12, p.spd)) - p.lean) * Math.min(1, dt * 4);
    p.bank += ((onSurf ? 0 : -inp.steer * .75) - p.bank) * Math.min(1, dt * 2.5);
    p.rpm = 1400 + p.thr * 4400 + p.spd * 8; p.load = .25 + p.thr * .75;
  }
  // integrate
  p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
  if (p.y > 330) { p.y = 330; if (p.vy > 0) p.vy = 0; }
  const g2 = groundH(p.x, p.z), ow2 = p.x > WATER_X && g2 < -.3, fl2 = ow2 ? 0 : g2;
  if (p.y < fl2) {
    const imp = Math.max(-p.vy, (fl2 - p.y) / Math.max(dt, .008) * .6);
    if (imp > 9) { hurtPlayer(imp * (heli ? 1.3 : 1.1), 1); showMsg(imp > 20 ? 'KRASCH!' : 'HÅRD LANDNING!', 1.5, '#ff4040'); if (!heli) p.spd *= .5; }
    if (ow2 && imp > 2.5) { splashBurst(p.x, p.z, 18); AudioSys.splash(.6); }
    p.y = fl2; p.vy = Math.max(0, p.vy);
  }
  // buildings, trees, walls
  const res = pushCircle(p.x, p.z, heli ? 2.6 : 3.4, p.y + .3);
  if (res.hit) {
    const nl = Math.hypot(res.nx, res.nz) || 1, nx = res.nx / nl, nz = res.nz / nl, vn = p.vx * nx + p.vz * nz;
    p.x = res.x; p.z = res.z;
    if (vn < 0) {
      p.vx -= nx * vn * 1.4; p.vz -= nz * vn * 1.4;
      if (!heli) { p.spd *= .45; p.h = Math.atan2(p.vx, p.vz); }
      if (-vn > 3) hurtPlayer(-vn * (heli ? .9 : 1.5), 1);
    }
  }
  p.wmode = p.y - fl2 > 1.2 ? 'air' : ow2 ? 'water' : 'land';
  p.gear = 1;
  // effects
  const agl = p.y - fl2;
  if (heli && p.rotor > .6 && agl < 14 && Math.random() < dt * 25 * (1 - agl / 14)) {
    const a = rand(0, 6.28), r = rand(3, 7);
    if (ow2) spawnFoam(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, rand(.5, 1), rand(0, 1.5), Math.cos(a) * 4, Math.sin(a) * 4, .8);
    else if (Math.random() < .3) emitSmoke(p.x + Math.cos(a) * r, fl2 + .3, p.z + Math.sin(a) * r, false);
  }
  if (p.wmode === 'water' && Math.abs(p.vf) > 3 && Math.random() < dt * 25) for (const s of heli ? [0] : [-1.5, 1.5]) spawnFoam(p.x - fx * p.L * .45 + (-fz) * s + rand(-.5, .5), p.z - fz * p.L * .45 + fx * s + rand(-.5, .5), rand(.5, 1.1), rand(0, 2));
}
function updateAircraftVisual(p, dt) {
  const o = p.obj;
  const bob = p.wmode === 'water' ? Math.sin(stats.time * 2) * .06 : 0;
  o.root.position.set(p.x, p.y + bob, p.z);
  o.root.rotation.set(p.lean + (p.wmode === 'water' ? Math.sin(stats.time * 1.7) * .02 : 0), p.h, p.bank);
  if (o.rotor) o.rotor.rotation.y += dt * 30 * p.rotor;
  if (o.tailRotor) o.tailRotor.rotation.x += dt * 44 * p.rotor;
  if (o.prop) o.prop.rotation.z += dt * (5 + p.thr * 55);
  p.skidding = false;
}

// ---------------------------------------------------------------- police helicopter
const PH = { obj: null, st: 'off', x: 0, y: 0, z: 0, h: 0, vx: 0, vy: 0, vz: 0, lean: 0, bank: 0, fireT: 0, gunCD: 0, lostT: 0, chaseT: 0, cool: 0, leaveT: 0, ang: 0, snd: null, cone: null, warnCD: 0 };
const tracers = [], sparks = [];
let A_trIM = null, A_spIM = null;
function buildPoliceHeli() {
  PH.obj = buildAircraft('heli', '#17223c', true); PH.obj.root.rotation.order = 'YXZ'; PH.obj.root.visible = false; scene.add(PH.obj.root);
  const cg = new THREE.CylinderGeometry(.35, 6, 1, 14, 1, true); cg.translate(0, -.5, 0);
  PH.cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#fff4c0', transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  PH.cone.visible = false; scene.add(PH.cone);
  const tg = new THREE.BoxGeometry(.09, .09, 2.6); tg.translate(0, 0, -1.3);
  A_trIM = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: '#fff2a0' }), 50);
  A_spIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .1, .1), new THREE.MeshBasicMaterial({ color: '#ffc040' }), 160);
  for (const [im, arr, n] of [[A_trIM, tracers, 50], [A_spIM, sparks, 160]]) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; for (let i = 0; i < n; i++) { im.setMatrixAt(i, L_ZERO); arr.push({ life: 0 }); } scene.add(im); }
}
function resetPoliceHeli() {
  PH.st = 'off'; PH.cool = 0; PH.obj.root.visible = false; PH.cone.visible = false;
  for (const t of tracers) t.life = 0; for (const s of sparks) s.life = 0;
}
function spawnPoliceHeli() {
  const p = player, a = rand(0, 6.28);
  PH.x = p.x + Math.cos(a) * 380; PH.z = p.z + Math.sin(a) * 380; PH.y = Math.max(0, groundH(PH.x, PH.z)) + 90;
  PH.vx = PH.vz = PH.vy = 0; PH.h = Math.atan2(p.x - PH.x, p.z - PH.z); PH.st = 'chase'; PH.chaseT = 0; PH.lostT = 0; PH.fireT = 0; PH.ang = a;
  PH.obj.root.visible = true;
  showMsg('POLISHELIKOPTER PÅ VÄG!', 2.6, '#3b8bff');
}
function leavePoliceHeli(msg) { PH.st = 'leave'; PH.leaveT = 0; PH.cool = 45; PH.cone.visible = false; if (msg) showMsg(msg, 2.4, '#39ff88'); }
function maxHAt(x, z, r) {
  let m = 0;
  const gx0 = Math.floor((x - r) / CG), gx1 = Math.floor((x + r) / CG), gz0 = Math.floor((z - r) / CG), gz1 = Math.floor((z + r) / CG);
  for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) { const a = colGrid.get(gx * 10007 + gz); if (a) for (const b of a) if (b.h < 900 && b.x1 > x - r && b.x0 < x + r && b.z1 > z - r && b.z0 < z + r) m = Math.max(m, b.h); }
  return m;
}
function updatePoliceHeli(dt, wantedT) {
  const p = player, T = stats.time;
  PH.warnCD -= dt;
  if (PH.st === 'off') {
    PH.cool -= dt;
    if (wanted && PH.cool <= 0 && (felony > .3 || wantedT > 12)) spawnPoliceHeli();
  } else {
    const dx0 = p.x - PH.x, dz0 = p.z - PH.z, dh = Math.hypot(dx0, dz0), d3 = Math.hypot(dh, p.y - PH.y);
    let tx, ty, tz;
    if (PH.st === 'chase') {
      PH.ang += dt * .22;
      tx = p.x + Math.cos(PH.ang) * 28 + p.vx * .6; tz = p.z + Math.sin(PH.ang) * 28 + p.vz * .6;
      ty = Math.max(p.y + 20, Math.max(0, groundH(tx, tz)) + 22, maxHAt(tx, tz, 16) + 10, maxHAt(PH.x, PH.z, 16) + 10);
    } else {
      PH.leaveT += dt;
      tx = PH.x + Math.sin(PH.h + Math.PI) * 200; tz = PH.z + Math.cos(PH.h + Math.PI) * 200; ty = PH.y + 30;
      if (PH.leaveT > 14) { PH.st = 'off'; PH.obj.root.visible = false; }
    }
    const dx = tx - PH.x, dz = tz - PH.z, dist = Math.hypot(dx, dz) || 1;
    const want = Math.min(PH.st === 'leave' ? 45 : 64, dist * 1.1 + Math.hypot(p.vx, p.vz) * .8);
    PH.vx += (dx / dist * want - PH.vx) * Math.min(1, dt * 1.3); PH.vz += (dz / dist * want - PH.vz) * Math.min(1, dt * 1.3);
    PH.vy += (clamp((ty - PH.y) * 1.2, -14, 20) - PH.vy) * Math.min(1, dt * 2);
    PH.x += PH.vx * dt; PH.z += PH.vz * dt; PH.y += PH.vy * dt;
    PH.x = Math.max(PH.x, WX0 - 100);
    const face = PH.st === 'chase' ? Math.atan2(dx0, dz0) : Math.atan2(PH.vx, PH.vz);
    PH.h += angDiff(PH.h, face) * Math.min(1, dt * 2.5);
    const fx = Math.sin(PH.h), fz = Math.cos(PH.h), fsp = PH.vx * fx + PH.vz * fz, lsp = PH.vx * -fz + PH.vz * fx;
    PH.lean += (clamp(fsp / 64, -1, 1) * .3 - PH.lean) * Math.min(1, dt * 2); PH.bank += (clamp(lsp / 64, -1, 1) * .3 - PH.bank) * Math.min(1, dt * 2);
    const o = PH.obj; o.root.position.set(PH.x, PH.y, PH.z); o.root.rotation.set(PH.lean, PH.h, PH.bank);
    o.rotor.rotation.y += dt * 30; o.tailRotor.rotation.x += dt * 44;
    if (PH.st === 'chase') {
      const vis = p.wmode !== 'under';
      // spotlight
      PH.cone.visible = vis && d3 < 220;
      if (PH.cone.visible) {
        const gx = p.x, gy = p.y, gz = p.z; _v1.set(gx - PH.x, gy - (PH.y + .4), gz - PH.z); const len = _v1.length(); _v1.normalize();
        PH.cone.position.set(PH.x, PH.y + .4, PH.z); PH.cone.quaternion.setFromUnitVectors(_down, _v1); PH.cone.scale.set(1, len, 1);
      }
      // shooting
      if (vis && d3 < 95 && wreckT === 0) {
        PH.fireT += dt;
        if (PH.fireT % 3.6 < 1.6) { PH.gunCD -= dt; if (PH.gunCD <= 0) { PH.gunCD = .085; fireBullet(); } }
        if (PH.warnCD < 0) { PH.warnCD = 12; showMsg('HELIKOPTERN SKJUTER!', 2, '#ff4040'); }
      }
      if (!vis || dh > 430) PH.lostT += dt; else PH.lostT = Math.max(0, PH.lostT - dt * .5);
      PH.chaseT += dt;
      if (PH.lostT > 7) leavePoliceHeli('HELIKOPTERN TAPPADE BORT DIG!');
      else if (PH.chaseT > 90) leavePoliceHeli('HELIKOPTERN MÅSTE TANKA!');
      else if (felony < .03) leavePoliceHeli(null);
    }
    // rotor sound
    if (AudioSys.ctx) {
      if (!PH.snd) PH.snd = AudioSys.makeRotor(1);
      PH.snd.update(5600, .7, clamp(1 - d3 / 420, 0, 1) * (p.wmode === 'under' ? .3 : 1));
    }
  }
  updateTracers(dt);
}
const _v1 = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0), _tq = new THREE.Quaternion(), _fwdZ = new THREE.Vector3(0, 0, 1);
let A_ti = 0, A_si = 0;
function fireBullet() {
  const p = player, fx = Math.sin(PH.h), fz = Math.cos(PH.h);
  const mx = PH.x + fx * 2.4 + -fz * .7, my = PH.y + .7, mz = PH.z + fz * 2.4 + fx * .7;
  const pv = Math.hypot(p.vx, p.vz), hitP = clamp(.55 - pv / 110, .14, .55) * (p.wmode === 'air' ? .7 : 1);
  const hit = Math.random() < hitP;
  let ax, ay, az, ground = false;
  if (hit) { ax = p.x + rand(-p.W * .35, p.W * .35); az = p.z + rand(-1.4, 1.4); ay = p.y + (p.obj.topY || 1.4) * .75; }
  else {
    const a = rand(0, 6.28), r = rand(2.5, 8); ax = p.x + p.vx * .2 + Math.cos(a) * r; az = p.z + p.vz * .2 + Math.sin(a) * r;
    if (p.wmode === 'air') ay = p.y + rand(-5, 5); else { const g = groundH(ax, az); ay = ax > WATER_X && g < 0 ? .05 : g; ground = true; }
  }
  const t = tracers[A_ti = (A_ti + 1) % tracers.length], d = Math.hypot(ax - mx, ay - my, az - mz);
  Object.assign(t, { sx: mx, sy: my, sz: mz, ex: ax, ey: ay, ez: az, t: 0, dur: d / 300, life: 1, hit, ground });
  for (let k = 0; k < 2; k++) spawnSpark(mx, my, mz, 3);
  AudioSys.gun(clamp(1 - Math.hypot(PH.x - camera.position.x, PH.z - camera.position.z) / 300, .15, 1));
}
function spawnSpark(x, y, z, sp = 6) { const s = sparks[A_si = (A_si + 1) % sparks.length]; Object.assign(s, { x, y, z, vx: rand(-sp, sp), vy: rand(1, sp * 1.2), vz: rand(-sp, sp), life: rand(.25, .6) }); }
function updateTracers(dt) {
  const p = player;
  for (let i = 0; i < tracers.length; i++) {
    const t = tracers[i]; if (t.life <= 0) continue;
    t.t += dt; const f = Math.min(1, t.t / t.dur);
    const x = lerp(t.sx, t.ex, f), y = lerp(t.sy, t.ey, f), z = lerp(t.sz, t.ez, f);
    if (f >= 1) {
      t.life = 0; A_trIM.setMatrixAt(i, L_ZERO);
      if (t.hit && Math.hypot(p.x - t.ex, p.z - t.ez) < 5 && wreckT === 0 && screen === 'play') {
        p.damage = Math.min(1, p.damage + shieldTake(.0085 / p.car.durability)); shake = Math.min(1.2, shake + .07);
        for (let k = 0; k < 7; k++) spawnSpark(t.ex, t.ey, t.ez, 5);
        AudioSys.ping();
      } else if (t.ground) {
        if (t.ex > WATER_X && groundH(t.ex, t.ez) < 0) spawnFoam(t.ex, t.ez, .5, rand(3, 5), 0, 0, .6);
        else { for (let k = 0; k < 4; k++) spawnSpark(t.ex, t.ey + .1, t.ez, 3); if (Math.random() < .4) emitSmoke(t.ex, t.ey + .2, t.ez, false); }
      }
      continue;
    }
    _v1.set(t.ex - t.sx, t.ey - t.sy, t.ez - t.sz).normalize(); _tq.setFromUnitVectors(_fwdZ, _v1);
    _iv.set(x, y, z); _is.set(1, 1, 1); _im.compose(_iv, _tq, _is); A_trIM.setMatrixAt(i, _im);
  }
  A_trIM.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < sparks.length; i++) {
    const s = sparks[i]; if (s.life <= 0) continue;
    s.life -= dt; s.vy -= 18 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    if (s.life <= 0) { A_spIM.setMatrixAt(i, L_ZERO); continue; }
    L_body(s.x, s.y, s.z, 0, 0, 0, 1, 1, 1); A_spIM.setMatrixAt(i, L_B);
  }
  A_spIM.instanceMatrix.needsUpdate = true;
}
function drawHeliMap(g) {
  if (PH.st === 'off') return;
  g.fillStyle = Math.floor(performance.now() / 150) % 2 ? '#ff2020' : '#2060ff';
  g.beginPath(); g.arc(PH.x, PH.z, 11, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(PH.x - 16, PH.z); g.lineTo(PH.x + 16, PH.z); g.moveTo(PH.x, PH.z - 16); g.lineTo(PH.x, PH.z + 16); g.stroke();
}
function airSilence() { if (PH.snd) PH.snd.setVol(0); if (typeof PU !== "undefined") { if (PU.ufoSnd) PU.ufoSnd.setVol(0); if (PU.tankSnd) PU.tankSnd.setVol(0); } }

// ---------------------------------------------------------------- sounds
AudioSys.makeRotor = function (vol = 1) {
  const c = this.ctx, out = this.gain(0); out.connect(this.master);
  const n = this.noise(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520;
  const chop = this.gain(.55); n.connect(f).connect(chop).connect(out);
  const lfo = c.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 14; lfo.connect(this.gain(.55)).connect(chop.gain);
  const th = c.createOscillator(); th.type = 'sine'; th.frequency.value = 48; const thg = this.gain(.2); th.connect(thg).connect(out); lfo.connect(this.gain(.35)).connect(thg.gain);
  const wh = c.createOscillator(); wh.type = 'triangle'; wh.frequency.value = 1100; const whg = this.gain(.025); wh.connect(whg).connect(out);
  [n, lfo, th, wh].forEach(o => o.start());
  return {
    update(rpm, load, mul = 1) { const t = c.currentTime, r = clamp(rpm / 6000, 0, 1.2); lfo.frequency.setTargetAtTime(5 + r * 13, t, .1); wh.frequency.setTargetAtTime(650 + r * 750, t, .1); f.frequency.setTargetAtTime(360 + load * 520, t, .1); out.gain.setTargetAtTime(vol * mul * (.3 + load * .3), t, .08); },
    setVol(v) { out.gain.setTargetAtTime(v, c.currentTime, .05); },
    stop() { out.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => { [n, lfo, th, wh].forEach(o => { try { o.stop(); } catch (e) { } }); out.disconnect(); }, 400); },
  };
};
AudioSys.gun = function (v = 1) {
  if (!this.ctx) return;
  const c = this.ctx, t = c.currentTime;
  const n = this.noise(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = .7;
  const g = this.gain(.45 * v); g.gain.setTargetAtTime(0, t + .015, .025); n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + .15);
  const o = c.createOscillator(); o.frequency.value = 110; o.frequency.setTargetAtTime(50, t, .03); const og = this.gain(.35 * v); og.gain.setTargetAtTime(0, t + .01, .03); o.connect(og).connect(this.master); o.start(t); o.stop(t + .15);
};
AudioSys.ping = function () {
  if (!this.ctx) return;
  const c = this.ctx, t = c.currentTime, o = c.createOscillator(); o.type = 'triangle';
  o.frequency.setValueAtTime(rand(2600, 3400), t); o.frequency.exponentialRampToValueAtTime(rand(1200, 1700), t + .18);
  const g = this.gain(.16); g.gain.setTargetAtTime(0, t + .03, .06); o.connect(g).connect(this.master); o.start(t); o.stop(t + .3);
  const n = this.noise(), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000; const g2 = this.gain(.25); g2.gain.setTargetAtTime(0, t + .01, .02); n.connect(f).connect(g2).connect(this.master); n.start(t); n.stop(t + .1);
};
