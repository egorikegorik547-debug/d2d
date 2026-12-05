// @ts-nocheck
import * as THREE from 'three';
import { buildFurniture, furnDims, SOLID_FURN, setRackWeapons } from './furniture';

/* ============================================================
   Жилая комната убежища №17: верстак, кровать, стол, стеллаж, шлюз.
   Модуль полностью самодостаточен: строит сцену-группу и возвращает API.
   Оси: X — запад→восток, Z — север→юг, Y — вверх.
   ============================================================ */

export const ROOM = { W: 11, D: 9, H: 3.3 };
// Расширение жилой комнаты (продвинутый верстак → «Постройки»): стены отодвигаются на восток (dw) и на юг (dd).
// Старая планировка остаётся на месте, шлюз, генератор и люк переезжают к новым стенам.
export const ROOM_EXP = [
  { name: 'Исходная комната', dw: 0, dd: 0, cost: null },
  { name: 'Расширенная комната', dw: 4, dd: 0, cost: { scrap: 30, wood: 14, cable: 2 } },
  { name: 'Большая комната', dw: 4, dd: 4, cost: { scrap: 50, wood: 24, cable: 3 } },
  { name: 'Зал убежища', dw: 7, dd: 7, cost: { scrap: 80, wood: 36, cable: 5 } }
];

const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

/* ---------- Текстуры ---------- */
function mkTex(w, h, draw, rx = 1, ry = 1, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
}
function rep(tex, rx, ry) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t; }
function speckle(x, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() < 0.5 ? 0 : 255;
    x.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`;
    x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
function planks(x, w, h, rows, base, jitter = 14, seams = true) {
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const j = (Math.random() - 0.5) * jitter * 2;
    x.fillStyle = `rgb(${base[0] + j | 0},${base[1] + j * 0.8 | 0},${base[2] + j * 0.6 | 0})`;
    x.fillRect(0, r * rh, w, rh);
    for (let i = 0; i < 9; i++) {
      x.strokeStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,230,200'},${0.05 + Math.random() * 0.08})`;
      x.lineWidth = 1;
      const yy = r * rh + Math.random() * rh;
      x.beginPath(); x.moveTo(0, yy); x.bezierCurveTo(w * 0.3, yy + rnd(-2, 2), w * 0.7, yy + rnd(-2, 2), w, yy + rnd(-1, 1)); x.stroke();
    }
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, r * rh, w, 2);
    if (seams) { const sx = Math.random() * w; x.fillRect(sx, r * rh, 2, rh); }
  }
}

function buildTextures() {
  const T = {};
  T.wall = mkTex(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h * 0.62);
    g.addColorStop(0, '#6f695c'); g.addColorStop(1, '#948c79');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    speckle(x, w, h, 9000, 0.1);
    for (let i = 0; i < 7; i++) {
      const px = Math.random() * w, ww = 14 + Math.random() * 40, hh = 80 + Math.random() * 200;
      const gg = x.createLinearGradient(0, 0, 0, hh); gg.addColorStop(0, 'rgba(40,28,15,.28)'); gg.addColorStop(1, 'rgba(40,28,15,0)');
      x.fillStyle = gg; x.fillRect(px, 0, ww, hh);
    }
    const py = h * 0.62;
    x.fillStyle = '#2f4639'; x.fillRect(0, py, w, h - py);
    for (let i = 0; i < w; i += 64) {
      x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(i, py, 3, h - py);
      x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(i + 3, py, 2, h - py);
    }
    speckle(x, w, h, 4000, 0.1);
    x.fillStyle = '#d3c8a8'; x.fillRect(0, py - 8, w, 8);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, py, w, 5);
    x.fillStyle = '#1b1613'; x.fillRect(0, h - 22, w, 22);
  });
  T.floor = mkTex(512, 512, (x, w, h) => { planks(x, w, h, 18, [96, 70, 46], 16); speckle(x, w, h, 5000, 0.08); });
  T.ceil = mkTex(256, 256, (x, w, h) => {
    x.fillStyle = '#2a2723'; x.fillRect(0, 0, w, h); speckle(x, w, h, 5000, 0.1);
    x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 3;
    for (let i = 0; i <= w; i += 128) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
  });
  T.wood = mkTex(256, 256, (x, w, h) => { planks(x, w, h, 5, [128, 92, 58], 12); speckle(x, w, h, 2500, 0.07); });
  T.darkWood = mkTex(256, 256, (x, w, h) => { planks(x, w, h, 4, [78, 56, 38], 10); speckle(x, w, h, 2500, 0.08); });
  T.rug = mkTex(512, 384, (x, w, h) => {
    x.fillStyle = '#6a2a26'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#d9c79c'; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28);
    x.strokeStyle = '#2b3a4a'; x.lineWidth = 14; x.strokeRect(34, 34, w - 68, h - 68);
    x.strokeStyle = '#c99a4a'; x.lineWidth = 3; x.strokeRect(56, 56, w - 112, h - 112);
    for (let i = 0; i < 5; i++) {
      const cx = w / 2 + (i - 2) * 80, cy = h / 2;
      x.fillStyle = i % 2 ? '#c99a4a' : '#d9c79c';
      x.beginPath(); x.moveTo(cx, cy - 56); x.lineTo(cx + 36, cy); x.lineTo(cx, cy + 56); x.lineTo(cx - 36, cy); x.closePath(); x.fill();
      x.fillStyle = '#2b3a4a';
      x.beginPath(); x.moveTo(cx, cy - 26); x.lineTo(cx + 16, cy); x.lineTo(cx, cy + 26); x.lineTo(cx - 16, cy); x.closePath(); x.fill();
    }
    speckle(x, w, h, 9000, 0.14);
    x.fillStyle = '#d9c79c';
    for (let i = 0; i < w; i += 6) { x.fillRect(i, 0, 2, 9); x.fillRect(i, h - 9, 2, 9); }
  }, 1, 1, false);
  T.blanket = mkTex(256, 256, (x, w, h) => {
    x.fillStyle = '#566240'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < h; i += 32) { x.fillStyle = i % 64 ? '#3f4a2e' : '#7c7a4c'; x.fillRect(0, i, w, 8); }
    speckle(x, w, h, 5000, 0.18);
  });
  T.sheet = mkTex(128, 128, (x, w, h) => {
    x.fillStyle = '#b8bcc0'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 16) { x.fillStyle = 'rgba(70,90,120,.35)'; x.fillRect(i, 0, 5, h); }
    speckle(x, w, h, 2000, 0.12);
  });
  T.paper = mkTex(512, 340, (x, w, h) => {
    x.fillStyle = '#d8ccaa'; x.fillRect(0, 0, w, h); speckle(x, w, h, 6000, 0.12);
    x.strokeStyle = 'rgba(60,50,30,.16)'; x.lineWidth = 1;
    for (let i = 0; i < w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
    for (let i = 0; i < h; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
    // сеть коридоров
    x.strokeStyle = '#2d2a22'; x.lineWidth = 4; x.lineCap = 'round';
    const nodes = [];
    for (let gx = 0; gx < 6; gx++) for (let gy = 0; gy < 4; gy++) nodes.push([70 + gx * 74 + rnd(-10, 10), 62 + gy * 72 + rnd(-8, 8)]);
    for (let i = 0; i < nodes.length; i++) {
      const gx = Math.floor(i / 4), gy = i % 4;
      if (gy < 3 && Math.random() < 0.8) { x.beginPath(); x.moveTo(...nodes[i]); x.lineTo(...nodes[i + 1]); x.stroke(); }
      if (gx < 5 && Math.random() < 0.7) { x.beginPath(); x.moveTo(...nodes[i]); x.lineTo(...nodes[i + 4]); x.stroke(); }
    }
    x.fillStyle = '#2d2a22';
    for (const n of nodes) { x.fillRect(n[0] - 6, n[1] - 6, 12, 12); }
    x.fillStyle = '#c0392b';
    for (let i = 0; i < 9; i++) {
      const n = nodes[(Math.random() * nodes.length) | 0];
      x.strokeStyle = '#c0392b'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(n[0] - 12, n[1] - 12); x.lineTo(n[0] + 12, n[1] + 12); x.moveTo(n[0] + 12, n[1] - 12); x.lineTo(n[0] - 12, n[1] + 12); x.stroke();
    }
    const home = nodes[0];
    x.fillStyle = '#2f9e5d'; x.beginPath(); x.arc(home[0], home[1], 13, 0, TAU); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 14px sans-serif'; x.textAlign = 'center'; x.fillText('17', home[0], home[1] + 5);
    x.fillStyle = '#2d2a22'; x.font = 'bold 22px sans-serif'; x.textAlign = 'left'; x.fillText('СЕТЬ БУНКЕРОВ', 16, 30);
    x.font = 'bold 16px sans-serif'; x.fillStyle = '#6b5a3a';
    ['Б', 'В', 'Д', 'К', 'М', 'Т'].forEach((l, i) => x.fillText(l, 66 + i * 74, h - 12));
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 6; x.strokeRect(0, 0, w, h);
  }, 1, 1, false);
  T.kids = mkTex(256, 256, (x, w, h) => {
    // детская «картинка» заменена выцветшим наброском поверхности: солнце, холм, дерево, дверь шлюза
    x.fillStyle = '#efe6cf'; x.fillRect(0, 0, w, h); speckle(x, w, h, 2500, 0.1);
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = '#d4a017'; x.lineWidth = 10; x.beginPath(); x.arc(206, 46, 20, 0, TAU); x.stroke();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; x.lineWidth = 5; x.beginPath(); x.moveTo(206 + Math.cos(a) * 30, 46 + Math.sin(a) * 30); x.lineTo(206 + Math.cos(a) * 42, 46 + Math.sin(a) * 42); x.stroke(); }
    x.strokeStyle = '#5b8f3a'; x.lineWidth = 8; x.beginPath(); x.moveTo(0, 214); x.bezierCurveTo(70, 170, 150, 230, 256, 196); x.stroke();
    x.strokeStyle = '#6b4a2a'; x.lineWidth = 9; x.beginPath(); x.moveTo(60, 200); x.lineTo(60, 128); x.stroke();
    x.strokeStyle = '#3f7d3a'; x.lineWidth = 8; x.beginPath(); x.arc(60, 108, 30, 0, TAU); x.stroke();
    x.strokeStyle = '#2f5fa8'; x.lineWidth = 6; x.strokeRect(128, 150, 46, 56);
    x.beginPath(); x.arc(150, 178, 8, 0, TAU); x.stroke();
    x.fillStyle = '#2d2a22'; x.font = 'bold 20px sans-serif'; x.fillText('НАВЕРХУ', 26, 36);
  }, 1, 1, false);
  T.peg = mkTex(1024, 360, (x, w, h) => {
    x.fillStyle = '#5a4630'; x.fillRect(0, 0, w, h); speckle(x, w, h, 12000, 0.1);
    x.fillStyle = 'rgba(0,0,0,.55)';
    for (let i = 14; i < w; i += 28) for (let j = 14; j < h; j += 28) { x.beginPath(); x.arc(i, j, 2.4, 0, TAU); x.fill(); }
    x.strokeStyle = 'rgba(235,225,200,.8)'; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
    const hook = (px, py) => { x.fillStyle = '#222'; x.beginPath(); x.arc(px, py, 5, 0, TAU); x.fill(); };
    // молоток
    hook(90, 60); x.beginPath(); x.moveTo(90, 60); x.lineTo(90, 270); x.stroke(); x.strokeRect(60, 40, 60, 28);
    // ключи
    for (let i = 0; i < 4; i++) { const px = 200 + i * 50; hook(px, 50); x.beginPath(); x.moveTo(px, 50); x.lineTo(px, 230 - i * 14); x.stroke(); x.beginPath(); x.arc(px, 248 - i * 14, 16 - i, 0, TAU); x.stroke(); }
    // пила
    hook(470, 50); x.beginPath(); x.moveTo(430, 70); x.lineTo(560, 70); x.lineTo(560, 100); x.lineTo(430, 150); x.closePath(); x.stroke();
    // плоскогубцы
    hook(680, 50); x.beginPath(); x.moveTo(660, 70); x.lineTo(700, 70); x.lineTo(690, 190); x.moveTo(700, 70); x.lineTo(660, 190); x.stroke();
    // отвёртки
    for (let i = 0; i < 3; i++) { const px = 790 + i * 40; hook(px, 60); x.beginPath(); x.moveTo(px, 60); x.lineTo(px, 200); x.stroke(); x.strokeRect(px - 9, 200, 18, 60); }
    // рулетка
    x.beginPath(); x.arc(960, 120, 40, 0, TAU); x.stroke();
  }, 1, 1, false);
  T.hazard = mkTex(256, 64, (x, w, h) => {
    x.fillStyle = '#d9a920'; x.fillRect(0, 0, w, h); x.fillStyle = '#17140f';
    for (let i = -h; i < w + h; i += 40) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + 20, h); x.lineTo(i + 20 + h, 0); x.lineTo(i + h, 0); x.closePath(); x.fill(); }
    speckle(x, w, h, 900, 0.2);
  });
  T.sign = mkTex(512, 128, (x, w, h) => {
    x.fillStyle = '#0c2216'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#4ade80'; x.lineWidth = 5; x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#4ade80'; x.font = 'bold 50px sans-serif'; x.textAlign = 'center';
    x.fillText('ШЛЮЗ №17', w / 2, 62);
    x.font = 'bold 24px sans-serif'; x.fillStyle = '#9bf0b9'; x.fillText('ВЫХОД В СЕТЬ БУНКЕРОВ  ►', w / 2, 102);
    speckle(x, w, h, 800, 0.2);
  }, 1, 1, false);
  T.crossMed = mkTex(64, 64, (x, w, h) => {
    x.fillStyle = '#e9ece8'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#c0392b'; x.fillRect(24, 10, 16, 44); x.fillRect(10, 24, 44, 16);
  }, 1, 1, false);
  T.ammo = mkTex(128, 64, (x, w, h) => {
    x.fillStyle = '#4a5a37'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#e8d77a'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('9 MM', w / 2, 30);
    x.fillRect(14, 40, w - 28, 4);
  }, 1, 1, false);
  T.clock = mkTex(128, 128, (x, w, h) => {
    x.fillStyle = '#2a2a2a'; x.beginPath(); x.arc(64, 64, 62, 0, TAU); x.fill();
    x.fillStyle = '#ece6d2'; x.beginPath(); x.arc(64, 64, 56, 0, TAU); x.fill();
    x.fillStyle = '#222';
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.fillRect(64 + Math.sin(a) * 46 - 2, 64 - Math.cos(a) * 46 - 2, 4, i % 3 ? 4 : 8); }
  }, 1, 1, false);
  return T;
}

/* ---------- Комната ---------- */
export function createHubRoom(level = 0) {
  const lvl = Math.max(0, Math.min(ROOM_EXP.length - 1, level | 0));
  const EXP = ROOM_EXP[lvl], ex = EXP.dw, ez = EXP.dd;
  const BW = ROOM.W, BD = ROOM.D, H = ROOM.H;
  const W = BW + ex, D = BD + ez;
  const T = buildTextures();
  const group = new THREE.Group();
  const colliders = [];
  const stations = [];
  const markers = [];
  const animated = {};

  const matCache = {};
  const S = (c, r = 0.8, m = 0.1) => matCache[`${c}_${r}_${m}`] || (matCache[`${c}_${r}_${m}`] = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
  const B = c => matCache['b' + c] || (matCache['b' + c] = new THREE.MeshBasicMaterial({ color: c, fog: false }));
  const TM = (map, r = 0.85, m = 0.05, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: r, metalness: m, ...extra });

  const box = (w, h, d, mat, x, y, z, p = group) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); p.add(m); return m; };
  const cyl = (rt, rb, h, mat, x, y, z, p = group, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); p.add(m); return m; };
  const cylX = (r, len, mat, x, y, z, p = group) => { const m = cyl(r, r, len, mat, x, y, z, p); m.rotation.z = Math.PI / 2; return m; };
  const cylZ = (r, len, mat, x, y, z, p = group) => { const m = cyl(r, r, len, mat, x, y, z, p); m.rotation.x = Math.PI / 2; return m; };
  const sph = (r, mat, x, y, z, p = group, ws = 16, hs = 12) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat); m.position.set(x, y, z); p.add(m); return m; };
  const plane = (w, h, mat, x, y, z, ry = 0, rx = 0, p = group) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); p.add(m); return m; };
  const solid = (cx, cz, w, d) => colliders.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 });

  const wood = TM(T.wood, 0.8), darkWood = TM(T.darkWood, 0.85);
  const steel = S(0x5d646a, 0.5, 0.7), darkSteel = S(0x2c3034, 0.6, 0.6);
  const paint = c => S(c, 0.7, 0.15);

  /* ===== Оболочка ===== */
  const floor = plane(W, D, TM(rep(T.floor, W / 3, D / 3), 0.78), W / 2, 0, D / 2, 0, -Math.PI / 2);
  plane(W, D, TM(rep(T.ceil, W / 2, D / 2), 0.95), W / 2, H, D / 2, 0, Math.PI / 2);
  const wallMat = len => TM(rep(T.wall, len / 3.3, 1), 0.92);
  [
    plane(W, H, wallMat(W), W / 2, H / 2, 0),                         // север
    plane(W, H, wallMat(W), W / 2, H / 2, D, Math.PI),                // юг
    plane(D, H, wallMat(D), 0, H / 2, D / 2, Math.PI / 2),            // запад
    plane(D, H, wallMat(D), W, H / 2, D / 2, -Math.PI / 2)            // восток
  ].forEach(w => { w.userData.isWall = true; });                      // на стены вешают картины

  // потолочные балки и трубы
  const beamsX = [1.6, 5.5, 9.4]; for (let bx = 13.3; bx < W - 0.6; bx += 3.9) beamsX.push(bx);
  for (const bx of beamsX) box(0.28, 0.3, D, S(0x1d1b19, 0.9, 0.2), bx, H - 0.15, D / 2);
  for (const pz of [0.35, D - 0.35]) {
    cylX(0.07, W, S(0x6b4a34, 0.6, 0.5), W / 2, H - 0.3, pz);
    for (let i = 1; i < 6; i++) cylX(0.085, 0.07, darkSteel, i * 1.8, H - 0.3, pz);
  }
  cylX(0.045, W, S(0x3c5a6b, 0.5, 0.5), W / 2, H - 0.22, 0.62);
  // плинтус
  box(W, 0.1, 0.05, S(0x15110e), W / 2, 0.05, 0.03);
  box(W, 0.1, 0.05, S(0x15110e), W / 2, 0.05, D - 0.03);
  box(0.05, 0.1, D, S(0x15110e), 0.03, 0.05, D / 2);
  box(0.05, 0.1, D, S(0x15110e), W - 0.03, 0.05, D / 2);

  /* ===== Освещение ===== */
  group.add(new THREE.HemisphereLight(0xffe6c0, 0x3a2a1c, 0.9));
  const lights = {};
  // центральная лампа
  const ceilLamp = (x, z, intensity, color = 0xffe2b8) => {
    box(0.5, 0.06, 0.18, darkSteel, x, H - 0.33, z);
    box(0.44, 0.03, 0.12, B(0xfff2d6), x, H - 0.37, z);
    const L = new THREE.PointLight(color, intensity, 15, 2); L.position.set(x, H - 0.6, z); group.add(L); return L;
  };
  lights.c1 = ceilLamp(3.2, 3.0, 11);
  lights.c2 = ceilLamp(5.5, 6.2, 8);
  lights.c3 = ceilLamp(9.0, 2.6, 4, 0xffd0a0);
  // новые участки комнаты освещаются отдельными лампами
  lights.ext = [];
  if (ex) { lights.ext.push(ceilLamp(BW + ex / 2 + 0.3, 2.6, 7)); lights.ext.push(ceilLamp(BW + ex / 2 + 0.3, BD - 2.4, 6)); }
  if (ez) { lights.ext.push(ceilLamp(3.0, BD + ez / 2 + 0.4, 7)); lights.ext.push(ceilLamp(8.0, BD + ez / 2 + 0.4, 6)); }
  if (ex && ez) lights.ext.push(ceilLamp(BW + ex / 2 + 0.3, BD + ez / 2 + 0.4, 6));
  if (ex && ex > 5) lights.ext.push(ceilLamp(BW + ex - 2.0, 2.6, 5));

  /* ===== ВЕРСТАК (север, x 2.3..4.9) — после улучшения тот же верстак заменяется продвинутым ===== */
  const basic = { group: new THREE.Group() };
  {
    const g = basic.group; group.add(g);
    const bx = 3.6, bz = 0.43;
    // пегборд
    plane(2.6, 0.9, TM(T.peg, 0.9), bx, 1.95, 0.045, 0, 0, g);
    box(2.66, 0.05, 0.05, S(0x241a12), bx, 2.42, 0.04, g); box(2.66, 0.05, 0.05, S(0x241a12), bx, 1.48, 0.04, g);
    // столешница
    box(2.6, 0.08, 0.82, darkWood, bx, 0.93, bz, g);
    box(2.6, 0.03, 0.04, steel, bx, 0.975, 0.84, g);
    // каркас
    for (const dx of [-1.25, 1.25]) { box(0.07, 0.9, 0.07, steel, bx + dx, 0.45, 0.07, g); box(0.07, 0.9, 0.07, steel, bx + dx, 0.45, 0.78, g); }
    box(2.5, 0.04, 0.7, darkWood, bx, 0.28, bz, g);
    box(2.5, 0.05, 0.05, steel, bx, 0.6, 0.78, g);
    // тумба с ящиками
    box(0.8, 0.82, 0.74, paint(0x3d5a48), bx + 0.8, 0.45, bz, g);
    for (let i = 0; i < 3; i++) {
      box(0.74, 0.24, 0.03, paint(0x486a55), bx + 0.8, 0.14 + i * 0.27, 0.82, g);
      box(0.22, 0.03, 0.03, steel, bx + 0.8, 0.14 + i * 0.27 + 0.05, 0.85, g);
    }
    // тиски
    box(0.2, 0.1, 0.2, S(0x2f3f4f, 0.5, 0.6), bx - 1.0, 1.02, 0.4, g);
    box(0.2, 0.1, 0.06, S(0x2f3f4f, 0.5, 0.6), bx - 1.0, 1.1, 0.32, g);
    cylX(0.015, 0.3, steel, bx - 1.0, 1.04, 0.62, g); sph(0.03, steel, bx - 1.0 - 0.17, 1.04, 0.62, g);
    // «наковальня» из рельса
    box(0.3, 0.12, 0.14, S(0x25292d, 0.5, 0.8), bx + 0.45, 1.03, 0.5, g);
    box(0.5, 0.05, 0.16, S(0x25292d, 0.5, 0.8), bx + 0.45, 1.115, 0.5, g);
    // инструменты на столе
    cyl(0.012, 0.012, 0.32, S(0x7b4b26, 0.8, 0), bx - 0.4, 0.99, 0.62, g).rotation.z = Math.PI / 2;
    box(0.1, 0.05, 0.05, steel, bx - 0.55, 0.99, 0.62, g);
    box(0.28, 0.02, 0.04, steel, bx - 0.2, 0.975, 0.7, g).rotation.y = 0.3;
    // самодельный приёмник с платой
    box(0.34, 0.12, 0.2, paint(0x44484c), bx - 0.5, 1.03, 0.25, g);
    box(0.26, 0.012, 0.14, S(0x1c6b3a, 0.5, 0.2), bx - 0.5, 1.1, 0.25, g);
    for (let i = 0; i < 4; i++) box(0.03, 0.025, 0.03, S(0xcfcf6a, 0.4, 0.5), bx - 0.58 + i * 0.05, 1.12, 0.25 + (i % 2) * 0.04, g);
    cyl(0.005, 0.005, 0.5, steel, bx - 0.38, 1.35, 0.2, g).rotation.z = -0.1;
    // банка с винтиками
    const jar = cyl(0.06, 0.06, 0.13, new THREE.MeshStandardMaterial({ color: 0xa8c8c0, transparent: true, opacity: 0.4, roughness: 0.1 }), bx + 0.05, 1.03, 0.68, g);
    cyl(0.05, 0.05, 0.06, S(0x8a8a8a, 0.4, 0.8), bx + 0.05, 0.99, 0.68, g);
    cyl(0.062, 0.062, 0.02, S(0x9a3030), bx + 0.05, 1.105, 0.68, g);
    // аккумуляторы
    for (let i = 0; i < 3; i++) cyl(0.025, 0.025, 0.1, S(i ? 0x2f6fb0 : 0xb08a2f, 0.4, 0.5), bx + 1.1 + i * 0.07, 0.01 + 1.02, 0.72, g);
    // нижняя полка: ящики и инструментальный ящик
    box(0.5, 0.18, 0.3, paint(0x8a2f22), bx - 0.8, 0.39, 0.45, g);
    box(0.52, 0.02, 0.32, steel, bx - 0.8, 0.49, 0.45, g);
    box(0.4, 0.22, 0.4, wood, bx - 0.15, 0.4, 0.45, g);
    cyl(0.1, 0.1, 0.2, S(0x335f7a, 0.6, 0.4), bx + 0.4, 0.4, 0.45, g);
    // куча металлолома (видимость по складу)
    const scrapMat = [S(0x6a5a46, 0.8, 0.5), S(0x4a4f55, 0.6, 0.7), S(0x7a4a2a, 0.8, 0.5), S(0x3a3d40, 0.6, 0.6)];
    animated.scrap = [];
    for (let i = 0; i < 12; i++) {
      const m = box(rnd(0.06, 0.14), rnd(0.02, 0.06), rnd(0.05, 0.12), scrapMat[i % 4], bx + 0.95 + (i % 4) * 0.1 - 0.15 + rnd(-.02, .02), 1.0 + Math.floor(i / 6) * 0.035 + 0.01, 0.2 + (Math.floor(i / 2) % 3) * 0.1, g);
      m.rotation.set(rnd(-.2, .2), rnd(0, 3), rnd(-.2, .2));
      animated.scrap.push(m);
    }
    // лампа на шарнире
    const lamp = new THREE.Group(); lamp.position.set(bx - 1.15, 0.97, 0.18); g.add(lamp);
    cyl(0.08, 0.1, 0.03, darkSteel, 0, 0.015, 0, lamp);
    const a1 = cyl(0.012, 0.012, 0.6, steel, 0, 0.33, 0, lamp); a1.rotation.z = -0.18;
    const a2 = cyl(0.012, 0.012, 0.5, steel, 0.25, 0.7, 0, lamp); a2.rotation.z = 1.2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.17, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xc4752c, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide }));
    head.position.set(0.5, 0.72, 0.02); head.rotation.z = Math.PI + 0.1; lamp.add(head);
    sph(0.045, B(0xfff0cf), 0.5, 0.66, 0.02, lamp);
    const spot = new THREE.SpotLight(0xffe3b8, 22, 7, 0.95, 0.7, 2);
    spot.position.set(bx - 1.15 + 0.5, 0.97 + 0.66, 0.2); spot.target.position.set(bx + 0.1, 0.95, 0.5);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005; spot.shadow.normalBias = 0.02;
    group.add(spot); group.add(spot.target); lights.bench = spot;
    // табурет
    const st = new THREE.Group(); st.position.set(3.0, 0, 1.45); group.add(st);
    cyl(0.2, 0.2, 0.05, wood, 0, 0.58, 0, st);
    for (const [dx, dz] of [[-.13, -.13], [.13, -.13], [-.13, .13], [.13, .13]]) cyl(0.02, 0.025, 0.56, darkSteel, dx, 0.28, dz, st, 8);
    solid(3.0, 1.45, 0.4, 0.4);
    solid(bx, 0.43, 2.7, 0.9);
    stations.push({ id: 'bench', label: 'Верстак', x: bx, z: 1.0, reach: 2.4, marker: [bx, 2.72, 0.5] });
  }

  /* ===== ПРОДВИНУТЫЙ ВЕРСТАК — встаёт на место обычного (север, x 2.5..4.7) после улучшения ===== */
  const adv = { group: new THREE.Group(), col: null, station: null };
  {
    const g = adv.group; g.position.set(3.6, 0, 0.02); g.visible = false; group.add(g);
    // локальные координаты: стена — z = 0, фронт — +z, длина верстака вдоль x (±1.0)
    const hazardMat = TM(rep(T.hazard, 3, 0.2), 0.6, 0.2);
    const yel = S(0xd9a21b, 0.5, 0.35), blk = S(0x15181a, 0.6, 0.5), alu = S(0x9aa4ac, 0.35, 0.85);
    // стеновая панель с инструментами
    box(2.3, 1.0, 0.04, S(0x23282c, 0.7, 0.4), 0, 1.95, 0.03, g);
    for (let i = 0; i < 7; i++) {   // контурные держатели
      box(0.05, 0.05, 0.04, steel, -0.95 + i * 0.12, 2.28, 0.07, g);
      cyl(0.011, 0.011, 0.34 + (i % 3) * 0.06, i % 2 ? S(0xb23b2b, 0.5, 0.2) : alu, -0.95 + i * 0.12, 2.1, 0.08, g, 8);
    }
    for (let i = 0; i < 3; i++) box(0.34, 0.03, 0.05, steel, 0.3 + i * 0.01, 1.62 + i * 0.12, 0.07, g).rotation.z = 0.04 * i;
    // чертёжный экран
    const scr = mkTex(256, 160, (x, w, h) => {
      x.fillStyle = '#071a2e'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(80,170,255,.25)'; x.lineWidth = 1;
      for (let i = 0; i < w; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
      for (let i = 0; i < h; i += 16) { x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
      x.strokeStyle = '#7fd0ff'; x.lineWidth = 2;
      x.strokeRect(30, 34, 90, 70); x.beginPath(); x.arc(75, 69, 22, 0, TAU); x.stroke();
      x.beginPath(); x.moveTo(140, 110); x.lineTo(190, 40); x.lineTo(228, 110); x.closePath(); x.stroke();
      x.beginPath(); x.moveTo(30, 126); x.lineTo(228, 126); x.stroke();
      x.fillStyle = '#7fd0ff'; x.font = 'bold 12px monospace'; x.fillText('УЗЕЛ-08 · ПРОМ. СХЕМА', 30, 22);
    }, 1, 1, false);
    adv.screenMat = new THREE.MeshStandardMaterial({ map: scr, emissive: 0x3aa0ff, emissiveMap: scr, emissiveIntensity: 0.9, roughness: 0.4 });
    box(0.84, 0.54, 0.05, blk, -0.45, 1.98, 0.075, g);
    plane(0.76, 0.46, adv.screenMat, -0.45, 1.98, 0.102, 0, 0, g);
    // столешница из стали с жёлтой кромкой
    box(2.1, 0.07, 0.86, S(0x3b4248, 0.45, 0.8), 0, 0.96, 0.46, g);
    box(2.12, 0.035, 0.05, hazardMat, 0, 0.945, 0.9, g);
    box(2.0, 0.015, 0.76, S(0x252a2e, 0.55, 0.7), 0, 1.005, 0.46, g);
    // тумбы и каркас
    for (const dx of [-0.98, 0.98]) { box(0.08, 0.93, 0.08, yel, dx, 0.465, 0.1, g); box(0.08, 0.93, 0.08, yel, dx, 0.465, 0.82, g); }
    box(2.0, 0.05, 0.8, S(0x2c3034, 0.6, 0.6), 0, 0.26, 0.46, g);
    box(0.7, 0.8, 0.74, S(0x3c4a3f, 0.55, 0.45), 0.55, 0.52, 0.46, g);
    for (let i = 0; i < 3; i++) { box(0.64, 0.22, 0.03, S(0x4a5b4d, 0.5, 0.5), 0.55, 0.2 + i * 0.25 + 0.14, 0.84, g); box(0.2, 0.03, 0.03, alu, 0.55, 0.2 + i * 0.25 + 0.2, 0.87, g); }
    // настольный сверлильный станок
    const dr = new THREE.Group(); dr.position.set(0.75, 1.01, 0.28); g.add(dr);
    box(0.34, 0.04, 0.28, blk, 0, 0.02, 0, dr); cyl(0.04, 0.04, 0.62, alu, 0, 0.33, -0.07, dr, 12);
    box(0.2, 0.16, 0.2, S(0x2f6a4a, 0.5, 0.4), 0, 0.64, 0.0, dr); cyl(0.05, 0.05, 0.1, blk, 0, 0.72, 0.0, dr, 12);
    cyl(0.012, 0.012, 0.2, alu, 0, 0.5, 0.04, dr, 8); cyl(0.03, 0.03, 0.05, alu, 0, 0.4, 0.04, dr, 10);
    box(0.2, 0.025, 0.2, alu, 0, 0.2, 0.0, dr);
    for (const a of [0, 1.6, 3.1]) { const h = cyl(0.008, 0.008, 0.14, alu, Math.cos(a) * 0.1, 0.6, 0.12 + Math.sin(a) * 0.05, dr, 6); h.rotation.x = Math.PI / 2; }
    // тиски и «деталь» на столе
    box(0.18, 0.09, 0.2, S(0x7a2a22, 0.5, 0.6), 0.12, 1.06, 0.55, g); box(0.18, 0.06, 0.05, S(0x7a2a22, 0.5, 0.6), 0.12, 1.1, 0.43, g);
    cylX(0.012, 0.28, alu, 0.12, 1.07, 0.7, g); sph(0.025, alu, 0.27, 1.07, 0.7, g, 8, 6);
    // печатная плата на стенде с лупой
    box(0.42, 0.015, 0.3, S(0x1c6b3a, 0.5, 0.2), -0.35, 1.03, 0.55, g);
    for (let i = 0; i < 9; i++) box(0.04 + (i % 3) * 0.015, 0.02, 0.03, i % 2 ? blk : S(0xcfcf6a, 0.4, 0.5), -0.5 + (i % 5) * 0.075, 1.045, 0.47 + Math.floor(i / 5) * 0.12, g);
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 20), alu); lens.position.set(-0.35, 1.34, 0.62); lens.rotation.x = -0.2; g.add(lens);
    plane(0.2, 0.2, new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.2, roughness: 0.1, side: THREE.DoubleSide }), -0.35, 1.34, 0.62, 0, -0.2, g);
    cyl(0.012, 0.012, 0.3, alu, -0.35, 1.18, 0.78, g, 8).rotation.x = -0.3; cyl(0.05, 0.06, 0.03, blk, -0.35, 1.03, 0.82, g, 12);
    // паяльная станция и катушки провода
    box(0.18, 0.1, 0.14, S(0x1d2a36, 0.5, 0.4), -0.82, 1.06, 0.28, g);
    animated.advLed = sph(0.013, new THREE.MeshBasicMaterial({ color: 0x4aff8a, fog: false }), -0.78, 1.1, 0.35, g, 8, 6);
    for (let i = 0; i < 2; i++) { cylZ(0.07, 0.06, S(i ? 0xb8392b : 0x2f5fb0, 0.6, 0.3), -0.2 + i * 0.16, 1.07, 0.18, g); }
    // ящики с деталями (на полке)
    box(0.9, 0.04, 0.3, S(0x30363b, 0.6, 0.6), 0.55, 1.42, 0.17, g);
    for (let i = 0; i < 4; i++) { box(0.19, 0.14, 0.26, S([0x9a3a2a, 0x2f6fb0, 0xc79a2a, 0x3f8a5a][i], 0.6, 0.3), 0.2 + i * 0.22, 1.5, 0.17, g); }
    // подвесная лампа
    box(1.2, 0.05, 0.14, S(0x1a1d1f), 0, 2.58, 0.4, g); box(1.1, 0.03, 0.1, B(0xe6f3ff), 0, 2.55, 0.4, g);
    adv.light = new THREE.PointLight(0xbfe0ff, 0, 6.5, 2); adv.light.position.set(3.6, 2.45, 0.9); group.add(adv.light);
    // металлолом/стальные заготовки на полу рядом
    for (let i = 0; i < 4; i++) { const r = cylX(0.025, 0.7, S(0x5a6168, 0.4, 0.8), 0, 0.03 + (i % 2) * 0.05, 1.0 + i * 0.07, g); r.rotation.y = rnd(-0.2, 0.2); }
  }

  /* ===== КРОВАТЬ (СВ угол) ===== */
  {
    const g = new THREE.Group(); group.add(g);
    const cx = 10.0, z0 = 0.05, len = 2.15, wd = 1.05;
    const frameM = S(0x30363b, 0.55, 0.7);
    // изголовье и изножье
    box(wd + 0.1, 0.9, 0.05, frameM, cx, 0.65, z0 + 0.03, g);
    for (let i = 0; i < 6; i++) box(0.02, 0.5, 0.02, frameM, cx - 0.45 + i * 0.18, 0.88, z0 + 0.03, g);
    box(wd + 0.1, 0.5, 0.05, frameM, cx, 0.45, z0 + len, g);
    for (const dx of [-wd / 2, wd / 2]) box(0.05, 0.08, len, frameM, cx + dx, 0.32, z0 + len / 2, g);
    // матрас
    box(wd - 0.02, 0.2, len - 0.1, TM(T.sheet, 0.95), cx, 0.45, z0 + len / 2, g);
    box(wd - 0.02, 0.04, len - 0.1, S(0x222527), cx, 0.31, z0 + len / 2, g);
    // одеяло
    const bl = box(wd + 0.04, 0.09, 1.3, TM(T.blanket, 1), cx, 0.6, z0 + len - 0.75, g);
    bl.rotation.z = 0.01;
    box(wd + 0.05, 0.04, 0.28, TM(T.blanket, 1), cx, 0.66, z0 + len - 1.35, g);
    // подушка
    const pil = sph(0.3, S(0xcfc7b4, 1, 0), cx, 0.64, z0 + 0.4, g); pil.scale.set(1.05, 0.34, 0.75);
    // плюшевый медведь
    const bear = new THREE.Group(); bear.position.set(cx + 0.25, 0.72, z0 + 0.85); bear.rotation.y = -0.6; g.add(bear);
    const fur = S(0x9a6b3d, 1, 0);
    sph(0.09, fur, 0, 0, 0, bear); sph(0.065, fur, 0, 0.12, 0, bear); sph(0.025, fur, -0.05, 0.18, 0, bear); sph(0.025, fur, 0.05, 0.18, 0, bear);
    sph(0.012, S(0x111111), -0.02, 0.13, 0.058, bear); sph(0.012, S(0x111111), 0.02, 0.13, 0.058, bear);
    // тумбочка
    const nx = 8.65, nz = 0.34;
    box(0.55, 0.55, 0.45, darkWood, nx, 0.28, nz, g);
    box(0.5, 0.2, 0.02, S(0x5b4330), nx, 0.4, nz + 0.23, g); sph(0.02, steel, nx, 0.4, nz + 0.25, g, 8, 6);
    box(0.5, 0.2, 0.02, S(0x5b4330), nx, 0.16, nz + 0.23, g); sph(0.02, steel, nx, 0.16, nz + 0.25, g, 8, 6);
    // лампа на тумбочке
    cyl(0.07, 0.08, 0.03, S(0x2a2a2a), nx - 0.1, 0.58, nz, g);
    cyl(0.012, 0.012, 0.2, steel, nx - 0.1, 0.69, nz, g);
    const shade = cyl(0.07, 0.13, 0.16, new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa24a, emissiveIntensity: 0.85, roughness: 1, side: THREE.DoubleSide }), nx - 0.1, 0.84, nz, g);
    lights.bed = new THREE.PointLight(0xffa860, 7, 7, 2); lights.bed.position.set(nx - 0.1, 0.9, nz + 0.1); group.add(lights.bed);
    // будильник, книга, рамка
    box(0.12, 0.09, 0.05, S(0x7a2a2a, 0.5, 0.3), nx + 0.12, 0.61, nz + 0.05, g);
    box(0.09, 0.05, 0.005, B(0x9bff9b), nx + 0.12, 0.62, nz + 0.078, g);
    box(0.2, 0.04, 0.14, S(0x35506b), nx + 0.1, 0.59, nz - 0.1, g).rotation.y = 0.4;
    const fr = box(0.13, 0.17, 0.02, S(0x20150d), nx + 0.2, 0.67, nz - 0.12, g); fr.rotation.set(-0.15, -0.3, 0);
    plane(0.1, 0.13, TM(T.kids, 0.6), nx + 0.2 + 0.0, 0.67, nz - 0.108, -0.3, -0.15, g);
    // коврик у кровати
    plane(1.0, 1.5, TM(rep(T.blanket, 1.5, 2), 1), cx - 1.3, 0.011, 1.4, 0, -Math.PI / 2, g).rotation.z = 0.2;
    solid(cx, z0 + len / 2, wd + 0.15, len);
    solid(nx, nz, 0.6, 0.5);
    stations.push({ id: 'bed', label: 'Кровать', x: cx - 0.4, z: 1.3, reach: 2.4, marker: [cx, 1.45, z0 + 1.1] });
  }

  /* ===== СТОЛ (восток, центр) ===== */
  {
    const g = new THREE.Group(); group.add(g);
    const tx = 8.0, tz = 5.0;
    // ковёр
    plane(3.6, 2.7, TM(T.rug, 1, 0), tx - 0.1, 0.012, tz, 0, -Math.PI / 2, g);
    // стол
    box(1.05, 0.06, 1.95, wood, tx, 0.77, tz, g);
    box(1.0, 0.1, 1.9, darkWood, tx, 0.69, tz, g);
    for (const [dx, dz] of [[-.45, -.9], [.45, -.9], [-.45, .9], [.45, .9]]) box(0.07, 0.72, 0.07, darkWood, tx + dx, 0.36, tz + dz, g);
    solid(tx, tz, 1.15, 2.05);
    // стулья
    const chair = (x, z, ry) => {
      const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c);
      box(0.46, 0.05, 0.46, wood, 0, 0.46, 0, c); box(0.46, 0.46, 0.04, wood, 0, 0.74, -0.21, c);
      for (const [dx, dz] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) box(0.04, 0.44, 0.04, darkWood, dx, 0.22, dz, c);
      box(0.4, 0.02, 0.4, S(0x7a2e2a, 1, 0), 0, 0.495, 0, c);
      solid(x, z, 0.5, 0.5);
    };
    chair(7.0, 4.45, Math.PI / 2); chair(7.05, 5.55, Math.PI / 2 + 0.2); chair(9.0, 5.0, -Math.PI / 2 - 0.15);
    // карта на столе
    plane(0.72, 0.48, TM(T.paper, 0.9, 0), tx - 0.05, 0.802, tz - 0.55, 0.15, -Math.PI / 2, g);
    // дневник (интерактивный предмет)
    // альманах монстров — толстая кожаная книга с золотым тиснением
    {
      const al = new THREE.Group(); al.position.set(tx - 0.12, 0.81, tz - 0.12); al.rotation.y = 0.35; g.add(al);
      const leather = S(0x5a1e1a, 0.55, 0.1), gold = S(0xd4a83a, 0.35, 0.8);
      box(0.27, 0.06, 0.37, leather, 0, 0.03, 0, al);
      box(0.245, 0.04, 0.35, S(0xe9dfc2, 1, 0), 0.01, 0.03, 0.0, al);
      box(0.018, 0.064, 0.37, S(0x3e1411, 0.6, 0.1), -0.125, 0.03, 0, al);
      box(0.2, 0.004, 0.28, gold, 0.01, 0.0625, 0, al);
      box(0.17, 0.005, 0.24, leather, 0.01, 0.065, 0, al);
      box(0.1, 0.006, 0.1, gold, 0.01, 0.068, 0, al).rotation.y = Math.PI / 4;
      for (const [cx, cz] of [[-0.12, -0.17], [0.12, -0.17], [-0.12, 0.17], [0.12, 0.17]]) box(0.03, 0.062, 0.03, gold, cx, 0.031, cz, al);
    }
    const jr = new THREE.Group(); jr.position.set(tx - 0.12, 0.81, tz + 0.5); jr.rotation.y = -0.4; g.add(jr);
    box(0.24, 0.03, 0.32, S(0x2e4a3a, 0.8, 0.1), 0, 0, 0, jr);
    box(0.22, 0.02, 0.3, S(0xe6dcc0, 1, 0), 0.005, 0.005, 0, jr);
    box(0.012, 0.034, 0.32, S(0x20332a), -0.115, 0, 0, jr);
    // ручка
    cyl(0.006, 0.006, 0.14, S(0x111111), 0.2, 0.02, 0.05, jr).rotation.z = Math.PI / 2;
    // кружки
    const mug = (x, z, c) => { cyl(0.045, 0.04, 0.09, S(c, 0.4, 0.1), x, 0.845, z, g); cyl(0.038, 0.038, 0.005, S(0x2a1608, 0.2), x, 0.89, z, g); };
    mug(tx + 0.28, tz + 0.2, 0xe8e4d8); mug(tx + 0.3, tz - 0.15, 0x4b78a8);
    // консервы и ложка
    cyl(0.05, 0.05, 0.1, S(0xa0a39c, 0.4, 0.8), tx + 0.18, 0.85, tz + 0.65, g);
    cyl(0.051, 0.051, 0.04, S(0xb54b2a, 0.6, 0.2), tx + 0.18, 0.85, tz + 0.65, g);
    // радио с мигающим диодом
    const radio = new THREE.Group(); radio.position.set(tx + 0.25, 0.8, tz + 0.85); radio.rotation.y = 0.5; g.add(radio);
    box(0.3, 0.16, 0.12, paint(0x6b6a5c), 0, 0.08, 0, radio);
    box(0.12, 0.08, 0.005, S(0x1d2a22, 0.3, 0.1), -0.06, 0.09, 0.062, radio);
    cyl(0.025, 0.025, 0.01, S(0x222222), 0.08, 0.09, 0.062, radio).rotation.x = Math.PI / 2;
    animated.led = sph(0.012, new THREE.MeshBasicMaterial({ color: 0xff3a2a }), 0.12, 0.13, 0.062, radio);
    cyl(0.004, 0.004, 0.4, steel, 0.12, 0.35, -0.03, radio).rotation.z = -0.25;
    // горшок с растением
    cyl(0.07, 0.055, 0.1, S(0x9a5a3a, 0.9, 0), tx + 0.3, 0.85, tz - 0.8, g);
    for (let i = 0; i < 7; i++) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.2, 6), S(0x3f8a3a, 0.7, 0));
      lf.position.set(tx + 0.3 + Math.sin(i * 0.9) * 0.05, 1.0, tz - 0.8 + Math.cos(i * 0.9) * 0.05);
      lf.rotation.set(Math.cos(i * 0.9) * 0.5, 0, -Math.sin(i * 0.9) * 0.5); g.add(lf);
    }
    // подвесная лампа (качается)
    const hang = new THREE.Group(); hang.position.set(tx, H, tz); group.add(hang); animated.hang = hang;
    cyl(0.008, 0.008, 1.3, S(0x0d0d0d), 0, -0.65, 0, hang, 6);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 10, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3f5f4c, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide }));
    dome.position.y = -1.35; hang.add(dome);
    sph(0.07, B(0xfff2cf), 0, -1.4, 0, hang);
    const tl = new THREE.PointLight(0xffd29a, 5, 12, 2); tl.position.set(0, -1.45, 0); tl.castShadow = true;
    tl.shadow.mapSize.set(512, 512); tl.shadow.bias = -0.002; tl.shadow.normalBias = 0.03; tl.shadow.camera.near = 0.15;
    hang.add(tl); lights.table = tl;
    dome.castShadow = false;
    // доска с картой сети и выцветшими набросками
    // (рамка раньше была повёрнута на 90° и торчала из стены в комнату — теперь она плоско прилегает к стене)
    box(0.04, 1.3, 2.2, S(0x5a4026, 0.8, 0), W - 0.02, 1.7, 5.0, g);
    plane(2.05, 1.15, TM(T.paper, 0.95, 0), W - 0.045, 1.7, 5.0, -Math.PI / 2, 0, g);
    for (let i = 0; i < 3; i++) {
      const p = plane(0.42, 0.42, TM(T.kids, 0.95, 0), W - 0.03, 1.5 + (i % 2) * 0.45, 6.5 + i * 0.5, -Math.PI / 2, 0, g);
      p.rotation.z = rnd(-0.12, 0.12);
    }
    stations.push({ id: 'table', label: 'Стол', x: tx - 0.6, z: tz, reach: 2.5, marker: [tx, 1.42, tz + 0.1] });
  }

  /* ===== СТЕЛЛАЖ СО ЗАПАСАМИ (запад) ===== */
  {
    const g = new THREE.Group(); group.add(g);
    const sx = 0.3, z0 = 3.3, z1 = 5.9, zc = (z0 + z1) / 2;
    const shM = S(0x49545c, 0.55, 0.65);
    for (const z of [z0, zc, z1]) for (const dx of [0.05, 0.52]) box(0.05, 2.25, 0.05, shM, dx, 1.12, z, g);
    const levels = [0.25, 0.85, 1.4, 1.95];
    for (const y of levels) box(0.52, 0.04, z1 - z0 + 0.1, wood, sx + 0.02, y, zc, g);
    // уровень 1: канистры и ящики
    for (let i = 0; i < 3; i++) {
      const jc = box(0.22, 0.3, 0.14, S(i === 1 ? 0x2f5f8a : 0x7a8a3a, 0.5, 0.2), 0.3, 0.42, 3.5 + i * 0.22, g);
      box(0.06, 0.05, 0.05, S(0x222222), 0.3, 0.6, 3.5 + i * 0.22 + 0.04, g);
    }
    box(0.4, 0.28, 0.6, wood, 0.32, 0.41, 5.2, g); box(0.4, 0.28, 0.5, wood, 0.32, 0.41, 5.7, g).rotation.y = 0.05;
    // уровень 2: консервы (еда)
    animated.cans = [];
    const canCols = [0xb54b2a, 0x7a8f3a, 0xa8a8a0, 0xc79a2a];
    for (let i = 0; i < 14; i++) {
      const row = Math.floor(i / 7), col = i % 7;
      const cm = cyl(0.045, 0.045, 0.11, S(canCols[i % 4], 0.45, 0.5), 0.2 + row * 0.2, 0.93, 3.45 + col * 0.36 + (row ? 0.12 : 0), g, 12);
      animated.cans.push(cm);
    }
    // уровень 3: медикаменты
    animated.meds = []; animated.bands = [];
    for (let i = 0; i < 4; i++) {
      const mb = box(0.2, 0.14, 0.26, TM(T.crossMed, 0.5, 0.1), 0.3, 1.49, 3.55 + i * 0.32, g);
      animated.meds.push(mb);
    }
    for (let i = 0; i < 6; i++) {
      const bd = cyl(0.04, 0.04, 0.05, S(0xeee8da, 1, 0), 0.38, 1.445, 4.9 + (i % 3) * 0.14, g, 14); bd.position.y += Math.floor(i / 3) * 0.055;
      animated.bands.push(bd);
    }
    // уровень 4: патроны и батареи
    animated.ammo = []; animated.batts = [];
    for (let i = 0; i < 4; i++) animated.ammo.push(box(0.2, 0.12, 0.3, TM(T.ammo, 0.6, 0.1), 0.3, 2.01, 3.5 + i * 0.34, g));
    for (let i = 0; i < 3; i++) animated.batts.push(box(0.14, 0.16, 0.2, S(0x2d6fb0, 0.4, 0.4), 0.3, 2.03, 5.0 + i * 0.25, g));
    // люминесцентная лампа
    box(0.12, 0.05, 1.5, S(0x303030), 0.55, H - 0.35, zc, g);
    box(0.08, 0.03, 1.4, B(0xe8f3ff), 0.55, H - 0.39, zc, g);
    lights.shelf = new THREE.PointLight(0xdfeaff, 7, 8, 2); lights.shelf.position.set(0.9, H - 0.6, zc); group.add(lights.shelf);
    solid(0.3, zc, 0.62, z1 - z0 + 0.1);
    stations.push({ id: 'shelf', label: 'Склад', x: 0.9, z: zc, reach: 2.7, marker: [0.7, 2.5, zc] });
  }

  /* ===== ШЛЮЗ (юг) ===== */
  {
    const g = new THREE.Group(); group.add(g);
    const dx = 5.5, z = D;
    const hz = TM(rep(T.hazard, 2, 1), 0.6, 0.2);
    box(2.1, 0.2, 0.3, hz, dx, 2.5, z - 0.15, g);
    box(0.2, 2.5, 0.3, hz, dx - 1.0, 1.25, z - 0.15, g); box(0.2, 2.5, 0.3, hz, dx + 1.0, 1.25, z - 0.15, g);
    box(1.8, 2.4, 0.12, S(0x4d5a52, 0.5, 0.65), dx, 1.2, z - 0.1, g);
    for (let i = 0; i < 3; i++) box(1.7, 0.05, 0.03, darkSteel, dx, 0.5 + i * 0.7, z - 0.17, g);
    box(0.05, 2.35, 0.03, darkSteel, dx, 1.2, z - 0.17, g);
    // болты
    for (let i = 0; i < 12; i++) { const a = i / 12; cyl(0.025, 0.025, 0.03, steel, dx - 0.82 + (i % 6) * 0.328, i < 6 ? 2.28 : 0.14, z - 0.17, g, 8).rotation.x = Math.PI / 2; }
    // штурвал
    const wheel = new THREE.Group(); wheel.position.set(dx - 0.35, 1.2, z - 0.22); g.add(wheel);
    const tor = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 24), S(0xa8a090, 0.4, 0.7)); wheel.add(tor);
    for (let i = 0; i < 4; i++) { const sp = box(0.44, 0.03, 0.03, S(0xa8a090, 0.4, 0.7), 0, 0, 0, wheel); sp.rotation.z = i * Math.PI / 4; }
    cyl(0.05, 0.05, 0.06, S(0xa8a090, 0.4, 0.7), 0, 0, 0, wheel).rotation.x = Math.PI / 2;
    // индикатор и табличка
    plane(2.0, 0.5, TM(T.sign, 0.5, 0.1), dx, 2.85, z - 0.03, Math.PI, 0, g);
    box(0.14, 0.14, 0.05, S(0x1a1a1a), dx + 0.62, 1.55, z - 0.19, g);
    animated.doorLamp = sph(0.045, B(0x4aff8a), dx + 0.62, 1.55, z - 0.22, g);
    lights.door = new THREE.PointLight(0x4aff8a, 5, 6, 2); lights.door.position.set(dx + 0.62, 1.6, z - 0.6); group.add(lights.door);
    // полосы на полу
    plane(2.4, 0.5, TM(rep(T.hazard, 3, 1), 0.7, 0), dx, 0.014, z - 0.9, 0, -Math.PI / 2, g);
    solid(dx, z - 0.12, 2.4, 0.4);
    stations.push({ id: 'door', label: 'Шлюз', x: dx, z: z - 0.4, reach: 2.8, marker: [dx, 3.05, z - 0.3] });
  }

  /* ===== ЛЮК В ПОДВАЛ (юг, между шлюзом и генератором) — появляется после постройки подвала на продвинутом верстаке ===== */
  const cellar = { group: new THREE.Group(), col: null, station: null };
  {
    const g = cellar.group; g.visible = false; group.add(g);
    const hx = 7.9, hz = 7.9 + ez, sz = 1.4;
    const hazardM = TM(rep(T.hazard, 2, 0.4), 0.6, 0.2);
    box(sz + 0.2, 0.05, sz + 0.2, S(0x23282c, 0.6, 0.6), hx, 0.025, hz, g);
    for (const [dx, dz, w, d] of [[0, -sz / 2 - 0.05, sz + 0.3, 0.1], [0, sz / 2 + 0.05, sz + 0.3, 0.1], [-sz / 2 - 0.05, 0, 0.1, sz], [sz / 2 + 0.05, 0, 0.1, sz]]) box(w, 0.06, d, hazardM, hx + dx, 0.03, hz + dz, g);
    const lid = box(sz, 0.07, sz, S(0x59635b, 0.5, 0.7), hx, 0.085, hz, g);
    for (let i = -2; i <= 2; i++) box(sz - 0.1, 0.02, 0.04, darkSteel, hx, 0.13, hz + i * 0.27, g);
    box(0.5, 0.03, 0.08, steel, hx, 0.15, hz + 0.45, g);
    box(0.06, 0.06, 0.4, steel, hx + 0.2, 0.15, hz + 0.45, g);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(0.04, 0.04, 0.04, steel, hx + dx * (sz / 2 - 0.1), 0.14, hz + dz * (sz / 2 - 0.1), g, 8);
    void lid;
    g.traverse(o => { o.userData.noPick = true; });
    cellar.col = { x0: hx - sz / 2 - 0.12, x1: hx + sz / 2 + 0.12, z0: hz - sz / 2 - 0.12, z1: hz + sz / 2 + 0.12, active: false };
    colliders.push(cellar.col);
    cellar.station = { id: 'hatch', label: 'Люк в подвал', x: hx, z: hz - 1.15, reach: 2.2, marker: [hx, 1.0, hz], enabled: false };
    stations.push(cellar.station);
    // тусклое свечение из люка
    cellar.light = new THREE.PointLight(0xffc88a, 0, 4, 2); cellar.light.position.set(hx, 0.5, hz); group.add(cellar.light);
  }

  /* ===== ЛЮК НА ПОВЕРХНОСТЬ (потолок): выход на улицу — только в противогазе ===== */
  {
    const g = new THREE.Group(); group.add(g);
    const hx = 3.7, hz = 4.7, sz = 1.15, yC = H;
    const hazardM = TM(rep(T.hazard, 2, 0.4), 0.6, 0.2), lidM = S(0x59635b, 0.5, 0.7);
    box(sz + 0.34, 0.06, sz + 0.34, S(0x23282c, 0.6, 0.6), hx, yC - 0.03, hz, g);                // рама
    for (const [dx, dz, w, d] of [[0, -sz / 2 - 0.1, sz + 0.34, 0.1], [0, sz / 2 + 0.1, sz + 0.34, 0.1], [-sz / 2 - 0.1, 0, 0.1, sz], [sz / 2 + 0.1, 0, 0.1, sz]]) box(w, 0.02, d, hazardM, hx + dx, yC - 0.07, hz + dz, g);
    box(sz, 0.06, sz, lidM, hx, yC - 0.1, hz, g);                                                   // крышка
    for (let i = -2; i <= 2; i++) box(sz - 0.1, 0.02, 0.04, darkSteel, hx, yC - 0.14, hz + i * 0.22, g);
    const wheel = new THREE.Group(); wheel.position.set(hx, yC - 0.2, hz); wheel.rotation.x = Math.PI / 2; g.add(wheel);   // штурвал-запор
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.024, 8, 24), S(0xa8a090, 0.4, 0.7)));
    for (let i = 0; i < 3; i++) { const sp = box(0.4, 0.03, 0.03, S(0xa8a090, 0.4, 0.7), 0, 0, 0, wheel); sp.rotation.z = i * Math.PI / 3; }
    // скоба-лестница вдоль стены к люку
    for (const dx of [-0.2, 0.2]) cyl(0.022, 0.022, 1.7, steel, hx + dx, yC - 0.95, hz + sz / 2 + 0.1, g, 8);
    for (let i = 0; i < 6; i++) cylX(0.016, 0.44, steel, hx, yC - 0.3 - i * 0.28, hz + sz / 2 + 0.1, g);
    // табличка
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const cx = cv.getContext('2d');
    cx.fillStyle = '#c9a516'; cx.fillRect(0, 0, 512, 192); cx.fillStyle = '#111'; cx.fillRect(8, 8, 496, 176);
    cx.fillStyle = '#e8d34a'; cx.font = 'bold 44px sans-serif'; cx.textAlign = 'center'; cx.fillText('ВЫХОД НА ПОВЕРХНОСТЬ', 256, 68);
    cx.fillStyle = '#ff5a4a'; cx.font = 'bold 36px sans-serif'; cx.fillText('☣ ТОЛЬКО В ПРОТИВОГАЗЕ ☣', 256, 120);
    cx.fillStyle = '#9ad'; cx.font = '24px sans-serif'; cx.fillText('воздух снаружи заражён', 256, 160);
    const sgn = new THREE.CanvasTexture(cv); sgn.colorSpace = THREE.SRGBColorSpace;
    plane(1.1, 0.41, new THREE.MeshBasicMaterial({ map: sgn, side: THREE.DoubleSide }), hx, yC - 0.78, hz - sz / 2 - 0.3, 0, 0, g);
    for (const dx of [-0.5, 0.5]) cyl(0.008, 0.008, 0.55, steel, hx + dx, yC - 0.5, hz - sz / 2 - 0.3, g, 6);
    g.traverse(o => { o.userData.noPick = true; });
    stations.push({ id: 'skyhatch', label: 'Люк на поверхность', x: hx, z: hz, reach: 2.3, marker: [hx, yC - 0.55, hz] });
  }

  /* ===== Декор: часы, календарь, ящики, генератор, гирлянда ===== */
  {
    // часы
    const ck = new THREE.Group(); ck.position.set(7.2, 2.35, 0.04); group.add(ck);
    plane(0.46, 0.46, new THREE.MeshStandardMaterial({ map: T.clock, roughness: 0.4, transparent: true }), 0, 0, 0, 0, 0, ck);
    animated.hourH = new THREE.Group(); animated.minH = new THREE.Group(); animated.secH = new THREE.Group();
    for (const [h, len, w, c] of [[animated.hourH, 0.11, 0.014, 0x111111], [animated.minH, 0.17, 0.01, 0x111111], [animated.secH, 0.19, 0.005, 0xb02a2a]]) {
      box(w, len, 0.004, B(c), 0, len / 2, 0.006, h); ck.add(h);
    }
    // календарь с номером дня
    const cal = document.createElement('canvas'); cal.width = 128; cal.height = 160; animated.calCtx = cal.getContext('2d');
    animated.calTex = new THREE.CanvasTexture(cal); animated.calTex.colorSpace = THREE.SRGBColorSpace;
    plane(0.34, 0.42, new THREE.MeshStandardMaterial({ map: animated.calTex, roughness: 0.9 }), 6.3, 1.75, 0.035);
    // полка с рамкой
    box(0.9, 0.04, 0.2, darkWood, 6.7, 1.25, 0.12);
    box(0.14, 0.18, 0.02, S(0x20150d), 6.4, 1.36, 0.1); plane(0.1, 0.14, TM(T.kids, 0.6), 6.4, 1.36, 0.112);
    cyl(0.05, 0.04, 0.12, S(0x6b8f9a, 0.3, 0.1), 7.0, 1.33, 0.12);

    // ящики и бочка (юго-запад)
    const crate = (x, y, z, s, ry) => { const c = box(s, s, s, wood, x, y, z); c.rotation.y = ry; box(s + 0.02, 0.05, s + 0.02, darkWood, x, y - s / 2 + 0.03, z).rotation.y = ry; box(s + 0.02, 0.05, s + 0.02, darkWood, x, y + s / 2 - 0.03, z).rotation.y = ry; };
    crate(0.7, 0.4, 8.2 + ez, 0.8, 0.1); crate(1.6, 0.3, 8.3 + ez, 0.6, -0.2); crate(0.8, 1.05, 8.2 + ez, 0.55, 0.5);
    solid(1.1, 8.25 + ez, 2.0, 0.9);
    cyl(0.3, 0.3, 0.9, S(0x375a78, 0.5, 0.5), 2.6, 0.45, 8.45 + ez); cyl(0.31, 0.31, 0.03, darkSteel, 2.6, 0.7, 8.45 + ez); cyl(0.31, 0.31, 0.03, darkSteel, 2.6, 0.2, 8.45 + ez);
    solid(2.6, 8.45 + ez, 0.65, 0.65);

    const GX = 9.9 + ex, GZ = 8.1 + ez;
    // генератор (юго-восток) — рабочий: бак, запуск, кабель к продвинутому верстаку
    const gen = new THREE.Group(); gen.position.set(GX, 0, GZ); group.add(gen);
    animated.genG = gen;
    box(1.4, 0.9, 0.9, paint(0x39503d), 0, 0.55, 0, gen);
    box(1.5, 0.1, 1.0, darkSteel, 0, 0.05, 0, gen);
    for (let i = 0; i < 6; i++) box(0.9, 0.025, 0.02, S(0x1a1a1a), -0.1, 0.35 + i * 0.1, -0.46, gen);
    for (let i = 0; i < 5; i++) box(0.9, 0.025, 0.02, S(0x1a1a1a), -0.1, 0.35 + i * 0.1, 0.46, gen);
    box(0.3, 0.3, 0.02, S(0x222222), 0.42, 0.7, -0.46, gen);
    cylX(0.1, 0.9, steel, -0.2, 1.15, 0, gen);
    cylZ(0.07, 0.6, steel, 0.5, 1.1, 0, gen);
    animated.genLed = sph(0.02, new THREE.MeshBasicMaterial({ color: 0x4aff8a, fog: false }), 0.42, 0.88, -0.475, gen);
    plane(0.34, 0.2, TM(T.hazard, 0.7, 0), 0.5, 0.5, 0.465, 0, 0, gen);
    // топливный бак сверху и горловина
    box(0.5, 0.2, 0.62, paint(0xb8431f), 0.35, 1.1, 0, gen);
    cyl(0.05, 0.05, 0.06, darkSteel, 0.5, 1.23, 0.18, gen);
    // табло: уровень топлива и состояние
    const gc = document.createElement('canvas'); gc.width = 128; gc.height = 128;
    animated.genCtx = gc.getContext('2d'); animated.genTex = new THREE.CanvasTexture(gc); animated.genTex.colorSpace = THREE.SRGBColorSpace; animated.genKey = '';
    plane(0.27, 0.27, new THREE.MeshBasicMaterial({ map: animated.genTex, fog: false }), 0.42, 0.7, -0.473, Math.PI, 0, gen);
    // разъём для кабеля (запад) и ручка стартера
    box(0.05, 0.14, 0.14, S(0x151515, 0.5, 0.4), -0.71, 0.42, 0, gen);
    animated.genSocket = sph(0.018, new THREE.MeshBasicMaterial({ color: 0x3a3a3a, fog: false }), -0.74, 0.42, 0, gen, 8, 6);
    cylZ(0.012, 0.18, S(0xb8392b, 0.5, 0.2), -0.35, 0.78, 0.5, gen);
    // выхлоп: клубы дыма
    animated.smoke = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8a8a8a, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      m.userData.ph = i / 6; gen.add(m); animated.smoke.push(m);
    }
    lights.gen = new THREE.PointLight(0xffa860, 0, 5, 2); lights.gen.position.set(GX, 1.6, GZ - 0.7); group.add(lights.gen);
    solid(GX, GZ, 1.5, 1.0);
    stations.push({ id: 'gen', label: 'Генератор', x: GX, z: GZ - 1.1, reach: 2.3, marker: [GX, 1.75, GZ] });

    // силовой кабель: генератор → вдоль стен → продвинутый верстак (виден, только когда подключён)
    {
      const cg = new THREE.Group(); cg.visible = false; group.add(cg); animated.cable = cg;
      animated.cableMat = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.55, metalness: 0.2, emissive: 0x2a8cff, emissiveIntensity: 0 });
      const pts = [[9.14 + ex, 0.42, GZ], [9.0 + ex, 0.42, GZ], [9.0 + ex, 0.03, GZ], [9.0 + ex, 0.03, 8.88 + ez], [0.14, 0.03, 8.88 + ez], [0.14, 0.03, 0.14], [2.45, 0.03, 0.14], [2.45, 0.55, 0.14], [2.58, 0.55, 0.14]];
      for (let i = 0; i < pts.length; i++) {
        const a = new THREE.Vector3(...pts[i]);
        const j = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), animated.cableMat); j.position.copy(a); cg.add(j);
        if (i === pts.length - 1) break;
        const b = new THREE.Vector3(...pts[i + 1]), len = a.distanceTo(b);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 8), animated.cableMat);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        cg.add(m);
      }
      // штекеры на концах и скобы вдоль пола
      for (const [x, y, z] of [pts[0], pts[pts.length - 1]]) box(0.07, 0.07, 0.07, S(0xc79a2a, 0.4, 0.6), x, y, z, cg);
      for (let x = 8.2 + ex; x > 0.5; x -= 1.7) box(0.04, 0.012, 0.07, darkSteel, x, 0.014, 8.88 + ez, cg);
      for (let z = 8.2 + ez; z > 0.4; z -= 1.6) box(0.07, 0.012, 0.04, darkSteel, 0.14, 0.014, z, cg);
      for (let x = 0.9; x < 2.4; x += 0.75) box(0.04, 0.012, 0.07, darkSteel, x, 0.014, 0.14, cg);
    }

    // гирлянда над кроватью и столом (восточная стена)
    const pts = [];
    const colors = [0xffd27a, 0xff8a5a, 0x9be8ff, 0xffa8d0, 0xa8ff9b];
    const runs = [[0.5, 2.5], [2.5, 4.5]];
    let n = 0;
    for (const [za, zb] of runs) {
      const seg = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12; const z = za + (zb - za) * u; const y = 2.75 - Math.sin(u * Math.PI) * 0.3; seg.push(new THREE.Vector3(W - 0.06, y, z)); }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: 0x151515 })));
      for (let i = 1; i < 12; i++) { sph(0.035, B(colors[n++ % colors.length]), seg[i].x, seg[i].y - 0.04, seg[i].z, group, 8, 6); }
    }
    lights.string = new THREE.PointLight(0xffb070, 3, 6, 2); lights.string.position.set(W - 0.5, 2.5, 2.5); group.add(lights.string);
  }

  /* ===== МЕБЕЛЬ И ЯЩИКИ: расставляются игроком где угодно ===== */
  const fstate = { radioOn: false };
  const inst = new Map();   // uid → { rec, model, col, dims, lit }
  lights.candle = new THREE.PointLight(0xff9a45, 0, 7, 2); lights.candle.position.set(6.7, 1.55, 0.3); group.add(lights.candle);
  // охват мебели на полу (с учётом поворота)
  const footprint = (id, x, z, ry) => {
    const d = furnDims(id), c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
    const hx = c * d.w / 2 + sn * d.d / 2, hz = sn * d.w / 2 + c * d.d / 2;
    return { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz };
  };
  function addPlaced(rec) {
    if (inst.has(rec.uid)) return inst.get(rec.uid);
    const model = buildFurniture(rec.id); if (!model) return null;
    model.position.set(rec.x, rec.y, rec.z); model.rotation.y = rec.ry; group.add(model);
    model.traverse(o => { if (o.isMesh) { o.castShadow = !(o.geometry && o.geometry.type === 'PlaneGeometry'); o.receiveShadow = true; } });
    if (model.userData.rack) setRackWeapons(model, (rec.items || []).map(s => s.id.slice(3)));
    let col = null;
    if (SOLID_FURN[rec.id] && rec.y < 0.06) { col = footprint(rec.id, rec.x, rec.z, rec.ry); colliders.push(col); }
    const it = { rec, model, col, dims: furnDims(rec.id), lit: true };
    inst.set(rec.uid, it); return it;
  }
  function removePlaced(uid) {
    const it = inst.get(uid); if (!it) return;
    group.remove(it.model);
    if (it.col) { const i = colliders.indexOf(it.col); if (i >= 0) colliders.splice(i, 1); }
    inst.delete(uid);
  }
  function syncPlaced(list) {
    const want = new Set(list.map(r => r.uid));
    for (const uid of [...inst.keys()]) if (!want.has(uid)) removePlaced(uid);
    for (const r of list) addPlaced(r);
  }
  // можно ли поставить сплошную мебель на пол в этой точке (px, pz — позиция игрока)
  function floorFree(id, x, z, ry, px, pz) {
    const f = footprint(id, x, z, ry), m = 0.14;
    if (f.x0 < m || f.x1 > W - m || f.z0 < m || f.z1 > D - m) return false;
    for (const b of colliders) {
      if (b.active === false) continue;
      if (f.x0 < b.x1 && f.x1 > b.x0 && f.z0 < b.z1 && f.z1 > b.z0) return false;
    }
    if (px !== undefined) {
      const cx = Math.max(f.x0, Math.min(f.x1, px)), cz = Math.max(f.z0, Math.min(f.z1, pz));
      if (Math.hypot(px - cx, pz - cz) < 0.55) return false;
    }
    return true;
  }
  // всё, во что может упереться луч при расстановке (без маркеров)
  const pickables = () => { const out = []; group.traverse(o => { if (o.isMesh && !o.userData.noPick) out.push(o); }); return out; };
  // что стоит поверх мебели (мешает её убрать)
  function restingOn(uid) {
    const a = inst.get(uid); if (!a || a.rec.id === 'painting') return null;
    const f = footprint(a.rec.id, a.rec.x, a.rec.z, a.rec.ry), top = a.rec.y + a.dims.h;
    for (const [id2, b] of inst) {
      if (id2 === uid || b.rec.id === 'painting') continue;
      if (b.rec.y > a.rec.y + 0.05 && b.rec.y <= top + 0.05 && b.rec.x > f.x0 - 0.05 && b.rec.x < f.x1 + 0.05 && b.rec.z > f.z0 - 0.05 && b.rec.z < f.z1 + 0.05) return b;
    }
    return null;
  }

  /* ===== Пыль в лучах света ===== */
  const DUST = 160;
  const dg = new THREE.BufferGeometry(); const dp = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) { dp[i * 3] = rnd(0.5, W - 0.5); dp[i * 3 + 1] = rnd(0.3, H - 0.3); dp[i * 3 + 2] = rnd(0.5, D - 0.5); }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  // круглая мягкая «пылинка» вместо квадратных точек (близкие квадраты выглядели как белые плитки)
  const dotTex = mkTex(32, 32, (x, w, h) => {
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.clearRect(0, 0, w, h); x.fillStyle = g; x.fillRect(0, 0, w, h);
  }, 1, 1, false);
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe6bd, map: dotTex, size: 0.03, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
  dust.frustumCulled = false; group.add(dust);

  /* ===== Швы расширения: балки-перемычки на месте снесённых стен, пилястры и стальные порожки ===== */
  if (ex || ez) {
    const conc = S(0x4a4640, 0.95, 0.05), strip = S(0x2a2d30, 0.5, 0.7);
    const pil = (x, z) => {
      box(0.42, H - 0.3, 0.42, conc, x, (H - 0.3) / 2, z); box(0.54, 0.14, 0.54, darkSteel, x, 0.07, z); box(0.54, 0.12, 0.54, darkSteel, x, H - 0.36, z);
      solid(x, z, 0.5, 0.5);
    };
    if (ex) {
      box(0.4, 0.34, D, conc, BW, H - 0.17, D / 2);
      pil(BW, 0.23); pil(BW, D - 0.23);
      plane(0.14, D - 0.1, strip, BW, 0.008, D / 2, 0, -Math.PI / 2).userData.noPick = true;
    }
    if (ez) {
      box(W, 0.34, 0.4, conc, W / 2, H - 0.17, BD);
      pil(W - 0.23, BD);
      plane(W - 0.1, 0.14, strip, W / 2, 0.008, BD, 0, -Math.PI / 2).userData.noPick = true;
    }
  }

  /* ===== Маркеры интерактивных объектов ===== */
  for (const s of stations) {
    const col = s.id === 'door' || s.id === 'hatch' || s.id === 'skyhatch' ? 0x4aff8a : 0xffc24a;
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: col, fog: false, transparent: true, opacity: 0.9 }));
    m.position.set(...s.marker); m.userData.y0 = s.marker[1]; m.userData.id = s.id; m.userData.noPick = true; m.userData.station = s; group.add(m); markers.push(m);
    const halo = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: col, fog: false, wireframe: true, transparent: true, opacity: 0.45 }));
    halo.userData.noPick = true; m.add(halo);
  }

  /* ===== Тени ===== */
  group.traverse(o => {
    if (!o.isMesh) return;
    const std = o.material && o.material.isMeshStandardMaterial;
    const thin = o.geometry && o.geometry.type === 'PlaneGeometry';
    o.receiveShadow = !!std;
    o.castShadow = !!std && !thin && !(o.material.transparent);
  });
  floor.receiveShadow = true;

  /* ===== API ===== */
  function drawCalendar(day) {
    const x = animated.calCtx;
    x.fillStyle = '#efe9d6'; x.fillRect(0, 0, 128, 160);
    x.fillStyle = '#a63d2f'; x.fillRect(0, 0, 128, 38);
    x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.fillText('ДЕНЬ', 64, 27);
    x.fillStyle = '#222'; x.font = 'bold 64px sans-serif'; x.fillText(String(day), 64, 104);
    x.font = '14px sans-serif'; x.fillStyle = '#555'; x.fillText('убежище №17', 64, 140);
    animated.calTex.needsUpdate = true;
  }
  function refresh(save) {
    const set = (arr, n) => arr.forEach((m, i) => { m.visible = i < n; });
    set(animated.scrap, Math.min(12, save.scrap));
    set(animated.cans, Math.min(14, save.food));
    set(animated.meds, Math.min(4, save.meds));
    set(animated.bands, Math.min(6, save.band));
    set(animated.ammo, Math.min(4, Math.ceil(save.ammo / 6)));
    set(animated.batts, Math.min(3, save.batt));
    drawCalendar(save.day);
    const hasCellar = !!save.basement;
    cellar.group.visible = hasCellar; cellar.col.active = hasCellar; cellar.station.enabled = hasCellar; cellar.light.intensity = hasCellar ? 1.2 : 0;
    const hasAdv = !!save.advBench;
    adv.group.visible = hasAdv; basic.group.visible = !hasAdv; lights.bench.visible = !hasAdv; lights.bench.intensity = 22; animated.cable.visible = hasAdv && !!(save.gen && save.gen.wired);
    // оружие на стойках
    for (const it of inst.values()) if (it.rec.id === 'rack') setRackWeapons(it.model, (it.rec.items || []).map(s => s.id.slice(3)));
  }
  // состояние электричества: { on — генератор работает, frac — уровень топлива 0..1, wired — кабель подключён, loaded — верстак в работе }
  const power = { on: false, frac: 0, wired: false, loaded: false, left: 0 };
  function setPower(p) { Object.assign(power, p); }
  function drawGen(t) {
    const x = animated.genCtx, st = power.on ? 'on' : power.frac > 0 ? 'off' : 'empty';
    const key = st + ':' + Math.round(power.frac * 24) + (power.wired ? 'w' : '') + (st === 'on' ? (Math.floor(t * 2) % 2) : '');
    if (key === animated.genKey) return; animated.genKey = key;
    x.fillStyle = '#0b0f10'; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = '#3c4a4f'; x.lineWidth = 4; x.strokeRect(3, 3, 122, 122);
    x.fillStyle = '#9fb4ba'; x.font = 'bold 15px sans-serif'; x.textAlign = 'center'; x.fillText('ТОПЛИВО', 64, 24);
    x.fillStyle = '#1b2427'; x.fillRect(22, 32, 84, 44);
    const c = power.frac > 0.5 ? '#46d36e' : power.frac > 0.2 ? '#e8b640' : '#e2503e';
    x.fillStyle = c; x.fillRect(24, 34, 80 * power.frac, 40);
    x.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 1; i < 8; i++) x.fillRect(24 + i * 10, 34, 1.5, 40);
    x.font = 'bold 16px sans-serif'; x.fillStyle = st === 'on' ? '#7dffa6' : st === 'empty' ? '#ff6a58' : '#c8d2d6';
    x.fillText(st === 'on' ? (Math.floor(t * 2) % 2 ? '● РАБОТАЕТ' : '○ РАБОТАЕТ') : st === 'empty' ? 'БАК ПУСТ' : 'СТОП', 64, 100);
    x.font = '12px sans-serif'; x.fillStyle = power.wired ? '#7fb8ff' : '#6b777b'; x.fillText(power.wired ? 'ЛИНИЯ ПОДКЛЮЧЕНА' : 'КАБЕЛЬ НЕ ПОДКЛЮЧЁН', 64, 119);
    animated.genTex.needsUpdate = true;
  }
  function setLit(uid, on) { const it = inst.get(uid); if (it) it.lit = on; }
  function setRadio(on) { fstate.radioOn = on; }
  function update(t, dt, near, px = 5, pz = 5) {
    animated.hang.rotation.z = Math.sin(t * 0.8) * 0.025; animated.hang.rotation.x = Math.sin(t * 0.63 + 1) * 0.018;
    lights.table.intensity = 5 * (Math.random() < 0.012 ? 0.8 : 1);
    animated.led.visible = Math.sin(t * 3.1) > -0.2;
    const live = power.on && power.wired;
    if (adv.group.visible) {
      adv.screenMat.emissiveIntensity = live ? 0.85 + Math.sin(t * 2.2) * 0.08 + (Math.random() < 0.02 ? -0.2 : 0) : 0.02;
      animated.advLed.material.color.set(live ? 0x4aff8a : 0xff3a2a);
      animated.advLed.visible = live ? Math.sin(t * 1.7) > -0.4 : Math.sin(t * 2.6) > 0;
      adv.light.intensity += ((live ? 6 : 0) - adv.light.intensity) * Math.min(1, dt * 6);
    } else adv.light.intensity = 0;
    animated.cableMat.emissiveIntensity = live ? 0.55 + 0.45 * Math.sin(t * 6) : 0;
    // генератор: вибрация, индикатор, дым и тёплый свет
    animated.genLed.material.color.set(power.on ? 0x4aff8a : power.frac > 0 ? 0xffc24a : 0xff3a2a);
    animated.genLed.visible = power.on ? true : Math.sin(t * 3) > -0.3;
    animated.genSocket.material.color.set(power.wired ? (power.on ? 0x4aa8ff : 0xc79a2a) : 0x3a3a3a);
    animated.genG.position.set(9.9 + ex + (power.on ? Math.sin(t * 61) * 0.0016 : 0), 0, 8.1 + ez + (power.on ? Math.cos(t * 53) * 0.0016 : 0));
    lights.gen.intensity += ((power.on ? 2.2 + Math.sin(t * 30) * 0.3 : 0) - lights.gen.intensity) * Math.min(1, dt * 5);
    for (const m of animated.smoke) {
      m.userData.ph = (m.userData.ph + dt * 0.45) % 1; const u = m.userData.ph;
      m.position.set(0.5 + u * 0.15, 1.15 + u * 1.0, 0.32 + u * 0.3); m.scale.setScalar(0.6 + u * 2.4);
      m.material.opacity = power.on ? 0.16 * (1 - u) : 0;
    }
    drawGen(t);
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
    lights.door.intensity = 3 + 3 * pulse; animated.doorLamp.scale.setScalar(0.8 + 0.3 * pulse);
    for (const m of markers) {
      m.visible = m.userData.station.enabled !== false;
      m.position.y = m.userData.y0 + Math.sin(t * 2 + m.position.x) * 0.04;
      m.rotation.y = t * 1.2;
      const s = near === m.userData.id ? 1.6 : 1;
      m.scale.setScalar(m.scale.x + (s - m.scale.x) * Math.min(1, dt * 8));
    }
    // свечи: живое пламя; один мерцающий источник света следует за ближайшей горящей свечой
    let bestC = null, bd = 1e9;
    for (const it of inst.values()) {
      if (it.rec.id === 'candle') {
        const fl = it.model.userData.flame;
        for (const m of fl) m.visible = it.lit;
        if (it.lit) {
          const k = 1 + Math.sin(t * 17 + it.rec.x) * 0.07 + Math.sin(t * 29.3) * 0.05 + (Math.random() - 0.5) * 0.06;
          fl[0].scale.set(0.8 / Math.sqrt(k), 2.1 * k, 0.8 / Math.sqrt(k)); fl[0].rotation.z = Math.sin(t * 5.3) * 0.12;
          fl[2].material.opacity = 0.1 + 0.04 * k;
          const d = Math.hypot(it.rec.x - px, it.rec.z - pz); if (d < bd) { bd = d; bestC = it; }
        }
      } else if (it.rec.id === 'radio' || it.rec.id === 'milradio') {
        // радио: подсветка шкалы и индикатор
        const r = it.model.userData.radio, on = !!it.rec.rOn;
        r.dialMat.emissiveIntensity += ((on ? 0.65 + Math.sin(t * 7) * 0.05 : 0) - r.dialMat.emissiveIntensity) * Math.min(1, dt * 8);
        r.led.material.color.set(on ? 0x4aff7a : 0x3a1410);
        r.needle.position.x = r.needleX + (on ? (0.5 + 0.5 * Math.sin(t * 0.35)) * (r.needleRange || 0.07) : 0);
      }
    }
    if (bestC) {
      lights.candle.position.set(bestC.rec.x, bestC.rec.y + 0.32, bestC.rec.z);
      const k = 1 + Math.sin(t * 17) * 0.07 + Math.sin(t * 29.3) * 0.05 + (Math.random() - 0.5) * 0.06;
      lights.candle.intensity += ((3.4 * k) - lights.candle.intensity) * Math.min(1, dt * 14);
    } else lights.candle.intensity += (0 - lights.candle.intensity) * Math.min(1, dt * 10);
    const d = new Date(); const sec = d.getSeconds() + d.getMilliseconds() / 1000;
    animated.secH.rotation.z = -sec / 60 * TAU; animated.minH.rotation.z = -(d.getMinutes() + sec / 60) / 60 * TAU; animated.hourH.rotation.z = -((d.getHours() % 12) + d.getMinutes() / 60) / 12 * TAU;
    const pa = dust.geometry.attributes.position;
    for (let i = 0; i < DUST; i++) {
      pa.array[i * 3 + 1] += Math.sin(t * 0.3 + i) * 0.0015 + 0.0008;
      pa.array[i * 3] += Math.cos(t * 0.2 + i * 1.7) * 0.0012;
      if (pa.array[i * 3 + 1] > H - 0.2) pa.array[i * 3 + 1] = 0.3;
    }
    pa.needsUpdate = true;
  }
  function collide(p, r) {
    p.x = Math.max(r + 0.12, Math.min(W - r - 0.12, p.x));
    p.z = Math.max(r + 0.12, Math.min(D - r - 0.12, p.z));
    for (const b of colliders) {
      if (b.active === false) continue;
      const cx = Math.max(b.x0, Math.min(b.x1, p.x)), cz = Math.max(b.z0, Math.min(b.z1, p.z));
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else {
        const l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bt = b.z1 - p.z, m = Math.min(l, rr, t, bt);
        if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
      }
    }
  }
  return { level: lvl, group, stations, collide, update, refresh, setPower, setLit, setRadio, addPlaced, removePlaced, syncPlaced, placed: inst, floorFree, pickables, restingOn, ROOM_DIMS: { W, D, H }, spawn: { x: 5.5, z: D - 1.7, yaw: 0, pitch: 0 } };
}
