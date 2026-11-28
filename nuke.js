'use strict';
/* =====================================================================
   NUCLEAR PLANTS  —  three power plants out in the countryside. Now and
   then one of them leaks: it lights up on the radar and pours out
   radioactive mutants. Killing them gives XP (and levels).
   ===================================================================== */
const NK_SITES = [{ x: -650, z: 1380 }, { x: -1180, z: 170 }, { x: -400, z: -450 }];
const MUT_N = 40, NK_TOTAL = 70;
const NK = { built: false, plants: [], active: false, site: null, t: 0, spawned: 0, killed: 0, spawnT: 0, mut: [], im: null, frame: 0, biteCD: 0, roarCD: 0, alarmCD: 0 };

// ---------------------------------------------------------------- plants
function buildPlant(site) {
  let base = 1e9; for (let dx = -70; dx <= 70; dx += 10) for (let dz = -60; dz <= 60; dz += 10) base = Math.min(base, groundH(site.x + dx, site.z + dz));
  const P = [], G = [], conc = '#c8c4bc', dark = '#7a7670', stripe = '#c03028';
  boxPart(P, 150, 30, 130, 0, -14.7, 0, '#9a968e');                                     // pad + foundation
  // cooling towers (hyperboloid lathe)
  const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12, r = 17 - 9 * Math.sin(t * Math.PI * .75) + (t > .8 ? (t - .8) * 12 : 0); prof.push(new THREE.Vector2(r, t * 48)); }
  for (const [tx, tz] of [[-38, -28], [-38, 28]]) {
    const tw = new THREE.LatheGeometry(prof, 18); tw.translate(tx, 0, tz); P.push({ g: tw, c: conc });
    const band = new THREE.CylinderGeometry(13.6, 13.3, 3, 18, 1, true); band.translate(tx, 44, tz); P.push({ g: band, c: stripe });
    addCol(site.x + tx - 13, site.z + tz - 13, site.x + tx + 13, site.z + tz + 13, base + 48);
  }
  // reactor: cylinder + dome
  const rc = new THREE.CylinderGeometry(14, 14, 16, 20); rc.translate(22, 8, -10); P.push({ g: rc, c: '#dcdcd4' });
  const dome = new THREE.SphereGeometry(14, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(22, 16, -10); P.push({ g: dome, c: '#e8e8e0' });
  addCol(site.x + 8, site.z - 24, site.x + 36, site.z + 4, base + 30);
  boxPart(P, 44, 16, 20, 18, 8, 26, '#b8b4a8'); boxPart(P, 44, 2, 20, 18, 17, 26, dark);   // turbine hall
  for (let i = 0; i < 6; i++) boxPart(P, 4, 6, .4, 2 + i * 6.5, 8, 36.2, '#4a6a8a');       // windows
  addCol(site.x - 4, site.z + 16, site.x + 40, site.z + 36, base + 17);
  const st = new THREE.CylinderGeometry(1.6, 2.6, 60, 10); st.translate(48, 30, 18); P.push({ g: st, c: '#a8a49c' });
  for (let i = 0; i < 4; i++) { const b = new THREE.CylinderGeometry(1.9, 2.0, 2, 10); b.translate(48, 12 + i * 13, 18); P.push({ g: b, c: stripe }); }
  boxPart(P, 8, 7, 1, 22, 3.5, 4.6, '#2a2a2a');                                            // reactor door
  boxPart(P, 5, 5, .3, 22, 10, 4.3, '#f0c800');                                            // warning sign
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 6; boxPart(P, .9, 2.2, .1, 22 + Math.cos(a) * 1.3, 10 + Math.sin(a) * 1.3, 4.1, '#111', 0, 0); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; boxPart(P, .3, 2.4, .3, Math.cos(a) * 72, 1.2, Math.sin(a) * 62, '#555'); } // fence posts
  // glow (only shines during a leak)
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; boxPart(G, 1.2, .8, 1.2, 22 + Math.cos(a) * 14.2, 15.5, -10 + Math.sin(a) * 14.2, '#7aff2a'); }
  boxPart(G, 6, 5, .4, 22, 3.5, 5.2, '#7aff2a');
  const g = new THREE.Group(); g.add(new THREE.Mesh(merge(P), M.vc));
  const glow = new THREE.Mesh(merge(G), M.glow); glow.visible = false; g.add(glow);
  const pillarG = new THREE.CylinderGeometry(6, 14, 160, 12, 1, true); pillarG.translate(22, 80, -10);
  const pillar = new THREE.Mesh(pillarG, new THREE.MeshBasicMaterial({ color: '#7aff2a', transparent: true, opacity: .12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  pillar.visible = false; g.add(pillar);
  g.position.set(site.x, base, site.z); scene.add(g);
  // steam puffs above the towers
  const steam = [];
  for (const [tx, tz] of [[-38, -28], [-38, 28]]) for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#f4f4f4', transparent: true, opacity: .5, depthWrite: false }));
    scene.add(m); steam.push({ m, x: site.x + tx, y0: base + 48, z: site.z + tz, t: i / 5 });
  }
  return { site, base, g, glow, pillar, steam, door: { x: site.x + 22, z: site.z + 8 } };
}
function mutantGeo() {
  const P = [], G = [], skin = '#4e8a2a', dark = '#2e5418', sick = '#a8c050';
  const sph = (arr, r, sx, sy, sz, x, y, z, c) => { const g = new THREE.SphereGeometry(r, 9, 7); g.scale(sx, sy, sz); g.translate(x, y, z); arr.push({ g, c }); };
  sph(P, 1, 1.0, .95, 1.1, 0, 1.6, -.1, skin);                     // hunched body
  sph(P, .75, 1.1, .8, 1.0, 0, 2.1, .85, sick);                    // head
  boxPart(P, 1.1, .5, .5, 0, 1.75, 1.45, '#1a0a0a');               // mouth
  for (let i = 0; i < 5; i++) boxPart(P, .1, .26, .1, -.4 + i * .2, 1.92, 1.62, '#f0f0c8');   // teeth
  for (let i = 0; i < 5; i++) boxPart(P, .25, .6, .25, (i % 2 ? .3 : -.3), 2.5, -.6 + i * .2, dark, -.4); // spikes
  for (const [x, y, z] of [[.6, 1.9, .2], [-.7, 1.4, -.5], [.3, 1.2, -.9], [-.2, 2.4, -.3], [.8, 1.3, .6]]) boxPart(G, .3, .3, .3, x, y, z, '#9aff3a'); // pustules
  for (const s of [-1, 1]) boxPart(G, .28, .28, .1, s * .35, 2.4, 1.48, '#ffe020');            // eyes
  boxPart(G, .2, .2, .1, 0, 2.62, 1.42, '#ffe020');                                         // third eye
  const arm = []; boxPart(arm, .35, 1.5, .35, 0, -.7, 0, skin); boxPart(arm, .5, .3, .6, 0, -1.5, .15, dark); for (let i = 0; i < 3; i++) boxPart(arm, .08, .3, .08, -.15 + i * .15, -1.75, .4, '#f0f0c8');
  const leg = []; boxPart(leg, .45, 1.1, .45, 0, -.55, 0, skin); boxPart(leg, .55, .2, .7, 0, -1.05, .12, dark);
  return { body: merge(P), glow: merge(G), arm: merge(arm), leg: merge(leg) };
}
function buildNuke() {
  if (NK.built) return; NK.built = true;
  for (const s of NK_SITES) NK.plants.push(buildPlant(s));
  const G = mutantGeo(), mk = (g, mat) => { const m = new THREE.InstancedMesh(g, mat, MUT_N); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; for (let i = 0; i < MUT_N; i++) m.setMatrixAt(i, L_ZERO); scene.add(m); return m; };
  NK.im = { body: mk(G.body, M.vc), glow: mk(G.glow, M.glow), arms: [mk(G.arm, M.vc), mk(G.arm, M.vc)], legs: [mk(G.leg, M.vc), mk(G.leg, M.vc)] };
  for (let i = 0; i < MUT_N; i++) NK.mut.push({ i, mutant: true, st: 'off' });
}
function resetNuke() {
  buildNuke();
  NK.active = false; NK.site = null;
  for (const m of NK.mut) m.st = 'off';
  for (const pl of NK.plants) { pl.glow.visible = false; pl.pillar.visible = false; }
  renderMutants();
}

// ---------------------------------------------------------------- event
function startNuke() {
  const p = player;
  // prefer a plant that isn't right on top of the player, but not the farthest one either
  const pl = NK.plants.slice().sort((a, b) => Math.hypot(a.site.x - p.x, a.site.z - p.z) - Math.hypot(b.site.x - p.x, b.site.z - p.z))[Math.random() < .6 ? 0 : 1];
  NK.active = true; NK.site = pl; NK.t = 0; NK.spawned = 0; NK.killed = 0; NK.spawnT = 0;
  pl.glow.visible = true; pl.pillar.visible = true;
  if (AudioSys.ctx) AudioSys.alarm();
  showMsg('KÄRNKRAFTVERKET LÄCKER!', 3, '#7aff2a');
  $('waveBanner').classList.remove('hidden');
}
function endNuke(won) {
  const pl = NK.site;
  NK.active = false; if (pl) { pl.glow.visible = false; pl.pillar.visible = false; }
  $('waveBanner').classList.add('hidden');
  WV.nextT = rand(100, 180);
  for (const m of NK.mut) if (m.st !== 'off' && m.st !== 'dead') { m.st = 'dead'; m.deadT = 0; }
  if (won) {
    showMsg('KÄRNKRAFTVERKET SÄKRAT!', 3, '#39ff88'); addXP(15);
    if (PU.crowns.length) { const p = player, cr = PU.crowns[1], fx = Math.sin(p.h), fz = Math.cos(p.h); cr.x = p.x + fx * 25; cr.z = p.z + fz * 25; cr.y = formFloor(cr.x, cr.z, p.y + 2) + 1.3; cr.under = false; cr.m.position.set(cr.x, cr.y, cr.z); cr.m.userData.beam.visible = true; }
  } else showMsg('STRÅLNINGEN AVTOG...', 2.4, '#ffd84a');
}
function mutantHurt(m, dmg, kx = 0, kz = 0) {
  if (m.st !== 'roam' && m.st !== 'chase') return;
  m.hp -= dmg; m.kx += kx; m.kz += kz; m.st = 'chase';
  if (Math.random() < .5) spawnSpark(m.x, m.y + 1.5, m.z, 4);
  if (m.hp <= 0) {
    m.st = 'dead'; m.deadT = 0; NK.killed++; addXP(2); stats.mutants = (stats.mutants || 0) + 1;
    for (let k = 0; k < 10; k++) spawnSpark(m.x, m.y + 1.4, m.z, 6);
    emitSmoke(m.x, m.y + 1, m.z, false);
    if (AudioSys.ctx && Math.hypot(m.x - camera.position.x, m.z - camera.position.z) < 70) AudioSys.mutant(.7, true);
  }
}
function spawnMutant(pl) {
  const m = NK.mut.find(q => q.st === 'off'); if (!m) return false;
  Object.assign(m, { st: 'roam', x: pl.door.x + rand(-4, 4), z: pl.door.z + rand(0, 6), y: pl.base, h: rand(-1, 1), hp: 28, s: rand(.85, 1.25), ph: rand(0, 6), kx: 0, kz: 0, atkCD: 0, wx: 0, wz: 0, wpT: 0, spd: rand(.85, 1.15), deadT: 0, arm: 0 });
  NK.spawned++;
  return true;
}
function updateNuke(dt) {
  if (!NK.built) return;
  NK.frame++;
  // steam (only near the camera)
  for (const pl of NK.plants) {
    const near = Math.hypot(pl.site.x - camera.position.x, pl.site.z - camera.position.z) < 900;
    for (const s of pl.steam) {
      s.m.visible = near; if (!near) continue;
      s.t = (s.t + dt * .12) % 1;
      const k = s.t; s.m.position.set(s.x + k * 10, s.y0 + k * 30, s.z + Math.sin(k * 6) * 3); s.m.scale.setScalar(6 + k * 16); s.m.material.opacity = .45 * (1 - k);
    }
    if (pl.glow.visible) { const f = .5 + .5 * Math.sin(stats.time * 6); pl.pillar.material.opacity = .08 + f * .08; }
  }
  if (!NK.active) { renderMutants(); return; }
  const pl = NK.site;
  NK.t += dt;
  // keep pouring out mutants until the total is reached
  const alive = NK.mut.filter(m => m.st === 'roam' || m.st === 'chase').length;
  NK.spawnT -= dt;
  if (NK.spawned < NK_TOTAL && alive < MUT_N - 4 && NK.spawnT <= 0) { if (spawnMutant(pl)) NK.spawnT = .7; }
  NK.alarmCD -= dt;
  if (NK.alarmCD <= 0 && AudioSys.ctx && Math.hypot(pl.site.x - player.x, pl.site.z - player.z) < 260) { AudioSys.alarm(); NK.alarmCD = 14; }
  const left = NK_TOTAL - NK.killed;
  $('waveBanner').innerHTML = `KÄRNKRAFTVERKET LÄCKER!<small>RADIOAKTIVA MONSTER KVAR: ${left}</small>`;
  updateMutants(dt);
  if (left <= 0) endNuke(true);
  else if (NK.t > 300) endNuke(false);
}
const _mm = new THREE.Matrix4(), _ml = new THREE.Matrix4(), _mq = new THREE.Quaternion(), _me = new THREE.Euler(0, 0, 0, 'YXZ'), _mp = new THREE.Vector3(), _ms = new THREE.Vector3();
function updateMutants(dt) {
  const p = player, pl = NK.site, pAir = p.y - Math.max(0, groundH(p.x, p.z)) > 4 || p.wmode === 'under' || (p.spider && SPD.mode === 'wall');
  NK.biteCD -= dt; NK.roarCD -= dt;
  let near = 0;
  for (const m of NK.mut) {
    if (m.st === 'off') continue;
    if (m.st === 'dead') { m.deadT += dt; if (m.deadT > 3) m.st = 'off'; continue; }
    const dx = p.x - m.x, dz = p.z - m.z, dP = Math.hypot(dx, dz);
    if (dP < 140 && !pAir) m.st = 'chase';
    else if (m.st === 'chase' && dP > 220) m.st = 'roam';
    let tx, tz, sp;
    if (m.st === 'chase') { tx = p.x; tz = p.z; sp = (pAir && dP < 8 ? 0 : 9.5) * m.spd; if (dP < 60) near++; }
    else {
      m.wpT -= dt;
      if (m.wpT <= 0) { const a = rand(0, 6.28), r = rand(15, 95); m.wx = pl.site.x + Math.cos(a) * r; m.wz = pl.site.z + Math.sin(a) * r; m.wpT = rand(3, 7); }
      tx = m.wx; tz = m.wz; sp = 4.5 * m.spd;
    }
    m.h += angDiff(m.h, Math.atan2(tx - m.x, tz - m.z)) * Math.min(1, dt * 4);
    m.x += (Math.sin(m.h) * sp + m.kx) * dt; m.z += (Math.cos(m.h) * sp + m.kz) * dt;
    m.kx *= Math.exp(-4 * dt); m.kz *= Math.exp(-4 * dt);
    const r = pushCircle(m.x, m.z, 1.1 * m.s, m.y + .5); if (r.hit) { m.x = r.x; m.z = r.z; m.h += dt * 3; }
    const g = groundH(m.x, m.z); if (m.x > WATER_X && g < -.5) { m.x -= Math.sin(m.h) * sp * dt * 2; m.z -= Math.cos(m.h) * sp * dt * 2; }
    m.y += (g - m.y) * Math.min(1, dt * 10);
    m.ph += dt * sp * .7; m.arm = Math.max(0, m.arm - dt * 3); m.atkCD -= dt;
    // contact
    if (m.st === 'chase' && wreckT === 0) {
      const R = 1.2 * m.s + p.W * .5;
      if (dP < R && Math.abs(p.y - m.y) < 2.5) {
        const nx = -dx / (dP || 1), nz = -dz / (dP || 1), vp = p.vx * nx + p.vz * nz;
        m.x = p.x + nx * R; m.z = p.z + nz * R;
        if (isTank(p)) mutantHurt(m, 60 * dt * 10, nx * 6, nz * 6);
        else if (vp > 8) { mutantHurt(m, vp * 8, nx * vp * .8, nz * vp * .8); p.vx *= .9; p.vz *= .9; if (AudioSys.ctx) AudioSys.splat(.5); }
        else if (m.atkCD <= 0 && NK.biteCD <= 0) { m.atkCD = rand(.9, 1.3); NK.biteCD = .45; m.arm = 1; hurtPlayer(4.5, 1); p.vx -= nx * 4; p.vz -= nz * 4; if (AudioSys.ctx && NK.roarCD < 0) { AudioSys.mutant(.7); NK.roarCD = .4; } }
      }
    }
    // knock cars over
    if ((m.i + NK.frame) % 4 === 0) for (const c of traffic) if ((c.mode === 'path' || c.mode === 'chase') && Math.abs(c.x - m.x) < 2.4 && Math.abs(c.z - m.z) < 2.4) { toCrashed(c); c.vx += Math.sin(m.h) * 6; c.vz += Math.cos(m.h) * 6; c.spin = rand(-2, 2); }
  }
  // spread out a little
  for (let a = 0; a < NK.mut.length; a++) {
    const A = NK.mut[a]; if (A.st !== 'roam' && A.st !== 'chase') continue;
    for (let b = a + 1; b < NK.mut.length; b++) {
      const B = NK.mut[b]; if (B.st !== 'roam' && B.st !== 'chase') continue;
      const dx = A.x - B.x, dz = A.z - B.z; if (Math.abs(dx) > 2.6 || Math.abs(dz) > 2.6) continue;
      const d = Math.hypot(dx, dz), m = 1.1 * (A.s + B.s); if (d < m && d > 1e-3) { const k = (m - d) / d * .5; A.x += dx * k; A.z += dz * k; B.x -= dx * k; B.z -= dz * k; }
    }
  }
  if (near && NK.roarCD < 0 && AudioSys.ctx && Math.random() < dt * 1.5) { AudioSys.mutant(rand(.3, .6)); NK.roarCD = rand(.8, 2); }
  renderMutants();
}
function renderMutants() {
  const I = NK.im; if (!I) return;
  const cx = camera.position.x, cz = camera.position.z;
  for (const m of NK.mut) {
    const i = m.i;
    if (m.st === 'off' || Math.abs(m.x - cx) > 400 || Math.abs(m.z - cz) > 400) {
      I.body.setMatrixAt(i, L_ZERO); I.glow.setMatrixAt(i, L_ZERO); for (const a of I.arms) a.setMatrixAt(i, L_ZERO); for (const l of I.legs) l.setMatrixAt(i, L_ZERO); continue;
    }
    const dead = m.st === 'dead', k = dead ? Math.max(.01, 1 - m.deadT / 3) : 1, sw = dead ? 0 : Math.sin(m.ph);
    _me.set(dead ? -m.deadT * .5 : .1 + Math.abs(Math.cos(m.ph)) * .06, m.h, dead ? m.deadT * .4 : Math.sin(m.ph) * .06); _mq.setFromEuler(_me);
    _mp.set(m.x, m.y - (dead ? m.deadT * .6 : 0), m.z); _ms.set(m.s * k, m.s * k, m.s * k); _mm.compose(_mp, _mq, _ms);
    I.body.setMatrixAt(i, _mm); I.glow.setMatrixAt(i, _mm);
    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1;
      _ml.makeRotationX(-.3 + (s ? sw : -sw) * .7 - m.arm * 1.6).setPosition(side * 1.0, 2.1, .4); I.arms[s].setMatrixAt(i, _ml.premultiply(_mm));
      _ml.makeRotationX((s ? -sw : sw) * .6).setPosition(side * .45, 1.1, -.2); I.legs[s].setMatrixAt(i, _ml.premultiply(_mm));
    }
  }
  I.body.instanceMatrix.needsUpdate = I.glow.instanceMatrix.needsUpdate = true;
  for (const a of I.arms) a.instanceMatrix.needsUpdate = true; for (const l of I.legs) l.instanceMatrix.needsUpdate = true;
}
function mutantTargets(x, z, range) {
  if (!NK.active && !NK.mut.some(m => m.st === 'chase')) return [];
  const out = [];
  for (const m of NK.mut) if ((m.st === 'roam' || m.st === 'chase') && Math.abs(m.x - x) < range && Math.abs(m.z - z) < range) out.push(m);
  return out;
}

// ---------------------------------------------------------------- radar
function drawNukeMap(g) {
  if (!NK.built) return;
  for (const pl of NK.plants) {
    const on = NK.active && NK.site === pl;
    if (!on) continue;
    const blink = Math.floor(performance.now() / 250) % 2;
    g.save(); g.translate(pl.site.x, pl.site.z); g.scale(4, 4);
    g.fillStyle = blink ? '#ffe020' : '#7aff2a'; g.strokeStyle = '#000'; g.lineWidth = 1;
    g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#111';
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 6, a - .5, a + .5); g.closePath(); g.fill(); }
    g.fillStyle = blink ? '#ffe020' : '#7aff2a'; g.beginPath(); g.arc(0, 0, 1.6, 0, 7); g.fill();
    g.restore();
  }
  g.fillStyle = '#7aff2a';
  for (const m of NK.mut) if (m.st === 'roam' || m.st === 'chase') g.fillRect(m.x - 5, m.z - 5, 10, 10);
}
function drawNukeRim(g, cx, cy, R, k) {
  if (!NK.active) return;
  const p = player, ch = Math.cos(p.h), sh = Math.sin(p.h), a = -ch * k, b = -sh * k, cc = sh * k, d = -ch * k;
  const dx = NK.site.site.x - p.x, dz = NK.site.site.z - p.z, sx = cx + a * dx + cc * dz, sy = cy + b * dx + d * dz, r = Math.hypot(sx - cx, sy - cy);
  if (r < R - 12) return;
  const ux = (sx - cx) / r, uy = (sy - cy) / r;
  if (Math.floor(performance.now() / 200) % 2) { g.save(); g.translate(cx + ux * (R - 11), cy + uy * (R - 11)); g.fillStyle = '#ffe020'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fill(); g.restore(); }
}

// ---------------------------------------------------------------- sound
AudioSys.mutant = function (v = .5, death = false) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, dur = death ? .8 : rand(.35, .6);
  const o = c.createOscillator(); o.type = 'sawtooth';
  const f0 = death ? 260 : rand(140, 220); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (death ? .3 : 1.6), t + dur);
  const am = c.createOscillator(); am.frequency.value = rand(25, 40); const ag = this.gain(.6); am.connect(ag);
  const g = this.gain(.5); ag.connect(g.gain);
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3;
  const out = this.gain(0); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.22 * v, t + .03); out.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(f).connect(out).connect(this.master); o.start(t); am.start(t); o.stop(t + dur + .05); am.stop(t + dur + .05);
};
