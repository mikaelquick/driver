'use strict';
/* =====================================================================
   UFO  —  upgrade: press F and the vehicle's own mesh morphs, vertex by
   vertex, into a flying saucer (keeping its colours) with a glass dome
   ===================================================================== */
const UFO_DUR = .95;
const _uv = new THREE.Vector3(), _um = new THREE.Matrix4(), _umi = new THREE.Matrix4();

function prepUfo(p) {
  const o = p.obj;
  if (o.ufo) return o.ufo;
  o.tilt.updateMatrix();
  const meshes = [], hide = [];
  for (const ch of o.root.children) if (ch !== o.tilt) hide.push(ch);
  for (const ch of o.tilt.children) {
    if (PU.gun && ch === PU.gun.root) continue;
    if (ch.isMesh && !ch.isInstancedMesh && ch.geometry.attributes.color && !ch.geometry.index) meshes.push(ch);
    else hide.push(ch);
  }
  // bounds in tilt space
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const m of meshes) {
    m.updateMatrix(); const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      _uv.fromBufferAttribute(pa, i).applyMatrix4(m.matrix);
      x0 = Math.min(x0, _uv.x); x1 = Math.max(x1, _uv.x); y0 = Math.min(y0, _uv.y); y1 = Math.max(y1, _uv.y); z0 = Math.min(z0, _uv.z); z1 = Math.max(z1, _uv.z);
    }
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = Math.max(.3, (x1 - x0) / 2), hl = Math.max(.3, (z1 - z0) / 2), hy = Math.max(.2, y1 - y0);
  const R = clamp(Math.max(hw, hl) * 1.05, 2.4, 3.8), rimY = 1.45;
  const up = s => .16 + .58 * (1 - s * s), lo = s => .16 + .42 * (1 - s * s);
  const data = meshes.map(m => {
    const pa = m.geometry.attributes.position, orig = pa.array.slice(), on = m.geometry.attributes.normal.array.slice(), tgt = new Float32Array(orig.length);
    _umi.copy(m.matrix).invert();
    for (let i = 0; i < pa.count; i++) {
      _uv.set(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]).applyMatrix4(m.matrix);
      const nx = (_uv.x - cx) / hw, nz = (_uv.z - cz) / hl, s = Math.min(1, Math.hypot(nx, nz) / 1.12), a = Math.atan2(nx, nz);
      const f = (_uv.y - y0) / hy, r = R * (.12 + .88 * s);
      const y = f >= .5 ? rimY + (f - .5) * 2 * up(s) : rimY - (.5 - f) * 2 * lo(s);
      _uv.set(Math.sin(a) * r, y, Math.cos(a) * r).applyMatrix4(_umi);
      tgt[i * 3] = _uv.x; tgt[i * 3 + 1] = _uv.y; tgt[i * 3 + 2] = _uv.z;
    }
    return { m, orig, on, tgt };
  });
  // extras: glass dome, rotating rim lights, belly glow
  const extra = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R * .42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#bfefff', transparent: true, opacity: .42, emissive: '#1a3a48', depthWrite: false }));
  dome.position.y = rimY + .42; extra.add(dome);
  const seat = []; boxPart(seat, R * .5, .08, R * .5, 0, rimY + .44, 0, '#202428'); boxPart(seat, .12, .5, .12, 0, rimY + .7, 0, '#55595f');
  boxPart(seat, .5, .1, .3, 0, rimY + .98, .05, '#1a1a1e');
  extra.add(new THREE.Mesh(merge(seat), M.vc));
  const ring = new THREE.Group(), RL = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; boxPart(RL, .26, .16, .26, Math.sin(a) * R * 1.01, rimY, Math.cos(a) * R * 1.01, i % 2 ? '#30e8ff' : '#ff3fa4'); }
  ring.add(new THREE.Mesh(merge(RL), M.glow)); extra.add(ring);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(R * .32, R * .22, .12, 14), new THREE.MeshBasicMaterial({ color: '#8affff' }));
  belly.position.y = rimY - .62; extra.add(belly);
  extra.visible = false; o.tilt.add(extra);
  o.ufo = { data, hide, extra, ring, dome, R, rimY, belly };
  return o.ufo;
}
function applyUfoMorph(U, t) {
  const e = t * t * (3 - 2 * t);
  if (U.lastE === e) return; U.lastE = e;
  for (const d of U.data) {
    const pa = d.m.geometry.attributes.position, a = pa.array;
    if (e <= 0) { a.set(d.orig); d.m.geometry.attributes.normal.array.set(d.on); d.m.geometry.attributes.normal.needsUpdate = true; }
    else {
      for (let i = 0; i < a.length; i++) a[i] = d.orig[i] + (d.tgt[i] - d.orig[i]) * e;
      d.m.geometry.computeVertexNormals();
    }
    pa.needsUpdate = true; d.m.geometry.computeBoundingSphere();
  }
  U.extra.visible = e > .02; U.extra.scale.setScalar(Math.max(.001, e));
  for (const h of U.hide) h.visible = e < .5;
}

function hasUfo() { return (PU.lvl.ufo || 0) > 0; }
function toggleUfo() {
  const p = player;
  if (screen !== 'play' || !p || !hasUfo() || PU.choosing || wreckT > 0) return;
  if (!p.ufo) {
    const U = prepUfo(p);
    p.ufo = { st: 'in', t: 0, U, vy: 0 };
    p.vy = 0;
    if (p.spider) SPD.rope3.visible = false;
    document.body.classList.add('flying'); document.body.classList.remove('spider');
    $('tUp').textContent = 'UPP';
    if (AudioSys.ctx) { AudioSys.morph(true); if (!PU.ufoSnd) PU.ufoSnd = AudioSys.makeUfo(); }
    showMsg('TRANSFORMERAR!', 1.2, '#30e8ff');
  } else if (p.ufo.st === 'on') {
    if (!p.air && !p.spider) { // cars must touch down first
      const floor = ufoFloor(p.x, p.z, p.y);
      if (p.y - floor > .5) { p.ufo.st = 'land'; showMsg('LANDAR...', 1, '#30e8ff'); return; }
    }
    p.ufo.st = 'out'; if (AudioSys.ctx) AudioSys.morph(false);
  } else if (p.ufo.st === 'land') p.ufo.st = 'on';
}
function ufoFloor(x, z, y) {
  let g = groundH(x, z); if (x > WATER_X) g = Math.max(g, 0);
  return Math.max(g, spSupport(x, z, y));
}
function updateUfo(p, inp, dt) {
  const u = p.ufo;
  const floor = ufoFloor(p.x, p.z, p.y);
  if (u.st === 'in' || u.st === 'out') {
    u.t += (u.st === 'in' ? 1 : -1) * dt / UFO_DUR;
    p.vx *= Math.exp(-3 * dt); p.vz *= Math.exp(-3 * dt);
    if (u.st === 'in') p.y += (Math.max(p.y, floor + 1.5) - p.y) * Math.min(1, dt * 2);
    else p.y += (floor - p.y) * Math.min(1, dt * (p.air || p.spider ? 0 : 3));
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (u.st === 'in' && u.t >= 1) { u.t = 1; u.st = 'on'; showMsg('RYMDSKEPP!', 1.6, '#30e8ff'); }
    if (u.st === 'out' && u.t <= 0) { endUfo(p); return; }
  } else {
    const auto = u.st === 'land';
    p.h += inp.steer * 2.1 * dt;
    const fx = Math.sin(p.h), fz = Math.cos(p.h);
    const fwd = auto ? 0 : (inp.thr ? 1 : 0) - (inp.brk ? .6 : 0);
    const k = Math.min(1, dt * (fwd ? 1.1 : .7));
    p.vx += (fx * fwd * 75 - p.vx) * k; p.vz += (fz * fwd * 75 - p.vz) * k;
    const lift = auto ? -1 : (inp.up ? 1 : 0) - (inp.dn ? 1 : 0);
    u.vy += (lift * 18 - u.vy) * Math.min(1, dt * 3);
    p.x += p.vx * dt; p.z += p.vz * dt; p.y += u.vy * dt + Math.sin(stats.time * 2.2) * .004;
    p.y = Math.min(p.y, 330);
    const fl = ufoFloor(p.x, p.z, p.y);
    if (p.y < fl) { p.y = fl; u.vy = Math.max(0, u.vy); if (auto) { u.st = 'out'; if (AudioSys.ctx) AudioSys.morph(false); } }
    const res = pushCircle(p.x, p.z, u.U.R * .9, p.y + .6);
    if (res.hit) {
      const vn = p.vx * res.nx + p.vz * res.nz;
      if (vn < 0) { const imp = -vn; p.vx -= res.nx * vn * 1.4; p.vz -= res.nz * vn * 1.4; if (imp > 6) hurtPlayer(imp * .4, 1); }
      p.x = res.x; p.z = res.z;
    }
  }
  p.x = clamp(p.x, WX0 + 4, WATER_X + 676); p.z = clamp(p.z, WZ0 + 4, WZ1 - 4);
  p.vf = Math.hypot(p.vx, p.vz); p.wmode = 'air'; p.rpm = 900 + p.vf * 60; p.load = 0;
  if (p.spider) { SPD.pos.set(p.x, p.y + SP_BH, p.z); }
}
function endUfo(p) {
  const U = p.ufo.U;
  applyUfoMorph(U, 0);
  p.obj.tilt.rotation.set(0, 0, 0); p.obj.tilt.position.set(0, 0, 0);
  p.ufo = null;
  document.body.classList.toggle('flying', !!p.air); document.body.classList.toggle('spider', !!p.spider);
  $('tUp').textContent = p.spider ? 'HOPP' : 'UPP';
  if (PU.ufoSnd) PU.ufoSnd.setVol(0);
  if (p.spider) { p.obj.root.position.set(0, 0, 0); p.obj.root.rotation.set(0, 0, 0); const S = SPD; S.pos.set(p.x, p.y + SP_BH, p.z); S.vel.set(p.vx, 0, p.vz); S.mode = 'air'; S.wall = null; S.snap = true; S.h = p.h; p.obj.tilt.position.copy(S.pos); }
  else if (p.air) { p.vy = 0; if (p.air === 'heli') p.rotor = 1; else { p.spd = Math.max(Math.hypot(p.vx, p.vz), 45); p.thr = .7; } }
  else { p.vx = p.vz = 0; p.vf = 0; p.wmode = 'land'; }
  if (PU.gun && PU.gun.owner === p) { const m = gunMount(p); PU.gun.root.position.set(m[1], m[2], m[3]); PU.gun.root.rotation.z = 0; }
  showMsg('TILLBAKA!', 1.2, '#30e8ff');
}
function updateUfoVisual(p, dt) {
  const u = p.ufo, U = u.U, o = p.obj;
  applyUfoMorph(U, clamp(u.t, 0, 1));
  const tr = u.st === 'in' || u.st === 'out';
  o.root.position.set(p.x, p.y, p.z);
  o.root.rotation.set(0, p.h, 0);
  // the morph spins the hull a little while it reshapes
  const e = clamp(u.t, 0, 1);
  o.tilt.rotation.y = tr ? Math.sin(e * Math.PI) * 2.2 : 0;
  const fx = Math.sin(p.h), fz = Math.cos(p.h), fsp = p.vx * fx + p.vz * fz, lsp = p.vx * -fz + p.vz * fx;
  u.lean = (u.lean || 0) + (clamp(fsp / 75, -1, 1) * .22 - (u.lean || 0)) * Math.min(1, dt * 3);
  u.bank = (u.bank || 0) + (clamp(-lsp / 75, -1, 1) * .3 + (keys.KeyA || touch.steer > 0 ? -.12 : keys.KeyD || touch.steer < 0 ? .12 : 0) * e - (u.bank || 0)) * Math.min(1, dt * 3);
  o.tilt.rotation.x = u.lean * e; o.tilt.rotation.z = u.bank * e;
  o.tilt.position.set(0, Math.sin(stats.time * 2.2) * .08 * e, 0);
  U.ring.rotation.y += dt * 3;
  U.belly.material.color.setHSL(.5 + Math.sin(stats.time * 3) * .05, 1, .6 + Math.sin(stats.time * 6) * .15);
  // gun hangs under the belly as a turret while in saucer form
  if (PU.gun && PU.gun.owner === p) {
    const m = gunMount(p), g = PU.gun.root;
    g.position.set(lerp(m[1], 0, e), lerp(m[2], U.rimY - .6, e), lerp(m[3], 0, e));
    g.rotation.z = e > .5 ? Math.PI : 0;
  }
  if (tr && Math.random() < dt * 40) spawnSpark(p.x + rand(-U.R, U.R), p.y + U.rimY + rand(-.5, 1), p.z + rand(-U.R, U.R), 4);
  if (PU.ufoSnd) PU.ufoSnd.update(p.vf, e);
}

// ---------------------------------------------------------------- sounds
AudioSys.makeUfo = function () {
  const c = this.ctx, out = this.gain(0); out.connect(this.master);
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 220;
  const vib = c.createOscillator(); vib.frequency.value = 6; const vg = this.gain(14); vib.connect(vg).connect(o.frequency);
  const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 330; const g2 = this.gain(.3); o2.connect(g2).connect(out);
  o.connect(out); [o, vib, o2].forEach(x => x.start());
  return {
    update(sp, e) { const t = c.currentTime; o.frequency.setTargetAtTime(200 + sp * 4, t, .1); o2.frequency.setTargetAtTime(300 + sp * 6, t, .1); vib.frequency.setTargetAtTime(5 + sp * .1, t, .1); out.gain.setTargetAtTime(.07 * e, t, .1); },
    setVol(v) { out.gain.setTargetAtTime(v, c.currentTime, .05); },
  };
};
AudioSys.morph = function (on) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, o = c.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(on ? 120 : 900, t); o.frequency.exponentialRampToValueAtTime(on ? 900 : 120, t + UFO_DUR);
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
  const g = this.gain(0); g.gain.linearRampToValueAtTime(.12, t + .1); g.gain.linearRampToValueAtTime(0, t + UFO_DUR);
  o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + UFO_DUR + .05);
  for (let i = 0; i < 6; i++) { const b = c.createOscillator(); b.type = 'square'; b.frequency.value = (on ? 400 : 1200) * Math.pow(on ? 1.25 : .8, i); const bg = this.gain(0); bg.gain.setValueAtTime(.05, t + i * .13); bg.gain.exponentialRampToValueAtTime(.001, t + i * .13 + .1); b.connect(bg).connect(this.master); b.start(t + i * .13); b.stop(t + i * .13 + .12); }
};
