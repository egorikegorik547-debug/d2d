// @ts-nocheck
// Процедурная ragdoll-физика трупов монстров: интеграция Верле + дистанционные связи + угловые ограничения.
// Модуль не знает про game.ts: ему передаётся меш монстра (с userData из monsterModels / humanModels / corridorModel / boarModels / surface),
// конфиг монстра, импульс попадания и список AABB-коллайдеров уровня (lv.cols: { minX, maxX, minZ, maxZ }).
//
// Гуманоиды (walker, runner, spitter, bloater, brute, corridor): pelvis, chest, head, armL, armR, legL, legR.
// Четвероногие и пауки (spider, rat, boar, dog): центр тела (R + F — задняя/передняя точки корпуса), спина K, голова, конечности.
import * as THREE from 'three';

const GRAV = 12.5;            // чуть сильнее реальной — тела падают «тяжелее»
const STEP = 1 / 90;          // фиксированный шаг интегрирования
const ITER = 5;               // итераций решателя связей на шаг
const DAMP = 0.9965;          // воздушное затухание скорости за шаг
const SLEEP_TIME = 2.5;       // принудительный сон, с
const SLEEP_SPEED = 0.22;     // средняя скорость (м/с), ниже которой тело засыпает
const MAX_STEPS = 6;

export const HUMANOID_KINDS = ['walker', 'runner', 'spitter', 'bloater', 'brute', 'corridor'];
const QUAD_KINDS = ['boar', 'dog'];
const SPIDER_KINDS = ['spider', 'rat'];

/** Что за скелет у монстра: 'humanoid' | 'quad' | 'spider' | null (рэгдолл не поддерживается) */
export function ragdollKind(m) {
  const k = m.cfg.kind, ud = m.mesh.userData;
  if (!k || k === 'human' || k === 'corridor') return ud.upper && ud.head && ud.legL && ud.armL ? 'humanoid' : null;
  if (QUAD_KINDS.includes(k)) return ud.rig ? 'quad' : null;
  if (SPIDER_KINDS.includes(k)) return ud.rig ? 'spider' : null;
  return null;
}

/* ---------- вспомогательные вектора ---------- */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V();
const _m = new THREE.Matrix4(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _DOWN = V(0, -1, 0);

function pt(name, v, r, w = 1, fr = 0.035) {
  return { name, x: v.x, y: v.y, z: v.z, px: v.x, py: v.y, pz: v.z, r, w, fr };
}
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }

/** Связь: mode 'eq' — жёсткая, 'min' — не ближе len (угловые ограничения), 'max' — не дальше len (верёвка) */
function link(a, b, len, mode = 'eq', k = 1) { return { a, b, len, mode, k }; }

/** Угловое ограничение в суставе b между сегментами a–b и b–c: угол не меньше minDeg.
 *  Реализуется как минимальное расстояние a–c по теореме косинусов (классика для Верле). */
function angle(a, b, c, minDeg) {
  const l1 = dist(a, b), l2 = dist(b, c), ca = Math.cos(minDeg * Math.PI / 180);
  return link(a, c, Math.sqrt(Math.max(0, l1 * l1 + l2 * l2 - 2 * l1 * l2 * ca)), 'min', 0.9);
}

/** Базис: ось Y задана, ось Z — как можно ближе к zHint; результат — кватернион в out */
function basisY(Y, zHint, out) {
  _b.copy(zHint).addScaledVector(Y, -zHint.dot(Y));
  if (_b.lengthSq() < 1e-6) { _b.set(1, 0, 0).addScaledVector(Y, -Y.x); if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); }
  _b.normalize();
  _c.crossVectors(Y, _b).normalize();               // X = Y × Z
  _m.makeBasis(_c, Y, _b);
  return out.setFromRotationMatrix(_m);
}
/** Ось −Y локальной системы направляем вдоль dir (висящая конечность), Z — к zHint */
function aimDown(dir, zHint, out) {
  _a.copy(dir).multiplyScalar(-1);
  return basisY(_a, zHint, out);
}

function solve(c) {
  const a = c.a, b = c.b, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz);
  if (d < 1e-7) return;
  if (c.mode === 'min' && d >= c.len) return;
  if (c.mode === 'max' && d <= c.len) return;
  const wa = 1 / a.w, wb = 1 / b.w, f = (d - c.len) / d * c.k / (wa + wb);
  a.x += dx * f * wa; a.y += dy * f * wa; a.z += dz * f * wa;
  b.x -= dx * f * wb; b.y -= dy * f * wb; b.z -= dz * f * wb;
}

export class Ragdoll {
  constructor(kind, mesh, ud, cfg) {
    this.kind = kind; this.mesh = mesh; this.ud = ud; this.cfg = cfg;
    this.s = cfg.scale || 1;
    this.P = {}; this.list = []; this.cons = [];
    this.sleeping = false; this.t = 0; this.acc = 0; this.calm = 0;
    this.near = null; this.nearT = -1;
    this.center = V(); this.side = V(1, 0, 0);
    this.onSleep = null;
    this.legsP = []; this.headRest = null;
    mesh.updateMatrixWorld(true);
    if (kind === 'humanoid') this.buildHumanoid(); else this.buildQuad(kind === 'spider');
    this.updateCenter();
  }

  add(p) { this.P[p.name] = p; this.list.push(p); return p; }

  /* ---------- гуманоид ---------- */
  buildHumanoid() {
    const u = this.ud, s = this.s, cfg = this.cfg, corridor = cfg.kind === 'corridor';
    const hipY = u.upper.position.y, shY = u.armL.position.y;
    const legLen = hipY, armLen = corridor ? 1.0 : 0.88;
    const fat = cfg.fat || 1;
    this.hipLocal = { L: u.legL.position.clone(), R: u.legR.position.clone() };
    this.hipX = Math.abs(u.legL.position.x); this.shX = Math.abs(u.armL.position.x);
    this.shY = shY; this.headLocal = u.head.position.clone();
    const pel = u.upper.getWorldPosition(V());
    // боковая ось по текущей позе модели
    this.side.set(1, 0, 0).applyQuaternion(u.upper.getWorldQuaternion(new THREE.Quaternion())).normalize();
    const chest = V().addVectors(u.armL.getWorldPosition(V()), u.armR.getWorldPosition(V())).multiplyScalar(0.5);
    const head = u.head.localToWorld(V(0, 0.13, 0.02));
    const hand = g => g.localToWorld(V(0, -armLen, 0));
    const foot = g => g.localToWorld(V(0, -legLen, 0));
    const pelvis = this.add(pt('pelvis', pel, 0.15 * s * fat, 1.4, 0.045)), ch = this.add(pt('chest', chest, 0.17 * s * fat, 1.4, 0.045));
    const hd = this.add(pt('head', head, 0.12 * s, 0.9, 0.05));
    const aL = this.add(pt('armL', hand(u.armL), 0.07 * s, 0.7, 0.07)), aR = this.add(pt('armR', hand(u.armR), 0.07 * s, 0.7, 0.07));
    const lL = this.add(pt('legL', foot(u.legL), 0.08 * s, 1, 0.06)), lR = this.add(pt('legR', foot(u.legR), 0.08 * s, 1, 0.06));
    const C = this.cons, d = dist;
    C.push(link(pelvis, ch, d(pelvis, ch)), link(ch, hd, d(ch, hd)));
    // руки и ноги — «верёвки» с нижним пределом (локти и колени сгибаются, тело складывается и падает, а не стоит на палках)
    C.push(link(ch, aL, d(ch, aL), 'max'), link(ch, aR, d(ch, aR), 'max'));
    C.push(link(ch, aL, d(ch, aL) * 0.4, 'min', 0.6), link(ch, aR, d(ch, aR) * 0.4, 'min', 0.6));
    C.push(link(pelvis, lL, d(pelvis, lL), 'max'), link(pelvis, lR, d(pelvis, lR), 'max'));
    C.push(link(pelvis, lL, d(pelvis, lL) * 0.42, 'min', 0.6), link(pelvis, lR, d(pelvis, lR) * 0.42, 'min', 0.6));
    // стабилизаторы жёсткости корпуса (чтобы руки/ноги не «схлопывались» в точку)
    C.push(link(pelvis, hd, d(pelvis, hd) * 0.98, 'min', 0.5));
    C.push(link(aL, aR, 2 * this.shX * s * 0.9, 'min'), link(lL, lR, 2 * this.hipX * s * 0.85, 'min'));
    C.push(link(aL, lL, 0.14 * s, 'min', 0.5), link(aR, lR, 0.14 * s, 'min', 0.5));
    // угловые ограничения: шея, бёдра, плечи
    C.push(angle(pelvis, ch, hd, 95));
    C.push(angle(ch, pelvis, lL, 55), angle(ch, pelvis, lR, 55));
    C.push(angle(pelvis, ch, aL, 18), angle(pelvis, ch, aR, 18));
    C.push(angle(lL, pelvis, lR, 12));
    this.hp = { pelvis, chest: ch, head: hd, armL: aL, armR: aR, legL: lL, legR: lR };
  }

  /* ---------- четвероногие и пауки ---------- */
  buildQuad(spider) {
    const u = this.ud, s = this.s, k = this.cfg.kind, rig = u.rig;
    const q = (this.cfg.hs || 1) * s;
    const dim = k === 'spider' ? { half: 0.34 * s, up: 0.3 * s, r: 0.2 * s } : k === 'rat' ? { half: 0.12 * s, up: 0.1 * s, r: 0.07 * s } : { half: 0.3 * q, up: 0.3 * q, r: 0.2 * q };
    const rq = rig.getWorldQuaternion(new THREE.Quaternion()), rqi = rq.clone().invert();
    const C0 = rig.getWorldPosition(V());
    const fwd = V(0, 0, 1).applyQuaternion(rq), up = V(0, 1, 0).applyQuaternion(rq);
    const R = this.add(pt('R', C0.clone().addScaledVector(fwd, -dim.half), dim.r, 1.2, 0.075));
    const F = this.add(pt('F', C0.clone().addScaledVector(fwd, dim.half), dim.r, 1.2, 0.075));
    const K = this.add(pt('K', C0.clone().addScaledVector(up, dim.up), dim.r * 0.8, 0.9, 0.075));
    const C = this.cons, d = dist;
    C.push(link(R, F, d(R, F)), link(K, R, d(K, R)), link(K, F, d(K, F)));
    if (u.head && !spider) {
      const hd = this.add(pt('head', u.head.localToWorld(V(0, 0, 0.12)), dim.r * 0.75, 0.8, 0.05));
      C.push(link(F, hd, d(F, hd)), link(K, hd, d(K, hd) * 0.9, 'min', 0.4));
      C.push(angle(R, F, hd, 100));
      this.headRest = V().subVectors(hd, F).applyQuaternion(rqi).normalize();
    }
    if (!spider && u.legs) {
      const legLen = Math.max(0.1, C0.y * 0.9);
      u.legs.forEach((l, i) => {
        const hip = l.g.getWorldPosition(V());
        const dir = _DOWN.clone().applyQuaternion(l.g.getWorldQuaternion(new THREE.Quaternion()));
        const foot = this.add(pt('leg' + i, hip.clone().addScaledVector(dir, legLen), 0.05 * q, 0.7, 0.09));
        const front = l.g.position.z > 0, anchor = front ? F : R;
        C.push(link(anchor, foot, d(anchor, foot)), link(K, foot, d(K, foot) * 1.05, 'max', 0.6));
        this.legsP.push({ l, foot, front, anchor });
      });
      for (let i = 0; i < this.legsP.length; i++) for (let j = i + 1; j < this.legsP.length; j++) {
        C.push(link(this.legsP[i].foot, this.legsP[j].foot, 0.08 * q, 'min', 0.5));
      }
    }
    // пауки и крысы: лапы складываются в позу смерти из модели
    if ((spider || !u.legs) && u.die) u.die(1);
  }

  /* ---------- импульс попадания ---------- */
  /** dir — единичный вектор полёта пули/волны; power — м/с; (hx,hy,hz) — точка попадания; head — попадание в голову */
  kick(dx, dy, dz, power, hx, hy, hz, head) {
    if (power <= 0) { this.wake(); return; }
    power *= this.kind === 'humanoid' ? 1 : 0.5;   // звери легче и скользят дальше — гасим импульс
    const dir = V(dx, dy, dz);
    if (dir.lengthSq() > 1e-6) dir.normalize();
    // корпус «подхватывает» часть импульса целиком, остальное — локально у точки попадания
    for (const p of this.list) {
      const dd = Math.hypot(p.x - hx, p.y - hy, p.z - hz), w = 0.34 + 0.9 * Math.exp(-(dd * dd) / 0.45);
      const k = power * w / p.w * STEP;
      p.px -= dir.x * k; p.py -= (dir.y * 0.7 + 0.1) * k; p.pz -= dir.z * k;
    }
    const hd = this.P.head;
    if (hd && head) {
      // голова резко запрокидывается назад по линии выстрела и вверх; торс чуть проседает
      const k = power * 1.6 * STEP;
      hd.px -= dir.x * k; hd.py -= (dir.y * 0.4 + 0.65) * k; hd.pz -= dir.z * k;
      const c = this.P.chest;
      if (c) { const k2 = power * 0.25 * STEP; c.px -= dir.x * k2; c.pz -= dir.z * k2; }
    }
    // небольшой боковой «кручёный» импульс — тело заваливается, а не едет по рельсам
    const sgn = Math.random() < 0.5 ? -1 : 1, lat = power * 0.28 * STEP;
    const kk = this.P.K || hd || this.list[0];
    kk.px -= -dir.z * sgn * lat; kk.pz -= dir.x * sgn * lat;
    this.wake();
  }
  wake() { this.sleeping = false; this.calm = 0; }

  /* ---------- шаг ---------- */
  step(dt, cols) {
    if (this.sleeping) return;
    this.acc += Math.min(dt, 0.05);
    let n = 0;
    while (this.acc >= STEP && n < MAX_STEPS) { this.acc -= STEP; n++; this.sub(cols); }
    if (n === MAX_STEPS) this.acc = 0;
    this.updateCenter();
    this.apply();
    // засыпание: по таймеру либо когда тело почти остановилось
    let sp = 0; for (const p of this.list) sp += Math.hypot(p.x - p.px, p.y - p.py, p.z - p.pz) / STEP;
    sp /= this.list.length;
    this.calm = sp < SLEEP_SPEED ? this.calm + dt : 0;
    if (this.t >= SLEEP_TIME || (this.t > 0.35 && this.calm > 0.3)) this.fall();
  }
  fall() {
    this.sleeping = true;
    for (const p of this.list) { p.px = p.x; p.py = p.y; p.pz = p.z; }
    this.updateCenter(); this.apply();
    if (this.onSleep) this.onSleep(this);
  }
  sub(cols) {
    this.t += STEP;
    if (!this.near || this.t - this.nearT > 0.5) this.refreshNear(cols);
    const g = GRAV * STEP * STEP;
    for (const p of this.list) {
      const vx = (p.x - p.px) * DAMP, vy = (p.y - p.py) * DAMP, vz = (p.z - p.pz) * DAMP;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.x += vx; p.y += vy - g; p.z += vz;
    }
    for (let it = 0; it < ITER; it++) {
      for (const c of this.cons) solve(c);
      for (const p of this.list) this.collide(p);
    }
    // трение скольжения по полу
    for (const p of this.list) if (p.y <= p.r + 0.012) { p.px += (p.x - p.px) * p.fr; p.pz += (p.z - p.pz) * p.fr; }
  }
  refreshNear(cols) {
    this.nearT = this.t;
    const c = this.list[0], R = 9;
    this.near = (cols || []).filter(b => b.maxX > c.x - R && b.minX < c.x + R && b.maxZ > c.z - R && b.minZ < c.z + R);
  }
  collide(p) {
    // пол (y >= radius) с затуханием отскока
    if (p.y < p.r) {
      const vy = p.y - p.py;
      p.y = p.r;
      p.py = vy < -0.004 ? p.y + vy * 0.18 : p.y;
    }
    if (p.y > 3.2) p.y = 3.2;
    // стены уровня: окружность в плоскости XZ против AABB (стены — на всю высоту)
    const r = p.r * 0.8, cols = this.near;
    if (!cols) return;
    for (const b of cols) {
      if (p.x + r < b.minX || p.x - r > b.maxX || p.z + r < b.minZ || p.z - r > b.maxZ) continue;
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX)), cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), pen = r - d; p.x += dx / d * pen; p.z += dz / d * pen; }
      else {
        const l = p.x - b.minX, rr = b.maxX - p.x, t = p.z - b.minZ, bt = b.maxZ - p.z, m = Math.min(l, rr, t, bt);
        if (m === l) p.x = b.minX - r; else if (m === rr) p.x = b.maxX + r; else if (m === t) p.z = b.minZ - r; else p.z = b.maxZ + r;
      }
      // гасим часть скорости, направленной в стену
      p.px += (p.x - p.px) * 0.25; p.pz += (p.z - p.pz) * 0.25;
    }
  }

  updateCenter() {
    const a = this.kind === 'humanoid' ? this.hp.pelvis : this.P.R, b = this.kind === 'humanoid' ? this.hp.chest : this.P.F;
    this.center.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }

  /* ---------- синхронизация модели ---------- */
  apply() { if (this.kind === 'humanoid') this.applyHumanoid(); else this.applyQuad(); }

  applyHumanoid() {
    const u = this.ud, s = this.s, h = this.hp, m = this.mesh;
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0);
    // ось позвоночника и боковая ось (перенос от кадра к кадру + подсказка от рук и ног)
    const up = _d.set(h.chest.x - h.pelvis.x, h.chest.y - h.pelvis.y, h.chest.z - h.pelvis.z).normalize();
    const side = this.side;
    side.addScaledVector(up, -side.dot(up));
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0).addScaledVector(up, -up.x);
    side.normalize();
    _e.set(h.armR.x - h.armL.x + h.legR.x - h.legL.x, h.armR.y - h.armL.y + h.legR.y - h.legL.y, h.armR.z - h.armL.z + h.legR.z - h.legL.z);
    _e.addScaledVector(up, -_e.dot(up));
    if (_e.lengthSq() > 1e-6) { _e.normalize(); side.multiplyScalar(0.72).addScaledVector(_e, 0.28).normalize(); }
    const Y = up.clone(), X = side.clone(), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
    _m.makeBasis(X, Y, Z);
    const uq = new THREE.Quaternion().setFromRotationMatrix(_m), uqi = uq.clone().invert();
    u.upper.position.set(h.pelvis.x / s, h.pelvis.y / s, h.pelvis.z / s); u.upper.quaternion.copy(uq);
    // ноги (дети корня): бедро — боковое смещение от таза
    for (const [key, leg, foot] of [['L', u.legL, h.legL], ['R', u.legR, h.legR]]) {
      const hl = this.hipLocal[key];
      const hx = h.pelvis.x + X.x * hl.x * s, hy = h.pelvis.y + X.y * hl.x * s, hz = h.pelvis.z + X.z * hl.x * s;
      leg.position.set(hx / s, hy / s, hz / s);
      const dir = V(foot.x - hx, foot.y - hy, foot.z - hz).normalize();
      aimDown(dir, Z, leg.quaternion);
    }
    // руки (дети upper): плечо неподвижно в торсе, поворачиваем «плечо → кисть»
    for (const [arm, hand, sg] of [[u.armL, h.armL, -1], [u.armR, h.armR, 1]]) {
      const sx = sg * this.shX * s, sy = this.shY * s;
      const shx = h.pelvis.x + X.x * sx + Y.x * sy, shy = h.pelvis.y + X.y * sx + Y.y * sy, shz = h.pelvis.z + X.z * sx + Y.z * sy;
      const dir = V(hand.x - shx, hand.y - shy, hand.z - shz).normalize();
      aimDown(dir, Z, _q1);
      arm.quaternion.copy(uqi).multiply(_q1);
    }
    // голова: шарнир на шее, направление «грудь → голова»
    const dn = V(h.head.x - h.chest.x, h.head.y - h.chest.y, h.head.z - h.chest.z).normalize();
    const hzo = this.headLocal.z * s, nk = (this.headLocal.y - this.shY) * s;
    const px = h.chest.x + dn.x * nk + Z.x * hzo, py = h.chest.y + dn.y * nk + Z.y * hzo, pz = h.chest.z + dn.z * nk + Z.z * hzo;
    basisY(dn, Z, _q2);
    u.head.quaternion.copy(uqi).multiply(_q2);
    _b.set(px - h.pelvis.x, py - h.pelvis.y, pz - h.pelvis.z).applyQuaternion(uqi);
    u.head.position.set(_b.x / s, _b.y / s, _b.z / s);
    // мелкие суставы: локти и колени слегка согнуты, челюсть отвисла
    if (u.foreL) { u.foreL.rotation.x = -0.32; u.foreR.rotation.x = -0.4; }
    if (u.kneeL) { u.kneeL.rotation.x = 0.16; u.kneeR.rotation.x = 0.1; }
    if (u.jaw) u.jaw.rotation.x = 0.55;
    if (u.tieG) u.tieG.rotation.x = 0;
    m.updateMatrixWorld(true);
  }

  applyQuad() {
    const u = this.ud, s = this.s, P = this.P, rig = u.rig, m = this.mesh;
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0);
    const C = this.center;
    const fwd = _d.set(P.F.x - P.R.x, P.F.y - P.R.y, P.F.z - P.R.z).normalize();
    const upv = _e.set(P.K.x - C.x, P.K.y - C.y, P.K.z - C.z);
    upv.addScaledVector(fwd, -upv.dot(fwd));
    if (upv.lengthSq() < 1e-6) upv.set(0, 1, 0);
    upv.normalize();
    const X = new THREE.Vector3().crossVectors(upv, fwd).normalize();      // X = Y × Z
    _m.makeBasis(X, upv, fwd);
    const q = new THREE.Quaternion().setFromRotationMatrix(_m), qi = q.clone().invert();
    rig.position.set(C.x / s, C.y / s, C.z / s); rig.quaternion.copy(q);
    rig.updateMatrixWorld(true);
    if (P.head && u.head && this.headRest) {
      _a.set(P.head.x - P.F.x, P.head.y - P.F.y, P.head.z - P.F.z).normalize().applyQuaternion(qi);
      u.head.quaternion.setFromUnitVectors(this.headRest, _a);
    }
    for (const lp of this.legsP) {
      const hip = rig.localToWorld(lp.l.g.position.clone());
      _a.set(lp.foot.x - hip.x, lp.foot.y - hip.y, lp.foot.z - hip.z).normalize().applyQuaternion(qi);
      lp.l.g.quaternion.setFromUnitVectors(_DOWN, _a);
    }
    m.updateMatrixWorld(true);
  }
}

/** Создать рэгдолл для убитого монстра. imp: { dx, dy, dz, power, x, y, z, head }.
 *  Возвращает null, если у модели нет подходящего скелета. */
export function createRagdoll(m, imp, cols) {
  const kind = ragdollKind(m);
  if (!kind) return null;
  const r = new Ragdoll(kind, m.mesh, m.mesh.userData, m.cfg);
  r.refreshNear(cols);
  if (imp) r.kick(imp.dx || 0, imp.dy || 0, imp.dz || 0, imp.power || 0, imp.x ?? r.center.x, imp.y ?? r.center.y, imp.z ?? r.center.z, !!imp.head);
  r.apply();   // нулевой шаг: поза модели совпадает с точками, без скачка
  return r;
}
