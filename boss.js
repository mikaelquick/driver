'use strict';
/* =====================================================================
   SEA BOSS  —  a deep abyss far out in the sea with a cave. Crocodiles
   and sharks guard it; drive into the cave and the giant Kraken wakes.
   Killing it ends the sea waves. Everything here is built lazily the
   first time the player comes near, and only simulated while close.
   ===================================================================== */
const ABYSS = { x: WATER_X + 500, z: 450, r: 175, depth: 46 };
const SEA = {
  built: false, near: false, bossDead: false, foes: [], cave: null,
  boss: null, rocks: [], marks: [], inks: [], inkT: 0,
};
const KR_HP = 8000, KR_SEG = 16, KR_TN = 8;
function abyssCut(x, z) { // extra depth carved into the sea floor (used by seaH)
  const dx = x - ABYSS.x, dz = z - ABYSS.z, d2 = dx * dx + dz * dz;
  if (d2 > ABYSS.r * ABYSS.r * 1.2) return 0;
  const t = Math.sqrt(d2) / ABYSS.r, s = clamp(1 - t, 0, 1);
  return -ABYSS.depth * s * s * (3 - 2 * s) * (1 + .05 * Math.sin(x * .1) * Math.cos(z * .12));
}
const caveFloor = () => seaH(ABYSS.x, ABYSS.z);

// ---------------------------------------------------------------- models
function crocMesh() {
  const g = new THREE.Group(), P = [], T = [], green = '#3d5a2a', belly = '#a8b070', dark = '#22301a';
  boxPart(P, 1.3, .7, 3.2, 0, 0, 0, green); boxPart(P, 1.1, .2, 3.0, 0, -.38, 0, belly);
  for (let i = 0; i < 7; i++) boxPart(P, .22, .22, .3, (i % 2 ? .3 : -.3), .42, -1.3 + i * .42, dark);  // back scutes
  boxPart(P, .9, .45, 1.8, 0, .02, 2.3, green); boxPart(P, .8, .2, 1.7, 0, -.28, 2.3, belly);         // snout
  for (const s of [-1, 1]) { boxPart(P, .22, .22, .22, s * .35, .35, 1.55, '#e8d040'); for (let i = 0; i < 5; i++) boxPart(P, .06, .14, .06, s * .44, -.12, 1.6 + i * .3, '#f4f0e0'); }
  for (const [x, z] of [[.75, 1.1], [-.75, 1.1], [.75, -1.0], [-.75, -1.0]]) boxPart(P, .35, .3, .7, x, -.35, z, green);
  g.add(new THREE.Mesh(merge(P), M.vc));
  const tail = new THREE.Group(); tail.position.z = -1.6;
  boxPart(T, .9, .55, 1.6, 0, 0, -.8, green); boxPart(T, .55, .4, 1.6, 0, 0, -2.3, green); boxPart(T, .25, .3, 1.2, 0, .1, -3.5, green);
  for (let i = 0; i < 5; i++) boxPart(T, .14, .3, .2, 0, .35, -.4 - i * .7, dark);
  tail.add(new THREE.Mesh(merge(T), M.vc)); g.add(tail);
  g.userData.tail = tail; g.scale.setScalar(1.25);
  return g;
}
function sharkMesh() {
  const g = new THREE.Group(), P = [], T = [], grey = '#5d6b78', light = '#d8dde2';
  const b = new THREE.SphereGeometry(1, 10, 7); b.scale(.75, .7, 2.6); P.push({ g: b, c: grey });
  const bl = new THREE.SphereGeometry(1, 10, 7); bl.scale(.65, .45, 2.3); bl.translate(0, -.28, .1); P.push({ g: bl, c: light });
  boxPart(P, .12, 1.3, .9, 0, .9, -.2, grey, -.4);                                    // dorsal fin
  for (const s of [-1, 1]) { boxPart(P, 1.2, .08, .6, s * .9, -.3, .5, grey, 0, s * .4); boxPart(P, .12, .12, .12, s * .5, .2, 1.95, '#111'); }
  boxPart(P, .8, .1, .5, 0, -.42, 2.05, '#3a2025'); for (let i = 0; i < 6; i++) boxPart(P, .06, .12, .06, -.3 + i * .12, -.32, 2.25, '#fff');
  g.add(new THREE.Mesh(merge(P), M.vc));
  const tail = new THREE.Group(); tail.position.z = -2.4;
  boxPart(T, .4, .5, 1.0, 0, 0, -.4, grey); boxPart(T, .1, 1.9, .7, 0, .25, -1.1, grey, .35);
  tail.add(new THREE.Mesh(merge(T), M.vc)); g.add(tail);
  g.userData.tail = tail; g.scale.setScalar(1.35);
  return g;
}
function buildCave() {
  const P = [], rock = '#3a3a40', dark = '#26262c', moss = '#2f4a3a', R = 38, H = 30;
  for (let i = 0; i < 30; i++) {           // ring wall, open towards the shore (-x)
    const a = i / 30 * Math.PI * 2; if (Math.cos(a) < -.82) continue;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    boxPart(P, sr(9, 13), H + sr(-4, 6), sr(9, 13), x, H / 2, z, i % 3 ? rock : dark, sr(-.2, .2), a);
  }
  const dome = new THREE.SphereGeometry(R + 4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, .45, 1); dome.translate(0, H - 4, 0);
  const pos = dome.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + Math.sin(i * 1.7) * 1.2);
  P.push({ g: dome, c: dark });
  for (let i = 0; i < 18; i++) { const a = rand(0, 6.28), r = rand(R + 6, R + 30); boxPart(P, sr(3, 8), sr(2, 9), sr(3, 8), Math.cos(a) * r, 2, Math.sin(a) * r, i % 4 ? rock : moss, sr(0, 1), sr(0, 3)); }
  for (let i = 0; i < 14; i++) boxPart(P, sr(.4, .7), sr(.4, .7), sr(3, 6), sr(-25, 25), .4, sr(-25, 25), '#e8e0c8', 0, sr(0, 3)); // bones
  const g = new THREE.Group(), m = new THREE.Mesh(merge(P), M.vc);
  m.material.side = THREE.FrontSide; g.add(m);
  const glowP = []; for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), r = rand(4, R - 4); boxPart(glowP, .5, .9, .5, Math.cos(a) * r, rand(.3, 1), Math.sin(a) * r, i % 2 ? '#40ffd0' : '#c060ff'); }
  g.add(new THREE.Mesh(merge(glowP), M.glow));
  g.position.set(ABYSS.x, caveFloor(), ABYSS.z);
  scene.add(g);
  return g;
}
function buildKraken() {
  const root = new THREE.Group(), body = new THREE.Group(), P = [], G = [], red = '#7a1e3a', red2 = '#9a3050', spot = '#c46080';
  const mantle = new THREE.SphereGeometry(7, 14, 10); mantle.scale(1, 1.45, 1.05); mantle.rotateX(-.45); mantle.translate(0, 9, -5); P.push({ g: mantle, c: red });
  const head = new THREE.SphereGeometry(6, 14, 10); head.scale(1.15, .9, 1); P.push({ g: head, c: red2 });
  for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), e = rand(-.6, 1.2); boxPart(P, rand(.6, 1.4), rand(.6, 1.4), .4, Math.cos(a) * 6.6 * Math.cos(e), 9 + Math.sin(e) * 9, -5 + Math.sin(a) * 7 * Math.cos(e), spot, rand(0, 3), a); }
  for (const s of [-1, 1]) {
    const eye = new THREE.SphereGeometry(1.7, 10, 8); eye.translate(s * 5.2, 1.2, 3.2); G.push({ g: eye, c: '#ffd21a' });
    boxPart(P, .5, 2.2, .5, s * 5.9, 1.2, 4.6, '#000');                           // slit pupils
    boxPart(P, 3.6, .7, 1.4, s * 5.0, 3.0, 3.4, red, 0, s * -.4);                 // brow
  }
  boxPart(P, 1.6, 1.2, 1.6, 0, -4.6, 2, '#1a1014');                               // beak
  body.add(new THREE.Mesh(merge(P), M.vc));
  const eyes = new THREE.Mesh(merge(G), M.glow); body.add(eyes);
  const lids = new THREE.Mesh(new THREE.BoxGeometry(14, 3.6, 3), new THREE.MeshLambertMaterial({ color: red })); lids.position.set(0, 1.2, 3.4); body.add(lids);
  root.add(body);
  // tentacles: one instanced mesh, segments placed along curves each frame
  const sg = []; const cg = new THREE.CylinderGeometry(1, 1, 1, 8, 1); cg.rotateX(Math.PI / 2); cg.translate(0, 0, .5); sg.push({ g: cg, c: red2 });
  const sk = new THREE.CylinderGeometry(.6, .6, .7, 6); sk.rotateX(Math.PI / 2); sk.translate(0, -.75, .5); sg.push({ g: sk, c: '#e8a0b0' });
  const tim = new THREE.InstancedMesh(merge(sg), M.vc, KR_TN * KR_SEG); tim.instanceMatrix.setUsage(THREE.DynamicDrawUsage); tim.frustumCulled = false;
  root.add(tim);
  scene.add(root);
  const tents = [];
  for (let i = 0; i < KR_TN; i++) {
    const a = (i + .5) / KR_TN * Math.PI * 2;
    tents.push({ a, tip: new THREE.Vector3(), tgt: new THREE.Vector3(), mode: 'idle', t: 0, ph: rand(0, 6), len: 40 });
  }
  return { root, body, eyes, lids, tim, tents };
}
function buildSea() {
  if (SEA.built) return; SEA.built = true;
  SEA.cave = buildCave();
  for (let i = 0; i < 16; i++) {
    const kind = i < 8 ? 'croc' : 'shark', m = kind === 'croc' ? crocMesh() : sharkMesh();
    scene.add(m);
    const f = { kind, m, seaFoe: true, st: 'off', hp: 0, x: 0, y: 0, z: 0, h: 0, tx: 0, ty: 0, tz: 0, wpT: 0, biteCD: 0, ph: rand(0, 6), deadT: 0, respT: 0, s: 1 };
    SEA.foes.push(f); spawnFoe(f);
  }
  SEA.boss = Object.assign(buildKraken(), { seaFoe: true, st: 'sleep', hp: KR_HP, x: 0, y: 0, z: 0, h: Math.PI / 2, idleDmgT: 0, atkT: 3, grabT: 0, grabbing: -1, wakeT: 0, deadT: 0, roarCD: 0, phase: 1, sum: 0 });
  krakenHome();
  if (SEA.bossDead) { SEA.boss.st = 'dead'; SEA.boss.deadT = 99; SEA.boss.root.visible = false; }
  const rg = new THREE.DodecahedronGeometry(1.6, 0);
  SEA.rockGeo = rg;
  const mk = new THREE.RingGeometry(4.5, 6, 24); mk.rotateX(-Math.PI / 2);
  SEA.markGeo = mk;
}
function krakenHome() {
  const B = SEA.boss; B.x = ABYSS.x + 6; B.z = ABYSS.z; B.y = caveFloor() + 9; B.h = -Math.PI / 2; B.hp = KR_HP; B.phase = 1; B.sum = 0;
  B.st = 'sleep'; B.grabbing = -1; B.idleDmgT = 0;
  for (const t of B.tents) { t.mode = 'idle'; t.tip.set(B.x + Math.cos(t.a) * 20, caveFloor() + .5, B.z + Math.sin(t.a) * 20); }
  B.lids.visible = true; $('bossBar').classList.add('hidden');
}
function spawnFoe(f) {
  const a = rand(0, 6.28), r = rand(45, ABYSS.r * .95), x = ABYSS.x + Math.cos(a) * r, z = ABYSS.z + Math.sin(a) * r, fl = seaH(x, z);
  Object.assign(f, { st: 'patrol', hp: f.kind === 'croc' ? 170 : 130, x, z, y: fl + rand(2, 8), h: rand(0, 6.28), wpT: 0, biteCD: 0 });
  f.m.visible = true; f.m.rotation.set(0, f.h, 0);
}

// ---------------------------------------------------------------- guardians
function seaFoeHurt(f, dmg, kx = 0, kz = 0) {
  if (f === SEA.boss) return krakenHurt(dmg);
  if (f.st === 'dead' || f.st === 'off') return;
  f.hp -= dmg; f.x += kx * .05; f.z += kz * .05;
  spawnBlood(f.x, f.y + .5, f.z, 4, kx * .1, kz * .1);
  if (f.hp <= 0) {
    f.st = 'dead'; f.deadT = 0; f.respT = rand(80, 120); addXP(f.kind === 'croc' ? 6 : 5);
    spawnBlood(f.x, f.y + .5, f.z, 25, 0, 0); stats.seaKills = (stats.seaKills || 0) + 1;
    showMsg(f.kind === 'croc' ? 'KROKODIL DÖDAD!' : 'HAJ DÖDAD!', 1.4, '#ffd84a');
  } else if (f.st === 'patrol') f.st = 'hunt';
}
function updateFoes(dt) {
  const p = player, pu = p.wmode === 'under';
  SEA.biteCD = (SEA.biteCD || 0) - dt;
  for (const f of SEA.foes) {
    if (f.st === 'off') continue;
    if (f.st === 'dead') {
      f.deadT += dt; f.y += dt * 1.5; f.m.rotation.z = Math.min(Math.PI, f.m.rotation.z + dt * 3);
      f.m.position.set(f.x, Math.min(f.y, -1), f.z);
      if (f.deadT > 10) f.m.visible = false;
      f.respT -= dt; if (f.respT <= 0 && Math.hypot(f.x - p.x, f.z - p.z) > 120) { f.m.rotation.z = 0; spawnFoe(f); }
      continue;
    }
    const dP = Math.hypot(p.x - f.x, p.z - f.z), dy = (p.y + 1) - f.y;
    if (pu && dP < 55 && SEA.boss.st !== 'dead') f.st = 'hunt';
    else if (f.st === 'hunt' && (!pu || dP > 90)) f.st = 'patrol';
    let sp;
    if (f.st === 'hunt') { f.tx = p.x; f.tz = p.z; f.ty = p.y + 1; sp = f.kind === 'croc' ? 8.5 : 10; }
    else {
      f.wpT -= dt;
      if (f.wpT <= 0 || Math.hypot(f.tx - f.x, f.tz - f.z) < 4) { const a = rand(0, 6.28), r = rand(30, ABYSS.r * .9); f.tx = ABYSS.x + Math.cos(a) * r; f.tz = ABYSS.z + Math.sin(a) * r; f.ty = seaH(f.tx, f.tz) + rand(2, 9); f.wpT = rand(6, 14); }
      sp = 4;
    }
    const want = Math.atan2(f.tx - f.x, f.tz - f.z);
    f.h += angDiff(f.h, want) * Math.min(1, dt * 2.2);
    f.x += Math.sin(f.h) * sp * dt; f.z += Math.cos(f.h) * sp * dt;
    const fl = seaH(f.x, f.z) + 1; f.ty = Math.max(fl, Math.min(f.ty, -2)); f.y += clamp(f.ty - f.y, -4 * dt, 4 * dt); f.y = Math.max(f.y, fl);
    f.ph += dt * (2 + sp * .5);
    f.m.position.set(f.x, f.y, f.z); f.m.rotation.set(clamp(-(f.ty - f.y) * .05, -.4, .4), f.h, 0);
    f.m.userData.tail.rotation.y = Math.sin(f.ph * 2) * .45;
    // contact with the player
    f.biteCD -= dt;
    if (pu && dP < 3.8 + p.W * .4 && Math.abs(dy) < 3) {
      const nx = (f.x - p.x) / (dP || 1), nz = (f.z - p.z) / (dP || 1), vp = p.vx * nx + p.vz * nz;
      if (vp > 7) { seaFoeHurt(f, vp * 6, nx * vp * 3, nz * vp * 3); p.vx *= .8; p.vz *= .8; }
      else if (f.biteCD <= 0 && SEA.biteCD <= 0) { f.biteCD = 1.8; SEA.biteCD = .6; hurtPlayer(4, 1); showMsg(f.kind === 'croc' ? 'KROKODILEN BET!' : 'HAJEN BET!', 1, '#ff4040'); spawnBlood(p.x, p.y + 1, p.z, 8, 0, 0); }
      f.x = p.x + nx * (3.8 + p.W * .4); f.z = p.z + nz * (3.8 + p.W * .4);
    }
  }
}

// ---------------------------------------------------------------- kraken
const _kq = new THREE.Quaternion(), _kz = new THREE.Vector3(0, 0, 1), _km = new THREE.Matrix4(), _kv = new THREE.Vector3(), _kv2 = new THREE.Vector3(), _ks = new THREE.Vector3(), _kb = new THREE.Vector3(), _kc = new THREE.Vector3(), _kp = new THREE.Vector3();
function krakenHurt(dmg) {
  const B = SEA.boss;
  if (B.st !== 'fight' && B.st !== 'wake') return;
  B.hp -= dmg; B.idleDmgT = 0;
  if (B.hp < KR_HP * .5 && B.phase === 1) { B.phase = 2; showMsg('KRAKEN BLIR RASANDE!', 2.4, '#ff3b3b'); if (AudioSys.ctx) AudioSys.krakenRoar(1); summonGuards(3); }
  if (B.hp < KR_HP * .22 && B.sum < 2) { B.sum = 2; summonGuards(3); }
  if (B.hp <= 0) krakenDie();
}
function summonGuards(n) {
  const B = SEA.boss;
  for (const f of SEA.foes) {
    if (n <= 0) break;
    if (f.st !== 'dead' && f.st !== 'off') continue;
    f.m.rotation.z = 0; spawnFoe(f); f.x = B.x + rand(-15, 15); f.z = B.z + rand(-15, 15); f.y = B.y; f.st = 'hunt'; n--;
  }
}
function krakenDie() {
  const B = SEA.boss;
  B.st = 'dead'; B.deadT = 0; SEA.bossDead = true; B.grabbing = -1;
  $('bossBar').classList.add('hidden');
  showMsg('KRAKEN BESEGRAD! HAVET ÄR LUGNT', 4, '#39ff88');
  addXP(80); stats.boss = (stats.boss || 0) + 1; bossReward();
  if (AudioSys.ctx) AudioSys.krakenRoar(1.3);
  for (let i = 0; i < 3 && i < PU.crowns.length; i++) { // reward crowns floating above the corpse
    const cr = PU.crowns[i], a = i / 3 * 6.28;
    cr.x = B.x + Math.cos(a) * 10; cr.z = B.z + Math.sin(a) * 10; cr.y = seaH(cr.x, cr.z) + 1.7; cr.under = true;
    cr.m.position.set(cr.x, cr.y, cr.z); cr.m.userData.beam.visible = false;
  }
  for (let i = 0; i < 60; i++) spawnBubble(B.x + rand(-8, 8), B.y + rand(-5, 8), B.z + rand(-8, 8));
  spawnInk(B.x, B.y, B.z, 3);
}
function spawnInk(x, y, z, n = 1) {
  for (let k = 0; k < n; k++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#05040a', transparent: true, opacity: .85, depthWrite: false }));
    m.position.set(x + rand(-6, 6), y + rand(-3, 3), z + rand(-6, 6)); scene.add(m);
    SEA.inks.push({ m, t: 0, life: rand(7, 9), r: rand(14, 20) });
  }
}
function throwRock(B, t) {
  const p = player;
  const m = new THREE.Mesh(SEA.rockGeo, new THREE.MeshLambertMaterial({ color: '#5a5650' })); m.scale.setScalar(rand(1.1, 1.6));
  m.position.copy(t.tip); scene.add(m);
  const tx = p.x + p.vx * 1.1, tz = p.z + p.vz * 1.1, ty = groundH(tx, tz);
  const mark = new THREE.Mesh(SEA.markGeo, new THREE.MeshBasicMaterial({ color: '#ff2020', transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide }));
  mark.position.set(tx, ty + .3, tz); scene.add(mark);
  const T = 1.6, sx = t.tip.x, sy = t.tip.y, sz = t.tip.z, g = 12;
  SEA.rocks.push({ m, mark, t: 0, T, sx, sy, sz, tx, ty, tz, vy: (ty - sy + .5 * g * T * T) / T, g });
  if (AudioSys.ctx) AudioSys.whoosh();
}
function updateRocks(dt) {
  const p = player;
  for (let i = SEA.rocks.length - 1; i >= 0; i--) {
    const r = SEA.rocks[i]; r.t += dt; const f = r.t / r.T;
    r.m.position.set(lerp(r.sx, r.tx, f), r.sy + r.vy * r.t - .5 * r.g * r.t * r.t, lerp(r.sz, r.tz, f)); r.m.rotation.x += dt * 4; r.m.rotation.y += dt * 3;
    r.mark.material.opacity = .4 + Math.sin(r.t * 20) * .3;
    if (f >= 1) {
      for (let k = 0; k < 25; k++) spawnBubble(r.tx + rand(-3, 3), r.ty + rand(0, 3), r.tz + rand(-3, 3));
      const d = Math.hypot(p.x - r.tx, p.z - r.tz);
      if (d < 6.5 && Math.abs(p.y - r.ty) < 5) { hurtPlayer(17, 1); shake = 1.1; p.vx += (p.x - r.tx) / (d || 1) * 8; p.vz += (p.z - r.tz) / (d || 1) * 8; showMsg('TRÄFFAD AV STEN!', 1.2, '#ff4040'); }
      else if (Math.hypot(camera.position.x - r.tx, camera.position.z - r.tz) < 60) shake = Math.min(1.2, shake + .4);
      if (AudioSys.ctx) AudioSys.crash(12);
      scene.remove(r.m); scene.remove(r.mark); r.mark.material.dispose(); SEA.rocks.splice(i, 1);
    }
  }
  for (let i = SEA.inks.length - 1; i >= 0; i--) {
    const k = SEA.inks[i]; k.t += dt;
    const g = Math.min(1, k.t / 1.5); k.m.scale.setScalar(2 + k.r * g); k.m.material.opacity = .85 * Math.min(1, (k.life - k.t) / 2);
    if (k.t > k.life) { scene.remove(k.m); k.m.geometry.dispose(); k.m.material.dispose(); SEA.inks.splice(i, 1); }
  }
  // darkness when the camera sits inside an ink cloud
  let dark = 0;
  for (const k of SEA.inks) { const d = camera.position.distanceTo(k.m.position), r = k.m.scale.x; if (d < r) dark = Math.max(dark, (1 - d / r) * k.m.material.opacity); }
  $('inkFx').style.opacity = Math.min(.92, dark * 1.4);
}
function krakenTentBase(B, t, out) {
  return out.set(B.x + Math.cos(t.a + B.h) * 5.5, B.y - 3.5, B.z + Math.sin(t.a + B.h) * 5.5);
}
function updateKraken(dt) {
  const B = SEA.boss, p = player, T = stats.time;
  if (B.st === 'dead') {
    B.deadT += dt; B.y -= dt * 1.2; B.body.rotation.z = Math.min(1.2, B.deadT * .3);
    if (B.deadT > 25) B.root.visible = false;
  }
  const pDeep = p.wmode === 'under', pReach = !(p.wmode === 'air' && p.y - Math.max(0, groundH(p.x, p.z)) > 8);
  const dP = Math.hypot(p.x - B.x, p.z - B.z);
  if (B.st === 'sleep') {
    B.y = caveFloor() + 8 + Math.sin(T * .4) * .4;
    if (pDeep && Math.hypot(p.x - ABYSS.x, p.z - ABYSS.z) < 34 && wreckT === 0) {
      B.st = 'wake'; B.wakeT = 0; B.lids.visible = false;
      showMsg('NÅGOT VAKNAR...', 2.4, '#c060ff'); if (AudioSys.ctx) AudioSys.krakenRoar(1.2); shake = 1.2;
      $('bossBar').classList.remove('hidden');
    }
  } else if (B.st === 'wake') {
    B.wakeT += dt; B.y += dt * 3; shake = Math.max(shake, .5);
    if (B.wakeT > 2.6) { B.st = 'fight'; B.atkT = 2; showMsg('KRAKEN!', 2, '#ff3b3b'); }
  } else if (B.st === 'fight') {
    B.idleDmgT += dt;
    if (B.idleDmgT > 300) { B.st = 'return'; showMsg('KRAKEN SIMMAR TILLBAKA TILL GROTTAN', 2.6, '#c060ff'); $('bossBar').classList.add('hidden'); B.grabbing = -1; }
    // follows you everywhere in the sea and all the way up onto the beach, where it stands its ground
    const want = Math.atan2(p.x - B.x, p.z - B.z);
    B.h += angDiff(B.h, want) * Math.min(1, dt * .8);
    const sp = dP > 22 ? (dP > 90 ? 10 : B.phase === 2 ? 5.5 : 4) : 0;
    const nx = B.x + Math.sin(B.h) * sp * dt, nz = B.z + Math.cos(B.h) * sp * dt;
    if (nx > WATER_X - 14) { B.x = nx; B.z = nz; } else B.z = nz;   // stop on the sand, can still slide along the shore
    const gB = groundH(B.x, B.z), onBeach = B.x < WATER_X + 12;
    const ty = pDeep ? clamp(p.y + 6, gB + 10, -9) : Math.max(gB + 9, onBeach ? gB + 9 : 2.5);
    B.y += clamp(ty - B.y, -4 * dt, 4 * dt);
    // attacks
    B.atkT -= dt;
    if (B.grabbing < 0 && B.atkT <= 0) {
      const fast = B.phase === 2 ? .65 : 1, r = Math.random();
      if (dP < 34 && pReach && r < .5) { // grab with the closest tentacle
        let bi = 0, bd = 1e9; for (let i = 0; i < KR_TN; i++) { krakenTentBase(B, B.tents[i], _kb); const d = _kb.distanceTo(_kp.set(p.x, p.y, p.z)); if (d < bd) { bd = d; bi = i; } }
        const t = B.tents[bi]; t.mode = 'reach'; t.t = 0; B.atkT = 3.2 * fast;
        showMsg('AKTA ARMEN!', 1, '#ff8a3a');
      } else if (dP < 140 && r < .82) { // rock throw
        const t = B.tents[Math.floor(rand(0, KR_TN))]; t.mode = 'throw'; t.t = 0; B.atkT = (B.phase === 2 ? 2.2 : 3.4);
      } else if (B.phase === 2 && dP < 45 && r < .93) { // tentacle slam
        for (let k = 0; k < 2; k++) { const t = B.tents[Math.floor(rand(0, KR_TN))]; t.mode = 'slam'; t.t = -k * .3; t.sx = p.x + rand(-4, 4); t.sz = p.z + rand(-4, 4); }
        B.atkT = 3;
      } else if (B.y < -4) { spawnInk(B.x, B.y, B.z, 2); B.atkT = 3.5 * fast; if (AudioSys.ctx) AudioSys.whoosh(); } // ink only under water
      else { const t = B.tents[Math.floor(rand(0, KR_TN))]; t.mode = 'throw'; t.t = 0; B.atkT = 2.4 * fast; }
    }
    if (B.roarCD -= dt, B.roarCD < 0 && dP < 120) { B.roarCD = rand(7, 14); if (AudioSys.ctx) AudioSys.krakenRoar(.6); }
    // ram the head
    const d3 = Math.hypot(p.x - B.x, p.y + 1 - B.y, p.z - B.z);
    if (pReach && d3 < 9 + p.W * .5) {
      const nx2 = (B.x - p.x) / (dP || 1), nz2 = (B.z - p.z) / (dP || 1), vp = p.vx * nx2 + p.vz * nz2;
      if (vp > 5) { krakenHurt(vp * 12); spawnBlood(p.x + nx2 * 4, p.y + 2, p.z + nz2 * 4, 20, 0, 0); if (AudioSys.ctx) AudioSys.crash(vp * 1.5); }
      p.vx -= nx2 * Math.max(6, vp * 1.4); p.vz -= nz2 * Math.max(6, vp * 1.4);
    }
  } else if (B.st === 'return') {
    const dx = ABYSS.x - B.x, dz = ABYSS.z - B.z, d = Math.hypot(dx, dz);
    B.h += angDiff(B.h, Math.atan2(dx, dz)) * Math.min(1, dt); B.x += dx / (d || 1) * Math.min(d, 6 * dt); B.z += dz / (d || 1) * Math.min(d, 6 * dt);
    B.y += (caveFloor() + 8 - B.y) * Math.min(1, dt * .5);
    if (d < 3) krakenHome();
  }
  // tentacles
  const grabbed = B.grabbing >= 0;
  for (let i = 0; i < KR_TN; i++) {
    const t = B.tents[i]; krakenTentBase(B, t, _kb);
    const out = _kv.set(Math.cos(t.a + B.h), 0, Math.sin(t.a + B.h));
    const fl = groundH(_kb.x + out.x * 22, _kb.z + out.z * 22);
    let tgt = t.tgt.set(_kb.x + out.x * (22 + Math.sin(T * .7 + t.ph) * 6), Math.max(fl + .5, _kb.y - 16 + Math.sin(T + t.ph) * 4), _kb.z + out.z * (22 + Math.cos(T * .6 + t.ph) * 6));
    let speed = 6;
    if (B.st === 'sleep' || B.st === 'dead') tgt.y = fl + .3;
    if (t.mode === 'reach') {
      t.t += dt;
      if (t.t < .9) { tgt.set(_kb.x + out.x * 8, _kb.y + 12, _kb.z + out.z * 8); speed = 14; } // wind-up (telegraph)
      else { tgt.set(p.x, p.y + 1, p.z); speed = 30; if (t.tip.distanceTo(_kp.set(p.x, p.y + 1, p.z)) < 4.5 && pReach && !grabbed) { B.grabbing = i; t.mode = 'hold'; B.grabT = 0; showMsg('KRAKEN HAR DIG!', 1.6, '#ff3b3b'); shake = 1; } }
      if (t.t > 2.6) t.mode = 'idle';
    } else if (t.mode === 'hold') {
      B.grabT += dt; tgt.set(_kb.x + out.x * 10, _kb.y + 4 + Math.sin(T * 6) * 1.5, _kb.z + out.z * 10); speed = 8;
      p.x = t.tip.x; p.z = t.tip.z; p.y = t.tip.y - 1; p.vx = p.vz = 0; p.vf = 0;
      hurtPlayer(10 * dt, 1); shake = Math.max(shake, .4);
      if (B.grabT > 2.4 || B.st !== 'fight') { t.mode = 'idle'; B.grabbing = -1; p.vx = -out.x * -18; p.vz = -out.z * -18; showMsg('KASTAD!', 1, '#ffd84a'); }
    } else if (t.mode === 'throw') {
      t.t += dt;
      tgt.set(_kb.x + out.x * 6, _kb.y + 18, _kb.z + out.z * 6); speed = 12;
      if (t.t > 1.1) { throwRock(B, t); t.mode = 'idle'; }
    } else if (t.mode === 'slam') {
      t.t += dt;
      if (t.t < 1.0) { tgt.set(t.sx, _kb.y + 20, t.sz); speed = 14; }
      else {
        tgt.set(t.sx, groundH(t.sx, t.sz) + .3, t.sz); speed = 50;
        if (!t.hit && t.tip.y < groundH(t.sx, t.sz) + 2) {
          t.hit = true; for (let k = 0; k < 30; k++) spawnBubble(t.sx + rand(-4, 4), t.tip.y + rand(0, 3), t.sz + rand(-4, 4)); shake = 1.1;
          if (Math.hypot(p.x - t.sx, p.z - t.sz) < 8 && pReach) { hurtPlayer(20, 1); showMsg('KROSSAD AV ARMEN!', 1.2, '#ff4040'); }
          if (AudioSys.ctx) AudioSys.crash(16);
        }
        if (t.t > 1.8) { t.mode = 'idle'; t.hit = false; }
      }
    }
    // limit reach and move the tip
    _kv2.subVectors(tgt, _kb); if (_kv2.length() > t.len - 1) tgt.copy(_kb).addScaledVector(_kv2.normalize(), t.len - 1);
    _kv2.subVectors(tgt, t.tip); const dl = _kv2.length(); if (dl > 1e-3) t.tip.addScaledVector(_kv2, Math.min(1, speed * dt / dl));
  }
  if (B.grabbing >= 0 && B.st === 'fight') { const t = B.tents[B.grabbing]; p.x = t.tip.x; p.z = t.tip.z; p.y = t.tip.y - 1; }
  if (B.root.visible) renderKraken(B, T);
  // HUD
  if (B.st === 'fight' || B.st === 'wake') $('bossHp').style.width = (Math.max(0, B.hp) / KR_HP * 100) + '%';
}
function renderKraken(B, T) {
  B.root.position.set(0, 0, 0);
  B.body.position.set(B.x, B.y + Math.sin(T * 1.3) * .6, B.z); B.body.rotation.y = B.h; if (B.st !== 'dead') B.body.rotation.z = Math.sin(T * .5) * .05;
  const s = B.st === 'sleep' ? .5 + .5 * Math.sin(T * 2) : 1; B.eyes.material = M.glow; B.eyes.visible = B.st !== 'sleep' || s > .9;
  let k = 0;
  for (let i = 0; i < KR_TN; i++) {
    const t = B.tents[i]; krakenTentBase(B, t, _kb);
    const out = _kv.set(Math.cos(t.a + B.h), 0, Math.sin(t.a + B.h));
    _kc.copy(_kb).addScaledVector(out, 10); _kc.y -= 6; // bezier control: out and down
    let prev = _ks.copy(_kb);
    for (let j = 1; j <= KR_SEG; j++) {
      const u = j / KR_SEG, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      _kp.set(a * _kb.x + b * _kc.x + c * t.tip.x, a * _kb.y + b * _kc.y + c * t.tip.y, a * _kb.z + b * _kc.z + c * t.tip.z);
      const w = Math.sin(u * 7 - T * 2.4 + t.ph) * 1.4 * u; _kp.x += -out.z * w; _kp.z += out.x * w; _kp.y += Math.cos(u * 5 - T * 2 + t.ph) * .8 * u;
      _kv2.subVectors(_kp, prev); const len = _kv2.length();
      const rad = lerp(1.7, .28, (j - 1) / (KR_SEG - 1));
      _kq.setFromUnitVectors(_kz, _kv2.normalize());
      _km.compose(prev, _kq, _kv2.set(rad, rad, len + .3));
      B.tim.setMatrixAt(k++, _km);
      prev.copy(_kp);
    }
  }
  B.tim.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- per frame
function updateSeaBoss(dt) {
  const p = player, d = Math.hypot(p.x - ABYSS.x, p.z - ABYSS.z);
  if (!SEA.built) { if (d < 650) buildSea(); else return; }
  const B = SEA.boss, busy = B.st === 'fight' || B.st === 'wake' || B.st === 'return' || (B.st === 'dead' && B.deadT < 25);
  if (!busy && d > 800 && !SEA.rocks.length) { unloadSea(); return; }   // far away and calm: free everything
  const near = d < 520 || busy;
  if (near !== SEA.near) { SEA.near = near; SEA.cave.visible = near; SEA.boss.root.visible = near && !(SEA.boss.st === 'dead' && SEA.boss.deadT > 25); for (const f of SEA.foes) if (f.st !== 'dead') f.m.visible = near; }
  updateRocks(dt);
  if (!near) return;
  updateFoes(dt);
  updateKraken(dt);
  // the abyss is darker
  if (S_under && camera.position.y < -32) { const k = clamp((-camera.position.y - 32) / 30, 0, 1); scene.fog.color.set('#0d5876').lerp(_bossFogC, k); scene.background.copy(scene.fog.color); scene.fog.far = 80 - k * 15; }
}
const _bossFogC = new THREE.Color('#03121c');
function unloadSea() {
  const kill = o => { scene.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material !== M.vc && m.material !== M.glow) m.material.dispose(); }); };
  if (SEA.cave) kill(SEA.cave);
  if (SEA.boss) kill(SEA.boss.root);
  for (const f of SEA.foes) kill(f.m);
  for (const k of SEA.inks) scene.remove(k.m); SEA.inks.length = 0;
  if (SEA.rockGeo) SEA.rockGeo.dispose(); if (SEA.markGeo) SEA.markGeo.dispose();
  SEA.foes = []; SEA.cave = null; SEA.boss = null; SEA.built = false; SEA.near = false;
  $('bossBar').classList.add('hidden'); $('inkFx').style.opacity = 0;
}
function resetSeaBoss() {
  SEA.bossDead = false;
  for (const r of SEA.rocks) { scene.remove(r.m); scene.remove(r.mark); } SEA.rocks.length = 0;
  for (const k of SEA.inks) scene.remove(k.m); SEA.inks.length = 0; $('inkFx').style.opacity = 0;
  if (!SEA.built) return;
  if (Math.hypot(player.x - ABYSS.x, player.z - ABYSS.z) > 800) { unloadSea(); return; }
  SEA.boss.root.visible = true; SEA.boss.body.rotation.z = 0; krakenHome();
  for (const f of SEA.foes) { f.m.rotation.z = 0; spawnFoe(f); }
}
function seaTargets(x, z, range) {
  if (!SEA.built || !SEA.near) return [];
  const out = [];
  for (const f of SEA.foes) if ((f.st === 'patrol' || f.st === 'hunt') && Math.abs(f.x - x) < range && Math.abs(f.z - z) < range) out.push(f);
  const B = SEA.boss; if ((B.st === 'fight') && Math.abs(B.x - x) < range + 10 && Math.abs(B.z - z) < range + 10) out.push(B);
  return out;
}

// ---------------------------------------------------------------- radar
function drawBossMap(g) {
  if (SEA.bossDead) return;
  const B = SEA.built ? SEA.boss : null, fight = B && (B.st === 'fight' || B.st === 'wake');
  const x = fight ? B.x : ABYSS.x, z = fight ? B.z : ABYSS.z;
  g.save(); g.translate(x, z); g.scale(3.2, 3.2);
  g.fillStyle = fight && Math.floor(performance.now() / 200) % 2 ? '#ff3060' : '#c060ff'; g.strokeStyle = '#000'; g.lineWidth = 1;
  g.beginPath(); g.arc(0, -2, 6, Math.PI, 0); g.lineTo(6, 3); for (let i = 0; i < 5; i++) { g.lineTo(4.5 - i * 2.4, 7); g.lineTo(3.3 - i * 2.4, 3); } g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffd21a'; g.fillRect(-3.5, -3, 2, 2); g.fillRect(1.5, -3, 2, 2);
  g.restore();
}
function drawBossRim(g, cx, cy, R, k) {
  if (SEA.bossDead) return;
  const p = player, ch = Math.cos(p.h), sh = Math.sin(p.h), a = -ch * k, b = -sh * k, cc = sh * k, d = -ch * k;
  const B = SEA.built ? SEA.boss : null, fight = B && (B.st === 'fight' || B.st === 'wake');
  const dx = (fight ? B.x : ABYSS.x) - p.x, dz = (fight ? B.z : ABYSS.z) - p.z, sx = cx + a * dx + cc * dz, sy = cy + b * dx + d * dz, r = Math.hypot(sx - cx, sy - cy);
  if (r < R - 12) return;
  const ux = (sx - cx) / r, uy = (sy - cy) / r;
  g.save(); g.translate(cx + ux * (R - 11), cy + uy * (R - 11)); g.fillStyle = '#c060ff'; g.strokeStyle = '#000'; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.stroke(); g.restore();
}

// ---------------------------------------------------------------- sounds
AudioSys.krakenRoar = function (v = 1) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, dur = 2.2;
  for (const f0 of [38, 57, 76]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.3, t + .6); o.frequency.linearRampToValueAtTime(f0 * .7, t + dur);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 6;
    const g = this.gain(0); g.gain.linearRampToValueAtTime(.22 * v, t + .3); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + dur + .1);
  }
};
AudioSys.whoosh = function () {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, n = this.noise(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5;
  f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(900, t + .4); f.frequency.exponentialRampToValueAtTime(150, t + .9);
  const g = this.gain(0); g.gain.linearRampToValueAtTime(.25, t + .2); g.gain.linearRampToValueAtTime(0, t + .9);
  n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + 1);
};
