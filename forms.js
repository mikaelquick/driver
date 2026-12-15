'use strict';
/* =====================================================================
   FORMS  —  transformation upgrades on F (one per round): the vehicle's
   own mesh morphs vertex by vertex into a new shape, keeping its colours
     ufo  : flying saucer with a glass dome
     tank : heavy tank with tracks, turret and a cannon (SPACE fires)
     spider: giant spider body + 8 IK legs (spider.js does the moving)
     robot : walking transformer — the car stands up on end and becomes the
             chest (hood/roof facing forward), with legs, arms and a head
   ===================================================================== */
const FORM_DUR = .95;
const _uv = new THREE.Vector3(), _umi = new THREE.Matrix4();
const isUfo = p => !!(p.form && p.form.kind === 'ufo');
const isTank = p => !!(p.form && p.form.kind === 'tank');
const isRobot = p => !!(p.form && p.form.kind === 'robot');

// ---------------------------------------------------------------- shape mappers (tilt space)
function ufoShape(B) {
  const R = clamp(Math.max(B.hw, B.hl) * 1.05, 2.4, 3.8), rimY = 1.45;
  const up = s => .16 + .58 * (1 - s * s), lo = s => .16 + .42 * (1 - s * s);
  return {
    R, rimY,
    map(nx, nz, f, out) {
      const s = Math.min(1, Math.hypot(nx, nz) / 1.12), a = Math.atan2(nx, nz), r = R * (.12 + .88 * s);
      const y = f >= .5 ? rimY + (f - .5) * 2 * up(s) : rimY - (.5 - f) * 2 * lo(s);
      return out.set(Math.sin(a) * r, y, Math.cos(a) * r);
    },
  };
}
function tankShape(B) {
  const TW = clamp(B.hw * 1.3, 1.55, 2.1), TL = clamp(B.hl * 1.2, 3.0, 3.9);
  const hy0 = .62, hy1 = 1.5, ty1 = 2.35, tz = -.35;
  return {
    TW, TL, hy1, ty1, tz, R: Math.max(TW, TL),
    map(nx, nz, f, out) {
      const cx = clamp(nx, -1, 1), cz = clamp(nz, -1, 1);
      if (f < .62) { // hull with a sloped glacis at the front
        const k = f / .62, y = hy0 + k * (hy1 - hy0), front = cz > .55 ? (cz - .55) / .45 : 0;
        return out.set(cx * TW * .78, y - front * k * .35, cz * TL * (1 - k * front * .08));
      }
      const k = (f - .62) / .38; // turret
      return out.set(cx * TW * (.6 - k * .08), hy1 + k * (ty1 - hy1), tz + cz * TL * (.44 - k * .06));
    },
  };
}

// ---------------------------------------------------------------- extras
function ufoExtras(S, extra) {
  const { R, rimY } = S;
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
  return { ring, belly, gunPos: [0, rimY - .6, 0], gunFlip: true };
}
function tankExtras(S, extra) {
  const { TW, TL, hy1, ty1, tz } = S, P = [], dark = '#202224', track = '#2c2d2a', wheel = '#4a4d48';
  for (const s of [-1, 1]) {
    const x = s * (TW * .78 + .32);
    boxPart(P, .62, .78, TL * 2.02, x, .48, 0, track);                 // track belt
    boxPart(P, .66, .12, TL * 1.7, x, .92, 0, dark);                     // fender
    for (let i = 0; i < 6; i++) { const z = -TL * .82 + i * TL * .328; const w = new THREE.CylinderGeometry(.3, .3, .66, 10); w.rotateZ(Math.PI / 2); w.translate(x, .38, z); P.push({ g: w, c: wheel }); }
    for (let i = 0; i < 16; i++) boxPart(P, .7, .06, .14, x, .1, -TL + i * TL * .133, '#151615');   // treads
  }
  boxPart(P, .5, .14, .5, .35, ty1 + .07, tz - .3, dark);              // hatch
  boxPart(P, .04, 1.3, .04, -TW * .45, ty1 + .65, tz - TL * .35, '#111'); // antenna
  boxPart(P, TW * 1.1, .3, .4, 0, hy1 - .1, -TL + .2, dark);           // rear grille
  extra.add(new THREE.Mesh(merge(P), M.vc));
  const barrel = new THREE.Group(); barrel.position.set(0, hy1 + (ty1 - hy1) * .5, tz + TL * .4);
  const BP = []; const bg = new THREE.CylinderGeometry(.13, .16, TL * 1.15, 10); bg.rotateX(Math.PI / 2); bg.translate(0, 0, TL * .575); BP.push({ g: bg, c: '#2a2c2a' });
  boxPart(BP, .4, .3, .45, 0, 0, TL * 1.15, '#1a1b1a'); boxPart(BP, .42, .42, .6, 0, 0, .1, dark);
  barrel.add(new THREE.Mesh(merge(BP), M.vc));
  const flash = new THREE.Mesh(new THREE.BoxGeometry(.9, .9, 1.2), new THREE.MeshBasicMaterial({ color: '#ffd070', transparent: true, opacity: .95 }));
  flash.position.z = TL * 1.15 + .8; flash.visible = false; barrel.add(flash);
  const tip = new THREE.Object3D(); tip.position.z = TL * 1.15 + .4; barrel.add(tip);
  extra.add(barrel);
  return { barrel, flash, tip, gunPos: [.0, ty1 + .02, tz - TL * .25], gunFlip: false };
}
function spiderShape(B) {
  return {
    R: 2.6,
    map(nx, nz, f, out) {
      const front = nz > .2, d = Math.hypot(nx, f * 2 - 1, front ? (nz - .2) / .8 : (nz + 1) / 1.2 * 2 - 1) || 1;
      const ux = nx / d, uy = (f * 2 - 1) / d, uz = (front ? (nz - .2) / .8 : (nz + 1) / 1.2 * 2 - 1) / d;
      if (front) return out.set(ux * .62, .08 + uy * .4, .42 + uz * .72);   // cephalothorax
      return out.set(ux * 1.08, .42 + uy * .86, -1.42 + uz * 1.32);          // abdomen
    },
  };
}
function spiderExtras(S, extra) {
  const P = [], G = [], darker = '#150d08';
  boxPart(P, .2, .42, .22, .14, -.18, 1.12, darker, .3); boxPart(P, .2, .42, .22, -.14, -.18, 1.12, darker, .3);   // chelicerae
  boxPart(P, .07, .25, .07, .14, -.46, 1.24, '#e6d2a0', .6); boxPart(P, .07, .25, .07, -.14, -.46, 1.24, '#e6d2a0', .6); // fangs
  for (const s of [-1, 1]) { boxPart(P, .12, .12, .62, s * .3, -.05, 1.25, '#24170f', .5, s * .3); }
  boxPart(P, .24, .18, .3, 0, .1, -2.75, '#3a2a1c', .5);                                                            // spinnerets
  for (const [x, y, z, s] of [[.13, .4, .98, .13], [-.13, .4, .98, .13], [.3, .35, .9, .09], [-.3, .35, .9, .09], [.07, .52, .78, .07], [-.07, .52, .78, .07], [.36, .44, .68, .07], [-.36, .44, .68, .07]])
    boxPart(G, s, s, s * .6, x, y, z, '#ff2a1a');
  extra.add(new THREE.Mesh(merge(P), M.vc)); extra.add(new THREE.Mesh(merge(G), M.glow));
  return { gunPos: [0, .52, .3], gunFlip: false };
}
// transformer: the car body stands on its tail and becomes the chest
function robotShape(B) {
  const CW = clamp(B.hw * 1.05, 1.0, 1.35), y0 = 2.6, y1 = 4.4, D = .55;
  return {
    R: 2.6, CW, y1, hipY: 2.4, shY: 4.1,
    map(nx, nz, f, out) {
      const t = (clamp(nz, -1, 1) + 1) / 2;   // rear of the car = waist, front = top of the chest
      return out.set(clamp(nx, -1.1, 1.1) * CW * (.78 + .22 * t), y0 + t * (y1 - y0), (f - .5) * 2 * D * (.8 + .2 * t));
    },
  };
}
function robotExtras(S, extra) {
  const { CW, y1, hipY, shY } = S, col = (player && player.color) || '#c0c4c8', dark = '#2a2c30', steel = '#8a9098', tire = '#141414';
  const part = (P, mat) => { const m = new THREE.Mesh(merge(P), mat); if (SHADOWS) m.castShadow = true; return m; };
  // pelvis
  const PV = []; boxPart(PV, CW * 1.5, .55, .8, 0, hipY + .05, 0, dark); boxPart(PV, CW * .8, .3, .86, 0, hipY + .3, 0, steel);
  extra.add(part(PV, M.vc));
  // legs: hip pivot -> thigh, knee pivot -> shin with a car wheel + foot
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * .58, hipY, 0); extra.add(hip);
    const T = []; boxPart(T, .66, 1.2, .74, 0, -.6, 0, col); boxPart(T, .4, .3, .5, 0, -.05, 0, dark);
    hip.add(part(T, M.vc));
    const knee = new THREE.Group(); knee.position.y = -1.2; hip.add(knee);
    const K = []; boxPart(K, .7, 1.0, .8, 0, -.5, 0, steel); boxPart(K, .5, .3, .2, 0, -.1, .45, dark);
    boxPart(K, .78, .26, 1.15, 0, -1.07, .15, dark); boxPart(K, .6, .14, .4, 0, -.9, .55, col);
    const w = new THREE.CylinderGeometry(.4, .4, .3, 12); w.rotateZ(Math.PI / 2); w.translate(s * .5, -.42, -.1); K.push({ g: w, c: tire });
    const hub = new THREE.CylinderGeometry(.18, .18, .32, 8); hub.rotateZ(Math.PI / 2); hub.translate(s * .52, -.42, -.1); K.push({ g: hub, c: '#b8bcc0' });
    knee.add(part(K, M.vc));
    legs.push({ hip, knee, s });
  }
  // arms: shoulder pivot -> upper arm, elbow pivot -> forearm + fist
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * (CW + .38), shY, 0); extra.add(sh);
    const A = []; boxPart(A, .78, .55, .9, s * .05, .1, 0, col); boxPart(A, .42, 1.0, .46, 0, -.6, 0, dark);
    sh.add(part(A, M.vc));
    const el = new THREE.Group(); el.position.y = -1.1; sh.add(el);
    const F = []; boxPart(F, .52, .95, .58, 0, -.45, 0, col); boxPart(F, .48, .42, .5, 0, -1.08, .02, steel);
    const w = new THREE.CylinderGeometry(.3, .3, .2, 10); w.rotateZ(Math.PI / 2); w.translate(s * .34, -.35, 0); F.push({ g: w, c: tire });
    el.add(part(F, M.vc));
    arms.push({ sh, el, s });
  }
  // head with a glowing visor
  const head = new THREE.Group(); head.position.set(0, y1 + .05, -.05); extra.add(head);
  const H = []; boxPart(H, .3, .2, .3, 0, .08, 0, dark); boxPart(H, .66, .62, .62, 0, .45, 0, steel);
  boxPart(H, .16, .36, .5, 0, .86, 0, col); boxPart(H, .1, .5, .2, .38, .6, -.05, col); boxPart(H, .1, .5, .2, -.38, .6, -.05, col);
  boxPart(H, .05, .4, .05, .3, 1.0, -.15, '#111'); boxPart(H, .05, .4, .05, -.3, 1.0, -.15, '#111');
  head.add(part(H, M.vc));
  const G = []; boxPart(G, .54, .13, .06, 0, .52, .32, '#30e8ff');
  head.add(new THREE.Mesh(merge(G), M.glow));
  return { legs, arms, head, ph: 0, gunPos: [CW + .4, shY + .42, -.05], gunFlip: false };
}
const FORMS = {
  ufo: { shape: ufoShape, extras: ufoExtras, name: 'RYMDSKEPP', col: '#30e8ff' },
  tank: { shape: tankShape, extras: tankExtras, name: 'TANK', col: '#9adf5a' },
  spider: { shape: spiderShape, extras: spiderExtras, name: 'SPINDEL', col: '#ff3b3b' },
  robot: { shape: robotShape, extras: robotExtras, name: 'TRANSFORMER', col: '#ffb02a' },
};

// ---------------------------------------------------------------- morph setup
function prepForm(p, kind) {
  const o = p.obj;
  o.forms = o.forms || {};
  if (o.forms[kind]) return o.forms[kind];
  o.tilt.updateMatrix();
  const meshes = [], hide = [];
  for (const ch of o.root.children) if (ch !== o.tilt && !ch.userData.formExtra) hide.push(ch);
  for (const ch of o.tilt.children) {
    if (PU.gun && ch === PU.gun.root) continue;
    if (ch.userData.formExtra) continue;
    if (ch.isMesh && !ch.isInstancedMesh && ch.geometry.attributes.color && !ch.geometry.index) meshes.push(ch);
    else hide.push(ch);
  }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const m of meshes) {
    m.updateMatrix(); const arr = m.userData.origPos || m.geometry.attributes.position.array;
    for (let i = 0; i < arr.length / 3; i++) {
      _uv.set(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]).applyMatrix4(m.matrix);
      x0 = Math.min(x0, _uv.x); x1 = Math.max(x1, _uv.x); y0 = Math.min(y0, _uv.y); y1 = Math.max(y1, _uv.y); z0 = Math.min(z0, _uv.z); z1 = Math.max(z1, _uv.z);
    }
  }
  const B = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hw: Math.max(.3, (x1 - x0) / 2), hl: Math.max(.3, (z1 - z0) / 2), y0, hy: Math.max(.2, y1 - y0) };
  const S = FORMS[kind].shape(B);
  const data = meshes.map(m => {
    const pa = m.geometry.attributes.position;
    const orig = m.userData.origPos || (m.userData.origPos = pa.array.slice());
    const on = m.userData.origNor || (m.userData.origNor = m.geometry.attributes.normal.array.slice());
    const tgt = new Float32Array(orig.length);
    _umi.copy(m.matrix).invert();
    for (let i = 0; i < pa.count; i++) {
      _uv.set(orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]).applyMatrix4(m.matrix);
      S.map((_uv.x - B.cx) / B.hw, (_uv.z - B.cz) / B.hl, (_uv.y - B.y0) / B.hy, _uv).applyMatrix4(_umi);
      tgt[i * 3] = _uv.x; tgt[i * 3 + 1] = _uv.y; tgt[i * 3 + 2] = _uv.z;
    }
    return { m, orig, on, tgt };
  });
  const extra = new THREE.Group(); extra.userData.formExtra = true; extra.visible = false; o.tilt.add(extra);
  const X = FORMS[kind].extras(S, extra);
  o.forms[kind] = { kind, data, hide, extra, S, ...X, R: S.R, lastE: -1 };
  if (kind === 'spider') Object.assign(o.forms[kind], buildSpiderLegs(o.root, p.color || '#c8651c'));
  return o.forms[kind];
}
function applyMorph(U, t) {
  const e = t * t * (3 - 2 * t);
  if (U.lastE === e) return; U.lastE = e;
  for (const d of U.data) {
    const pa = d.m.geometry.attributes.position, a = pa.array;
    if (e <= 0) { a.set(d.orig); d.m.geometry.attributes.normal.array.set(d.on); d.m.geometry.attributes.normal.needsUpdate = true; }
    else { for (let i = 0; i < a.length; i++) a[i] = d.orig[i] + (d.tgt[i] - d.orig[i]) * e; d.m.geometry.computeVertexNormals(); }
    pa.needsUpdate = true; d.m.geometry.computeBoundingSphere();
  }
  U.extra.visible = e > .02; U.extra.scale.setScalar(Math.max(.001, e));
  for (const h of U.hide) h.visible = e < .5;
}

// ---------------------------------------------------------------- toggle
const FORM_KEYS = { ufo: 'F', tank: 'C', spider: 'X', robot: 'Q' };
function formUI(kind) {
  const b = document.body.classList;
  b.toggle('flying', kind === 'ufo' || (!kind && !!player.air)); b.toggle('tankForm', kind === 'tank' || kind === 'robot'); b.toggle('spider', kind === 'spider' && player.spider);
  $('tUp').textContent = kind === 'tank' ? 'ELD' : kind === 'robot' || player.spider ? 'HOPP' : 'UPP';
}
function formSound(kind) {
  if (!AudioSys.ctx) return;
  if (kind === 'ufo' && !PU.ufoSnd) PU.ufoSnd = AudioSys.makeUfo();
  if (kind === 'tank' && player.air && !PU.tankSnd) PU.tankSnd = AudioSys.makeEngine(8, 1);   // cars use their own engine sound
  if (kind !== 'ufo' && PU.ufoSnd) PU.ufoSnd.setVol(0);
  if (kind !== 'tank' && PU.tankSnd) PU.tankSnd.setVol(0);
}
// F = UFO, C = tank, X = spider, Q = transformer. Same key again turns back; another key switches form
// (UFO <-> tank morph straight into each other; the spider goes via the vehicle).
function toggleForm(kind) {
  const p = player;
  if (screen !== 'play' || !p || PU.choosing || wreckT > 0 || !kind || !(PU.lvl[kind] > 0)) return;
  const u = p.form;
  if (!u) return startForm(p, kind);
  if (u.st === 'land') { if (u.kind === kind) u.st = 'on'; else u.next = kind; return; }
  if (u.st !== 'on') return;
  if (u.kind === kind) return leaveForm(p);
  if (u.kind === 'spider' || kind === 'spider') { if (leaveForm(p) !== false) p.form.next = kind; return; }
  if ((kind === 'tank' || kind === 'robot') && p.wmode === 'under') { showMsg('UPP TILL YTAN FÖRST!', 1.4, '#ffe14a'); return; }
  const Ua = u.U, Ub = prepForm(p, kind);
  Object.assign(u, { kind, st: 'swap', t: 0, U: Ub, from: Ua, vy: 0 });
  formUI(kind); formSound(kind);
  if (AudioSys.ctx) AudioSys.morph(true);
  showMsg('TRANSFORMERAR!', 1.2, FORMS[kind].col);
}
function startForm(p, kind) {
  if (p.wmode === 'under' && (kind === 'tank' || kind === 'robot')) { showMsg('UPP TILL YTAN FÖRST!', 1.4, '#ffe14a'); return; }
  const U = prepForm(p, kind);
  p.form = { kind, st: 'in', t: 0, U, vy: 0, L0: p.L, W0: p.W, mass0: p.mass, cd: 0, prevFire: true };
  p.vy = 0;
  formUI(kind); formSound(kind);
  if (AudioSys.ctx) AudioSys.morph(true);
  showMsg('TRANSFORMERAR!', 1.2, FORMS[kind].col);
}
function leaveForm(p) {
  const u = p.form;
  if (u.kind === 'spider') {
    if (!p.air && SPD.mode !== 'ground') { showMsg(SPD.mode === 'wall' ? 'KLIV NER FRÅN VÄGGEN FÖRST!' : 'LANDA FÖRST!', 1.4, '#ffe14a'); return false; }
    if (!p.air && p.y - Math.max(0, groundH(p.x, p.z)) > 1.5) { showMsg('KLÄTTRA NER TILL GATAN FÖRST!', 1.6, '#ffe14a'); return false; }
    spiderOff(p, u.U);
  }
  if (u.kind === 'ufo' && !p.air && p.y - ufoFloor(p.x, p.z, p.y) > .5) { u.st = 'land'; showMsg('LANDAR...', 1, '#30e8ff'); return true; }
  u.st = 'out'; if (AudioSys.ctx) AudioSys.morph(false);
  return true;
}
function applySwap(Ua, Ub, t) {
  const e = t * t * (3 - 2 * t);
  for (let i = 0; i < Ub.data.length; i++) {
    const a = Ua.data[i].tgt, b = Ub.data[i].tgt, d = Ub.data[i], arr = d.m.geometry.attributes.position.array;
    for (let k = 0; k < arr.length; k++) arr[k] = a[k] + (b[k] - a[k]) * e;
    d.m.geometry.attributes.position.needsUpdate = true; d.m.geometry.computeVertexNormals(); d.m.geometry.computeBoundingSphere();
  }
  Ua.extra.visible = e < .98; Ua.extra.scale.setScalar(Math.max(.001, 1 - e));
  Ub.extra.visible = e > .02; Ub.extra.scale.setScalar(Math.max(.001, e));
  Ua.lastE = Ub.lastE = -1;
}
// the saucer can also dive: over the sea its floor is the sea bed instead of the surface
function ufoFloor(x, z, y) {
  if (x > WATER_X) { const g = groundH(x, z); if (g < -.6) return g + .4; }
  return formFloor(x, z, y);
}
function formFloor(x, z, y) {
  let g = groundH(x, z); if (x > WATER_X) g = Math.max(g, 0);
  return Math.max(g, spSupport(x, z, y));
}

// ---------------------------------------------------------------- physics
function updateForm(p, inp, dt) {
  const u = p.form, floor = (p.form.kind === 'ufo' ? ufoFloor : formFloor)(p.x, p.z, p.y), tank = u.kind === 'tank' || u.kind === 'spider' || u.kind === 'robot';
  if (u.kind === 'spider' && u.st === 'on') { updateSpider(p, inp, dt); return; }
  if (u.st === 'swap') {
    u.t += dt / FORM_DUR;
    p.vx *= Math.exp(-3 * dt); p.vz *= Math.exp(-3 * dt); p.x += p.vx * dt; p.z += p.vz * dt;
    if (u.kind === 'tank' || u.kind === 'robot') { if (p.y > floor + .05) { u.vy -= 25 * dt; p.y = Math.max(floor, p.y + u.vy * dt); } else { p.y = floor; u.vy = 0; } }
    else p.y += (Math.max(p.y, floor + 1.5) - p.y) * Math.min(1, dt * 2);
    if (u.t >= 1) {
      u.t = 1; u.st = 'on'; u.from.extra.visible = false; u.from = null; u.vy = 0;
      if (u.kind === 'tank') { p.L = u.U.S.TL * 2; p.W = u.U.S.TW * 2 + .6; p.mass = 8; p.vf = 0; } else if (u.kind === 'robot') robotDims(p); else { p.L = u.L0; p.W = u.W0; p.mass = u.mass0; }
      showMsg(FORMS[u.kind].name + '!', 1.6, FORMS[u.kind].col);
    }
    p.wmode = u.kind === 'ufo' ? 'air' : (p.y - floor > 1.2 ? 'air' : 'land'); p.vf = Math.hypot(p.vx, p.vz); p.load = 0;
    return;
  }
  if (u.st === 'in' || u.st === 'out') {
    u.t += (u.st === 'in' ? 1 : -1) * dt / FORM_DUR;
    p.vx *= Math.exp(-3 * dt); p.vz *= Math.exp(-3 * dt);
    if (tank || u.st === 'out') { // settle onto the ground
      if (p.y > floor + .05 && (tank || !p.air)) { u.vy -= 25 * dt; p.y = Math.max(floor, p.y + u.vy * dt); } else { p.y = floor; u.vy = 0; }
    } else p.y += (Math.max(p.y, floor + 1.5) - p.y) * Math.min(1, dt * 2);
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (u.st === 'in' && u.t >= 1) {
      u.t = 1; u.st = 'on'; showMsg(FORMS[u.kind].name + '!', 1.6, FORMS[u.kind].col);
      if (u.kind === 'tank') { p.L = u.U.S.TL * 2; p.W = u.U.S.TW * 2 + .6; p.mass = 8; p.vf = 0; }
      if (u.kind === 'robot') robotDims(p);
      if (u.kind === 'spider') { spiderOn(p, u.U); if (PU.gun && PU.gun.owner === p) PU.gun.root.position.set(...u.U.gunPos); return; }
    }
    if (u.st === 'out' && u.t <= 0) { endForm(p); return; }
    p.vf = Math.hypot(p.vx, p.vz);
  } else if (u.kind === 'tank') updateTank(p, inp, dt, floor);
  else if (u.kind === 'robot') updateRobot(p, inp, dt, floor);
  else updateUfo(p, inp, dt);
  p.x = clamp(p.x, WX0 + 4, WATER_X + 676); p.z = clamp(p.z, WZ0 + 4, WZ1 - 4);
  if (u.kind === 'ufo' || (u.kind === 'spider' && u.st !== 'on')) { p.vf = Math.hypot(p.vx, p.vz); p.wmode = u.kind === 'ufo' ? (p.y < -.8 && p.x > WATER_X ? 'under' : 'air') : 'land'; p.rpm = 900 + p.vf * 60; }
  else { // tank: same engine model as the cars — low gear, rpm follows speed, load follows the throttle
    p.wmode = p.y - floor > 1.2 ? 'air' : 'land';
    const idle = p.eng.idle || 900, red = p.eng.red || 6000;
    p.rpm += (idle + Math.min(1, Math.abs(p.vf) / 17) * (red - idle) * .6 - p.rpm) * Math.min(1, dt * 6);
    p.load += ((inp.thr || inp.brk ? .9 : .12) - p.load) * Math.min(1, dt * 6);
    return;
  }
  p.load = 0;
}
function updateUfo(p, inp, dt) {
  const u = p.form, auto = u.st === 'land';
  p.h += inp.steer * 2.1 * dt;
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  const wet = p.y < -.8 && p.x > WATER_X, top = wet ? 40 : 75;   // slower under water
  const fwd = auto ? 0 : (inp.thr ? 1 : 0) - (inp.brk ? .6 : 0);
  const k = Math.min(1, dt * (fwd ? 1.1 : .7));
  p.vx += (fx * fwd * top - p.vx) * k; p.vz += (fz * fwd * top - p.vz) * k;
  const lift = auto ? -1 : (inp.up ? 1 : 0) - (inp.dn ? 1 : 0);
  u.vy += (lift * (wet ? 12 : 18) - u.vy) * Math.min(1, dt * 3);
  const wasWet = u.wet; u.wet = wet;
  if (wasWet !== undefined && wasWet !== wet) { splashBurst(p.x, p.z, 26); if (AudioSys.ctx) AudioSys.splash(.7); }
  if (wet && Math.random() < dt * 20) spawnBubble(p.x + rand(-2, 2), p.y + 1, p.z + rand(-2, 2));
  p.x += p.vx * dt; p.z += p.vz * dt; p.y += u.vy * dt;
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
function updateTank(p, inp, dt, floor) {
  const u = p.form;
  // fall if airborne (e.g. transformed on a roof edge or from the air)
  if (p.y > floor + .05) { u.vy -= 25 * dt; p.y = Math.max(floor, p.y + u.vy * dt); if (p.y === floor && u.vy < -12) { shake = 1; AudioSys.crash(18); } }
  else { p.y += (floor - p.y) * Math.min(1, dt * 12); u.vy = 0; }
  // tank steering: turn on the spot, slow & heavy
  p.h += inp.steer * (1.25 - Math.min(.5, Math.abs(p.vf) / 40)) * dt * (p.vf < -.5 ? -1 : 1);
  const want = inp.thr ? 17 : inp.brk ? -7 : 0;
  p.vf += clamp(want - p.vf, -10 * dt, (want ? 5.5 : 8) * dt);
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  const nx = p.x + fx * p.vf * dt, nz = p.z + fz * p.vf * dt;
  const g = groundH(nx, nz);
  if (nx > WATER_X && g < -.8) { p.vf = 0; if (!u.wetMsg) { showMsg('TANKEN KAN INTE SIMMA!', 1.6, '#ffe14a'); u.wetMsg = true; } }
  else { p.x = nx; p.z = nz; u.wetMsg = false; }
  const res = pushCircle(p.x, p.z, Math.max(p.W, p.L) * .42, p.y + .8);
  if (res.hit) { if (Math.abs(p.vf) > 4) { AudioSys.crash(Math.abs(p.vf)); shake = Math.min(1.2, shake + .3); } p.vf *= .3; p.x = res.x; p.z = res.z; }
  p.vx = fx * p.vf; p.vz = fz * p.vf;
  // cannon on SPACE
  u.cd -= dt;
  const fire = !!(keys.Space || touch.up);
  if (fire && !u.prevFire && u.cd <= 0 && u.st === 'on') fireShell(p);
  u.prevFire = fire;
}
const ROBOT_TOP = 40;   // speed cap (m/s) for the transformer's sprint
function robotDims(p) { p.L = 2.2; p.W = 2.2; p.mass = 5; p.vf = 0; }
// transformer: walks/runs (W/S), turns on the spot (A/D), jumps on SPACE, can't swim
function updateRobot(p, inp, dt, floor) {
  const u = p.form, U = u.U;
  if (p.y > floor + .05 || u.vy > 0) {
    u.vy -= 28 * dt; p.y += u.vy * dt;
    if (p.y <= floor) { if (u.vy < -13) { shake = Math.min(1.2, shake + .6); AudioSys.crash(14); for (let k = 0; k < 6; k++) emitSmoke(p.x + rand(-1.5, 1.5), floor + .3, p.z + rand(-1.5, 1.5), false); } p.y = floor; u.vy = 0; }
  } else { p.y += (floor - p.y) * Math.min(1, dt * 14); u.vy = 0; }
  const grounded = p.y - floor < .1;
  p.h += inp.steer * 2.3 * dt;
  // running builds up: the longer W is held the faster it goes (8 -> ROBOT_TOP in ~5 s), reset on release/crash
  u.runT = inp.thr ? (u.runT || 0) + dt : 0;
  const want = inp.thr ? Math.min(ROBOT_TOP, 8 + u.runT * 6) : inp.brk ? -8 : 0;
  p.vf += clamp(want - p.vf, -20 * dt, (want ? 16 : 20) * dt);
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  const nx = p.x + fx * p.vf * dt, nz = p.z + fz * p.vf * dt, g = groundH(nx, nz);
  if (nx > WATER_X && g < -2.2) { p.vf = 0; if (!u.wetMsg) { showMsg('ROBOTEN KAN INTE SIMMA!', 1.6, '#ffe14a'); u.wetMsg = true; } }
  else { p.x = nx; p.z = nz; u.wetMsg = false; }
  const res = pushCircle(p.x, p.z, 1.25, p.y + 1.2);
  if (res.hit) { if (Math.abs(p.vf) > 8) { AudioSys.crash(Math.abs(p.vf) * .6); shake = Math.min(1, shake + .2); } p.vf *= .4; u.runT = 0; p.x = res.x; p.z = res.z; }
  p.vx = fx * p.vf; p.vz = fz * p.vf;
  const jump = !!(keys.Space || touch.up);
  if (jump && !u.prevFire && grounded && u.st === 'on') { u.vy = 12.5; if (AudioSys.ctx) AudioSys.morph(true); }
  u.prevFire = jump;
  // heavy footsteps
  const step = Math.floor(U.ph / Math.PI);
  if (grounded && step !== U.lastStep && Math.abs(p.vf) > 1.5) { if (AudioSys.ctx) AudioSys.crash(2.5); if (Math.abs(p.vf) > 10) shake = Math.min(.25, shake + .08); }
  U.lastStep = step;
}
function updateRobotVisual(p, U, e, dt) {
  const o = p.obj, floor = formFloor(p.x, p.z, p.y), air = p.y - floor > .3, sp = Math.abs(p.vf);
  U.ph += dt * (sp > .3 ? 2.6 + Math.min(sp, 30) * .36 : 0) * (p.vf < 0 ? -1 : 1);
  const amp = air ? 0 : Math.min(1, sp / 9) * .75 * e, idle = Math.sin(stats.time * 2) * .04;
  for (let i = 0; i < 2; i++) {
    const L = U.legs[i], A = U.arms[i], ph = U.ph + i * Math.PI;
    const hipT = air ? -.55 : -Math.sin(ph) * amp, kneeT = air ? 1.0 : Math.max(0, Math.sin(ph + Math.PI / 2)) * amp * 1.5;
    L.hip.rotation.x += (hipT - L.hip.rotation.x) * Math.min(1, dt * 14);
    L.knee.rotation.x += (kneeT - L.knee.rotation.x) * Math.min(1, dt * 14);
    const shT = air ? -1.2 : Math.sin(ph) * amp * .9 + idle, elT = air ? -.4 : -.3 - amp * .5;
    A.sh.rotation.x += (shT - A.sh.rotation.x) * Math.min(1, dt * 12);
    A.sh.rotation.z = A.s * (air ? .35 : .08);
    A.el.rotation.x += (elT - A.el.rotation.x) * Math.min(1, dt * 12);
  }
  U.head.rotation.y = Math.sin(stats.time * .7) * .15 * (1 - amp);
  o.tilt.rotation.x = clamp(p.vf / 15, -1, 1) * .12 * e; o.tilt.rotation.z = 0;
  o.tilt.position.set(0, -Math.abs(Math.sin(U.ph)) * .14 * amp, 0);
}
function endForm(p) {
  const u = p.form, U = u.U;
  applyMorph(U, 0);
  p.obj.tilt.rotation.set(0, 0, 0); p.obj.tilt.position.set(0, 0, 0);
  p.L = u.L0; p.W = u.W0; p.mass = u.mass0;
  p.form = null;
  formUI(null); formSound(null);
  if (p.air) { p.vy = 0; if (p.air === 'heli') p.rotor = 1; else if (u.kind === 'tank' || p.y - formFloor(p.x, p.z, p.y) < 1) { p.spd = 0; p.thr = 0; } else { p.spd = Math.max(Math.hypot(p.vx, p.vz), 45); p.thr = .7; } }
  else { p.vx = p.vz = 0; p.vf = 0; p.wmode = 'land'; if (p.x > WATER_X && p.y < -1.2) { p.dive = true; p.wmode = 'under'; } }
  if (PU.gun && PU.gun.owner === p) { const m = gunMount(p); PU.gun.root.position.set(m[1], m[2], m[3]); PU.gun.root.rotation.z = 0; }
  showMsg('TILLBAKA!', 1.2, '#ffffff');
  if (u.next) startForm(p, u.next);
}

// ---------------------------------------------------------------- tank cannon
const SHELLS = [];
let BOOMS = [];
function fireShell(p) {
  const U = p.form.U;
  p.form.cd = 1.3;
  U.tip.getWorldPosition(_uv);
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  const m = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, .7), new THREE.MeshBasicMaterial({ color: '#ffe080' }));
  m.position.copy(_uv); m.rotation.y = p.h; scene.add(m);
  SHELLS.push({ m, x: _uv.x, y: _uv.y, z: _uv.z, vx: fx * 140 + p.vx, vy: 1.5, vz: fz * 140 + p.vz, life: 2.2 });
  U.flash.visible = true; U.kick = 1;
  for (let k = 0; k < 10; k++) spawnSpark(_uv.x + fx, _uv.y, _uv.z + fz, 6);
  emitSmoke(_uv.x + fx * 1.5, _uv.y, _uv.z + fz * 1.5, false);
  shake = Math.min(1.2, shake + .45);
  if (AudioSys.ctx) AudioSys.boom(.8);
}
function explode(x, y, z, owner) {
  const R = 10, byP = !owner || owner === player;
  for (let k = 0; k < 40; k++) spawnSpark(x, y + .5, z, 12);
  for (let k = 0; k < 8; k++) emitSmoke(x + rand(-2, 2), y + rand(0, 2), z + rand(-2, 2), true);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: .9, depthWrite: false }));
  fl.position.set(x, y + .5, z); scene.add(fl); BOOMS.push({ m: fl, t: 0 });
  const d = Math.hypot(x - camera.position.x, z - camera.position.z);
  shake = Math.min(1.2, shake + clamp(1 - d / 120, 0, 1) * .9);
  if (AudioSys.ctx) AudioSys.boom(clamp(1.2 - d / 200, .2, 1.2));
  for (const c of traffic) {
    if (c.mode === 'off') continue;
    const dx = c.x - x, dz = c.z - z, dd = Math.hypot(dx, dz);
    if (dd > R) continue;
    const wasChase = c.mode === 'chase', f = (1 - dd / R) * 22;
    if (c.mode !== 'crashed') toCrashed(c);
    c.vx += dx / (dd || 1) * f; c.vz += dz / (dd || 1) * f; c.spin = rand(-4, 4); c.crashT = -6;
    PU.wrecks.push({ c, t: 0 });
    if (wasChase && byP) { stats.cops = (stats.cops || 0) + 1; showMsg('POLISBIL UTSLAGEN!', 1.4, '#ffd84a'); addXP(3); }
  }
  for (const q of peds) {
    if (!q.alive) continue;
    const dx = q.x - x, dz = q.z - z, dd = Math.hypot(dx, dz);
    if (dd < R * .8) killPed(q, dx / (dd || 1) * 14, dz / (dd || 1) * 14, 14, false, !byP);
  }
  for (const m of mutantTargets(x, z, R + 2)) { const dd = Math.hypot(m.x - x, m.z - z); if (dd < R + 2) mutantHurt(m, 200 * (1 - dd / (R + 2)) + 40, (m.x - x) / (dd || 1) * 14, (m.z - z) / (dd || 1) * 14); }
  for (const h of hippoTargets(x, z, R + 2)) { const dd = Math.hypot(h.x - x, h.z - z); if (dd < R + 2) hippoHurt(h, 260 * (1 - dd / (R + 2)) + 40, (h.x - x) / (dd || 1) * 14, (h.z - z) / (dd || 1) * 14); }
  if (PH.st === 'chase' && Math.hypot(PH.x - x, PH.y - y, PH.z - z) < 14) { leavePoliceHeli('HELIKOPTERN TRÄFFAD – DEN FLYR!'); }
  rivalsBlast(x, y, z, R, owner);
  kaijuBlast(x, y, z, R, byP);
}
function updateShells(dt) {
  for (let i = SHELLS.length - 1; i >= 0; i--) {
    const s = SHELLS[i];
    s.life -= dt; s.vy -= 6 * dt;
    const steps = 4; let boom = false;
    for (let k = 0; k < steps && !boom; k++) {
      s.x += s.vx * dt / steps; s.y += s.vy * dt / steps; s.z += s.vz * dt / steps;
      if (spInside(s.x, s.y, s.z) || s.y < formFloor(s.x, s.z, s.y) || s.life <= 0) boom = true;
      else for (const c of traffic) if (c.mode !== 'off' && Math.abs(c.x - s.x) < 2.6 && Math.abs(c.z - s.z) < 2.6 && s.y < groundH(c.x, c.z) + 2.4) { boom = true; break; }
      if (!boom && PH.st === 'chase' && Math.hypot(PH.x - s.x, PH.y - s.y, PH.z - s.z) < 5) boom = true;
      if (!boom) for (const m of mutantTargets(s.x, s.z, 2.5)) if (Math.abs(s.y - m.y - 1.5) < 2) { boom = true; break; }
      if (!boom) for (const h of hippoTargets(s.x, s.z, 3)) if (Math.abs(s.y - h.y - 1.2) < 2.2) { boom = true; break; }
      if (!boom && rivalShellHit(s.x, s.y, s.z, s.owner)) boom = true;
      if (!boom && (!s.owner || s.owner === player) && kaijuHit(s.x, s.y, s.z)) boom = true;
    }
    s.m.position.set(s.x, s.y, s.z);
    if (boom) { if (s.x > WATER_X && groundH(s.x, s.z) < 0 && s.y < .5) { splashBurst(s.x, s.z, 20); AudioSys.splash(.6); } else explode(s.x, s.y, s.z, s.owner); scene.remove(s.m); s.m.geometry.dispose(); SHELLS.splice(i, 1); }
  }
  for (let i = BOOMS.length - 1; i >= 0; i--) {
    const b = BOOMS[i]; b.t += dt;
    b.m.scale.setScalar(1 + b.t * 30); b.m.material.opacity = Math.max(0, .9 - b.t * 3.2);
    if (b.t > .3) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); BOOMS.splice(i, 1); }
  }
}
function resetForms() {
  for (const s of SHELLS) scene.remove(s.m); SHELLS.length = 0;
  for (const b of BOOMS) scene.remove(b.m); BOOMS.length = 0;
  if (PU.ufoSnd) PU.ufoSnd.setVol(0); if (PU.tankSnd) PU.tankSnd.setVol(0);
  document.body.classList.remove('tankForm');
}

// ---------------------------------------------------------------- visuals
function updateFormVisual(p, dt) {
  const u = p.form, U = u.U, o = p.obj, tank = u.kind === 'tank';
  if (u.kind === 'spider' && u.st === 'on') { updateSpiderVisual(p, dt); return; }
  const swap = u.st === 'swap';
  if (swap) applySwap(u.from, U, clamp(u.t, 0, 1)); else applyMorph(U, clamp(u.t, 0, 1));
  const tr = u.st === 'in' || u.st === 'out' || swap, e = swap ? 1 : clamp(u.t, 0, 1);
  o.root.position.set(p.x, p.y, p.z);
  o.root.rotation.set(0, p.h, 0);
  o.tilt.rotation.y = tr ? Math.sin(e * Math.PI) * 2.2 : 0;
  if (u.kind === 'spider') {
    o.tilt.rotation.x = 0; o.tilt.rotation.z = 0; o.tilt.position.set(0, SP_BH * e + (1 - e) * 0, 0);
  } else if (u.kind === 'robot') {
    updateRobotVisual(p, U, e, dt);
  } else if (tank) {
    // follow the terrain slope, recoil after a shot
    const fx = Math.sin(p.h), fz = Math.cos(p.h), L = 2.5;
    const pitch = Math.atan2(groundH(p.x - fx * L, p.z - fz * L) - groundH(p.x + fx * L, p.z + fz * L), 2 * L);
    U.kick = Math.max(0, (U.kick || 0) - dt * 4);
    o.tilt.rotation.x = (p.y - formFloor(p.x, p.z, p.y) < .3 ? clamp(pitch, -.35, .35) : 0) * e - U.kick * .06;
    o.tilt.rotation.z = 0;
    o.tilt.position.set(0, Math.abs(p.vf) > .5 ? Math.sin(stats.time * 30) * .02 : 0, 0);
    U.barrel.position.z = U.S.tz + U.S.TL * .4 - U.kick * .5;
    U.flash.visible = U.kick > .75; U.flash.rotation.z = rand(0, 3);
    if (Math.abs(p.vf) > 3 && p.wmode === 'land' && Math.random() < dt * 14) emitSmoke(p.x - fx * p.L * .5, p.y + .3, p.z - fz * p.L * .5, false);
    if (PU.tankSnd && p.air) PU.tankSnd.update(p.rpm, p.load);
  } else {
    const fx = Math.sin(p.h), fz = Math.cos(p.h), fsp = p.vx * fx + p.vz * fz, lsp = p.vx * -fz + p.vz * fx;
    u.lean = (u.lean || 0) + (clamp(fsp / 75, -1, 1) * .22 - (u.lean || 0)) * Math.min(1, dt * 3);
    u.bank = (u.bank || 0) + (clamp(-lsp / 75, -1, 1) * .3 + (keys.KeyA || touch.steer > 0 ? -.12 : keys.KeyD || touch.steer < 0 ? .12 : 0) * e - (u.bank || 0)) * Math.min(1, dt * 3);
    o.tilt.rotation.x = u.lean * e; o.tilt.rotation.z = u.bank * e;
    o.tilt.position.set(0, Math.sin(stats.time * 2.2) * .08 * e, 0);
    U.ring.rotation.y += dt * 3;
    U.belly.material.color.setHSL(.5 + Math.sin(stats.time * 3) * .05, 1, .6 + Math.sin(stats.time * 6) * .15);
    if (PU.ufoSnd) PU.ufoSnd.update(p.vf, e);
  }
  // roof gun moves to its spot on the new shape
  if (PU.gun && PU.gun.owner === p && swap) {
    const A = u.from.gunPos, Bp = U.gunPos, k = clamp(u.t, 0, 1), g = PU.gun.root;
    g.position.set(lerp(A[0], Bp[0], k), lerp(A[1], Bp[1], k), lerp(A[2], Bp[2], k)); g.rotation.z = (k > .5 ? U.gunFlip : u.from.gunFlip) ? Math.PI : 0;
  } else if (PU.gun && PU.gun.owner === p) {
    const m = gunMount(p), g = PU.gun.root;
    g.position.set(lerp(m[1], U.gunPos[0], e), lerp(m[2], U.gunPos[1], e), lerp(m[3], U.gunPos[2], e));
    g.rotation.z = U.gunFlip && e > .5 ? Math.PI : 0;
  }
  if (tr && Math.random() < dt * 40) spawnSpark(p.x + rand(-U.R, U.R), p.y + 1.4 + rand(-.5, 1), p.z + rand(-U.R, U.R), 4);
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
  o.frequency.setValueAtTime(on ? 120 : 900, t); o.frequency.exponentialRampToValueAtTime(on ? 900 : 120, t + FORM_DUR);
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
  const g = this.gain(0); g.gain.linearRampToValueAtTime(.12, t + .1); g.gain.linearRampToValueAtTime(0, t + FORM_DUR);
  o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + FORM_DUR + .05);
  for (let i = 0; i < 6; i++) { const b = c.createOscillator(); b.type = 'square'; b.frequency.value = (on ? 400 : 1200) * Math.pow(on ? 1.25 : .8, i); const bg = this.gain(0); bg.gain.setValueAtTime(.05, t + i * .13); bg.gain.exponentialRampToValueAtTime(.001, t + i * .13 + .1); b.connect(bg).connect(this.master); b.start(t + i * .13); b.stop(t + i * .13 + .12); }
};
AudioSys.boom = function (v = 1) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, n = this.noise(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + .9);
  const g = this.gain(.9 * v); g.gain.setTargetAtTime(0, t + .05, .3); n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + 1.6);
  const o = c.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + .6);
  const og = this.gain(.8 * v); og.gain.setTargetAtTime(0, t + .05, .25); o.connect(og).connect(this.master); o.start(t); o.stop(t + 1.2);
};
