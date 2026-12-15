'use strict';
/* =====================================================================
   MAP  —  M opens the whole map. Click to drop a waypoint and the fastest
   way along the roads is drawn on the map, the radar and as glowing
   arrows on the road itself. The same road router steers the rivals.
   ===================================================================== */
const MAP = { open: false, s: 1, cx: 0, cz: 0, drag: null, moved: false };
const ROUTE = { wp: null, pts: null, t: 0, mesh: null, tex: null, len: 0 };

// ---------------------------------------------------------------- road graph + Dijkstra
const RG = { adj: null, cache: new Map() };
const nKey = (i, j) => (i - IMIN) * 100 + (j - JMIN);
function buildRoadGraph() {
  RG.adj = new Map();
  for (const [i, j] of NODES) {
    const list = [];
    for (let d = 0; d < 4; d++) {
      if (!validDir(i, j, d)) continue;
      const ni = i + DIRS[d][0], nj = j + DIRS[d][1];
      const rural = !urbanNode(i, j) || !urbanNode(ni, nj);
      // cost in seconds: country roads are driven faster, red lights in town cost a little
      list.push([ni, nj, CELL / (rural ? 22 : 14) + (isLit(ni, nj) ? 2.2 : 0)]);
    }
    RG.adj.set(nKey(i, j), list);
  }
}
// distances from every node to the end node (graph is undirected)
function distTo(ei, ej) {
  const key = nKey(ei, ej);
  let D = RG.cache.get(key);
  if (D) return D;
  if (!RG.adj) buildRoadGraph();
  D = new Map(); D.set(key, 0);
  const heap = [[0, ei, ej]];
  const push = it => { heap.push(it); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  while (heap.length) {
    const [d, i, j] = pop();
    if (d > (D.get(nKey(i, j)) ?? 1e18)) continue;
    for (const [ni, nj, w] of RG.adj.get(nKey(i, j)) || []) {
      const nd = d + w, k = nKey(ni, nj);
      if (nd < (D.get(k) ?? 1e18)) { D.set(k, nd); push([nd, ni, nj]); }
    }
  }
  if (RG.cache.size > 40) RG.cache.delete(RG.cache.keys().next().value);
  RG.cache.set(key, D);
  return D;
}
function nearNodes(x, z, n) {
  return NODES.map(q => [q, Math.hypot(q[0] * CELL - x, q[1] * CELL - z)]).sort((a, b) => a[1] - b[1]).slice(0, n);
}
// fastest road route from (x0,z0) to (x1,z1): a list of [x,z] points
function findRoute(x0, z0, x1, z1, h) {
  if (Math.hypot(x1 - x0, z1 - z0) < 50) return [[x0, z0], [x1, z1]];
  const [en] = nearestNodeXZ(x1, z1), D = distTo(en[0], en[1]);
  let best = null, bc = 1e18;
  // start from a node on the road we are on (so the first leg follows the street, not through houses)
  let cands = nearNodes(x0, z0, 6);
  const same = cands.filter(([q]) => Math.abs(q[0] * CELL - x0) < HALF + 3 || Math.abs(q[1] * CELL - z0) < HALF + 3);
  if (same.length) cands = same.map(([q]) => [q, Math.abs(q[0] * CELL - x0) + Math.abs(q[1] * CELL - z0)]);
  for (const [q, d] of cands) {
    // a node behind us means turning around: costs a few seconds extra
    const back = h !== undefined && (q[0] * CELL - x0) * Math.sin(h) + (q[1] * CELL - z0) * Math.cos(h) < -6 ? 6 : 0;
    const c = d / 12 + back + (D.get(nKey(q[0], q[1])) ?? 1e17); if (c < bc) { bc = c; best = q; }
  }
  if (!best || bc > 1e16) return [[x0, z0], [x1, z1]];
  const pts = [[x0, z0]];
  let [i, j] = best, guard = 0;
  pts.push([i * CELL, j * CELL]);
  while ((i !== en[0] || j !== en[1]) && guard++ < 400) {
    let nb = null, nd = D.get(nKey(i, j)) ?? 1e18;
    for (const [ni, nj, w] of RG.adj.get(nKey(i, j)) || []) { const d = (D.get(nKey(ni, nj)) ?? 1e18) + w; if (d < nd + 1e-6 && (!nb || d < nb[2])) nb = [ni, nj, d]; }
    if (!nb) break;
    i = nb[0]; j = nb[1]; pts.push([i * CELL, j * CELL]);
  }
  pts.push([x1, z1]);
  // already past the first node on the way to the second (same road): drop it
  if (pts.length > 3) { const [a, b, c] = pts; if ((Math.abs(a[0] - b[0]) < HALF && Math.abs(c[0] - b[0]) < 1) || (Math.abs(a[1] - b[1]) < HALF && Math.abs(c[1] - b[1]) < 1)) { const abx = b[0] - a[0], abz = b[1] - a[1], bcx = c[0] - b[0], bcz = c[1] - b[1]; if (abx * bcx + abz * bcz < 0) pts.splice(1, 1); } }
  return pts;
}
function nearestNodeXZ(x, z) { return [nearestNode(x, z)]; }

// ---------------------------------------------------------------- waypoint + route upkeep
function setWaypoint(x, z, quiet) {
  ROUTE.wp = { x, z }; ROUTE.t = 0;
  if (!quiet) { showMsg('VÄGPUNKT SATT', 1.4, '#ff3fa4'); if (AudioSys.ctx) AudioSys.horn(.05); }
}
function clearWaypoint() { ROUTE.wp = null; ROUTE.pts = null; if (ROUTE.mesh) ROUTE.mesh.visible = false; }
function resetRoute() { clearWaypoint(); MAP.open = false; $('bigMap').classList.add('hidden'); }
function updateRoute(dt) {
  if (!ROUTE.wp) return;
  const p = player;
  if (Math.hypot(ROUTE.wp.x - p.x, ROUTE.wp.z - p.z) < 18) { showMsg('FRAMME!', 1.8, '#39ff88'); clearWaypoint(); return; }
  ROUTE.t -= dt;
  if (ROUTE.t <= 0) { ROUTE.t = .4; ROUTE.pts = findRoute(p.x, p.z, ROUTE.wp.x, ROUTE.wp.z, p.h); buildRibbon(); }
  if (ROUTE.tex) ROUTE.tex.offset.y = -(stats.time * 1.6) % 1;
}
// glowing chevrons on the road for the first ~260 m of the route
function chevronTex() {
  const c = makeCanvas(32, 32), g = c.getContext('2d');
  g.clearRect(0, 0, 32, 32);
  g.fillStyle = 'rgba(255,63,164,.35)'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#ffd0ec';
  g.beginPath(); g.moveTo(4, 12); g.lineTo(16, 2); g.lineTo(28, 12); g.lineTo(28, 20); g.lineTo(16, 10); g.lineTo(4, 20); g.closePath(); g.fill();
  const t = texFrom(c, true, false); return t;
}
function buildRibbon() {
  const pts = ROUTE.pts; if (!pts || pts.length < 2) return;
  if (!ROUTE.mesh) {
    ROUTE.tex = chevronTex();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(200 * 2 * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(200 * 2 * 2), 2));
    const idx = []; for (let k = 0; k < 199; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } g.setIndex(idx);
    ROUTE.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: ROUTE.tex, transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, fog: false }));
    ROUTE.mesh.frustumCulled = false; scene.add(ROUTE.mesh);
  }
  // resample the polyline every 2.5 m, starting a few metres ahead of the car
  const S = [], step = 2.5; let carry = 4, total = 0;
  for (let k = 0; k < pts.length - 1 && S.length < 200; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az); if (L < .01) continue;
    let t = carry;
    while (t <= L && S.length < 200) { S.push([ax + (bx - ax) * t / L, az + (bz - az) * t / L, total + t]); t += step; }
    carry = t - L; total += L;
  }
  if (S.length < 2) { ROUTE.mesh.visible = false; return; }
  const pos = ROUTE.mesh.geometry.attributes.position, uv = ROUTE.mesh.geometry.attributes.uv, w = .75;
  for (let k = 0; k < 200; k++) {
    const q = S[Math.min(k, S.length - 1)], n = S[Math.min(k + 1, S.length - 1)], pq = S[Math.max(0, k - 1)];
    let dx = n[0] - pq[0], dz = n[1] - pq[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const y = (q[0] > WATER_X ? .2 : Math.max(.12, groundH(q[0], q[1]) + .14)), fade = k >= S.length - 1 ? 0 : 1;
    pos.setXYZ(k * 2, q[0] - dz * w * fade, y, q[1] + dx * w * fade);
    pos.setXYZ(k * 2 + 1, q[0] + dz * w * fade, y, q[1] - dx * w * fade);
    uv.setXY(k * 2, 0, q[2] / 2.2); uv.setXY(k * 2 + 1, 1, q[2] / 2.2);
  }
  pos.needsUpdate = uv.needsUpdate = true;
  ROUTE.mesh.visible = true;
}

// ---------------------------------------------------------------- radar
function drawRouteMap(g, k) {
  if (!ROUTE.wp) return;
  const pts = ROUTE.pts;
  if (pts && pts.length > 1) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = '#000'; g.lineWidth = 7 / k; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke();
    g.strokeStyle = '#ff3fa4'; g.lineWidth = 4 / k; g.stroke();
  }
  g.fillStyle = '#ff3fa4'; g.strokeStyle = '#fff'; g.lineWidth = 2 / k;
  g.beginPath(); g.arc(ROUTE.wp.x, ROUTE.wp.z, 7 / k, 0, 7); g.fill(); g.stroke();
}

// ---------------------------------------------------------------- full-screen map
const bmc = $('bigMapCv'), bmg = bmc.getContext('2d');
function openMap() {
  if (screen !== 'play' || PU.choosing || RV.ask) return;
  MAP.open = true; $('bigMap').classList.remove('hidden');
  MAP.s = 1024 / MAPS * 1.6; MAP.cx = player.x; MAP.cz = player.z; clampMap();
  for (const k in keys) keys[k] = false;
}
function closeMap() { MAP.open = false; $('bigMap').classList.add('hidden'); }
function mapKey(e) {
  if (!MAP.open) return false;
  if (e.code === 'KeyM' || e.code === 'Escape') closeMap();
  if (e.code === 'Delete' || e.code === 'Backspace') clearWaypoint();
  return true;
}
function clampMap() {
  const s0 = 1024 / MAPS; MAP.s = clamp(MAP.s, s0, s0 * 10);
  const half = 512 / MAP.s;
  MAP.cx = clamp(MAP.cx, MAP_X0 + half, MAP_X0 + MAPS - half); MAP.cz = clamp(MAP.cz, MAP_Z0 + half, MAP_Z0 + MAPS - half);
}
const toWorld = (px, pz) => [MAP.cx + (px - 512) / MAP.s, MAP.cz + (pz - 512) / MAP.s];
function evPos(e) { const r = bmc.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1024, (e.clientY - r.top) / r.height * 1024]; }
bmc.addEventListener('pointerdown', e => { e.preventDefault(); const [x, y] = evPos(e); MAP.drag = { x, y, cx: MAP.cx, cz: MAP.cz, btn: e.button }; MAP.moved = false; try { bmc.setPointerCapture(e.pointerId); } catch (_) { } });
bmc.addEventListener('pointermove', e => {
  if (!MAP.drag) return; const [x, y] = evPos(e);
  if (Math.hypot(x - MAP.drag.x, y - MAP.drag.y) > 8) MAP.moved = true;
  if (MAP.moved) { MAP.cx = MAP.drag.cx - (x - MAP.drag.x) / MAP.s; MAP.cz = MAP.drag.cz - (y - MAP.drag.y) / MAP.s; clampMap(); }
});
bmc.addEventListener('pointerup', e => {
  if (!MAP.drag) return; const d = MAP.drag; MAP.drag = null;
  if (MAP.moved) return;
  if (d.btn === 2) { clearWaypoint(); return; }
  const [x, y] = evPos(e), [wx, wz] = toWorld(x, y);
  if (ROUTE.wp && Math.hypot(wx - ROUTE.wp.x, wz - ROUTE.wp.z) * MAP.s < 14) { clearWaypoint(); return; }
  setWaypoint(wx, wz);
  ROUTE.pts = findRoute(player.x, player.z, wx, wz, player.h); buildRibbon();
});
bmc.addEventListener('contextmenu', e => e.preventDefault());
bmc.addEventListener('wheel', e => {
  e.preventDefault();
  const [x, y] = evPos(e), [wx, wz] = toWorld(x, y);
  MAP.s *= e.deltaY < 0 ? 1.2 : 1 / 1.2; clampMap();
  MAP.cx = wx - (x - 512) / MAP.s; MAP.cz = wz - (y - 512) / MAP.s; clampMap();
}, { passive: false });

function drawBigMap() {
  const g = bmg, s = MAP.s, p = player;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d1a2a'; g.fillRect(0, 0, 1024, 1024);
  g.setTransform(s, 0, 0, s, 512 - MAP.cx * s, 512 - MAP.cz * s);
  g.imageSmoothingEnabled = s < 1024 / MAPS * 3;
  g.drawImage(mapCanvas, MAP_X0, MAP_Z0, MAPS, MAPS);
  const px = v => 1 / s * v;   // screen pixels -> world units
  // route
  if (ROUTE.wp && ROUTE.pts) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = '#000'; g.lineWidth = px(9); g.beginPath(); ROUTE.pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke();
    g.strokeStyle = '#ff3fa4'; g.lineWidth = px(5); g.stroke();
  }
  // crowns
  for (const cr of PU.crowns) { g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(cr.x, cr.z, px(5), 0, 7); g.fill(); }
  // police on duty
  const blink = Math.floor(performance.now() / 200) % 2;
  for (const t of traffic) if (t.police && t.mode === 'chase') { g.fillStyle = blink ? '#ff2020' : '#2060ff'; g.fillRect(t.x - px(5), t.z - px(5), px(10), px(10)); }
  drawRivalsBig(g, px);
  drawKaijuBig(g, px);
  // waypoint flag
  if (ROUTE.wp) {
    const { x, z } = ROUTE.wp;
    g.strokeStyle = '#fff'; g.lineWidth = px(3); g.beginPath(); g.moveTo(x, z); g.lineTo(x, z - px(26)); g.stroke();
    g.fillStyle = '#ff3fa4'; g.beginPath(); g.moveTo(x, z - px(26)); g.lineTo(x + px(18), z - px(20)); g.lineTo(x, z - px(14)); g.closePath(); g.fill();
    g.beginPath(); g.arc(x, z, px(5), 0, 7); g.fill();
  }
  // player arrow (points along the heading)
  g.save(); g.translate(p.x, p.z); g.rotate(-p.h + Math.PI); g.scale(px(1), px(1));
  g.fillStyle = '#ffe14a'; g.strokeStyle = '#000'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  // info line
  g.font = '14px "Press Start 2P",monospace'; g.textAlign = 'left'; g.textBaseline = 'top';
  let info = ROUTE.wp ? `AVSTÅND ${(routeLen() / 1000).toFixed(2)} KM` : 'KLICKA FÖR ATT SÄTTA EN VÄGPUNKT';
  g.fillStyle = '#000'; g.fillText(info, 18, 18); g.fillStyle = '#fff'; g.fillText(info, 16, 16);
}
function routeLen() { const q = ROUTE.pts; if (!q) return 0; let L = 0; for (let k = 1; k < q.length; k++) L += Math.hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]); return L; }
