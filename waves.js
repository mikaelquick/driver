'use strict';
/* =====================================================================
   WAVES  —  occasional attacks so the power-ups get used. The game stays
   chill: waves only come now and then with long breaks in between.
     hippo wave: ~100 hippos march out of a lair deep on the sea floor,
     storm up the beach and hunt the player through the city
   ===================================================================== */
const HIPPO_N = 100;
const WV = {
  built: false, st: 'idle', nextT: 0, t: 0, warnT: 0, base: { x: 0, y: 0, z: 0 }, hippos: [], killed: 0,
  frame: 0, roarCD: 0, rumble: null, lair: null, im: null,
};

// ---------------------------------------------------------------- models
function hippoGeo() {
  const P = [], skin = '#7d6b7c', belly = '#c48f98', dark = '#3a2a34', tooth = '#f2ecd8';
  const sph = (r, sx, sy, sz, x, y, z, c) => { const g = new THREE.SphereGeometry(r, 9, 7); g.scale(sx, sy, sz); g.translate(x, y, z); P.push({ g, c }); };
  sph(1, 1.0, .78, 1.6, 0, 1.28, -.1, skin);            // barrel body
  sph(.9, .95, .5, 1.3, 0, .92, -.1, belly);            // pink belly
  boxPart(P, 1.1, .9, 1.0, 0, 1.55, 1.55, skin);        // head
  boxPart(P, 1.36, .62, .95, 0, 1.25, 2.35, skin);      // wide snout (upper jaw)
  boxPart(P, 1.2, .14, .8, 0, .97, 2.35, belly);        // lip line
  for (const s of [-1, 1]) {
    boxPart(P, .2, .12, .16, s * .35, 1.58, 2.78, dark);  // nostrils
    boxPart(P, .2, .16, .16, s * .38, 2.05, 1.7, '#fff'); boxPart(P, .1, .1, .1, s * .38, 2.08, 1.79, dark); // eyes
    boxPart(P, .22, .22, .12, s * .45, 2.1, 1.2, skin);   // ears
  }
  boxPart(P, .12, .12, .5, 0, 1.4, -1.85, skin, -.6);    // tail
  const body = merge(P);
  const J = []; boxPart(J, 1.25, .34, .9, 0, -.17, .45, skin); boxPart(J, 1.0, .12, .7, 0, .02, .45, '#b04a5a');
  for (const s of [-1, 1]) boxPart(J, .14, .4, .14, s * .45, .18, .8, tooth);
  const jaw = merge(J);
  const L = []; boxPart(L, .5, 1.0, .5, 0, -.5, 0, skin); boxPart(L, .56, .16, .56, 0, -.94, 0, dark);
  const leg = merge(L);
  return { body, jaw, leg };
}
function crocGeo() {
  const P = [], green = '#3d5a2a', belly = '#a8b070', dark = '#22301a', tooth = '#f4f0e0';
  boxPart(P, 1.25, .62, 2.6, 0, .62, 0, green); boxPart(P, 1.05, .16, 2.4, 0, .32, 0, belly);              // body
  for (let i = 0; i < 8; i++) boxPart(P, .2, .2, .26, (i % 2 ? .3 : -.3), 1.0, -1.1 + i * .3, dark);       // back scutes
  boxPart(P, .95, .48, 1.0, 0, .68, 1.7, green);                                                           // head
  boxPart(P, .74, .3, 1.3, 0, .66, 2.75, green);                                                           // upper snout
  for (const s of [-1, 1]) {
    boxPart(P, .24, .22, .24, s * .3, .98, 1.9, '#e8d040'); boxPart(P, .1, .14, .08, s * .3, .98, 2.02, '#111');  // eyes
    for (let i = 0; i < 6; i++) boxPart(P, .06, .14, .06, s * .34, .46, 2.1 + i * .22, tooth);             // upper teeth
  }
  boxPart(P, .95, .5, 1.4, 0, .58, -1.95, green); boxPart(P, .65, .4, 1.3, 0, .55, -3.2, green); boxPart(P, .32, .32, 1.2, 0, .55, -4.3, green); // tail
  for (let i = 0; i < 6; i++) boxPart(P, .12, .26, .2, 0, .9 - i * .05, -1.5 - i * .5, dark);
  const J = []; boxPart(J, .66, .18, 1.5, 0, -.08, .75, green); boxPart(J, .55, .06, 1.3, 0, .03, .75, '#b04a5a');
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) boxPart(J, .06, .14, .06, s * .28, .1, .3 + i * .25, tooth);
  const L = []; boxPart(L, .32, .5, .32, 0, -.25, 0, green); boxPart(L, .42, .1, .5, 0, -.5, .12, dark);
  return { body: merge(P), jaw: merge(J), leg: merge(L) };
}
const WKIND = {
  hippo: { name: 'FLODHÄSTAR', one: 'FLODHÄSTARNA', hp: 26, sea: 11, land: 12, R: 1.5, sep: 1.35, push: 1.3, bite: 5, bob: .12, roll: Math.PI / 2, jaw: [0, 1.0, 1.95], hips: [[.62, .95, .95], [-.62, .95, .95], [.62, .95, -1.05], [-.62, .95, -1.05]], col: '#d49ac8', stat: 'hippos' },
  croc: { name: 'KROKODILER', one: 'KROKODILERNA', hp: 22, sea: 12.5, land: 10.5, R: 1.3, sep: 1.15, push: 1.1, bite: 4.5, bob: .03, roll: Math.PI, jaw: [0, .5, 2.1], hips: [[.68, .5, 1.0], [-.68, .5, 1.0], [.68, .5, -.9], [-.68, .5, -.9]], col: '#8ad050', stat: 'crocs' },
};
function buildWaves() {
  if (WV.built) return; WV.built = true;
  const G = hippoGeo(), mk = g => { const m = new THREE.InstancedMesh(g, M.vc, HIPPO_N); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; for (let i = 0; i < HIPPO_N; i++) m.setMatrixAt(i, L_ZERO); scene.add(m); return m; };
  const C = crocGeo();
  WV.ims = { hippo: { body: mk(G.body), jaw: mk(G.jaw), legs: [mk(G.leg), mk(G.leg), mk(G.leg), mk(G.leg)] }, croc: { body: mk(C.body), jaw: mk(C.jaw), legs: [mk(C.leg), mk(C.leg), mk(C.leg), mk(C.leg)] } };
  WV.kind = 'hippo'; WV.im = WV.ims.hippo;
  for (let i = 0; i < HIPPO_N; i++) WV.hippos.push({ i, st: 'off', hippo: true });
  // the lair on the sea floor
  const P = [], mud = '#3b2e22', rock = '#4a4640';
  const mound = new THREE.ConeGeometry(26, 14, 10, 1, true); mound.translate(0, 5, 0); P.push({ g: mound, c: mud });
  const top = new THREE.SphereGeometry(11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); top.scale(1, .5, 1); top.translate(0, 11.5, 0); P.push({ g: top, c: '#2e241b' });
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28; boxPart(P, sr(3, 6), sr(2, 5), sr(3, 6), Math.cos(a) * sr(18, 26), sr(1, 3), Math.sin(a) * sr(18, 26), rock, sr(0, 1), sr(0, 3)); }
  boxPart(P, 12, 8, 6, 0, 4, -21, '#050404');                                    // cave mouth (faces the shore: -x after rotation)
  for (let k = 0; k < 10; k++) boxPart(P, sr(.3, .5), sr(.3, .5), sr(2, 3.5), sr(-10, 10), .3, sr(-34, -24), '#e8e0c8', 0, sr(0, 3)); // bones
  const lair = new THREE.Group();
  const lm = new THREE.Mesh(merge(P), M.vc); lm.rotation.y = Math.PI / 2; lair.add(lm);
  const eyes = []; for (const s of [-1, 1]) boxPart(eyes, .9, .5, .3, s * 2.2, 5, -24.2, '#ff3020');
  const em = new THREE.Mesh(merge(eyes), M.glow); em.rotation.y = Math.PI / 2; lair.add(em);
  lair.visible = false; scene.add(lair); WV.lair = lair;
}
function resetWaves() {
  buildWaves();
  WV.st = 'idle'; WV.nextT = rand(70, 120); WV.t = 0; WV.killed = 0;
  for (const h of WV.hippos) h.st = 'off';
  WV.lair.visible = false; $('waveBanner').classList.add('hidden');
  if (WV.rumble) WV.rumble.setVol(0);
  hideAllHippos();
}
function hideAllHippos() {
  for (const k in WV.ims) hideSet(WV.ims[k]);
}
function hideSet(I) { for (let i = 0; i < HIPPO_N; i++) { I.body.setMatrixAt(i, L_ZERO); I.jaw.setMatrixAt(i, L_ZERO); for (const l of I.legs) l.setMatrixAt(i, L_ZERO); }
  I.body.instanceMatrix.needsUpdate = I.jaw.instanceMatrix.needsUpdate = true; for (const l of I.legs) l.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- wave flow
function startHippoWave(kind = 'hippo') {
  const p = player;
  hideAllHippos(); WV.kind = kind; WV.im = WV.ims[kind]; const K = WKIND[kind];
  const bz = clamp(p.z + rand(-160, 160), SZ0 + 160, SZ1 - 160), bx = WATER_X + rand(125, 150);
  WV.base = { x: bx, y: groundH(bx, bz), z: bz };
  WV.lair.position.set(bx, WV.base.y - 1, bz); WV.lair.visible = true;
  WV.st = 'warn'; WV.t = 0; WV.warnT = 10; WV.killed = 0;
  for (const h of WV.hippos) {
    Object.assign(h, {
      st: 'wait', delay: rand(0, 6), x: bx - 22 + rand(-6, 6), z: bz + rand(-12, 12), y: WV.base.y, h: -Math.PI / 2, vx: 0, vz: 0,
      hp: K.hp, s: rand(.85, 1.22), ph: rand(0, 6.28), atkCD: 0, jaw: 0, lane: rand(-55, 55), spd: rand(.85, 1.12), dead: 0, roll: 0, kx: 0, kz: 0, hitCD: 0,
    });
  }
  if (AudioSys.ctx) { AudioSys.alarm(); if (!WV.rumble) WV.rumble = AudioSys.makeRumble(); }
  const b = $('waveBanner'); b.classList.remove('hidden');
}
function endWave(won) {
  WV.st = 'idle'; WV.nextT = rand(100, 180);
  $('waveBanner').classList.add('hidden');
  if (WV.rumble) WV.rumble.setVol(0);
  if (won) {
    showMsg('VÅGEN KLARAD!', 3, '#39ff88'); addXP(12);
    if (PU.crowns.length) { // reward: a crown right next to you
      const p = player, cr = PU.crowns[0], fx = Math.sin(p.h), fz = Math.cos(p.h);
      cr.x = p.x + fx * 25; cr.z = p.z + fz * 25; cr.y = formFloor(cr.x, cr.z, p.y + 2) + 1.3; cr.under = false;
      cr.m.position.set(cr.x, cr.y, cr.z); cr.m.userData.beam.visible = true;
    }
  }
}
function updateWaves(dt) {
  WV.frame++;
  if (WV.st === 'idle') {
    if (NK.active || kaijuActive()) return;   // a nuclear leak or the giant monster is going on
    WV.nextT -= dt;
    // next event: hippos from the sea (until the Kraken is dead) or a leaking nuclear plant
    if (WV.nextT <= 0) { const r = Math.random(); if (!SEA.bossDead && r < .35) startHippoWave('hippo'); else if (!SEA.bossDead && r < .7) startHippoWave('croc'); else startNuke(); }
    if (WV.lair.visible && Math.hypot(WV.base.x - camera.position.x, WV.base.z - camera.position.z) > 400) WV.lair.visible = false;
    return;
  }
  WV.t += dt;
  const b = $('waveBanner');
  if (WV.st === 'warn') {
    WV.warnT -= dt;
    b.innerHTML = `${WKIND[WV.kind].name} ANFALLER FRÅN HAVET!<small>KOMMER OM ${Math.max(0, Math.ceil(WV.warnT))}</small>`;
    if (WV.warnT <= 0) { WV.st = 'attack'; showMsg('HÄR KOMMER DE!', 2, '#ff6a2a'); }
  }
  const alive = updateHippos(dt);
  if (WV.st === 'attack') {
    b.innerHTML = `${WKIND[WV.kind].name}<small>KVAR: ${alive}</small>`;
    if (alive === 0) endWave(true);
    else if (WV.t > 170) { for (const h of WV.hippos) if (h.st === 'run') h.st = 'retreat'; WV.st = 'retreat'; showMsg(WKIND[WV.kind].one + ' DRAR SIG TILLBAKA', 2.4, '#ffd84a'); b.classList.add('hidden'); }
  }
  if (WV.st === 'retreat' && !WV.hippos.some(h => h.st === 'retreat' || h.st === 'run')) endWave(false);
}

// ---------------------------------------------------------------- hippo AI
const _hm = new THREE.Matrix4(), _hl = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _he = new THREE.Euler(0, 0, 0, 'YXZ'), _hp = new THREE.Vector3(), _hs = new THREE.Vector3();
function hippoHurt(h, dmg, kx = 0, kz = 0) {
  if (h.st !== 'run' && h.st !== 'retreat' && h.st !== 'wait') return;
  h.hp -= dmg; h.kx += kx; h.kz += kz;
  if (Math.random() < .5) spawnBlood(h.x, h.y + 1.4, h.z, 6, kx * .2, kz * .2);
  if (h.hp <= 0) {
    h.st = 'dead'; h.dead = 0; WV.killed++; const st = WKIND[WV.kind].stat; stats[st] = (stats[st] || 0) + 1; addXP(1);
    spawnBlood(h.x, h.y + 1.2, h.z, 30, kx * .3, kz * .3);
    if (AudioSys.ctx && Math.hypot(h.x - camera.position.x, h.z - camera.position.z) < 80) (WV.kind === 'croc' ? AudioSys.croc(.9) : AudioSys.hippo(.9, true));
  }
}
function updateHippos(dt) {
  const p = player, H = WV.hippos, I = WV.im;
  const pAir = p.y - Math.max(0, groundH(p.x, p.z)) > 4 || (p.spider && SPD.mode === 'wall');
  const pSea = p.x > WATER_X && (p.wmode === 'water' || p.wmode === 'under');
  let alive = 0, near = 0;
  WV.roarCD -= dt; WV.biteCD = (WV.biteCD || 0) - dt;
  for (const h of H) {
    if (h.st === 'off') continue;
    if (h.st === 'wait') { alive++; h.delay -= dt; if (h.delay <= 0) h.st = 'run'; else continue; }
    if (h.st === 'dead') {
      h.dead += dt; h.roll = Math.min(WKIND[WV.kind].roll, h.roll + dt * 3);
      h.x += h.kx * dt; h.z += h.kz * dt; h.kx *= Math.exp(-3 * dt); h.kz *= Math.exp(-3 * dt);
      h.y += (groundH(h.x, h.z) - .4 - h.y) * Math.min(1, dt * 4);
      if (h.dead > 14) h.st = 'off';
      continue;
    }
    alive++;
    // --- steering
    const ground = groundH(h.x, h.z), inSea = h.x > WATER_X - 2 && ground < -.4;
    let tx, tz, sp;
    if (h.st === 'retreat') { tx = WV.base.x; tz = WV.base.z; sp = 9; }
    else {
      const dP = Math.hypot(p.x - h.x, p.z - h.z), lane = h.lane * clamp((dP - 30) / 200, 0, 1);
      tx = p.x; tz = p.z;
      // keep the herd spread out sideways until close to the player
      const ax = p.x - h.x, az = p.z - h.z, al = Math.hypot(ax, az) || 1;
      tx += -az / al * lane; tz += ax / al * lane;
      sp = (inSea ? WKIND[WV.kind].sea : WKIND[WV.kind].land) * h.spd * (dP < 30 ? 1.12 : 1);
      if (pAir && dP < 9) sp = 0; // can't reach: mill around underneath
    }
    const want = Math.atan2(tx - h.x, tz - h.z);
    h.h += angDiff(h.h, want) * Math.min(1, dt * 3.2);
    const fx = Math.sin(h.h), fz = Math.cos(h.h);
    h.x += (fx * sp + h.kx) * dt; h.z += (fz * sp + h.kz) * dt;
    h.kx *= Math.exp(-4 * dt); h.kz *= Math.exp(-4 * dt);
    const r = pushCircle(h.x, h.z, WKIND[WV.kind].push * h.s, h.y + .6); if (r.hit) { h.x = r.x; h.z = r.z; h.h += (Math.random() < .5 ? 1 : -1) * dt * 2; }
    // height: walk on the ground / sea floor, swim at the surface when the player is on the water
    const g2 = groundH(h.x, h.z);
    const ty = h.x > WATER_X && g2 < -1 && pSea && p.wmode === 'water' && Math.hypot(p.x - h.x, p.z - h.z) < 80 ? Math.max(g2, -1.3) : g2;
    h.y += (ty - h.y) * Math.min(1, dt * 6);
    if (h.st === 'retreat' && h.x > WATER_X + 40 && Math.hypot(h.x - camera.position.x, h.z - camera.position.z) > 120) { h.st = 'off'; continue; }
    if (h.x > WATER_X - 1 && h.x < WATER_X + 30 && g2 > -1.6 && Math.random() < dt * 6) spawnFoam(h.x + rand(-1, 1), h.z + rand(-1, 1), rand(.6, 1.2), rand(1, 3));
    h.ph += dt * sp * .55;
    h.hitCD -= dt; h.atkCD -= dt; h.jaw = Math.max(0, h.jaw - dt * 2.5);
    // --- player contact
    if (h.st === 'run' && wreckT === 0) {
      const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz), R = WKIND[WV.kind].R * h.s + p.W * .5;
      if (d < 30) near++;
      if (d < R && Math.abs((h.y + 1) - (p.y + 1)) < 2.6) {
        const nx = dx / (d || 1), nz = dz / (d || 1), vp = p.vx * nx + p.vz * nz;
        h.x = p.x + nx * R; h.z = p.z + nz * R; // no overlap
        if (isTank(p) && h.hitCD <= 0) { h.hitCD = .35; hippoHurt(h, 45, nx * 8, nz * 8); }
        else if (vp > 9 && h.hitCD <= 0) { // rammed at speed
          h.hitCD = .5; hippoHurt(h, vp * 7, nx * vp * .7, nz * vp * .7);
          p.vx *= .82; p.vz *= .82; hurtPlayer(vp * .18, 1); if (AudioSys.ctx) AudioSys.crash(vp);
        } else if (h.atkCD <= 0 && WV.biteCD <= 0) { // bite! (the whole herd can't chew at once)
          h.atkCD = rand(.9, 1.4); h.jaw = 1; WV.biteCD = .4;
          hurtPlayer(WKIND[WV.kind].bite, 1); p.vx -= nx * 5; p.vz -= nz * 5;
          if (AudioSys.ctx && WV.roarCD < 0) { WV.kind === 'croc' ? AudioSys.croc(.7) : AudioSys.hippo(.8); WV.roarCD = .5; }
        }
      }
    }
    // --- trample traffic and people on land
    if (!inSea && h.st === 'run' && (h.i + WV.frame) % 3 === 0) {
      for (const c of traffic) {
        if (c.mode !== 'path' && c.mode !== 'chase') continue;
        if (Math.abs(c.x - h.x) < 2.8 && Math.abs(c.z - h.z) < 2.8) { const wasChase = c.mode === 'chase'; toCrashed(c); c.vx += fx * 9; c.vz += fz * 9; c.spin = rand(-3, 3); if (wasChase) c.crashT = -4; }
      }
      for (const q of peds) if (q.alive && Math.abs(q.x - h.x) < 1.6 * h.s && Math.abs(q.z - h.z) < 1.6 * h.s) killPed(q, fx * sp, fz * sp, sp, false, true);
    }
  }
  // herd separation (cheap O(n²) on ~100)
  for (let a = 0; a < H.length; a++) {
    const A = H[a]; if (A.st !== 'run' && A.st !== 'retreat') continue;
    for (let b = a + 1; b < H.length; b++) {
      const B = H[b]; if (B.st !== 'run' && B.st !== 'retreat') continue;
      const dx = A.x - B.x, dz = A.z - B.z; if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
      const d = Math.hypot(dx, dz), m = WKIND[WV.kind].sep * (A.s + B.s);
      if (d < m && d > 1e-3) { const k = (m - d) / d * .5; A.x += dx * k; A.z += dz * k; B.x -= dx * k; B.z -= dz * k; }
    }
  }
  // occasional roars from the herd
  if (near && WV.roarCD < 0 && AudioSys.ctx && Math.random() < dt * 2) { WV.kind === 'croc' ? AudioSys.croc(rand(.3, .6)) : AudioSys.hippo(rand(.4, .8)); WV.roarCD = rand(.6, 1.6); }
  if (WV.rumble) WV.rumble.setVol(Math.min(.25, near * .02));
  renderHippos();
  return alive;
}
function renderHippos() {
  const I = WV.im, K = WKIND[WV.kind], cx = camera.position.x, cz = camera.position.z;
  for (const h of WV.hippos) {
    const i = h.i;
    if (h.st === 'off' || h.st === 'wait' || Math.abs(h.x - cx) > 420 || Math.abs(h.z - cz) > 420) {
      I.body.setMatrixAt(i, L_ZERO); I.jaw.setMatrixAt(i, L_ZERO); for (const l of I.legs) l.setMatrixAt(i, L_ZERO); continue;
    }
    const run = h.st !== 'dead', sw = run ? Math.sin(h.ph) : 0;
    _he.set(run ? Math.abs(Math.cos(h.ph)) * .04 : 0, h.h, h.roll); _hq.setFromEuler(_he);
    _hp.set(h.x, h.y + (run ? Math.abs(Math.sin(h.ph)) * K.bob * h.s : 0), h.z); _hs.set(h.s, h.s, h.s);
    _hm.compose(_hp, _hq, _hs);
    I.body.setMatrixAt(i, _hm);
    _hl.makeRotationX(h.jaw * .7).setPosition(K.jaw[0], K.jaw[1], K.jaw[2]); I.jaw.setMatrixAt(i, _hl.premultiply(_hm));
    for (let k = 0; k < 4; k++) {
      const a = (k === 0 || k === 3 ? sw : -sw) * .55;
      _hl.makeRotationX(a).setPosition(K.hips[k][0], K.hips[k][1], K.hips[k][2]);
      I.legs[k].setMatrixAt(i, _hl.premultiply(_hm));
    }
  }
  I.body.instanceMatrix.needsUpdate = I.jaw.instanceMatrix.needsUpdate = true; for (const l of I.legs) l.instanceMatrix.needsUpdate = true;
}
// gun support: nearest living hippos as targets
function hippoTargets(x, z, range) {
  if (WV.st === 'idle') return [];
  const out = [];
  for (const h of WV.hippos) if ((h.st === 'run' || h.st === 'retreat') && Math.abs(h.x - x) < range && Math.abs(h.z - z) < range) out.push(h);
  return out;
}

// ---------------------------------------------------------------- radar
function drawWaveMap(g) {
  if (WV.st === 'idle') return;
  const blink = Math.floor(performance.now() / 250) % 2;
  if (blink || WV.st !== 'warn') { g.fillStyle = '#ff3020'; g.beginPath(); g.arc(WV.base.x, WV.base.z, 22, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); }
  g.fillStyle = WKIND[WV.kind].col;
  for (const h of WV.hippos) if (h.st === 'run' || h.st === 'retreat') g.fillRect(h.x - 5, h.z - 5, 10, 10);
}
function drawWaveRim(g, cx, cy, R, k) {
  if (WV.st === 'idle') return;
  const p = player, ch = Math.cos(p.h), sh = Math.sin(p.h), a = -ch * k, b = -sh * k, cc = sh * k, d = -ch * k;
  const dx = WV.base.x - p.x, dz = WV.base.z - p.z, sx = cx + a * dx + cc * dz, sy = cy + b * dx + d * dz, r = Math.hypot(sx - cx, sy - cy);
  if (r < R - 12) return;
  const ux = (sx - cx) / r, uy = (sy - cy) / r, x = cx + ux * (R - 12), y = cy + uy * (R - 12);
  if (Math.floor(performance.now() / 200) % 2) {
    g.save(); g.translate(x, y); g.rotate(Math.atan2(uy, ux));
    g.fillStyle = '#ff3020'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}

// ---------------------------------------------------------------- sounds
AudioSys.hippo = function (v = .6, death = false) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, dur = death ? 1.1 : rand(.5, .8);
  const o = c.createOscillator(); o.type = 'sawtooth';
  const f0 = death ? 110 : rand(70, 95); o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (death ? .5 : 1.25), t + dur * .4); o.frequency.linearRampToValueAtTime(f0 * .7, t + dur);
  const am = c.createOscillator(); am.frequency.value = death ? 9 : 22; const ag = this.gain(.5); am.connect(ag);
  const g = this.gain(0); ag.connect(g.gain);
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650; f.Q.value = 4;
  const out = this.gain(0); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.35 * v, t + .05); out.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(f).connect(out).connect(this.master); g.gain.value = .6;
  o.start(t); am.start(t); o.stop(t + dur + .05); am.stop(t + dur + .05);
};
AudioSys.croc = function (v = .6) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, n = this.noise(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rand(2200, 3200); f.Q.value = 1.2;
  const g = this.gain(0); g.gain.linearRampToValueAtTime(.3 * v, t + .05); g.gain.linearRampToValueAtTime(0, t + .5);
  n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + .55);
  const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(55, t + .4);
  const og = this.gain(0); og.gain.linearRampToValueAtTime(.18 * v, t + .05); og.gain.linearRampToValueAtTime(0, t + .45);
  const lf = c.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 300; o.connect(lf).connect(og).connect(this.master); o.start(t); o.stop(t + .5);
};
AudioSys.alarm = function () {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 4; i++) {
    const o = c.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(440, t + i * .5); o.frequency.linearRampToValueAtTime(880, t + i * .5 + .4);
    const g = this.gain(0); g.gain.setValueAtTime(.09, t + i * .5); g.gain.setValueAtTime(0, t + i * .5 + .42);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2000;
    o.connect(f).connect(g).connect(this.master); o.start(t + i * .5); o.stop(t + i * .5 + .45);
  }
};
AudioSys.makeRumble = function () {
  const c = this.ctx, n = this.noise(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 140;
  const lfo = c.createOscillator(); lfo.frequency.value = 7; const lg = this.gain(.4); lfo.connect(lg);
  const g = this.gain(.6); lg.connect(g.gain);
  const out = this.gain(0); n.connect(f).connect(g).connect(out).connect(this.master); n.start(); lfo.start();
  return { setVol(v) { out.gain.setTargetAtTime(v, c.currentTime, .2); } };
};
