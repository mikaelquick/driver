'use strict';
/* =====================================================================
   POWER-UPS  —  king crowns spread over the map (radar), pick one and
   choose an upgrade that is mounted on the vehicle (roof machine gun)
   ===================================================================== */
const PU = { built: false, crowns: [], choosing: false, opts: [], sel: 0, gun: null, lvl: {}, relocT: 0, wrecks: [] };
const CROWN_N = 12;
// ---------------------------------------------------------------- levels: kills give XP, a level-up gives a pick (not too often)
const LV = { lvl: 1, xp: 0, pending: 0, delay: 0 };
const xpNeed = () => 40 + (LV.lvl - 1) * 30;
function addXP(n) {
  LV.xp += n;
  while (LV.xp >= xpNeed()) { LV.xp -= xpNeed(); LV.lvl++; LV.pending++; LV.delay = 1.2; showMsg('NIVÅ ' + LV.lvl + '!', 2, '#ffd84a'); if (AudioSys.ctx) AudioSys.powerUp(1.4); }
}

// upgrade catalogue — more can be added later, the picker shows up to 3
const POWERS = [
  { id: 'shot', weapon: true, name: 'HAGELGEVÄR', icon: 'shot', max: 5,
    desc: l => l === 0 ? 'Hagelgevär på taket. Kort räckvidd men en svärm av hagel som slår hårt på nära håll.' : `Snabbare omladdning, fler hagel och mer skada. (NIVÅ ${l + 1})` },
  { id: 'gun', weapon: true, name: 'KULSPRUTA', icon: 'gun', max: 5,
    desc: l => l === 0 ? 'Monteras på taket. Skjuter automatiskt på poliser som jagar dig – men bara när den ser dem.' : `Snabbare eld, längre räckvidd och mer skada. (NIVÅ ${l + 1})` },
  { id: 'shield', name: 'SKÖLD', icon: 'shield', max: 3,
    desc: l => l === 0 ? 'En genomskinlig blå sköld runt fordonet som tar emot skada och laddas upp igen när du inte blir träffad.' : `Starkare sköld som laddas snabbare. (NIVÅ ${l + 1})` },
  { id: 'tank', form: true, name: 'TANK', icon: 'tank', max: 1,
    desc: () => 'Tryck C så formar sig ditt fordon om till en stor stridsvagn – i samma färger. Kör över bilar och skjut med SPACE. C igen för att förvandlas tillbaka.' },
  { id: 'spider', form: true, name: 'SPINDEL', icon: 'spider', max: 1,
    desc: () => 'Tryck X så blir ditt fordon en jättespindel i samma färger. Klättra på väggar, svinga i nät med SPACE, hoppa med SHIFT. X igen för att bli fordon.' },
  { id: 'ufo', form: true, name: 'RYMDSKEPP', icon: 'ufo', max: 1,
    desc: () => 'Tryck F så formar sig ditt fordon om till ett flygande tefat med glaskupol – i samma färger. F igen för att förvandlas tillbaka.' },
];

// ---------------------------------------------------------------- crowns
function buildCrownMesh() {
  const P = [], G = [], gold = '#ffc81e', dgold = '#c8901a';
  const band = new THREE.CylinderGeometry(.62, .55, .38, 10, 1, true); band.translate(0, .19, 0); P.push({ g: band, c: gold });
  const inner = new THREE.CylinderGeometry(.6, .53, .38, 10, 1, true); inner.scale(-1, 1, 1); inner.translate(0, .19, 0); P.push({ g: inner, c: dgold });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2, s = new THREE.ConeGeometry(.17, .5, 4); s.translate(Math.sin(a) * .58, .6, Math.cos(a) * .58); P.push({ g: s, c: gold });
    const b = new THREE.SphereGeometry(.08, 6, 4); b.translate(Math.sin(a) * .58, .88, Math.cos(a) * .58); G.push({ g: b, c: '#fff6c0' });
    const gem = new THREE.BoxGeometry(.13, .13, .06); gem.rotateY(a); gem.translate(Math.sin(a) * .63, .2, Math.cos(a) * .63); G.push({ g: gem, c: i % 2 ? '#ff2a4a' : '#30a0ff' });
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge(P), M.vc)); g.add(new THREE.Mesh(merge(G), M.glow));
  // light pillar so crowns are visible from far away
  const beamG = new THREE.CylinderGeometry(.35, .9, 26, 8, 1, true); beamG.translate(0, 13, 0);
  const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const holder = new THREE.Group(); holder.add(g); holder.add(beam);
  holder.userData.spin = g; holder.userData.beam = beam;
  g.scale.setScalar(1.5);
  return holder;
}
function buildPowerups() {
  if (PU.built) return; PU.built = true;
  for (let i = 0; i < CROWN_N; i++) { const m = buildCrownMesh(); scene.add(m); PU.crowns.push({ m, x: 0, y: 0, z: 0, under: false, ph: rand(0, 6) }); }
  // own tracer pool for the player's gun
  const tg = new THREE.BoxGeometry(.08, .08, 2.2); tg.translate(0, 0, -1.1);
  PU.trIM = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: '#ffe070' }), 96);
  PU.trIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); PU.trIM.frustumCulled = false; scene.add(PU.trIM);
  PU.tr = []; for (let i = 0; i < 96; i++) { PU.trIM.setMatrixAt(i, L_ZERO); PU.tr.push({ life: 0 }); }
  PU.ti = 0;
  // picker UI
  document.querySelectorAll('#puCards').forEach(el => el.addEventListener('click', e => { const c = e.target.closest('.puCard'); if (c) choosePower(+c.dataset.i); }));
}
function placeCrown(cr, near) {
  const p = player;
  for (let tries = 0; tries < 40; tries++) {
    let x, z;
    if (near) { const a = rand(0, 6.28), d = rand(110, 650); x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; }
    else { x = rand(WX0 + 30, WATER_X + 600); z = rand(WZ0 + 30, WZ1 - 30); }
    if (x < WX0 + 20 || x > WATER_X + 640 || z < WZ0 + 20 || z > WZ1 - 20) continue;
    if (pushCircle(x, z, 3).hit) continue;
    const g = groundH(x, z);
    let y, under = false;
    if (x > WATER_X && g < -.6) {
      if (g < -4 && Math.random() < .45) { y = g + 1.7; under = true; }   // on the sea floor
      else y = 1.3;                                                          // floating at car height
    } else y = g + 1.3;
    if (PU.crowns.some(o => o !== cr && Math.hypot(o.x - x, o.z - z) < 120)) continue;
    Object.assign(cr, { x, y, z, under });
    cr.m.position.set(x, y, z); cr.m.visible = true; cr.m.userData.beam.visible = !under;
    return;
  }
}
function resetPowerups() {
  buildPowerups();
  PU.lvl = {}; PU.choosing = false; LV.lvl = 1; LV.xp = 0; LV.pending = 0; $('puPick').classList.add('hidden');
  PU.gun = null; PU.weapon = null; PU.weapons = []; PU.bossPickT = 0; PU.bossPicks = 0; PU.wrecks.length = 0;
  resetForms(); resetShield();
  for (const t of PU.tr) t.life = 0;
  for (let i = 0; i < PU.crowns.length; i++) placeCrown(PU.crowns[i], i < 8);
  // every transformation is unlocked from the start
  for (const k of ['ufo', 'tank', 'spider', 'robot']) { PU.lvl[k] = 1; document.body.classList.add('has-' + k); }
  spawnWeaponCoins();
  for (const c of traffic) c.hp = 100;
}

// ---------------------------------------------------------------- weapon coins (start of the round)
// two round coins lie ahead: drive over one to get that roof weapon
PU.coins = [];
function coinTexture(kind) {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#ffc81e'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.fillStyle = '#1a2030'; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.fill();
  const img = new Image(); img.src = weaponIcon(kind);
  const t = texFrom(c, false, false);
  img.onload = () => { g.save(); g.beginPath(); g.arc(128, 128, 104, 0, 7); g.clip(); g.drawImage(img, -62, 6, 380, 253); g.restore(); g.lineWidth = 10; g.strokeStyle = '#c8901a'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); t.needsUpdate = true; };
  return t;
}
function spawnWeaponCoins() {
  for (const c of PU.coins) scene.remove(c.m);
  PU.coins = [];
  const p = player, fx = Math.sin(p.h), fz = Math.cos(p.h), rx = -fz, rz = fx;
  ['gun', 'shot'].forEach((kind, i) => {
    const s = i ? 1 : -1;
    let x = p.x + fx * 30 + rx * 4 * s, z = p.z + fz * 30 + rz * 4 * s;
    const g = groundH(x, z), y = (x > WATER_X && g < -.6 ? 0 : g) + 2.1;
    const m = new THREE.Group(), spin = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, .3, 28), new THREE.MeshLambertMaterial({ color: '#ffc81e', emissive: '#4a3000' }));
    rim.rotation.x = Math.PI / 2; spin.add(rim);
    const tex = coinTexture(kind), faceM = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    for (const side of [1, -1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(1.95, 28), faceM); f.position.z = side * .18; if (side < 0) f.rotation.y = Math.PI; spin.add(f); }
    m.add(spin);
    const beamG = new THREE.CylinderGeometry(.3, .8, 18, 8, 1, true); beamG.translate(0, 9, 0);
    m.add(new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    m.position.set(x, y, z); scene.add(m);
    PU.coins.push({ kind, m, spin, x, y, z, ph: i * 1.5 });
  });
}
function updateCoins(dt) {
  if (!PU.coins.length) return;
  const p = player, r = p.air ? 6 : 3.6;
  for (const c of PU.coins) {
    c.m.rotation.y = Math.atan2(p.x - c.x, p.z - c.z); c.spin.rotation.y = Math.sin(stats.time * 1.6 + c.ph) * .45; c.spin.position.y = Math.sin(stats.time * 2.4 + c.ph) * .25;
    if (Math.hypot(c.x - p.x, c.y - (p.y + 1.2), c.z - p.z) < r) {
      PU.weapons = [c.kind]; PU.lvl[c.kind] = 1; mountGun();
      for (let k = 0; k < 18; k++) spawnSpark(c.x, c.y, c.z, 6);
      if (AudioSys.ctx) AudioSys.powerUp(1.4);
      showMsg(c.kind === 'shot' ? 'HAGELGEVÄR!' : 'KPIST!', 2, '#ffd84a');
      for (const o of PU.coins) scene.remove(o.m);
      PU.coins = [];
      return;
    }
  }
}
// crowns and level-ups upgrade automatically (no menus): weapon first, then the shield
function autoUpgrade() {
  if (!PU.weapon) { PU.weapons = ['gun']; PU.lvl.gun = 1; mountGun(); showMsg('KPIST!', 2, '#ffd84a'); for (const o of PU.coins) scene.remove(o.m); PU.coins = []; return; }
  const kind = [...new Set(PU.weapons)].sort((a, b) => wLvl(a) - wLvl(b))[0];   // the weakest weapon kind gets the level
  const wl = wLvl(kind), sl = PU.lvl.shield || 0;
  const name = kind === 'shot' ? 'HAGELGEVÄR' : 'KPIST';
  if (wl < 5 && (sl >= 3 || wl <= sl + 1)) { PU.lvl[kind] = wl + 1; mountGun(); showMsg(`${name} NIVÅ ${wl + 1}!`, 2, '#ffd84a'); }
  else if (sl < 3) { PU.lvl.shield = sl + 1; SHIELD.charge = shieldCap(); SHIELD.down = false; SHIELD.flash = 1; document.body.classList.add('hasShield'); showMsg(sl ? `SKÖLD NIVÅ ${sl + 1}!` : 'SKÖLD!', 2, '#5ac8ff'); }
  else { showMsg('MAXAD!', 1.5, '#ffd84a'); return; }
  if (AudioSys.ctx) AudioSys.powerUp(1.2);
}
// ---------------------------------------------------------------- picker
// card pictures for the roof weapons: render the real turret model sitting on a car roof
const WICON = {};
function weaponIcon(kind) {
  if (WICON[kind]) return WICON[kind];
  if (!WICON.r) { WICON.c = document.createElement('canvas'); WICON.c.width = 240; WICON.c.height = 160; WICON.r = new THREE.WebGLRenderer({ canvas: WICON.c, antialias: false, alpha: true, preserveDrawingBuffer: true }); }
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1.5, .1, 50);
  sc.add(new THREE.AmbientLight('#ffffff', .55)); const dl = new THREE.DirectionalLight('#fff4e0', .9); dl.position.set(3, 5, 4); sc.add(dl);
  const T = buildTurret(kind === 'shot');
  const R = []; boxPart(R, 1.6, .2, 1.5, 0, -.1, -.1, '#c03040'); boxPart(R, 1.45, .06, 1.35, 0, .02, -.1, '#1a1a20');   // a slice of car roof
  T.root.add(new THREE.Mesh(merge(R), M.vc));
  T.yaw.rotation.y = -.75; T.pitch.rotation.x = -.1; sc.add(T.root);
  cam.position.set(1.9, 1.45, 2.3); cam.lookAt(.15, .72, .45);
  WICON.r.setClearColor(0x000000, 0); WICON.r.render(sc, cam);
  WICON[kind] = WICON.c.toDataURL();
  return WICON[kind];
}
function openChoice(starter = false) {
  const avail = starter ? POWERS.filter(pw => pw.weapon) : POWERS.filter(pw => (PU.lvl[pw.id] || 0) < pw.max && !(pw.weapon && PU.weapon && pw.id !== PU.weapon));
  if (!avail.length) { showMsg('MAXAD!', 1.5, '#ffd84a'); return; }
  const opts = starter ? avail : avail.sort(() => Math.random() - .5).slice(0, 3);
  PU.opts = opts; PU.sel = 0; PU.choosing = true;
  $('puPick').classList.toggle('starter', starter);
  $('puCards').innerHTML = opts.map((pw, i) => {
    const l = PU.lvl[pw.id] || 0;
    const icon = pw.weapon ? `<img class="puImg" src="${weaponIcon(pw.id)}">` : `<div class="puIcon pu-${pw.icon}"><i></i><b></b></div>`;
    if (starter) return `<button class="puCard ${i === 0 ? 'on' : ''}" data-i="${i}">${icon}</button>`;
    return `<button class="puCard ${i === 0 ? 'on' : ''}" data-i="${i}">${icon}<div class="puName">${pw.name}</div><div class="puLvl">${l ? 'NIVÅ ' + (l + 1) : 'NY!'}</div><div class="puDesc">${pw.desc(l)}</div><div class="puKey">${IS_MOBILE ? 'TRYCK' : '[' + (i + 1) + ']'}</div></button>`;
  }).join('');
  $('puPick').classList.remove('hidden');
  for (const k in keys) keys[k] = false;
  if (typeof resetTouch === 'function') resetTouch();
  if (engineSnd) engineSnd.setVol(0);
}
// after every defeated monster: pick one more roof weapon (up to MAX_GUNS, then it levels that weapon up)
function bossReward() { PU.bossPicks = (PU.bossPicks || 0) + 1; if (!(PU.bossPickT > 0)) PU.bossPickT = 2.6; }
function openWeaponChoice() {
  const n = PU.weapons.length, full = n >= MAX_GUNS;
  PU.opts = ['gun', 'shot'].map(id => {
    const name = id === 'shot' ? 'HAGELGEVÄR' : 'KPIST', have = PU.weapons.filter(k => k === id).length;
    return { id, extra: true, name, desc: full ? `Taket är fullt (${MAX_GUNS} vapen). Ger ${name} en nivå till.` : `Montera ${have ? 'en till ' : ''}${name.toLowerCase()} på taket. Du har ${have} st – nu blir det ${have + 1}.` };
  });
  PU.sel = 0; PU.choosing = true;
  $('puPick').classList.remove('starter');
  $('puCards').innerHTML = PU.opts.map((pw, i) => `<button class="puCard ${i === 0 ? 'on' : ''}" data-i="${i}"><img class="puImg" src="${weaponIcon(pw.id)}"><div class="puName">${pw.name}</div><div class="puLvl">${full ? 'NIVÅ ' + Math.min(5, wLvl(pw.id) + 1) : 'VAPEN ' + (n + 1)}</div><div class="puDesc">${pw.desc}</div><div class="puKey">${IS_MOBILE ? 'TRYCK' : '[' + (i + 1) + ']'}</div></button>`).join('');
  $('puPick').classList.remove('hidden');
  for (const k in keys) keys[k] = false;
  if (typeof resetTouch === 'function') resetTouch();
  if (engineSnd) engineSnd.setVol(0);
  showMsg('MONSTER BESEGRAT – VÄLJ ETT VAPEN!', 3, '#ffd84a');
}
function markChoice() { document.querySelectorAll('#puCards .puCard').forEach((b, i) => b.classList.toggle('on', i === PU.sel)); }
function choosePower(i) {
  if (!PU.choosing) return;
  const pw = PU.opts[i]; if (!pw) return;
  if (pw.extra) { // boss reward: one more gun on the rack
    PU.choosing = false; $('puPick').classList.add('hidden');
    const added = addWeapon(pw.id);
    showMsg(added ? `${pw.name} MONTERAT! (${PU.weapons.length} VAPEN)` : `${pw.name} NIVÅ ${wLvl(pw.id)}!`, 2.4, '#ffd84a');
    if (AudioSys.ctx) AudioSys.powerUp(1.4);
    last = performance.now();
    return;
  }
  const l = (PU.lvl[pw.id] || 0) + 1; PU.lvl[pw.id] = l;
  PU.choosing = false; $('puPick').classList.add('hidden');
  if (pw.id === 'shield') { SHIELD.charge = shieldCap(); SHIELD.down = false; SHIELD.flash = 1; document.body.classList.add('hasShield'); showMsg(l === 1 ? 'SKÖLD AKTIVERAD!' : `SKÖLD NIVÅ ${l}!`, 2.2, '#5ac8ff'); }
  if (pw.form) { document.body.classList.add('has-' + pw.id); showMsg((IS_MOBILE ? 'TRYCK ' + { ufo: 'UFO', tank: 'TANK', spider: 'SPINDEL', robot: 'ROBOT' }[pw.id] : 'TRYCK ' + FORM_KEYS[pw.id]) + ' FÖR ' + pw.name + '!', 3, FORMS[pw.id].col); }
  if (pw.weapon) { PU.weapons = [pw.id]; mountGun(); showMsg(l === 1 ? pw.name + ' MONTERAT!' : `${pw.name} NIVÅ ${l}!`, 2.2, '#ffd84a'); }
  if (AudioSys.ctx) AudioSys.powerUp(1.4);
  last = performance.now();
}
function choiceKey(e) {
  if (!PU.choosing) return false;
  const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
  if (n !== undefined) choosePower(n);
  else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { PU.sel = (PU.sel + PU.opts.length - 1) % PU.opts.length; markChoice(); }
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') { PU.sel = (PU.sel + 1) % PU.opts.length; markChoice(); }
  else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') choosePower(PU.sel);
  return true;
}

// ---------------------------------------------------------------- machine gun
function gunMount(p) {
  const o = p.obj;
  if (p.spider) return [o.tilt, 0, .62, .3, .8];
  if (p.air === 'heli') return [o.tilt, 0, .48, 2.55, .9];
  if (p.air === 'plane') return [o.tilt, 0, 3.15, -2.3, 1];
  return [o.tilt, 0, (o.topY || 1.5) - .05, -.15, 1.3];
}
function buildTurret(shot) {
  const root = new THREE.Group(), yaw = new THREE.Group(), pitch = new THREE.Group();
  const B = [], dark = '#2a2c30', steel = '#55595f';
  boxPart(B, .7, .14, .7, 0, .07, 0, dark);
  const base = new THREE.Mesh(merge(B), M.vc); root.add(base);
  const Y = []; boxPart(Y, .16, .5, .16, 0, .35, 0, steel); boxPart(Y, .5, .12, .3, 0, .62, 0, dark);
  yaw.add(new THREE.Mesh(merge(Y), M.vc)); yaw.position.y = 0;
  const Pp = [];
  if (shot) { // double-barrel shotgun with a wooden stock and pump
    boxPart(Pp, .3, .26, .55, 0, 0, -.05, dark); boxPart(Pp, .2, .24, .6, 0, -.04, -.55, '#7a4a22', .12);
    const b1 = new THREE.CylinderGeometry(.09, .09, 1.25, 8); b1.rotateX(Math.PI / 2); b1.translate(-.09, .05, .82); Pp.push({ g: b1, c: '#1a1b1d' });
    const b2 = new THREE.CylinderGeometry(.09, .09, 1.25, 8); b2.rotateX(Math.PI / 2); b2.translate(.09, .05, .82); Pp.push({ g: b2, c: '#1a1b1d' });
    boxPart(Pp, .3, .16, .4, 0, -.1, .55, '#8a5a2a'); boxPart(Pp, .34, .06, .06, 0, .16, 1.4, steel);
    for (let i = 0; i < 4; i++) boxPart(Pp, .07, .07, .16, .2, -.05, -.25 + i * .1, '#c03020');          // shells on the side
  } else {
    boxPart(Pp, .34, .3, .7, 0, 0, .05, dark); boxPart(Pp, .2, .22, .3, .27, -.02, -.05, '#4a5a2a');  // receiver + ammo box
    boxPart(Pp, .08, .08, 1.15, -.07, .02, .85, '#18191b'); boxPart(Pp, .08, .08, 1.15, .07, .02, .85, '#18191b'); // twin barrels
    boxPart(Pp, .26, .14, .1, 0, .02, 1.4, steel); boxPart(Pp, .04, .2, .04, 0, .22, .3, steel);
    boxPart(Pp, .5, .32, .04, 0, .12, .45, '#3a3c40');                                                // shield
  }
  pitch.add(new THREE.Mesh(merge(Pp), M.vc)); pitch.position.y = .78;
  const band = new THREE.Mesh(new THREE.BoxGeometry(.36, .05, .1), new THREE.MeshBasicMaterial({ color: '#ffd84a' })); band.position.set(0, .17, -.15); pitch.add(band);
  const flash = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), new THREE.MeshBasicMaterial({ color: '#fff0a0', transparent: true, opacity: .9 }));
  flash.position.set(0, .02, 1.6); flash.visible = false; pitch.add(flash);
  const tip = new THREE.Object3D(); tip.position.set(0, .02, 1.5); pitch.add(tip);
  yaw.add(pitch); root.add(yaw);
  for (const m of [base, ...yaw.children]) if (m.isMesh) m.userData.noHit = true;
  return { root, yaw, pitch, flash, tip, band };
}
// several roof weapons can be owned (e.g. 2 shotguns or 2 machine guns): PU.weapons lists their kinds,
// each kind has one level shared by all guns of that kind. They sit side by side on one rack (PU.gun.root)
// that the transformations move around; every turret aims and fires on its own.
const MAX_GUNS = 4;
const wLvl = (kind = PU.weapon) => PU.lvl[kind] || 1;
const RACK = [[[0, 0]], [[-.4, 0], [.4, 0]], [[-.4, .4], [.4, .4], [0, -.45]], [[-.4, .4], [.4, .4], [-.4, -.45], [.4, -.45]]];
function mountGun() {
  const p = player;
  if (!PU.weapons || !PU.weapons.length) PU.weapons = [PU.weapon || 'gun'];
  PU.weapon = PU.weapons[0];
  const sig = PU.weapons.join(',');
  if (PU.gun && PU.gun.owner === p && PU.gun.sig === sig) { for (const T of PU.gun.turrets) T.lvlBand.scale.x = 1 + wLvl(T.kind) * .25; return; }
  if (PU.gun) PU.gun.root.parent && PU.gun.root.parent.remove(PU.gun.root);
  const [parent, x, y, z, s] = gunMount(p);
  const root = new THREE.Group(); root.position.set(x, y, z); root.scale.setScalar(s); parent.add(root);
  const slots = RACK[Math.min(MAX_GUNS, PU.weapons.length) - 1];
  const turrets = PU.weapons.slice(0, MAX_GUNS).map((kind, i) => {
    const T = buildTurret(kind === 'shot');
    T.root.position.set(slots[i][0], 0, slots[i][1]); root.add(T.root);
    T.band.scale.x = 1 + wLvl(kind) * .25;
    return { kind, root: T.root, yaw: T.yaw, pitch: T.pitch, flash: T.flash, tip: T.tip, lvlBand: T.band, cd: i * .05, target: null, scanT: i * .07, idleT: i, kick: 0 };
  });
  PU.gun = { owner: p, sig, root, turrets };
}
function addWeapon(kind) {
  if (!PU.weapons) PU.weapons = [];
  if (PU.weapons.length >= MAX_GUNS) { PU.lvl[kind] = Math.min(5, (PU.lvl[kind] || 1) + 1); mountGun(); return false; }
  PU.weapons.push(kind); if (!PU.lvl[kind]) PU.lvl[kind] = 1;
  mountGun(); return true;
}
const _pw = new THREE.Vector3(), _pl = new THREE.Vector3(), _pq = new THREE.Quaternion(), _pz = new THREE.Vector3(0, 0, 1), _pm = new THREE.Matrix4(), _ps = new THREE.Vector3(1, 1, 1);
function gunStats(kind) {
  const l = wLvl(kind);
  if (kind === 'shot') return { shot: true, range: 42 + l * 6, rate: .95 / (1 + (l - 1) * .22), dmg: 9 + l * 3, pellets: 6 + l, acc: .85 };
  return { range: 70 + l * 12, rate: .13 / (1 + (l - 1) * .35), dmg: 8 + l * 3, acc: .68 + l * .05 };
}
function clearShot(ax, ay, az, bx, by, bz) {
  const d = Math.hypot(bx - ax, by - ay, bz - az), n = Math.ceil(d / 2.5);
  for (let i = 1; i < n; i++) {
    const f = i / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, z = az + (bz - az) * f;
    if (spInside(x, y, z)) return false;
    if (y < groundH(x, z) - .3) return false;
  }
  return true;
}
function targetPos(t, out) {
  if (t === PH) return out.set(PH.x, PH.y + 1.2, PH.z);
  if (t.hippo) return out.set(t.x, t.y + 1.3 * t.s, t.z);
  if (t.mutant) return out.set(t.x, t.y + 1.6 * t.s, t.z);
  if (t.kaiju) return kaijuAim(t, out);
  if (t.seaFoe) return out.set(t.x, t.y + (t === SEA.boss ? 0 : .4), t.z);
  if (t.rival || t.beast || t.saucer) return rivalTargetPos(t, out);
  return out.set(t.x, groundH(t.x, t.z) + 1.0, t.z);
}
// taken = targets other turrets already shoot at: prefer something else when there is a choice
function findTarget(G, st, taken) {
  const p = player;
  G.tip.getWorldPosition(_pw);
  const cand = traffic.filter(c => c.mode === 'chase');
  if (PH.st === 'chase') cand.push(PH);
  for (const f of seaTargets(p.x, p.z, st.range)) cand.push(f);
  for (const f of kaijuTargets(p.x, p.z, st.range)) cand.push(f);
  for (const f of rivalTargets(p.x, p.z, st.range)) cand.push(f);
  { const ms = mutantTargets(p.x, p.z, st.range).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); for (let i = 0; i < Math.min(8, ms.length); i++) cand.push(ms[i]); }
  { const hs = hippoTargets(p.x, p.z, st.range).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); for (let i = 0; i < Math.min(8, hs.length); i++) cand.push(hs[i]); }
  let best = null, bd = st.range, free = null, fd = st.range;
  for (const c of cand) {
    targetPos(c, _pl);
    const d = _pl.distanceTo(_pw);
    if (d >= bd && d >= fd) continue;
    if (!clearShot(_pw.x, _pw.y, _pw.z, _pl.x, _pl.y, _pl.z)) continue;
    if (d < bd) { bd = d; best = c; }
    if (d < fd && !(taken && taken.includes(c))) { fd = d; free = c; }
  }
  return free || best;
}
function targetGone(t) {
  if (!t) return true;
  if (t.kaiju) return t.st !== 'fight';
  if (t.rival || t.beast || t.saucer) return !rivalTargetAlive(t);
  if (t.seaFoe) return t === SEA.boss ? t.st !== 'fight' : (t.st !== 'patrol' && t.st !== 'hunt');
  if (t.mutant) return t.st !== 'roam' && t.st !== 'chase';
  if (t.hippo) return t.st !== 'run' && t.st !== 'retreat';
  if (t === PH) return PH.st !== 'chase';
  return t.mode !== 'chase';
}
function updateGun(dt) {
  const R = PU.gun, p = player;
  if (!R || R.owner !== p) return;
  const taken = [];
  for (const G of R.turrets) {
    const st = gunStats(G.kind);
    G.scanT -= dt;
    if (G.scanT <= 0) { G.scanT = .2; G.target = wreckT > 0 ? null : findTarget(G, st, taken); }
    if (targetGone(G.target)) G.target = null;
    if (G.target) taken.push(G.target);
    fireTurret(G, st, dt);
  }
}
function fireTurret(G, st, dt) {
  G.flash.visible = false;
  if (!G.target) { // idle: slowly sweep around
    G.idleT += dt;
    G.yaw.rotation.y += angDiff(G.yaw.rotation.y, Math.sin(G.idleT * .5) * .9) * Math.min(1, dt * 2);
    G.pitch.rotation.x += (0 - G.pitch.rotation.x) * Math.min(1, dt * 3);
    return;
  }
  // aim (lead the target a little)
  const t = G.target; targetPos(t, _pl);
  const tvx = t === PH ? PH.vx : (t.hippo || t.mutant) ? Math.sin(t.h) * 9 : t.kaiju ? 0 : (t.vx || 0), tvz = t === PH ? PH.vz : (t.hippo || t.mutant) ? Math.cos(t.h) * 9 : t.kaiju ? 0 : (t.vz || 0);
  G.tip.getWorldPosition(_pw);
  const tt = _pl.distanceTo(_pw) / 260; _pl.x += tvx * tt; _pl.z += tvz * tt;
  const local = G.root.worldToLocal(_pl.clone());
  const wantYaw = Math.atan2(local.x, local.z), hd = Math.hypot(local.x, local.z), wantPitch = -Math.atan2(local.y - .78, hd);
  G.yaw.rotation.y += angDiff(G.yaw.rotation.y, wantYaw) * Math.min(1, dt * 12);
  G.pitch.rotation.x += (clamp(wantPitch, -.9, .5) - G.pitch.rotation.x) * Math.min(1, dt * 12);
  if (G.kick) { G.kick = Math.max(0, G.kick - dt * 4); G.pitch.rotation.x -= G.kick * .35; }
  const aimed = Math.abs(angDiff(G.yaw.rotation.y, wantYaw)) < .2;
  G.cd -= dt;
  if (aimed && G.cd <= 0) {
    G.cd = st.rate; G.flash.visible = true; G.flash.rotation.z = rand(0, 3);
    const dist = _pl.distanceTo(_pw), n = st.shot ? st.pellets : 1;
    for (let k = 0; k < n; k++) { // the shotgun spreads a cloud of pellets: the closer, the more of them hit
      const hit = Math.random() < (st.shot ? clamp(1.15 - dist / st.range, .25, .95) : st.acc), sp = st.shot ? 1 + dist * .06 : 1;
      const ex = _pl.x + (hit ? rand(-.6, .6) : rand(-4, 4) * sp), ey = _pl.y + (hit ? rand(-.3, .4) : rand(-1, 2.5)), ez = _pl.z + (hit ? rand(-.6, .6) : rand(-4, 4) * sp);
      const tr = PU.tr[PU.ti = (PU.ti + 1) % PU.tr.length], d = Math.hypot(ex - _pw.x, ey - _pw.y, ez - _pw.z);
      Object.assign(tr, { sx: _pw.x, sy: _pw.y, sz: _pw.z, ex, ey, ez, t: 0, dur: d / 320, life: 1, hit, tgt: t, dmg: st.dmg });
    }
    if (st.shot) { AudioSys.gun(1); if (AudioSys.ctx) AudioSys.crash(5); G.kick = 1; } else AudioSys.gun(.55);
    if (Math.random() < .5) spawnSpark(_pw.x, _pw.y, _pw.z, 2);
  }
}
function damageTarget(t, dmg, x, y, z) {
  for (let k = 0; k < 5; k++) spawnSpark(x, y, z, 5);
  if (t.kaiju) { kaijuHurt(t, dmg); return; }
  if (t.mutant) { mutantHurt(t, dmg * 1.3, (t.x - player.x) * .04, (t.z - player.z) * .04); return; }
  if (t.seaFoe) { seaFoeHurt(t, dmg, t.x - player.x, t.z - player.z); return; }
  if (t.hippo) { hippoHurt(t, dmg * 1.4, (t.x - player.x) * .05, (t.z - player.z) * .05); return; }
  if (t === PH) {
    PH.hp = (PH.hp === undefined ? 260 : PH.hp) - dmg;
    if (PH.hp <= 0 && PH.st === 'chase') { PH.hp = 260; leavePoliceHeli('HELIKOPTERN TRÄFFAD – DEN FLYR!'); for (let k = 0; k < 6; k++) emitSmoke(PH.x, PH.y, PH.z, true); AudioSys.crash(10); }
    return;
  }
  if (t.rival || t.beast || t.saucer) { rivalApplyHit(t, dmg, player, x, y, z); return; }
  if (t.mode !== 'chase') return;
  t.hp = (t.hp === undefined ? 100 : t.hp) - dmg;
  addFelony(.003);
  if (t.hp <= 0) {
    t.hp = 100; toCrashed(t); t.spin = rand(-2, 2); t.crashT = -4;
    PU.wrecks.push({ c: t, t: 0 });
    showMsg('POLISBIL UTSLAGEN!', 1.6, '#ffd84a'); addXP(3);
    if (Math.hypot(t.x - player.x, t.z - player.z) < 120) AudioSys.crash(14);
    stats.cops = (stats.cops || 0) + 1;
  }
}
function updatePuTracers(dt) {
  for (let i = 0; i < PU.tr.length; i++) {
    const t = PU.tr[i]; if (t.life <= 0) continue;
    t.t += dt; const f = Math.min(1, t.t / t.dur);
    if (f >= 1) {
      t.life = 0; PU.trIM.setMatrixAt(i, L_ZERO);
      if (t.hit) damageTarget(t.tgt, t.dmg, t.ex, t.ey, t.ez);
      else { const g = groundH(t.ex, t.ez); if (t.ey - g < 2.5) { if (t.ex > WATER_X && g < 0) spawnFoam(t.ex, t.ez, .4, rand(2, 4), 0, 0, .5); else spawnSpark(t.ex, g + .1, t.ez, 3); } }
      continue;
    }
    _pw.set(t.ex - t.sx, t.ey - t.sy, t.ez - t.sz).normalize(); _pq.setFromUnitVectors(_pz, _pw);
    _pl.set(lerp(t.sx, t.ex, f), lerp(t.sy, t.ey, f), lerp(t.sz, t.ez, f));
    _pm.compose(_pl, _pq, _ps); PU.trIM.setMatrixAt(i, _pm);
  }
  PU.trIM.instanceMatrix.needsUpdate = true;
  for (let i = PU.wrecks.length - 1; i >= 0; i--) {
    const w = PU.wrecks[i]; w.t += dt;
    if (w.c.mode !== 'crashed' || w.t > 9) { PU.wrecks.splice(i, 1); continue; }
    if (Math.random() < dt * 9) emitSmoke(w.c.x + rand(-.8, .8), groundH(w.c.x, w.c.z) + 1.3, w.c.z + rand(-.8, .8), true);
  }
}

// ---------------------------------------------------------------- per-frame
function updatePowerups(dt) {
  const p = player, T = stats.time;
  if (LV.pending > 0 && (LV.delay -= dt) <= 0) { LV.pending--; LV.delay = .8; autoUpgrade(); }
  if (PU.bossPickT > 0 && (PU.bossPickT -= dt) <= 0) { if (wreckT === 0 && PU.bossPicks > 0) { PU.bossPicks--; openWeaponChoice(); if (PU.bossPicks > 0) PU.bossPickT = .8; } }
  { const xb = $('xpBar'); if (xb) { xb.style.width = (LV.xp / xpNeed() * 100) + '%'; $('lvlTxt').textContent = 'NIVÅ ' + LV.lvl; } }
  const pickR = p.air ? 6 : p.spider ? 4.5 : 4;
  for (const cr of PU.crowns) {
    const s = cr.m.userData.spin;
    s.rotation.y = T * 2 + cr.ph; s.position.y = Math.sin(T * 2.4 + cr.ph) * .25;
    const d = Math.hypot(cr.x - p.x, cr.y - (p.y + 1), cr.z - p.z);
    if (d < pickR && wreckT === 0) {
      for (let k = 0; k < 18; k++) spawnSpark(cr.x, cr.y + .6, cr.z, 6);
      if (AudioSys.ctx) AudioSys.powerUp(1);
      placeCrown(cr, true);
      stats.crowns = (stats.crowns || 0) + 1;
      autoUpgrade();
      return;
    }
  }
  // keep crowns reasonably close: move far-away ones near the player now and then
  PU.relocT -= dt;
  if (PU.relocT <= 0) {
    PU.relocT = 2;
    const near = PU.crowns.filter(c => Math.hypot(c.x - p.x, c.z - p.z) < 700).length;
    if (near < 5) { let far = null, fd = 0; for (const c of PU.crowns) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d > fd) { fd = d; far = c; } } if (far && fd > 900) placeCrown(far, true); }
  }
  updateCoins(dt);
  updateGun(dt);
  updatePuTracers(dt);
  updateShield(dt);
}

// ---------------------------------------------------------------- radar
function drawCrownMap(g, cx, cy, R, k) {
  const p = player, ch = Math.cos(p.h), sh = Math.sin(p.h);
  const a = -ch * k, b = -sh * k, cc = sh * k, d = -ch * k;
  let nearest = null, nd = 1e9;
  const blink = Math.floor(performance.now() / 300) % 2;
  for (const cr of PU.crowns) {
    const dx = cr.x - p.x, dz = cr.z - p.z, sx = cx + a * dx + cc * dz, sy = cy + b * dx + d * dz;
    const r = Math.hypot(sx - cx, sy - cy), dist = Math.hypot(dx, dz);
    if (r < R - 8) drawCrownIcon(g, sx, sy, cr.under ? '#5ad8ff' : '#ffd84a', 1);
    else if (dist < nd) { nd = dist; nearest = [sx, sy, r, cr.under]; }
  }
  if (nearest && blink) { // arrow on the rim towards the nearest crown off the radar
    const [sx, sy, r, under] = nearest, ux = (sx - cx) / r, uy = (sy - cy) / r;
    drawCrownIcon(g, cx + ux * (R - 10), cy + uy * (R - 10), under ? '#5ad8ff' : '#ffd84a', .8);
  }
}
function drawCrownIcon(g, x, y, col, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(-6, 4); g.lineTo(-6, -3); g.lineTo(-3, 0); g.lineTo(0, -5); g.lineTo(3, 0); g.lineTo(6, -3); g.lineTo(6, 4); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// ---------------------------------------------------------------- sound
AudioSys.powerUp = function (v = 1) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => {
    const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f * (v > 1.2 ? 1.5 : 1);
    const g = this.gain(0); g.gain.setValueAtTime(0, t + i * .07); g.gain.linearRampToValueAtTime(.12, t + i * .07 + .01); g.gain.exponentialRampToValueAtTime(.001, t + i * .07 + .22);
    o.connect(g).connect(this.master); o.start(t + i * .07); o.stop(t + i * .07 + .25);
  });
};

// ---------------------------------------------------------------- shield
// a very transparent blue bubble (fresnel: clear in the middle, visible rim)
// that soaks up damage and recharges after a short pause
const SHIELD = { mesh: null, charge: 0, hitT: 9, flash: 0, r: 3, down: false };
function buildShield() {
  if (SHIELD.mesh) return;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color('#5ac8ff') }, uA: { value: .5 }, uFlash: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uA; uniform float uFlash; uniform float uT; varying vec3 vN; varying vec3 vV; varying vec3 vP;' +
      'void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float rim = pow(f, 2.6);' +
      ' float hex = step(0.92, fract((vP.y + uT * 0.6) * 1.6)) * 0.25;' +
      ' float a = (0.025 + rim * 0.38 + hex * rim) * uA + uFlash * (0.12 + rim * 0.5);' +
      ' gl_FragColor = vec4(uCol + uFlash * 0.5, a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
  });
  SHIELD.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), mat);
  SHIELD.mesh.visible = false; SHIELD.mesh.renderOrder = 5; scene.add(SHIELD.mesh);
}
const shieldCap = () => .22 + .14 * (PU.lvl.shield || 0);
function shieldTake(dmg) {
  const l = PU.lvl.shield || 0;
  if (!l || dmg <= 0) return dmg;
  SHIELD.hitT = 0;
  if (SHIELD.charge <= 0) return dmg;
  const used = Math.min(SHIELD.charge, dmg);
  SHIELD.charge -= used; SHIELD.flash = 1;
  if (AudioSys.ctx) AudioSys.zap(Math.min(1, used * 20));
  if (SHIELD.charge <= 0 && !SHIELD.down) { SHIELD.down = true; showMsg('SKÖLDEN ÄR NERE!', 1.6, '#5ac8ff'); }
  return dmg - used;
}
function updateShield(dt) {
  const l = PU.lvl.shield || 0, m = SHIELD.mesh, p = player;
  if (!m) return;
  m.visible = l > 0;
  if (!l) return;
  SHIELD.hitT += dt;
  if (SHIELD.hitT > 2.5) {
    SHIELD.charge = Math.min(shieldCap(), SHIELD.charge + (.03 + .02 * l) * dt);
    if (SHIELD.down && SHIELD.charge >= shieldCap() * .5) { SHIELD.down = false; showMsg('SKÖLDEN ÄR TILLBAKA', 1.4, '#5ac8ff'); }
  }
  // size & centre follow whatever shape we are right now
  let r, cy;
  if (p.form) { const S = p.form.U.S, e = clamp(p.form.t, 0, 1), base = Math.max(p.L, p.W) * .55 + .7; r = lerp(base, (p.form.kind === 'tank' ? Math.hypot(S.TW + .6, S.TL) : S.R) + .9, e); cy = p.y + lerp(1, 1.4, e); }
  else if (p.spider) { r = 3.6; cy = SPD.pos.y; }
  else if (p.air === 'plane') { r = 7.2; cy = p.y + 2.6; }
  else if (p.air === 'heli') { r = 5.6; cy = p.y + 1.9; }
  else { r = Math.max(p.L, p.W) * .55 + .7; cy = p.y + (p.obj.topY || 1.4) * .5; }
  SHIELD.r += (r - SHIELD.r) * Math.min(1, dt * 6);
  m.position.set(p.x, cy, p.z); m.scale.setScalar(SHIELD.r);
  SHIELD.flash = Math.max(0, SHIELD.flash - dt * 3);
  const f = SHIELD.charge / shieldCap(), U = m.material.uniforms;
  U.uA.value = SHIELD.down ? (Math.random() < .5 ? .15 : 0) : .35 + f * .65;
  U.uFlash.value = SHIELD.flash; U.uT.value = stats.time;
  const sb = $('shieldBar'); if (sb) sb.style.width = (f * 100) + '%';
}
function resetShield() {
  buildShield();
  SHIELD.charge = 0; SHIELD.down = false; SHIELD.flash = 0; SHIELD.hitT = 9;
  SHIELD.mesh.visible = false;
  document.body.classList.remove('hasShield');
}
AudioSys.zap = function (v = .5) {
  const c = this.ctx; if (!c) return;
  const t = c.currentTime, o = c.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(300, t + .18);
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2;
  const g = this.gain(.15 * clamp(v, .3, 1)); g.gain.setTargetAtTime(0, t + .03, .06);
  o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + .25);
};
