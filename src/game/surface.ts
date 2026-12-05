// @ts-nocheck
// ПОВЕРХНОСТЬ (СНГ): текстуры, материалы, реквизит и модели собак/волков для вылазок на улицу.
// Локации по возрастанию опасности: Лес → Поле → Пригород → Город → НИИ (данные — в data.ts: SURFACE_LOCS).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- процедурные текстуры ---------- */
function canvasTex(size, paint, repeat = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const speckle = (x, s, n, cols, maxR = 2) => { for (let i = 0; i < n; i++) { x.fillStyle = pick(cols); x.globalAlpha = rnd(0.15, 0.6); x.beginPath(); x.arc(rnd(0, s), rnd(0, s), rnd(0.5, maxR), 0, 7); x.fill(); } x.globalAlpha = 1; };
const streaks = (x, s, n, col) => { for (let i = 0; i < n; i++) { x.fillStyle = col; x.globalAlpha = rnd(0.05, 0.22); const w = rnd(2, 9), px = rnd(0, s); x.fillRect(px, rnd(0, s * 0.5), w, rnd(s * 0.2, s * 0.9)); } x.globalAlpha = 1; };

const WALL_PAINT = {
  // лес: белые берёзы с чёрными «штрихами» и тёмные сосновые стволы вперемешку
  forest(x, s) {
    x.fillStyle = '#14160f'; x.fillRect(0, 0, s, s);
    let px = 0;
    while (px < s) {
      const w = rnd(22, 40), birch = Math.random() < 0.55;
      x.fillStyle = birch ? pick(['#d9d6c8', '#cfcabb', '#e2dfd2']) : pick(['#3a2c20', '#2f2419', '#43321f']);
      x.fillRect(px, 0, w, s);
      if (birch) { x.fillStyle = '#17150f'; for (let k = 0; k < 14; k++) { x.globalAlpha = 0.85; x.fillRect(px + rnd(0, w - 8), rnd(0, s), rnd(6, 16), rnd(2, 4)); } x.globalAlpha = 1; }
      else { x.strokeStyle = 'rgba(0,0,0,.45)'; for (let k = 0; k < 9; k++) { x.beginPath(); const lx = px + rnd(2, w - 2); x.moveTo(lx, 0); x.lineTo(lx + rnd(-3, 3), s); x.stroke(); } }
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(px + w - 4, 0, 4, s); x.fillRect(px, 0, 2, s);
      px += w + rnd(2, 8);
    }
    speckle(x, s, 160, ['#2b3a1e', '#1b2a14'], 3);
  },
  // поле: серые доски забора и шлакоблок, соломенная труха
  field(x, s) {
    x.fillStyle = '#6a6554'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) { x.fillStyle = pick(['#7a7360', '#6b6452', '#5e5848', '#82785f']); x.fillRect(i * s / 8, 0, s / 8 - 2, s); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(i * s / 8 + s / 8 - 3, 0, 1, s); }
    x.fillStyle = '#4a4638'; x.fillRect(0, s * 0.18, s, 10); x.fillRect(0, s * 0.72, s, 10);
    streaks(x, s, 14, '#2a2a20'); speckle(x, s, 120, ['#a89868', '#3a3326'], 2);
  },
  // пригород: «синий забор» частного сектора — крашеный штакетник/профнастил с облупленной краской
  suburb(x, s) {
    const base = pick(['#2f5f8f', '#3f7a5a', '#8a3a2a']);
    x.fillStyle = base; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(i * s / 16, 0, 2, s); x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(i * s / 16 + 3, 0, 2, s); }
    x.fillStyle = '#2a2018'; x.fillRect(0, s * 0.15, s, 8); x.fillRect(0, s * 0.78, s, 8);
    for (let i = 0; i < 40; i++) { x.fillStyle = pick(['#7a4a24', '#5a3b20', '#9a9a8a']); x.globalAlpha = 0.6; x.fillRect(rnd(0, s), rnd(0, s), rnd(3, 12), rnd(3, 16)); } x.globalAlpha = 1;
    streaks(x, s, 18, '#5a2a10');
  },
  // город: панельная девятиэтажка (плита + окна с занавесками, часть окон выбита, подтёки ржавчины)
  city(x, s) {
    x.fillStyle = pick(['#8d8c82', '#9a978a', '#85887f']); x.fillRect(0, 0, s, s);
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2;
    x.strokeRect(1, 1, s - 2, s - 2); x.beginPath(); x.moveTo(0, s * 0.5); x.lineTo(s, s * 0.5); x.stroke();
    for (const wx of [s * 0.12, s * 0.58]) {
      const wy = s * 0.2, ww = s * 0.3, wh = s * 0.5;
      x.fillStyle = '#c7c6b8'; x.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      const broken = Math.random() < 0.3, lit = Math.random() < 0.08;
      x.fillStyle = lit ? '#d9b45a' : broken ? '#050608' : '#1b242c'; x.fillRect(wx, wy, ww, wh);
      if (!broken) { x.fillStyle = pick(['#6a4a3a', '#7a8a6a', '#8a6a7a', '#5a6a8a']); x.globalAlpha = 0.8; x.fillRect(wx, wy, ww * rnd(0.3, 0.6), wh * rnd(0.5, 0.9)); x.globalAlpha = 1; }
      x.fillStyle = '#d0cfc2'; x.fillRect(wx + ww / 2 - 2, wy, 4, wh); x.fillRect(wx, wy + wh * 0.4, ww, 4);
      x.fillStyle = '#6a3a1e'; x.globalAlpha = 0.35; x.fillRect(wx + 4, wy + wh + 5, ww - 8, rnd(30, 80)); x.globalAlpha = 1;
    }
    streaks(x, s, 10, '#3a2a1a'); speckle(x, s, 160, ['#555', '#aaa'], 1.5);
  },
  // НИИ: серые бетонные плиты с жёлтой полосой и знаком биологической опасности
  nii(x, s) {
    x.fillStyle = '#7d8284'; x.fillRect(0, 0, s, s);
    x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 3; x.strokeRect(0, 0, s, s); x.beginPath(); x.moveTo(s / 2, 0); x.lineTo(s / 2, s); x.stroke();
    x.fillStyle = '#c9a516'; x.fillRect(0, s * 0.82, s, 14);
    x.fillStyle = '#111'; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(i * 24, s * 0.82); x.lineTo(i * 24 + 12, s * 0.82); x.lineTo(i * 24 - 2, s * 0.82 + 14); x.lineTo(i * 24 - 14, s * 0.82 + 14); x.fill(); }
    if (Math.random() < 0.7) { x.fillStyle = '#d9b020'; x.beginPath(); x.arc(s * 0.3, s * 0.4, 26, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = 'bold 36px sans-serif'; x.textAlign = 'center'; x.fillText('☣', s * 0.3, s * 0.4 + 12); }
    streaks(x, s, 12, '#1a1f20'); speckle(x, s, 160, ['#444', '#bbb'], 1.5);
  }
};
const GROUND_PAINT = {
  forest(x, s) { x.fillStyle = '#26301c'; x.fillRect(0, 0, s, s); speckle(x, s, 900, ['#3a4a22', '#1a2412', '#4a3a22', '#5a4a2a', '#2a3a1c'], 3); },
  field(x, s) { x.fillStyle = '#5a5530'; x.fillRect(0, 0, s, s); speckle(x, s, 1100, ['#7a7040', '#4a4626', '#8a8048', '#3a3a20'], 2); streaks(x, s, 30, '#8a8048'); },
  suburb(x, s) { x.fillStyle = '#4a4636'; x.fillRect(0, 0, s, s); speckle(x, s, 900, ['#3a3426', '#5a5442', '#3a4a26', '#6a6048'], 3); },
  city(x, s) {
    x.fillStyle = '#34363a'; x.fillRect(0, 0, s, s); speckle(x, s, 800, ['#2a2c30', '#44464a', '#3e3a34'], 2);
    x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 1.5; for (let i = 0; i < 6; i++) { x.beginPath(); let px = rnd(0, s), py = rnd(0, s); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rnd(-30, 30); py += rnd(-30, 30); x.lineTo(px, py); } x.stroke(); }
    x.fillStyle = 'rgba(210,210,190,.5)'; x.fillRect(s * 0.47, 0, 5, s * 0.34); x.fillRect(s * 0.47, s * 0.5, 5, s * 0.34);
  },
  nii(x, s) { x.fillStyle = '#5a5e60'; x.fillRect(0, 0, s, s); x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * s / 4, 0); x.lineTo(i * s / 4, s); x.moveTo(0, i * s / 4); x.lineTo(s, i * s / 4); x.stroke(); } speckle(x, s, 700, ['#3e4244', '#7a7e80', '#2a3a2a'], 2); }
};

const texCache = {};
export function surfaceWallMat(loc) {
  const k = 'w_' + loc.wall;
  if (!texCache[k]) texCache[k] = new THREE.MeshStandardMaterial({ map: canvasTex(256, WALL_PAINT[loc.wall]), roughness: 0.95, metalness: 0.02 });
  return texCache[k];
}
export function surfaceGroundMesh(loc, S) {
  const k = 'g_' + loc.ground;
  if (!texCache[k]) texCache[k] = canvasTex(256, GROUND_PAINT[loc.ground]);
  const t = texCache[k].clone(); t.needsUpdate = true; const size = S + 120; t.repeat.set(size / 5, size / 5);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: t, roughness: 1, metalness: 0 }));
  m.rotation.x = -Math.PI / 2; m.position.set(S / 2, 0, S / 2); m.receiveShadow = true; m.userData.keep = true;
  return m;
}

// Кроны деревьев поверх «стены-леса» и кусты вдоль стен
export function addCanopies(group, walls, loc) {
  const geos = [], tmp = new THREE.Matrix4();
  const place = (x, y, z, r, sy) => { const g = new THREE.IcosahedronGeometry(r, 0); tmp.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(1, sy, 1)); g.applyMatrix4(tmp); geos.push(g); };
  for (const b of walls) {
    const lx = b.maxX - b.minX, lz = b.maxZ - b.minZ, long = Math.max(lx, lz), n = Math.max(1, Math.round(long / 2.2));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = lx > lz ? b.minX + t * lx : (b.minX + b.maxX) / 2 + rnd(-0.2, 0.2), z = lx > lz ? (b.minZ + b.maxZ) / 2 + rnd(-0.2, 0.2) : b.minZ + t * lz;
      place(x, loc.wallH + rnd(-0.2, 0.9), z, rnd(1.5, 2.3), rnd(0.8, 1.2));
    }
  }
  if (!geos.length) return;
  const mat = new THREE.MeshStandardMaterial({ color: 0x1f3418, roughness: 1, flatShading: true });
  const m = new THREE.Mesh(mergeGeometries(geos), mat); m.userData.keep = true; m.castShadow = false; group.add(m);
  for (const g of geos) g.dispose();
}

/* ---------- люк на улицу (при выходе из убежища) ---------- */
export function buildSurfaceHatch(parent, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const M = (c, r = 0.6, m = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.84, 0.14, 24), M(0x3a3f3a)); ring.position.y = 0.07; g.add(ring);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 24), new THREE.MeshBasicMaterial({ color: 0x020302 })); hole.position.y = 0.15; g.add(hole);
  for (const dx of [-0.2, 0.2]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M(0x777b78)); r.position.set(dx, 0.1, 0.52); g.add(r); }
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 24), M(0x59635b)); lid.position.set(-0.75, 0.3, 0); lid.rotation.z = 1.2; g.add(lid);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.7, 0.04), M(0x555555)); sign.position.set(0.9, 0.35, -0.7); g.add(sign);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.02), new THREE.MeshBasicMaterial({ color: 0xc9a516 })); plate.position.set(0.9, 0.78, -0.7); g.add(plate);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), new THREE.MeshBasicMaterial({ color: 0x4aff8a })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.17; g.add(glow);
  const light = new THREE.PointLight(0x4aff8a, 20, 12, 2); light.position.set(0, 1.6, 0); g.add(light);
  return { group: g, light, lamp: glow };
}

/* ---------- реквизит открытой местности: PROPS[name](g) → { w, d } (ось +Z уходит от «стены» в клетку) ---------- */
const mats = {};
const S = (c, r = 0.85, m = 0.05) => mats[c + '_' + r + '_' + m] || (mats[c + '_' + r + '_' + m] = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
const B = (c) => mats['b' + c] || (mats['b' + c] = new THREE.MeshBasicMaterial({ color: c }));
const bx = (g, w, h, d, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
const cy = (g, rt, rb, h, mat, x, y, z, seg = 10) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); g.add(m); return m; };
const sp = (g, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };

function car(g, col) {
  g.scale.setScalar(0.85);
  const body = S(col, 0.7, 0.35), dark = S(0x15171a, 0.5, 0.2), rust = S(0x6a3a1e, 0.9, 0.3), glass = S(0x1c2630, 0.2, 0.6), tire = S(0x0e0e0e, 0.95, 0);
  bx(g, 1.62, 0.55, 3.9, body, 0, 0.55, 2.1); bx(g, 1.5, 0.5, 1.9, body, 0, 1.05, 2.0); bx(g, 1.52, 0.42, 1.8, glass, 0, 1.08, 2.0);
  bx(g, 1.4, 0.04, 1.5, S(0x2a2a2a), 0, 1.31, 2.0); bx(g, 1.66, 0.12, 0.4, rust, 0.2, 0.62, 0.55);
  for (const [x, z] of [[-0.82, 1.1], [0.82, 1.1], [-0.82, 3.1], [0.82, 3.1]]) { const t = cy(g, 0.3, 0.3, 0.2, tire, x, 0.28, z, 12); t.rotation.z = Math.PI / 2; }
  bx(g, 1.2, 0.12, 0.08, dark, 0, 0.52, 0.12); for (const x of [-0.6, 0.6]) bx(g, 0.2, 0.14, 0.06, B(0xcfc8a0), x, 0.72, 0.14);
  return { w: 1.65, d: 3.5 };
}
function house(g, wallC, roofC) {
  const wall = S(wallC, 0.95), roof = S(roofC, 0.85, 0.15), win = S(0x0c1014, 0.2, 0.5), frame = S(0xd8d4c4, 0.8);
  bx(g, 4.6, 2.5, 4.4, wall, 0, 1.25, 2.4);
  for (const s of [-1, 1]) { const r = bx(g, 5.0, 0.12, 2.8, roof, 0, 3.15, 2.4 + s * 1.0); r.rotation.x = s * 0.55; }
  bx(g, 4.6, 0.9, 0.1, wall, 0, 2.75, 0.22);
  for (const x of [-1.3, 1.3]) { bx(g, 0.95, 0.95, 0.06, frame, x, 1.4, 0.22); bx(g, 0.78, 0.78, 0.07, win, x, 1.4, 0.22); bx(g, 0.2, 0.9, 0.04, S(0x3a7a4a), x - 0.65, 1.4, 0.2); bx(g, 0.2, 0.9, 0.04, S(0x3a7a4a), x + 0.65, 1.4, 0.2); }
  bx(g, 0.9, 1.8, 0.08, S(0x5a3a20), 0, 0.9, 0.22); cy(g, 0.12, 0.12, 0.9, S(0x4a4a4a, 0.5, 0.5), 1.5, 3.7, 3.0);
  return { w: 4.8, d: 4.7 };
}
const PROP = {
  birch(g) { cy(g, 0.13, 0.17, 3.4, S(0xd6d2c2), 0, 1.7, 0.6); for (let k = 0; k < 5; k++) bx(g, 0.2, 0.05, 0.2, B(0x15130e), 0, 0.5 + k * 0.6, 0.6); sp(g, 1.1, S(0x2a4a1e, 1), 0, 3.6, 0.6, 1, 1.1, 1); sp(g, 0.8, S(0x35591f, 1), 0.4, 4.3, 0.5); return { w: 1.4, d: 1.4 }; },
  pine(g) { cy(g, 0.14, 0.2, 2.2, S(0x3a2a1a), 0, 1.1, 0.6); for (let k = 0; k < 4; k++) cy(g, 0.05, 1.2 - k * 0.24, 1.2, S(0x14301c, 1), 0, 1.7 + k * 0.85, 0.6, 7); return { w: 1.6, d: 1.6 }; },
  bush(g) { sp(g, 0.6, S(0x2a3a1a, 1), 0, 0.45, 0.45, 1.3, 0.8, 1); sp(g, 0.45, S(0x35461f, 1), 0.5, 0.35, 0.6); return { w: 1.4, d: 1.0 }; },
  stump(g) { cy(g, 0.3, 0.38, 0.5, S(0x4a3a2a), 0, 0.25, 0.5); cy(g, 0.29, 0.29, 0.02, S(0x8a6a4a), 0, 0.5, 0.5); return { w: 0.8, d: 0.8 }; },
  log(g) { const m = cy(g, 0.22, 0.22, 2.4, S(0x4a3a2a), 0, 0.22, 0.5); m.rotation.z = Math.PI / 2; return { w: 2.4, d: 0.6 }; },
  rock(g) { sp(g, 0.7, S(0x5a5a56, 1), 0, 0.4, 0.6, 1.4, 0.7, 1); sp(g, 0.4, S(0x6a6a64, 1), 0.7, 0.25, 0.4); return { w: 1.8, d: 1.2 }; },
  house(g) { g.scale.setScalar(0.8); const r = house(g, pick([0xb9a98a, 0x8a9a7a, 0x9a7a6a, 0xa8a8a0]), pick([0x5a5f58, 0x6a3a2a, 0x4a5a4a])); return { w: r.w * 0.8, d: r.d * 0.8 }; },
  garage(g) { g.scale.setScalar(0.8); const m = S(pick([0x7a6a4a, 0x5a6a7a, 0x6a4a3a]), 0.7, 0.4); bx(g, 3.0, 2.2, 4.6, m, 0, 1.1, 2.4); bx(g, 2.4, 1.9, 0.06, S(0x4a3a2a, 0.7, 0.5), 0, 0.95, 0.12); for (let k = 0; k < 5; k++) bx(g, 2.4, 0.04, 0.02, S(0x2a2018), 0, 0.3 + k * 0.38, 0.16); bx(g, 3.2, 0.12, 4.8, S(0x2a2a2a, 0.8, 0.3), 0, 2.26, 2.4); return { w: 2.65, d: 3.95 }; },
  shed(g) { bx(g, 2.6, 1.9, 2.4, S(0x6a5a40, 1), 0, 0.95, 1.4); bx(g, 2.9, 0.1, 2.7, S(0x3a3a38, 0.8, 0.3), 0, 2.0, 1.4).rotation.x = 0.1; bx(g, 0.8, 1.5, 0.06, S(0x3a2a1a), 0, 0.75, 0.2); return { w: 2.9, d: 2.8 }; },
  zhiguli(g) { return car(g, pick([0x7a1a1a, 0x1f3a5a, 0x6a6a5a, 0x8a7a3a, 0x2a4a2a])); },
  well(g) { cy(g, 0.6, 0.6, 0.9, S(0x6a5a48), 0, 0.45, 0.8, 12); cy(g, 0.45, 0.45, 0.04, S(0x050505), 0, 0.9, 0.8, 12); bx(g, 0.08, 1.7, 0.08, S(0x4a3a2a), -0.6, 1.3, 0.8); bx(g, 0.08, 1.7, 0.08, S(0x4a3a2a), 0.6, 1.3, 0.8); bx(g, 1.4, 0.08, 1.1, S(0x5a3a2a), 0, 2.2, 0.8); return { w: 1.5, d: 1.5 }; },
  fenceblue(g) { for (let i = -1; i <= 1; i++) bx(g, 0.1, 1.5, 0.1, S(0x3a2a1a), i * 0.9, 0.75, 0.3); for (let k = 0; k < 2; k++) bx(g, 2.0, 0.1, 0.06, S(0x2f5f8f, 0.8), 0, 0.5 + k * 0.6, 0.3); return { w: 2.0, d: 0.5 }; },
  kiosk(g) { bx(g, 2.0, 2.3, 1.8, S(0x3a6a8a, 0.6, 0.3), 0, 1.15, 1.0); bx(g, 2.1, 0.12, 1.9, S(0xb02a2a, 0.7, 0.3), 0, 2.36, 1.0); bx(g, 1.4, 0.7, 0.05, S(0x0a0e12, 0.2, 0.5), 0, 1.35, 0.08); bx(g, 1.3, 0.4, 0.04, B(0xe8d34a), 0, 2.0, 0.08); bx(g, 1.0, 0.1, 0.4, S(0x6a4a2a), 0, 0.9, 0.0); return { w: 2.2, d: 2.0 }; },
  lamppost(g) { cy(g, 0.06, 0.09, 5.2, S(0x3a3d3f, 0.6, 0.6), 0, 2.6, 0.4, 8); bx(g, 0.7, 0.08, 0.1, S(0x3a3d3f, 0.6, 0.6), 0.3, 5.15, 0.4); bx(g, 0.35, 0.12, 0.22, S(0x2a2a2a), 0.62, 5.1, 0.4); return { w: 0.5, d: 0.5 }; },
  powerpole(g) { cy(g, 0.12, 0.16, 7.5, S(0x4a3a2a), 0, 3.75, 0.4, 8); bx(g, 2.2, 0.12, 0.12, S(0x4a3a2a), 0, 7.0, 0.4); bx(g, 1.6, 0.1, 0.1, S(0x4a3a2a), 0, 6.3, 0.4); return { w: 0.6, d: 0.6 }; },
  dumpster(g) { bx(g, 1.7, 1.1, 1.1, S(0x2f4a3a, 0.8, 0.4), 0, 0.65, 0.7); bx(g, 1.8, 0.08, 1.2, S(0x1f2a24), 0, 1.22, 0.7).rotation.x = -0.12; for (const x of [-0.7, 0.7]) cy(g, 0.08, 0.08, 0.06, S(0x111), x, 0.08, 0.3); return { w: 1.9, d: 1.3 }; },
  bench(g) { bx(g, 1.6, 0.06, 0.4, S(0x5a3a22), 0, 0.5, 0.35); bx(g, 1.6, 0.4, 0.05, S(0x5a3a22), 0, 0.82, 0.15); for (const x of [-0.7, 0.7]) bx(g, 0.06, 0.5, 0.4, S(0x2a2a2a, 0.6, 0.6), x, 0.25, 0.35); return { w: 1.7, d: 0.6 }; },
  swing(g) { const st = S(0x8a2a1a, 0.7, 0.4); for (const x of [-1.2, 1.2]) { bx(g, 0.07, 2.2, 0.07, st, x, 1.1, 0.2).rotation.x = 0.2; bx(g, 0.07, 2.2, 0.07, st, x, 1.1, 1.0).rotation.x = -0.2; } bx(g, 2.6, 0.07, 0.07, st, 0, 2.15, 0.6); for (const x of [-0.4, 0.4]) { cy(g, 0.01, 0.01, 1.7, S(0x222), x, 1.3, 0.6, 4); bx(g, 0.35, 0.04, 0.2, S(0x3a3a3a), x, 0.45, 0.6); } return { w: 2.8, d: 1.3 }; },
  tent(g) { const t = S(0x4f5a3a, 1); const a = bx(g, 3.4, 0.08, 2.6, t, -0.0, 1.4, 1.0); a.rotation.x = 0; for (const s of [-1, 1]) { const r = bx(g, 3.4, 0.06, 2.4, t, 0, 1.25, 1.5 + s * 0.9); r.rotation.x = -s * 0.7; } bx(g, 0.06, 2.4, 0.06, S(0x3a2a1a), -1.6, 1.0, 1.5); bx(g, 0.06, 2.4, 0.06, S(0x3a2a1a), 1.6, 1.0, 1.5); bx(g, 3.4, 0.8, 0.05, S(0x2a331f), 0, 0.5, 1.5); return { w: 3.6, d: 3.0 }; },
  sandbags(g) { for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const m = S(pick([0x7a6e50, 0x6a6048, 0x857a5a]), 1); sp(g, 0.3, m, -0.9 + r * 0.25 + i * 0.6, 0.2 + r * 0.3, 0.45, 1.5, 0.8, 1.2); } return { w: 2.4, d: 0.9 }; },
  biobarrel(g) { cy(g, 0.3, 0.3, 0.9, S(0xc9a516, 0.5, 0.5), 0, 0.45, 0.5, 14); for (const y of [0.2, 0.7]) cy(g, 0.31, 0.31, 0.04, S(0x333), 0, y, 0.5, 14); const p = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), B(0x111111)); p.position.set(0, 0.5, 0.81); g.add(p); cy(g, 0.06, 0.06, 0.02, B(0x55ff55), 0, 0.92, 0.5, 8); return { w: 0.75, d: 0.75 }; },
  warnsign(g) { cy(g, 0.03, 0.03, 2.2, S(0x555), 0, 1.1, 0.3, 6); bx(g, 0.9, 0.7, 0.04, B(0xd9b020), 0, 2.0, 0.3); bx(g, 0.7, 0.5, 0.045, B(0x111111), 0, 2.0, 0.3); cy(g, 0.14, 0.14, 0.05, B(0xd9b020), 0, 2.0, 0.34, 12).rotation.x = Math.PI / 2; return { w: 1.0, d: 0.5 }; }
};
export function registerSurfaceProps(PROPS) { for (const k in PROP) if (!PROPS[k]) PROPS[k] = PROP[k]; }

/* ---------- собаки и волки-мутанты (тот же интерфейс анимации, что и у пещерных свиней) ---------- */
export function buildDog(cfg, variant = 'dog') {
  const wolf = variant === 'wolf';
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const fur = new THREE.MeshStandardMaterial({ color: wolf ? pick([0x2e2f33, 0x3a3a3c, 0x26282a]) : pick([0x6b4a2c, 0x7a6a50, 0x3a3228, 0x8a8a80]), roughness: 1 });
  const furD = new THREE.MeshStandardMaterial({ color: wolf ? 0x18191b : 0x2a2018, roughness: 1 });
  const flesh = new THREE.MeshStandardMaterial({ color: 0x7a2626, roughness: 0.6 });
  const tooth = new THREE.MeshBasicMaterial({ color: 0xe8e2c8 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: wolf ? 0xff2a1a : 0xffc24a });
  const H = wolf ? 0.62 : 0.5, sc = 1;
  const rig = new THREE.Group(); rig.position.y = H; g.add(rig);
  const ell = (mat, r, x, y, z, sx, sy, sz, p = rig) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); p.add(m); return m; };
  ell(fur, 1, 0, 0, 0, 0.17, 0.2, 0.42);                                   // туловище
  ell(fur, 1, 0, 0.02, 0.26, 0.19, 0.22, 0.24);                            // грудь
  ell(furD, 1, 0, -0.05, -0.2, 0.17, 0.18, 0.24);                          // круп
  ell(furD, 1, 0, 0.18, 0.12, 0.07, 0.04, 0.4);                            // хребет-«седло»
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.28, 8), fur); neck.position.set(0, 0.12, 0.42); neck.rotation.x = 1.0; rig.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.2, 0.52); rig.add(head);
  ell(fur, 1, 0, 0, 0.06, 0.12, 0.11, 0.15, head);                         // череп
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.2), fur); snout.position.set(0, -0.03, 0.22); head.add(snout);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.18), furD); jaw.position.set(0, -0.09, 0.2); head.add(jaw);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), new THREE.MeshBasicMaterial({ color: 0x050505 })); nose.position.set(0, -0.01, 0.325); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, wolf ? 0.16 : 0.13, 4), furD); ear.position.set(s * 0.07, 0.12, 0.0); ear.rotation.z = -s * 0.25; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), eyeMat); eye.position.set(s * 0.065, 0.02, 0.15); head.add(eye);
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 4), tooth); t.position.set(s * 0.035, -0.07, 0.3); t.rotation.x = Math.PI; head.add(t);
  }
  if (wolf) {                                                              // мутация: костяные шипы по хребту, рваные раны, светящиеся глаза
    for (let k = 0; k < 7; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.16 + (k % 2) * 0.07, 4), new THREE.MeshStandardMaterial({ color: 0xcfc6a4, roughness: 0.5 })); sp.position.set(0, 0.26, 0.32 - k * 0.1); sp.rotation.x = -0.5; rig.add(sp); }
    ell(flesh, 1, 0.16, 0.03, 0.05, 0.03, 0.09, 0.14); ell(flesh, 1, -0.15, 0.0, -0.18, 0.03, 0.07, 0.1);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.06, -0.4); rig.add(tail);
  const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.38, 6), fur); tl.position.set(0, -0.05, -0.17); tl.rotation.x = -1.2; tail.add(tl);
  const legs = [];
  const lx = 0.11, lz = 0.28, len = H + 0.05;
  [[-1, lz, 0], [1, lz, Math.PI], [-1, -lz, Math.PI], [1, -lz, 0]].forEach(([sx, z, ph]) => {
    const lg = new THREE.Group(); lg.position.set(sx * lx, -0.1, z); rig.add(lg);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, len * 0.55, 6), fur); up.position.y = -len * 0.26; lg.add(up);
    const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, len * 0.5, 6), furD); lo.position.y = -len * 0.7; lg.add(lo);
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.1), furD); paw.position.set(0, -len * 0.93, 0.02); lg.add(paw);
    legs.push({ g: lg, ph });
  });
  g.scale.setScalar(cfg.scale || 1);
  const swingDur = cfg.swing || 0.3;
  g.userData = {
    eyeMat, rig, legs, head, kind: 'dog',
    anim(m, amp, chase, time) {
      const ph = m.phase * 2.4, run = chase ? 1.35 : 1, sw = m.swing || 0;
      for (const l of legs) l.g.rotation.x = Math.sin(ph * run + l.ph) * 0.9 * amp * (chase ? 1.2 : 1);
      rig.position.y = H + Math.abs(Math.sin(ph * run)) * 0.045 * amp;
      rig.rotation.x = Math.sin(ph * run * 2) * 0.05 * amp + (chase ? 0.06 : 0);
      let pitch = chase ? 0.18 : 0.1 + Math.sin(time * 1.6 + m.off) * 0.16;
      if (sw > 0) { const t = 1 - sw / swingDur; pitch = 0.4 - Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.6) * 1.1; }
      head.rotation.x = pitch; head.rotation.y = chase ? Math.sin(time * 10 + m.off) * 0.07 : Math.sin(time * 0.7 + m.off) * 0.4;
      tail.rotation.y = Math.sin(time * (chase ? 9 : 3) + m.off) * 0.5; tail.rotation.x = chase ? -0.2 : 0.2;
    },
    die(f) {
      rig.rotation.z = f * 1.5; rig.rotation.x = 0; rig.position.y = H - f * (H - 0.22);
      for (const l of legs) { l.g.rotation.x = f * 0.5 * (l.ph ? -1 : 1); l.g.rotation.z = f * 0.25; }
      head.rotation.x = 0.3 * f; head.rotation.z = 0.2 * f;
    }
  };
  return g;
}
