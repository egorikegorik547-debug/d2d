// @ts-nocheck
// Самопальное (кустарное) оружие — собирается на ОБЫЧНОМ верстаке: обрез, самопальный MP5, самопальный АК-74У, «Поджига».
// Модели строятся на основе «семейств» (shotgun / asval / ak74 / pistol): те же подвижные части и анимации рук,
// но ствол укорочен, детали — из труб, проволоки и изоленты. Ствол смотрит в −Z, верх — +Y.
import * as THREE from 'three';

const box = (g, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m;
};
const cylZ = (g, mat, rFront, rBack, len, x, y, z, seg = 14) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rBack, rFront, len, seg), mat);
  m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m;
};
const tint = (M, map) => (c, o) => M(map[c] ?? c, o);
// убрать «длинные» части модели, не трогая подвижные узлы (магазин, затвор, цевьё и т.д.)
function cut(g, fn) {
  const keep = new Set(Object.values(g.userData).filter(v => v && v.isObject3D));
  for (const c of [...g.children]) if (c.isMesh && !keep.has(c) && fn(c.position)) g.remove(c);
}
// обмотка изолентой / проволокой
const wraps = (g, mat, zs, x, y, r, len = 0.014) => { for (const z of zs) cylZ(g, mat, r, r, len, x, y, z, 12); };

function buildObrez(M, base) {
  const g = base.shotgun(tint(M, { 0x8a5530: 0x6b4a2c, 0x4f2f18: 0x3a2a1a, 0x2b3035: 0x3a3630, 0x5a636c: 0x6a625a }));
  cut(g, p => p.z < -0.2 || p.z > 0.19);
  const steel = M(0x4a4640, { metal: 0.85, rough: 0.5 }), rust = M(0x6a4a30, { metal: 0.6, rough: 0.7 });
  const tape = M(0x2a5fa8, { rough: 0.85 }), wood = M(0x6b4a2c, { rough: 0.6 }), black = M(0x14120f, { metal: 0.5, rough: 0.6 });
  for (const x of [-0.019, 0.019]) {
    cylZ(g, steel, 0.0185, 0.0185, 0.3, x, 0.03, -0.17, 16);                        // два спиленных ствола
    cylZ(g, black, 0.012, 0.012, 0.004, x, 0.03, -0.321, 12);
  }
  box(g, rust, 0.05, 0.01, 0.26, 0, 0.056, -0.16);                                   // планка между стволами
  wraps(g, tape, [-0.05, -0.2], 0, 0.03, 0.0345, 0.022);                             // изолента
  box(g, wood, 0.05, 0.11, 0.07, 0, -0.07, 0.2, 0.55);                              // обрубок приклада-«пистолетная рукоять»
  box(g, tape, 0.052, 0.03, 0.05, 0, -0.1, 0.17, 0.55);
  if (g.userData.pump) g.userData.pump.position.z = -0.13;
  g.userData.muzzle = new THREE.Vector3(0, 0.03, -0.33);
  return g;
}

function buildMp5s(M, base) {
  const g = base.asval(tint(M, { 0x252a2d: 0x3a3228, 0x4a5258: 0x5e5446, 0x0f1113: 0x1a1612, 0x1c1f21: 0x2b241c, 0x39402e: 0x5a4a30, 0x7a838a: 0x8a7e6c }));
  cut(g, p => p.z < -0.14);
  const pipe = M(0x6a5f50, { metal: 0.8, rough: 0.5 }), dark = M(0x1a1612, { metal: 0.5, rough: 0.55 });
  const tape = M(0xc9b24a, { rough: 0.8 }), wood = M(0x5a4a30, { rough: 0.6 });
  cylZ(g, pipe, 0.017, 0.017, 0.26, 0, 0.012, -0.27, 16);                            // ствол — водопроводная труба
  cylZ(g, dark, 0.036, 0.036, 0.19, 0, -0.01, -0.235, 14);                           // кожух
  for (const k of [-0.16, -0.21, -0.26, -0.31]) cylZ(g, pipe, 0.0375, 0.0375, 0.006, 0, -0.01, k, 14);   // хомуты
  wraps(g, tape, [-0.14, -0.34], 0, 0.012, 0.019, 0.016);
  box(g, wood, 0.034, 0.05, 0.12, 0, -0.065, -0.2);                                  // деревянное цевьё
  box(g, dark, 0.012, 0.03, 0.012, 0, 0.04, -0.395);                                 // мушка
  cylZ(g, dark, 0.02, 0.02, 0.03, 0, 0.012, -0.41, 12);
  g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.435);
  return g;
}

function buildAk74u(M, base) {
  const g = base.ak74(tint(M, { 0x262b2f: 0x34302a, 0x4d565c: 0x5e5648, 0x939da5: 0x8a8272, 0x1c1e21: 0x1c1a16, 0x30353a: 0x3d372d, 0x5e2a19: 0x6b4a2c, 0x4f2214: 0x4a3622 }));
  cut(g, p => p.z < -0.145);
  const oxide = M(0x34302a, { metal: 0.8, rough: 0.5 }), steel = M(0x6a6256, { metal: 0.85, rough: 0.4 });
  const black = M(0x14120f, { metal: 0.4, rough: 0.55 }), wood = M(0x6b4a2c, { rough: 0.55 }), tape = M(0x2a5fa8, { rough: 0.85 });
  cylZ(g, oxide, 0.0098, 0.0098, 0.2, 0, 0.012, -0.24, 14);                          // укороченный ствол
  cylZ(g, steel, 0.0085, 0.0085, 0.15, 0, 0.0345, -0.215, 12);                       // газовая трубка
  box(g, wood, 0.044, 0.07, 0.11, 0, -0.027, -0.2);                                  // короткое цевьё
  box(g, wood, 0.038, 0.034, 0.11, 0, 0.027, -0.2);
  wraps(g, tape, [-0.165], 0, -0.027, 0.039, 0.02);
  box(g, oxide, 0.024, 0.036, 0.034, 0, 0.0245, -0.31);                             // газовый блок
  box(g, black, 0.012, 0.03, 0.012, 0, 0.056, -0.335);                              // мушка
  cylZ(g, steel, 0.018, 0.018, 0.06, 0, 0.012, -0.35, 14);                           // пламегаситель из банки
  for (let k = 0; k < 3; k++) box(g, black, 0.004, 0.02, 0.012, 0, 0.012, -0.335 - k * 0.018, 0, 0, Math.PI / 2);
  g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.385);
  return g;
}

function buildZip(M, base) {
  const g = base.pistol(tint(M, { 0x3d444b: 0x4a4036, 0x8b959d: 0x6e6a60, 0x15171a: 0x1d1b17, 0x7a4524: 0x4a3a2a, 0x0b0c0e: 0x14120f }));
  const rm = c => Math.abs(c.position.y + 0.052) < 0.002 && c.position.z < -0.18 && c.position.z > -0.27;
  for (const c of [...g.children]) if (rm(c) || (Math.abs(c.position.x + 0.0165) < 0.001 && Math.abs(c.position.y + 0.046) < 0.002)) g.remove(c);
  const tape = M(0x2a5fa8, { rough: 0.85 }), rubber = M(0x1a1410, { rough: 0.9 }), pipe = M(0x59554c, { metal: 0.8, rough: 0.5 });
  cylZ(g, pipe, 0.011, 0.011, 0.08, 0, 0.0, -0.17, 12);                              // «трубка» ствола поверх
  wraps(g, tape, [-0.11, -0.16, -0.21], 0, 0.0, 0.0125, 0.02);
  box(g, rubber, 0.05, 0.012, 0.014, 0, 0.044, 0.0, 0, 0, 0);                        // резинка
  box(g, tape, 0.044, 0.05, 0.03, 0, -0.07, 0.07, 0.12);                             // обмотка рукояти
  return g;
}

export function makeHomemadeBuilders(base) {
  return {
    obrez: M => buildObrez(M, base), mp5s: M => buildMp5s(M, base),
    ak74u: M => buildAk74u(M, base), zip: M => buildZip(M, base)
  };
}
