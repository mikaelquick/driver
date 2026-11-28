'use strict';
/* =====================================================================
   RIVALS  —  other drivers (all different car models) who roam the map
   hunting animals, monsters and police just like you: roof weapons,
   tank & UFO transformations. Meet one and they may attack you or ask
   to team up; honk (H) next to one to choose TEAM or FIENDER.
   A team does missions together: wipe out a pack of wild beasts, or
   shoot down alien saucers burning the city with super lasers.
   ===================================================================== */
const RV = { built: false, list: [], ask: null, askMode: '', askSel: 0, askCD: 0, beasts: [], packs: [], saucers: [], mission: null, missionT: 0, packT: 0, tr: [], ti: 0, trIM: null, laserMat: null, lightMat: null, hud: 0 };
const RIVAL_DEFS = [
  { name: 'RICO', car: 'muscle', tire: 0, eng: 2, col: '#d42222', weapon: 'gun', cop: true },
  { name: 'VALENTINA', car: 'supercar', tire: 0, eng: 2, col: '#ff3fa4', weapon: 'shot' },
  { name: 'DUKE', car: 'pickup', tire: 1, eng: 2, col: '#3a7a2a', weapon: 'shot' },
  { name: 'MAMBA', car: 'lowrider', tire: 0, eng: 1, col: '#7a2aff', weapon: 'gun', cop: true },
  { name: 'ZORRO', car: 'armored', tire: 0, eng: 2, col: '#26262a', weapon: 'gun' },
  { name: 'LUNA', car: 'cabrio', tire: 0, eng: 1, col: '#30c8ff', weapon: 'shot', cop: true },
  { name: 'BIG TONY', car: 'hotrod', tire: 0, eng: 2, col: '#ff8a1a', weapon: 'gun' },
  { name: 'SKIPPER', car: 'jeep', tire: 2, eng: 1, col: '#d8c08a', weapon: 'shot' },
];
const REL_COL = { neutral: '#ffffff', enemy: '#ff3b3b', team: '#39ff88' };

// ---------------------------------------------------------------- build
function buildRivals() {
  if (RV.built) return; RV.built = true;
  for (const d of RIVAL_DEFS) {
    const car = CARS.find(c => c.id === d.car), tire = TIRES[d.tire], eng = ENGINES[d.eng];
    const obj = buildCar(d.car, tire, d.col);
    obj.root.rotation.order = 'YXZ';
    scene.add(obj.root);
    const shot = d.weapon === 'shot', gun = buildTurret(shot);
    gun.root.position.set(0, obj.roof - .05, -.15); gun.root.scale.setScalar(1.2); obj.tilt.add(gun.root);
    const tagC = makeCanvas(160, 44), tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(tagC), depthTest: true, transparent: true, fog: false }));
    tag.scale.set(5.2, 1.43, 1); scene.add(tag);
    const r = {
      rival: true, def: d, name: d.name, car, obj, color: d.col, gun, tag, tagC, mode: 'rival',
      x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, yaw: 0, steer: 0, vf: 0, slip: 0, acc: 0, latAcc: 0,
      L: obj.L, W: obj.W, mass: car.mass * (tire.id === 'monster' ? 2 : 1),
      spec: { top: eng.top / 3.6 * tire.top * .92, accel: eng.accel * tire.accel / car.mass * .95, grip: 9 * car.grip * tire.grip, handling: car.handling, yawResp: 9, revTop: 10, surfDrag: 0 },
      maxHp: Math.round(150 * car.durability), hp: 0, rel: 'neutral', met: false, st: 'drive', deadT: 0, lvl: 1,
      tgt: null, scanT: 0, cd: 0, goal: null, route: null, ri: 0, routeT: 0, stuckT: 0, revT: 0, wander: null, wanderT: 0, farT: 0,
      form: null, formCD: rand(10, 30), tagKey: '',
    };
    RV.list.push(r);
  }
  // tracer pool (instanced, per-shot colour)
  const tg = new THREE.BoxGeometry(.09, .09, 2.2); tg.translate(0, 0, -1.1);
  RV.trIM = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 90);
  RV.trIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); RV.trIM.frustumCulled = false; scene.add(RV.trIM);
  for (let i = 0; i < 90; i++) { RV.trIM.setMatrixAt(i, L_ZERO); RV.trIM.setColorAt(i, L_c.set('#ffd060')); RV.tr.push({ life: 0 }); }
  RV.laserMat = new THREE.MeshBasicMaterial({ color: '#ff2a50', transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  RV.lightMat = new THREE.MeshBasicMaterial({ color: '#40ff70' });
  // popup buttons
  $('rvTeamBtn').addEventListener('click', () => answerAsk('team'));
  $('rvFoeBtn').addEventListener('click', () => answerAsk('enemy'));
}
function drawTag(r) {
  const key = r.rel + '|' + Math.ceil(r.hp / r.maxHp * 10) + '|' + (r.st === 'dead');
  if (key === r.tagKey) return; r.tagKey = key;
  const g = r.tagC.getContext('2d'); g.clearRect(0, 0, 160, 44);
  g.font = '14px "Press Start 2P",monospace'; g.textAlign = 'center'; g.textBaseline = 'top';
  const txt = (r.rel === 'team' ? '★ ' : r.rel === 'enemy' ? '☠ ' : '') + r.name;
  g.fillStyle = '#000'; g.fillText(txt, 82, 4); g.fillStyle = REL_COL[r.rel]; g.fillText(txt, 80, 2);
  g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(28, 26, 104, 10);
  g.fillStyle = r.rel === 'enemy' ? '#ff3b3b' : r.rel === 'team' ? '#39ff88' : '#ffd84a'; g.fillRect(30, 28, 100 * Math.max(0, r.hp / r.maxHp), 6);
  r.tag.material.map.needsUpdate = true;
}

// ---------------------------------------------------------------- reset / spawn
function resetRivals() {
  buildRivals();
  RV.ask = null; $('rvAsk').classList.add('hidden'); RV.askCD = 8;
  for (const r of RV.list) { if (r.form) endRivalForm(r, true); r.rel = 'neutral'; r.met = false; r.lvl = 1; spawnRival(r, 260, 900); }
  for (const b of RV.beasts) { b.root.visible = false; b.st = 'off'; }
  for (const s of RV.saucers) hideSaucer(s);
  RV.packs.length = 0; RV.mission = null; RV.missionT = 0; RV.packT = 5;
  for (const t of RV.tr) t.life = 0;
  $('mission').classList.add('hidden');
  spawnPack(false); spawnPack(false);
}
function spawnRival(r, d0, d1) {
  const p = player;
  let cand = nodesAround(p.x, p.z, d0, d1).filter(n => n[0] * CELL < WATER_X - 20);
  if (!cand.length) cand = NODES;
  for (let t = 0; t < 30; t++) {
    const [i, j] = pick(cand); r.x = i * CELL + rand(-3, 3); r.z = j * CELL + rand(-3, 3);
    if (!RV.list.some(o => o !== r && o.st !== 'dead' && Math.hypot(o.x - r.x, o.z - r.z) < 60)) break;
  }
  r.h = rand(0, 6.28); r.vx = r.vz = r.vf = r.yaw = r.steer = 0; r.y = groundH(r.x, r.z);
  r.hp = r.maxHp; r.st = 'drive'; r.deadT = 0; r.tgt = null; r.route = null; r.wander = null; r.farT = 0; r.cd = 1;
  r.obj.root.visible = true; r.obj.tilt.scale.y = 1; r.obj.tilt.rotation.set(0, 0, 0); r.crushed = false; r.tag.visible = true;
  r.tagKey = ''; drawTag(r);
}

// ---------------------------------------------------------------- relations & popup
function setRel(r, rel, msg) {
  r.rel = rel; r.met = true; r.tagKey = '';
  if (msg) showMsg(msg, 2.6, REL_COL[rel]);
  if (rel === 'team' && !RV.mission && RV.missionT <= 0) RV.missionT = 4;
  if (rel !== 'team' && r.form && r.form.kind === 'ufo') r.form.st = 'out';
}
function openAsk(r, mode) {
  RV.ask = r; RV.askMode = mode; RV.askSel = 0;
  for (const k in keys) keys[k] = false;
  $('rvWho').textContent = r.name + ' · ' + r.car.name;
  $('rvWho').style.color = REL_COL[r.rel];
  $('rvTxt').innerHTML = mode === 'ask'
    ? `"Ey! Du ser ut att kunna köra. Ska vi jaga ihop?<br>Ett team får uppdrag: döda vilddjursflockar<br>och skjut ner tefaten som attackerar staden."`
    : r.rel === 'team' ? `Du tutar på din lagkamrat. Fortsätta som team<br>eller bryta och bli fiender?`
      : r.rel === 'enemy' ? `Du tutar på ${r.name} som jagar dig.<br>Föreslå team – eller fortsätt kriget?`
        : `Du tutar på ${r.name}.<br>Vill du köra som team eller bli fiender?`;
  markAsk(); $('rvAsk').classList.remove('hidden');
}
function markAsk() { $('rvTeamBtn').classList.toggle('sel', RV.askSel === 0); $('rvFoeBtn').classList.toggle('sel', RV.askSel === 1); }
function answerAsk(choice) {
  const r = RV.ask; if (!r) return;
  RV.ask = null; $('rvAsk').classList.add('hidden'); RV.askCD = 25;
  if (choice === 'team') {
    if (r.rel === 'enemy' && Math.random() < .35) { showMsg(r.name + ': GLÖM DET!', 2.4, '#ff3b3b'); return; }
    setRel(r, 'team', r.name + ' ÄR MED I DITT TEAM!');
    if (AudioSys.ctx) { AudioSys.horn(.2); setTimeout(() => AudioSys.horn(.2), 260); }
  } else if (choice === 'enemy') {
    setRel(r, 'enemy', r.name + ' ÄR NU DIN FIENDE!');
  }
}
function rivalAskKey(e) {
  if (!RV.ask) return false;
  if (e.code === 'Digit1' || e.code === 'Numpad1' || e.code === 'KeyT') answerAsk('team');
  else if (e.code === 'Digit2' || e.code === 'Numpad2' || e.code === 'KeyF') answerAsk('enemy');
  else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') { RV.askSel = 1 - RV.askSel; markAsk(); }
  else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') answerAsk(RV.askSel ? 'enemy' : 'team');
  else if (e.code === 'Escape') { RV.ask = null; $('rvAsk').classList.add('hidden'); RV.askCD = 15; }
  return true;
}
// H near a rival: pick team or enemies
function rivalHonk() {
  if (!RV.built || RV.ask || MAP.open) return;
  const p = player;
  let best = null, bd = 32;
  for (const r of RV.list) { if (r.st === 'dead') continue; const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < bd) { bd = d; best = r; } }
  if (best) openAsk(best, 'honk');
}
function rivalBump(r, other, impact) {
  rivalHurt(r, impact * 1.6, other === player ? player : null);
  if (other === player && r.rel === 'neutral' && impact > 7 && Math.random() < .6) setRel(r, 'enemy', r.name + ' BLEV ARG PÅ DIG!');
}
function rivalBodies() { return RV.built ? RV.list.filter(r => r.st === 'drive' && !(r.form && r.form.kind === 'ufo')) : []; }

// ---------------------------------------------------------------- targets / damage
function rivalTargets(x, z, range) {
  const out = [];
  if (!RV.built) return out;
  for (const r of RV.list) if (r.st === 'drive' && r.rel === 'enemy' && Math.abs(r.x - x) < range && Math.abs(r.z - z) < range) out.push(r);
  const bs = RV.beasts.filter(b => (b.st === 'idle' || b.st === 'run') && Math.abs(b.x - x) < range && Math.abs(b.z - z) < range).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  for (let i = 0; i < Math.min(8, bs.length); i++) out.push(bs[i]);
  for (const s of RV.saucers) if (s.st === 'fly' && Math.abs(s.x - x) < range && Math.abs(s.z - z) < range) out.push(s);
  return out;
}
function rivalTargetAlive(t) {
  if (t.rival) return t.st === 'drive' && t.rel === 'enemy';
  if (t.beast) return t.st === 'idle' || t.st === 'run';
  if (t.saucer) return t.st === 'fly';
  return false;
}
function rivalTargetPos(t, out) {
  if (t.rival) return out.set(t.x, t.y + 1.1, t.z);
  if (t.beast) return out.set(t.x, t.y + .8 * t.s * t.K.size, t.z);
  if (t.saucer) return out.set(t.x, t.y, t.z);
  return out.set(t.x, t.y || 0, t.z);
}
// generic "where is it" for anything a rival can shoot
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _rq = new THREE.Quaternion(), _rz = new THREE.Vector3(0, 0, 1), _rm = new THREE.Matrix4(), _rs = new THREE.Vector3(1, 1, 1);
function anyPos(t, out) {
  if (t === player) return out.set(player.x, player.y + 1, player.z);
  if (t.rival || t.beast || t.saucer) return rivalTargetPos(t, out);
  if (t.hippo || t.mutant) return targetPos(t, out);
  if (t.S && t.herd) return out.set(t.x, t.y + t.S.leg, t.z);       // countryside animal
  return out.set(t.x, groundH(t.x, t.z) + 1, t.z);                  // traffic car
}
function anyAlive(t) {
  if (t === player) return screen === 'play' && wreckT === 0;
  if (t.rival || t.beast || t.saucer) return t.rival ? t.st === 'drive' : rivalTargetAlive(t);
  if (t.hippo) return t.st === 'run' || t.st === 'retreat';
  if (t.mutant) return t.st === 'roam' || t.st === 'chase';
  if (t.S && t.herd) return t.alive;
  return t.mode === 'path' || t.mode === 'chase';
}
function playerShot(dmg) {
  const p = player; if (wreckT > 0) return;
  p.damage = Math.min(1, p.damage + shieldTake(dmg * .0011 * (isTank(p) ? .3 : 1) / p.car.durability));
  shake = Math.min(1, shake + .05);
}
function rivalApplyHit(t, dmg, by, x, y, z) {
  if (t === player) { playerShot(dmg); return; }
  if (t.rival) return rivalHurt(t, dmg, by);
  if (t.beast) return beastHurt(t, dmg, by);
  if (t.saucer) return saucerHurt(t, dmg, by);
  const kx = by ? (t.x - by.x) * .04 : 0, kz = by ? (t.z - by.z) * .04 : 0;
  if (t.hippo) return hippoHurt(t, dmg * 1.4, kx, kz);
  if (t.mutant) return mutantHurt(t, dmg * 1.3, kx, kz);
  if (t.S && t.herd) { if (t.alive) { t.alive = false; t.deadT = 0; t.st = 'dead'; t.roll = Math.PI / 2 * (Math.random() < .5 ? 1 : -1); spawnBlood(t.x, t.y + t.S.leg, t.z, 18, kx * 4, kz * 4); spawnPool(t.x, t.z, 1); } return; }
  if (t.mode === 'path' || t.mode === 'chase') {
    t.hp = (t.hp === undefined ? 100 : t.hp) - dmg;
    if (t.hp <= 0) { t.hp = 100; toCrashed(t); t.spin = rand(-2, 2); t.crashT = -4; PU.wrecks.push({ c: t, t: 0 }); }
  }
}
function rivalHurt(r, dmg, by) {
  if (r.st !== 'drive') return;
  if (by === player && r.rel === 'team') dmg *= .25;
  if (r.form && r.form.kind === 'tank' && r.form.st === 'on') dmg *= .35;
  r.hp -= dmg;
  if (by === player && r.rel === 'neutral' && Math.random() < .5) setRel(r, 'enemy', r.name + ' SKJUTER TILLBAKA!');
  if (by && by.rival && by !== r && r.rel === 'neutral' && by.rel !== 'team') r.grudge = by;
  if (r.hp <= 0) rivalDie(r, by);
}
function rivalDie(r, by) {
  r.st = 'dead'; r.deadT = 0; r.hp = 0; r.tagKey = ''; drawTag(r);
  if (r.form) endRivalForm(r, true);
  for (let k = 0; k < 30; k++) spawnSpark(r.x, r.y + 1, r.z, 9);
  for (let k = 0; k < 6; k++) emitSmoke(r.x + rand(-1, 1), r.y + 1.2, r.z + rand(-1, 1), true);
  r.obj.tilt.rotation.z = rand(-.3, .3); r.obj.tilt.scale.y = .8;
  if (Math.hypot(r.x - player.x, r.z - player.z) < 160) AudioSys.crash(16);
  if (by === player) { addXP(r.rel === 'enemy' ? 10 : 4); stats.rivals = (stats.rivals || 0) + 1; }
  showMsg(r.name + (r.rel === 'team' ? ' (TEAM) ÄR UTSLAGEN!' : ' ÄR UTSLAGEN!'), 2.2, r.rel === 'team' ? '#ff8a8a' : '#ffd84a');
  if (r.rel === 'team') r.rel = 'neutral';
}

// ---------------------------------------------------------------- shooting (tracers)
function rivalFire(src, x, y, z, t, st, col) {
  anyPos(t, _rb);
  const tv = t === player ? [player.vx, player.vz] : [t.vx || 0, t.vz || 0], dist = Math.hypot(_rb.x - x, _rb.y - y, _rb.z - z), tt = dist / 240;
  _rb.x += tv[0] * tt; _rb.z += tv[1] * tt;
  const n = st.shot ? st.pellets : 1;
  for (let k = 0; k < n; k++) {
    const hit = Math.random() < (st.shot ? clamp(1.1 - dist / st.range, .2, .9) : st.acc), sp = st.shot ? 1 + dist * .06 : 1;
    const ex = _rb.x + (hit ? rand(-.5, .5) : rand(-4, 4) * sp), ey = _rb.y + (hit ? rand(-.3, .3) : rand(-1, 2.5)), ez = _rb.z + (hit ? rand(-.5, .5) : rand(-4, 4) * sp);
    const i = RV.ti = (RV.ti + 1) % RV.tr.length, tr = RV.tr[i];
    Object.assign(tr, { sx: x, sy: y, sz: z, ex, ey, ez, t: 0, dur: Math.hypot(ex - x, ey - y, ez - z) / 300, life: 1, hit, tgt: t, dmg: st.dmg, by: src });
    RV.trIM.setColorAt(i, L_c.set(col)); RV.trIM.instanceColor.needsUpdate = true;
  }
  const dc = Math.hypot(x - camera.position.x, z - camera.position.z);
  if (dc < 140 && AudioSys.ctx) AudioSys.gun((st.shot ? .8 : .4) * clamp(1 - dc / 140, .1, 1));
}
function updateRivalTracers(dt) {
  for (let i = 0; i < RV.tr.length; i++) {
    const t = RV.tr[i]; if (t.life <= 0) continue;
    t.t += dt; const f = Math.min(1, t.t / t.dur);
    if (f >= 1) {
      t.life = 0; RV.trIM.setMatrixAt(i, L_ZERO);
      if (t.hit && anyAlive(t.tgt)) { for (let k = 0; k < 3; k++) spawnSpark(t.ex, t.ey, t.ez, 4); rivalApplyHit(t.tgt, t.dmg, t.by, t.ex, t.ey, t.ez); }
      else { const g = groundH(t.ex, t.ez); if (t.ey - g < 2.5 && !(t.ex > WATER_X && g < 0)) spawnSpark(t.ex, g + .1, t.ez, 3); }
      continue;
    }
    _ra.set(t.ex - t.sx, t.ey - t.sy, t.ez - t.sz).normalize(); _rq.setFromUnitVectors(_rz, _ra);
    _rb.set(lerp(t.sx, t.ex, f), lerp(t.sy, t.ey, f), lerp(t.sz, t.ez, f));
    _rm.compose(_rb, _rq, _rs); RV.trIM.setMatrixAt(i, _rm);
  }
  RV.trIM.instanceMatrix.needsUpdate = true;
}
function rivalWeapon(r) {
  const l = r.lvl;
  if (r.def.weapon === 'shot') return { shot: true, range: 38, rate: 1.1 / (1 + l * .1), dmg: 6 + l * 2, pellets: 6, acc: .8 };
  return { range: 62, rate: .2 / (1 + l * .12), dmg: 6 + l * 2, acc: .5 + l * .03 };
}

// ---------------------------------------------------------------- explosions & shells
function rivalsBlast(x, y, z, R, owner) {
  if (!RV.built) return;
  const byP = !owner || owner === player;
  for (const r of RV.list) { if (r === owner || r.st !== 'drive') continue; const d = Math.hypot(r.x - x, r.y - y, r.z - z); if (d < R + 2) rivalHurt(r, 120 * (1 - d / (R + 2)) + 20, byP ? player : owner); }
  for (const b of RV.beasts) { if (b.st !== 'idle' && b.st !== 'run') continue; const d = Math.hypot(b.x - x, b.z - z); if (d < R + 2) beastHurt(b, 300, byP ? player : owner, (b.x - x) / (d || 1) * 12, (b.z - z) / (d || 1) * 12); }
  for (const s of RV.saucers) { if (s === owner || s.st !== 'fly') continue; const d = Math.hypot(s.x - x, s.y - y, s.z - z); if (d < R + 4) saucerHurt(s, 250 * (1 - d / (R + 4)) + 40, byP ? player : owner); }
  if (!byP && player && wreckT === 0) {
    const p = player, d = Math.hypot(p.x - x, p.y + .8 - y, p.z - z);
    if (d < R) { hurtPlayer((1 - d / R) * 9 + 2, 1); const k = (1 - d / R) * 14; p.vx += (p.x - x) / (d || 1) * k; p.vz += (p.z - z) / (d || 1) * k; }
  }
}
function rivalShellHit(x, y, z, owner) {
  if (!RV.built) return false;
  for (const r of RV.list) if (r !== owner && r.st === 'drive' && Math.abs(r.x - x) < 2.6 && Math.abs(r.z - z) < 2.6 && Math.abs(y - r.y - 1) < 2.2) return true;
  for (const s of RV.saucers) if (s !== owner && s.st === 'fly' && Math.hypot(s.x - x, s.y - y, s.z - z) < 5) return true;
  for (const b of RV.beasts) if ((b.st === 'idle' || b.st === 'run') && Math.abs(b.x - x) < 1.6 && Math.abs(b.z - z) < 1.6 && y - b.y < 2.4) return true;
  if (owner && owner !== player && player && Math.abs(player.x - x) < 2.6 && Math.abs(player.z - z) < 2.6 && Math.abs(y - player.y - 1) < 2.2) return true;
  return false;
}
function rivalShell(r, U, t) {
  U.tip.getWorldPosition(_ra); anyPos(t, _rb);
  const tv = t === player ? [player.vx, player.vz] : [t.vx || 0, t.vz || 0], spd = 110, d = _ra.distanceTo(_rb), tt = d / spd;
  _rb.x += tv[0] * tt; _rb.z += tv[1] * tt;
  const dx = _rb.x - _ra.x, dz = _rb.z - _ra.z, dh = Math.hypot(dx, dz) || 1, T = dh / spd;
  const m = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, .7), new THREE.MeshBasicMaterial({ color: '#ff9040' }));
  m.position.copy(_ra); m.rotation.y = Math.atan2(dx, dz); scene.add(m);
  SHELLS.push({ m, x: _ra.x, y: _ra.y, z: _ra.z, vx: dx / dh * spd, vy: (_rb.y - _ra.y) / T + 3 * T, vz: dz / dh * spd, life: 2.4, owner: r });
  U.flash.visible = true; U.kick = 1;
  for (let k = 0; k < 8; k++) spawnSpark(_ra.x, _ra.y, _ra.z, 5);
  const dc = Math.hypot(_ra.x - camera.position.x, _ra.z - camera.position.z);
  if (AudioSys.ctx && dc < 200) AudioSys.boom(clamp(.8 - dc / 250, .15, .8));
}

// ---------------------------------------------------------------- forms (tank / UFO) for rivals
function startRivalForm(r, kind, dur) {
  if (r.form) return;
  const U = prepForm(r, kind);
  r.form = { kind, st: 'in', t: 0, U, dur, vy: 0, cd: 1.5 };
  r.gun.root.visible = false;
  if (Math.hypot(r.x - player.x, r.z - player.z) < 120) { showMsg(r.name + (kind === 'tank' ? ' BLIR EN TANK!' : ' BLIR ETT RYMDSKEPP!'), 1.8, kind === 'tank' ? '#9adf5a' : '#30e8ff'); if (AudioSys.ctx) AudioSys.morph(true); }
}
function endRivalForm(r, instant) {
  const u = r.form; if (!u) return;
  if (instant) { applyMorph(u.U, 0); r.form = null; r.gun.root.visible = true; r.obj.tilt.position.set(0, 0, 0); r.obj.tilt.rotation.set(0, 0, 0); return; }
  u.st = 'out';
}
function updateRivalForm(r, dt) {
  const u = r.form;
  if (u.st === 'in') { u.t += dt / FORM_DUR; if (u.t >= 1) { u.t = 1; u.st = 'on'; } }
  else if (u.st === 'out') {
    if (u.kind === 'ufo' && r.y - groundH(r.x, r.z) > .6 && r.x < WATER_X) { r.y = Math.max(groundH(r.x, r.z), r.y - 14 * dt); return; }
    u.t -= dt / FORM_DUR; if (u.t <= 0) { endRivalForm(r, true); r.y = groundH(r.x, r.z); return; }
  } else { u.dur -= dt; if (u.dur <= 0) u.st = 'out'; }
  applyMorph(u.U, clamp(u.t, 0, 1));
}

// ---------------------------------------------------------------- rival AI
function chooseRivalTarget(r) {
  const p = player, cand = [];
  const add = (t, d, w) => cand.push([t, d * w]);
  const dP = Math.hypot(p.x - r.x, p.z - r.z);
  if (r.rel === 'enemy' && dP < 380 && wreckT === 0) add(player, dP, .35);
  if (r.grudge && r.grudge.st === 'drive') add(r.grudge, Math.hypot(r.grudge.x - r.x, r.grudge.z - r.z), .5);
  for (const o of RV.list) {
    if (o === r || o.st !== 'drive') continue;
    if ((r.rel === 'team' && o.rel === 'enemy') || (r.rel === 'enemy' && o.rel === 'team')) { const d = Math.hypot(o.x - r.x, o.z - r.z); if (d < 220) add(o, d, .6); }
  }
  const M = RV.mission;
  for (const s of RV.saucers) if (s.st === 'fly') { const d = Math.hypot(s.x - r.x, s.z - r.z); if (d < (r.rel === 'team' && M && M.type === 'aliens' ? 2000 : 220)) add(s, d, r.rel === 'team' ? .4 : .9); }
  for (const b of RV.beasts) if (b.st === 'idle' || b.st === 'run') { const d = Math.hypot(b.x - r.x, b.z - r.z); const mis = r.rel === 'team' && M && M.type === 'beasts' && b.pack === M.pack; if (d < (mis ? 2000 : 320)) add(b, d, mis ? .4 : 1); }
  if (r.rel === 'team') { for (const c of traffic) if (c.mode === 'chase') { const d = Math.hypot(c.x - r.x, c.z - r.z); if (d < 140) add(c, d, .7); } }
  else if (r.def.cop) { for (const c of traffic) if (c.police && (c.mode === 'chase' || c.mode === 'path')) { const d = Math.hypot(c.x - r.x, c.z - r.z); if (d < 130) add(c, d, 1.3); } }
  for (const h of hippoTargets(r.x, r.z, 180)) add(h, Math.hypot(h.x - r.x, h.z - r.z), 1);
  for (const m of mutantTargets(r.x, r.z, 180)) add(m, Math.hypot(m.x - r.x, m.z - r.z), 1);
  if (r.rel !== 'team' && cand.length < 2) { // nothing better: hunt the countryside wildlife
    for (const a of animals) { if (!a.alive) continue; const d = Math.abs(a.x - r.x) + Math.abs(a.z - r.z); if (d < 260) add(a, d, 1.6); }
  }
  let best = null, bs = 1e9;
  for (const [t, s] of cand) if (s < bs) { bs = s; best = t; }
  return best;
}
function rivalGoal(r) {
  const p = player, M = RV.mission;
  if (r.tgt) { anyPos(r.tgt, _ra); return [_ra.x, _ra.z, r.tgt.beast ? 0 : r.def.weapon === 'shot' ? 11 : 22]; }
  if (r.rel === 'team') {
    if (M) return [M.x, M.z, 10];
    const fx = Math.sin(p.h), fz = Math.cos(p.h);
    return [p.x - fx * 12 + (RV.list.indexOf(r) % 2 ? 5 : -5) * fz, p.z - fz * 12 - (RV.list.indexOf(r) % 2 ? 5 : -5) * fx, 9];
  }
  if (!r.wander || r.wanderT <= 0 || Math.hypot(r.wander[0] - r.x, r.wander[1] - r.z) < 20) {
    const ns = nodesAround(p.x, p.z, 100, 700).filter(n => n[0] * CELL < WATER_X - 20);
    const n = pick(ns.length ? ns : NODES); r.wander = [n[0] * CELL, n[1] * CELL]; r.wanderT = rand(25, 50);
  }
  return [r.wander[0], r.wander[1], 6];
}
function rivalSteerPoint(r, gx, gz) {
  const d = Math.hypot(gx - r.x, gz - r.z);
  if (d < 75 || (r.form && r.form.kind === 'ufo')) { r.route = null; return [gx, gz, false]; }
  r.routeT -= 1 / 60;
  const end = r.route && r.route[r.route.length - 1];
  if (!r.route || r.routeT <= 0 || Math.hypot(end[0] - gx, end[1] - gz) > 50) { r.route = findRoute(r.x, r.z, gx, gz, r.h); r.ri = 1; r.routeT = 2.5; }
  while (r.ri < r.route.length - 1 && Math.hypot(r.route[r.ri][0] - r.x, r.route[r.ri][1] - r.z) < 10) r.ri++;
  const q = r.route[Math.min(r.ri, r.route.length - 1)];
  let sharp = false;
  if (r.ri < r.route.length - 1) { const n = r.route[r.ri + 1]; const a1 = Math.atan2(q[0] - r.x, q[1] - r.z), a2 = Math.atan2(n[0] - q[0], n[1] - q[1]); sharp = Math.abs(angDiff(a1, a2)) > .6 && Math.hypot(q[0] - r.x, q[1] - r.z) < 26; }
  return [q[0], q[1], sharp];
}
function updateRival(r, dt) {
  const p = player;
  if (r.st === 'dead') {
    r.deadT += dt;
    const f = Math.exp(-2 * dt); r.vx *= f; r.vz *= f; r.x += r.vx * dt; r.z += r.vz * dt;
    if (r.deadT < 9 && Math.random() < dt * 8) emitSmoke(r.x + rand(-.8, .8), r.y + 1.3, r.z + rand(-.8, .8), true);
    if (r.deadT > 12 && Math.hypot(r.x - p.x, r.z - p.z) > 120) { r.obj.root.visible = false; r.tag.visible = false; }
    if (r.deadT > 45) { r.rel = r.rel === 'enemy' && Math.random() < .5 ? 'enemy' : 'neutral'; r.met = r.rel === 'enemy'; r.lvl = Math.min(5, r.lvl + 1); spawnRival(r, 300, 800); }
    return;
  }
  const dP = Math.hypot(p.x - r.x, p.z - r.z);
  // keep the world lively: far-away rivals come back closer
  if (dP > (r.rel === 'team' ? 450 : 1000)) { r.farT += dt; if (r.farT > (r.rel === 'team' ? 4 : 25)) { r.farT = 0; if (r.rel === 'team' && !r.form) { spawnRival(r, 120, 220); r.rel = 'team'; r.tagKey = ''; } else if (r.rel !== 'team') spawnRival(r, 300, 700); } } else r.farT = 0;
  // first meeting
  if (!r.met && r.rel === 'neutral' && dP < 26 && !RV.ask && RV.askCD <= 0 && !MAP.open && p.wmode === 'land' && !PU.choosing) {
    r.met = true; const q = Math.random();
    if (q < .3) setRel(r, 'enemy', r.name + ' ANFALLER DIG!');
    else if (q < .8) { if (AudioSys.ctx) AudioSys.horn(.18); openAsk(r, 'ask'); return; }
    else { if (AudioSys.ctx) AudioSys.horn(.14); showMsg(r.name + ' TUTAR OCH KÖR VIDARE', 1.8, '#ffffff'); }
  }
  // targets
  r.scanT -= dt;
  if (r.scanT <= 0 || (r.tgt && !anyAlive(r.tgt))) { r.scanT = rand(.4, .7); r.tgt = chooseRivalTarget(r); }
  if (r.rel === 'team' && r.tgt === player) r.tgt = null;
  // transformations: enemies turn into tanks to fight you, the team takes the UFO up against saucers
  r.formCD -= dt;
  if (!r.form && r.formCD <= 0) {
    if (r.tgt === player && dP < 140 && r.x < WATER_X - 5) { r.formCD = rand(40, 70); if (Math.random() < .6) startRivalForm(r, 'tank', rand(16, 26)); }
    else if (r.tgt && r.tgt.saucer) { r.formCD = 30; startRivalForm(r, 'ufo', 60); }
    else if (r.tgt && (r.tgt.hippo || r.tgt.mutant || r.tgt.rival) && Math.random() < .3) { r.formCD = rand(50, 90); startRivalForm(r, 'tank', rand(12, 20)); }
    else r.formCD = rand(8, 15);
  }
  if (r.form) {
    updateRivalForm(r, dt);
    if (r.form && r.form.kind === 'ufo' && r.form.st === 'on' && !(r.tgt && r.tgt.saucer)) r.form.dur = Math.min(r.form.dur, 3);
  }
  const [gx, gz, stopD] = rivalGoal(r);
  const kind = r.form ? r.form.kind : null, morphing = r.form && r.form.st !== 'on';
  if (kind === 'ufo') rivalFly(r, gx, gz, dt, morphing);
  else if (kind === 'tank') rivalTank(r, gx, gz, stopD, dt, morphing);
  else rivalDrive(r, gx, gz, stopD, dt);
  if (r.x > WATER_X - 3 && kind !== 'ufo') { r.x = WATER_X - 3; if (r.vx > 0) r.vx = 0; }
  r.x = clamp(r.x, WX0 + 6, WATER_X + 670); r.z = clamp(r.z, WZ0 + 6, WZ1 - 6);
  // run over beasts
  if (kind !== 'ufo' && Math.abs(r.vf) > 6) for (const b of RV.beasts) if ((b.st === 'idle' || b.st === 'run') && Math.abs(b.x - r.x) < 3 && Math.abs(b.z - r.z) < 3 && Math.hypot(b.x - r.x, b.z - r.z) < r.W / 2 + .8 * b.K.size) beastHurt(b, 999, r, r.vx * .3, r.vz * .3);
  rivalShoot(r, dt);
  rivalVisual(r, dt);
}
function rivalDrive(r, gx, gz, stopD, dt) {
  const [tx, tz, sharp] = rivalSteerPoint(r, gx, gz);
  const dG = Math.hypot(gx - r.x, gz - r.z), want = Math.atan2(tx - r.x, tz - r.z), diff = angDiff(r.h, want), sp = r.vf;
  const stop = dG < stopD;
  const inp = { steer: clamp(diff * 2.4, -1, 1), thr: !stop && (Math.abs(diff) < 1.3 || sp < 5), brk: (stop && sp > 1.5) || (Math.abs(diff) > .8 && sp > 16) || (sharp && sp > 13), hb: Math.abs(diff) > 1.1 && sp > 12 };
  if (r.rel === 'team' && !r.tgt && !RV.mission) { const pv = Math.hypot(player.vx, player.vz); if (dG < 25 && sp > pv + 3) { inp.thr = false; inp.brk = true; } }
  if (r.revT > 0) { r.revT -= dt; inp.thr = false; inp.brk = true; inp.hb = false; inp.steer = -inp.steer; }
  else if (Math.abs(sp) < 1.2 && !stop) { r.stuckT += dt; if (r.stuckT > 1.4) { r.revT = 1.2; r.stuckT = 0; } }
  else r.stuckT = 0;
  const surf = surfaceAt(r.x, r.z);
  r.spec.surfDrag = surf === 'sand' ? .25 : surf === 'grass' ? .08 : 0;
  vehicleStep(r, inp, r.spec, dt);
  collideWorld(r, r.L, r.W);
  const e = 1.2, gxs = (groundH(r.x + e, r.z) - groundH(r.x - e, r.z)) / (2 * e), gzs = (groundH(r.x, r.z + e) - groundH(r.x, r.z - e)) / (2 * e);
  if (gxs || gzs) { r.vx -= 9.8 * gxs * dt * .85; r.vz -= 9.8 * gzs * dt * .85; }
  r.y = groundH(r.x, r.z); r.thr = inp.thr;
}
function rivalTank(r, gx, gz, stopD, dt, morphing) {
  const [tx, tz] = rivalSteerPoint(r, gx, gz), want = Math.atan2(tx - r.x, tz - r.z), diff = angDiff(r.h, want);
  if (!morphing) {
    r.h += clamp(diff * 2, -1, 1) * 1.1 * dt;
    const w = Math.hypot(gx - r.x, gz - r.z) < stopD + 8 ? 0 : Math.abs(diff) < .9 ? 15 : 3;
    r.vf += clamp(w - r.vf, -10 * dt, 5 * dt);
  } else r.vf *= Math.exp(-3 * dt);
  r.vx = Math.sin(r.h) * r.vf; r.vz = Math.cos(r.h) * r.vf;
  r.x += r.vx * dt; r.z += r.vz * dt;
  const res = pushCircle(r.x, r.z, 2.2); if (res.hit) { r.x = res.x; r.z = res.z; r.vf *= .4; }
  r.y = groundH(r.x, r.z);
}
function rivalFly(r, gx, gz, dt, morphing) {
  const u = r.form, t = r.tgt, tY = t && t.saucer ? t.y - 3 : groundH(r.x, r.z) + 16;
  let dx = gx - r.x, dz = gz - r.z; const d = Math.hypot(dx, dz) || 1;
  const keep = t && t.saucer ? 26 : 8, sp = morphing ? 0 : clamp((d - keep) * 1.5, -20, 38);
  r.vx += (dx / d * sp - r.vx) * Math.min(1, dt * 1.5); r.vz += (dz / d * sp - r.vz) * Math.min(1, dt * 1.5);
  if (!morphing || u.st === 'in') { u.vy += ((u.st === 'in' && u.t < .6 ? 3 : clamp(tY - r.y, -12, 12)) - u.vy) * Math.min(1, dt * 2); r.y += u.vy * dt; }
  r.y = Math.max(r.y, Math.max(0, groundH(r.x, r.z)));
  r.x += r.vx * dt; r.z += r.vz * dt;
  if (Math.hypot(r.vx, r.vz) > 2) r.h += angDiff(r.h, Math.atan2(r.vx, r.vz)) * Math.min(1, dt * 2);
  const res = pushCircle(r.x, r.z, 3, r.y + .5); if (res.hit) { r.x = res.x; r.z = res.z; }
  r.vf = Math.hypot(r.vx, r.vz);
}
function rivalShoot(r, dt) {
  const t = r.tgt, g = r.gun;
  g.flash.visible = false;
  r.cd -= dt;
  if (!t || !anyAlive(t)) { g.yaw.rotation.y += angDiff(g.yaw.rotation.y, Math.sin(stats.time * .6 + r.x) * .8) * Math.min(1, dt * 2); return; }
  anyPos(t, _rb);
  const u = r.form;
  if (u && u.st === 'on' && u.kind === 'tank') { // cannon
    u.cd -= dt; u.U.kick = Math.max(0, (u.U.kick || 0) - dt * 4); u.U.barrel.position.z = u.U.S.tz + u.U.S.TL * .4 - u.U.kick * .5; u.U.flash.visible = u.U.kick > .75;
    const d = Math.hypot(_rb.x - r.x, _rb.z - r.z), ang = Math.abs(angDiff(r.h, Math.atan2(_rb.x - r.x, _rb.z - r.z)));
    if (u.cd <= 0 && d < 110 && ang < .35) { u.U.tip.getWorldPosition(_ra); if (clearShot(_ra.x, _ra.y, _ra.z, _rb.x, _rb.y, _rb.z)) { u.cd = rand(2.4, 3.4); rivalShell(r, u.U, t); } }
    return;
  }
  if (u && u.kind === 'ufo') { // plasma bolts from the saucer belly
    if (u.st !== 'on' || r.cd > 0) return;
    const d = Math.hypot(_rb.x - r.x, _rb.y - r.y, _rb.z - r.z);
    if (d < 80 && clearShot(r.x, r.y + 1, r.z, _rb.x, _rb.y, _rb.z)) { r.cd = .22; rivalFire(r, r.x, r.y + 1.2, r.z, t, { range: 80, dmg: 10 + r.lvl * 2, acc: .65 }, '#60ff9a'); }
    return;
  }
  if (u) return;
  const st = rivalWeapon(r);
  g.tip.getWorldPosition(_ra);
  const d = _ra.distanceTo(_rb);
  if (d > st.range * 1.3) { g.yaw.rotation.y += angDiff(g.yaw.rotation.y, 0) * Math.min(1, dt * 2); return; }
  const local = g.root.worldToLocal(_rb.clone()), wantYaw = Math.atan2(local.x, local.z), wantPitch = -Math.atan2(local.y - .78, Math.hypot(local.x, local.z));
  g.yaw.rotation.y += angDiff(g.yaw.rotation.y, wantYaw) * Math.min(1, dt * 10);
  g.pitch.rotation.x += (clamp(wantPitch, -.9, .5) - g.pitch.rotation.x) * Math.min(1, dt * 10);
  if (r.cd <= 0 && d < st.range && Math.abs(angDiff(g.yaw.rotation.y, wantYaw)) < .25) {
    if (!clearShot(_ra.x, _ra.y, _ra.z, _rb.x, _rb.y, _rb.z)) { r.cd = .3; return; }
    r.cd = st.rate; g.flash.visible = true; g.flash.rotation.z = rand(0, 3);
    rivalFire(r, _ra.x, _ra.y, _ra.z, t, st, r.rel === 'enemy' ? '#ff7050' : r.rel === 'team' ? '#a0ffb0' : '#ffd060');
  }
}
function rivalVisual(r, dt) {
  const o = r.obj, u = r.form;
  o.root.position.set(r.x, r.y, r.z); o.root.rotation.y = r.h;
  if (u) {
    const e = clamp(u.t, 0, 1);
    o.tilt.rotation.y = u.st !== 'on' ? Math.sin(e * Math.PI) * 2.2 : 0;
    if (u.kind === 'ufo') { o.tilt.rotation.z = clamp(-r.vf * .004, -.2, .2) * e; o.tilt.position.y = Math.sin(stats.time * 2.2 + r.x) * .08 * e; if (u.U.ring) u.U.ring.rotation.y += dt * 3; }
    else { o.tilt.rotation.z = 0; o.tilt.position.y = 0; if (Math.abs(r.vf) > 3 && Math.random() < dt * 10 && Math.hypot(r.x - camera.position.x, r.z - camera.position.z) < 120) emitSmoke(r.x - Math.sin(r.h) * 2.5, r.y + .3, r.z - Math.cos(r.h) * 2.5, false); }
  } else {
    for (const w of o.wheels) { w.mesh.rotation.x += r.vf * dt / o.tire.radius; if (w.front) w.pivot.rotation.y = r.steer * .5; }
    o.tilt.rotation.z = clamp(r.vf * r.yaw * .006, -.07, .07);
    if (Math.hypot(r.x - camera.position.x, r.z - camera.position.z) < 90) emitExhaust(o, Math.min(1, (r.thr ? 22 : 6) * dt), r.vx, r.vz, false);
  }
  const top = u && u.kind === 'tank' ? 3.6 : u && u.kind === 'ufo' ? 4 : o.roof + 2.1;
  r.tag.position.set(r.x, r.y + top, r.z);
  const dc = Math.hypot(r.x - camera.position.x, r.z - camera.position.z);
  r.tag.visible = dc < 170; r.tag.scale.set(5.2 * clamp(dc / 30, 1, 2.6), 1.43 * clamp(dc / 30, 1, 2.6), 1);
  drawTag(r);
}

// ---------------------------------------------------------------- wild beast packs
const BEAST_KINDS = {
  wolf: { name: 'VARG', col: '#7c7c84', dark: '#4a4a50', size: 1, hp: 30, spd: 11.5, bite: 22, xp: 2,
    parts: [[.5, .55, 1.3, 0, .9, 0], [.4, .38, .45, 0, 1.18, .82], [.22, .2, .36, 0, 1.08, 1.15, 'd'], [.1, .2, .08, .13, 1.42, .74], [.1, .2, .08, -.13, 1.42, .74], [.13, .13, .65, 0, 1.0, -.88, 'd', -.6]],
    leg: [.14, .7, .7, .18, .45], eyes: [.1, 1.24, 1.05] },
  bear: { name: 'BJÖRN', col: '#5a3a22', dark: '#3a2414', size: 1.6, hp: 110, spd: 8.5, bite: 45, xp: 4,
    parts: [[.95, .95, 1.7, 0, 1.15, 0], [.62, .56, .58, 0, 1.45, 1.05], [.3, .26, .3, 0, 1.33, 1.42, 'd'], [.16, .16, .1, .22, 1.78, 1.0], [.16, .16, .1, -.22, 1.78, 1.0], [.2, .2, .2, 0, 1.3, -.9]],
    leg: [.3, .78, .78, .32, .58], eyes: [.14, 1.55, 1.34] },
  boar: { name: 'VILDSVIN', col: '#3c3128', dark: '#22201c', size: 1, hp: 45, spd: 10, bite: 26, xp: 2,
    parts: [[.58, .62, 1.25, 0, .72, 0], [.42, .44, .52, 0, .72, .78], [.24, .22, .26, 0, .62, 1.12, 'd'], [.05, .14, .05, .12, .66, 1.18, '#f4f0e0'], [.05, .14, .05, -.12, .66, 1.18, '#f4f0e0'], [.24, .14, 1.0, 0, 1.06, 0, 'd']],
    leg: [.13, .45, .45, .18, .4], eyes: [.1, .82, 1.02] },
  puma: { name: 'PUMA', col: '#c89a5a', dark: '#8a6a3a', size: 1.1, hp: 36, spd: 13, bite: 24, xp: 3,
    parts: [[.44, .48, 1.35, 0, .82, 0], [.36, .34, .4, 0, 1.02, .82], [.2, .17, .2, 0, .94, 1.08, '#e8d8b8'], [.09, .14, .06, .12, 1.24, .76], [.09, .14, .06, -.12, 1.24, .76], [.08, .08, 1.1, 0, .86, -1.15, 'd', -.25]],
    leg: [.13, .64, .64, .16, .48], eyes: [.09, 1.07, 1.03] },
};
const BEAST_GEO = {};
function beastGeo(kind) {
  if (BEAST_GEO[kind]) return BEAST_GEO[kind];
  const K = BEAST_KINDS[kind], P = [], G = [];
  for (const q of K.parts) boxPart(P, q[0], q[1], q[2], q[3], q[4], q[5], q[6] === 'd' ? K.dark : q[6] || K.col, q[7] || 0);
  const [ew, ey, ez] = K.eyes;
  for (const s of [-1, 1]) boxPart(G, .07, .06, .04, s * ew, ey, ez, '#ff2a10');
  const [lw, lh] = K.leg, lg = new THREE.BoxGeometry(lw, lh, lw); lg.translate(0, -lh / 2, 0);
  const lp = [{ g: lg, c: K.dark }];
  return (BEAST_GEO[kind] = { body: merge(P), eyes: merge(G), leg: merge(lp) });
}
const EYE_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
function makeBeast(kind) {
  const K = BEAST_KINDS[kind], G = beastGeo(kind), root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const body = new THREE.Mesh(G.body, M.vc); body.castShadow = true; tilt.add(body);
  tilt.add(new THREE.Mesh(G.eyes, EYE_MAT));
  const [, , top, lx, lz] = K.leg, legs = [];
  for (const sz of [1, -1]) for (const sx of [1, -1]) { const m = new THREE.Mesh(G.leg, M.vc); m.position.set(sx * lx, top, sz * lz); m.castShadow = true; tilt.add(m); legs.push({ m, ph: (sz > 0) === (sx > 0) ? 0 : Math.PI }); }
  scene.add(root);
  const b = { beast: true, kind, K, root, tilt, legs, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, s: 1, hp: 0, st: 'off', pack: null, t: 0, ph: rand(0, 6), biteCD: 0, deadT: 0, tgt: null, tx: 0, tz: 0, roll: 0 };
  RV.beasts.push(b);
  return b;
}
function getBeast(kind) { return RV.beasts.find(b => b.st === 'off' && b.kind === kind) || makeBeast(kind); }
function spawnPack(mission, cx, cz) {
  const p = player;
  if (cx === undefined) {
    let cand = nodesAround(p.x, p.z, mission ? 260 : 320, mission ? 620 : 950).filter(n => n[0] * CELL < WATER_X - 40 && (mission || !urbanNode(n[0], n[1])));
    if (!cand.length) cand = NODES.filter(n => n[0] * CELL < WATER_X - 40);
    const n = pick(cand); cx = n[0] * CELL + rand(-6, 6); cz = n[1] * CELL + rand(-6, 6);
  }
  const pack = { x: cx, z: cz, mission, members: [] };
  const mix = mission ? ['wolf', 'wolf', 'wolf', 'bear', 'boar', 'boar', 'puma', 'puma', 'wolf', 'bear', 'boar', 'puma'] : pick([['wolf', 'wolf', 'wolf', 'wolf', 'wolf'], ['boar', 'boar', 'boar', 'boar'], ['bear', 'puma', 'puma'], ['wolf', 'wolf', 'bear', 'boar']]);
  const n = mission ? randi(9, 12) : mix.length;
  for (let k = 0; k < n; k++) {
    const b = getBeast(mix[k % mix.length]);
    let x = cx, z = cz;
    for (let t = 0; t < 12; t++) { x = cx + rand(-14, 14); z = cz + rand(-14, 14); if (!pushCircle(x, z, 1.2).hit && x < WATER_X - 4) break; }
    Object.assign(b, { x, z, y: groundH(x, z), h: rand(0, 6.28), vx: 0, vz: 0, s: rand(.9, 1.15), hp: b.K.hp, st: 'idle', pack, t: rand(0, 3), deadT: 0, tgt: null, roll: 0, tx: x, tz: z });
    b.root.visible = true; b.root.scale.setScalar(b.s); b.tilt.rotation.set(0, 0, 0);
    pack.members.push(b);
  }
  RV.packs.push(pack);
  return pack;
}
function beastHurt(b, dmg, by, kx = 0, kz = 0) {
  if (b.st !== 'idle' && b.st !== 'run') return;
  b.hp -= dmg; b.vx += kx; b.vz += kz;
  if (Math.random() < .5) spawnBlood(b.x, b.y + .8, b.z, 5, kx * .2, kz * .2);
  if (by && b.st === 'idle') { b.st = 'run'; b.tgt = by; }
  if (b.hp <= 0) {
    b.st = 'dead'; b.deadT = 0; b.roll = Math.PI / 2 * (Math.random() < .5 ? 1 : -1);
    spawnBlood(b.x, b.y + .8, b.z, 26, kx * .3, kz * .3); spawnPool(b.x, b.z, b.K.size * 1.1);
    if (Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < 80) AudioSys.splat(.6);
    if (by === player) { addXP(b.K.xp); stats.beasts = (stats.beasts || 0) + 1; }
  }
}
function updateBeasts(dt) {
  const p = player, pv = Math.abs(p.vf);
  for (const b of RV.beasts) {
    if (b.st === 'off') continue;
    if (b.st === 'dead') {
      b.deadT += dt; const f = Math.exp(-3 * dt); b.vx *= f; b.vz *= f; b.x += b.vx * dt; b.z += b.vz * dt;
      b.tilt.rotation.z += (b.roll - b.tilt.rotation.z) * Math.min(1, dt * 6);
      b.root.position.set(b.x, groundH(b.x, b.z) + .1, b.z);
      if (b.deadT > 14) { b.st = 'off'; b.root.visible = false; }
      continue;
    }
    const K = b.K, far = Math.hypot(b.x - p.x, b.z - p.z);
    if (far > 500 && !(b.pack && b.pack.mission)) { b.root.visible = false; } else b.root.visible = true;
    b.biteCD -= dt;
    // who to attack: the player or the nearest rival close by
    if (b.st === 'idle' || (b.tgt && !anyAlive(b.tgt)) || (b.t -= dt) < 0) {
      b.t = rand(.5, 1);
      if (b.tgt && !anyAlive(b.tgt)) { b.tgt = null; b.st = 'idle'; }
      let best = null, bd = 46;
      if (wreckT === 0 && p.wmode !== 'under' && p.y - groundH(p.x, p.z) < 4 && far < bd) { best = player; bd = far; }
      for (const r of RV.list) { if (r.st !== 'drive' || (r.form && r.form.kind === 'ufo')) continue; const d = Math.hypot(r.x - b.x, r.z - b.z); if (d < bd * .9) { bd = d; best = r; } }
      if (best) { b.st = 'run'; b.tgt = best; } else if (b.st === 'run' && (!b.tgt || Math.hypot(b.tgt.x - b.x, b.tgt.z - b.z) > 60)) { b.st = 'idle'; b.tgt = null; }
    }
    let wx, wz, spd;
    if (b.st === 'run' && b.tgt) { wx = b.tgt.x; wz = b.tgt.z; spd = K.spd; }
    else {
      if (Math.hypot(b.tx - b.x, b.tz - b.z) < 1.5 || Math.random() < dt * .1) { b.tx = b.pack.x + rand(-14, 14); b.tz = b.pack.z + rand(-14, 14); }
      wx = b.tx; wz = b.tz; spd = 1.6;
    }
    const dx = wx - b.x, dz = wz - b.z, d = Math.hypot(dx, dz) || 1;
    const reach = 1.2 + K.size * .9 + (b.tgt && b.tgt !== player && b.tgt.W ? b.tgt.W / 2 : b.tgt === player ? p.W / 2 : 0);
    const go = b.st === 'run' && d < reach ? 0 : spd;
    b.vx += (dx / d * go - b.vx) * Math.min(1, dt * 4); b.vz += (dz / d * go - b.vz) * Math.min(1, dt * 4);
    b.x += b.vx * dt; b.z += b.vz * dt;
    const res = pushCircle(b.x, b.z, .5 * K.size); if (res.hit) { b.x = res.x; b.z = res.z; }
    if (b.x > WATER_X - 2) b.x = WATER_X - 2;
    b.y = groundH(b.x, b.z);
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > .3) b.h += angDiff(b.h, Math.atan2(b.vx, b.vz)) * Math.min(1, dt * 8);
    else if (b.tgt) b.h += angDiff(b.h, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
    // bite
    if (b.st === 'run' && b.tgt && d < reach + .6 && b.biteCD <= 0) {
      b.biteCD = 1.1; b.lunge = 1;
      if (b.tgt === player) { playerShot(K.bite); if (AudioSys.ctx) AudioSys.crash(4); }
      else if (b.tgt.rival) rivalHurt(b.tgt, K.bite * .5, null);
    }
    // run over by the player
    if (b.tgt === player || far < 6) {
      const hitR = p.W / 2 + .7 * K.size * b.s;
      if (far < hitR && pv > 6 && p.y - b.y < 2 && p.wmode === 'land') {
        beastHurt(b, 999, player, p.vx * .3, p.vz * .3); screenSplat(K.size > 1.3 ? .8 : .4);
        if (K.size > 1.3) { hurtPlayer(pv * .5, 1); p.vx *= .6; p.vz *= .6; shake = Math.min(1.2, shake + .6); showMsg('BJÖRNKROCK!', 1.6, '#ff4040'); }
        continue;
      }
    }
    // animate
    b.ph += dt * (2 + sp * 1.4); b.lunge = Math.max(0, (b.lunge || 0) - dt * 4);
    const amp = clamp(sp / K.spd, .08, 1) * .7;
    for (const l of b.legs) l.m.rotation.x = Math.sin(b.ph + l.ph) * amp;
    b.tilt.position.y = Math.abs(Math.sin(b.ph)) * .06 * amp; b.tilt.rotation.x = -b.lunge * .25;
    b.root.position.set(b.x, b.y, b.z); b.root.rotation.y = b.h;
  }
  // tidy packs
  for (let i = RV.packs.length - 1; i >= 0; i--) { const pk = RV.packs[i]; if (!pk.members.some(b => b.st === 'idle' || b.st === 'run')) RV.packs.splice(i, 1); }
  RV.packT -= dt;
  if (RV.packT <= 0) { RV.packT = 30; if (RV.packs.filter(k => !k.mission).length < 2) spawnPack(false); }
}

// ---------------------------------------------------------------- alien saucers with super lasers
function buildSaucer() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const P = [], G = [];
  const top = new THREE.CylinderGeometry(1.7, 4.6, .9, 20); top.translate(0, .45, 0); P.push({ g: top, c: '#8a8e96' });
  const bot = new THREE.CylinderGeometry(4.6, 2.1, .8, 20); bot.translate(0, -.4, 0); P.push({ g: bot, c: '#4a4c52' });
  const rim = new THREE.CylinderGeometry(4.75, 4.75, .22, 20); P.push({ g: rim, c: '#1e1f22' });
  const pod = new THREE.CylinderGeometry(1.0, 1.3, .5, 12); pod.translate(0, -.95, 0); P.push({ g: pod, c: '#2a2c30' });
  // the pilot: grey alien with huge black eyes
  const head = new THREE.SphereGeometry(.62, 10, 8); head.scale(1, 1.15, 1); head.translate(0, 1.55, .1); P.push({ g: head, c: '#a9b0ad' });
  const neck = new THREE.CylinderGeometry(.2, .35, .5, 8); neck.translate(0, .95, .05); P.push({ g: neck, c: '#9aa09e' });
  for (const s of [-1, 1]) { const e = new THREE.SphereGeometry(.2, 8, 6); e.scale(1, .62, .5); e.rotateZ(s * .5); e.translate(s * .26, 1.62, .66); P.push({ g: e, c: '#050505' }); }
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; const l = new THREE.BoxGeometry(.3, .16, .3); l.translate(Math.sin(a) * 4.55, .05, Math.cos(a) * 4.55); G.push({ g: l, c: '#ffffff' }); }
  const m1 = new THREE.Mesh(merge(P), M.vc); m1.castShadow = true; body.add(m1);
  body.add(new THREE.Mesh(merge(G), RV.lightMat));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#9fd8ff', transparent: true, opacity: .32, shininess: 90, specular: 0xffffff, envMap: ENV.rt[0].texture, reflectivity: .4, depthWrite: false }));
  dome.position.y = .8; body.add(dome);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(.95, 14), new THREE.MeshBasicMaterial({ color: '#ff3050', side: THREE.DoubleSide }));
  glow.rotation.x = Math.PI / 2; glow.position.y = -1.21; body.add(glow);
  const bg = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); bg.translate(0, -.5, 0);
  const beam = new THREE.Mesh(bg, RV.laserMat); beam.visible = false; beam.frustumCulled = false; scene.add(beam);
  const core = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: '#fff0f4', transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false })); core.visible = false; core.frustumCulled = false; scene.add(core);
  scene.add(root);
  const s = { saucer: true, root, body, beam, core, glow, x: 0, y: 0, z: 0, vx: 0, vz: 0, hp: 0, st: 'off', tx: 0, tz: 0, cd: 0, las: null, vy: 0, spin: 0, ph: rand(0, 6) };
  RV.saucers.push(s);
  return s;
}
function hideSaucer(s) { s.st = 'off'; s.root.visible = false; s.beam.visible = s.core.visible = false; s.las = null; }
function spawnSaucers(n, cx, cz) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const s = RV.saucers.find(q => q.st === 'off') || buildSaucer();
    const a = k / n * Math.PI * 2 + rand(-.3, .3), x = cx + Math.cos(a) * rand(40, 90), z = cz + Math.sin(a) * rand(40, 90);
    Object.assign(s, { x, z, y: saucerAlt(x, z) + 60, vx: 0, vz: 0, hp: 420, st: 'fly', tx: x, tz: z, cd: rand(2, 5), las: null, vy: 0, spin: 0, center: [cx, cz] });
    s.root.visible = true; s.body.rotation.set(0, 0, 0);
    out.push(s);
  }
  return out;
}
function saucerAlt(x, z) { return Math.max(Math.max(0, groundH(x, z)) + 30, maxHAt(x, z, 9) + 12); }
function saucerHurt(s, dmg, by) {
  if (s.st !== 'fly') return;
  s.hp -= dmg; s.hitT = .12;
  if (s.hp <= 0) {
    s.st = 'fall'; s.vy = 0; s.spin = rand(3, 6) * (Math.random() < .5 ? 1 : -1); s.las = null; s.beam.visible = s.core.visible = false;
    for (let k = 0; k < 30; k++) spawnSpark(s.x, s.y, s.z, 10);
    if (Math.hypot(s.x - camera.position.x, s.z - camera.position.z) < 300 && AudioSys.ctx) AudioSys.boom(.7);
    showMsg('TEFAT NEDSKJUTET!', 1.8, '#30e8ff');
    if (by === player) { addXP(8); stats.saucers = (stats.saucers || 0) + 1; }
  }
}
function saucerPickTarget(s) {
  const p = player, list = [];
  const dP = Math.hypot(p.x - s.x, p.z - s.z);
  if (dP < 120 && wreckT === 0) list.push([player, 1.6]);
  for (const r of RV.list) if (r.st === 'drive' && Math.hypot(r.x - s.x, r.z - s.z) < 110) list.push([r, r.rel === 'team' ? 1.5 : .8]);
  let tot = 1.2; for (const [, w] of list) tot += w;
  let q = Math.random() * tot;
  for (const [t, w] of list) { if ((q -= w) < 0) return t; }
  return null;   // burn the city: a random spot below
}
function updateSaucers(dt) {
  const p = player, T = stats.time;
  RV.lightMat.color.setHSL((T * .5) % 1, 1, .55 + Math.sin(T * 12) * .15);
  for (const s of RV.saucers) {
    if (s.st === 'off') continue;
    if (s.st === 'fall') {
      s.vy -= 18 * dt; s.y += s.vy * dt; s.x += s.vx * dt; s.z += s.vz * dt;
      s.body.rotation.y += s.spin * dt; s.body.rotation.z = Math.min(.9, s.body.rotation.z + dt * .8);
      if (Math.random() < dt * 30) emitSmoke(s.x + rand(-1, 1), s.y, s.z + rand(-1, 1), true);
      if (Math.random() < dt * 20) spawnSpark(s.x, s.y, s.z, 6);
      const g = Math.max(0, groundH(s.x, s.z));
      if (s.y < g + 1 || spInside(s.x, s.y, s.z)) { explode(s.x, Math.max(g, s.y), s.z, s); hideSaucer(s); }
      s.root.position.set(s.x, s.y, s.z);
      continue;
    }
    s.hitT = Math.max(0, (s.hitT || 0) - dt);
    // drift between points over the city, often right above you
    if (Math.hypot(s.tx - s.x, s.tz - s.z) < 8 || Math.random() < dt * .05) {
      const near = Math.random() < .55, c = near ? [p.x, p.z] : s.center;
      const a = rand(0, 6.28), d = near ? rand(25, 70) : rand(30, 200);
      s.tx = clamp(c[0] + Math.cos(a) * d, UX0, CITY + 60); s.tz = clamp(c[1] + Math.sin(a) * d, UZ0, UZ1);
    }
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz) || 1, sp = s.las ? 2 : 11;
    s.vx += (dx / d * sp - s.vx) * Math.min(1, dt); s.vz += (dz / d * sp - s.vz) * Math.min(1, dt);
    s.x += s.vx * dt; s.z += s.vz * dt;
    const ty = saucerAlt(s.x, s.z) + Math.sin(T * .8 + s.ph) * 2;
    s.y += (ty - s.y) * Math.min(1, dt * .8);
    s.body.rotation.y += dt * 1.4;
    s.body.rotation.z = clamp(-s.vx * .02, -.2, .2); s.body.rotation.x = clamp(s.vz * .02, -.2, .2);
    s.glow.material.color.set(s.hitT > 0 ? '#ffffff' : s.las && s.las.st === 'charge' ? (Math.floor(T * 20) % 2 ? '#ff3050' : '#ffd0d8') : '#ff3050');
    s.root.position.set(s.x, s.y, s.z);
    // super laser
    s.cd -= dt;
    if (!s.las && s.cd <= 0) {
      const t = saucerPickTarget(s);
      let lx, ly, lz;
      if (t) { anyPos(t, _ra); lx = _ra.x; ly = _ra.y - .8; lz = _ra.z; }
      else { lx = s.x + rand(-45, 45); lz = s.z + rand(-45, 45); ly = Math.max(0, groundH(lx, lz)); }
      s.las = { st: 'charge', t: 0, tgt: t, x: lx, y: ly, z: lz };
      if (AudioSys.ctx && Math.hypot(s.x - camera.position.x, s.z - camera.position.z) < 220) AudioSys.laser(false);
    }
    if (s.las) {
      const L = s.las; L.t += dt;
      if (L.st === 'charge') {
        if (L.tgt && anyAlive(L.tgt)) { anyPos(L.tgt, _ra); L.x += (_ra.x - L.x) * Math.min(1, dt * 1.8); L.z += (_ra.z - L.z) * Math.min(1, dt * 1.8); L.y += (_ra.y - .8 - L.y) * Math.min(1, dt * 1.8); }
        if (L.t > 1.3) { L.st = 'fire'; L.t = 0; L.boom = false; if (AudioSys.ctx && Math.hypot(s.x - camera.position.x, s.z - camera.position.z) < 260) AudioSys.laser(true); }
      } else if (L.st === 'fire') {
        if (!L.boom && L.t > .06) { L.boom = true; explode(L.x, L.y, L.z, s); spawnPool(L.x, L.z, 2.2); }
        if (L.t > .55) { s.las = null; s.cd = rand(4, 7.5); }
      }
      drawBeam(s);
    } else { s.beam.visible = s.core.visible = false; }
  }
}
const _bd = new THREE.Vector3(), _bu = new THREE.Vector3(0, -1, 0);
function drawBeam(s) {
  const L = s.las; if (!L) return;
  const sx = s.x, sy = s.y - 1.2, sz = s.z;
  _bd.set(L.x - sx, L.y - sy, L.z - sz); const len = _bd.length(); _bd.normalize();
  for (const m of [s.beam, s.core]) { m.visible = true; m.position.set(sx, sy, sz); m.quaternion.setFromUnitVectors(_bu, _bd); }
  const fire = L.st === 'fire', w = fire ? 1.1 * (1 - L.t / .55) + .3 : .1 + Math.random() * .06;
  s.beam.scale.set(w, len, w); s.core.scale.set(w * .35, len, w * .35);
  s.core.visible = fire;
  RV.laserMat.opacity = fire ? .9 : .55 + Math.random() * .3;
  if (fire && Math.random() < .6) spawnSpark(L.x, L.y + .3, L.z, 8);
}

// ---------------------------------------------------------------- team missions
function startMission() {
  const p = player, type = RV.lastType === 'beasts' ? 'aliens' : RV.lastType === 'aliens' ? 'beasts' : pick(['beasts', 'aliens']);
  RV.lastType = type;
  let M;
  if (type === 'beasts') {
    const pack = spawnPack(true);
    M = { type, pack, x: pack.x, z: pack.z, total: pack.members.length, t: 0 };
    showMsg('UPPDRAG: UTROTA VILDDJURSFLOCKEN!', 3, '#39ff88');
  } else {
    // saucers attack the part of the city closest to you
    const cx = clamp(p.x, UX0 + 100, CITY - 80), cz = clamp(p.z, UZ0 + 100, UZ1 - 100);
    const list = spawnSaucers(randi(3, 4), cx, cz);
    M = { type, list, x: cx, z: cz, total: list.length, t: 0 };
    showMsg('UPPDRAG: TEFAT ATTACKERAR STADEN!', 3, '#30e8ff');
    if (AudioSys.ctx) AudioSys.alarm();
  }
  RV.mission = M;
  setWaypoint(M.x, M.z, true);
}
function missionLeft(M) { return M.type === 'beasts' ? M.pack.members.filter(b => b.st === 'idle' || b.st === 'run').length : M.list.filter(s => s.st === 'fly').length; }
function updateMission(dt) {
  const team = RV.list.filter(r => r.rel === 'team' && r.st === 'drive');
  const M = RV.mission, el = $('mission');
  if (!M) {
    if (team.length && RV.missionT > 0 && (RV.missionT -= dt) <= 0) startMission();
    el.classList.add('hidden');
    return;
  }
  M.t += dt;
  const left = missionLeft(M);
  // follow the action with the waypoint
  if (M.type === 'aliens') { const s = M.list.find(q => q.st === 'fly'); if (s) { M.x = s.x; M.z = s.z; } }
  else { const b = M.pack.members.find(q => q.st === 'idle' || q.st === 'run'); if (b) { M.x = b.x; M.z = b.z; } }
  if (ROUTE.wp && Math.floor(M.t * 2) !== Math.floor((M.t - dt) * 2)) { const dd = Math.hypot(player.x - M.x, player.z - M.z); if (dd > 40) setWaypoint(M.x, M.z, true); else clearWaypoint(); }
  el.classList.remove('hidden');
  el.innerHTML = (M.type === 'beasts' ? 'UPPDRAG: DÖDA FLOCKEN' : 'UPPDRAG: SKJUT NER TEFATEN') + `<small>KVAR ${left}/${M.total} · ${Math.round(Math.hypot(player.x - M.x, player.z - M.z))} M</small>`;
  if (left === 0) {
    showMsg('UPPDRAG KLART! +XP', 3, '#39ff88'); addXP(25); stats.missions = (stats.missions || 0) + 1;
    if (AudioSys.ctx) { AudioSys.powerUp(1.2); AudioSys.horn(.15); }
    for (const r of team) r.lvl = Math.min(5, r.lvl + 1);
    if (PU.crowns.length) { const p = player, cr = PU.crowns[1] || PU.crowns[0], fx = Math.sin(p.h), fz = Math.cos(p.h); cr.x = p.x + fx * 25; cr.z = p.z + fz * 25; cr.y = formFloor(cr.x, cr.z, p.y + 2) + 1.3; cr.under = false; cr.m.position.set(cr.x, cr.y, cr.z); cr.m.userData.beam.visible = true; }
    RV.mission = null; RV.missionT = 25; clearWaypoint();
  } else if (M.t > 300) {
    showMsg('UPPDRAGET MISSLYCKADES', 2.6, '#ff6a2a');
    if (M.type === 'aliens') for (const s of M.list) if (s.st === 'fly') { s.st = 'leave'; }
    RV.mission = null; RV.missionT = 30; clearWaypoint();
  }
}

// ---------------------------------------------------------------- per frame
function updateRivals(dt) {
  if (!RV.built) return;
  RV.askCD -= dt;
  for (const r of RV.list) updateRival(r, dt);
  updateBeasts(dt);
  updateSaucers(dt);
  for (const s of RV.saucers) if (s.st === 'leave') { s.y += dt * 25; s.root.position.y = s.y; s.beam.visible = s.core.visible = false; if (s.y > 400) hideSaucer(s); }
  updateRivalTracers(dt);
  updateMission(dt);
  RV.hud -= dt;
  if (RV.hud <= 0) {
    RV.hud = .3;
    const team = RV.list.filter(r => r.rel === 'team' && r.st === 'drive'), foes = RV.list.filter(r => r.rel === 'enemy' && r.st === 'drive');
    $('teamList').innerHTML = team.map(r => `<div style="color:#39ff88">★ ${r.name} ${'▮'.repeat(Math.ceil(r.hp / r.maxHp * 5))}</div>`).join('') + (foes.length ? `<div style="color:#ff5050">☠ FIENDER: ${foes.map(r => r.name).join(', ')}</div>` : '');
  }
}

// ---------------------------------------------------------------- radar & map
function drawRivalsMap(g) {
  if (!RV.built) return;
  for (const r of RV.list) {
    if (r.st !== 'drive') continue;
    g.fillStyle = r.rel === 'team' ? '#39ff88' : r.rel === 'enemy' ? '#ff3030' : '#ff9ae0';
    g.save(); g.translate(r.x, r.z); g.rotate(Math.PI / 4); g.fillRect(-8, -8, 16, 16); g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeRect(-8, -8, 16, 16); g.restore();
  }
  g.fillStyle = '#ff6a2a';
  for (const b of RV.beasts) if (b.st === 'idle' || b.st === 'run') g.fillRect(b.x - 4, b.z - 4, 8, 8);
  for (const s of RV.saucers) if (s.st === 'fly') { g.fillStyle = '#c070ff'; g.beginPath(); g.arc(s.x, s.z, 12, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
}
function drawRivalsBig(g, px) {
  if (!RV.built) return;
  g.font = `${px(11)}px "Press Start 2P",monospace`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  for (const b of RV.beasts) if (b.st === 'idle' || b.st === 'run') { g.fillStyle = '#ff6a2a'; g.fillRect(b.x - px(3), b.z - px(3), px(6), px(6)); }
  for (const s of RV.saucers) if (s.st === 'fly') { g.fillStyle = '#c070ff'; g.beginPath(); g.arc(s.x, s.z, px(8), 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = px(2); g.stroke(); }
  for (const r of RV.list) {
    if (r.st !== 'drive') continue;
    const c = r.rel === 'team' ? '#39ff88' : r.rel === 'enemy' ? '#ff3030' : '#ff9ae0';
    g.fillStyle = c; g.beginPath(); g.arc(r.x, r.z, px(6), 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = px(2); g.stroke();
    g.fillStyle = '#000'; g.fillText(r.name, r.x + px(1), r.z - px(8)); g.fillStyle = c; g.fillText(r.name, r.x, r.z - px(9));
  }
  if (RV.mission) { const M = RV.mission; g.strokeStyle = '#39ff88'; g.lineWidth = px(3); g.beginPath(); g.arc(M.x, M.z, px(22 + Math.sin(performance.now() / 150) * 4), 0, 7); g.stroke(); }
}
function drawMissionRim(g, cx, cy, R, k) {
  const M = RV.built && RV.mission; if (!M) return;
  const p = player, ch = Math.cos(p.h), sh = Math.sin(p.h), a = -ch * k, b = -sh * k, cc = sh * k, d = -ch * k;
  const dx = M.x - p.x, dz = M.z - p.z, sx = cx + a * dx + cc * dz, sy = cy + b * dx + d * dz, r = Math.hypot(sx - cx, sy - cy);
  if (r < R - 12) return;
  const ux = (sx - cx) / r, uy = (sy - cy) / r, x = cx + ux * (R - 12), y = cy + uy * (R - 12);
  g.save(); g.translate(x, y); g.rotate(Math.atan2(uy, ux));
  g.fillStyle = M.type === 'aliens' ? '#c070ff' : '#39ff88'; g.strokeStyle = '#000'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(10, 0); g.lineTo(-7, -8); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
}

// ---------------------------------------------------------------- sounds
AudioSys.laser = function (fire) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, o = c.createOscillator(); o.type = fire ? 'sawtooth' : 'sine';
  if (fire) { o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(90, t + .6); }
  else { o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(1400, t + 1.3); }
  const g = this.gain(0); g.gain.linearRampToValueAtTime(fire ? .22 : .07, t + .05); g.gain.linearRampToValueAtTime(0, t + (fire ? .65 : 1.3));
  o.connect(g).connect(this.master); o.start(t); o.stop(t + 1.4);
};
