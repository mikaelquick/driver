'use strict';
/* =====================================================================
   KAIJU MISSION  —  "MAGMAKOLOSSEN": a 40 m tall lava lizard that wades
   out of the sea (or stomps in from the hills) and hunts the player
   through the city. Shoot it down with the roof gun, tank shells or by
   ramming its legs. Attacks:
     stomp   : every footstep crushes cars/peds and shakes the ground
     breath  : glowing lava beam that sweeps after you (outrun it!)
     slam    : rears up and slams both feet -> shockwave around it
     tail    : spins and sweeps its tail when you hide behind it
   Below half HP it gets angry: faster, more breath attacks.
   Test key: J. Otherwise it comes as a random event every ~7-10 min.
   ===================================================================== */
const KJ_HP = 3500, KJ_NAME = 'MAGMAKOLOSSEN';
// every monster is its own object in KJ.list; models are pooled and reused.
// Escalation: the longer the round lasts, the more often monsters come, the more of them per attack
// and the more HP they have — get stronger from the weapon rewards, or lose.
const KJ = { list: [], pool: [], nextT: 0, waveN: 0, warnT: 0, warnTxt: '' };
const _kjA = new THREE.Vector3(), _kjB = new THREE.Vector3(), _kjC = new THREE.Vector3();
const kaijuActive = () => KJ.list.length > 0;

// ---------------------------------------------------------------- model
function buildKaijuModel() {
  const skin = '#3b4a3a', dark = '#252e26', belly = '#8c8a62', claw = '#e8dcb8', root = new THREE.Group();
  const spMat = new THREE.MeshBasicMaterial({ color: '#ff6a1a' });
  const mesh = (P, mat = M.vc) => { const m = new THREE.Mesh(merge(P), mat); if (SHADOWS) m.castShadow = true; return m; };
  // legs: hip -> thigh, knee -> shin + foot with claws
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 4.6, 17, -1); root.add(hip);
    const T = []; boxPart(T, 4.6, 8.6, 5.6, 0, -3.8, 0, skin); boxPart(T, 3.6, 3, 4.6, s * .4, -.2, .4, dark);
    hip.add(mesh(T));
    const knee = new THREE.Group(); knee.position.y = -8.2; hip.add(knee);
    const K = []; boxPart(K, 3.4, 8.4, 3.8, 0, -4.1, -.4, skin); boxPart(K, 5.2, 1.7, 7.4, 0, -8.1, 1.4, dark);
    for (let i = -1; i <= 1; i++) boxPart(K, .8, .9, 1.8, i * 1.7, -8.5, 5.4, claw, -.3);
    boxPart(K, 1, .8, 1.6, 0, -8.4, -2.4, claw);
    knee.add(mesh(K));
    legs.push({ hip, knee, s });
  }
  // body: pivots at the hips, leans forward while walking
  const body = new THREE.Group(); body.position.set(0, 17, 0); root.add(body);
  const B = [];
  boxPart(B, 11, 12, 9.5, 0, 5.5, .5, skin); boxPart(B, 7, 10, 1, 0, 5.5, 5.3, belly);
  boxPart(B, 9.6, 8, 8.4, 0, 13.5, 2, skin); boxPart(B, 6, 7, 1, 0, 13.5, 6.3, belly);
  for (let i = 0; i < 5; i++) boxPart(B, 6.4 - i * .5, .6, 1.1, 0, 2 + i * 3.2, 5.9, '#6f6d4c');   // belly plates
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) boxPart(B, .6, 1.6, 1.6, s * 5.6, 3 + i * 3.4, -1, dark);  // scale ridges
  body.add(mesh(B));
  const SP = [];   // glowing back plates
  for (let i = 0; i < 8; i++) { const hgt = 2.2 + Math.sin(i / 7 * Math.PI) * 2.6; boxPart(SP, .7, hgt, 2.6, 0, 1 + i * 2.4 + hgt * .3, -4.6 - Math.sin(i / 7 * Math.PI) * .4, '#ff6a1a', -.25); boxPart(SP, .5, hgt * .7, 1.8, i % 2 ? 1.4 : -1.4, i * 2.4 + 1.6, -4.4, '#ff6a1a', -.25); }
  const spines = new THREE.Mesh(merge(SP), spMat); body.add(spines);
  // small arms
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 5.4, 12.5, 3.5); body.add(sh);
    const A = []; boxPart(A, 1.9, 5, 2.2, 0, -2.2, .6, skin, .5); boxPart(A, 1.6, 4, 1.8, 0, -5.2, 2.8, skin, 1.1);
    for (let i = -1; i <= 1; i++) boxPart(A, .4, .4, 1.4, i * .55, -6.4, 4.6, claw, .9);
    sh.add(mesh(A)); arms.push({ sh, s });
  }
  // head on a neck; jaw opens for roars and the breath
  const head = new THREE.Group(); head.position.set(0, 18.5, 4); body.add(head);
  const H = [];
  boxPart(H, 5.4, 4.4, 5, 0, -1, -1, skin);                         // neck
  boxPart(H, 6.4, 4.6, 7, 0, 1.6, 2.6, skin); boxPart(H, 5, 3, 5.4, 0, 1.2, 7.6, skin);   // skull + snout
  boxPart(H, 5.6, 1, 7.6, 0, 3.9, 3.4, dark);                       // brow ridge
  for (const s of [-1, 1]) { boxPart(H, .9, 3, 1, s * 2.4, 5, 1, claw, -.6); boxPart(H, .7, 2.2, .8, s * 1.4, 5.2, -.2, claw, -.8); }   // horns
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) boxPart(H, .35, .8, .35, s * 2.2, -.4, 5 + i * .9, claw);   // upper teeth
  head.add(mesh(H));
  const E = []; for (const s of [-1, 1]) { boxPart(E, 1.1, .6, .4, s * 2.5, 2.6, 5.4, '#ffe14a'); boxPart(E, .7, .45, .4, s * 2.9, 2.1, 4.4, '#ffe14a'); }   // four eyes
  head.add(new THREE.Mesh(merge(E), spMat));
  const jaw = new THREE.Group(); jaw.position.set(0, -.6, 1.5); head.add(jaw);
  const J = []; boxPart(J, 4.6, 1.4, 8, 0, -.7, 4.2, dark); boxPart(J, 3.8, .4, 6.8, 0, 0, 4.4, '#8a2a2a');
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) boxPart(J, .3, .7, .3, s * 1.9, .3, 2 + i * .9, claw);
  jaw.add(mesh(J));
  const mouth = new THREE.Object3D(); mouth.position.set(0, .6, 10); head.add(mouth);
  // tail: chain of segments that sways
  const tail = []; let parent = body, z0 = -4.6;
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Group(); seg.position.set(0, i === 0 ? 1.6 : 0, z0); parent.add(seg);
    const w = 7.2 - i * .9, L = 5.2, P = []; boxPart(P, w, w * .8, L + .4, 0, 0, -L / 2, skin);
    seg.add(mesh(P));
    const S2 = []; boxPart(S2, .5, 1.2 + (6 - i) * .25, 2, 0, w * .4 + .5, -L / 2, '#ff6a1a', -.3); seg.add(new THREE.Mesh(merge(S2), spMat));
    tail.push(seg); parent = seg; z0 = -L;
  }
  // lava breath: a long glowing beam with a bright core
  const beam = new THREE.Group();
  const bg = new THREE.CylinderGeometry(1.6, 2.6, 1, 10, 1, true); bg.rotateX(Math.PI / 2); bg.translate(0, 0, .5);
  const cg = new THREE.CylinderGeometry(.6, 1, 1, 8, 1, true); cg.rotateX(Math.PI / 2); cg.translate(0, 0, .5);
  beam.add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: '#ff5a10', transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  beam.add(new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#fff2a0', transparent: true, opacity: .95, depthWrite: false })));
  beam.visible = false; scene.add(beam);
  root.visible = false; scene.add(root);
  return { root, body, legs, arms, head, jaw, mouth, tail, spines, spMat, beam };
}

// ---------------------------------------------------------------- start / end
// spawn one monster ~240 m away (from the sea when it is near). hpMul scales with the escalation
function spawnKaiju(hpMul = 1, delay = 0) {
  const p = player;
  const m = KJ.pool.pop() || buildKaijuModel();
  const K = Object.assign(m, { kaiju: true, st: 'warn', warnT: 9 + delay, maxHp: Math.round(KJ_HP * hpMul), phase: 1, atk: null, atkT: 0, atkCD: 5 + rand(0, 3), roarCD: 3 + rand(0, 4), deadT: 0, ph: rand(0, 3), lastStep: 0, aim: new THREE.Vector3(), burnT: 0, fell: false, roarT: 0 });
  K.hp = K.maxHp;
  let a = Math.PI / 2 + rand(-.7, .7);   // +x = towards the sea
  if (WATER_X - p.x > 500) a = rand(0, Math.PI * 2);
  K.x = clamp(p.x + Math.sin(a) * 240, WX0 + 30, WATER_X + 400); K.z = clamp(p.z + Math.cos(a) * 240, WZ0 + 30, WZ1 - 30);
  K.h = Math.atan2(p.x - K.x, p.z - K.z);
  K.fromSea = K.x > WATER_X + 20;
  K.root.visible = true; K.root.rotation.set(0, K.h, 0); K.body.rotation.set(0, 0, 0); K.spMat.color.set('#ff6a1a');
  K.y = kjFloor(K.x, K.z) - (K.fromSea ? 30 : 0);   // rises out of the water
  K.root.position.set(K.x, K.y, K.z);
  KJ.list.push(K);
  return K;
}
// an attack: more monsters and more HP the longer the round has lasted
function startKaiju() {
  if (!player) return;
  const min = stats.time / 60, n = Math.min(4 - KJ.list.length, 1 + Math.floor(min / 7));
  if (n <= 0) return;
  KJ.waveN++;
  const hpMul = 1 + KJ.waveN * .15 + min * .02;
  for (let i = 0; i < n; i++) spawnKaiju(hpMul, i * 4);
  KJ.warnT = 9; KJ.warnTxt = n > 1 ? `${n} JÄTTEMONSTER ANFALLER!` : `${KJ_NAME} ${KJ.list[KJ.list.length - 1].fromSea ? 'STIGER UR HAVET' : 'ANFALLER STADEN'}!`;
  $('waveBanner').classList.remove('hidden');
  if (AudioSys.ctx) AudioSys.krakenRoar(1.4);
  shake = 1;
}
// time to the next attack shrinks over the round (from ~6 min down to ~1.5 min)
function kaijuGap() { const min = stats.time / 60; return Math.max(90, 360 - min * 18) * rand(.85, 1.15); }
function kjFloor(x, z) { return Math.max(groundH(x, z), -7); }
function removeKaiju(K) {
  K.root.visible = false; K.beam.visible = false; K.st = 'off';
  KJ.list.splice(KJ.list.indexOf(K), 1); KJ.pool.push(K);
  if (!KJ.list.length) { $('bossBar').classList.add('hidden'); $('bossBar').firstElementChild.textContent = 'KRAKEN'; }
}
function resetKaiju() {
  while (KJ.list.length) removeKaiju(KJ.list[0]);
  KJ.nextT = rand(240, 330); KJ.waveN = 0; KJ.warnT = 0;
  $('waveBanner').classList.add('hidden');
}
function kaijuHurt(K, dmg) {
  if (K.st !== 'fight') return;
  K.hp -= dmg;
  if (K.phase === 1 && K.hp < K.maxHp * .5) { K.phase = 2; showMsg(KJ_NAME + ' BLIR RASANDE!', 2.6, '#ff3b3b'); if (AudioSys.ctx) AudioSys.krakenRoar(1.3); K.atkCD = .5; }
  if (K.hp <= 0) kaijuDie(K);
}
function kaijuDie(K) {
  K.st = 'dead'; K.deadT = 0; K.atk = null; K.beam.visible = false;
  const left = KJ.list.filter(o => o.st === 'fight' || o.st === 'warn').length;
  showMsg(KJ_NAME + ' BESEGRAD!' + (left ? ` ${left} KVAR` : ''), 4, '#39ff88');
  addXP(100); stats.boss = (stats.boss || 0) + 1; bossReward();
  if (AudioSys.ctx) AudioSys.krakenRoar(1.5);
  const free = PU.crowns.slice().sort((a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z));
  for (let i = 0; i < 3 && i < free.length; i++) {   // reward crowns around the body (taken from the farthest ones)
    const cr = free[i], a = K.h + (i - 1) * .9, d = 22 + i * 4;
    cr.x = K.x + Math.sin(a) * d; cr.z = K.z + Math.cos(a) * d; cr.y = formFloor(cr.x, cr.z, 2) + 1.3; cr.under = false;
    cr.m.position.set(cr.x, cr.y, cr.z); cr.m.userData.beam.visible = true;
  }
}

// ---------------------------------------------------------------- targets for the player's weapons
function kaijuAim(K, out) { K.body.updateWorldMatrix(true, false); return out.set(0, 13, 2).applyMatrix4(K.body.matrixWorld); }
function kaijuTargets(x, z, range) {
  return KJ.list.filter(K => K.st === 'fight' && Math.hypot(K.x - x, K.z - z) < range + 25);
}
// tank shells: does a point touch a monster? (a column from feet to head)
function kaijuHit(x, y, z) {
  for (const K of KJ.list) if (K.st === 'fight' && Math.hypot(x - K.x, z - K.z) < 8 && y > K.y - 1 && y < K.y + 40) return true;
  return false;
}
function kaijuBlast(x, y, z, R, byP) {
  if (!byP) return;
  for (const K of KJ.list) {
    if (K.st !== 'fight') continue;
    const d = Math.hypot(x - K.x, z - K.z);
    if (d < R + 8 && y < K.y + 42) kaijuHurt(K, 280 * clamp(1.3 - d / (R + 8), .3, 1));
  }
}

// ---------------------------------------------------------------- per frame
function footPos(K, i, out) { return K.legs[i].knee.localToWorld(out.set(0, -8.6, 1.4)); }
function kaijuStomp(x, z, R, power) {
  const p = player, d = Math.hypot(p.x - x, p.z - z), cam = Math.hypot(camera.position.x - x, camera.position.z - z);
  shake = Math.min(1.4, shake + clamp(1 - cam / 160, 0, 1) * power * .5);
  if (AudioSys.ctx && cam < 260) AudioSys.boom(clamp(1 - cam / 260, .15, 1) * power * .6);
  for (let k = 0; k < 6; k++) emitSmoke(x + rand(-R * .5, R * .5), kjFloor(x, z) + .5, z + rand(-R * .5, R * .5), false);
  for (const c of traffic) if (c.mode !== 'off' && Math.hypot(c.x - x, c.z - z) < R) { if (c.mode !== 'crashed') toCrashed(c); c.vx += rand(-6, 6); c.vz += rand(-6, 6); c.spin = rand(-5, 5); c.crashT = -6; }
  for (const q of peds) if (q.alive && Math.hypot(q.x - x, q.z - z) < R * .8) killPed(q, (q.x - x) * 2, (q.z - z) * 2, 12, true, true);
  const grounded = !(p.wmode === 'air' && p.y - Math.max(0, groundH(p.x, p.z)) > 3);
  if (d < R && grounded && wreckT === 0) {
    hurtPlayer((1 - d / R) * 16 * power + 4, 1);
    const k = (1 - d / R) * 16 * power; p.vx += (p.x - x) / (d || 1) * k; p.vz += (p.z - z) / (d || 1) * k;
  }
}
function updateKaiju(dt) {
  if (!player) return;
  if (!KJ.list.length) {
    if (WV.st !== 'idle' || NK.active) return;
    KJ.nextT -= dt;
    if (KJ.nextT <= 0) { startKaiju(); KJ.nextT = kaijuGap(); }
    return;
  }
  // a new attack can also come while monsters are still alive (late in the round)
  if (stats.time > 600 && KJ.list.length < 4 && (KJ.nextT -= dt * .5) <= 0) { startKaiju(); KJ.nextT = kaijuGap(); }
  const b = $('waveBanner');
  if (KJ.warnT > 0) {
    KJ.warnT -= dt;
    b.innerHTML = `${KJ.warnTxt}<small>JÄTTEMONSTER · ${Math.max(0, Math.ceil(KJ.warnT))}</small>`;
    if (KJ.warnT <= 0) { b.classList.add('hidden'); showMsg('SKJUT NER MONSTREN!', 2.4, '#ff6a2a'); }
  }
  for (let i = KJ.list.length - 1; i >= 0; i--) updateOneKaiju(KJ.list[i], dt);
  // boss bar: the nearest fighting monster
  let near = null, nd = 1e9;
  for (const K of KJ.list) if (K.st === 'fight') { const d = Math.hypot(K.x - player.x, K.z - player.z); if (d < nd) { nd = d; near = K; } }
  const bar = $('bossBar');
  if (near) {
    const n = KJ.list.filter(K => K.st === 'fight').length;
    bar.classList.remove('hidden'); bar.firstElementChild.textContent = KJ_NAME + (n > 1 ? ` (${n})` : '');
    $('bossHp').style.width = (Math.max(0, near.hp) / near.maxHp * 100) + '%';
  } else if (KJ.list.length) bar.classList.add('hidden');
}
function updateOneKaiju(K, dt) {
  const p = player;
  if (K.st === 'warn') {
    K.warnT -= dt;
    if (K.fromSea) { K.y = Math.min(kjFloor(K.x, K.z), K.y + dt * 4); if (K.warnT < 9) for (let k = 0; k < 2; k++) splashBurst(K.x + rand(-12, 12), K.z + rand(-12, 12), 3); }
    else K.y = kjFloor(K.x, K.z);
    K.root.position.set(K.x, K.y, K.z);
    K.jaw.rotation.x = .25 + Math.sin(stats.time * 9) * .05;
    if (K.warnT <= 0) { K.st = 'fight'; if (AudioSys.ctx) AudioSys.krakenRoar(1.1); }
    return;
  }
  if (K.st === 'dead') {
    K.deadT += dt;
    const f = Math.min(1, K.deadT / 2.4);
    K.root.rotation.x = f * f * 1.45;   // topples forward
    K.spMat.color.setHSL(.06, 1, Math.max(.05, .55 - K.deadT * .08));
    if (K.deadT < 2.4 && Math.random() < dt * 8) explode(K.x + rand(-6, 6), K.y + rand(5, 30), K.z + rand(-6, 6), 'kaiju');
    if (!K.fell && f >= 1) { K.fell = true; kaijuStomp(K.x + Math.sin(K.h) * 25, K.z + Math.cos(K.h) * 25, 30, 2); }
    if (K.deadT > 30) removeKaiju(K);
    return;
  }
  // ---- fight
  const dx = p.x - K.x, dz = p.z - K.z, dP = Math.hypot(dx, dz), want = Math.atan2(dx, dz), rel = angDiff(K.h, want);
  const angry = K.phase === 2, spd = (angry ? 9.5 : 7) * (K.atk ? 0 : 1);
  if (!K.atk || K.atk === 'breath') K.h += clamp(rel, -1, 1) * (K.atk === 'breath' ? .25 : angry ? .8 : .6) * dt;
  const walk = !K.atk && dP > 26 ? spd : 0;
  K.x += Math.sin(K.h) * walk * dt; K.z += Math.cos(K.h) * walk * dt;
  K.y += (kjFloor(K.x, K.z) - K.y) * Math.min(1, dt * 4);
  // smashing through houses throws up dust and debris
  if (walk && spInside(K.x + Math.sin(K.h) * 6, K.y + 12, K.z + Math.cos(K.h) * 6) && Math.random() < dt * 10) {
    const fx = K.x + Math.sin(K.h) * 8 + rand(-5, 5), fz = K.z + Math.cos(K.h) * 8 + rand(-5, 5);
    emitSmoke(fx, K.y + rand(4, 20), fz, true); for (let k = 0; k < 6; k++) spawnSpark(fx, K.y + rand(5, 20), fz, 10);
    if (AudioSys.ctx && Math.random() < .3) AudioSys.crash(12);
  }
  // footsteps
  K.ph += walk * dt * Math.PI / 11;
  const step = Math.floor(K.ph / Math.PI);
  if (walk && step !== K.lastStep) { footPos(K, step & 1, _kjA); kaijuStomp(_kjA.x, _kjA.z, 11, 1); }
  K.lastStep = step;
  // attacks
  K.atkCD -= dt; K.atkT += dt; K.roarCD -= dt;
  if (K.roarCD < 0 && !K.atk) { K.roarCD = rand(9, 16); if (AudioSys.ctx && dP < 250) AudioSys.krakenRoar(.7); K.roarT = 1.6; }
  if (!K.atk && K.atkCD <= 0 && wreckT === 0) {
    const behind = Math.abs(rel) > 1.9;
    if (dP < 34 && behind) K.atk = 'tail';
    else if (dP < 28) K.atk = 'slam';
    else if (dP < 140 && Math.abs(rel) < .9) { K.atk = 'breath'; K.aim.set(p.x + rand(-25, 25), groundH(p.x, p.z), p.z + rand(-25, 25)); if (AudioSys.ctx) AudioSys.krakenRoar(.9); }
    if (K.atk) { K.atkT = 0; K.spin0 = K.h; K.hitDone = false; }
  }
  if (K.atk === 'breath') {
    const wind = 1.3, dur = angry ? 4 : 3;
    if (K.atkT > wind && K.atkT < wind + dur) {
      // the aim point chases the player at a limited speed: drive fast to escape
      _kjB.set(p.x, Math.max(groundH(p.x, p.z), p.y), p.z).sub(K.aim);
      const md = (angry ? 24 : 17) * dt; if (_kjB.length() > md) _kjB.setLength(md); K.aim.add(_kjB);
      K.mouth.getWorldPosition(_kjA);
      K.beam.visible = true; K.beam.position.copy(_kjA); K.beam.lookAt(K.aim);
      const len = _kjA.distanceTo(K.aim); K.beam.scale.set(1 + Math.sin(stats.time * 40) * .15, 1 + Math.cos(stats.time * 37) * .15, len);
      // burn things at the hit point
      K.burnT -= dt;
      if (K.burnT <= 0) {
        K.burnT = .12; const ax = K.aim.x, az = K.aim.z;
        for (let k = 0; k < 5; k++) spawnSpark(ax + rand(-2, 2), K.aim.y + .5, az + rand(-2, 2), 9);
        emitSmoke(ax + rand(-2, 2), K.aim.y + 1, az + rand(-2, 2), true);
        for (const c of traffic) if (c.mode !== 'off' && Math.hypot(c.x - ax, c.z - az) < 5) { if (c.mode !== 'crashed') toCrashed(c); c.crashT = -6; }
        for (const q of peds) if (q.alive && Math.hypot(q.x - ax, q.z - az) < 4) killPed(q, rand(-3, 3), rand(-3, 3), 6, false, true);
      }
      // the player gets burnt when touching the beam
      _kjC.set(p.x, p.y + 1, p.z);
      const seg = _kjB.copy(K.aim).sub(_kjA), t = clamp(_kjC.clone().sub(_kjA).dot(seg) / seg.lengthSq(), 0, 1);
      const dist = _kjC.distanceTo(_kjA.clone().addScaledVector(seg, t));
      if (dist < 3.6 && wreckT === 0) { hurtPlayer(30 * dt, 1); spawnSpark(p.x, p.y + 1.5, p.z, 6); }
    } else K.beam.visible = false;
    if (K.atkT > wind + dur + .6) { K.atk = null; K.atkCD = angry ? rand(2.5, 4) : rand(4, 6.5); }
  } else if (K.atk === 'slam') {
    if (K.atkT > 1.1 && !K.hitDone) { K.hitDone = true; kaijuStomp(K.x + Math.sin(K.h) * 4, K.z + Math.cos(K.h) * 4, 26, 1.8); }
    if (K.atkT > 2) { K.atk = null; K.atkCD = angry ? 2 : 3.5; }
  } else if (K.atk === 'tail') {
    const T = 1.6, f = clamp(K.atkT / T, 0, 1);
    K.h = K.spin0 + Math.sign(rel || 1) * f * f * (3 - 2 * f) * Math.PI * 2;
    if (!K.hitDone && f > .35 && f < .8 && dP < 36 && wreckT === 0) {
      K.hitDone = true; hurtPlayer(20, 1);
      p.vx += dx / (dP || 1) * 22; p.vz += dz / (dP || 1) * 22; if (AudioSys.ctx) AudioSys.whoosh();
    }
    if (f >= 1) { K.atk = null; K.atkCD = 2.5; }
  }
  // ramming a leg hurts it (and bounces you away)
  for (let i = 0; i < 2; i++) {
    footPos(K, i, _kjA);
    const fx = p.x - _kjA.x, fz = p.z - _kjA.z, fd = Math.hypot(fx, fz);
    if (fd < 4.5 + p.W * .5 && p.y < K.y + 14) {
      const nx = -fx / (fd || 1), nz = -fz / (fd || 1), vp = p.vx * nx + p.vz * nz;
      if (vp > 6) { kaijuHurt(K, vp * 9); spawnBlood(_kjA.x, K.y + 3, _kjA.z, 14, 0, 0); if (AudioSys.ctx) AudioSys.crash(vp); }
      p.vx -= nx * Math.max(5, vp * 1.3); p.vz -= nz * Math.max(5, vp * 1.3); if (p.vf !== undefined) p.vf *= -.3;
    }
  }
  animateKaiju(K, dt, walk, dP);
}
function animateKaiju(K, dt, walk, dP) {
  const T = stats.time, amp = walk ? .42 : 0, atk = K.atk, at = K.atkT;
  K.root.position.set(K.x, K.y - Math.abs(Math.sin(K.ph)) * .8 * (walk ? 1 : 0), K.z);
  K.root.rotation.set(0, K.h, 0);
  for (let i = 0; i < 2; i++) {
    const L = K.legs[i], ph = K.ph + i * Math.PI;
    let hip = -Math.sin(ph) * amp, knee = Math.max(0, Math.sin(ph + Math.PI / 2)) * amp * 1.3;
    if (atk === 'slam') { const up = at < 1.1 ? Math.sin(at / 1.1 * Math.PI / 2) : Math.max(0, 1 - (at - 1.1) * 3); hip = -.5 * up; knee = .8 * up; }
    L.hip.rotation.x += (hip - L.hip.rotation.x) * Math.min(1, dt * 8);
    L.knee.rotation.x += (knee - L.knee.rotation.x) * Math.min(1, dt * 8);
  }
  // body lean: forward when walking, rears back before a slam, forward for the breath
  let lean = walk ? .22 : .1;
  if (atk === 'slam') lean = at < 1.1 ? -.35 * (at / 1.1) : .35;
  if (atk === 'breath') lean = .3;
  K.body.rotation.x += (lean - K.body.rotation.x) * Math.min(1, dt * 5);
  K.body.rotation.z = Math.sin(K.ph) * .05;
  // head looks at the player
  const tilt = clamp(Math.atan2(K.y + 35 - player.y, dP) * .6, -.3, .6);
  K.head.rotation.x += (tilt - .2 - K.head.rotation.x) * Math.min(1, dt * 3);
  const yaw = clamp(angDiff(K.h, Math.atan2(player.x - K.x, player.z - K.z)), -.6, .6);
  K.head.rotation.y += (yaw - K.head.rotation.y) * Math.min(1, dt * 3);
  K.roarT = Math.max(0, (K.roarT || 0) - dt);
  const jaw = atk === 'breath' ? (at < 1.3 ? at / 1.3 * .55 : .55) : K.roarT > 0 ? .5 * Math.sin(K.roarT / 1.6 * Math.PI) : .06 + Math.sin(T * 1.3) * .04;
  K.jaw.rotation.x += (jaw - K.jaw.rotation.x) * Math.min(1, dt * 8);
  for (const A of K.arms) A.sh.rotation.x = Math.sin(T * 1.5 + A.s) * .15 - (atk === 'slam' ? .6 : 0);
  for (let i = 0; i < K.tail.length; i++) { const s = K.tail[i]; s.rotation.y = Math.sin(T * 1.6 - i * .6) * .12 * (1 + (atk === 'tail' ? 1.5 : 0)); s.rotation.x = .05 + i * .02; }
  // spines glow brighter while charging the breath / when angry
  const charge = atk === 'breath' ? Math.min(1, at / 1.3) : 0;
  K.spMat.color.setHSL(.06 + charge * .06, 1, .5 + charge * .25 + (K.phase === 2 ? Math.sin(T * 8) * .08 : 0));
}

// ---------------------------------------------------------------- radar
function drawKaijuMap(g) {
  for (const K of KJ.list) {
    if (K.st !== 'warn' && K.st !== 'fight') continue;
    g.save(); g.translate(K.x, K.z); g.scale(3.4, 3.4);
    g.fillStyle = Math.floor(performance.now() / 220) % 2 ? '#ff5a10' : '#ffd21a'; g.strokeStyle = '#000'; g.lineWidth = 1;
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 4 : 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}
function drawKaijuBig(g, px) {
  g.font = `${px(10)}px "Press Start 2P",monospace`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  for (const K of KJ.list) {
    if (K.st !== 'warn' && K.st !== 'fight') continue;
    g.fillStyle = '#ff5a10'; g.strokeStyle = '#000'; g.lineWidth = px(2);
    g.beginPath(); g.arc(K.x, K.z, px(10), 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.fillText('MONSTER', K.x, K.z - px(12));
  }
}
