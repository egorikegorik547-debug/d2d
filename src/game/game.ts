// @ts-nocheck
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import './game.css';
import { createHubRoom, ROOM_EXP } from './hubRoom';
import { createBasementRoom } from './basementRoom';
import { createCasings } from './casings';
import { CONT_LOOT, REFUGE_NOTE_START, NET_SIZES, REFUGE_MIN_N, REFUGE_CHANCE, GEN_PANEL, GEAR_SLOTS, GEAR, GEAR_IDS, GEAR_DMG_CAP, GEAR_LOOT_CHANCE, GEAR_LOOT, GEAR_CLASS_NAME, COST_LABEL, NOTES, HUB_LINES, SECTORS, ITEMS, HEAL, STASH_KEYS, CRATES, LABELS, CONT, ZONES, UPS, CRAFT, WEAPONS, WEAPON_ORDER, CARRY, WCRAFT, BLUEPRINTS, BP_ITEMS, KEEP_ITEMS, ADV_BENCH, BASEMENT_COST, SCHEM_DROP, ADV_UPS, ADV_CRAFT, ADV_GROUPS, RADIO_BATT, GEN, GEN_UPS, PISTOL_CARD, PIPE_CARD, SLOTS, SLOT_OPTIONS, MELEE, FURNITURE, RACK, LOCKED_KINDS, SAFE_KINDS, LOCK_ZONES, SAFE_COUNT, VAULT_CHANCE, VAULT_SAFE_CHANCE, SAFE_TYPE_W, VAULT_SAFE_TYPE_W, TRADE_CARDS, SHOP_MIN_N, SHOP_CHANCE } from './data';
import { buildSurvivorDoor, buildRefugeInnerDoor, buildCot, buildRug, buildHangingLamp, buildTally, buildWallPhoto, buildTableStuff } from './refuge';
import { buildContainerModel, setDoorOpen, lootWeights } from './containers';
import { createShop } from './shop';
import { buildSurvivor, rollSurvivors, createTalk } from './survivors';
import { ensureQuests, questKill, questTitle } from './quests';
import { createRadio } from './radioMenu';
import { ensureRadio, sqName } from './radioData';
import { buildShopDoor, buildMerchant, buildCounter, buildWeaponWall, buildGoodsShelf, buildCrateStack, buildNeon } from './shopRoom';
import { startLockpick, closeLockpick, lockpickActive, lockpickKeyDown, lockpickKeyUp, initLockpickUI } from './lockpick';
import { FurniturePreviewer, buildFurniture, furnDims, PLACE_KIND, SOLID_FURN } from './furniture';
import { buildWeaponModel, flatMat, WeaponPreviewer } from './weaponModels';
import { MVM, meleePose, MELEE_REC } from './meleeCfg';
import { createRagdoll } from './ragdoll';
import { PlayerViewer } from './playerModel';
import { gearThumb } from './gearModels';
import { WA, initWeaponAudio } from './weaponAudio';
import { ViewHands } from './viewHands';
import { buildSpider, buildRat, buildHuman, decorateBloater, decorateSpitter } from './monsterModels';
import { buildBoar } from './boarModels';
import { SURFACE_LOCS, SURFACE_ORDER, SURFACE_W, STORY_VIRUS } from './data';
import { surfaceWallMat, surfaceGroundMesh, addCanopies, buildSurfaceHatch, registerSurfaceProps, buildDog } from './surface';
import { buildCorridor } from './corridorModel';
import { menuMusic } from './menuTracks';
import { bunkerAmbient } from './ambient';
import { ico, iconizeDom } from './icons';
import { ALMANAC, ALMANAC_ORDER, MonsterViewer } from './almanac';
import { TEX, wallTex, corridorFloorMat, ceilTex, bloodTex, zoneSignMat, zoneFloorMat, zoneMarkMat } from './bunkerTextures';
import { PROPS, WALL_DECOR, ZONE_DECOR, wallStripes, addFixture, ceilingDecor, buildAirlockDoor, containerMat, createDust, bakeStatic, addFloorDetails } from './bunkerProps';

export function startGame() {
  registerSurfaceProps(PROPS);
/* ====================== УТИЛИТЫ ====================== */
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const show = (id, on = true) => $(id).classList.toggle('off', !on);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const turn = (cur, tgt, rate) => { const d = ((tgt - cur + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return cur + clamp(d, -rate, rate); };

/* ====================== СОХРАНЕНИЕ ====================== */
const DEF_SAVE = { gear: { suit: null, vest: null, helmet: null, mask: null, pack: null }, day: 1, food: 3, meds: 1, band: 2, scrap: 4, wood: 2, powder: 4, water: 0, caffeine: 0, energy: 0, hubBag: [], carry: [], placed: null, rackV: 1, uid: 1, ammo: 16, ammoR: 0, ammoV: 0, ammoRv: 0, ammoK: 0, shells: 0, fuel: 0, weapons: { rifle: false, shotgun: false, flame: false, asval: false, revolver: false, ak74: false, mosin: false, machete: false, kukri: false }, equip: { primary: null, pistol: 'pistol', melee: 'pipe' }, blueprints: { asval: false, revolver: false, ak74: false, mosin: false }, schemes: 0, advBp: false, advBench: false, basement: false, roomExp: 0, up2: { stam: 0, light: 0, boots: 0 }, gen: { fuel: 0, on: false, wired: false, up: { tank: 0, eco: 0 } }, wpn: 'pistol', batt: 1, up: { light: 0, stam: 0, boots: 0 }, notes: [], kills: 0, sorties: 0, deaths: 0, bestiary: {}, needSleep: false, quests: { active: [], done: 0, uid: 1 } };
const SAVE_KEY = 'bunker-save-v1', SAVE_BACKUP_KEY = 'bunker-save-backup', SAVE_SCHEMA = 3, SAVE_FORMAT = 'bunker-save';
let save = loadSave();
/* ====================== ХРАНИЛИЩЕ УБЕЖИЩА ======================
   Ресурсы лежат в ящиках (мебель), расставленных игроком. save[ключ] — это ОБЩИЙ УЧЁТ по всем ящикам:
   его показывает стеллаж и из него берут верстак, рацион и снаряжение. Принесённое с вылазки и результат крафта
   сначала попадают в инвентарь убежища (save.hubBag) — их нужно разложить по ящикам самому. */
// Инвентарь игрока: то, что лежит здесь (save.carry), уходит с игроком на вылазку. Размер — как у рюкзака.
const carryCap = () => save.dev ? 24 : 8 + gearSum('cells');
// ---- снаряжение: суммарные бонусы надетых вещей (костюм, бронежилет, шлем, противогаз, рюкзак) ----
const gearSum = key => { let t = 0; const g = save && save.gear; if (!g) return 0; for (const sl in g) { const d = g[sl] && GEAR[g[sl]]; if (d && d[key]) t += d[key]; } return t; };
// сколько единиц предмета ещё поместится в список
function freeRoom(list, cap, id) {
  const max = ITEMS[id].max; let r = Math.max(0, cap - list.length) * max;
  if (max > 1) for (const s of list) if (s.id === id) r += max - s.n;
  return r;
}
const nextUid = () => save.uid++;
const crateRecs = () => save.placed.filter(r => CRATES[r.id]);
function syncStash() {
  for (const k of STASH_KEYS) save[k] = 0;
  for (const r of crateRecs()) for (const s of r.items) if (STASH_KEYS.includes(s.id)) save[s.id] += s.n;
}
// забрать n единиц ресурса из ящиков; возвращает, сколько реально забрали
function baseTake(k, n) {
  let left = n | 0;
  if (left <= 0) return 0;
  for (const r of crateRecs()) { if (left <= 0) break; left = removeFrom(r.items, k, left); }
  syncStash();
  return (n | 0) - left;
}
// выдать ресурс «в руки» — в инвентарь убежища (раскладывать по ящикам нужно самому)
// Готовое (результат крафта, убранная мебель) падает в инвентарь игрока; не влезло — лежит «на полу» убежища (save.hubBag)
// и подтягивается в ящики / инвентарь автоматически, как только появится место (см. flushHubBag).
function baseGive(k, n) {
  if (n <= 0) return;
  const left = addTo(save.carry, carryCap(), k, n);
  if (left > 0) addTo(save.hubBag, Infinity, k, left);
}
// Всё, что лежит «на полу» (не влезло), переносим в ящики (ресурсы), на стойку (оружие) или в инвентарь игрока
function flushHubBag() {
  if (!save || !Array.isArray(save.hubBag) || !save.hubBag.length || !Array.isArray(save.placed)) return;
  const old = save.hubBag; save.hubBag = [];
  for (const s of old) {
    const id = s.id, d = ITEMS[id]; if (!d) continue;
    let left = s.n;
    if (d.wp) {
      while (left > 0) { const r = save.placed.find(x => x.id === 'rack' && x.items && x.items.length < RACK.cap); if (!r) break; r.items.push({ id, n: 1 }); left--; }
    } else if (STASH_KEYS.includes(id)) {
      for (const r of crateRecs()) { if (left <= 0) break; left = addTo(r.items, CRATES[r.id].cap, id, left); }
    }
    if (left > 0) left = addTo(save.carry, carryCap(), id, left, s.ref);
    if (left > 0) addTo(save.hubBag, Infinity, id, left, s.ref);
  }
}
// вернуть ресурс в убежище: сначала в свободные ячейки ящиков, остаток — в «не разложено»
function baseDeposit(k, n) {
  let left = n | 0;
  for (const r of crateRecs()) { if (left <= 0) break; left = addTo(r.items, CRATES[r.id].cap, k, left); }
  if (left > 0) baseGive(k, left);
  syncStash();
}
const hubUnplaced = () => save.hubBag.reduce((a, s) => a + s.n, 0);
function initStorage() {
  if (!save) return;
  if (!Array.isArray(save.hubBag)) save.hubBag = [];
  if (!Array.isArray(save.carry)) save.carry = [];
  if (typeof save.uid !== 'number') save.uid = 1;
  if (!Array.isArray(save.placed)) {
    save.placed = [];
    // новая игра / старое сохранение: стартовые запасы лежат в стартовом большом ящике у стеллажа, патроны и лечение — в инвентаре игрока
    const start = { uid: nextUid(), id: 'crateL', x: 1.35, y: 0, z: 4.6, ry: Math.PI / 2, items: [] };
    for (const k of ['ammo', 'meds', 'band']) { const n = save[k] | 0; if (n > 0) addTo(save.carry, 8, k, n); save[k] = 0; }
    for (const k of STASH_KEYS) { const n = save[k] | 0; if (n > 0) { const left = addTo(start.items, CRATES.crateL.cap, k, n); if (left > 0) addTo(save.hubBag, Infinity, k, left); } save[k] = 0; }
    save.placed.push(start);
    // мебель из старой версии игры возвращается на прежние места
    const lf = save.legacyFurn || {};
    if (lf.candle) save.placed.push({ uid: nextUid(), id: 'candle', x: 6.7, y: 1.27, z: 0.12, ry: 0 });
    if (lf.painting) save.placed.push({ uid: nextUid(), id: 'painting', x: 0.045, y: 1.75, z: 1.85, ry: Math.PI / 2 });
    if (lf.radio) save.placed.push({ uid: nextUid(), id: 'radio', x: 1.6, y: 0.6, z: 8.3, ry: Math.PI + 0.15 });
    if (lf.chair) save.placed.push({ uid: nextUid(), id: 'chair', x: 2.5, y: 0, z: 2.7, ry: Math.atan2(0.05 - 2.5, 1.85 - 2.7) });
    delete save.legacyFurn;
  }
  for (const r of save.placed) if ((CRATES[r.id] || r.id === 'rack') && !Array.isArray(r.items)) r.items = [];
  for (const r of save.placed) { r.rOn = false; if (isRadioId(r.id) && !(r.charge >= 0)) r.charge = 0; }   // радио на батарейках: заряд хранится в самой мебели
  // старое сохранение: оружие раньше хранилось «в арсенале» — теперь это предметы (на стойке или в инвентаре)
  if (!save.rackV) { save.rackV = 1; if (!save.equip.primary) save.equip.primary = SLOT_OPTIONS.primary.find(id => save.weapons[id]) || null; }
  reconcileWeapons();
  flushHubBag();
  syncStash();
}
// положить собранное оружие в убежище: стойка → инвентарь игрока → «инвентарь убежища»
function stowHub(id) {
  const key = 'wp_' + id;
  const r = save.placed.find(x => x.id === 'rack' && x.items.length < RACK.cap);
  if (r) { r.items.push({ id: key, n: 1 }); return 'rack'; }
  if (addTo(save.carry, carryCap(), key, 1) === 0) return 'bag';
  addTo(save.hubBag, Infinity, key, 1); return 'base';
}
// каждое собранное оружие обязано быть либо в слоте, либо предметом (стойка / инвентарь); потерянное — возвращаем
function reconcileWeapons() {
  if (!save || !Array.isArray(save.placed)) return;
  for (const id of Object.keys(WEAPONS)) {
    if (id === 'pistol' || id === 'pipe' || !save.weapons[id]) continue;
    if (save.equip && save.equip[WEAPONS[id].slot] === id) continue;
    const key = 'wp_' + id;
    const has = list => list.some(x => x.id === key);
    if (has(save.carry) || has(save.hubBag) || save.placed.some(r => r.id === 'rack' && has(r.items))) continue;
    stowHub(id);
  }
}
initStorage();
/* ---------- Сохранения: переживают смену версий игры ----------
   • Основной слот остаётся под прежним ключом 'bunker-save-v1' — сохранения старых версий читаются как есть.
   • В сам файл сохранения добавлены номер схемы (_schema) и время записи (_savedAt); нормализация (normalizeSave)
     достраивает недостающие поля и выкидывает предметы, которых в новой версии уже нет — так новые версии не ломаются о старые данные.
   • Резервная копия пишется в отдельный слот; при повреждении основного слота игра восстанавливается из копии
     или из любого другого ключа 'bunker-save*' в localStorage.
   • Кнопки «Выгрузить» / «Загрузить» в главном меню переносят сохранение файлом между браузерами и адресами игры. */
function cleanStacks(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const s of list) { if (s && typeof s.id === 'string' && ITEMS[s.id] && s.n > 0) out.push({ id: s.id, n: Math.floor(s.n), ref: s.ref }); else if (s && s.id === 'note' && NOTES[s.ref]) out.push({ id: 'note', n: 1, ref: s.ref }); }
  return out;
}
function normalizeSave(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  if (typeof s.day !== 'number' && !s.weapons && !s.placed && !s.up) return null;   // не похоже на сохранение этой игры
  const d = JSON.parse(JSON.stringify(DEF_SAVE)); Object.assign(d, JSON.parse(JSON.stringify(s)));
  d.rackV = s.rackV || 0; d.up = Object.assign({}, DEF_SAVE.up, s.up || {}); d.up2 = Object.assign({}, DEF_SAVE.up2, s.up2 || {}); d.weapons = Object.assign({}, DEF_SAVE.weapons, s.weapons || {}); d.blueprints = Object.assign({}, DEF_SAVE.blueprints, s.blueprints || {}); d.equip = Object.assign({}, DEF_SAVE.equip, s.equip || {});
  if (d.equip.melee !== 'pipe' && !d.weapons[d.equip.melee]) d.equip.melee = 'pipe';
  { const g = (s.gear && typeof s.gear === 'object') ? s.gear : {}; d.gear = {};
    for (const sl of GEAR_SLOTS) d.gear[sl.id] = (typeof g[sl.id] === 'string' && GEAR[g[sl.id]] && GEAR[g[sl.id]].slot === sl.id) ? g[sl.id] : null; }
  d.bestiary = Object.assign({}, s.bestiary || {}); d.legacyFurn = s.furniture || null; delete d.furniture;
  for (const k of ['day', 'sorties', 'deaths', 'kills', 'uid']) if (typeof d[k] !== 'number' || !isFinite(d[k])) d[k] = DEF_SAVE[k];
  if (typeof d.wood !== 'number') d.wood = 0;
  if (typeof d.schemes !== 'number' || !isFinite(d.schemes) || d.schemes < 0) d.schemes = 0;
  d.advBp = !!d.advBp; d.advBench = !!d.advBench; d.basement = !!d.basement && d.advBench;
  d.roomExp = d.advBench ? Math.max(0, Math.min(ROOM_EXP.length - 1, (+d.roomExp | 0) || 0)) : 0;
  { const g = (s.gen && typeof s.gen === 'object') ? s.gen : {}; const up = (g.up && typeof g.up === 'object') ? g.up : {};
    d.gen = { fuel: Math.max(0, +g.fuel || 0), on: !!g.on, wired: !!g.wired, up: { tank: Math.min(GEN_UPS.tank.max, up.tank | 0), eco: Math.min(GEN_UPS.eco.max, up.eco | 0) } };
    if (d.gen.fuel <= 0) d.gen.on = false; }
  for (const k of ['powder', 'ammoRv', 'ammoK', 'water', 'caffeine', 'energy']) if (typeof d[k] !== 'number') d[k] = DEF_SAVE[k];
  d.hubBag = cleanStacks(s.hubBag); d.carry = cleanStacks(s.carry);
  d.placed = Array.isArray(s.placed) ? s.placed.filter(r => r && typeof r.id === 'string').map(r => (Array.isArray(r.items) ? Object.assign({}, r, { items: cleanStacks(r.items) }) : r)) : null;
  if (!Array.isArray(d.notes)) d.notes = [];
  ensureQuests(d);
  d._schema = SAVE_SCHEMA;
  return d;
}
// достаём JSON-сохранение из любого слота localStorage (основной → резервный → любой 'bunker-save*', самый свежий)
function readStoredSave() {
  const tryKey = k => { try { const o = normalizeSave(JSON.parse(localStorage.getItem(k))); return o; } catch (e) { return null; } };
  let r = tryKey(SAVE_KEY) || tryKey(SAVE_BACKUP_KEY);
  if (r) return r;
  try {
    let best = null;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!k || !/^bunker-save/.test(k) || k === SAVE_KEY || k === SAVE_BACKUP_KEY) continue;
      const o = tryKey(k); if (o && (!best || (o._savedAt || 0) > (best._savedAt || 0))) best = o;
    }
    return best;
  } catch (e) { return null; }
}
function loadSave() { return readStoredSave(); }
function store() {
  try {
    if (!save) return;
    save._schema = SAVE_SCHEMA; save._savedAt = Date.now();
    const json = JSON.stringify(save);
    // перед перезаписью основного слота сохраняем предыдущее состояние как резервную копию (если оно читается)
    try { const prev = localStorage.getItem(SAVE_KEY); if (prev && normalizeSave(JSON.parse(prev))) localStorage.setItem(SAVE_BACKUP_KEY, prev); } catch (e) {}
    localStorage.setItem(SAVE_KEY, json);
  } catch (e) {}
}

/* ====================== НАСТРОЙКИ ====================== */
// Раскладка по умолчанию: коды физических клавиш (KeyW, Digit1…) и кнопок мыши (Mouse0 — ЛКМ, Mouse2 — ПКМ)
const DEF_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', crouch: 'KeyC',
  fire: 'Mouse0', aim: 'Mouse2', reload: 'KeyR', melee: 'KeyV',
  w1: 'Digit1', w2: 'Digit2', w3: 'Digit3',
  interact: 'KeyE', inventory: 'Tab', flash: 'KeyF', heal: 'KeyH', energy: 'KeyG', pickup: 'KeyX', inspect: 'KeyT'
};
const DEF_SET = { sens: 1, vol: 0.85, music: true, musicVol: 0.7, fov: 75, bright: 1, quality: 1, post: true, shadows: true, bob: true, shake: true, invertY: false, aimToggle: false, binds: Object.assign({}, DEF_BINDS) };
const settings = loadSettings();
function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('bunker-settings-v1'));
    if (s) { const r = Object.assign({}, DEF_SET, s); r.binds = Object.assign({}, DEF_BINDS, s.binds || {}); return r; }
  } catch (e) {}
  return Object.assign({}, DEF_SET, { binds: Object.assign({}, DEF_BINDS) });
}
function storeSettings() { try { localStorage.setItem('bunker-settings-v1', JSON.stringify(settings)); } catch (e) {} }

/* ====================== УПРАВЛЕНИЕ: привязки клавиш ====================== */
const KEYNAMES = {
  Space: 'Пробел', Tab: 'Tab', ShiftLeft: 'Shift', ShiftRight: 'Правый Shift', ControlLeft: 'Ctrl', ControlRight: 'Правый Ctrl',
  AltLeft: 'Alt', AltRight: 'Правый Alt', Enter: 'Enter', Backspace: 'Backspace', CapsLock: 'Caps Lock', Delete: 'Delete', Insert: 'Insert',
  Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Mouse0: 'ЛКМ', Mouse1: 'СКМ (колесо)', Mouse2: 'ПКМ', Mouse3: 'Мышь 4', Mouse4: 'Мышь 5',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\'
};
const keyName = code => KEYNAMES[code] || (code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : code.startsWith('Numpad') ? 'Num ' + code.slice(6) : code);
const bindName = a => keyName(settings.binds[a]);
const kbd = a => `<kbd>${bindName(a)}</kbd>`;
// какое действие сейчас привязано к коду (с запасными вариантами: I — инвентарь, правый Shift — бег)
function actionOf(code) {
  for (const a in settings.binds) if (settings.binds[a] === code) return a;
  if (code === 'KeyI') return 'inventory';
  return null;
}
const down = a => { const c = settings.binds[a]; return !!keys[c] || (a === 'sprint' && c === 'ShiftLeft' && !!keys.ShiftRight); };

/* ====================== ИНВЕНТАРЬ: СПИСКИ СЛОТОВ ====================== */
// Список — плотный массив стеков {id, n, ref}. cap — число ячеек.
function addTo(list, cap, id, n, ref) {
  const max = ITEMS[id].max;
  if (max > 1) for (const s of list) {
    if (s.id === id && s.n < max) { const t = Math.min(max - s.n, n); s.n += t; n -= t; if (!n) return 0; }
  }
  while (n > 0 && list.length < cap) { const t = Math.min(max, n); list.push({ id, n: t, ref }); n -= t; }
  return n; // сколько не влезло
}
const countIn = (list, id) => list.reduce((a, s) => a + (s.id === id ? s.n : 0), 0);
function removeFrom(list, id, n) {
  for (let i = list.length - 1; i >= 0 && n > 0; i--) {
    const s = list[i]; if (s.id !== id) continue;
    const t = Math.min(s.n, n); s.n -= t; n -= t; if (s.n <= 0) list.splice(i, 1);
  }
  return n;
}
function moveStack(from, to, toCap, idx, amount) {
  const it = from[idx]; if (!it) return 0;
  amount = Math.min(amount, it.n);
  const left = addTo(to, toCap, it.id, amount, it.ref), moved = amount - left;
  if (moved > 0) { it.n -= moved; if (it.n <= 0) from.splice(idx, 1); }
  return moved;
}

/* ====================== THREE: СЦЕНА ====================== */
const CELL = 6, WALL_H = 3.4, WALL_T = 0.5;
const renderer = new THREE.WebGLRenderer({ antialias: true });
const QUALITY_PR = [0.6, Math.min(devicePixelRatio, 1.5), Math.min(devicePixelRatio, 2)];
renderer.setPixelRatio(QUALITY_PR[settings.quality] ?? 1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);
const dom = renderer.domElement;

const scene = new THREE.Scene();
const FOG_COL = 0x07090b, FOG_DENS = 0.046;
scene.background = new THREE.Color(FOG_COL);
scene.fog = new THREE.FogExp2(FOG_COL, FOG_DENS);
const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.05, 90);
camera.rotation.order = 'YXZ';
scene.add(camera);

/* ---------- Пост-обработка: EffectComposer → RenderPass → UnrealBloomPass → OutputPass (ACES + sRGB) ---------- */
const BLOOM = { strength: 0.35, radius: 0.45, threshold: 0.92 };
let composer = null, bloomPass = null;
const postOn = () => !!settings.post && settings.quality >= 1;   // на «Низком» качестве пост-обработка выключена
function ensureComposer() {
  if (composer) return;
  const pr = QUALITY_PR[settings.quality] ?? 1;
  composer = new EffectComposer(renderer);
  // MSAA (samples) на HDR-буферах композитора не используем: конфликтует с UnrealBloomPass и даёт чёрный экран/мигание
  composer.renderTarget1.samples = 0; composer.renderTarget2.samples = 0;
  composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}
function renderFrame(dt) {
  if (postOn()) { ensureComposer(); composer.render(dt); }
  else renderer.render(scene, camera);
}
const AMB_COL = 0x93a6b8, AMB_INT = 1.3;   // под ACES Filmic: чуть ниже, чтобы стены не пересвечивались
let ambBase = AMB_INT;
const ambient = new THREE.AmbientLight(AMB_COL, AMB_INT * settings.bright);
scene.add(ambient);

const SPOT_I = 128, LAMP_K = 0.8, LAMP_GLOW = 2.3;   // яркость фонаря и ламп откалибрована под ACES Filmic (exposure 1.15)
const spot = new THREE.SpotLight(0xfff0d6, SPOT_I, 34, 0.5, 0.75, 2);
spot.position.set(0.12, -0.1, 0);
camera.add(spot); camera.add(spot.target); spot.target.position.set(0, 0, -5);
spot.castShadow = settings.shadows; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.03; spot.shadow.camera.near = 0.2; spot.shadow.camera.far = 34;
const gunLight = new THREE.PointLight(0xffc27a, 0, 12, 2);
gunLight.position.set(0, 0, -0.8); camera.add(gunLight);

/* ---------- Объёмный конус света налобного фонаря (привязан к камере, виден только при player.flash) ---------- */
const CONE_L = 11, CONE_R = 3.3;
const coneMat = new THREE.ShaderMaterial({
  uniforms: { uI: { value: 1 }, uT: { value: 0 }, uL: { value: CONE_L }, uCol: { value: new THREE.Color(0xfff0d6) } },
  vertexShader: `
    uniform float uL; varying float vAlong; varying vec3 vN; varying vec3 vV;
    void main() {
      vAlong = clamp(-position.z / uL, 0.0, 1.0);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalMatrix * normal; vV = -mv.xyz;   // нормализация — во фрагментном шейдере с защитой от нулевой длины
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 uCol; uniform float uI; uniform float uT; varying float vAlong; varying vec3 vN; varying vec3 vV;
    void main() {
      vec3 nN = vN / max(length(vN), 1e-4);                                           // защита от нулевых векторов
      vec3 nV = vV / max(length(vV), 1e-4);
      float edge = pow(clamp(abs(dot(nN, nV)), 0.0, 1.0), 1.7);                      // мягкий градиент по краям конуса
      float depth = pow(clamp(1.0 - vAlong, 0.0, 1.0), 1.4) * smoothstep(0.0, 0.1, vAlong);   // затухание вглубь и мягкий старт у лампы
      float n = 0.93 + 0.07 * sin(uT * 1.7 + vAlong * 9.0);
      float a = clamp(edge * depth * clamp(uI, 0.0, 2.0) * n * 0.15, 0.0, 0.35);      // ограничение прозрачности
      vec3 col = min(uCol, vec3(1.0));                                                // ограничение яркости
      gl_FragColor = vec4(col, a);
      // tonemapping и colorspace здесь не нужны — их применяет OutputPass / рендерер
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false
});
const coneGeo = new THREE.CylinderGeometry(0.02, CONE_R, CONE_L, 40, 10, true);
coneGeo.translate(0, -CONE_L / 2, 0); coneGeo.rotateX(Math.PI / 2);   // вершина у лампы, ось — в −Z (вперёд)
const flashCone = new THREE.Mesh(coneGeo, coneMat);
flashCone.position.set(0.12, -0.1, 0); flashCone.frustumCulled = false; flashCone.renderOrder = 4; flashCone.visible = false;
camera.add(flashCone);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

/* ---------- Материалы уровня (текстуры — в bunkerTextures.ts) ---------- */
// Общие ресурсы, которые нельзя освобождать при смене уровня (кэшированные материалы и текстуры)
const SHARED_RES = new WeakSet();
let prevLevelRes = new WeakSet();
const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9, metalness: 0.02 });
const debrisMat = new THREE.MeshStandardMaterial({ color: 0x5a5851, roughness: 1 });
const pipeMat = new THREE.MeshStandardMaterial({ color: 0x6b4a34, roughness: 0.6, metalness: 0.5 });
const ribMat = new THREE.MeshStandardMaterial({ color: 0x1d2023, roughness: 0.8, metalness: 0.4 });
const trimMat = new THREE.MeshStandardMaterial({ map: TEX.hazard, roughness: 0.6, metalness: 0.2 });
const bloodMat = new THREE.MeshStandardMaterial({ map: bloodTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.4 });
for (const r of [wallMat, debrisMat, pipeMat, ribMat, trimMat, bloodMat, wallTex, ceilTex, bloodTex]) if (r) SHARED_RES.add(r);
for (const t of Object.values(TEX)) if (t && t.isTexture) SHARED_RES.add(t);

/* ---------- Сборщик геометрии ---------- */
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  box(cx, cy, cz, sx, sy, sz, us = 0.25, vs = us, v0 = 0) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const F = [
      { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], w: sz, h: sy },
      { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], w: sz, h: sy },
      { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]], w: sx, h: sz },
      { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]], w: sx, h: sz },
      { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], w: sx, h: sy },
      { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], w: sx, h: sy }
    ];
    for (const f of F) {
      const b = this.p.length / 3;
      const uv = [[0, v0], [f.w * us, v0], [f.w * us, v0 + f.h * vs], [0, v0 + f.h * vs]];
      for (let k = 0; k < 4; k++) {
        this.p.push(cx + f.v[k][0], cy + f.v[k][1], cz + f.v[k][2]);
        this.n.push(...f.n); this.u.push(...uv[k]);
      }
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    return g;
  }
}

/* ---------- Вьюмодель (оружие в руках; ближний бой — mgroups) ---------- */
const vm = new THREE.Group();
const vmMat = c => new THREE.MeshBasicMaterial({ color: c, fog: false });
vm.position.set(.22, -.12, -.45);
camera.add(vm);
const hands = new ViewHands(vm);
// Новое оружие в руках (модели — в weaponModels.ts)
const wgroups = {}, muzzles = {}, slides = {};
const WVM = { pipe: { s: 1, p: [0, 0, 0], ry: 0 }, machete: { s: 1, p: [0, 0, 0], ry: 0 }, kukri: { s: 1, p: [0, 0, 0], ry: 0 }, pistol: { s: 1.18, p: [0.0, 0.0, -0.01], ry: 0.06 }, asval: { s: 0.8, p: [0.0, 0.03, -0.1], ry: 0.1 }, rifle: { s: 0.78, p: [0.0, 0.02, -0.12], ry: 0.1 }, shotgun: { s: 0.78, p: [0.0, 0.02, -0.12], ry: 0.1 }, flame: { s: 0.8, p: [0.0, 0.04, -0.08], ry: 0.1 }, revolver: { s: 1.18, p: [0.0, 0.0, -0.01], ry: 0.06 }, ak74: { s: 0.78, p: [0.0, 0.03, -0.1], ry: 0.1 }, mosin: { s: 0.74, p: [0.0, 0.02, -0.12], ry: 0.1 } };
for (const id in WEAPONS) { const W = WEAPONS[id]; if (W.base) WVM[id] = W.wvm || WVM[W.base]; }   // и ближний бой (катана, дубинка): иначе wcf=undefined и игра падает в цикле кадра
// ближний бой: рукоять у начала координат, клинок в −Z; поза покоя и масштаб подобраны под вид от первого лица
// MVM / meleePose — в meleeCfg.ts
const mgroups = {};
for (const id of ['pipe', 'machete', 'kukri', 'katana', 'baton']) {
  const w = buildWeaponModel(id, flatMat), cf = MVM[id];
  const holder = new THREE.Group(); holder.add(w); holder.scale.setScalar(cf.s); holder.visible = false;
  vm.add(holder); mgroups[id] = holder; hands.register(id, holder, w);
}
let pilotMesh = null;
const MZ_SIZE = { pistol: 0.17, rifle: 0.3, shotgun: 0.36, flame: 0.3, asval: 0.1, revolver: 0.24, ak74: 0.22, mosin: 0.34 };
for (const id in WEAPONS) { const W = WEAPONS[id]; if (W.base && !W.melee) MZ_SIZE[id] = W.mz || MZ_SIZE[W.base]; }
for (const id of Object.keys(WEAPONS).filter(k => !WEAPONS[k].melee)) {
  const w = buildWeaponModel(id, flatMat), cf = WVM[id];
  const holder = new THREE.Group(); holder.add(w); holder.scale.setScalar(cf.s); holder.position.set(...cf.p); holder.rotation.y = cf.ry; holder.visible = false;
  const mz = new THREE.Mesh(new THREE.PlaneGeometry(MZ_SIZE[id], MZ_SIZE[id]), new THREE.MeshBasicMaterial({ color: id === 'flame' ? 0xff8a2a : 0xffd27a, transparent: true, opacity: 0.95, fog: false, side: THREE.DoubleSide }));
  mz.position.copy(w.userData.muzzle); mz.position.z -= 0.06; mz.visible = false; w.add(mz);
  if (id === 'flame') pilotMesh = w.userData.pilot;
  if (w.userData.slide) slides[id] = w.userData.slide;
  vm.add(holder); wgroups[id] = holder; muzzles[id] = mz; hands.register(id, holder, w);
}

/* ====================== АУДИО ====================== */
let AC = null, master = null, noiseBuf = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = settings.vol; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    initWeaponAudio(AC, master, noiseBuf);
    [[47, 'sine', .05], [50.4, 'sine', .05], [95.5, 'triangle', .012]].forEach(([f, t, v]) => {
      const o = AC.createOscillator(); o.type = t; o.frequency.value = f;
      const g = AC.createGain(); g.gain.value = v; o.connect(g); g.connect(master); o.start();
    });
  } catch (e) { AC = null; }
}
function outNode(node, pan) {
  if (AC.createStereoPanner && pan) { const p = AC.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); p.connect(master); }
  else node.connect(master);
}
function tone(f, dur, type = 'sine', vol = 0.1, slide = 0, pan = 0) {
  if (!AC) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); outNode(g, pan); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, lp = 2000, pan = 0) {
  if (!AC) return;
  const t = AC.currentTime, s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lp, t); f.frequency.exponentialRampToValueAtTime(Math.max(80, lp / 5), t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); outNode(g, pan); s.start(t, Math.random() * 0.5, dur + 0.05);
}
function growl(dist, pan, big = 1) {
  if (!AC) return;
  const v = clamp(1 - dist / 32, 0, 1) * 0.26; if (v < 0.01) return;
  const t = AC.currentTime, d = rand(0.6, 1.1);
  const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(rand(75, 105) / big, t); o.frequency.exponentialRampToValueAtTime(48 / big, t + d);
  const lfo = AC.createOscillator(); lfo.frequency.value = rand(14, 26); const lg = AC.createGain(); lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency);
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(f); f.connect(g); outNode(g, pan); o.start(t); lfo.start(t); o.stop(t + d + .05); lfo.stop(t + d + .05);
}
function skitter(dist, pan, hi = 1) {
  if (!AC) return;
  const v = clamp(1 - dist / 30, 0, 1) * 0.24; if (v < 0.01) return;
  for (let i = 0; i < 8; i++) setTimeout(() => { if (!AC) return; noise(0.035, v, 5200 * hi, pan); tone(rand(2300, 3900) * hi, 0.03, 'square', v * 0.16, -300, pan); }, i * rand(32, 62));
}
function gurgle(dist, pan) {
  if (!AC) return;
  const v = clamp(1 - dist / 30, 0, 1) * 0.26; if (v < 0.01) return;
  const t = AC.currentTime, d = rand(0.7, 1.1);
  const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(rand(150, 210), t); o.frequency.exponentialRampToValueAtTime(70, t + d);
  const lfo = AC.createOscillator(); lfo.frequency.value = rand(30, 46); const lg = AC.createGain(); lg.gain.value = 55; lfo.connect(lg); lg.connect(o.frequency);
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 2.5;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(f); f.connect(g); outNode(g, pan); o.start(t); lfo.start(t); o.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
}
// Коридорный: сухой свистящий хрип и скрежет — низкий «выдох» с дребезгом, слышно издалека
function corridorVoice(dist, pan) {
  if (!AC) return;
  const v = clamp(1 - dist / 48, 0, 1) * 0.34; if (v < 0.01) return;
  const t = AC.currentTime, d = rand(1.1, 1.6);
  const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(rand(52, 64), t); o.frequency.exponentialRampToValueAtTime(rand(150, 210), t + d * 0.7); o.frequency.exponentialRampToValueAtTime(40, t + d);
  const lfo = AC.createOscillator(); lfo.type = 'square'; lfo.frequency.value = rand(38, 60); const lg = AC.createGain(); lg.gain.value = 36; lfo.connect(lg); lg.connect(o.frequency);
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 3.2;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(f); f.connect(g); outNode(g, pan); o.start(t); lfo.start(t); o.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
  noise(d * 0.8, v * 0.55, 2600, pan);
}
function oink(dist, pan, hi = 1) {
  if (!AC) return;
  const v = clamp(1 - dist / 30, 0, 1) * 0.3; if (v < 0.01) return;
  const t = AC.currentTime, n = Math.random() < 0.5 ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const t0 = t + i * rand(0.16, 0.24), d = rand(0.13, 0.2), f0 = rand(150, 210) * hi;
    const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * rand(0.55, 0.75), t0 + d);
    const lfo = AC.createOscillator(); lfo.frequency.value = rand(40, 70); const lg = AC.createGain(); lg.gain.value = 22; lfo.connect(lg); lg.connect(o.frequency);
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520 * hi; f.Q.value = 1.8;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(f); f.connect(g); outNode(g, pan); o.start(t0); lfo.start(t0); o.stop(t0 + d + 0.05); lfo.stop(t0 + d + 0.05);
  }
  noise(0.12, v * 0.5, 1800, pan);
}
function voice(m, dist, pan) {
  const k = m.cfg.voice;
  if (k === 'skitter') skitter(dist, pan, m.cfg.hi || 1);
  else if (k === 'gurgle') gurgle(dist, pan);
  else if (k === 'oink') oink(dist, pan, m.cfg.hi || 1);
  else if (k === 'corridor') corridorVoice(dist, pan);
  else growl(dist, pan, m.cfg.big);
}
let hitKind = null;
const sfx = {
  shot() { WA.shot('pistol'); },
  empty() { tone(1300, 0.04, 'square', 0.05); },
  asval() { WA.shot('asval'); },
  rifle() { WA.shot('rifle'); },
  revolver() { WA.shot('revolver'); },
  ak74() { WA.shot('ak74'); },
  mosin() { WA.shot('mosin'); },
  shotgun() { WA.shot('shotgun'); },
  flame() { WA.shot('flame'); },
  boom() { noise(1.1, 1.0, 1600); tone(58, 0.9, 'sawtooth', 0.45, -34); },
  spit() { noise(0.2, 0.18, 3200); tone(520, 0.22, 'sawtooth', 0.09, -300); },
  swing(id) { WA.swing(id); },
  slash() { },
  thud() { noise(0.12, 0.3, 700); tone(90, .12, 'sine', .25, -40); },
  hit() { WA.flesh(hitKind || 'bullet'); },
  hurt() { noise(0.25, 0.4, 900); tone(80, 0.3, 'sawtooth', 0.2, -30); },
  pick() { tone(620, .08, 'triangle', .1); setTimeout(() => tone(880, .1, 'triangle', .1), 70); },
  heal() { tone(440, .25, 'sine', .12, 220); },
  open() { noise(0.25, 0.14, 1200); tone(180, .15, 'square', .05, -60); },
  click() { tone(900, .03, 'square', .04); },
  door() { noise(0.7, 0.2, 1500); tone(70, .6, 'sawtooth', .1, -20); },
  stepN: 0,
  // шаги: глухой удар подошвы + шорох + короткий «цокот» по бетону. v — база громкости (шаг 0.05, бег 0.1, на корточках 0.02)
  step(v) {
    if (!AC) return;
    const k = v * 3.6, side = (this.stepN++ % 2 ? 1 : -1) * 0.18, hard = v >= 0.04;
    noise(0.1, k * 1.15, 1250 + rand(-200, 300), side);
    tone(rand(62, 84), 0.13, 'sine', k * 1.5, -28, side);
    tone(rand(120, 170), 0.07, 'triangle', k * 0.5, -60, side);
    if (hard) { tone(rand(1900, 2900), 0.03, 'square', k * 0.07, -900, side); noise(0.035, k * 0.55, 3400, side); }
  },
  genStart() { noise(0.5, 0.25, 700); [0, 110, 230, 380].forEach((d, i) => setTimeout(() => { tone(60 + i * 12, 0.16, 'sawtooth', 0.16, 30); noise(0.1, 0.12, 500); }, d)); setTimeout(() => tone(46, 0.9, 'sawtooth', 0.12, 8), 520); },
  genStop() { tone(70, 0.9, 'sawtooth', 0.14, -45); noise(0.5, 0.1, 400); },
  pour() { for (let i = 0; i < 5; i++) setTimeout(() => { noise(0.14, 0.12, 900 + i * 120); tone(320 + i * 40, 0.1, 'sine', 0.04, -80); }, i * 90); },
  spark() { noise(0.14, 0.3, 6000); tone(1800, 0.08, 'square', 0.08, -1200); },
  heart(v) { tone(55, .14, 'sine', v); setTimeout(() => tone(48, .16, 'sine', v * .8), 170); }
};
for (const id in WEAPONS) if (WEAPONS[id].base && !WEAPONS[id].melee) sfx[id] = () => WA.shot(id);   // редкое оружие торговца: свои тембры из имеющихся записей

/* ====================== СОСТОЯНИЕ ИГРЫ ====================== */
let state = 'menu';       // menu | hub | sortie | result
let running = false, locked = false, fallback = false, lockErrors = 0;
let lv = null, lvGroup = null, time = 0;
let invOpen = false, invCont = null, invSel = null, invNote = null;
let invTab = 'model', hubInvTab = 'base', plViewer = null;   // вкладка справа в инвентаре: 'model' (3D-модель) | 'stats'
// Магазины всех видов огнестрела (в т.ч. редкого оружия торговца) всегда существуют и равны 0, пока их не зарядили
const RARE_GUNS = ['deagle', 'an94', 'groza', 'vintorez', 'kar98', 'spas', 'obrez', 'mp5s', 'ak74u', 'zip'];
function initMags(mags = {}) {
  const ids = new Set(['pistol', 'revolver', 'rifle', 'mosin', 'ak74', 'shotgun', 'flame', 'asval', ...RARE_GUNS]);
  for (const k of Object.keys(WEAPONS)) if (!WEAPONS[k].melee) ids.add(k);
  for (const id of ids) if (!(id in mags)) mags[id] = 0;
  return mags;
}
const keys = {};
let fireHeld = false, aiming = false;
const player = {
  x: 3, z: 3, yaw: 0, pitch: 0, vx: 0, vz: 0, hp: 100, maxHp: 100, stam: 100, maxStam: 100, exhausted: false,
  batt: 100, battDur: 150, flash: true, crouch: false, eye: 1.65, bobT: 0, stepT: 0, burst: 0, noise: 2, shake: 0,
  mags: initMags({ pistol: 8 }), weapon: 'pistol', melee: 'pipe', swingMax: 0.32, get mag() { return this.mags[this.weapon] ?? 0; }, set mag(v) { this.mags[this.weapon] = v; }, reloadT: 0, reloadMax: 1.3, reloadN: 0, cycleT: -1, cycleDelay: 0, cycleDur: 0.8, gunCD: 0, meleeCD: 0, swingT: 0, kick: 0, flashT: 0, aimT: 0, bag: [], bagCap: 8, loot: {}, hasKey: false, opened: 0,
  prog: 0, boots: 0, heartT: 0, kills: 0, hurtFlash: 0, caf: 0,
  // анимации оружия: доставание, осмотр, инерция, спринт, пружинная отдача, FOV-импульс
  drawT: 1, inspectOn: false, inspectT: 0, inspect: 0, recT: -1, swingVar: 0, rec: 0, recV: 0, kPrev: 0, latS: 0, sprT: 0, fovKick: 0, swYaw: 0, swPitch: 0, sw: { x: 0, y: 0, vx: 0, vy: 0 }
};
// Прицеливание (ПКМ): приближение, сведение оружия к центру экрана, меньший разброс и отдача, медленнее ход.
// sy — высота линии прицеливания (мушка/оптика) в модели оружия.
const AIM = {
  pistol: { zoom: 0.8, time: 0.16, move: 0.75, spread: 0.35, recoil: 0.7, sy: 0.05, z: -0.38 },
  rifle: { zoom: 0.34, time: 0.3, move: 0.5, spread: 0.12, recoil: 0.65, sy: 0.095, z: -0.4, scope: true },
  shotgun: { zoom: 0.86, time: 0.22, move: 0.7, spread: 0.6, recoil: 0.8, sy: 0.058, z: -0.4 },
  flame: { zoom: 0.92, time: 0.2, move: 0.7, spread: 0.5, recoil: 1, sy: 0.058, z: -0.45 },
  asval: { zoom: 0.72, time: 0.2, move: 0.7, spread: 0.4, recoil: 0.7, sy: 0.076, z: -0.36 },
  revolver: { zoom: 0.8, time: 0.18, move: 0.75, spread: 0.3, recoil: 0.7, sy: 0.05, z: -0.38 },
  ak74: { zoom: 0.7, time: 0.22, move: 0.7, spread: 0.45, recoil: 0.7, sy: 0.074, z: -0.36 },
  mosin: { zoom: 0.5, time: 0.26, move: 0.55, spread: 0.18, recoil: 0.65, sy: 0.082, z: -0.4 }
};
for (const id of ['pipe', 'machete', 'kukri', 'katana', 'baton']) AIM[id] = { zoom: 1, time: 0.2, move: 1, spread: 1, recoil: 1, sy: 0, z: -0.45 };
for (const id in WEAPONS) { const W = WEAPONS[id]; if (W.base && !W.melee) AIM[id] = { ...AIM[W.base], ...(W.aim || {}) }; }
const aimE = () => { const t = player.aimT; return t * t * (3 - 2 * t); };
const bagCount = id => countIn(player.bag, id);
const cw = () => WEAPONS[player.weapon];
const BASE = id => (WEAPONS[id] && WEAPONS[id].base) || id;   // «семейство» оружия (для анимаций, баллистики, звуков)
const isOwned = id => id === 'pistol' || id === 'pipe' || !!save.weapons[id];
/* ---------- Слоты экипировки: основное / пистолет / ближний бой ---------- */
const slotWeapon = slot => slot === 'pistol' ? ((save.equip && save.equip.pistol && isOwned(save.equip.pistol)) ? save.equip.pistol : 'pistol') : (save.equip && save.equip[slot]) || null;
const isEquipped = id => !!id && !!WEAPONS[id] && slotWeapon(WEAPONS[id].slot) === id;
const equippedList = () => SLOTS.map(sl => slotWeapon(sl.id)).filter(Boolean);
function fixEquip() {
  if (!save.equip) save.equip = { primary: null, melee: 'pipe' };
  if (save.equip.primary && !isOwned(save.equip.primary)) save.equip.primary = null;
  if (!save.equip.melee || !isOwned(save.equip.melee)) save.equip.melee = 'pipe';
  if (!save.equip.pistol || !isOwned(save.equip.pistol)) save.equip.pistol = 'pistol';
  player.melee = save.equip.melee;
}
function switchWeapon(id, quiet) {
  const p = player; if (!id || !isEquipped(id) || p.weapon === id) return;
  if (p.mags[id] === undefined && !WEAPONS[id].melee) p.mags[id] = 0;
  p.weapon = id; p.reloadT = 0; p.cycleT = -1; p.cycleDelay = 0; p.gunCD = Math.max(p.gunCD, 0.25); save.wpn = id; WA.draw(id);
  p.drawT = 0; p.inspectOn = false; p.recT = -1;   // плавное доставание нового оружия
}
// клавиши 1 / 2 / 3: достать оружие из слота
function selectSlot(slot) {
  const id = slotWeapon(slot);
  if (!id) { toast('Слот «' + SLOTS.find(x => x.id === slot).name + '» пуст — экипируйте оружие из инвентаря или со стойки', 'bad'); return; }
  switchWeapon(id);
}
// поставить оружие в слот (из инвентаря); если заменяемое было в руках — в руки берём новое
function equipWeapon(id, quiet) {
  const W = WEAPONS[id]; if (!W || !isOwned(id)) return false;
  const slot = W.slot;
  const old = slotWeapon(slot), inHand = player.weapon === old;
  save.equip[slot] = id; if (slot === 'melee') player.melee = id; store();
  if (inHand && old !== id) { player.weapon = id; player.reloadT = 0; player.gunCD = Math.max(player.gunCD, 0.25); save.wpn = id; }
  if (!quiet) sfx.click();
  return true;
}
/* ---------- Оружие как предмет: стойка / инвентарь ---------- */
const isStarter = id => id === 'pistol' || id === 'pipe';
const curBag = () => state === 'sortie' ? player.bag : save.carry;
const racksL = () => save.placed.filter(r => r.id === 'rack');
const rackCont = rec => ({ name: RACK.name, cap: RACK.cap, items: rec.items, hubRec: rec, rack: true });
// где лежит оружие (не экипированное): инвентарь игрока → стойка → «инвентарь убежища»
function findWeapon(id) {
  const key = 'wp_' + id, bag = curBag();
  if (countIn(bag, key)) return { list: bag, cap: state === 'sortie' ? player.bagCap : carryCap(), kind: 'bag' };
  if (state === 'hub') {
    for (const r of racksL()) if (countIn(r.items, key)) return { list: r.items, cap: RACK.cap, kind: 'rack' };
    if (countIn(save.hubBag, key)) return { list: save.hubBag, cap: Infinity, kind: 'base' };
  }
  return null;
}
const WHERE = { bag: 'в инвентаре', rack: 'на стойке', base: 'в убежище' };
// есть ли куда положить ещё одно оружие
const canStow = () => state === 'sortie' ? player.bag.length < player.bagCap : (racksL().some(r => r.items.length < RACK.cap) || save.carry.length < carryCap());
// положить оружие: в убежище — на стойку (если есть), иначе в ячейку инвентаря
function stowWeapon(id) {
  const key = 'wp_' + id;
  if (state === 'sortie') return addTo(player.bag, player.bagCap, key, 1) === 0 ? 'bag' : null;
  const r = racksL().find(x => x.items.length < RACK.cap);
  if (r) { r.items.push({ id: key, n: 1 }); return 'rack'; }
  return addTo(save.carry, carryCap(), key, 1) === 0 ? 'bag' : null;
}
// экипировать оружие из инвентаря / со стойки; прежнее оружие слота возвращается на то же место
function equipWeaponFrom(id) {
  const W = WEAPONS[id]; if (!W) return false;
  if (isEquipped(id)) { toast('Это оружие уже экипировано', 'info'); return false; }
  const starter = isStarter(id), src = starter ? null : findWeapon(id);
  if (!starter && !src) { toast('Этого оружия нет ни в инвентаре, ни на стойке', 'bad'); return false; }
  const old = slotWeapon(W.slot), oldStored = !!old && !isStarter(old);
  if (oldStored && !src && !canStow()) { toast('Некуда убрать прежнее оружие — освободите ячейку или стойку', 'bad'); return false; }
  if (src) removeFrom(src.list, 'wp_' + id, 1);
  if (oldStored) { if (src) addTo(src.list, src.cap, 'wp_' + old, 1); else stowWeapon(old); }
  equipWeapon(id, true); sfx.pick();
  toast(`Экипировано: ${W.name}`, 'good');
  invChanged();
  return true;
}
// снять оружие из слота обратно в инвентарь / на стойку
function unequipWeapon(slot) {
  const id = slotWeapon(slot); if (!id || isStarter(id)) return false;
  if (!canStow()) { toast(state === 'sortie' ? 'Рюкзак полон — освободите ячейку' : 'Нет места: все ячейки инвентаря заняты, а стойки для оружия нет (или она полна)', 'bad'); return false; }
  const where = stowWeapon(id);
  save.equip[slot] = slot === 'primary' ? null : slot === 'pistol' ? 'pistol' : 'pipe';
  if (slot === 'melee') player.melee = 'pipe';
  if (player.weapon === id) {
    player.weapon = 'pistol'; player.reloadT = 0; player.cycleT = -1; save.wpn = 'pistol';
    if (state === 'sortie') { player.gunCD = Math.max(player.gunCD, 0.25); WA.draw('pistol'); }
  }
  store(); sfx.click(); toast(`${WEAPONS[id].name} — ${WHERE[where]}`, 'info');
  invChanged();
  return true;
}
// предмет не поместился в инвентарь — отправляем в убежище
function overflowToBase(id, n) {
  if (ITEMS[id].wp) { for (let i = 0; i < n; i++) { const r = racksL().find(x => x.items.length < RACK.cap); if (r) r.items.push({ id, n: 1 }); else addTo(save.hubBag, Infinity, id, 1); } }
  else if (STASH_KEYS.includes(id)) baseDeposit(id, n);
  else baseGive(id, n);
}

const bagAdd = (id, n, ref) => addTo(player.bag, player.bagCap, id, n, ref);
const bagRemove = (id, n) => removeFrom(player.bag, id, n);
function invChanged() { player.hasKey = bagCount('key') > 0; if (state === 'hub') hubStorageChanged(); if (invOpen) renderInv(); }

const MT = {
  walker: { name: 'Бродяга', hp: 190, walk: 1.1, chase: 2.7, dmg: 14, scale: 1, sight: 13, hear: 1, range: 1.95, cd: 1.1, hunch: 0.5, skin: 0x93a08c, clothes: [0xb4561d, 0x2f4f7f, 0xbdbdae, 0x3d5a3a], arm: -1.1, big: 1 },
  runner: { name: 'Бегун', hp: 120, walk: 1.7, chase: 4.7, dmg: 10, scale: 0.93, sight: 15, hear: 1.2, range: 1.4, cd: 0.8, hunch: 0.85, skin: 0x7f8a85, clothes: [0x30343b, 0x5a2d2d], arm: -0.5, big: 1.3 },
  spider: { name: 'Паук-мутант', kind: 'spider', voice: 'skitter', hi: 1, hp: 46, walk: 1.9, chase: 5.0, dmg: 13, scale: 1.05, sight: 15, hear: 1.3, range: 1.5, cd: 0.9, swing: 0.25, hunch: 0, arm: 0, big: 1, leapDur: 0.4, leapCD: 3.2, noLoot: true },
  rat: { name: 'Крыса-мутант', kind: 'rat', voice: 'skitter', hi: 1.5, hp: 14, walk: 2.1, chase: 5.6, dmg: 6, scale: 0.95, sight: 12, hear: 1.4, range: 1.0, cd: 0.55, swing: 0.2, hunch: 0, arm: 0, big: 1, noLoot: true, pack: 3 },
  spitter: { name: 'Кислотник', kind: 'human', voice: 'gurgle', hp: 150, walk: 1.0, chase: 2.3, dmg: 10, scale: 1, sight: 15, hear: 1, range: 1.5, cd: 1.1, hunch: 0.35, skin: 0x7da85c, clothes: [0x3d4a2e, 0x4a4a3a], arm: -0.7, big: 1, spit: { keep: 7, min: 2.2, max: 16, cd: 2.8, dmg: 13 } },
  bloater: { name: 'Подрывник', kind: 'human', voice: 'bloat', hp: 220, walk: 0.8, chase: 1.9, dmg: 0, scale: 1.15, fat: 1.5, sight: 11, hear: 0.9, range: 1.7, cd: 1.0, hunch: 0.25, skin: 0x9a8f6a, clothes: [0x5a4a2a, 0x44484f], arm: -0.9, big: 0.6, explode: { r: 4.2, dmg: 45 } },
  pigY: { name: 'Пещерный свин (молодой)', kind: 'boar', variant: 'young', voice: 'oink', hi: 1.35, hp: 238, walk: 1.5, chase: 4.2, dmg: 7, scale: 1.6, hs: 0.7, sight: 12, hear: 1.1, range: 1.9, cd: 0.95, swing: 0.3, hunch: 0, arm: 0, big: 0.8, noLoot: true, pack: 2, charge: { cd: 3.6, dur: 0.7, mul: 1.55 } },
  pigM: { name: 'Пещерный свин (матёрый)', kind: 'boar', variant: 'mature', voice: 'oink', hi: 0.8, hp: 272, walk: 1.25, chase: 3.7, dmg: 11, scale: 1.5, hs: 1, sight: 13, hear: 1.0, range: 2.2, cd: 1.15, swing: 0.34, hunch: 0, arm: 0, big: 1, noLoot: true, charge: { cd: 4.2, dur: 0.8, mul: 1.65 } },
  corridor: { name: 'Коридорный', kind: 'corridor', unique: true, voice: 'corridor', hp: 650, walk: 1.9, chase: 6.0, dmg: 36, scale: 1.22, sight: 22, hear: 1.7, range: 2.35, cd: 0.7, swing: 0.2, hunch: 0.6, arm: 0, big: 1.4, noLoot: true },
  brute: { name: 'Громила', hp: 490, walk: 0.9, chase: 2.35, dmg: 30, scale: 1.45, sight: 11, hear: 0.8, range: 1.9, cd: 1.6, hunch: 0.3, skin: 0x8d8878, clothes: [0x44484f, 0x6b5a2a], arm: -0.9, big: 0.6 },
  // ——— звери поверхности ———
  dog: { name: 'Бродячая собака', kind: 'dog', variant: 'dog', voice: 'growl', hp: 62, walk: 1.7, chase: 5.1, dmg: 8, scale: 1, hs: 0.85, sight: 14, hear: 1.3, range: 1.45, cd: 0.75, swing: 0.28, hunch: 0, arm: 0, big: 1.7, noLoot: true },
  wolf: { name: 'Волк-мутант', kind: 'dog', variant: 'wolf', voice: 'growl', hp: 150, walk: 1.9, chase: 5.7, dmg: 17, scale: 1.2, hs: 1, sight: 17, hear: 1.5, range: 1.75, cd: 0.85, swing: 0.3, hunch: 0, arm: 0, big: 2.4, noLoot: true }
};

/* ====================== СНАРЯЖЕНИЕ: КОСТЮМ, БРОНЕЖИЛЕТ, ШЛЕМ, ПРОТИВОГАЗ, РЮКЗАК ====================== */
const GEAR_SLOT_IDS = GEAR_SLOTS.map(s => s.id);
const gearIn = slot => (save.gear && save.gear[slot]) || null;
// люк на поверхность открывается только в настоящем противогазе (II класс и выше: ГП-5 и лучше), повязка и респиратор не годятся
const hasGasMask = () => { const id = gearIn('mask'); return !!(id && GEAR[id] && GEAR[id].cls >= 2); };
const gearDmgRes = () => Math.min(GEAR_DMG_CAP, gearSum('dmg'));
const gearAcidRes = () => Math.min(0.9, gearSum('acid'));
// сколько ячеек даёт надетый рюкзак (для расчёта вместимости при смене)
const packCells = () => { const id = gearIn('pack'); return id && GEAR[id] ? GEAR[id].cells | 0 : 0; };
// после смены снаряжения: вместимость рюкзака, выносливость, противогаз на экране
function applyGear() {
  const p = player;
  if (state === 'sortie') {
    p.bagCap = carryCap();
    if (p.baseStam) { p.maxStam = p.baseStam * (1 + gearSum('stam')); p.stam = Math.min(p.stam, p.maxStam); }
  }
  show('maskOv', state === 'sortie' && !!gearIn('mask'));
}
function gearSwapCheck(slot, newId) {
  // хватит ли ячеек после смены рюкзака (старое надетое уходит в инвентарь, новое — оттуда)
  const bag = curBag(), cap = state === 'sortie' ? player.bagCap : carryCap();
  const old = gearIn(slot), oldC = packCells(), newC = slot === 'pack' ? (newId ? GEAR[newId].cells | 0 : 0) : oldC;
  const newCap = cap - oldC + newC;
  const len = bag.length - (newId && bag.some(s => s.id === newId) ? 1 : 0) + (old ? 1 : 0);
  return len <= newCap;
}
function equipGear(id) {
  const g = GEAR[id]; if (!g || !save.gear) return false;
  const bag = curBag(), idx = bag.findIndex(s => s.id === id); if (idx < 0) return false;
  if (!gearSwapCheck(g.slot, id)) { toast('Не хватит ячеек: сначала освободите место в инвентаре', 'bad'); return false; }
  const old = gearIn(g.slot);
  bag.splice(idx, 1); if (old) bag.splice(idx, 0, { id: old, n: 1 });
  save.gear[g.slot] = id; applyGear(); store(); sfx.pick();
  toast(`${GEAR_SLOTS.find(x => x.id === g.slot).name}: надето — ${g.name}`, 'good');
  invSel = null; invChanged(); return true;
}
function unequipGear(slot) {
  const id = gearIn(slot); if (!id) return false;
  if (!gearSwapCheck(slot, null)) { toast('Нет места в инвентаре: освободите ячейку', 'bad'); return false; }
  const bag = curBag(); bag.push({ id, n: 1 });
  save.gear[slot] = null; applyGear(); store(); sfx.click();
  invChanged(); return true;
}
const gThumbImg = (id, g) => { const u = gearThumb(id); return u ? `<img src="${u}" alt="">` : g.icon; };
function gearFxHTML(g) { return g.fx.map(t => `<span class="gfx">${t}</span>`).join(''); }
function gearEquipHTML() {
  return GEAR_SLOTS.map(sl => {
    const id = gearIn(sl.id), g = id && GEAR[id], sel = invSel && invSel.side === 'eq' && invSel.slot === sl.id;
    return `<div class="eqslot gslot ${sel ? 'sel' : ''} ${g ? 'on' : 'none'}" data-eq="${sl.id}" title="${sl.name}">
      <span class="eqt">${sl.short}</span><span class="eqic">${g ? g.icon : sl.icon}</span><span class="eqn">${g ? g.name : 'пусто'}</span><span class="eqa">${g ? g.fx.join(' · ') : 'нет'}</span></div>`;
  }).join('');
}
function gearDetailHTML(slot) {
  const sl = GEAR_SLOTS.find(x => x.id === slot), id = gearIn(slot), g = id && GEAR[id];
  const alts = curBag().filter(s => GEAR[s.id] && GEAR[s.id].slot === slot);
  const altBtns = alts.map(s => `<button class="btn sm main" data-act="geq" data-id="${s.id}">${id ? '⇄' : '＋'} ${GEAR[s.id].icon} ${GEAR[s.id].name}</button>`).join('');
  if (!g) return `<div class="flex gap-3 items-start"><div class="text-4xl">${sl.icon}</div><div class="flex-1"><div class="font-bold">${sl.name} — пусто</div>
    <div class="text-white/65 text-xs my-1">${alts.length ? 'В инвентаре есть подходящее — наденьте:' : 'Нет подходящего снаряжения. Его находят в сейфах, армейских шкафах и военных ящиках сети бункеров, а ещё делают на продвинутом верстаке (вкладка «Экипировка»).'}</div>
    <div class="flex flex-wrap gap-2 mt-2">${altBtns}</div></div></div>`;
  return `<div class="flex gap-3 items-start"><div class="gdimg">${gThumbImg(id, g)}</div><div class="flex-1">
    <div class="font-bold">${g.name}<span class="text-white/40 text-xs"> · ${sl.name} · ${GEAR_CLASS_NAME[g.cls]}</span></div>
    <div class="text-white/65 text-xs my-1">${g.desc}</div><div class="gfxrow">${gearFxHTML(g)}</div>
    <div class="flex flex-wrap gap-2 mt-2"><button class="btn sm" data-act="gun" data-id="${slot}">⇩ Снять (в инвентарь)</button>${altBtns}</div>
    ${altBtns ? '<div class="text-[10px] text-white/45 mt-1.5">Кнопки справа заменят вещь в слоте — прежняя вернётся в инвентарь.</div>' : ''}</div></div>`;
}
// вещь снаряжения: класс выбирается по весам контейнера (сейфы и армейские шкафы дают классом выше), внутри класса — случайная
function rollGearId(kind) {
  const t = GEAR_LOOT[kind] || GEAR_LOOT.armyLocker;
  let r = Math.random() * t.w.reduce((a, b) => a + b, 0), cls = 1;
  for (let i = 0; i < 5; i++) { r -= t.w[i]; if (r < 0) { cls = i + 1; break; } }
  return pick(GEAR_IDS.filter(id => GEAR[id].cls === cls));
}
function stowGear(id) { if (addTo(save.carry, carryCap(), id, 1) > 0) addTo(save.hubBag, Infinity, id, 1); }
// вещи в сети: ТОЛЬКО сейфы, армейские шкафы и оружейные (военные) ящики — с небольшим шансом на каждый контейнер
function placeGear() {
  const cheap = ['scrap', 'food', 'ammo', 'wood', 'band'];
  for (const c of lv.items) {
    if (c.kind !== 'box' || c.corpse || c.refuge) continue;
    const gk = c.zone && GEAR_LOOT[c.zone] ? c.zone : c.ckind, t = GEAR_LOOT[gk]; if (!t || Math.random() > t.chance) continue;
    if (c.items.length >= c.cap) {                      // нет места — заменяем самый неважный предмет
      const k = c.items.findIndex(it => cheap.includes(it.id)); if (k < 0) continue;
      c.items.splice(k, 1);
    }
    c.items.push({ id: rollGearId(gk), n: 1 });
  }
  // Заброшенные армейские склады (зона «Склад» в сети бункеров и армейские склады на поверхности) — экипировка там есть гарантированно
  const putGear = (c, id) => { if (c.items.length >= c.cap) { const k = c.items.findIndex(it => cheap.includes(it.id)); if (k >= 0) c.items.splice(k, 1); else c.items.pop(); } c.items.push({ id, n: 1 }); };
  const maskId = () => pick(GEAR_IDS.filter(id => GEAR[id].slot === 'mask' && GEAR[id].cls >= 2 && GEAR[id].cls <= 3));
  for (const zk of ['armydepot', 'warehouse']) {
    const boxes = lv.items.filter(c => c.kind === 'box' && !c.corpse && !c.refuge && c.zone === zk && !c.locked);
    if (!boxes.length) continue;
    if (zk === 'warehouse' && Math.random() > 0.65) continue;
    if (!boxes.some(c => c.items.some(it => GEAR[it.id]))) putGear(pick(boxes), rollGearId(zk));
    if (Math.random() < (zk === 'armydepot' ? 0.5 : 0.25)) putGear(pick(boxes), maskId());
  }
}

/* ====================== ГЕНЕРАЦИЯ УРОВНЯ ====================== */
const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
function canGo(x, z, d) {
  const N = lv.N;
  if (d === 0) return z > 0 && !lv.H[z][x];
  if (d === 1) return x < N - 1 && !lv.V[z][x + 1];
  if (d === 2) return z < N - 1 && !lv.H[z + 1][x];
  return x > 0 && !lv.V[z][x];
}
const cellOf = v => clamp(Math.floor(v / CELL), 0, lv.N - 1);
function bfsDist(sx, sz) {
  const N = lv.N, dist = new Array(N * N).fill(-1); dist[sz * N + sx] = 0; const q = [[sx, sz]];
  for (let h = 0; h < q.length; h++) {
    const [x, z] = q[h];
    for (let d = 0; d < 4; d++) if (canGo(x, z, d)) {
      const nx = x + DX[d], nz = z + DZ[d];
      if (dist[nz * N + nx] < 0) { dist[nz * N + nx] = dist[z * N + x] + 1; q.push([nx, nz]); }
    }
  }
  return dist;
}
function bfsNext(sx, sz, tx, tz) {
  const N = lv.N, prev = new Int16Array(N * N).fill(-1), s = sz * N + sx; prev[s] = s;
  const q = [s];
  for (let h = 0; h < q.length; h++) {
    const c = q[h], x = c % N, z = (c / N) | 0;
    if (x === tx && z === tz) break;
    for (let d = 0; d < 4; d++) if (canGo(x, z, d)) {
      const n = (z + DZ[d]) * N + x + DX[d];
      if (prev[n] < 0) { prev[n] = c; q.push(n); }
    }
  }
  let c = tz * N + tx; if (prev[c] < 0) return null;
  while (prev[c] !== s) c = prev[c];
  return [c % N, (c / N) | 0];
}

// Полная очистка уровня: geometry + material + процедурные CanvasTexture + карты теней света.
// Общие (кэшированные) ресурсы не трогаем: заранее защищены в SHARED_RES, а всё, что повторно встретилось
// на двух уровнях подряд (кэши модулей — containers, furniture, bunkerProps…), автоматически считается общим.
const TEX_SLOTS = ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'lightMap', 'displacementMap', 'envMap', 'matcap', 'gradientMap'];
function disposeLevel() {
  if (!lvGroup) return;
  scene.remove(lvGroup);
  const geos = new Set(), mats = new Set(), texs = new Set(), curRes = new WeakSet();
  lvGroup.traverse(o => {
    if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
    if (o.geometry) geos.add(o.geometry);
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) { mats.add(m); for (const k of TEX_SLOTS) if (m[k] && m[k].isTexture) texs.add(m[k]); }
    if (o.userData && o.userData.eyeMat) mats.add(o.userData.eyeMat);
  });
  if (lv && lv.fx) {   // пулы эффектов (кровь, трассеры): их материалы/геометрии могут не висеть на мешах
    for (const g of [lv.fx.plane, lv.fx.ico, lv.fx.box]) geos.add(g);
    for (const set of Object.values(lv.fx.mat)) for (const m of Object.values(set)) mats.add(m);
    mats.add(lv.fx.tracerMat); lv.fx = null;
  }
  for (const g of geos) { if (SHARED_RES.has(g)) continue; g.dispose(); }
  for (const m of mats) {
    if (SHARED_RES.has(m) || (m.userData && m.userData.shared)) continue;
    if (prevLevelRes.has(m)) { SHARED_RES.add(m); continue; }   // переживает смену уровня → кэшированный общий материал
    curRes.add(m); m.dispose();
  }
  for (const t of texs) {
    if (!t.isCanvasTexture || SHARED_RES.has(t) || (t.userData && t.userData.shared)) continue;
    if (prevLevelRes.has(t)) { SHARED_RES.add(t); continue; }
    curRes.add(t); t.dispose();
  }
  prevLevelRes = curRes;
  lvGroup = null;
}

/* ---------- Зоны ---------- */
function assignZones(N, farI, hasVault) {
  const zone = new Array(N * N).fill('corridor');
  const pool = []; for (let i = 1; i < N * N; i++) if (i !== farI) pool.push(i);
  shuffle(pool);
  const base = ['living', 'medbay', 'canteen', 'warehouse', 'server', 'generator', 'armory', 'corridor', 'corridor'];
  const types = shuffle(base.slice());
  const k = Math.min(pool.length, Math.max(7, Math.round(N * N / 7)));
  { const ai = types.indexOf('armory'); if (ai >= k) { types[ai] = types[0]; types[0] = 'armory'; } }   // оружейная есть в каждой сети — в ней ищут чертежи
  const seeds = [];
  for (let s = 0; s < k; s++) seeds.push({ x: pool[s] % N, z: (pool[s] / N) | 0, t: s < types.length ? types[s] : pick(base), w: rand(0.85, 1.2) });
  for (let i = 0; i < N * N; i++) {
    const cx = i % N, cz = (i / N) | 0; let best = 1e9, bt = 'corridor';
    for (const s of seeds) { const d = Math.hypot(s.x - cx, s.z - cz) * s.w; if (d < best) { best = d; bt = s.t; } }
    zone[i] = bt;
  }
  zone[0] = 'airlock'; if (hasVault) zone[farI] = 'vault';   // хранилище есть не в каждой сети
  return zone;
}
function assignSurfaceZones(N, loc) {
  const zone = new Array(N * N).fill('wild');
  const pool = []; for (let i = 1; i < N * N; i++) pool.push(i);
  shuffle(pool);
  const types = loc.zones.slice(); if (Math.random() < loc.depot) types.push('armydepot'); if (loc.depot >= 1) types.push('armydepot');
  shuffle(types);
  const k = Math.min(pool.length, Math.max(7, Math.round(N * N / 6)));
  const seeds = [];
  for (let q = 0; q < k; q++) seeds.push({ x: pool[q] % N, z: (pool[q] / N) | 0, t: q < types.length ? types[q] : pick(loc.zones), w: rand(0.85, 1.2) });
  for (let i = 0; i < N * N; i++) {
    const cx = i % N, cz = (i / N) | 0; let best = 1e9, bt = 'wild';
    for (const sd of seeds) { const d = Math.hypot(sd.x - cx, sd.z - cz) * sd.w; if (d < best) { best = d; bt = sd.t; } }
    zone[i] = bt;
  }
  zone[0] = 'hatchpad';
  return zone;
}
// на поверхности «стены» — лишь препятствия (деревья, заборы, дома): большую часть перегородок убираем, чтобы местность была открытой
function openField(H, V, N, p) {
  for (let z = 1; z < N; z++) for (let x = 0; x < N; x++) if (H[z][x] && Math.random() < p) H[z][x] = false;
  for (let z = 0; z < N; z++) for (let x = 1; x < N; x++) if (V[z][x] && Math.random() < p) V[z][x] = false;
}
const zoneAt = (x, z) => lv.zone[cellOf(z) * lv.N + cellOf(x)];

/* ---------- Материалы и примитивы для реквизита ---------- */
const matCache = {};
const sm = (c, r = 0.8, m = 0.2) => matCache[`${c}_${r}_${m}`] || (matCache[`${c}_${r}_${m}`] = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
const bm = c => matCache['b' + c] || (matCache['b' + c] = new THREE.MeshBasicMaterial({ color: c }));
function mb(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
function cyl(g, rt, rb, h, mat, x, y, z) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 10), mat); m.position.set(x, y, z); g.add(m); return m; }

const PROP_SIDE_LIMIT = 1.1;
function placeProp(name, cx, cz, side) {
  const g = new THREE.Group(), info = PROPS[name](g);
  const inx = -DX[side], inz = -DZ[side], th = Math.atan2(inx, inz);
  const px = (cx + 0.5) * CELL + DX[side] * (CELL / 2 - WALL_T / 2), pz = (cz + 0.5) * CELL + DZ[side] * (CELL / 2 - WALL_T / 2);
  const range = Math.max(0, PROP_SIDE_LIMIT - info.w / 2), a = rand(-range, range);
  g.position.set(px + a * Math.cos(th), 0, pz - a * Math.sin(th)); g.rotation.y = th;
  lvGroup.add(g); lv.propSides.add((cz * lv.N + cx) * 4 + side);
  const wx = inz !== 0 ? info.w : info.d, wz = inz !== 0 ? info.d : info.w;
  const ccx = g.position.x + inx * info.d / 2, ccz = g.position.z + inz * info.d / 2;
  const pb = { minX: ccx - wx / 2, maxX: ccx + wx / 2, minZ: ccz - wz / 2, maxZ: ccz + wz / 2 };
  lv.cols.push(pb); lv.obst.push(pb);
  if (info.flap) makeGenPanel(g, info, th);
}
// Щиток генератора: у каждого генератора в сети откидная крышка — её можно открыть (обыск) и достать металлолом, батарейку или провод
function rollGenPanel() {
  const items = [], ids = Object.keys(GEN_PANEL), tot = ids.reduce((a, k) => a + GEN_PANEL[k].w, 0);
  const picks = 1 + (Math.random() < 0.6 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0);
  for (let i = 0; i < picks; i++) {
    let r = Math.random() * tot, id = ids[0];
    for (const k of ids) { r -= GEN_PANEL[k].w; if (r <= 0) { id = k; break; } }
    addTo(items, 3, id, ri(GEN_PANEL[id].n[0], GEN_PANEL[id].n[1]));
  }
  return items;
}
function makeGenPanel(g, info, th) {
  const cs = Math.cos(th), sn = Math.sin(th), L = (x, y, z) => ({ x: g.position.x + x * cs + z * sn, y, z: g.position.z - x * sn + z * cs });
  const f = info.flap; f.userData.kind = 'lid'; f.userData.max = 1.75;
  const at = L(info.px, 1.2, 1.55), lp = L(info.px, 1.25, 1.16);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
  led.position.set(lp.x, lp.y, lp.z); lvGroup.add(led);
  const c = { kind: 'box', ckind: 'genPanel', name: 'Щиток генератора', cap: 3, x: at.x, z: at.z, searched: false, items: rollGenPanel(), mesh: null, led, time: 1.1, vault: false, corpse: false,
    locked: false, keyOnly: false, pickOnly: false, doors: [f], padlock: null, openT: 0, want: 0, zone: 'generator' };
  lv.items.push(c); lv.genPanels = (lv.genPanels || 0) + 1;
}
function placeProps() {
  const N = lv.N;
  // в каждой генераторной зоне есть хотя бы один генератор (его щиток можно обыскать)
  const gcells = []; for (let i = 1; i < N * N; i++) if (lv.zone[i] === 'generator') gcells.push(i);
  shuffle(gcells);
  for (const i of gcells) {
    const sides = shuffle([0, 1, 2, 3].filter(d => !canGo(i % N, (i / N) | 0, d)));
    if (sides.length) { placeProp('generator', i % N, (i / N) | 0, sides[0]); break; }
  }
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * N + x; if (i === 0) continue;
    const zone = ZONES[lv.zone[i]];
    if (!zone.props.length || Math.random() > zone.pc) continue;
    const sides = shuffle([0, 1, 2, 3].filter(d => !canGo(x, z, d) && !lv.propSides.has(i * 4 + d)));
    const n = Math.random() < 0.4 ? 2 : 1;
    for (let s = 0; s < Math.min(n, sides.length); s++) placeProp(pick(zone.props), x, z, sides[s]);
  }
}
function placeDecor() {
  const N = lv.N;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * N + x; if (i === 0) continue;
    const zk = lv.zone[i], list = ZONE_DECOR[zk]; if (!list || !list.length) continue;
    const sides = shuffle([0, 1, 2, 3].filter(d => !canGo(x, z, d) && !lv.propSides.has(i * 4 + d)));
    let n = 0;
    for (const d of sides) {
      if (n >= 2 || Math.random() > 0.68) continue; n++;
      const g = new THREE.Group(), name = pick(list), info = WALL_DECOR[name](g, zk);
      const inx = -DX[d], inz = -DZ[d], th = Math.atan2(inx, inz);
      const px = (x + 0.5) * CELL + DX[d] * (CELL / 2 - WALL_T / 2), pz = (z + 0.5) * CELL + DZ[d] * (CELL / 2 - WALL_T / 2);
      const range = Math.max(0, (CELL - WALL_T) / 2 - info.w / 2 - 0.25), a = rand(-range, range);
      g.position.set(px + a * Math.cos(th), 0, pz - a * Math.sin(th)); g.rotation.y = th;
      lvGroup.add(g);
      { const ccx = g.position.x + inx * 0.3, ccz = g.position.z + inz * 0.3, wx = inz !== 0 ? info.w : 0.6, wz = inz !== 0 ? 0.6 : info.w; lv.avoid.push({ minX: ccx - wx / 2, maxX: ccx + wx / 2, minZ: ccz - wz / 2, maxZ: ccz + wz / 2 }); }
    }
  }
}
function buildZoneFloors() {
  const N = lv.N, by = {};
  for (let i = 0; i < N * N; i++) { const t = lv.zone[i]; if (t === 'corridor') continue; (by[t] = by[t] || []).push(i); }
  const mk = (list, y, tile, mat, local) => {
    const pos = [], uv = [], nor = [], idx = [];
    for (const i of list) {
      const x0 = (i % N) * CELL, z0 = ((i / N) | 0) * CELL, b = pos.length / 3;
      pos.push(x0, y, z0, x0 + CELL, y, z0, x0 + CELL, y, z0 + CELL, x0, y, z0 + CELL);
      const ux = local ? 0 : x0 / CELL * tile, uz = local ? 0 : z0 / CELL * tile;   // маркировка — по одной на клетку (UV 0..1), основа — бесшовная
      uv.push(ux, uz, ux + tile, uz, ux + tile, uz + tile, ux, uz + tile); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.keep = true; lvGroup.add(m);
  };
  for (const t of Object.keys(by)) {
    mk(by[t], 0.01, 2, zoneFloorMat(t));
    const mm = zoneMarkMat(t); if (mm) { const g = new THREE.Group(); mk(by[t].map(i => i), 0.016, 1, mm, true); }
  }
}

/* ---------- Лут ---------- */
function unreadNote() {
  const un = NOTES.map((_, i) => i).filter(i => i < REFUGE_NOTE_START && !save.notes.includes(i) && !lv.notePlaced.has(i));
  if (!un.length) return -1;
  const n = pick(un); lv.notePlaced.add(n); return n;
}
function lootAmt0(id, zk) {
  switch (id) {
    case 'food': return ri(1, zk === 'canteen' ? 3 : 2);
    case 'water': return ri(1, 3);
    case 'caffeine': return ri(1, 2);
    case 'scrap': return ri(1, zk === 'warehouse' || zk === 'generator' ? 5 : 3);
    case 'wood': return ri(1, zk === 'warehouse' ? 4 : 3);
    case 'ammo': return ri(2, (zk === 'armory' || zk === 'armydepot') ? 8 : 5);
    case 'band': return ri(1, 2);
    case 'ammoR': return ri(2, 5);
    case 'powder': return ri(1, (zk === 'armory' || zk === 'armydepot') ? 4 : 3);
    case 'ammoRv': return ri(2, 6);
    case 'ammoK': return ri(5, (zk === 'armory' || zk === 'armydepot') ? 20 : 12);
    case 'ammoV': return ri(4, (zk === 'armory' || zk === 'armydepot') ? 14 : 8);
    case 'shells': return ri(2, 4);
    case 'fuel': return ri(6, 15);
    case 'pick': return ri(1, 2);
    case 'cable': return ri(1, 3);
    default: return 1;
  }
}
// mult — множитель количества (сейфы богаче обычных ящиков); аптечки, батареи и отмычки в одном стаке не раздуваем
const lootAmt = (id, zk, mult = 1) => { const n = lootAmt0(id, zk); return mult > 1 && n > 1 && !['meds', 'batt', 'pick'].includes(id) ? Math.max(1, Math.round(n * mult)) : n; };
// Лут зависит от ТИПА контейнера и от ЗОНЫ, где он стоит (см. CONT_LOOT в data.ts и lootWeights в containers.ts)
function rollLootFor(kind, zk, cap) {
  const def = CONT[kind], w = lootWeights(kind, zk), ids = Object.keys(w), tot = ids.reduce((a, k) => a + w[k], 0);
  const items = [], rolls = def.rolls ? ri(def.rolls[0], def.rolls[1]) : ri(1, 2) + (Math.random() < 0.35 ? 1 : 0), mult = def.mult || 1;
  for (let i = 0; i < rolls; i++) {
    let r = Math.random() * tot, id = ids[0];
    for (const k of ids) { r -= w[k]; if (r <= 0) { id = k; break; } }
    addTo(items, cap, id, lootAmt(id, zk, mult));
  }
  if (Math.random() < (def.lock ? 0.25 : 0.16) && items.length < cap) { const nt = unreadNote(); if (nt >= 0) items.push({ id: 'note', n: 1, ref: nt }); }
  return items;
}
function rollCorpse() {
  const items = [];
  if (Math.random() < 0.55) { const id = pick(['scrap', 'scrap', 'ammo', 'food', 'band', 'batt']); addTo(items, 3, id, lootAmt(id, 'corridor')); }
  if (Math.random() < 0.22) { const id = pick(['ammo', 'band', 'scrap']); addTo(items, 3, id, lootAmt(id, 'corridor')); }
  if (Math.random() < 0.08) addTo(items, 3, 'pick', 1);
  return items;
}

/* ---------- Размещение контейнеров: только в свободных местах, лицом в комнату ---------- */
const boxHit = (a, b, pad = 0) => a.minX < b.maxX + pad && a.maxX > b.minX - pad && a.minZ < b.maxZ + pad && a.maxZ > b.minZ - pad;
const spotFree = box => !lv.obst.some(b => boxHit(box, b, 0.1)) && !lv.avoid.some(b => boxHit(box, b, 0));
// Возвращает контейнер или null, если в клетке нет свободного места у стены (тогда вызывающий пробует другую клетку)
function makeContainer(kind, cx, cz) {
  const def = CONT[kind], [W] = def.d;
  const sides = shuffle([0, 1, 2, 3].filter(d => !canGo(cx, cz, d)));
  for (const side of sides) for (let t = 0; t < 9; t++) {
    const inx = -DX[side], inz = -DZ[side], th = Math.atan2(inx, inz);
    const amax = Math.max(0, CELL / 2 - WALL_T - 0.12 - W / 2), a = rand(-amax, amax);
    const px = (cx + 0.5) * CELL + DX[side] * (CELL / 2 - WALL_T / 2), pz = (cz + 0.5) * CELL + DZ[side] * (CELL / 2 - WALL_T / 2);
    const c = makeContainerOnWall(kind, px, pz, side, a, true);
    if (c) return c;
  }
  return null;
}
// Контейнер у стены: (px, pz) — точка на внутренней поверхности стены, side — сторона света стены (0 север, 1 восток, 2 юг, 3 запад), a — смещение вдоль стены
function makeContainerOnWall(kind, px, pz, side, a, check) {
  const def = CONT[kind], [W, H, D] = def.d;
  const inx = -DX[side], inz = -DZ[side], th = Math.atan2(inx, inz);
  const gx = px + a * Math.cos(th) + inx * 0.04, gz = pz - a * Math.sin(th) + inz * 0.04;
  const ccx = gx + inx * D / 2, ccz = gz + inz * D / 2, along = inz !== 0;
  const box = { minX: ccx - (along ? W : D) / 2, maxX: ccx + (along ? W : D) / 2, minZ: ccz - (along ? D : W) / 2, maxZ: ccz + (along ? D : W) / 2 };
  if (check) {
    // перед дверцей должен оставаться проход (~0.9 м)
    const fx = gx + inx * (D + 0.5), fz = gz + inz * (D + 0.5);
    const acc = { minX: fx - (along ? W : 0.9) / 2, maxX: fx + (along ? W : 0.9) / 2, minZ: fz - (along ? 0.9 : W) / 2, maxZ: fz + (along ? 0.9 : W) / 2 };
    if (!spotFree(box) || !spotFree(acc)) return null;
  }
  const model = buildContainerModel(kind), grp = model.group;
  grp.position.set(gx, 0, gz); grp.rotation.y = th; lvGroup.add(grp);
  const col = { minX: box.minX - 0.03, maxX: box.maxX + 0.03, minZ: box.minZ - 0.03, maxZ: box.maxZ + 0.03 };
  lv.cols.push(col); lv.obst.push(col);
  // индикатор над контейнером (свой материал — не склеивается)
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
  led.position.set(gx + inx * D / 2, H + 0.1, gz + inz * D / 2); lvGroup.add(led);
  return { kind: 'box', ckind: kind, name: def.name, cap: def.cap, x: ccx, z: ccz, searched: false, items: [], mesh: null, led, time: def.time, vault: false, corpse: false,
    locked: !!def.lock, keyOnly: !!(def.lock && def.lock.keyOnly), pickOnly: !!(def.lock && def.lock.pickOnly), doors: model.doors, padlock: model.padlock, openT: 0, want: 0 };
}
function updateLed(c) {
  if (!c.led) return;
  const col = c.searched ? (c.items.length ? 0x35c26a : 0x222222) : c.locked ? 0xff2a2a : c.corpse ? 0xffcc40 : 0xff7a1a;
  c.led.material.color.setHex(col); if (!c.searched) c.led.material.color.multiplyScalar(2);   // светодиод контейнера/тела светится (Bloom)
}
// плавное открывание дверец сейфов и армейских шкафов
function animDoors(dt) {
  for (const c of lv.items) if (c.doors && c.want && c.openT < 1) { c.openT = Math.min(1, c.openT + dt * 1.5); setDoorOpen(c, 1 - Math.pow(1 - c.openT, 3)); }
  // инвентарь контейнера открывается через мгновение — чтобы успеть увидеть, как он открывается
  if (pendingOpen) {
    const pc = pendingOpen;
    if (state !== 'sortie' || invOpen) pendingOpen = null;
    else if (!$('scr-lock').classList.contains('off')) { /* пауза — ждём */ }
    else if (Math.hypot(player.x - pc.c.x, player.z - pc.c.z) > 3.2) pendingOpen = null;
    else { pc.t -= dt; if (pc.t <= 0) { pendingOpen = null; silentOpen = true; openInventory(pc.c); silentOpen = false; } }
  }
}
// начать открывание контейнера: анимация (дверцы / крышка / ящики) + отложенное открытие окна обыска
let pendingOpen = null;
function openContainerAnimated(c) {
  c.want = 1;
  if (c.doors) { pendingOpen = { c, t: 0.55 }; sfx.open(); return; }
  openInventory(c);
}
function makeCorpse(m) {
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffcc40 }));
  led.material.color.multiplyScalar(2);   // маркер светится (Bloom)
  const cx = m.rag ? m.rag.center.x : m.x, cz = m.rag ? m.rag.center.z : m.z;
  led.position.set(cx, m.rag ? Math.max(0.3, m.rag.center.y + 0.25) : 0.45, cz); lvGroup.add(led);
  const c = { kind: 'box', ckind: 'corpse', name: 'Тело: ' + m.cfg.name, cap: 3, x: cx, z: cz, searched: false, items: rollCorpse(), mesh: null, led, time: 1.0, vault: false, corpse: true };
  lv.items.push(c); m.corpse = c;
}
// маркер лута и точка обыска следуют за реальным положением таза/груди падающего тела
function syncCorpse(m) {
  const c = m.corpse, r = m.rag; if (!c || !r) return;
  c.x = r.center.x; c.z = r.center.z;
  c.led.position.set(c.x, Math.max(0.22, r.center.y + 0.25), c.z);
}
function startRagdoll(m, imp) {
  try {
    unflinch(m); m.fl = null;
    const rag = createRagdoll(m, imp || { dx: 0, dy: 0, dz: 0, power: 0 }, lv.cols);
    if (!rag) return;
    rag.onSleep = r => { m.x = r.center.x; m.z = r.center.z; syncCorpse(m); addDecal(m.x, m.z, m.cfg.scale < 1 ? 0.9 : 1.7); };   // лужа под лежащим телом
    m.rag = rag;
  } catch (e) { console.warn('ragdoll:', e); m.rag = null; }
}

function rollNetSize() {
  const ks = Object.keys(NET_SIZES); let r = Math.random() * ks.reduce((a, k) => a + NET_SIZES[k].w, 0);
  for (const k of ks) { r -= NET_SIZES[k].w; if (r <= 0) return k; }
  return 'medium';
}
function buildLevel(surf = null) {
  disposeLevel();
  lvGroup = new THREE.Group(); scene.add(lvGroup);
  // каждая вылазка — новая сеть бункеров другого размера: малая, средняя или большая
  const sizeKey = surf ? 'surface' : rollNetSize(), NS = surf ? { n: surf.n, mon: surf.mon, name: surf.name } : NET_SIZES[sizeKey], N = pick(NS.n);
  const H = Array.from({ length: N + 1 }, () => Array(N).fill(true));
  const V = Array.from({ length: N }, () => Array(N + 1).fill(true));
  const vis = Array.from({ length: N }, () => Array(N).fill(false));
  const st = [[0, 0]]; vis[0][0] = true;
  while (st.length) {
    const [x, z] = st[st.length - 1], nb = [];
    if (x > 0 && !vis[z][x - 1]) nb.push([x - 1, z]);
    if (x < N - 1 && !vis[z][x + 1]) nb.push([x + 1, z]);
    if (z > 0 && !vis[z - 1][x]) nb.push([x, z - 1]);
    if (z < N - 1 && !vis[z + 1][x]) nb.push([x, z + 1]);
    if (!nb.length) { st.pop(); continue; }
    const [nx, nz] = pick(nb);
    if (nx < x) V[z][x] = false; else if (nx > x) V[z][x + 1] = false; else if (nz < z) H[z][x] = false; else H[z + 1][x] = false;
    vis[nz][nx] = true; st.push([nx, nz]);
  }
  for (let i = 0; i < N * N * 0.3; i++) {
    if (Math.random() < 0.5) H[ri(1, N - 1)][ri(0, N - 1)] = false; else V[ri(0, N - 1)][ri(1, N - 1)] = false;
  }
  for (let i = 0; i < Math.floor(N / 2); i++) {
    const w = ri(2, 3), h = ri(2, 3), x = ri(0, N - w), z = ri(0, N - h);
    if (x === 0 && z === 0) continue;
    for (let dz = 0; dz < h; dz++) for (let dx = 1; dx < w; dx++) V[z + dz][x + dx] = false;
    for (let dz = 1; dz < h; dz++) for (let dx = 0; dx < w; dx++) H[z + dz][x + dx] = false;
  }
  if (surf) openField(H, V, N, surf.open);

  lv = { N, sizeKey, H, V, walls: [], cols: [], items: [], monsters: [], lamps: [], pool: [], propSides: new Set(), parts: [], zone: [], curZone: '', projs: [], flames: [], notePlaced: new Set(), obst: [], avoid: [], lockedTotal: 0, exp: Array.from({ length: N }, () => Array(N).fill(false)), time: 0, spawnT: 75, ambT: 12, vx: 0, vz: 0 };

  lv.surf = surf;
  const dist = bfsDist(0, 0);
  let far = 0, farI = 1;
  dist.forEach((d, i) => { if (d > far) { far = d; farI = i; } });
  // «Хранилище» — самая дальняя зона — появляется не всегда, а лишь с шансом VAULT_CHANCE; иначе это обычная зона
  const hasVault = !surf && Math.random() < VAULT_CHANCE, vaultI = hasVault ? farI : -1;
  lv.vx = farI % N; lv.vz = Math.floor(farI / N); lv.vaultI = vaultI;
  lv.zone = surf ? assignSurfaceZones(N, surf) : assignZones(N, farI, hasVault);

  // Стены
  const wg = new Geo(), trim = new Geo(), signs = [];
  const addBoxWall = (x0, x1, z0, z1) => {
    const wh = surf ? surf.wallH : WALL_H;
    wg.box((x0 + x1) / 2, wh / 2, (z0 + z1) / 2, x1 - x0, wh, z1 - z0, surf ? 1 / 4 : 1 / 3.3, surf ? 1 / 3 : 1 / WALL_H);
    const b = { minX: x0, maxX: x1, minZ: z0, maxZ: z1 };
    lv.walls.push(b); lv.cols.push(b);
  };
  for (let z = 0; z <= N; z++) for (let x = 0; x < N; x++) if (H[z][x]) addBoxWall(x * CELL - WALL_T / 2, (x + 1) * CELL + WALL_T / 2, z * CELL - WALL_T / 2, z * CELL + WALL_T / 2);
  for (let z = 0; z < N; z++) for (let x = 0; x <= N; x++) if (V[z][x]) addBoxWall(x * CELL - WALL_T / 2, x * CELL + WALL_T / 2, z * CELL - WALL_T / 2, (z + 1) * CELL + WALL_T / 2);

  // Гермопроёмы между зонами: стойки, перемычка, жёлтая окантовка, табличка
  const T = WALL_T, PW = 1.6, LH = 0.7, zn = (x, z) => lv.zone[z * N + x];
  for (let z = 1; z < N; z++) for (let x = 0; x < N; x++) {
    if (H[z][x]) continue;
    const a = zn(x, z - 1), b = zn(x, z); if (surf || a === b) continue;
    const x0 = x * CELL, x1 = x0 + CELL, zc = z * CELL, mx = (x0 + x1) / 2;
    addBoxWall(x0 - T / 2, x0 + PW, zc - T / 2, zc + T / 2); addBoxWall(x1 - PW, x1 + T / 2, zc - T / 2, zc + T / 2);
    wg.box(mx, WALL_H - LH / 2, zc, CELL - 2 * PW, LH, T, 1 / 3.3, 1 / WALL_H, (WALL_H - LH) / WALL_H);
    trim.box(mx, WALL_H - LH - 0.03, zc, CELL - 2 * PW, 0.06, T + 0.08, 0.8, 1 / 0.06);
    signs.push({ x: mx, z: zc + T / 2 + 0.012, ry: 0, t: a }); signs.push({ x: mx, z: zc - T / 2 - 0.012, ry: Math.PI, t: b });
  }
  for (let z = 0; z < N; z++) for (let x = 1; x < N; x++) {
    if (V[z][x]) continue;
    const a = zn(x - 1, z), b = zn(x, z); if (surf || a === b) continue;
    const xc = x * CELL, z0 = z * CELL, z1 = z0 + CELL, mz = (z0 + z1) / 2;
    addBoxWall(xc - T / 2, xc + T / 2, z0 - T / 2, z0 + PW); addBoxWall(xc - T / 2, xc + T / 2, z1 - PW, z1 + T / 2);
    wg.box(xc, WALL_H - LH / 2, mz, T, LH, CELL - 2 * PW, 1 / 3.3, 1 / WALL_H, (WALL_H - LH) / WALL_H);
    trim.box(xc, WALL_H - LH - 0.03, mz, T + 0.08, 0.06, CELL - 2 * PW, 0.8, 1 / 0.06);
    signs.push({ x: xc + T / 2 + 0.012, z: mz, ry: Math.PI / 2, t: a }); signs.push({ x: xc - T / 2 - 0.012, z: mz, ry: -Math.PI / 2, t: b });
  }
  const wallMesh = new THREE.Mesh(wg.build(), surf ? surfaceWallMat(surf) : wallMat); wallMesh.userData.keep = true; wallMesh.castShadow = wallMesh.receiveShadow = true; lvGroup.add(wallMesh);
  if (!surf) { const trimMesh = new THREE.Mesh(trim.build(), trimMat); trimMesh.userData.keep = true; trimMesh.receiveShadow = true; lvGroup.add(trimMesh); }
  for (const s of signs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), zoneSignMat(s.t));
    m.position.set(s.x, WALL_H - LH / 2, s.z); m.rotation.y = s.ry; lvGroup.add(m);
  }

  if (surf && surf.wall === 'forest') addCanopies(lvGroup, lv.walls, surf);
  // Пол и потолок
  const S = N * CELL;
  const fl = surf ? surfaceGroundMesh(surf, S) : new THREE.Mesh(new THREE.PlaneGeometry(S, S), corridorFloorMat(S));
  fl.receiveShadow = true; fl.userData.keep = true;
  fl.rotation.x = -Math.PI / 2; fl.position.set(S / 2, 0, S / 2); lvGroup.add(fl);
  if (!surf) {
  const ct = ceilTex.clone(); ct.needsUpdate = true; ct.repeat.set(S / 4, S / 4);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95 }));
  cl.userData.keep = true;
  cl.rotation.x = Math.PI / 2; cl.position.set(S / 2, WALL_H, S / 2); lvGroup.add(cl);
  buildZoneFloors();
  addFloorDetails(lvGroup, lv, CELL);
  // потолочные балки
  const ribs = new Geo();
  for (let i = 0; i <= N; i++) { ribs.box(S / 2, WALL_H - 0.12, i * CELL, S, 0.24, 0.32); ribs.box(i * CELL, WALL_H - 0.12, S / 2, 0.32, 0.24, S); }
  { const rm = new THREE.Mesh(ribs.build(), ribMat); rm.userData.keep = true; rm.castShadow = true; rm.receiveShadow = true; lvGroup.add(rm); }
  }

  lv.pool = [];
  if (!surf) {
  // Светильники: плафон есть в каждой клетке, горит лишь часть. Настоящий свет выдаётся пулом ближайших ламп.
  const cellsIdx = [];
  for (let i = 1; i < N * N; i++) if (i !== vaultI) cellsIdx.push(i);
  shuffle(cellsIdx);
  const nLit = Math.max(8, Math.round(N * N * 0.3));
  const litArr = cellsIdx.slice(0, nLit - (hasVault ? 1 : 0)); if (hasVault) litArr.push(farI);
  const lit = new Set(litArr);
  for (let i = 1; i < N * N; i++) {
    const cx = (i % N + 0.5) * CELL, cz = (Math.floor(i / N) + 0.5) * CELL, zk = lv.zone[i];
    if (lit.has(i)) {
      const red = litArr.indexOf(i) < 3, lc = red ? 0xff2a18 : ZONES[zk].lamp, bad = !red && i !== vaultI && Math.random() < 0.4;
      const fx = addFixture(lvGroup, zk, red, cx, cz, WALL_H, red ? 0xff3a22 : lc, bad ? 'bad' : 'lit');
      if (fx.mesh && fx.mesh.material && fx.mesh.material.isMeshBasicMaterial) {   // плафон светится ярче порога Bloom (материал — свой, общий кэш не трогаем)
        const own = bad ? fx.mesh.material : fx.mesh.material.clone(); fx.mesh.material = own; own.color.multiplyScalar(LAMP_GLOW);
      }
      lv.lamps.push({ x: cx, z: cz, y: fx.y, color: lc, base: red ? 30 : (i === vaultI ? 42 : 38), red, bad, ph: rand(0, 6), mesh: fx.mesh });
    } else addFixture(lvGroup, zk, false, cx, cz, WALL_H, 0, 'dead');
  }
  addFixture(lvGroup, 'corridor', false, CELL / 2, CELL / 2, WALL_H, 0xc8ffd8, 'lit');
  lv.pool = [];
  for (let k = 0; k < 8; k++) { const L = new THREE.PointLight(0xffffff, 0, 15, 2); L.position.set(0, WALL_H - 0.5, 0); lvGroup.add(L); lv.pool.push({ L, lamp: null, f: 0 }); }
  }
  if (surf) {
    lvGroup.add(new THREE.HemisphereLight(surf.hemi[0], surf.hemi[1], surf.hemi[2]));
    const sun = new THREE.DirectionalLight(0x9fb0c0, 0.4); sun.position.set(S * 0.3, 40, S * 0.2); lvGroup.add(sun);
  } else lvGroup.add(new THREE.HemisphereLight(0xcfe0f0, 0x3a2e24, 0.55));
  lv.dust = createDust(lvGroup);
  // Шлюз убежища (в стиле самого убежища)
  lv.door = surf ? buildSurfaceHatch(lvGroup, 1.8, CELL / 2) : buildAirlockDoor(lvGroup, CELL, WALL_T);
  lv.items.push({ kind: 'door', x: surf ? 1.8 : 1.2, z: CELL / 2, time: 0.7 });
  // Цветные полосы зон, потолочные короба
  if (!surf) { wallStripes(lvGroup, lv, CELL, WALL_T); ceilingDecor(lvGroup, lv, CELL, WALL_H); }

  // Трубы и мусор
  for (let i = 0; i < (surf ? 0 : N * 2); i++) {
    const cx = ri(0, N - 1), cz = ri(0, N - 1), alongX = Math.random() < 0.5;
    const big = lv.zone[cz * N + cx] === 'generator';
    const m = new THREE.Mesh(new THREE.CylinderGeometry(big ? 0.2 : 0.11, big ? 0.2 : 0.11, CELL, 8), big ? sm(0x6a2a1c, .7, .5) : pipeMat);
    m.position.set((cx + 0.5) * CELL + (alongX ? 0 : rand(-2.4, 2.4)), WALL_H - 0.5, (cz + 0.5) * CELL + (alongX ? rand(-2.4, 2.4) : 0));
    if (alongX) m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2;
    lvGroup.add(m);
  }
  for (let i = 0; i < (surf ? 0 : N * 2); i++) addDecal(rand(1, S - 1), rand(1, S - 1), rand(1.2, 3));

  // Реквизит и настенный декор по зонам
  placeProps();
  placeDecor();

  // Контейнеры (у каждого — собственный инвентарь). Лут зависит от типа контейнера и зоны.
  const free = [];
  for (let i = 1; i < N * N; i++) if (i !== vaultI) free.push(i);
  shuffle(free);
  const nBoxes = Math.min(free.length, 10 + Math.floor(N * 1.5));
  const normal = [];
  const fill = (c, zk) => { c.zone = zk; c.items = rollLootFor(c.ckind, zk, c.cap); return c; };
  for (let k = 0; k < nBoxes; k++) {
    const i = free[k], zk = lv.zone[i];
    const c = makeContainer(pick(ZONES[zk].cont), i % N, Math.floor(i / N));
    if (!c) continue;
    fill(c, zk);
    // деревянные ящики — главный источник древесины
    if (c.ckind === 'crate' && !c.items.some(it => it.id === 'wood') && Math.random() < 0.6) {
      if (c.items.length >= c.cap) c.items = c.items.filter(it => it.id !== 'note').slice(0, c.cap - 1);
      addTo(c.items, c.cap, 'wood', ri(2, 4));
    }
    if (!c.locked && Math.random() < 0.1) c.items = [];
    lv.items.push(c); normal.push({ c, i });
  }
  // Запертые контейнеры.
  //  • Армейские шкафы — только отмычкой (карта доступа не подходит).
  //  • Сейфов в сети ровно SAFE_COUNT (случайных типов), открываются ТОЛЬКО картой доступа — отмычкой нельзя.
  //  • «Хранилище» есть не всегда; если оно есть — сейф попадает туда с шансом заметно выше, чем в любую обычную зону.
  const weightedCells = kind => {
    const wz = LOCK_ZONES[kind], arr = [];
    for (let i = 1; i < N * N; i++) { const w = wz[lv.zone[i]] || 0; if (w > 0 && i !== vaultI) arr.push({ i, k: -Math.log(Math.random()) / w }); }
    return arr.sort((a, b) => a.k - b.k).map(o => o.i);
  };
  const putLocked = (kind, cells) => {
    for (const i of cells) { const c = makeContainer(kind, i % N, Math.floor(i / N)); if (c) { fill(c, lv.zone[i]); lv.items.push(c); lv.lockedTotal++; return c; } }
    return null;
  };
  const wPick = w => { const ks = Object.keys(w); let r = Math.random() * ks.reduce((a, k) => a + w[k], 0); for (const k of ks) { r -= w[k]; if (r <= 0) return k; } return ks[0]; };
  const nA = 2 + (Math.random() < 0.5 ? 1 : 0);
  for (let k = 0; k < nA; k++) putLocked('armyLocker', weightedCells('armyLocker'));
  lv.safes = []; lv.vaultSafes = 0;
  for (let k = 0; k < SAFE_COUNT; k++) {
    let c = null;
    if (hasVault && Math.random() < VAULT_SAFE_CHANCE[Math.min(k, VAULT_SAFE_CHANCE.length - 1)]) {
      c = putLocked(wPick(VAULT_SAFE_TYPE_W), [vaultI]);
      if (c) { c.inVault = true; lv.vaultSafes++; }
    }
    if (!c) { const kind = wPick(SAFE_TYPE_W); c = putLocked(kind, weightedCells(kind)); }
    if (c) lv.safes.push(c);
  }
  // по одной карте доступа на каждый сейф — в разных обычных контейнерах, не у самого шлюза
  {
    const ok = normal.filter(o => !o.c.locked && o.c.items.length < 99);
    const far35 = ok.filter(o => dist[o.i] > far * 0.35);
    const pool = shuffle((far35.length >= lv.safes.length ? far35 : ok).slice());
    for (let k = 0; k < lv.safes.length && k < pool.length; k++) {
      const c = pool[k].c;
      c.items.unshift({ id: 'key', n: 1 }); if (c.items.length > c.cap) c.items.length = c.cap;
    }
  }
  // армейские шкафы, заранее выпавшие из обычных списков зон, тоже считаются
  lv.lockedTotal += normal.filter(o => o.c.locked).length;
  // Чертежи оружия лежат ТОЛЬКО в оружейных ящиках и армейских шкафах, пока их не принесли в убежище
  lv.bpPlaced = [];
  for (const wid of Object.keys(BLUEPRINTS)) {
    const B = BLUEPRINTS[wid];
    if (save.blueprints[wid] || Math.random() >= B.chance) continue;
    const boxes = lv.items.filter(c => c.kind === 'box' && (c.ckind === 'weapon' || c.ckind === 'armyLocker') && !c.items.some(it => it.id === 'key' || BP_ITEMS.includes(it.id)));
    const tgt = pick(boxes);
    if (!tgt) continue;
    tgt.items = tgt.items.filter(it => it.id !== 'note');
    tgt.items.unshift({ id: B.item, n: 1 });
    if (tgt.items.length > tgt.cap) tgt.items.length = tgt.cap;
    lv.bpPlaced.push(wid);
  }
  // Чертёж продвинутого верстака — ТОЛЬКО в армейском шкафу; промышленные схемы — ТОЛЬКО в сейфах
  lv.advBpPlaced = false; lv.schemPlaced = 0;
  if (!save.advBench) {
    if (!save.advBp && Math.random() < ADV_BENCH.chance) {
      const lockers = lv.items.filter(c => c.kind === 'box' && c.ckind === 'armyLocker');
      const tgt = pick(lockers.filter(c => !c.items.some(it => it.id === 'key' || KEEP_ITEMS.includes(it.id)))) || pick(lockers);
      if (tgt) {
        tgt.items = tgt.items.filter(it => it.id !== 'note');
        tgt.items.unshift({ id: 'bpAdv', n: 1 });
        if (tgt.items.length > tgt.cap) tgt.items.length = tgt.cap;
        lv.advBpPlaced = true;
      }
    }
    if (save.schemes < ADV_BENCH.schemes) {
      for (const c of lv.safes) {
        const sd = SCHEM_DROP[c.ckind]; if (!sd || Math.random() >= sd.p) continue;
        const n = ri(sd.n[0], sd.n[1]);
        c.items = c.items.filter(it => it.id !== 'note');
        c.items.unshift({ id: 'schem', n });
        if (c.items.length > c.cap) c.items.length = c.cap;
        lv.schemPlaced += n;
      }
    }
  }
  for (const c of lv.items) if (c.kind === 'box') updateLed(c);

  // Мусор на полу — только там, где он не врезается в реквизит и контейнеры
  {
    const deb = new Geo();
    for (let i = 0; i < N * N * 2; i++) {
      const sz = rand(0.2, 0.55), dz = sz * rand(0.6, 1.3), x = rand(1, S - 1), z = rand(1, S - 1);
      const bb = { minX: x - sz / 2, maxX: x + sz / 2, minZ: z - dz / 2, maxZ: z + dz / 2 };
      if (lv.obst.some(b => boxHit(bb, b, 0.15)) || lv.avoid.some(b => boxHit(bb, b, 0.15))) continue;
      deb.box(x, sz / 2, z, sz, sz, dz, 0.5);
    }
    const dm = new THREE.Mesh(deb.build(), debrisMat); dm.userData.keep = true; dm.castShadow = dm.receiveShadow = true; lvGroup.add(dm);
  }

  // Снаряжение в шкафчиках, а в больших сетях иногда — дверь в убежище другого выжившего
  placeGear();
  lv.refuge = null; lv.shop = null; lv.depot = null; lv.fixes = [];
  // координаты, пойманные на военной радиостанции: гарантированное убежище / армейский склад в указанном квадрате
  const rfx = ensureRadio(save).fixes.filter(f => !f.done);
  const fxRefuge = rfx.find(f => f.type === 'refuge'), fxDepot = rfx.find(f => f.type === 'depot');
  if (surf) { /* на поверхности нет убежищ и лавок */ }
  else if (fxRefuge) buildRefuge(dist, far, vaultI, { fix: fxRefuge });
  else if (N >= REFUGE_MIN_N && Math.random() < REFUGE_CHANCE) buildRefuge(dist, far, vaultI);
  if (fxDepot && !surf) buildRefuge(dist, far, vaultI, { fix: fxDepot, depot: true, rz0: 42 });
  if (!surf && N >= SHOP_MIN_N && Math.random() < SHOP_CHANCE) buildShopRoom(dist, far, vaultI);

  // Склеиваем статику в крупные меши (быстрее рендер, особенно с тенями)
  bakeStatic(lvGroup, CELL * 3);

  // Монстры
  const mcount = surf ? clamp(Math.round((3 + Math.floor(save.day * 0.5)) * NS.mon + Math.floor(N / 4)), surf.monMin, surf.monMax) : clamp(Math.round((3 + Math.floor(save.day * 0.8)) * NS.mon + Math.floor(N / 4)), 3, 12);
  const spawnCells = [];
  for (let i = 1; i < N * N; i++) if (dist[i] >= 4) spawnCells.push(i);
  if (spawnCells.length < mcount) for (let i = 1; i < N * N; i++) if (dist[i] === 3) spawnCells.push(i);
  for (let k = 0; k < mcount && spawnCells.length; k++) {
    const i = spawnCells.splice(Math.floor(Math.random() * spawnCells.length), 1)[0];
    spawnGroup(surf ? pickSurfType(surf) : pickType(), (i % N + 0.5) * CELL + rand(-1.5, 1.5), (Math.floor(i / N) + 0.5) * CELL + rand(-1.5, 1.5));
  }
  // Коридорный — с 6-й вылазки; на карте он всегда один и появляется в дальней части сети
  if (!surf && corridorOn() && !lv.monsters.some(m => m.type === 'corridor' && !m.dead)) {
    let far = [];
    for (let i = 1; i < N * N; i++) if (dist[i] >= 3) far.push(i);
    far.sort((a, b) => dist[b] - dist[a]);
    far = far.slice(0, Math.max(3, Math.floor(far.length * 0.2)));
    const i = far[Math.floor(Math.random() * far.length)];
    if (i !== undefined) spawnMonster('corridor', (i % N + 0.5) * CELL, (Math.floor(i / N) + 0.5) * CELL);
  }
}
/* ====================== ЗАБРОШЕННОЕ УБЕЖИЩЕ ДРУГОГО ВЫЖИВШЕГО ======================
   В средней и большой сети иногда есть тяжёлая дверь в стене коридора. За ней — отдельная комната (за пределами сетки),
   где когда-то жил другой выживший. Внутри Бывшие не ходят (пока вы там, сеть замирает), а запасы разнообразнее обычных. */
const REF = { W: 9, D: 6.4, H: 3.0 };
let refWallMatC = null;
const refWallMat = () => refWallMatC || (refWallMatC = new THREE.MeshStandardMaterial({ map: wallTex, color: 0xd6c4a0, roughness: 0.92, metalness: 0.02 }));
// запасы убежища: щедрее обычных ящиков, под «тему» контейнера
function rollRefugeLoot(kind, cap, boost = 1) {
  const base = CONT_LOOT[kind] || {}, ids = Object.keys(base), tot = ids.reduce((a, k) => a + base[k], 0), items = [];
  const rolls = ri(3, Math.max(3, Math.min(cap, 5)));
  for (let i = 0; i < rolls; i++) {
    let r = Math.random() * tot, id = ids[0];
    for (const k of ids) { r -= base[k]; if (r <= 0) { id = k; break; } }
    addTo(items, cap, id, Math.max(1, Math.round(lootAmt0(id, 'warehouse') * 1.5 * boost)));
  }
  return items;
}
function refugeNote() {
  const un = NOTES.map((_, i) => i).filter(i => i >= REFUGE_NOTE_START && !save.notes.includes(i));
  return un.length ? pick(un) : -1;
}
function placePropAt(builder, side, px, pz) {
  const g = new THREE.Group(), info = typeof builder === 'function' ? builder(g) : PROPS[builder](g);
  const inx = -DX[side], inz = -DZ[side], th = Math.atan2(inx, inz);
  g.position.set(px, 0, pz); g.rotation.y = th; lvGroup.add(g);
  const wx = inz !== 0 ? info.w : info.d, wz = inz !== 0 ? info.d : info.w;
  const ccx = px + inx * info.d / 2, ccz = pz + inz * info.d / 2;
  const pb = { minX: ccx - wx / 2, maxX: ccx + wx / 2, minZ: ccz - wz / 2, maxZ: ccz + wz / 2 };
  lv.cols.push(pb); lv.obst.push(pb);
  return info;
}
function buildRefuge(dist, far, vaultI, opts = {}) {
  const N = lv.N, S = N * CELL, fix = opts.fix, depot = !!opts.depot;
  // 1) дверь в стене коридора: далеко от шлюза, на свободном участке стены (по радио-координатам — в нужном квадрате 5×5)
  const cand = [];
  for (let i = 1; i < N * N; i++) if (i !== vaultI && (fix || dist[i] >= far * 0.3)) cand.push(i);
  shuffle(cand);
  const sqOf = i => [Math.floor((i % N) * 5 / N), Math.floor(((i / N) | 0) * 5 / N)];
  if (fix) {   // сначала клетки нужного квадрата, затем ближайшие к нему
    const ccx = (fix.sx + 0.5) * N / 5 - 0.5, ccz = (fix.sz + 0.5) * N / 5 - 0.5;
    const key = i => { const q = sqOf(i); return (q[0] === fix.sx && q[1] === fix.sz) ? -1 : Math.hypot((i % N) - ccx, ((i / N) | 0) - ccz); };
    cand.sort((a, b) => key(a) - key(b));
  }
  let spot = null;
  outer: for (const i of cand) {
    const cx = i % N, cz = (i / N) | 0;
    for (const side of shuffle([0, 1, 2, 3].filter(d => !canGo(cx, cz, d) && !lv.propSides.has(i * 4 + d)))) {
      const inx = -DX[side], inz = -DZ[side], th = Math.atan2(inx, inz), along = inz !== 0;
      const px = (cx + 0.5) * CELL + DX[side] * (CELL / 2 - WALL_T / 2), pz = (cz + 0.5) * CELL + DZ[side] * (CELL / 2 - WALL_T / 2);
      for (let t = 0; t < (fix ? 18 : 8); t++) {
        const a = rand(-1.4, 1.4), gx = px + a * Math.cos(th), gz = pz - a * Math.sin(th);
        const ccx = gx + inx * 0.25, ccz = gz + inz * 0.25, fx = gx + inx * 1.0, fz = gz + inz * 1.0;
        const box = { minX: ccx - (along ? 1.8 : 0.5) / 2, maxX: ccx + (along ? 1.8 : 0.5) / 2, minZ: ccz - (along ? 0.5 : 1.8) / 2, maxZ: ccz + (along ? 0.5 : 1.8) / 2 };
        const acc = { minX: fx - (along ? 1.8 : 1.4) / 2, maxX: fx + (along ? 1.8 : 1.4) / 2, minZ: fz - (along ? 1.4 : 1.8) / 2, maxZ: fz + (along ? 1.4 : 1.8) / 2 };
        if (spotFree(box) && spotFree(acc)) { spot = { cx, cz, side, inx, inz, th, gx, gz, box }; break outer; }
      }
    }
  }
  if (!spot) return;
  const door = buildSurvivorDoor(), dg = door.group;
  dg.position.set(spot.gx, 0, spot.gz); dg.rotation.y = spot.th; lvGroup.add(dg);
  lv.avoid.push(spot.box);
  lv.lamps.push({ x: spot.gx + spot.inx * 0.7, z: spot.gz + spot.inz * 0.7, y: 2.3, color: 0xffa040, base: 8, red: false, bad: false, ph: rand(0, 6), mesh: dg.userData.bulb });
  const doorItem = { kind: 'rdoor', x: spot.gx + spot.inx * 0.9, z: spot.gz + spot.inz * 0.9, time: 1.0, name: 'Дверь' };
  lv.items.push(doorItem);
  if (depot) {   // армейский склад: на двери кодовый замок
    doorItem.codeLock = fix;
    const kp = new THREE.Group(); kp.position.set(-1.0, 1.28, 0.1); dg.add(kp);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.07), new THREE.MeshStandardMaterial({ color: 0x20262a, roughness: 0.5, metalness: 0.6 })); kp.add(kb);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.012), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); led.position.set(0, 0.125, 0.04); led.userData.keep = true; kp.add(led);
    const kmat = new THREE.MeshBasicMaterial({ color: 0x7c8a82 });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.012), kmat); k.position.set(-0.058 + c * 0.058, 0.07 - r * 0.052, 0.04); kp.add(k); }
    doorItem.led = led;
    lv.lamps.push({ x: spot.gx + spot.inx * 0.5 - spot.inz * 0.2, z: spot.gz + spot.inz * 0.5 + spot.inx * 0.2, y: 1.5, color: 0xff4030, base: 2.5, red: true, bad: false, ph: rand(0, 6), mesh: null });
  }

  // 2) комната: за пределами сетки (там нет ничего другого)
  const { W, D, H } = REF, rx0 = S + 24, rz0 = opts.rz0 || 6;
  const wg = new Geo();
  const addW = (x0, x1, z0, z1) => { wg.box((x0 + x1) / 2, H / 2, (z0 + z1) / 2, x1 - x0, H, z1 - z0, 1 / 3.3, 1 / H); const b = { minX: x0, maxX: x1, minZ: z0, maxZ: z1 }; lv.walls.push(b); lv.cols.push(b); };
  addW(rx0 - 0.5, rx0 + W + 0.5, rz0 - 0.5, rz0); addW(rx0 - 0.5, rx0 + W + 0.5, rz0 + D, rz0 + D + 0.5);
  addW(rx0 - 0.5, rx0, rz0, rz0 + D); addW(rx0 + W, rx0 + W + 0.5, rz0, rz0 + D);
  const wm = new THREE.Mesh(wg.build(), refWallMat()); wm.userData.keep = true; wm.castShadow = wm.receiveShadow = true; lvGroup.add(wm);
  const ft = TEX.darkWood.clone(); ft.needsUpdate = true; ft.repeat.set(W / 1.6, D / 1.6);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.85 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(rx0 + W / 2, 0.005, rz0 + D / 2); fl.receiveShadow = true; fl.userData.keep = true; lvGroup.add(fl);
  const ct = ceilTex.clone(); ct.needsUpdate = true; ct.repeat.set(W / 4, D / 4);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95 }));
  cl.rotation.x = Math.PI / 2; cl.position.set(rx0 + W / 2, H, rz0 + D / 2); cl.userData.keep = true; lvGroup.add(cl);
  for (let k = 1; k < 4; k++) mb(lvGroup, 0.3, 0.22, D, sm(0x2a2118, 0.8, 0.2), rx0 + k * W / 4, H - 0.11, rz0 + D / 2);
  const wp = (side, u) => side === 0 ? [u, rz0] : side === 2 ? [u, rz0 + D] : side === 3 ? [rx0, u] : [rx0 + W, u];

  // внутренняя сторона двери и выход
  { const [px, pz] = wp(3, rz0 + 3.2), idoor = buildRefugeInnerDoor().group; idoor.position.set(px, 0, pz); idoor.rotation.y = Math.PI / 2; lvGroup.add(idoor);
    lv.items.push({ kind: 'rexit', x: rx0 + 0.9, z: rz0 + 3.2, time: 0.8, name: 'Дверь' }); }
  // мебель
  const place = (b, side, u) => { const [px, pz] = wp(side, u); return placePropAt(b, side, px, pz); };
  if (depot) {
    place('shelf', 0, rx0 + 3.75); place('shelf', 0, rx0 + 7.15);
    place('counter', 1, rz0 + 2.7); place('barrel', 1, rz0 + 4.7);
    place('barrel', 2, rx0 + 1.7); place('table', 2, rx0 + 3.0); place('barrel', 2, rx0 + 8.2);
    place('shelf', 3, rz0 + 0.95); place('barrel', 3, rz0 + 5.4);
    buildTableStuff(lvGroup, rx0 + 3.0, 0.8, rz0 + D - 0.55);
    { const lamp = buildHangingLamp(); lamp.position.set(rx0 + 4.5, H - 0.5, rz0 + 3.2); lvGroup.add(lamp); }
    { const g = new THREE.Group(); WALL_DECOR.mapPoster(g); g.position.set(rx0 + 5.6, 0, rz0); lvGroup.add(g); }
  } else {
  place('shelf', 0, rx0 + 3.75); place(buildCot, 0, rx0 + 7.15);
  place('counter', 1, rz0 + 2.7); place('stove', 1, rz0 + 4.7);
  place('plant', 2, rx0 + 1.7); place('table', 2, rx0 + 3.0); place('barrel', 2, rx0 + 8.2);
  place('bookcase', 3, rz0 + 0.95); place('sofa', 3, rz0 + 5.4);
  buildTableStuff(lvGroup, rx0 + 3.0, 0.8, rz0 + D - 0.55);
  buildRug(lvGroup, 3.4, 2.4, rx0 + 4.5, rz0 + 3.2, 0.05);
  { const lamp = buildHangingLamp(); lamp.position.set(rx0 + 4.5, H - 0.5, rz0 + 3.2); lvGroup.add(lamp); }
  buildTally(lvGroup, rx0 + 0.03, 1.75, rz0 + 5.4, Math.PI / 2);
  buildWallPhoto(lvGroup, rx0 + 3.0, 1.65, rz0 + D - 0.02, Math.PI);
  { const g = new THREE.Group(); WALL_DECOR.mapPoster(g); g.position.set(rx0 + 5.6, 0, rz0); lvGroup.add(g); }
  }
  // освещение: тёплые лампы подхватываются общим пулом ближайших ламп
  for (const [x, z, y, base] of [[rx0 + 4.5, rz0 + 3.2, H - 0.75, 36], [rx0 + 7.0, rz0 + 1.3, 2.3, 16], [rx0 + 2.4, rz0 + 5.3, 2.3, 14]])
    lv.lamps.push({ x, z, y, color: 0xffc890, base, red: false, bad: false, ph: rand(0, 6), mesh: null });

  // 3) запасы: «тематические» контейнеры, каждый — со своим набором ресурсов
  const spec = depot
    ? [['weapon', 0, rx0 + 0.9, 'armyLocker'], ['weapon', 0, rx0 + 1.95, 'armyLocker'], ['weapon', 0, rx0 + 5.6, 'armyLocker'], ['crate', 1, rz0 + 0.9, 'armyLocker'], ['toolbox', 2, rx0 + 5.0, 'weapon'], ['crate', 2, rx0 + 6.7, 'armyLocker']]
    : [['locker', 0, rx0 + 0.9], ['medcab', 0, rx0 + 1.95], ['weapon', 0, rx0 + 5.6], ['fridge', 1, rz0 + 0.9], ['toolbox', 2, rx0 + 5.0], ['crate', 2, rx0 + 6.7]];
  const cs = [];
  for (const [kind, side, u, lootKind] of spec) {
    const [px, pz] = wp(side, u), c = makeContainerOnWall(kind, px, pz, side, 0, false);
    if (!c) continue;
    c.refuge = true; c.zone = 'refuge'; c.items = rollRefugeLoot(lootKind || kind, kind === 'locker' ? c.cap - 2 : c.cap, depot ? 1.25 : 1);
    if (depot) c.name = kind === 'weapon' ? 'Армейский ящик' : c.name;
    if (kind === 'crate' && !depot && !c.items.some(it => it.id === 'wood')) addTo(c.items, c.cap, 'wood', ri(3, 5));
    lv.items.push(c); cs.push(c);
  }
  if (depot) {   // армейский склад: несколько вещей экипировки и противогаз
    const gm = pick(GEAR_IDS.filter(id => GEAR[id].slot === 'mask' && GEAR[id].cls >= 2 && GEAR[id].cls <= 3));
    [rollGearId('armydepot'), rollGearId('armydepot'), rollGearId('armyLocker'), gm].forEach((gid, k) => { const g0 = cs[k % Math.max(1, cs.length)]; if (g0) { g0.items.unshift({ id: gid, n: 1 }); if (g0.items.length > g0.cap) g0.items.length = g0.cap; } });
  }
  // кодовый сейф в убежище, найденном по маяку: код — на номерной станции
  if (fix && !depot) {
    const [px, pz] = wp(1, rz0 + 5.7), c = makeContainerOnWall('safeM', px, pz, 1, 0, false);
    if (c) {
      c.refuge = true; c.zone = 'refuge'; c.name = 'Кодовый сейф'; c.codeLock = fix; c.keyOnly = false;
      c.items = rollLootFor('safeM', 'warehouse', c.cap);
      if (Math.random() < 0.7) addTo(c.items, c.cap, 'armyMed', 1);
      if (Math.random() < 0.55 && ITEMS.schem) addTo(c.items, c.cap, 'schem', ri(1, 2));
      if (Math.random() < 0.3) addTo(c.items, c.cap, 'sciMed', 1);
      lv.items.push(c); cs.push(c);
    }
  }
  const locker = depot ? null : cs.find(c => c.ckind === 'locker'), wcr = depot ? null : cs.find(c => c.ckind === 'weapon');
  if (locker) {
    if (Math.random() < 0.85) locker.items.unshift({ id: rollGearId('armyLocker'), n: 1 });
    const nt = refugeNote(); if (nt >= 0 && locker.items.length < locker.cap) locker.items.push({ id: 'note', n: 1, ref: nt });
  }
  // тайник с чертежом оружия (ещё не найденного)
  if (wcr) {
    const left = Object.keys(BLUEPRINTS).filter(w => !save.blueprints[w] && !(lv.bpPlaced || []).includes(w));
    if (left.length && Math.random() < 0.4 && wcr.items.length < wcr.cap) { const w = pick(left); wcr.items.unshift({ id: BLUEPRINTS[w].item, n: 1 }); (lv.bpPlaced = lv.bpPlaced || []).push(w); }
  }
  for (const c of cs) updateLed(c);
  const Rm = { depot, rx0, rz0, W, D, spawnX: rx0 + 2.3, spawnZ: rz0 + 3.2, ret: { x: spot.gx + spot.inx * 1.7, z: spot.gz + spot.inz * 1.7, yaw: Math.atan2(-spot.inx, -spot.inz) }, doorX: spot.gx, doorZ: spot.gz, visited: false };
  doorItem.room = Rm;
  if (depot) lv.depot = Rm; else lv.refuge = Rm;
  if (fix) { const sq = sqOf(spot.cz * N + spot.cx); if (sq[0] !== fix.sx || sq[1] !== fix.sz) { fix.sx = sq[0]; fix.sz = sq[1]; store(); } lv.fixes.push({ fix, room: Rm, door: doorItem, asx: sq[0], asz: sq[1], depot }); }
}
function fadeFlash() {
  const f = $('sfade'); f.style.transition = 'none'; f.style.opacity = 1;
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .8s ease'; f.style.opacity = 0; }));
}
function enterRefuge(R = lv.refuge) {
  const p = player; if (!R) return;
  lv.cur = R; lv.inRefuge = true; lv.xferT = 1.6; R.visited = true;
  // Бывшие, которые гнались за вами, сбиваются у двери
  for (const m of lv.monsters) if (!m.dead && m.state === 'chase') { m.state = 'investigate'; m.tx = R.doorX; m.tz = R.doorZ; m.arrived = false; }
  p.x = R.spawnX; p.z = R.spawnZ; p.yaw = -Math.PI / 2; p.pitch = 0; p.vx = p.vz = 0; p.prog = 0;
  lv.curZone = R.shop ? 'shop' : 'refuge'; lv.dust.reset(p.x, p.z);
  fadeFlash(); sfx.door(); setTimeout(() => sfx.open(), 200);
  toast(R.depot ? 'Вы вошли в армейский склад. Ящики нетронуты — здесь можно взять немало. Бывшие внутрь не ходят.' : R.shop ? 'Вы вошли в лавку выжившего-торговца. Здесь безопасно — подойдите к прилавку и нажмите E.' + (R.survivors && R.survivors.length ? ' За столом сидят выжившие — с ними тоже можно поговорить.' : '') : 'Вы вошли в заброшенное убежище другого выжившего. Здесь тихо — Бывшие внутрь не ходят.', 'good');
  bunkerAmbient.setTension(0); $('danger').style.opacity = 0;
}
function leaveRefuge() {
  const R = lv.cur || lv.refuge, p = player; if (!R) return;
  lv.inRefuge = false; lv.cur = null; lv.xferT = 1.6;
  p.x = R.ret.x; p.z = R.ret.z; p.yaw = R.ret.yaw; p.pitch = 0; p.vx = p.vz = 0; p.prog = 0;
  lv.curZone = zoneAt(p.x, p.z); lv.dust.reset(p.x, p.z);
  fadeFlash(); sfx.door();
  toast('Вы снова в коридорах сети. Дверь прикрыта.', 'info');
}
function drawRefugeMini() {
  const R = lv.cur, S = mini.width, sc = Math.min((S - 24) / R.W, (S - 24) / R.D), ox = (S - R.W * sc) / 2, oy = (S - R.D * sc) / 2;
  mc.clearRect(0, 0, S, S); mc.fillStyle = 'rgba(0,0,0,.65)'; mc.fillRect(0, 0, S, S);
  mc.fillStyle = 'rgba(255,207,122,.16)'; mc.fillRect(ox, oy, R.W * sc, R.D * sc);
  mc.strokeStyle = 'rgba(230,205,160,.95)'; mc.lineWidth = 2; mc.strokeRect(ox, oy, R.W * sc, R.D * sc);
  for (const it of lv.items) {
    if (!it.refuge || R.shop || it.z < R.rz0 - 1 || it.z > R.rz0 + R.D + 1) continue;
    mc.fillStyle = it.searched ? (it.items.length ? '#35c26a' : '#666') : '#ff9a3a';
    mc.fillRect(ox + (it.x - R.rx0) * sc - 2.5, oy + (it.z - R.rz0) * sc - 2.5, 5, 5);
  }
  if (R.shop) {   // прилавок и торговец
    mc.fillStyle = 'rgba(160,110,50,.9)'; mc.fillRect(ox + 4.6 * sc, oy + (R.D / 2 - 1.7) * sc, 1.05 * sc, 3.4 * sc);
    mc.fillStyle = '#ffd84a'; mc.beginPath(); mc.arc(ox + 6.4 * sc, oy + (R.D / 2) * sc, 4, 0, 7); mc.fill();
    mc.fillStyle = '#7fd8ff'; for (const sv of (R.survivors || [])) { mc.beginPath(); mc.arc(ox + (sv.sx - R.rx0) * sc, oy + (sv.sz - R.rz0) * sc, 3.5, 0, 7); mc.fill(); }
  }
  mc.fillStyle = '#4ade80'; mc.fillRect(ox - 3, oy + (3.2 - 0.9) * sc, 4, 1.8 * sc);
  const p = player; mc.save(); mc.translate(ox + (p.x - R.rx0) * sc, oy + (p.z - R.rz0) * sc); mc.rotate(-p.yaw);
  mc.fillStyle = '#fff'; mc.beginPath(); mc.moveTo(0, -6); mc.lineTo(4.5, 5); mc.lineTo(-4.5, 5); mc.closePath(); mc.fill(); mc.restore();
}

/* ====================== ЛАВКА ВЫЖИВШЕГО-ТОРГОВЦА ======================
   В средней и большой сети иногда есть дверь в лавку: комната за пределами сетки, где сидит торговец. Внутри Бывшие не ходят.
   Торговец продаёт редкое оружие (в каждой сети — случайные 5 из 8), ресурсы и редкие аптечки, а также меняет одни ресурсы на другие. */
const SHOP_ROOM = { W: 10, D: 7, H: 3.2 };
let shopWallMatC = null;
const shopWallMat = () => shopWallMatC || (shopWallMatC = new THREE.MeshStandardMaterial({ map: wallTex, color: 0xbfd0b8, roughness: 0.92, metalness: 0.02 }));
// свободный участок стены коридора для двери: далеко от шлюза, не занят реквизитом
function findDoorSpot(dist, far, vaultI, frac) {
  const N = lv.N, cand = [];
  for (let i = 1; i < N * N; i++) if (i !== vaultI && dist[i] >= far * frac) cand.push(i);
  shuffle(cand);
  for (const i of cand) {
    const cx = i % N, cz = (i / N) | 0;
    for (const side of shuffle([0, 1, 2, 3].filter(d => !canGo(cx, cz, d) && !lv.propSides.has(i * 4 + d)))) {
      const inx = -DX[side], inz = -DZ[side], th = Math.atan2(inx, inz), along = inz !== 0;
      const px = (cx + 0.5) * CELL + DX[side] * (CELL / 2 - WALL_T / 2), pz = (cz + 0.5) * CELL + DZ[side] * (CELL / 2 - WALL_T / 2);
      for (let t = 0; t < 8; t++) {
        const a = rand(-1.4, 1.4), gx = px + a * Math.cos(th), gz = pz - a * Math.sin(th);
        const ccx = gx + inx * 0.25, ccz = gz + inz * 0.25, fx = gx + inx * 1.0, fz = gz + inz * 1.0;
        const box = { minX: ccx - (along ? 1.8 : 0.5) / 2, maxX: ccx + (along ? 1.8 : 0.5) / 2, minZ: ccz - (along ? 0.5 : 1.8) / 2, maxZ: ccz + (along ? 0.5 : 1.8) / 2 };
        const acc = { minX: fx - (along ? 1.8 : 1.4) / 2, maxX: fx + (along ? 1.8 : 1.4) / 2, minZ: fz - (along ? 1.4 : 1.8) / 2, maxZ: fz + (along ? 1.4 : 1.8) / 2 };
        if (spotFree(box) && spotFree(acc)) return { cx, cz, side, inx, inz, th, gx, gz, box };
      }
    }
  }
  return null;
}
function buildShopRoom(dist, far, vaultI) {
  const N = lv.N, S = N * CELL;
  const spot = findDoorSpot(dist, far, vaultI, 0.25); if (!spot) return;
  const door = buildShopDoor(), dg = door.group;
  dg.position.set(spot.gx, 0, spot.gz); dg.rotation.y = spot.th; lvGroup.add(dg);
  lv.avoid.push(spot.box);
  lv.lamps.push({ x: spot.gx + spot.inx * 0.7, z: spot.gz + spot.inz * 0.7, y: 2.3, color: 0xffb347, base: 9, red: false, bad: false, ph: rand(0, 6), mesh: dg.userData.bulb });
  lv.items.push({ kind: 'sdoor', x: spot.gx + spot.inx * 0.9, z: spot.gz + spot.inz * 0.9, time: 1.0, name: 'Дверь' });

  const { W, D, H } = SHOP_ROOM, rx0 = S + 24, rz0 = 24;
  const wg = new Geo();
  const addW = (x0, x1, z0, z1) => { wg.box((x0 + x1) / 2, H / 2, (z0 + z1) / 2, x1 - x0, H, z1 - z0, 1 / 3.3, 1 / H); const b = { minX: x0, maxX: x1, minZ: z0, maxZ: z1 }; lv.walls.push(b); lv.cols.push(b); };
  addW(rx0 - 0.5, rx0 + W + 0.5, rz0 - 0.5, rz0); addW(rx0 - 0.5, rx0 + W + 0.5, rz0 + D, rz0 + D + 0.5);
  addW(rx0 - 0.5, rx0, rz0, rz0 + D); addW(rx0 + W, rx0 + W + 0.5, rz0, rz0 + D);
  const wm = new THREE.Mesh(wg.build(), shopWallMat()); wm.userData.keep = true; wm.castShadow = wm.receiveShadow = true; lvGroup.add(wm);
  const ft = TEX.darkWood.clone(); ft.needsUpdate = true; ft.repeat.set(W / 1.6, D / 1.6);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.85 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(rx0 + W / 2, 0.005, rz0 + D / 2); fl.receiveShadow = true; fl.userData.keep = true; lvGroup.add(fl);
  const ct = ceilTex.clone(); ct.needsUpdate = true; ct.repeat.set(W / 4, D / 4);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95 }));
  cl.rotation.x = Math.PI / 2; cl.position.set(rx0 + W / 2, H, rz0 + D / 2); cl.userData.keep = true; lvGroup.add(cl);
  for (let k = 1; k < 4; k++) mb(lvGroup, 0.3, 0.22, D, sm(0x2a2118, 0.8, 0.2), rx0 + k * W / 4, H - 0.11, rz0 + D / 2);
  const wp = (side, u) => side === 0 ? [u, rz0] : side === 2 ? [u, rz0 + D] : side === 3 ? [rx0, u] : [rx0 + W, u];

  // выход (внутренняя сторона двери)
  { const [px, pz] = wp(3, rz0 + 3.2), idoor = buildRefugeInnerDoor().group; idoor.position.set(px, 0, pz); idoor.rotation.y = Math.PI / 2; lvGroup.add(idoor);
    lv.items.push({ kind: 'rexit', x: rx0 + 0.9, z: rz0 + 3.2, time: 0.8, name: 'Дверь' }); }
  // обстановка
  const place = (b, side, u) => { const [px, pz] = wp(side, u); return placePropAt(b, side, px, pz); };
  place(buildGoodsShelf, 0, rx0 + 2.1); place(buildGoodsShelf, 0, rx0 + 4.6); place(buildGoodsShelf, 0, rx0 + 7.2);
  place(buildCrateStack, 2, rx0 + 8.2); place('barrel', 2, rx0 + 1.2); place('table', 2, rx0 + 3.3);
  place('barrel', 1, rz0 + 0.8); place('plant', 3, rz0 + 0.8);
  buildRug(lvGroup, 3.6, 3.2, rx0 + 3.2, rz0 + D / 2, 0.05);
  buildNeon(lvGroup, rx0 + 5.0, 2.55, rz0 + D - 0.03, Math.PI);
  for (const [x, z] of [[rx0 + 4.8, rz0 + 2.0], [rx0 + 4.8, rz0 + 5.0]]) { const lamp = buildHangingLamp(); lamp.position.set(x, H - 0.5, z); lvGroup.add(lamp); }
  for (const [x, z, y, base] of [[rx0 + 4.8, rz0 + 3.5, H - 0.75, 40], [rx0 + 2.0, rz0 + 1.3, 2.4, 16], [rx0 + 2.0, rz0 + 5.7, 2.4, 14], [rx0 + 8.4, rz0 + 3.5, 2.6, 26]])
    lv.lamps.push({ x, z, y, color: 0xffc890, base, red: false, bad: false, ph: rand(0, 6), mesh: null });

  // ассортимент этой сети: пять случайных редких видов оружия из восьми
  const ids = shuffle(TRADE_CARDS.map(c => c.id)).slice(0, 5);
  const wall = buildWeaponWall(lvGroup, rx0 + W - 0.06, 0, rz0 + D / 2, -Math.PI / 2, ids); wall.userData.keep = true;
  const merchant = buildMerchant(); merchant.position.set(rx0 + 6.5, 0, rz0 + D / 2); merchant.rotation.y = -Math.PI / 2; merchant.userData.keep = true; lvGroup.add(merchant);
  const counter = buildCounter(lvGroup, rx0 + 5.1, rz0 + D / 2, 3.4); counter.userData.keep = true;
  for (const b of [{ minX: rx0 + 4.6, maxX: rx0 + 5.65, minZ: rz0 + D / 2 - 1.75, maxZ: rz0 + D / 2 + 1.75 }, { minX: rx0 + 6.2, maxX: rx0 + 6.8, minZ: rz0 + D / 2 - 0.3, maxZ: rz0 + D / 2 + 0.3 }]) { lv.cols.push(b); lv.obst.push(b); }
  lv.items.push({ kind: 'trader', x: rx0 + 4.0, z: rz0 + D / 2, time: 0.8, name: 'Торговец' });

  // выжившие за столом у южной стены: 1–2 человека на стульях. С ними можно поговорить, обменяться ресурсами и взять задание
  const survivors = [];
  {
    const tx = rx0 + 3.3, tz = rz0 + D, seats = [[tx + 0.45, tz - 1.4, 0.04], [tx - 0.5, tz - 1.45, -0.2]];
    const activeKeys = ensureQuests(save).active.map(q => q.key).filter(Boolean);
    rollSurvivors(Math.random() < 0.4 ? 2 : 1, save.day, activeKeys).forEach((sv, i) => {
      const [sx, sz, yaw] = seats[i], mesh = buildSurvivor(sv.look);
      mesh.position.set(sx, 0, sz); mesh.rotation.y = yaw; mesh.userData.keep = true; lvGroup.add(mesh);
      sv.mesh = mesh; sv.sx = sx; sv.sz = sz;
      lv.items.push({ kind: 'survivor', sv, x: sx, z: sz - 0.6, time: 0.8, name: sv.name });
      survivors.push(sv);
    });
  }

  lv.shop = { shop: true, rx0, rz0, W, D, spawnX: rx0 + 2.3, spawnZ: rz0 + 3.2, ret: { x: spot.gx + spot.inx * 1.7, z: spot.gz + spot.inz * 1.7, yaw: Math.atan2(-spot.inx, -spot.inz) }, doorX: spot.gx, doorZ: spot.gz, visited: false,
    stock: { weapons: ids, rare: { armyMed: ri(1, 2), sciMed: Math.random() < 0.65 ? 1 : 0, key: Math.random() < 0.5 ? 1 : 0 } }, merchant, wall, survivors };
}
let shopOpen = false;
const shop = createShop({
  ITEMS, WEAPONS, get save() { return save; }, store, toast, sfx, show, addTo, removeFrom, countIn,
  bag: () => player.bag, cap: () => player.bagCap, changed: () => invChanged(),
  owned: id => isOwned(id), isEquipped: id => isEquipped(id), equip: id => equipWeaponFrom(id), close: () => closeShop(),
  sold: id => { const h = lv && lv.shop && lv.shop.wall.userData.models[id]; if (h && h.parent) h.parent.remove(h); }
});
// разговор с выжившим за столом (экран использует тот же флаг shopOpen: игра на паузе, Esc закрывает)
const talk = createTalk({
  ITEMS, get save() { return save; }, store, toast, sfx, show, addTo, removeFrom, countIn,
  bag: () => player.bag, cap: () => player.bagCap, changed: () => invChanged(), close: () => closeShop()
});
{ const shopClose = shop.close; shop.close = () => { shopClose(); talk.close(); }; }
function openTalk(sv) {
  if (shopOpen || invOpen || state !== 'sortie' || !lv || !lv.shop || !sv) return;
  running = false; shopOpen = true; Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; player.aimT = 0;
  player.prog = 0; show('prompt', false);
  if (document.pointerLockElement) document.exitPointerLock();
  sfx.open(); talk.open(sv);
}
function openShop() {
  if (shopOpen || invOpen || state !== 'sortie' || !lv || !lv.shop) return;
  running = false; shopOpen = true; Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; player.aimT = 0;
  player.prog = 0; show('prompt', false);
  if (document.pointerLockElement) document.exitPointerLock();
  sfx.open(); shop.open(lv.shop);
}
function closeShop() {
  if (!shopOpen) return;
  shopOpen = false; shop.close();
  if (state === 'sortie') resumeGame();
}

// Коридорный выходит на охоту с 6-й вылазки (в режиме разработчика — всегда)
const corridorOn = () => save.sorties + 1 >= 6 || !!save.dev;
function pickType() {
  const d = save.day, pigsOn = save.sorties + 1 >= 4 || !!save.dev;   // свиньи — с 4-й вылазки
  const w = { walker: 100, runner: d >= 3 ? 40 : 0, brute: d >= 5 ? 16 : 0, spider: 28, rat: d >= 2 ? 22 : 0, pigY: pigsOn ? 30 : 0, pigM: pigsOn ? 18 : 0, spitter: d >= 3 ? 22 : 0, bloater: d >= 4 ? 16 : 0 };
  let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const k in w) { r -= w[k]; if (r < 0) return k; }
  return 'walker';
}
function addDecal(x, z, s) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), bloodMat);
  m.rotation.x = -Math.PI / 2; m.rotation.z = rand(0, 6.28); m.position.set(x, 0.025 + Math.random() * 0.005, z);
  lvGroup.add(m);
}

/* ====================== КОЛЛИЗИИ И ЛУЧИ ====================== */
function resolve(pos, r) {
  for (let it = 0; it < 2; it++) for (const b of lv.cols) {
    if (pos.x + r < b.minX || pos.x - r > b.maxX || pos.z + r < b.minZ || pos.z - r > b.maxZ) continue;
    const cx = Math.max(b.minX, Math.min(pos.x, b.maxX)), cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
    const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), p = r - d; pos.x += dx / d * p; pos.z += dz / d * p; }
    else {
      const l = pos.x - b.minX, rr = b.maxX - pos.x, t = pos.z - b.minZ, bt = b.maxZ - pos.z, m = Math.min(l, rr, t, bt);
      if (m === l) pos.x = b.minX - r; else if (m === rr) pos.x = b.maxX + r; else if (m === t) pos.z = b.minZ - r; else pos.z = b.maxZ + r;
    }
  }
}
function rayBox(ox, oz, dx, dz, b, maxT) {
  let t0 = 0, t1 = maxT;
  if (Math.abs(dx) < 1e-9) { if (ox < b.minX || ox > b.maxX) return Infinity; }
  else { let a = (b.minX - ox) / dx, c = (b.maxX - ox) / dx; if (a > c) { const t = a; a = c; c = t; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); }
  if (Math.abs(dz) < 1e-9) { if (oz < b.minZ || oz > b.maxZ) return Infinity; }
  else { let a = (b.minZ - oz) / dz, c = (b.maxZ - oz) / dz; if (a > c) { const t = a; a = c; c = t; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); }
  return t0 > t1 ? Infinity : t0;
}
function losClear(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
  if (L < 0.01) return true;
  const ux = dx / L, uz = dz / L;
  for (const b of lv.walls) if (rayBox(ax, az, ux, uz, b, L) < L) return false;
  return true;
}
function rayCols(ox, oz, ux, uz, maxT) {
  let best = Infinity;
  for (const b of lv.cols) { const t = rayBox(ox, oz, ux, uz, b, maxT); if (t < best) best = t; }
  return best;
}
function raySphere(o, d, c, r) {
  const lx = c[0] - o.x, ly = c[1] - o.y, lz = c[2] - o.z, tca = lx * d.x + ly * d.y + lz * d.z;
  if (tca < 0) return null;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  if (d2 > r * r) return null;
  return tca - Math.sqrt(r * r - d2);
}

/* ====================== МОНСТРЫ ====================== */
// Монстры поверхности: у каждой локации свой набор (лес — собаки и редкие волки, НИИ — самые злые Бывшие)
function pickSurfType(loc) {
  const w = loc.monsters; let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const k in w) { r -= w[k]; if (r < 0) return k; }
  return 'dog';
}
function rollSurface() {
  let r = Math.random() * SURFACE_ORDER.reduce((a, k) => a + SURFACE_W[k], 0);
  for (const k of SURFACE_ORDER) { r -= SURFACE_W[k]; if (r < 0) return SURFACE_LOCS[k]; }
  return SURFACE_LOCS.forest;
}
function bx(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function buildMonster(type) {
  const c = MT[type];
  if (c.kind === 'spider') return buildSpider(c);
  if (c.kind === 'rat') return buildRat(c);
  if (c.kind === 'boar') return buildBoar(c, c.variant);
  if (c.kind === 'dog') return buildDog(c, c.variant);
  if (c.kind === 'corridor') return buildCorridor(c);
  const g = buildHuman(type, c, pick(c.clothes));
  if (type === 'spitter') { g.userData.eyeMat.color.setHex(0xb6ff3a); decorateSpitter(g.userData.upper, g.userData.head, g.userData); }
  if (type === 'bloater') { g.userData.eyeMat.color.setHex(0xff6a2a); decorateBloater(g.userData.upper, g.userData.head, g.userData); }
  if (type === 'brute') g.userData.eyeMat.color.setHex(0xff9a2a);
  if (type === 'runner') g.userData.eyeMat.color.setHex(0xffe86a);
  return g;
}
// «Светящиеся» глаза: цвет умножается выше порога Bloom при любом setHex (в т.ч. покадровом у «коридорного»)
const EYE_GLOW = 2.4;
function glowEyes(mat) {
  if (!mat || !mat.color || mat.color.__glow) return;
  const c = mat.color, set = c.setHex.bind(c);
  c.setHex = h => { set(h); return c.multiplyScalar(EYE_GLOW); };
  c.__glow = true; c.setHex(c.getHex());
}
function spawnMonster(type, x, z) {
  const mesh = buildMonster(type); glowEyes(mesh.userData.eyeMat); mesh.traverse(o => { if (o.isMesh) o.castShadow = true; }); lvGroup.add(mesh);
  const c = MT[type];
  const m = { type, cfg: c, mesh, x, z, yaw: rand(0, 6.28), hp: c.hp, state: 'wander', wt: null, pause: rand(0, 2), cd: 0, stun: 0, lost: 0, lx: 0, lz: 0, tx: 0, tz: 0, arrived: false, wait: 0, phase: rand(0, 6), swing: 0, dead: false, fall: 0, pathT: 0, next: null, pcell: -1, off: rand(0, 6), groanT: rand(5, 12), wtT: 0, hx: 0, hz: 1, leap: 0, leapCD: rand(0, 2), leapDx: 0, leapDz: 0, leapV: 8, leapHit: false, air: 0, spitT: 0, spitCD: rand(0, 2), burn: 0, burnT: 0, exploded: false };
  lv.monsters.push(m); mesh.position.set(x, 0, z);
  return m;
}
function spawnGroup(type, x, z) {
  if (MT[type].unique && lv.monsters.some(m => m.type === type && !m.dead)) return [];
  const n = MT[type].pack || 1, out = [];
  for (let i = 0; i < n; i++) out.push(spawnMonster(type, x + (n > 1 ? rand(-1.3, 1.3) : 0), z + (n > 1 ? rand(-1.3, 1.3) : 0)));
  return out;
}
function spheres(m) {
  const s = m.cfg.scale, k = m.cfg.kind, a = m.air || 0;
  if (k === 'spider') { const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw); return [{ c: [m.x, 0.55 * s + a, m.z], r: 0.5 * s }, { c: [m.x + fx * 0.5 * s, 0.5 * s + a, m.z + fz * 0.5 * s], r: 0.3 * s, head: true }, { c: [m.x - fx * 0.5 * s, 0.6 * s + a, m.z - fz * 0.5 * s], r: 0.45 * s }]; }
  if (k === 'rat') return [{ c: [m.x, 0.2 * s, m.z], r: 0.3 * s }];
  if (k === 'corridor') { const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw); return [{ c: [m.x + fx * 0.64 * s, 1.62 * s, m.z + fz * 0.64 * s], r: 0.3 * s, head: true }, { c: [m.x + fx * 0.3 * s, 1.2 * s, m.z + fz * 0.3 * s], r: 0.34 * s }, { c: [m.x, 0.55 * s, m.z], r: 0.3 * s }]; }
  if (k === 'boar' || k === 'dog') { const q = m.cfg.hs * s, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw); return [{ c: [m.x + fx * 0.78 * q, 0.5 * q, m.z + fz * 0.78 * q], r: 0.24 * q * (q < 1 ? 1.25 : 1), head: true }, { c: [m.x + fx * 0.15 * q, 0.52 * q, m.z + fz * 0.15 * q], r: 0.42 * q }, { c: [m.x - fx * 0.38 * q, 0.5 * q, m.z - fz * 0.38 * q], r: 0.34 * q }]; }
  const f = m.cfg.fat || 1;
  if (f > 1) return [{ c: [m.x, 1.55 * s, m.z], r: 0.26 * s, head: true }, { c: [m.x, 1.12 * s, m.z], r: 0.4 * s * f }, { c: [m.x, 0.6 * s, m.z], r: 0.32 * s }];
  return [{ c: [m.x, 1.55 * s, m.z], r: 0.26 * s, head: true }, { c: [m.x, 1.12 * s, m.z], r: 0.4 * s }, { c: [m.x, 0.6 * s, m.z], r: 0.32 * s }];
}
function alertNear(m) {
  for (const o of lv.monsters) {
    if (o === m || o.dead || o.state === 'chase') continue;
    if (Math.hypot(o.x - m.x, o.z - m.z) < 16) { o.state = 'investigate'; o.tx = player.x; o.tz = player.z; o.arrived = false; }
  }
}
function stepToward(m, gx, gz, speed, dt) {
  const mc = cellOf(m.x), mz = cellOf(m.z), tc = cellOf(gx), tz = cellOf(gz);
  let px = gx, pz = gz;
  if (mc !== tc || mz !== tz) {
    m.pathT -= dt; const key = mc * 64 + mz;
    if (m.pathT <= 0 || m.pcell !== key) { m.next = bfsNext(mc, mz, tc, tz); m.pathT = 0.4; m.pcell = key; }
    if (m.next) { px = (m.next[0] + 0.5) * CELL; pz = (m.next[1] + 0.5) * CELL; }
  }
  const dx = px - m.x, dz = pz - m.z, d = Math.hypot(dx, dz);
  if (d < 0.02) return 0;
  const step = Math.min(d, speed * dt), ox = m.x, oz = m.z;
  m.x += dx / d * step; m.z += dz / d * step; resolve(m, m.cfg.kind === 'boar' ? 0.62 : 0.42);
  m.hx = dx / d; m.hz = dz / d;
  return Math.hypot(m.x - ox, m.z - oz);
}
function updateMonster(m, dt) {
  const cfg = m.cfg, p = player, ud = m.mesh.userData;
  if (m.dead) {
    if (m.rag) {   // физика трупа (Verlet): шаг, пока не уснул
      if (!m.rag.sleeping) { m.rag.step(dt, lv.cols); m.x = m.rag.center.x; m.z = m.rag.center.z; syncCorpse(m); }
      return;
    }
    m.fall = Math.min(1, m.fall + dt * 2.2);
    if (ud.die) { ud.die(m.fall); m.mesh.position.y = 0; return; }
    m.mesh.rotation.x = -m.fall * 1.5; m.mesh.position.y = 0.12 * m.fall; return;
  }
  unflinch(m);
  m.cd = Math.max(0, m.cd - dt); m.stun = Math.max(0, m.stun - dt);
  if (m.burn > 0) {
    m.burn -= dt; m.burnT -= dt;
    const sc = m.cfg.scale;
    if (Math.random() < dt * 14) flameP(m.x + rand(-0.25, 0.25), rand(0.2, 1.5) * sc, m.z + rand(-0.25, 0.25), 0, 1.6, 0, 0.5, 0.55 * sc);
    if (m.burnT <= 0) { m.burnT = 0.3; hurtMonster(m, 2.6, m.x, 1, m.z, true); if (m.dead) return; }
  }
  const dx = p.x - m.x, dz = p.z - m.z, dist = Math.hypot(dx, dz);
  let los = null; const getLos = () => (los === null ? (los = losClear(m.x, m.z, p.x, p.z)) : los);
  let sees = false;
  const sr = cfg.sight * (p.flash ? 1 : 0.45) * (p.crouch ? 0.7 : 1);
  if (dist < sr) {
    const dot = (dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw)) / (dist || 1);
    if ((dot > 0.1 || dist < 3.5) && getLos()) sees = true;
  }
  const hearR = p.noise * cfg.hear * (dist < 45 && getLos() ? 1 : 0.55);
  if (sees) {
    if (m.state !== 'chase') { m.state = 'chase'; voice(m, dist, clamp(Math.sin(Math.atan2(m.x - p.x, m.z - p.z) - p.yaw) * -1, -1, 1)); alertNear(m); }
    m.lost = 0; m.lx = p.x; m.lz = p.z;
  } else if (m.state === 'chase') {
    m.lost += dt;
    if (m.lost > 4 || Math.hypot(m.lx - m.x, m.lz - m.z) < 1) { if (m.lost > 1.5) { m.state = 'investigate'; m.tx = m.lx; m.tz = m.lz; m.arrived = false; } }
  } else if (dist < hearR) {
    if (m.state !== 'investigate' || Math.hypot(m.tx - p.x, m.tz - p.z) > 3) { m.state = 'investigate'; m.tx = p.x; m.tz = p.z; m.arrived = false; }
  }

  let speed = 0, gx = m.x, gz = m.z;
  if (m.stun > 0) speed = 0;
  else if (m.state === 'chase') {
    gx = sees ? p.x : m.lx; gz = sees ? p.z : m.lz; speed = cfg.chase;
    if (sees && (dist < cfg.range * 0.85 || (cfg.spit && dist < cfg.spit.keep))) speed = 0;
  } else if (m.state === 'investigate') {
    gx = m.tx; gz = m.tz;
    if (Math.hypot(gx - m.x, gz - m.z) < 1.5) {
      if (!m.arrived) { m.arrived = true; m.wait = rand(2, 4); }
      m.wait -= dt;
      if (m.wait <= 0) { m.state = 'wander'; m.wt = null; m.pause = 0; }
    } else speed = cfg.walk * 1.6;
  } else {
    if (m.pause > 0) m.pause -= dt;
    else {
      m.wtT += dt;
      if (!m.wt || m.wtT > 16) {
        const cx = clamp(cellOf(m.x) + ri(-4, 4), 0, lv.N - 1), cz = clamp(cellOf(m.z) + ri(-4, 4), 0, lv.N - 1);
        m.wt = { x: (cx + 0.5) * CELL + rand(-1.5, 1.5), z: (cz + 0.5) * CELL + rand(-1.5, 1.5) }; m.wtT = 0;
      }
      gx = m.wt.x; gz = m.wt.z; speed = cfg.walk;
      if (Math.hypot(gx - m.x, gz - m.z) < 1.3) { m.wt = null; m.pause = rand(0.5, 3.5); speed = 0; }
    }
  }
  if (cfg.leapDur) {
    m.leapCD -= dt;
    if (m.leap > 0) {
      speed = 0; m.leap -= dt;
      const prog = clamp(1 - m.leap / cfg.leapDur, 0, 1);
      m.x += m.leapDx * m.leapV * dt; m.z += m.leapDz * m.leapV * dt; resolve(m, 0.42);
      m.yaw = Math.atan2(m.leapDx, m.leapDz); m.air = Math.sin(prog * Math.PI) * 1.0;
      if (!m.leapHit && Math.hypot(p.x - m.x, p.z - m.z) < 1.4 && m.air < 1.7) { m.leapHit = true; hurtPlayer(cfg.dmg * rand(0.9, 1.3)); }
      if (m.leap <= 0) { m.air = 0; m.cd = Math.max(m.cd, 0.5); }
    } else if (sees && m.state === 'chase' && m.leapCD <= 0 && m.stun <= 0 && dist > 2.6 && dist < 7.5 && getLos()) {
      m.leap = cfg.leapDur; m.leapCD = cfg.leapCD + rand(0, 1.5); m.leapHit = false;
      m.leapDx = dx / dist; m.leapDz = dz / dist; m.leapV = clamp((dist + 0.4) / cfg.leapDur, 6, 15);
      voice(m, dist, 0); speed = 0;
    }
  }
  if (cfg.charge) {   // свиньи разгоняются и бодают клыками
    m.chargeCD = (m.chargeCD ?? rand(1, 3)) - dt;
    if ((m.charging || 0) > 0) { m.charging -= dt; if (m.stun <= 0 && speed > 0) speed *= cfg.charge.mul; else m.charging = 0; }
    else if (sees && m.state === 'chase' && m.chargeCD <= 0 && m.stun <= 0 && dist > 3 && dist < 9 && getLos()) { m.charging = cfg.charge.dur; m.chargeCD = cfg.charge.cd + rand(0, 1.5); voice(m, dist, 0); }
  }
  let moved = 0;
  if (speed > 0) moved = stepToward(m, gx, gz, speed, dt);
  if (m.leap > 0) moved = 0.001;
  for (const o of lv.monsters) {
    if (o === m || o.dead) continue;
    const ox = m.x - o.x, oz = m.z - o.z, od = Math.hypot(ox, oz);
    const sep = (m.cfg.kind === 'boar' || o.cfg.kind === 'boar') ? 1.5 : 0.9;
    if (od < sep && od > 0.001) { m.x += ox / od * (sep - od) * 0.5; m.z += oz / od * (sep - od) * 0.5; }
  }
  if (m.state === 'chase' && sees) m.yaw = turn(m.yaw, Math.atan2(dx, dz), dt * 6);
  else if (moved > 0) m.yaw = turn(m.yaw, Math.atan2(m.hx, m.hz), dt * 4);

  if (sees && dist < cfg.range && m.cd <= 0 && m.swing <= 0 && m.stun <= 0 && m.leap <= 0) { m.swing = cfg.swing || 0.4; m.cd = cfg.cd; }
  if (m.swing > 0) {
    m.swing -= dt;
    if (m.swing <= 0) {
      if (cfg.explode) { m.hp = 0; m.dead = true; m.mesh.userData.eyeMat.color.setHex(0); explodeMonster(m); return; }
      if (Math.hypot(p.x - m.x, p.z - m.z) < cfg.range + 0.6) hurtPlayer(cfg.dmg * rand(0.8, 1.2));
    }
  }
  if (cfg.spit) {
    m.spitCD -= dt;
    if (m.spitT > 0) { m.spitT -= dt; if (m.spitT <= 0 && m.stun <= 0) fireSpit(m); }
    else if (sees && m.stun <= 0 && m.spitCD <= 0 && dist >= cfg.spit.min && dist <= cfg.spit.max && getLos()) {
      m.spitT = 0.55; m.spitCD = cfg.spit.cd + rand(0, 1.2); m.yaw = Math.atan2(dx, dz); gurgle(dist, 0);
    }
  }
  m.groanT -= dt;
  if (m.groanT <= 0) {
    m.groanT = m.state === 'chase' ? rand(2.5, 5) : rand(9, 18);
    const ang = Math.atan2(m.x - p.x, m.z - p.z) - p.yaw;
    voice(m, dist, clamp(-Math.sin(ang), -1, 1));
  }
  m.phase += moved * 2.6;
  const amp = clamp(moved / dt / 2.6, 0, 1);
  if (ud.anim) { ud.anim(m, amp, m.state === 'chase', time); m.mesh.position.set(m.x, m.air || 0, m.z); m.mesh.rotation.y = m.yaw; applyFlinch(m, dt); return; }
  ud.legL.rotation.x = Math.sin(m.phase) * 0.8 * amp;
  ud.legR.rotation.x = -Math.sin(m.phase) * 0.8 * amp;
  const chase = m.state === 'chase';
  ud.upper.rotation.x = cfg.hunch + (chase ? 0.15 : 0);
  let ax = (chase ? cfg.arm : -0.3) + Math.sin(time * 1.5 + m.off) * 0.08;
  if (m.swing > 0) { const t = 1 - m.swing / 0.4; ax = -2.0 + t * 2.4; }
  ud.armL.rotation.x = ax + Math.sin(m.phase + Math.PI) * 0.4 * amp;
  ud.armR.rotation.x = ax - Math.sin(m.phase + Math.PI) * 0.4 * amp;
  ud.armL.rotation.z = 0.1; ud.armR.rotation.z = -0.1;
  ud.head.rotation.y = chase ? 0 : Math.sin(time * 0.7 + m.off) * 0.4;
  ud.head.rotation.z = Math.sin(time * 3.1 + m.off) * 0.1;
  if (ud.belly) {
    const sp = m.swing > 0 ? 20 : 3 + (1 - clamp(dist / 10, 0, 1)) * 6, pz = 0.5 + 0.5 * Math.sin(time * sp + m.off);
    ud.belly.emissiveIntensity = (0.3 + pz * 1.3) * 1.9; ud.core.scale.setScalar(0.9 + pz * 0.2); ud.bellyMesh.scale.set(1.15 + pz * 0.04, 1 + pz * 0.05, 1.05 + pz * 0.04);
  }
  if (ud.sacMat) {
    ud.sacMat.emissiveIntensity = (0.7 + 0.4 * Math.sin(time * 4 + m.off) + (m.spitT > 0 ? 1.2 : 0)) * 2.4;
    ud.mouth.scale.y = m.spitT > 0 ? 2.6 : 1; if (m.spitT > 0) { ud.armL.rotation.x = ud.armR.rotation.x = -1.4; ud.head.rotation.x = -0.35; } else ud.head.rotation.x = 0;
    for (let i = 0; i < ud.sacs.length; i++) ud.sacs[i].scale.setScalar(1 + Math.sin(time * 5 + i * 2 + m.off) * 0.07);
  }
  if (ud.tick) ud.tick(m, amp, chase, time);
  m.mesh.position.set(m.x, Math.abs(Math.sin(m.phase)) * 0.05 * amp, m.z);
  m.mesh.rotation.y = m.yaw;
  applyFlinch(m, dt);
}

/* ====================== БОЙ ====================== */
function hurtPlayer(d, kind) {
  const p = player;
  if (devGod && save && save.dev) return;
  // броня: бронежилет, шлем и костюм гасят часть урона; противогаз и химзащита — кислоту и ядовитый взрыв
  d *= 1 - gearDmgRes();
  if (kind === 'acid') d *= 1 - gearAcidRes();
  p.hp -= d; p.shake = Math.max(p.shake, 1.2); p.burst = Math.max(p.burst, 14); p.hurtFlash = 1;
  sfx.hurt(); $('dmg').style.transition = 'none'; $('dmg').style.opacity = 0.9;
  requestAnimationFrame(() => { $('dmg').style.transition = 'opacity .5s'; $('dmg').style.opacity = 0; });
  p.prog = 0;
  if (p.hp <= 0) { p.hp = 0; endSortie('dead'); }
}
function spawnParts(x, y, z, n, color, speed, life, glow = 1) {
  for (let i = 0; i < n; i++) {
    let pt = lv.parts.find(q => q.life <= 0);
    if (!pt) {
      if (lv.parts.length > 90) break;
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), mat);
      lvGroup.add(mesh); pt = { mesh, mat, vx: 0, vy: 0, vz: 0, life: 0 }; lv.parts.push(pt);
    }
    pt.mat.color.setHex(color); if (glow !== 1) pt.mat.color.multiplyScalar(glow); pt.mesh.visible = true; pt.mesh.position.set(x, y, z);
    pt.vx = rand(-1, 1) * speed; pt.vy = rand(0, 1) * speed; pt.vz = rand(-1, 1) * speed; pt.life = life * rand(0.6, 1);
  }
}
function updateParts(dt) {
  for (const q of lv.parts) {
    if (q.life <= 0) continue;
    q.life -= dt; q.vy -= 9 * dt;
    q.mesh.position.x += q.vx * dt; q.mesh.position.y += q.vy * dt; q.mesh.position.z += q.vz * dt;
    if (q.mesh.position.y < 0.03) { q.mesh.position.y = 0.03; q.vx = q.vy = q.vz = 0; }
    if (q.life <= 0) q.mesh.visible = false;
  }
}
/* ====================== ПОПАДАНИЯ «ПО МЯСУ»: вздрагивание, кровь, трассеры ====================== */
// 1) Процедурный hit-flinch: пружинный импульс на upper/head (или rig/head у зверей), затухание ≈ 0.25 с
const FL_W = 23, FL_Z = 0.55;
function addFlinch(m, imp, hx, hy, hz) {
  const f = m.fl || (m.fl = { ux: 0, uy: 0, uz: 0, vux: 0, vuy: 0, vuz: 0, hx: 0, hy: 0, hz: 0, vhx: 0, vhy: 0, vhz: 0, ap: null });
  const sn = Math.sin(m.yaw), cs = Math.cos(m.yaw);
  const df = imp.dx * sn + imp.dz * cs, dl = imp.dx * cs - imp.dz * sn;        // выстрел вдоль / поперёк монстра (локальные Z / X)
  const lat = clamp((hx - m.x) * cs - (hz - m.z) * sn, -0.6, 0.6);              // левое/правое плечо
  const k = clamp(imp.power / 5, 0.45, 1.8) * (m.cfg.scale > 1.2 ? 0.7 : 1), hs = imp.head ? 3 : 1;
  f.vux += df * 5.8 * k; f.vuz += -dl * 5.8 * k; f.vuy += -lat * df * 9 * k + dl * lat * 3 * k;
  f.vhx += df * 9 * k * hs; f.vhz += -dl * 9 * k * hs; f.vhy += (dl * 6 + lat * 5) * k * hs;
  if (imp.head) f.vux += df * 3 * k;
}
function unflinch(m) {
  const f = m.fl; if (!f || !f.ap) return;
  for (const [o, a, v] of f.ap) o.rotation[a] -= v;
  f.ap = null;
}
function applyFlinch(m, dt) {
  const f = m.fl; if (!f) return;
  const n = 2, h = Math.min(dt, 0.05) / n;
  for (let i = 0; i < n; i++) {
    for (const [x, v] of [['ux', 'vux'], ['uy', 'vuy'], ['uz', 'vuz'], ['hx', 'vhx'], ['hy', 'vhy'], ['hz', 'vhz']]) {
      f[v] += (-FL_W * FL_W * f[x] - 2 * FL_Z * FL_W * f[v]) * h; f[x] += f[v] * h;
    }
  }
  let e = 0; for (const k of ['ux', 'uy', 'uz', 'hx', 'hy', 'hz', 'vux', 'vuy', 'vuz', 'vhx', 'vhy', 'vhz']) e += Math.abs(f[k]);
  if (e < 0.004) { m.fl = null; return; }
  const ud = m.mesh.userData, ap = [];
  const add = (o, a, v) => { if (!o) return; o.rotation[a] += v; ap.push([o, a, v]); };
  if (ud.upper) {
    add(ud.upper, 'x', f.ux); add(ud.upper, 'y', f.uy); add(ud.upper, 'z', f.uz);
    add(ud.head, 'x', f.hx); add(ud.head, 'y', f.hy); add(ud.head, 'z', f.hz);
  } else if (ud.rig) {
    add(ud.rig, 'x', f.ux * 0.6); add(ud.rig, 'y', f.uy * 0.5); add(ud.rig, 'z', f.uz * 0.6);
    if (ud.head) { add(ud.head, 'x', f.hx * 0.6); add(ud.head, 'y', f.hy * 0.6); }
  }
  f.ap = ap;
}

// 2) Эффекты уровня: трассеры, кровавые капли/взвесь, брызги на стенах и полу (всё — пулы, создаются лениво)
const _mzp = new THREE.Vector3(), _tmpV = new THREE.Vector3(), _Z_AXIS = new THREE.Vector3(0, 0, 1);
const spatterTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const blob = (px, py, r, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.65, `rgba(255,255,255,${a * 0.75})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
  blob(64, 56, 22, 0.95);
  for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, d = 20 + Math.random() * 36; blob(64 + Math.cos(a) * d, 56 + Math.sin(a) * d, 2 + Math.random() * 6, 0.9); }
  for (const dx of [-8, 6, 15]) { x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(64 + dx - 1.6, 60, 3.2, 30 + Math.random() * 34); blob(64 + dx, 92 + Math.random() * 30, 3.4, 0.9); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; SHARED_RES.add(t); return t;
})();
const FX_COL = { blood: [0x5c0707, 0x9c1010, 0x6e0a0a], acid: [0x3a6a12, 0x7ac41e, 0x2f5a12] };
function lvfx() {
  if (lv.fx) return lv.fx;
  const mk = (col, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: col, fog: true }, o));
  const mkS = col => new THREE.MeshStandardMaterial({ map: spatterTex, color: col, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, roughness: 0.3, metalness: 0.05 });
  lv.fx = {
    plane: new THREE.PlaneGeometry(1, 1), ico: new THREE.IcosahedronGeometry(1, 0), box: new THREE.BoxGeometry(1, 1, 1),
    mat: { blood: { big: mk(FX_COL.blood[0]), mist: mk(FX_COL.blood[1], { transparent: true, opacity: 0.8, depthWrite: false }), splat: mkS(FX_COL.blood[2]) },
           acid: { big: mk(FX_COL.acid[0]), mist: mk(FX_COL.acid[1], { transparent: true, opacity: 0.8, depthWrite: false }), splat: mkS(FX_COL.acid[2]) } },
    tracerMat: new THREE.MeshBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    drops: [], splats: [], tracers: [], splatI: 0
  };
  lv.fx.tracerMat.color.multiplyScalar(2.2);   // Bloom
  return lv.fx;
}
function addSplat(x, y, z, nx, nz, size, green, floor) {
  const fx = lvfx(), set = fx.mat[green ? 'acid' : 'blood'].splat;
  let sp;
  if (fx.splats.length < 70) { sp = new THREE.Mesh(fx.plane, set); sp.renderOrder = 2; lvGroup.add(sp); fx.splats.push(sp); }
  else { sp = fx.splats[fx.splatI]; fx.splatI = (fx.splatI + 1) % fx.splats.length; sp.material = set; }
  if (floor) { sp.rotation.set(-Math.PI / 2, 0, rand(0, 6.28)); sp.position.set(x, 0.02 + Math.random() * 0.006, z); }
  else { sp.rotation.set(0, Math.atan2(nx, nz), rand(0, 6.28)); sp.position.set(x, y, z); }   // нормаль плоскости = нормаль стены
  sp.scale.set(size, size, 1); sp.visible = true;
}
// кровь на стене / полу позади монстра: луч до 3.5 м по вектору пули
function bloodBack(hx, hy, hz, dx, dy, dz, green) {
  const hc = Math.hypot(dx, dz), wallH = lv.surf ? lv.surf.wallH : WALL_H;
  let best = Infinity, bb = null;
  if (hc > 0.05) {
    const ux = dx / hc, uz = dz / hc;
    for (const b of lv.walls) { const t = rayBox(hx, hz, ux, uz, b, 3.5 * hc); if (t < best) { best = t; bb = b; } }
  }
  if (bb && best < Infinity) {
    const t3 = best / hc, wx = hx + dx * t3, wy = hy + dy * t3, wz = hz + dz * t3;
    if (wy > 0.12 && wy < wallH - 0.15) {
      const dl = Math.abs(wx - bb.minX), dr = Math.abs(wx - bb.maxX), dt2 = Math.abs(wz - bb.minZ), db = Math.abs(wz - bb.maxZ), mn = Math.min(dl, dr, dt2, db);
      const nx = mn === dl ? -1 : mn === dr ? 1 : 0, nz = mn === dt2 ? -1 : mn === db ? 1 : 0;
      if (nx || nz) { addSplat(wx + nx * 0.014, wy, wz + nz * 0.014, nx, nz, rand(0.7, 1.35), green, false); return; }
    }
  }
  // стены нет (или далеко / не по высоте) — лужа-брызги на полу за монстром
  let t = dy < -0.05 ? clamp(hy / -dy, 0.4, 3.5) : rand(1.0, 2.2);
  if (bb && best < Infinity) t = Math.min(t, best / (hc || 1) * 0.9);
  addSplat(hx + dx * t, 0, hz + dz * t, 0, 0, rand(0.5, 1.1), green, true);
}
// капли и взвесь: крупные тёмно-алые капли с гравитацией + мелкая кровавая взвесь; на полу оставляют следы
function spawnBlood(x, y, z, dx, dy, dz, n, green, power) {
  const fx = lvfx(), M = fx.mat[green ? 'acid' : 'blood'];
  for (let i = 0; i < n; i++) {
    const big = i < n * 0.45;
    let d; const cap = 150;
    if (fx.drops.length < cap) { d = { mesh: new THREE.Mesh(fx.ico, M.big), vx: 0, vy: 0, vz: 0, life: 0, big: true, sz: 1 }; lvGroup.add(d.mesh); fx.drops.push(d); }
    else { d = fx.drops.find(q => q.life <= 0); if (!d) break; }
    d.big = big; d.mesh.material = big ? M.big : M.mist;
    d.sz = big ? rand(0.028, 0.055) : rand(0.009, 0.02);
    const sp = (big ? rand(2.2, 5.2) : rand(1.2, 3.8)) * clamp(0.6 + power / 7, 0.7, 1.5), back = Math.random() < 0.28 ? -0.45 : 1;
    d.vx = dx * sp * back + rand(-1, 1) * (big ? 1.3 : 1.8); d.vy = dy * sp * back + rand(0.2, 2.2); d.vz = dz * sp * back + rand(-1, 1) * (big ? 1.3 : 1.8);
    d.life = big ? rand(0.9, 1.6) : rand(0.35, 0.75); d.max = d.life;
    d.mesh.position.set(x + rand(-0.04, 0.04), y + rand(-0.04, 0.04), z + rand(-0.04, 0.04));
    d.mesh.scale.setScalar(d.sz); d.mesh.visible = true; d.green = green;
  }
}
function spawnTracer(ax, ay, az, bx, by, bz) {
  const fx = lvfx(), dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
  if (L < 0.5) return;
  let tr = fx.tracers.find(q => q.life <= 0);
  if (!tr) {
    if (fx.tracers.length >= 28) return;
    const mesh = new THREE.Mesh(fx.box, fx.tracerMat); mesh.frustumCulled = false; mesh.renderOrder = 3; lvGroup.add(mesh);
    tr = { mesh, life: 0 }; fx.tracers.push(tr);
  }
  tr.ax = ax; tr.ay = ay; tr.az = az; tr.ux = dx / L; tr.uy = dy / L; tr.uz = dz / L; tr.L = L; tr.t = 0; tr.life = 1; tr.tail = Math.min(2.4, L * 0.7);
  tr.mesh.quaternion.setFromUnitVectors(_Z_AXIS, _tmpV.set(tr.ux, tr.uy, tr.uz)); tr.mesh.visible = true;   // +Z меша смотрит в точку попадания
}
function updateFx(dt) {
  const fx = lv && lv.fx; if (!fx) return;
  for (const d of fx.drops) {
    if (d.life <= 0) continue;
    d.life -= dt;
    if (d.life <= 0) { d.mesh.visible = false; continue; }
    const g = d.big ? 11 : 3.2, drag = d.big ? 0.4 : 3.2, k = Math.max(0, 1 - drag * dt);
    d.vy -= g * dt; d.vx *= k; d.vz *= k;
    const pos = d.mesh.position, ox = pos.x, oz = pos.z;
    pos.x += d.vx * dt; pos.y += d.vy * dt; pos.z += d.vz * dt;
    if (!d.big) d.mesh.scale.setScalar(d.sz * Math.max(0.15, d.life / d.max));
    if (pos.y <= 0.025) {
      d.life = 0; d.mesh.visible = false;
      if (d.big ? Math.random() < 0.75 : Math.random() < 0.18) addSplat(pos.x, 0, pos.z, 0, 0, d.big ? rand(0.1, 0.26) : rand(0.05, 0.1), d.green, true);   // след на полу
      continue;
    }
    if (d.big) {   // капля, влетевшая в стену, пропадает
      for (const b of lv.cols) if (pos.x > b.minX && pos.x < b.maxX && pos.z > b.minZ && pos.z < b.maxZ) { pos.x = ox; pos.z = oz; d.vx = d.vz = 0; break; }
    }
  }
  for (const tr of fx.tracers) {
    if (tr.life <= 0) continue;
    tr.t += dt; const head = Math.min(tr.L, 230 * tr.t), tail = Math.max(0, head - tr.tail);
    if (tail >= tr.L - 0.01) { tr.life = 0; tr.mesh.visible = false; continue; }
    const mid = (head + tail) / 2, len = Math.max(0.05, head - tail);
    tr.mesh.position.set(tr.ax + tr.ux * mid, tr.ay + tr.uy * mid, tr.az + tr.uz * mid);
    tr.mesh.scale.set(0.012, 0.012, len);
  }
}
const IMPACT = { pistol: 2.2, revolver: 3.6, rifle: 5.2, mosin: 6.2, asval: 2.0, ak74: 3.0 };
// реакция на попадание по живому монстру: вздрагивание + кровь (капли, взвесь, брызги на стене/полу) + отдача камеры
function fleshHit(m, hx, hy, hz, imp, green) {
  addFlinch(m, imp, hx, hy, hz);
  const big = imp.power > 4.5;
  spawnBlood(hx, hy, hz, imp.dx, imp.dy, imp.dz, big ? 22 : 14, green, imp.power);
  bloodBack(hx, hy, hz, imp.dx, imp.dy, imp.dz, green);
  if (imp.cam) {   // микро-тряска и лёгкий FOV-импульс при попадании в голову и из дробовика/винтовки
    if (imp.head) { player.shake = Math.max(player.shake, 0.55); player.fovKick = Math.max(player.fovKick, 3.4); }
    else if (imp.heavy) { player.shake = Math.max(player.shake, 0.32); player.fovKick = Math.max(player.fovKick, 1.9); }
  }
}
function hurtMonster(m, dmg, hx, hy, hz, fire, imp) {
  if (m.dead) return;
  m.hp -= dmg;
  const green = m.cfg.kind === 'spider' || m.cfg.voice === 'gurgle';
  if (!fire) {
    if (imp) fleshHit(m, hx, hy, hz, imp, green);
    else spawnParts(hx, hy, hz, 10, green ? 0x4f8a1e : 0x7a0e0e, 2.5, 0.8);
    sfx.hit();
  }
  $('cross').classList.add('hit'); setTimeout(() => $('cross').classList.remove('hit'), 120);
  if (m.hp <= 0) {
    m.dead = true; m.burn = 0; m.mesh.userData.eyeMat.color.setHex(0x000000);
    player.kills++; save.kills++; addDecal(m.x, m.z, m.cfg.scale < 1 ? 1.3 : 2.6);
    if (!save.bestiary) save.bestiary = {};
    const firstKill = !save.bestiary[m.type];
    save.bestiary[m.type] = (save.bestiary[m.type] || 0) + 1;
    for (const q of questKill(save, m.type)) setTimeout(() => toast('📜 Задание выполнено: ' + questTitle(q, ITEMS) + ' — сдайте торговцу', 'good'), 600);
    if (firstKill) { store(); setTimeout(() => toast('📕 Новая запись в альманахе: ' + m.cfg.name + ' (стол в убежище)', 'info'), 900); }
    if (!m.cfg.explode) startRagdoll(m, imp);   // импульс пули/взрыва + точка попадания (голова или корпус) → Verlet-регдолл
    if (!m.cfg.noLoot && !m.cfg.explode) makeCorpse(m);
    toast((m.cfg.kind && m.cfg.kind !== 'human' ? 'Убит: ' : 'Бывший убит: ') + m.cfg.name, 'good'); sfx.thud();
    if (m.cfg.explode) explodeMonster(m);
  } else {
    if (!fire) m.stun = 0.18;
    if (m.state !== 'chase') { m.state = 'chase'; m.lost = 0; m.lx = player.x; m.lz = player.z; alertNear(m); }
  }
}
/* ---------- Огонь, взрывы, плевки ---------- */
const FLAME_COLS = [new THREE.Color(0xfff1a8), new THREE.Color(0xff9a28), new THREE.Color(0xe0420a), new THREE.Color(0x1a0802)];
let flameGeo = null;
function flameP(x, y, z, vx, vy, vz, life, size) {
  if (!lv || !lvGroup) return;
  if (!flameGeo) { flameGeo = new THREE.IcosahedronGeometry(0.5, 0); SHARED_RES.add(flameGeo); }   // кэшированная геометрия — общий ресурс, не удаляется вместе с уровнем
  let q = lv.flames.find(f => f.life <= 0);
  if (!q) {
    if (lv.flames.length > 140) return;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const mesh = new THREE.Mesh(flameGeo, mat); lvGroup.add(mesh);
    q = { mesh, mat, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, spin: 0 }; lv.flames.push(q);
  }
  q.life = q.max = life * rand(0.8, 1.15); q.size = size; q.vx = vx; q.vy = vy; q.vz = vz; q.spin = rand(-4, 4);
  q.mesh.position.set(x, y, z); q.mesh.visible = true; q.mesh.rotation.set(rand(0, 6), rand(0, 6), 0);
}
function updateFlames(dt) {
  for (const q of lv.flames) {
    if (q.life <= 0) continue;
    q.life -= dt;
    if (q.life <= 0) { q.mesh.visible = false; continue; }
    const t = 1 - q.life / q.max, k = Math.max(0, 1 - 2.2 * dt);
    q.vx *= k; q.vy = q.vy * k + 1.8 * dt; q.vz *= k;
    q.mesh.position.x += q.vx * dt; q.mesh.position.y += q.vy * dt; q.mesh.position.z += q.vz * dt;
    q.mesh.scale.setScalar(q.size * (0.45 + t * 1.5)); q.mesh.rotation.x += q.spin * dt;
    const c = q.mat.color;
    if (t < 0.25) c.copy(FLAME_COLS[0]).lerp(FLAME_COLS[1], t / 0.25);
    else if (t < 0.6) c.copy(FLAME_COLS[1]).lerp(FLAME_COLS[2], (t - 0.25) / 0.35);
    else c.copy(FLAME_COLS[2]).lerp(FLAME_COLS[3], (t - 0.6) / 0.4);
    q.mat.opacity = 0.95 * (1 - t * t);
  }
}
function fireFlame() {
  const p = player;
  p.burst = Math.max(p.burst, 30); p.flashT = 0.12; p.shake = Math.max(p.shake, 0.08); sfx.flame();
  camera.getWorldDirection(_dir);
  const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
  const ox = camera.position.x + _dir.x * 0.75 + rx * 0.16, oy = camera.position.y + _dir.y * 0.75 - 0.2, oz = camera.position.z + _dir.z * 0.75 + rz * 0.16;
  const fe = aimE(), fsp = 1 - 0.6 * fe;   // при прицеливании струя уже и бьёт дальше
  for (let i = 0; i < 5; i++) {
    const sp = rand(14, 19) * (1 + 0.15 * fe);
    flameP(ox, oy, oz, _dir.x * sp + rand(-1.4, 1.4) * fsp, _dir.y * sp + rand(-1, 1.4) * fsp, _dir.z * sp + rand(-1.4, 1.4) * fsp, 0.5, rand(0.35, 0.6));
  }
  const hc = Math.hypot(_dir.x, _dir.z) || 1e-6, fx = _dir.x / hc, fz = _dir.z / hc;
  for (const m of lv.monsters) {
    if (m.dead) continue;
    const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz);
    if (d > 6.4 + 2 * fe) continue;
    if (d > 1.1 && (dx * fx + dz * fz) / d < 0.84 + 0.09 * fe) continue;
    if (!losClear(p.x, p.z, m.x, m.z)) continue;
    m.burn = 3.4;
    hurtMonster(m, 6.5, m.x, 1, m.z, true);
    if (!m.dead) { m.x += fx * 0.05; m.z += fz * 0.05; }
  }
}
function explodeMonster(m) {
  if (m.exploded) return;
  m.exploded = true; m.mesh.visible = false;
  const R = m.cfg.explode.r, p = player;
  for (let i = 0; i < 16; i++) { const a = rand(0, 6.28), sp = rand(2, 7); flameP(m.x, rand(0.5, 1.4), m.z, Math.cos(a) * sp, rand(0.5, 3), Math.sin(a) * sp, 0.8, rand(0.9, 1.7)); }
  spawnParts(m.x, 1, m.z, 30, 0xff8a2a, 6, 0.9, 2.2); spawnParts(m.x, 1, m.z, 16, 0x7a2a0e, 5, 1.1);
  addDecal(m.x, m.z, 4.8); sfx.boom();
  const d = Math.hypot(p.x - m.x, p.z - m.z);
  if (d < R && losClear(m.x, m.z, p.x, p.z)) hurtPlayer(m.cfg.explode.dmg * (1 - (d / R) * 0.6), 'acid');
  p.shake = Math.max(p.shake, clamp(3 - d * 0.25, 0, 3)); p.burst = Math.max(p.burst, 60);
  for (const o of lv.monsters) {
    if (o === m || o.dead) continue;
    const od = Math.hypot(o.x - m.x, o.z - m.z);
    if (od < R && losClear(m.x, m.z, o.x, o.z)) { o.burn = 2.5; hurtMonster(o, 75 * (1 - (od / R) * 0.5), o.x, 1, o.z, true, { dx: (o.x - m.x) / (od || 1), dy: 0.55, dz: (o.z - m.z) / (od || 1), power: 9 * (1 - (od / R) * 0.6), x: m.x, y: 0.8, z: m.z, head: false }); if (!o.dead) o.stun = 0.5; }
  }
  alertNear(m);
}
function fireSpit(m) {
  const p = player, sc = m.cfg.scale;
  const ox = m.x + Math.sin(m.yaw) * 0.4, oz = m.z + Math.cos(m.yaw) * 0.4, oy = 1.35 * sc;
  const ty = Math.max(0.55, p.eye - 0.35), dx = p.x - ox, dz = p.z - oz, dy = ty - oy, L = Math.hypot(dx, dy, dz) || 1, sp = 9.5;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xa6ff3a, fog: false }));
  mesh.position.set(ox, oy, oz); lvGroup.add(mesh);
  lv.projs.push({ mesh, x: ox, y: oy, z: oz, vx: dx / L * sp, vy: dy / L * sp, vz: dz / L * sp, life: 3, dmg: m.cfg.spit.dmg, tr: 0 });
  sfx.spit();
}
function updateProjs(dt) {
  const p = player;
  for (let i = lv.projs.length - 1; i >= 0; i--) {
    const q = lv.projs[i], nx = q.x + q.vx * dt, ny = q.y + q.vy * dt, nz = q.z + q.vz * dt;
    q.life -= dt; let dead = q.life <= 0 || ny < 0.05 || ny > 3.3, hit = false;
    if (!dead) {
      const dl = Math.hypot(nx - q.x, nz - q.z);
      if (dl > 1e-6 && (rayCols(q.x, q.z, (nx - q.x) / dl, (nz - q.z) / dl, dl) < dl || !losClear(q.x, q.z, nx, nz))) dead = true;
    }
    if (!dead && Math.hypot(nx - p.x, nz - p.z) < 0.55 && ny > p.eye - 1.45 && ny < p.eye + 0.25) { hit = true; dead = true; }
    q.x = nx; q.y = ny; q.z = nz; q.mesh.position.set(nx, ny, nz);
    q.tr -= dt; if (q.tr <= 0) { q.tr = 0.05; spawnParts(nx, ny, nz, 1, 0x7dff3a, 0.4, 0.35); }
    if (dead) {
      spawnParts(nx, ny, nz, 9, 0x7dff3a, 2.4, 0.5);
      lvGroup.remove(q.mesh); q.mesh.geometry.dispose(); q.mesh.material.dispose(); lv.projs.splice(i, 1);
      if (hit) { hurtPlayer(q.dmg, 'acid'); toast(gearAcidRes() > 0.3 ? 'Кислота! Защита гасит удар' : 'Кислота!', 'bad'); }
    }
  }
}
const _dir = new THREE.Vector3();
const SHOT = {
  pistol: { burst: 42, kick: 1, shake: 0.25, pitch: 0.018, sp: 0.012, csp: 0.004, pellets: 1, pierce: 1 },
  rifle: { burst: 62, kick: 1.7, shake: 0.6, pitch: 0.034, sp: 0.004, csp: 0.0008, pellets: 1, pierce: 2 },
  shotgun: { burst: 64, kick: 2.1, shake: 0.9, pitch: 0.05, sp: 0.06, csp: 0.045, pellets: 7, pierce: 1 },
  asval: { burst: 11, kick: 0.55, shake: 0.12, pitch: 0.0075, sp: 0.016, csp: 0.006, pellets: 1, pierce: 1 },
  revolver: { burst: 56, kick: 1.5, shake: 0.42, pitch: 0.03, sp: 0.008, csp: 0.003, pellets: 1, pierce: 1 },
  ak74: { burst: 58, kick: 0.85, shake: 0.26, pitch: 0.012, sp: 0.02, csp: 0.008, pellets: 1, pierce: 1 },
  mosin: { burst: 66, kick: 1.9, shake: 0.7, pitch: 0.038, sp: 0.005, csp: 0.001, pellets: 1, pierce: 2 }
};
// урон пули: [в тело, в голову]
const GUN_DMG = { pistol: [34, 95], revolver: [64, 150], rifle: [100, 230], mosin: [118, 260], ak74: [29, 82], asval: [24, 64] };
const AUTO_JITTER = { asval: 1, ak74: 1 };
for (const id in WEAPONS) { const W = WEAPONS[id]; if (!W.base || W.melee) continue; SHOT[id] = { ...SHOT[W.base], ...(W.shot || {}) }; GUN_DMG[id] = W.dmg || GUN_DMG[W.base]; if (AUTO_JITTER[W.base]) AUTO_JITTER[id] = 1; }
/* ---------- Гильзы: вылетают из оружия и падают на пол ---------- */
const _cp = new THREE.Vector3(), _cv = new THREE.Vector3();
let clinkAt = 0;
const getCasings = () => lv && (lv.casings || (lv.casings = createCasings(lvGroup)));
// kind — id оружия; port — точка выброса в системе камеры; drop — гильза просто выпадает вниз (барабан револьвера)
function ejectCasing(kind, drop = false) {
  if (state !== 'sortie' || !lv) return;
  const cs = getCasings(); if (!cs) return;
  camera.updateMatrixWorld();
  if (drop) { _cp.set(rand(0.05, 0.16), -0.26, -0.38); _cv.set(rand(-0.3, 0.5), rand(-0.2, 0.3), rand(-0.2, 0.3)); }
  else { _cp.set(0.17, -0.07, -0.52); _cv.set(rand(1.5, 2.6), rand(1.1, 2.0), rand(-0.1, 0.8)); }
  camera.localToWorld(_cp); _cv.applyQuaternion(camera.quaternion);
  _cv.x += player.vx * 0.5; _cv.z += player.vz * 0.5;
  cs.eject(_cp, _cv, kind);
}
// звон гильзы о пол: громкость и сторона зависят от расстояния и направления
function casingImpact(c, k) {
  const now = performance.now() / 1000;
  if (!AC || now - clinkAt < 0.03) return; clinkAt = now;
  const dx = c.mesh.position.x - camera.position.x, dz = c.mesh.position.z - camera.position.z, d = Math.hypot(dx, dz);
  const vol = 0.05 * k * clamp(1 - d / 16, 0, 1); if (vol < 0.002) return;
  const pan = clamp((dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / (d || 1), -1, 1) * 0.8;
  if (c.kind === 'shotgun') { tone(rand(420, 560), 0.09, 'triangle', vol * 1.5, -160, pan); }
  else { const f = rand(3000, 4600); tone(f, 0.1, 'sine', vol, -f * 0.2, pan); tone(f * 1.52, 0.06, 'sine', vol * 0.5, -f * 0.3, pan); }
}
function shoot() {
  const p = player, W = cw();
  if (W.melee) { melee(); return; }
  if (BASE(p.weapon) === 'shotgun' && p.reloadT > 0 && p.mag > 0 && p.gunCD <= 0) { p.reloadT = 0; WA.stopReload(); }   // можно прервать зарядку выстрелом
  if (p.gunCD > 0 || p.reloadT > 0 || p.swingT > 0) return;
  if (p.mag <= 0) {
    p.gunCD = 0.3; WA.dry(p.weapon);
    if (bagCount(W.ammo) > 0) reload();
    else toast(`${ITEMS[W.ammo].name}: закончились! ${W.slot === 'pistol' ? `Бейте ${WEAPONS[p.melee].name.toLowerCase()} (${bindName('melee')})` : 'Смените оружие (' + bindName('w1') + '–' + bindName('w3') + ')'}`, 'bad');
    return;
  }
  p.mag--; p.gunCD = W.cd;
  if (p.weapon === 'flame') { fireFlame(); if (p.mag === 0 && bagCount(W.ammo) > 0) toast(`Бак пуст — ${bindName('reload')}`, 'info'); return; }
  const id = p.weapon, bid = BASE(id), S = SHOT[id], ae = aimE(), AM = AIM[id];
  p.burst = Math.max(p.burst, S.burst); p.kick = S.kick * (1 - 0.35 * ae); p.flashT = 0.06; p.shake = Math.max(p.shake, S.shake * (1 - 0.4 * ae));
  p.pitch += S.pitch * (1 - (1 - AM.recoil) * ae) * (AUTO_JITTER[id] ? rand(0.6, 1.4) : 1); p.yaw += AUTO_JITTER[id] ? rand(-0.0025, 0.0025) : 0; sfx[id === 'pistol' ? 'shot' : id]();
  if (bid === 'rifle' || bid === 'mosin') { p.cycleDelay = 0.12; p.cycleT = 0; p.cycleDur = bid === 'mosin' ? 1.0 : 0.9; } else if (bid === 'shotgun') { p.cycleDelay = 0.2; p.cycleT = 0; p.cycleDur = 0.62; }
  // гильза: у автоматики и пистолета — сразу; у винтовок и помпы — при перезатворе; у револьвера — при перезарядке барабана
  if (bid === 'rifle' || bid === 'mosin') getCasings().later(bid === 'mosin' ? 0.5 : 0.45, () => ejectCasing(id));
  else if (bid === 'shotgun') getCasings().later(0.5, () => ejectCasing(id));
  else if (bid !== 'revolver') ejectCasing(id);
  camera.getWorldDirection(_dir);
  const base = _dir.clone(), o = camera.position, sp = (p.crouch ? S.csp : S.sp) * (1 - (1 - AM.spread) * ae), hits = new Map();
  const mzO = muzzles[id] ? muzzles[id].getWorldPosition(_mzp) : null, nTr = bid === 'shotgun' ? 3 : 1;   // трассеры: от дула до точки попадания
  p.inspectOn = false;
  for (let k = 0; k < S.pellets; k++) {
    const d = base.clone();
    d.x += rand(-sp, sp); d.y += rand(-sp, sp); d.z += rand(-sp, sp); d.normalize();
    const hc = Math.hypot(d.x, d.z) || 1e-6;
    const wd = rayCols(o.x, o.z, d.x / hc, d.z / hc, 70) / hc;
    const list = [];
    for (const m of lv.monsters) {
      if (m.dead) continue;
      let bt = Infinity, bh = false;
      for (const sph of spheres(m)) { const t = raySphere(o, d, sph.c, sph.r); if (t !== null && t < bt) { bt = t; bh = !!sph.head; } }
      if (bt < Infinity) list.push({ m, t: bt, head: bh });
    }
    list.sort((x, y) => x.t - y.t);
    let n = 0, endT = Math.min(wd, 70);
    for (const h of list) {
      if (h.t >= wd || n >= S.pierce) break;
      let dm = bid === 'shotgun' ? (h.head ? 32 : 17) * clamp(1.3 - h.t / 15, 0.22, 1) : GUN_DMG[id][h.head ? 1 : 0];
      if (n > 0) dm *= 0.6;
      const a = hits.get(h.m) || { dmg: 0, x: 0, y: 0, z: 0, dx: d.x, dz: d.z, sx: 0, sy: 0, sz: 0, head: false, n: 0, t: 99 };
      a.dmg += dm; a.x = o.x + d.x * h.t; a.y = o.y + d.y * h.t; a.z = o.z + d.z * h.t; hits.set(h.m, a); n++;
      a.sx += d.x; a.sy += d.y; a.sz += d.z; a.n++; if (h.head) a.head = true; a.t = Math.min(a.t, h.t); endT = h.t;
    }
    if (!n && wd < 70 && k === 0) WA.wall();
    if (!n && wd < 70) spawnParts(o.x + d.x * wd, o.y + d.y * wd, o.z + d.z * wd, bid === 'shotgun' ? 2 : 5, 0xffcf80, 2, 0.35, 2.4);
    if (mzO && k < nTr) spawnTracer(mzO.x, mzO.y, mzO.z, o.x + d.x * endT, o.y + d.y * endT, o.z + d.z * endT);
  }
  for (const [m, a] of hits) {
    const L = Math.hypot(a.sx, a.sy, a.sz) || 1, heavy = bid === 'shotgun' || bid === 'rifle' || bid === 'mosin';
    // дробовик в упор бьёт сильнее всего; сила падает с дистанцией
    const power = bid === 'shotgun' ? Math.min(9.5, 1.6 * a.n * clamp(1.3 - a.t / 9, 0.2, 1)) : (IMPACT[bid] ?? 3);
    const imp = { dx: a.sx / L, dy: a.sy / L, dz: a.sz / L, power, x: a.x, y: a.y, z: a.z, head: a.head, cam: true, heavy };
    hurtMonster(m, a.dmg, a.x, a.y, a.z, false, imp);
    if (bid === 'shotgun' && !m.dead) { m.stun = 0.4; m.x += a.dx * 0.5; m.z += a.dz * 0.5; resolve(m, 0.42); }
    if ((bid === 'rifle' || bid === 'mosin') && !m.dead) m.stun = 0.3;
    if (bid === 'revolver' && !m.dead) m.stun = 0.18;
  }
  if (p.mag === 0 && bagCount(W.ammo) > 0) toast(`Магазин пуст — ${bindName('reload')}`, 'info');
}
function reload() {
  const p = player, W = cw();
  if (W.melee || p.reloadT > 0 || p.mag >= W.mag || bagCount(W.ammo) <= 0) return false;
  let dur = W.reload;
  if (BASE(p.weapon) === 'shotgun') { const n = Math.min(W.mag - p.mag, bagCount(W.ammo)); p.reloadN = n; dur = 0.35 + n * 0.42 + 0.6; }
  if (BASE(p.weapon) === 'revolver' && p.mag < W.mag) { const spent = W.mag - p.mag; getCasings().later(0.85, () => { for (let i = 0; i < spent; i++) ejectCasing('revolver', true); }); }
  p.reloadT = p.reloadMax = dur; p.cycleT = -1; p.cycleDelay = 0; p.inspectOn = false; return true;
}
function melee() {
  const p = player, id = p.melee, M = MELEE[id];
  if (p.meleeCD > 0 || p.reloadT > 0) return;
  p.swingVar = p.swingVar === 0 ? 1 : 0; p.inspectOn = false;   // удары чередуются: справа-налево / слева-направо
  p.meleeCD = M.cd; p.swingT = p.swingMax = M.swing; p.burst = Math.max(p.burst, M.noise); sfx.swing(id);
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), targets = [];
  for (const m of lv.monsters) {
    if (m.dead) continue;
    const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz);
    if (d < M.range * Math.max(1, m.cfg.scale * 0.8) && (dx * fx + dz * fz) / (d || 1) > M.dot && losClear(p.x, p.z, m.x, m.z)) targets.push({ m, d });
  }
  targets.sort((a, b) => a.d - b.d);
  let sneakKills = 0;
  for (const { m } of targets.slice(0, M.hits)) {
    const unaware = M.sneak && m.state !== 'chase', dmg = unaware ? M.dmg * M.sneak : M.dmg;
    hitKind = id; hurtMonster(m, dmg, m.x, 1.2, m.z, false, { dx: fx, dy: 0.12, dz: fz, power: 3 + M.push * 3, x: m.x, y: 1.2, z: m.z, head: false }); hitKind = null;
    if (unaware && m.dead) sneakKills++;
    if (!m.dead) { m.stun = M.stun; m.x += fx * M.push; m.z += fz * M.push; resolve(m, 0.42); }
    if (M.shock) { spawnParts(m.x, 1.2, m.z, 10, 0x7fe0ff, 3.2, 0.45); WA.zap(1); }   // электро-дубинка бьёт током
    p.shake = Math.max(p.shake, 0.4);
  }
  if (sneakKills) { p.burst = Math.min(p.burst, 5); toast('🔪 Бесшумное убийство', 'good'); }
}
function applyHeal(id) {
  const p = player;
  p.hp = Math.min(p.maxHp, p.hp + HEAL[id]); sfx.heal();
  toast(`${ITEMS[id].name}: +${HEAL[id]} здоровья`, 'good');
}
function heal() {
  const p = player;
  if (p.hp >= p.maxHp) { toast('Здоровье полное', 'info'); return; }
  const miss = p.maxHp - p.hp, b = bagCount('band'), m = bagCount('meds');
  let id = null;
  if (b > 0 && (miss <= 30 || m === 0)) id = 'band'; else if (m > 0) id = 'meds';
  if (!id) { toast('Нет аптечек и бинтов', 'bad'); return; }
  bagRemove(id, 1); applyHeal(id); invChanged();
}
const CAF_TIME = 60, CAF_REGEN = 2.2;
// Энергетик: 60 секунд улучшенного восстановления выносливости
function drinkEnergy() {
  const p = player;
  if (state !== 'sortie') { toast('Энергетик пригодится на вылазке', 'info'); return false; }
  if (bagCount('energy') <= 0) { toast('Нет энергетиков — их делают на верстаке из воды и кофеина', 'bad'); return false; }
  bagRemove('energy', 1); p.caf = CAF_TIME; sfx.heal();
  toast('🥤 Энергетик: выносливость восстанавливается быстрее 60 с', 'good'); invChanged();
  return true;
}
const INSPECT_DUR = 2.9;
// T — осмотр оружия: ствол боком к камере, пальцы перебирают, затвор слегка проходит назад; любое действие прерывает осмотр
function toggleInspect() {
  const p = player;
  if (p.inspectOn) { p.inspectOn = false; return; }
  if (p.reloadT > 0 || p.swingT > 0 || p.drawT < 0.8 || aimE() > 0.1 || fireHeld) return;
  p.inspectOn = true; p.inspectT = 0;
}
function toggleFlash() {
  const p = player;
  if (!p.flash && p.batt <= 0 && bagCount('batt') <= 0) { toast('Нет батарей', 'bad'); return; }
  p.flash = !p.flash; sfx.empty();
  if (p.flash && p.batt <= 0) swapBattery();
}
function swapBattery() {
  const p = player;
  if (bagCount('batt') > 0) { bagRemove('batt', 1); p.batt = 100; toast('Батарея фонаря заменена', 'info'); invChanged(); return true; }
  return false;
}

/* ====================== ИНТЕРФЕЙС ВНУТРИ ИГРЫ ====================== */
function toast(msg, cls = 'info') {
  const d = document.createElement('div'); d.className = 'toast ' + cls; d.textContent = msg;
  const box = $(state === 'hub' ? 'hToasts' : 'toasts'); box.appendChild(d);
  while (box.children.length > 5) box.removeChild(box.firstChild);
  setTimeout(() => d.remove(), 3800);
}
let noteTimer = 0;
function showNote(i) {
  $('noteTitle').textContent = '📄 ' + NOTES[i][0]; $('noteText').textContent = NOTES[i][1];
  show('noteBox'); clearTimeout(noteTimer); noteTimer = setTimeout(() => show('noteBox', false), 12000);
}
function recordNote(i) {
  if (!save.notes.includes(i)) { save.notes.push(i); store(); }
  invNote = i; showNote(i);
}
function objective() {
  const p = player, n = lv.lockedTotal || 0;
  if (lv.inRefuge && lv.cur && lv.cur.shop) return '◆ Лавка торговца: подойдите к прилавку · выход — дверь у входа';
  if (lv.inRefuge && lv.cur && lv.cur.depot) return '◆ Армейский склад: обыщите ящики · выход — тяжёлая дверь у входа';
  if (lv.inRefuge) return '◆ Убежище выжившего: обыщите запасы' + (lv.fixes && lv.fixes.some(f => !f.depot && !f.fix.done) ? ' · откройте кодовый сейф (код — на номерной станции)' : '') + ' · выход — тяжёлая дверь у входа';
  const sig = (lv.fixes || []).filter(f => !f.fix.done);
  const sigTxt = sig.length ? ' · 📡 ' + sig.map(f => `${sqName(f.asx, f.asz)}: ${f.depot ? 'склад (код на двери)' : 'убежище'}`).join(', ') : '';
  if (lv.surf) return `◆ ${lv.surf.name}: обыскивайте местность, ищите армейские склады (там экипировка) · вернуться — зелёный люк, откуда вы вылезли${n ? ` · вскрыто сейфов и шкафов: ${p.opened}/${n}` : ''}`;
  return `◆ Обыскивайте сеть и возвращайтесь к зелёному шлюзу${n ? ` · вскрыто сейфов и шкафов: ${p.opened}/${n}` : ''}${sigTxt}`;
}
const mini = $('mini'), mc = mini.getContext('2d');
function drawMini() {
  if (lv.inRefuge && lv.cur) { drawRefugeMini(); return; }
  const S = mini.width, N = lv.N, sc = S / (N * CELL), cs = CELL * sc;
  const ex = (x, z) => x >= 0 && z >= 0 && x < N && z < N && lv.exp[z][x];
  mc.clearRect(0, 0, S, S); mc.fillStyle = 'rgba(0,0,0,.65)'; mc.fillRect(0, 0, S, S);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (lv.exp[z][x]) {
    mc.fillStyle = ZONES[lv.zone[z * N + x]].color + '4d'; mc.fillRect(x * cs, z * cs, cs, cs);
  }
  mc.strokeStyle = 'rgba(190,210,220,.9)'; mc.lineWidth = 1.5; mc.beginPath();
  for (let z = 0; z <= N; z++) for (let x = 0; x < N; x++) if (lv.H[z][x] && (ex(x, z) || ex(x, z - 1))) { mc.moveTo(x * cs, z * cs); mc.lineTo((x + 1) * cs, z * cs); }
  for (let z = 0; z < N; z++) for (let x = 0; x <= N; x++) if (lv.V[z][x] && (ex(x, z) || ex(x - 1, z))) { mc.moveTo(x * cs, z * cs); mc.lineTo(x * cs, (z + 1) * cs); }
  mc.stroke();
  for (const it of lv.items) {
    if (it.kind !== 'box' || it.corpse || it.refuge || !ex(cellOf(it.x), cellOf(it.z))) continue;
    if (it.locked || it.doors) {   // сейфы и армейские шкафы — крупнее, цвет по типу
      const col = { safeS: '#c5ccd3', safeM: '#2b2d33', safeG: '#ffd34a', armyLocker: '#a9c46a', genPanel: '#ff9a3a' }[it.ckind] || '#ccc';
      mc.fillStyle = it.searched ? '#35c26a' : col; mc.fillRect(it.x * sc - 3, it.z * sc - 3, 6, 6);
      mc.strokeStyle = it.searched ? '#1d6b3a' : (it.ckind === 'safeM' ? '#e8e8e8' : '#111'); mc.lineWidth = 1; mc.strokeRect(it.x * sc - 3, it.z * sc - 3, 6, 6);
      continue;
    }
    mc.fillStyle = it.searched ? (it.items.length ? '#35c26a' : '#666') : '#ff9a3a'; mc.fillRect(it.x * sc - 1.5, it.z * sc - 1.5, 3, 3);
  }
  mc.fillStyle = '#4ade80'; mc.fillRect(0, (CELL / 2 - 1.5) * sc, 4, 3 * sc);
  // координаты с радио: сетка 5×5 (А–Д / 1–5) и пульсирующий квадрат цели
  if (lv.fixes && lv.fixes.length) {
    const q = S / 5; mc.save(); mc.font = '9px monospace'; mc.fillStyle = 'rgba(255,200,110,.85)'; mc.textAlign = 'center';
    mc.strokeStyle = 'rgba(255,190,70,.22)'; mc.lineWidth = 1; mc.beginPath();
    for (let i = 1; i < 5; i++) { mc.moveTo(i * q, 0); mc.lineTo(i * q, S); mc.moveTo(0, i * q); mc.lineTo(S, i * q); }
    mc.stroke();
    for (let i = 0; i < 5; i++) { mc.fillText(['А', 'Б', 'В', 'Г', 'Д'][i], i * q + q / 2, 9); mc.fillText(String(i + 1), 6, i * q + q / 2 + 3); }
    const pulse = 0.55 + 0.45 * Math.sin(time * 4);
    for (const f of lv.fixes) {
      if (f.fix.done || (!f.depot && f.room.visited && !lv.items.some(c => c.codeLock === f.fix))) continue;
      mc.strokeStyle = `rgba(255,170,40,${pulse})`; mc.lineWidth = 2; mc.setLineDash([5, 3]); mc.strokeRect(f.asx * q + 2, f.asz * q + 2, q - 4, q - 4);
      mc.setLineDash([]); mc.fillStyle = `rgba(255,170,40,${0.12 + 0.12 * pulse})`; mc.fillRect(f.asx * q + 2, f.asz * q + 2, q - 4, q - 4);
      mc.fillStyle = '#ffd98a'; mc.fillText(f.depot ? '🪖' : '🏚', f.asx * q + q / 2, f.asz * q + q / 2 + 4);
    }
    mc.restore();
  }
  mc.save(); mc.translate(player.x * sc, player.z * sc); mc.rotate(-player.yaw);
  mc.fillStyle = '#fff'; mc.beginPath(); mc.moveTo(0, -6); mc.lineTo(4.5, 5); mc.lineTo(-4.5, 5); mc.closePath(); mc.fill(); mc.restore();
}
let hudWb = '', hudMg = '', hudInv = '', lastScope = -1, lastScopeKind = '', lastCross = -1;
const el = { hp: $('hpBar'), st: $('stBar'), bt: $('btBar'), nz: $('noiseBar') };
function updateHUD() {
  const p = player;
  el.hp.style.width = (p.hp / p.maxHp * 100) + '%'; $('hpTxt').textContent = Math.ceil(p.hp);
  el.st.style.width = (p.stam / p.maxStam * 100) + '%'; el.st.style.background = p.exhausted ? '#a05030' : p.caf > 0 ? '#9cff7a' : '#e0b83d';
  // иконка действующего эффекта (кофеин) с кольцом оставшегося времени
  const fx = $('fxCaf');
  if (p.caf > 0) {
    const sec = Math.ceil(p.caf), pc = Math.round(p.caf / CAF_TIME * 100);
    if (fx.classList.contains('off')) { fx.classList.remove('off'); fx.innerHTML = `<span class="fxi">${ico('energy')}</span><b class="fxt"></b>`; }
    if (fx._pc !== pc) { fx._pc = pc; fx.style.setProperty('--p', pc + '%'); }
    if (fx._sec !== sec) { fx._sec = sec; fx.lastChild.textContent = sec + ' с'; }
    fx.classList.toggle('low', p.caf < 10);
  } else if (!fx.classList.contains('off')) { fx.classList.add('off'); fx._sec = fx._pc = -1; }
  el.bt.style.width = (p.flash || p.batt > 0 ? p.batt : 0) + '%'; el.bt.style.opacity = p.flash ? 1 : 0.45;
  el.nz.style.width = clamp(p.noise / 42 * 100, 4, 100) + '%';
  el.nz.style.background = p.noise > 25 ? '#ff5a4a' : p.noise > 10 ? '#f0c14a' : '#8fe3a0';
  const W = cw();
  const mg = W.melee ? ico('swords') : p.reloadT > 0 ? '…' : String(p.mag); if (mg !== hudMg) { hudMg = mg; $('magTxt').innerHTML = mg; }
   $('ammoTxt').textContent = W.melee ? '∞' : bagCount(W.ammo);
  const wb = SLOTS.map((sl, i) => { const id = slotWeapon(sl.id); return `<span class="wslot ${id && id === p.weapon ? 'on' : ''} ${id ? '' : 'none'}"><b>${i + 1}</b>${id ? WEAPONS[id].icon : '·'}</span>`; }).join('');
  if (wb !== hudWb) { hudWb = wb; $('wpnBar').innerHTML = wb; }
  $('wpnTxt').textContent = cw().short;
  const invHtml = `${ico('food')}${bagCount('food')}  ${ico('meds')}${bagCount('meds')}  ${ico('band')}${bagCount('band')}  ${ico('scrap')}${bagCount('scrap')}  ${ico('powder')}${bagCount('powder')}  ${ico('wood')}${bagCount('wood')}  ${ico('batt')}${bagCount('batt')}  ${ico('energy')}${bagCount('energy')}  ${ico('pick')}${bagCount('pick')}${p.hasKey ? '  ' + ico('key') : ''}  · ${ico('backpack')}${p.bag.length}/${p.bagCap}`;
  if (invHtml !== hudInv) { hudInv = invHtml; $('invTxt').innerHTML = invHtml; }
  $('objective').textContent = objective();
  const zk = lv.curZone && ZONES[lv.curZone];
  $('zoneInfo').innerHTML = zk ? `<span class="zonedot" style="background:${zk.color}"></span>${zk.name}` : '';
  const t = Math.floor(lv.time);
  $('sortieInfo').textContent = `Вылазка №${save.sorties + 1} · ${lv.surf ? `поверхность: ${lv.surf.icon} ${lv.surf.name} · опасность ${lv.surf.danger}/5` : `сеть ${NET_SIZES[lv.sizeKey].name} (${lv.N}×${lv.N})`} · ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')} · бывших вокруг: ${lv.monsters.filter(m => !m.dead).length}`;
}

/* ====================== ИНВЕНТАРЬ: ИНТЕРФЕЙС ====================== */
const itemName = s => (s.id === 'note' ? NOTES[s.ref][0] : ITEMS[s.id].name);
function slotsHTML(list, cap, side) {
  let h = '';
  for (let i = 0; i < cap; i++) {
    const s = list[i];
    if (!s) { h += '<div class="slot empty"></div>'; continue; }
    const d = ITEMS[s.id], sel = invSel && invSel.side === side && invSel.idx === i;
    h += `<div class="slot ${sel ? 'sel' : ''} ${s.id === 'key' || KEEP_ITEMS.includes(s.id) ? 'key' : ''}" data-slot="1" data-side="${side}" data-idx="${i}" title="${itemName(s)}">
      <span class="ic">${d.icon}</span>${s.n > 1 ? `<span class="n">${s.n}</span>` : ''}<span class="nm">${itemName(s)}</span></div>`;
  }
  return h;
}
function playerLook() {
  const p = player, u = save.up;
  return {
    weapon: p.weapon, weaponName: cw().name, primary: slotWeapon('primary'), sidearm: slotWeapon('pistol'), melee: p.melee, hp: p.hp, maxHp: p.maxHp, flash: p.flash, batt: p.batt,
    bagCap: p.bagCap, bagUsed: p.bag.length,
    up: { light: u.light | 0, stam: u.stam | 0, boots: u.boots | 0 },
    gear: { suit: gearIn('suit'), vest: gearIn('vest'), helmet: gearIn('helmet'), mask: gearIn('mask'), pack: gearIn('pack') },
    has: { food: bagCount('food'), meds: bagCount('meds'), band: bagCount('band'), batt: bagCount('batt'), key: bagCount('key'), bpVal: BP_ITEMS.reduce((a, k) => a + bagCount(k), 0) }
  };
}
const wStatsHTML = st => `<div class="wstats">${st.map(([n, v]) => `<div><span>${n}</span><i><b style="width:${v}%"></b></i></div>`).join('')}</div>`;
function weaponInfo(id) {
  if (id === 'pistol') return PISTOL_CARD;
  if (id === 'pipe') return PIPE_CARD;
  return WCRAFT.find(w => w.id === id) || TRADE_CARDS.find(w => w.id === id) || { name: WEAPONS[id].name, desc: '', stats: [] };
}
function equipHTML() {
  const p = player;
  return SLOTS.map((sl, i) => {
    const id = slotWeapon(sl.id), W = id && WEAPONS[id], sel = invSel && invSel.side === 'eq' && invSel.slot === sl.id;
    const sub = !W ? 'пусто' : W.melee ? 'ближний бой · ∞' : state === 'sortie' ? `${p.mags[id]}/${W.mag} + ${bagCount(W.ammo)}` : `маг. ${W.mag} · в инв. ${bagCount(W.ammo)}`;
    return `<div class="eqslot ${sel ? 'sel' : ''} ${W ? '' : 'none'} ${id && id === p.weapon ? 'on' : ''}" data-eq="${sl.id}" title="${sl.name}">
      <span class="eqk">${kbd('w' + (i + 1))}</span><span class="eqt">${sl.short}</span>
      <span class="eqic">${W ? W.icon : '＋'}</span><span class="eqn">${W ? W.name : 'пусто'}</span><span class="eqa">${sub}</span></div>`;
  }).join('');
}
// оружие этого слота, которое лежит в рюкзаке (и на открытой стойке) и может быть экипировано
function storedFor(slot) {
  const out = [], add = list => { for (const s of list) { const w = ITEMS[s.id] && ITEMS[s.id].wp; if (w && WEAPONS[w].slot === slot) out.push(w); } };
  add(curBag()); if (state === 'hub' && invCont && invCont.rack) add(invCont.items);
  const st = slot === 'pistol' ? 'pistol' : slot === 'melee' ? 'pipe' : null;
  if (st && slotWeapon(slot) !== st) out.push(st);
  return out;
}
function eqDetailHTML(slot) {
  if (GEAR_SLOT_IDS.includes(slot)) return gearDetailHTML(slot);
  const sl = SLOTS.find(x => x.id === slot), id = slotWeapon(slot), W = id && WEAPONS[id], p = player, sortie = state === 'sortie';
  const alts = storedFor(slot);
  const altBtns = alts.map(o => `<button class="btn sm" data-act="equip" data-id="${o}">⇄ ${WEAPONS[o].icon} ${WEAPONS[o].name}</button>`).join('');
  const hint = racksL().length
    ? (sortie ? '' : 'Оружие со стойки: подойдите к ней и нажмите ' + bindName('interact') + ' — выберите оружие и нажмите «Экипировать».')
    : 'Стойки для оружия нет — каждое неэкипированное оружие занимает ячейку инвентаря. Стойку делают на верстаке (вкладка «Мебель»).';
  if (!W) return `<div class="flex gap-3 items-start"><div class="text-4xl">＋</div><div class="flex-1"><div class="font-bold">${sl.name} — пусто</div>
    <div class="text-white/65 text-xs my-1">${alts.length ? 'Можно экипировать из инвентаря:' : (sl.empty || 'Нет оружия для этого слота.') + ' Соберите оружие на верстаке — оно появится в инвентаре или на стойке.'}</div>
    <div class="flex flex-wrap gap-2 mt-2">${altBtns}</div><div class="text-[10px] text-white/45 mt-1.5">${hint}</div></div></div>`;
  const info = weaponInfo(id), btn = [];
  if (sortie && p.weapon !== id) btn.push(`<button class="btn sm main" data-act="hold">✋ Взять в руки <kbd>${bindName('w' + (SLOTS.indexOf(sl) + 1))}</kbd></button>`);
  if (!isStarter(id)) btn.push(`<button class="btn sm" data-act="unequip">⇩ Снять (${sortie || !racksL().some(r => r.items.length < RACK.cap) ? 'в инвентарь' : 'на стойку'})</button>`);
  const foot = alts.length ? '<div class="text-[10px] text-white/45 mt-1.5">Кнопки ниже заменят оружие в слоте — прежнее вернётся на то же место (в ячейку или на стойку).</div>' : `<div class="text-[10px] text-white/45 mt-1.5">${isStarter(id) && slot !== 'melee' && slot !== 'pistol' ? '' : 'Других подходящих предметов нет. '}${hint}</div>`;
  return `<div class="flex gap-3 items-start"><div class="text-4xl">${W.icon}</div><div class="flex-1">
    <div class="font-bold">${info.name}${sortie && p.weapon === id ? ' <span class="text-emerald-300 text-xs">· в руках</span>' : ''}<span class="text-white/40 text-xs"> · ${sl.name}</span></div>
    <div class="text-white/65 text-xs my-1">${info.desc}</div>${wStatsHTML(info.stats)}
    <div class="flex flex-wrap gap-2 mt-2">${btn.join('')}${altBtns}</div>${foot}</div></div>`;
}
// «Инвентарь убежища» — это просто учёт (как стеллаж): сколько каких ресурсов лежит в ящиках на территории убежища.
// Взять что-то отсюда нельзя: ресурсы забирают прямо из ящиков (подойти к ящику и нажать «взаимодействие»).
function baseEntries() {
  const out = [];
  for (const k of STASH_KEYS) if ((save[k] | 0) > 0) out.push({ id: k, n: save[k] | 0 });
  return out;
}
function baseTabHTML() {
  const crates = crateRecs(), ents = baseEntries(), un = hubUnplaced();
  const used = crates.reduce((a, r) => a + r.items.length, 0), total = crates.reduce((a, r) => a + CRATES[r.id].cap, 0);
  const cells = ents.map(e => {
    const d = ITEMS[e.id];
    return `<div class="slot ro" title="${d.name} — в ящиках убежища: ${e.n}">
      <span class="ic">${d.icon}</span><span class="n">${e.n}</span><span class="nm">${d.name}</span></div>`;
  }).join('');
  const grid = ents.length ? `<div class="slots base-grid">${cells}</div>` : '<div class="text-white/50 text-sm">В ящиках убежища пока ничего нет.</div>';
  const floor = un ? `<div class="mt-2 text-amber-200 text-xs">🎒 Не влезло в инвентарь и лежит на полу: <b>${un}</b> шт. — освободите ячейки в инвентаре игрока, и вещи подтянутся автоматически.</div>` : '';
  return `<div class="flex justify-between items-center gap-2 mb-2">
      <div class="text-xs text-white/60">Видов ресурсов: <b>${ents.length}</b> · ящиков: <b>${crates.length}</b> · занято ячеек: <b>${used} / ${total}</b></div></div>
    <div class="base-wrap">${grid}</div>${floor}
    <div class="text-xs text-white/50 mt-2 leading-relaxed">👁 Только просмотр — как на стеллаже: здесь показаны ресурсы, которые лежат в ящиках убежища. Отсюда их <b>взять нельзя</b>: подойдите к нужному ящику, нажмите ${kbd('interact')} и заберите вещи в инвентарь игрока слева.${crates.length ? '' : ' Ящиков нет — возьмите большой ящик из инвентаря или сделайте новый на верстаке.'}</div>`;
}
// вернуть вещь из инвентаря игрока в убежище
function returnToBase(idx, amount) {
  const p = player, s = p.bag[idx]; if (!s) return;
  if (!STASH_KEYS.includes(s.id)) { toast('Это нельзя положить на склад', 'bad'); return; }
  const id = s.id, n = Math.min(amount > 0 ? amount : s.n, s.n);
  s.n -= n; if (s.n <= 0) p.bag.splice(idx, 1);
  baseDeposit(id, n);
  sfx.click();
  if (!p.bag[idx] || p.bag[idx].id !== id) invSel = null;
  invChanged();
}
// что можно «выложить всё» в контейнер: на стойку — оружие, в ящик — ресурсы
const contAccepts = (c, id) => { const d = ITEMS[id]; if (!d || d.furn) return false; return c.rack ? !!d.wp : !d.wp; };
const contTakes = (c, id) => c.rack ? !!ITEMS[id].wp : STASH_KEYS.includes(id);
function renderInv() {
  const hubM = state === 'hub';
  if (hubM) { player.bag = save.carry; player.bagCap = carryCap(); }
  const p = player, c = invCont;
  show('invEquipWrap', true);
  $('invEquip').innerHTML = equipHTML();
  $('invGear').innerHTML = gearEquipHTML();
  $('invTitle').textContent = c ? `🗄 ${c.name}` : '🎒 Инвентарь';
  $('bagTitle').textContent = hubM ? '🧍 Инвентарь игрока · с ним вы идёте в вылазку' : '🎒 Рюкзак';
  $('bagCnt').textContent = `${p.bag.length} / ${p.bagCap} ячеек`;
  $('invBag').innerHTML = slotsHTML(p.bag, p.bagCap, 'bag');
  show('invBagNote', hubM);
  show('btnTakeAll', !!c && c.items.length > 0);
  show('btnPutAll', hubM && !!c && p.bag.some(s => contTakes(c, s.id)));
  $('btnPutAll').textContent = c && c.rack ? '⇨ Выложить всё оружие' : '⇨ Выложить все ресурсы';
  if (c) {
    $('rightTitle').textContent = `🗄 ${c.name} · ${c.items.length}/${c.cap}`;
    $('invRight').innerHTML = `<div class="slots">${slotsHTML(c.items, c.cap, 'cont')}</div>`;
  } else if (hubM) {
    $('rightTitle').textContent = hubInvTab === 'model' ? '🧍 Внешний вид' : '🏠 Инвентарь убежища';
    const tabs = `<div class="flex gap-1.5 mb-2"><button class="btn sm ${hubInvTab === 'model' ? 'main' : ''}" data-act="tab-model">🧍 3D-модель</button><button class="btn sm ${hubInvTab === 'base' ? 'main' : ''}" data-act="tab-base">🏠 Инвентарь убежища</button></div>`;
    if (hubInvTab === 'model') {
      $('invRight').innerHTML = tabs + '<div id="plHost"></div>';
      if (!plViewer) plViewer = new PlayerViewer();
      plViewer.setLook(playerLook());
      $('plHost').appendChild(plViewer.root); plViewer.start();
    } else $('invRight').innerHTML = tabs + baseTabHTML();
  } else {
    $('rightTitle').textContent = invTab === 'model' ? '🧍 Внешний вид' : '🧍 Снаряжение';
    const zk = ZONES[lv.curZone] || ZONES.corridor;
    const tabs = `<div class="flex gap-1.5 mb-2"><button class="btn sm ${invTab === 'model' ? 'main' : ''}" data-act="tab-model">🧍 3D-модель</button><button class="btn sm ${invTab === 'stats' ? 'main' : ''}" data-act="tab-stats">📋 Снаряжение</button></div>`;
    if (invTab === 'model') $('invRight').innerHTML = tabs + '<div id="plHost"></div>';
    else $('invRight').innerHTML = tabs + `
      <div class="stat"><span>❤ Здоровье</span><b>${Math.ceil(p.hp)} / ${p.maxHp}</b></div>
      <div class="stat"><span>⚡ Выносливость</span><b>${Math.round(p.stam)} / ${Math.round(p.maxStam)}</b></div>
      ${WEAPON_ORDER.filter(id => isEquipped(id) || bagCount('wp_' + id) > 0).map(id => `<div class="stat"><span>${WEAPONS[id].icon} ${WEAPONS[id].name}${id === p.weapon ? ' ◀' : ''}</span><b>${p.mags[id]} / ${WEAPONS[id].mag} + ${bagCount(WEAPONS[id].ammo)}</b></div>`).join('')}
      <div class="stat"><span>${WEAPONS[p.melee].icon} ${WEAPONS[p.melee].name}${p.weapon === p.melee ? ' ◀' : ''}</span><b>${bindName('melee')} · удар</b></div>
      <div class="stat"><span>🔦 Фонарь</span><b>${Math.round(p.batt)}% · ${p.flash ? 'вкл' : 'выкл'}</b></div>
      ${Object.keys(BLUEPRINTS).filter(w => !save.blueprints[w]).map(w => `<div class="stat"><span>📐 Чертёж ${BLUEPRINTS[w].name}</span><b>${bagCount(BLUEPRINTS[w].item) ? 'в рюкзаке' : 'не найден'}</b></div>`).join('')}
      ${save.advBench ? '' : `<div class="stat"><span>📐 Чертёж продвинутого верстака</span><b>${save.advBp ? 'доставлен' : bagCount('bpAdv') ? 'в рюкзаке' : 'не найден'}</b></div><div class="stat"><span>📑 Промышленные схемы</span><b>${save.schemes}${bagCount('schem') ? ' + ' + bagCount('schem') + ' в рюкзаке' : ''} / ${ADV_BENCH.schemes}</b></div>`}
      <div class="stat"><span>🗝 Отмычки</span><b>${bagCount('pick')}</b></div>
      <div class="stat"><span>💳 Карта доступа</span><b>${p.hasKey ? 'есть' : 'нет'}</b></div>
      <div class="stat"><span>🔒 Вскрыто сейфов и шкафов</span><b>${p.opened}${lv && lv.lockedTotal ? ' / ' + lv.lockedTotal : ''}</b></div>
      <div class="stat"><span>☠ Убито за вылазку</span><b>${p.kills}</b></div>
      <div class="stat"><span>📍 Местоположение</span><b style="color:${zk.color}">${zk.name}</b></div>
      <div class="text-xs text-white/50 mt-3">Подойдите к ящику, шкафу или телу и нажмите ${kbd('interact')} — откроется содержимое. Игра на паузе, пока открыт инвентарь.</div>`;
    if (invTab === 'model') {
      if (!plViewer) plViewer = new PlayerViewer();
      plViewer.setLook(playerLook());
      $('plHost').appendChild(plViewer.root); plViewer.start();
    }
  }
  // подробности
  let sel = null;
  if (invSel && invSel.side === 'eq') { $('invDetail').innerHTML = eqDetailHTML(invSel.slot); return; }
  if (invSel && invSel.side === 'base') invSel = null;
  if (invSel) { const list = invSel.side === 'bag' ? p.bag : (c ? c.items : null); sel = list && list[invSel.idx]; if (!sel) invSel = null; }
  let html;
  if (!sel) {
    html = invNote !== null
      ? `<div class="font-bold text-amber-200 mb-1">📄 ${NOTES[invNote][0]}</div><div class="text-white/85 leading-relaxed">${NOTES[invNote][1]}</div><div class="text-xs text-white/45 mt-2">Записка добавлена в дневник.</div>`
      : '<div class="text-white/50">Выберите предмет, чтобы увидеть описание и действия. Двойной клик — быстрое действие (использовать / переложить).</div>';
  } else {
    const d = ITEMS[sel.id], btn = [];
    if (invSel.side === 'bag') {
      if (d.wp) btn.push('<button class="btn sm main" data-act="eqwp">⚔ Экипировать</button>');
      if (d.gear) btn.push('<button class="btn sm main" data-act="eqgear">🦺 Надеть</button>');
      if (hubM && !c && d.furn) btn.push('<button class="btn sm main" data-act="place">📍 Поставить в убежище</button>');
      else if (hubM && !c && !d.wp && !d.gear) { btn.push(`<button class="btn sm main" data-act="tobase">⇨ Вернуть в убежище${sel.n > 1 ? ' всё' : ''}</button>`); if (sel.n > 1) btn.push('<button class="btn sm" data-act="tobase1">⇨ Вернуть 1</button>'); }
      else if (d.use && !hubM) btn.push(`<button class="btn sm main" data-act="use">${d.use}</button>`);
      if (c && !d.furn && contAccepts(c, sel.id)) { btn.push(`<button class="btn sm ${d.wp ? '' : ''}" data-act="move">⇨ ${c.rack ? 'Положить на стойку' : 'Положить'}${sel.n > 1 ? ' всё' : ''}</button>`); if (sel.n > 1) btn.push('<button class="btn sm" data-act="move1">⇨ Положить 1</button>'); }
      if (sel.id !== 'key' && !KEEP_ITEMS.includes(sel.id) && !d.wp) btn.push('<button class="btn sm danger" data-act="drop">🗑 Выбросить</button>');
    } else {
      if (d.wp) btn.push('<button class="btn sm main" data-act="eqwp">⚔ Экипировать</button>');
      btn.push(`<button class="btn sm ${d.wp ? '' : 'main'}" data-act="move">${sel.id === 'note' ? '📖 Прочитать' : '⇦ Взять' + (sel.n > 1 ? ' всё' : '')}</button>`);
      if (sel.n > 1) btn.push('<button class="btn sm" data-act="move1">⇦ Взять 1</button>');
    }
    html = `<div class="flex gap-3 items-start"><div class="text-4xl">${d.icon}</div><div class="flex-1">
      <div class="font-bold">${itemName(sel)}${sel.n > 1 ? ` <span class="text-white/60">×${sel.n}</span>` : ''}${sel.n > 1 || d.max > 1 ? `<span class="text-white/40 text-xs"> · стек до ${d.max}</span>` : ''}</div>
      <div class="text-white/65 text-xs my-1">${d.desc}</div><div class="flex flex-wrap gap-2 mt-2">${btn.join('')}</div></div></div>`;
  }
  $('invDetail').innerHTML = html;
}
function openInventory(cont) {
  if (invOpen) return;
  if (state === 'hub') { if (hubMode !== 'walk') return; cancelPlacing(); hubSetMode('inv'); }
  else if (state !== 'sortie') return;
  running = false; invOpen = true; invCont = cont || null; invSel = null; invNote = null;
  Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; player.aimT = 0;
  player.prog = 0; show('prompt', false);
  if (document.pointerLockElement) document.exitPointerLock();
  if (cont) { if (!silentOpen) sfx.open(); silentOpen = false; }
  setLiveInv();
  show('scr-inv'); renderInv();
}
// Обыск контейнера в вылазке НЕ ставит игру на паузу: мир продолжает жить, пока открыто окно контейнера
let silentOpen = false;
const liveInv = () => state === 'sortie' && invOpen && !!invCont;
function setLiveInv() {
  const on = liveInv();
  $('scr-inv').classList.toggle('live', on); document.body.classList.toggle('liveinv', on);
  show('liveNote', on);
}
function closeInventory() {
  if (!invOpen) return;
  invOpen = false; invCont = null; invSel = null; show('scr-inv', false); setLiveInv();
  if (state === 'sortie') resumeGame();
  else if (state === 'hub') { hubStorageChanged(); hubResume(); }
}
function takeFromCont(idx, amount) {
  if (state === 'hub') player.bagCap = carryCap();
  const p = player, c = invCont, s = c && c.items[idx]; if (!s) return;
  if (s.id === 'note') { recordNote(s.ref); c.items.splice(idx, 1); invSel = null; sfx.pick(); updateLed(c); invChanged(); return; }
  const id = s.id, moved = moveStack(c.items, p.bag, p.bagCap, idx, amount || s.n);
  if (!moved) { toast('Рюкзак полон — освободите ячейку', 'bad'); return; }
  if (state === 'sortie') p.loot[id] = (p.loot[id] || 0) + moved;
  if (id === 'key') { toast('Карта доступа получена: откроет один сейф (армейские шкафы — только отмычкой)', 'good'); }
  if (BP_ITEMS.includes(id)) { const wn = Object.keys(BLUEPRINTS).find(w => BLUEPRINTS[w].item === id); toast(`📐 Найден чертёж ${BLUEPRINTS[wn].name}! Принесите его в убежище`, 'good'); }
  if (id === 'bpAdv') toast('📐 Найден чертёж продвинутого верстака! Принесите его в убежище', 'good');
  if (id === 'schem') toast(`📑 Промышленные схемы: ${bagCount('schem')} (для верстака нужно ${ADV_BENCH.schemes}). Принесите их в убежище`, 'good');
  sfx.pick(); updateLed(c);
  if (!c.items[idx] || c.items[idx].id !== id) invSel = null;
  invChanged();
}
function storeToCont(idx, amount) {
  const p = player, c = invCont, s = p.bag[idx]; if (!s || !c) return;
  if (ITEMS[s.id].furn) { toast('Мебель в ящик не положить — её ставят в комнате', 'bad'); return; }
  if (!contAccepts(c, s.id)) { toast(c.rack ? 'На стойке хранится только оружие' : 'Оружие можно оставить только на стойке', 'bad'); return; }
  const id = s.id, moved = moveStack(p.bag, c.items, c.cap, idx, amount || s.n);
  if (!moved) { toast('В контейнере нет места', 'bad'); return; }
  sfx.click(); updateLed(c);
  if (!p.bag[idx] || p.bag[idx].id !== id) invSel = null;
  invChanged();
}
function useBagItem(idx) {
  const p = player, s = p.bag[idx]; if (!s) return;
  const id = s.id;
  if (state === 'hub') { if (ITEMS[id].furn) startPlacing(id); return; }
  if (id === 'food' || id === 'meds' || id === 'band' || id === 'armyMed' || id === 'sciMed') {
    if (p.hp >= p.maxHp) { toast('Здоровье полное', 'info'); return; }
    bagRemove(id, 1); applyHeal(id);
  } else if (id === 'energy') {
    if (!drinkEnergy()) return;
  } else if (id === 'batt') {
    if (p.batt > 90) { toast('Фонарь ещё заряжен', 'info'); return; }
    bagRemove(id, 1); p.batt = 100; p.flash = true; toast('Батарея фонаря заменена', 'good'); sfx.pick();
  } else if (WEAPON_ORDER.some(w => WEAPONS[w].ammo === id)) {
    const cands = WEAPON_ORDER.filter(w => WEAPONS[w].ammo === id && isEquipped(w));
    const wid = cands.find(w => w === p.weapon) || cands[0];
    if (!wid) { toast('Нет экипированного оружия под эти патроны', 'info'); return; }
    if (p.weapon !== wid) switchWeapon(wid, true);
    if (p.mag >= cw().mag) { toast('Магазин полон', 'info'); return; }
    reload(); toast('Перезарядка…', 'info'); closeInventory(); return;
  } else return;
  if (!p.bag[idx] || p.bag[idx].id !== id) invSel = null;
  invChanged();
}
function invAction(act) {
  const p = player;
  if (act === 'close') return closeInventory();
  if (act === 'takeall') {
    if (!invCont) return;
    for (let i = 0; i < invCont.items.length;) {
      const before = invCont.items.length;
      takeFromCont(i, 0);
      if (invCont.items.length >= before) i++;   // стек остался (не влез) — идём дальше
    }
    invSel = null; renderInv(); return;
  }
  if (act === 'putall') {
    if (!invCont) return;
    let moved = 0;
    for (let i = 0; i < p.bag.length;) {
      const st = p.bag[i];
      if (!contTakes(invCont, st.id)) { i++; continue; }
      moved += moveStack(p.bag, invCont.items, invCont.cap, i, st.n);
      if (p.bag[i] === st) i++;
    }
    invSel = null; if (moved) sfx.click(); else toast('В ящике нет места', 'bad');
    invChanged(); return;
  }
  if (!invSel) return;
  const { side, idx } = invSel;
  if (act === 'eqwp') {
    const st = side === 'base' ? { id: invSel.id } : (side === 'bag' ? p.bag : invCont && invCont.items)[idx], wid = st && ITEMS[st.id] && ITEMS[st.id].wp;
    if (wid && equipWeaponFrom(wid)) invSel = null;
    renderInv(); return;
  }
  if (act === 'eqgear') { const st = side === 'bag' ? p.bag[idx] : null; if (st && ITEMS[st.id].gear) equipGear(st.id); renderInv(); return; }
  if (act === 'tobase' || act === 'tobase1') { returnToBase(idx, act === 'tobase1' ? 1 : 0); return; }
  if (act === 'place') { const st = p.bag[idx]; if (st && ITEMS[st.id].furn) startPlacing(st.id); return; }
  if (act === 'use') useBagItem(idx);
  else if (act === 'drop') { const s = p.bag[idx]; if (s && s.id !== 'key' && !KEEP_ITEMS.includes(s.id)) { p.bag.splice(idx, 1); invSel = null; sfx.click(); toast('Выброшено: ' + itemName(s), 'info'); invChanged(); } }
  else if (act === 'move') { if (side === 'cont') takeFromCont(idx, 0); else storeToCont(idx, 0); }
  else if (act === 'move1') { if (side === 'cont') takeFromCont(idx, 1); else storeToCont(idx, 1); }
  renderInv();
}
$('scr-inv').addEventListener('click', e => {
  const eq = e.target.closest('[data-eq]');
  if (eq) { invSel = { side: 'eq', slot: eq.dataset.eq }; sfx.click(); renderInv(); return; }
  const ab = e.target.closest('[data-act]');
  if (ab && ab.dataset.act === 'geq') { equipGear(ab.dataset.id); renderInv(); return; }
  if (ab && ab.dataset.act === 'gun') { unequipGear(ab.dataset.id); renderInv(); return; }
  if (ab && ab.dataset.act === 'equip') { equipWeaponFrom(ab.dataset.id); renderInv(); return; }
  if (ab && ab.dataset.act === 'unequip') { if (invSel && invSel.side === 'eq') unequipWeapon(invSel.slot); renderInv(); return; }
  if (ab && ab.dataset.act === 'hold') { if (state === 'sortie' && invSel && invSel.side === 'eq') { const id = slotWeapon(invSel.slot); if (id) switchWeapon(id); } renderInv(); return; }
  const s = e.target.closest('[data-slot]');
  if (s) { invSel = { side: s.dataset.side, idx: +s.dataset.idx, id: s.dataset.id }; sfx.click(); renderInv(); return; }
  const b = e.target.closest('[data-act]');
  if (b && b.dataset.act.startsWith('tab-')) { if (state === 'hub') hubInvTab = b.dataset.act.slice(4); else invTab = b.dataset.act.slice(4); sfx.click(); renderInv(); return; }
  if (b) invAction(b.dataset.act);
});
$('scr-inv').addEventListener('dblclick', e => {
  const eq = e.target.closest('[data-eq]');
  if (eq) { invSel = { side: 'eq', slot: eq.dataset.eq }; if (!GEAR_SLOT_IDS.includes(eq.dataset.eq)) { const id = slotWeapon(eq.dataset.eq); if (id && state === 'sortie') switchWeapon(id); } renderInv(); return; }
  const s = e.target.closest('[data-slot]'); if (!s) return;
  invSel = { side: s.dataset.side, idx: +s.dataset.idx, id: s.dataset.id };
  if (s.dataset.side === 'cont') invAction('move');
  else if (invCont) invAction('move');
  else { const st = player.bag[+s.dataset.idx]; invAction(st && ITEMS[st.id].gear ? 'eqgear' : st && ITEMS[st.id].wp ? 'eqwp' : (state === 'hub' ? (st && ITEMS[st.id].furn ? 'place' : 'tobase') : 'use')); }
});

/* ---------- Освещение: пул ближайших ламп, мерцание, шлюз ---------- */
function updateLamps(dt, t) {
  const p = player, ls = lv.lamps, pool = lv.pool;
  for (const l of ls) l.d = (l.x - p.x) ** 2 + (l.z - p.z) ** 2;
  const want = ls.slice().sort((a, b) => a.d - b.d).slice(0, pool.length), wset = new Set(want);
  for (const s of pool) if (s.lamp && !wset.has(s.lamp)) { s.f -= dt * 3; if (s.f <= 0) { s.f = 0; s.lamp = null; } }
  for (const l of want) if (!pool.some(s => s.lamp === l)) {
    const s = pool.find(q => !q.lamp);
    if (s) { s.lamp = l; s.f = 0; s.L.color.setHex(l.color); s.L.position.set(l.x, l.y, l.z); }
  }
  for (const s of pool) {
    const l = s.lamp; if (!l) { s.L.intensity = 0; continue; }
    if (wset.has(l)) s.f = Math.min(1, s.f + dt * 3);
    let k = 1;
    if (l.red) k = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.2 + l.ph));
    else if (l.bad) { k = Math.random() < 0.06 ? 0.1 : (Math.sin(t * 30 + l.ph) > 0.97 ? 0.3 : 1); l.mesh.material.color.setHex(k < 0.5 ? 0x2a2a2a : l.color); if (k >= 0.5) l.mesh.material.color.multiplyScalar(LAMP_GLOW); }
    s.L.intensity = l.base * k * s.f * LAMP_K;
  }
  const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
  lv.door.light.intensity = 14 + 16 * pulse; lv.door.lamp.scale.setScalar(0.8 + 0.3 * pulse);
  lv.dust.update(t, p.x, p.z);
}

/* ====================== ГЛАВНОЕ ОБНОВЛЕНИЕ ====================== */
function nearestItem() {
  const p = player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  let best = null, bd = 2.6;
  for (const it of lv.items) {
    if ((it.kind === 'rdoor' || it.kind === 'sdoor' || it.kind === 'rexit') && lv.xferT > 0) continue;
    const dx = it.x - p.x, dz = it.z - p.z, d = Math.hypot(dx, dz);
    const lim = it.kind === 'door' ? 3.2 : bd;
    if (d < lim && (d < 1.2 || (dx * fx + dz * fz) / d > 0.35) && d < bd + (it.kind === 'door' ? 0.6 : 0)) { best = it; bd = d; }
  }
  return best;
}
/* ---------- Взлом: отмычка (мини-игра) или карта доступа ---------- */
const lockSnd = {
  tick: c => tone(420 + 900 * c, 0.02, 'square', 0.015 + 0.03 * c),
  scrape: st => { noise(0.09, 0.05 + 0.08 * st, 1800 + 1500 * st); tone(160 + 200 * st, 0.07, 'sawtooth', 0.03); },
  set: i => { tone(1500 + 120 * i, 0.05, 'square', 0.08); setTimeout(() => tone(900, 0.06, 'triangle', 0.08), 40); noise(0.05, 0.1, 3500); },
  snap: () => { tone(2600, 0.05, 'square', 0.12, -1800); noise(0.16, 0.3, 6000); },
  open: () => { tone(300, 0.1, 'square', 0.08, 80); setTimeout(() => { sfx.open(); tone(720, 0.2, 'triangle', 0.1, 360); }, 120); }
};
function unlockContainer(c, how) {
  const p = player;
  c.locked = false; c.searched = true; c.want = 1; p.opened++;
  toast(how === 'key' ? `${c.name}: открыт картой доступа` : how === 'code' ? `${c.name}: код принят — замок открыт!` : `${c.name}: замок вскрыт!`, 'good');
  updateLed(c); openContainerAnimated(c);
}
function unlockWithKey(c) { bagRemove('key', 1); invChanged(); sfx.open(); unlockContainer(c, 'key'); }
// кодовый замок: дверь армейского склада (rdoor) или кодовый сейф в убежище — код передают номерные станции
function beginCodeLock(t) {
  const p = player, fix = t.codeLock; if (!fix) return;
  running = false; Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; p.aimT = 0; p.prog = 0;
  show('prompt', false);
  if (document.pointerLockElement) document.exitPointerLock();
  radio.openKeypad({
    title: t.kind === 'rdoor' ? 'Кодовый замок · дверь армейского склада' : 'Кодовый сейф · убежище выжившего', tag: fix.callsign, code: fix.code,
    hint: 'Найдите позывной ' + fix.callsign + ' на номерных станциях военной радиостанции (в убежище), запишите группу цифр и учтите шифр.',
    onWrong: n => { p.burst = Math.max(p.burst, 36); toast('✖ Неверный код — замок пискнул на весь коридор', 'bad'); },
    onSuccess: () => {
      t.codeLock = null; fix.done = true; store(); p.burst = Math.max(p.burst, 12);
      if (t.kind === 'rdoor') { if (t.led) t.led.material.color.set(0x35ff7a); sfx.open(); toast('🔓 Код принят — замок щёлкнул. Удерживайте E, чтобы войти.', 'good'); }
      else unlockContainer(t, 'code');
    },
    onClose: () => { resumeGame(); }
  });
}
function openNotebookSortie() {
  const p = player;
  running = false; Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; p.aimT = 0; p.prog = 0;
  show('prompt', false);
  if (document.pointerLockElement) document.exitPointerLock();
  radio.openNotebook(() => resumeGame());
}
function beginLockpick(c) {
  if (c.codeLock) { beginCodeLock(c); return; }
  const p = player, picks = bagCount('pick'), def = CONT[c.ckind];
  // сейф: только карта доступа (отмычкой не вскрыть)
  if (c.keyOnly) { if (p.hasKey) unlockWithKey(c); else toast('Сейф открывается только картой доступа 💳', 'bad'); return; }
  // армейский шкаф: только отмычки (карта не подходит)
  if (picks <= 0) { toast('Армейский шкаф открывают только отмычками 🗝', 'bad'); return; }
  running = false; Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; p.aimT = 0; p.prog = 0;
  show('prompt', false);
  if (document.pointerLockElement) document.exitPointerLock();
  startLockpick({
    kind: c.ckind, name: c.name, rarity: def.rarity, pins: def.lock.pins, tol: def.lock.tol, picks, hasKey: false, snd: lockSnd,
    onBreak: left => { bagRemove('pick', 1); invChanged(); p.burst = Math.max(p.burst, 14); toast(`Отмычка сломалась. Осталось: ${left}`, 'bad'); },
    onSuccess: () => { p.burst = Math.max(p.burst, 9); unlockContainer(c, 'pick'); },
    onKey: () => {},
    onClose: broken => { if (broken) toast('Отмычки закончились — замок не поддался', 'bad'); resumeGame(); }
  });
}
function update(dt) {
  const p = player; time += dt; lv.time += dt;
  if (keys.ArrowLeft) p.yaw += 2 * dt; if (keys.ArrowRight) p.yaw -= 2 * dt;
  if (keys.ArrowUp) p.pitch = clamp(p.pitch + 1.5 * dt, -1.4, 1.4); if (keys.ArrowDown) p.pitch = clamp(p.pitch - 1.5 * dt, -1.4, 1.4);
  p.crouch = down('crouch');
  const f = (down('forward') ? 1 : 0) - (down('back') ? 1 : 0), s = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
  const moving = f !== 0 || s !== 0;
  const wantSprint = down('sprint') && moving && !p.crouch;
  if (p.caf > 0) p.caf = Math.max(0, p.caf - dt);
  const cafK = p.caf > 0 ? CAF_REGEN : 1;   // кофеин: выносливость восстанавливается быстрее
  if (p.exhausted && p.stam > (p.caf > 0 ? 15 : 30)) p.exhausted = false;
  const sprinting = wantSprint && !p.exhausted && p.stam > 0;
  // прицеливание: плавный переход 0→1; бег, перезарядка и удар ближним оружием сбивают прицел
  const AM = AIM[p.weapon], wantAim = aiming && !sprinting && p.reloadT <= 0 && p.swingT <= 0 && !cw().melee;
  p.aimT = clamp(p.aimT + (wantAim ? 1 : -1.3) * dt / AM.time, 0, 1);
  const ae = aimE();
  const sp = (p.crouch ? 1.9 : sprinting ? 6.2 : 3.7) * (1 - (1 - AM.move) * ae);
  let tx = 0, tz = 0;
  if (moving) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    tx = fx * f + rx * s; tz = fz * f + rz * s; const l = Math.hypot(tx, tz); tx = tx / l * sp; tz = tz / l * sp;
  }
  const k = Math.min(1, dt * 9); p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
  p.x += p.vx * dt; p.z += p.vz * dt; resolve(p, 0.38);
  const spd = Math.hypot(p.vx, p.vz);
  if (sprinting) { p.stam -= 26 * dt; if (p.stam <= 0) { p.stam = 0; p.exhausted = true; toast('Вы выдохлись!', 'bad'); } }
  else p.stam = Math.min(p.maxStam, p.stam + (moving ? 15 : 24) * cafK * dt);

  const base = moving ? (p.crouch ? 4 : sprinting ? 17 : 9) : 2;
  p.burst = Math.max(0, p.burst - 55 * dt);
  const noiseMul = Math.max(0.3, 1 - 0.15 * p.boots - gearSum('noise'));
  p.noise = Math.max(base * noiseMul, p.burst * (1 - 0.05 * p.boots));
  if (spd > 0.5) {
    p.stepT -= dt * spd;
    if (p.stepT <= 0) { p.stepT = 1.9; sfx.step(p.crouch ? 0.02 : sprinting ? 0.11 : 0.055); }
  }
  if (p.flash) {
    p.batt -= dt * 100 / p.battDur;
    if (p.batt <= 0) { p.batt = 0; if (!swapBattery()) { p.flash = false; toast('Фонарь разрядился!', 'bad'); } }
  }
  const flick = p.flash ? (p.batt < 20 ? (Math.random() < 0.15 ? 0.2 : 0.75) : 1) : 0;
  spot.intensity = SPOT_I * flick;
  flashCone.visible = p.flash && flick > 0; coneMat.uniforms.uI.value = flick; coneMat.uniforms.uT.value = time;   // объёмный конус виден только при включённом фонаре
  if (fireHeld && cw().auto && !invOpen) shoot();
  p.gunCD = Math.max(0, p.gunCD - dt); p.meleeCD = Math.max(0, p.meleeCD - dt); p.swingT = Math.max(0, p.swingT - dt);
  p.kick = Math.max(0, p.kick - dt * 7); p.flashT = Math.max(0, p.flashT - dt);
  let rp = -1, cp = -1;
  if (p.reloadT > 0) {
    p.reloadT -= dt; rp = clamp(1 - p.reloadT / (p.reloadMax || 1), 0, 1);
    p.cycleT = -1; p.cycleDelay = 0;
    if (p.reloadT <= 0 && BASE(p.weapon) !== 'shotgun') { const W = cw(), n = Math.min(W.mag - p.mag, bagCount(W.ammo)); p.mag += n; bagRemove(W.ammo, n); invChanged(); }   // дробовик заряжается по одному патрону — в событиях анимации
  } else if (p.cycleT >= 0) {
    if (p.cycleDelay > 0) p.cycleDelay -= dt;
    else { p.cycleT += dt / p.cycleDur; if (p.cycleT >= 1) { cp = 1; p.cycleT = -1; } else cp = p.cycleT; }
  }
  gunLight.intensity = p.flashT > 0 ? (p.weapon === 'flame' ? 40 + Math.random() * 45 : BASE(p.weapon) === 'asval' ? 22 : BASE(p.weapon) === 'ak74' ? 60 : 70) : 0;
  gunLight.intensity *= 0.78;
  for (const k in muzzles) muzzles[k].visible = p.flashT > 0 && k === p.weapon;
  if (p.weapon === 'flame') { muzzles.flame.scale.setScalar(0.8 + Math.random() * 0.9); if (pilotMesh) pilotMesh.scale.z = 1.4 + Math.random() * 0.9; }

  p.eye += ((p.crouch ? 1.05 : 1.65) - p.eye) * Math.min(1, dt * 8);
  p.bobT += spd * dt * 2.2;
  const bob = settings.bob ? Math.sin(p.bobT) * 0.035 * Math.min(1, spd / 3.7) : 0;
  let shx = 0, shy = 0;
  if (p.shake > 0) { if (settings.shake) { shx = rand(-1, 1) * p.shake * 0.05; shy = rand(-1, 1) * p.shake * 0.05; } p.shake = Math.max(0, p.shake - dt * 2.5); }
  camera.position.set(p.x + shx, p.eye + bob + shy, p.z);
  // оптика винтовки: лёгкое покачивание прицела (слабее, если присесть)
  const swayK = AM.scope ? ae * (p.crouch ? 0.35 : 1) : 0;
  const swx = swayK ? (Math.sin(time * 1.1) * 0.0016 + Math.sin(time * 2.7) * 0.0007) * swayK : 0, swy = swayK ? (Math.sin(time * 0.9 + 1) * 0.0014 + Math.sin(time * 2.1) * 0.0006) * swayK : 0;
  camera.rotation.set(p.pitch + swy, p.yaw + swx, 0);
  p.fovKick *= Math.exp(-9 * dt); if (!settings.shake) p.fovKick = 0;
  const fovT = settings.fov * (1 - (1 - AM.zoom) * ae) + p.fovKick;
  if (Math.abs(camera.fov - fovT) > 0.01) { camera.fov = fovT; camera.updateProjectionMatrix(); }
  const scopeK = AM.scope ? clamp((ae - 0.4) / 0.45, 0, 1) : 0;
  if (scopeK !== lastScope) { lastScope = scopeK; $('scope').style.opacity = scopeK; }
  const scopeKind = AM.scope ? (typeof AM.scope === 'string' ? AM.scope : 'rifle') : '';
  if (scopeKind && scopeKind !== lastScopeKind) { lastScopeKind = scopeKind; $('scope').dataset.k = scopeKind; }
  const crossO = AM.scope ? 1 - clamp(ae * 2, 0, 1) : 1 - 0.8 * ae;
  if (crossO !== lastCross) { lastCross = crossO; $('cross').style.opacity = crossO; }
  const swingP = p.swingT > 0 ? 1 - p.swingT / (p.swingMax || 0.32) : 0;
  // после удара — возврат в стойку по затухающей синусоиде (recT — время с конца взмаха)
  if (p.swingT > 0) p.recT = 0; else if (p.recT >= 0) { p.recT += dt; if (p.recT > MELEE_REC) p.recT = -1; }
  for (const k in wgroups) {
    wgroups[k].visible = k === p.weapon && p.swingT <= 0 && !(AM.scope && ae > 0.8);
    if (k === p.weapon) wgroups[k].rotation.y = WVM[k].ry * (1 - ae);   // при прицеливании ствол смотрит строго вперёд
  }
  // ближний бой: поза в руках и взмах (замах → быстрый диагональный удар справа налево)
  for (const k in mgroups) {
    const mg = mgroups[k], on = k === p.melee && (p.swingT > 0 || p.weapon === k);
    mg.visible = on; if (!on) continue;
    const mp = meleePose(k, p.swingT > 0, swingP, p.swingVar | 0, p.recT);
    const idle = p.swingT > 0 || p.recT >= 0 ? 0 : 1, sway = Math.sin(time * 1.3) * 0.004 * idle;
    mg.position.set(mp.p[0], mp.p[1] + sway, mp.p[2]);
    mg.rotation.set(mp.r[0], mp.r[1], mp.r[2]);
  }
  const hid = cw().melee ? p.weapon : (p.swingT > 0 ? p.melee : p.weapon);
  hands.update(dt, { weapon: hid, reloadP: hid === p.weapon ? rp : -1, cycleP: hid === p.weapon ? cp : -1, kick: p.kick, empty: p.mag <= 0 && p.reloadT <= 0, n: p.reloadN, inspect: p.inspect, inspectT: p.inspectT,
    onEvent: (wid, name) => { WA.event(wid, name, p.reloadT > 0); if (name === 'shellin') { const W = cw(); if (BASE(p.weapon) === 'shotgun' && p.mag < W.mag && bagCount(W.ammo) > 0) { p.mag++; bagRemove(W.ammo, 1); invChanged(); } } } });
  const rl = p.reloadT > 0 ? Math.sin((1 - p.reloadT / (p.reloadMax || 1.3)) * Math.PI) * 0.3 : 0;
  const wcf = WVM[p.weapon], bk = 1 - 0.85 * ae;
  const axp = -wcf.p[0], ayp = -0.012 - (wcf.p[1] + wcf.s * AM.sy);   // положение вьюмодели, при котором мушка/оптика — по центру экрана

  // ---- упругая отдача: пружина откат → отскок → покой (вместо линейного спада p.kick) ----
  if (p.kick > p.kPrev + 0.05) p.recV += p.kick * 46;
  p.kPrev = p.kick;
  { const n = Math.min(14, Math.max(1, Math.ceil(dt * 240))), h = dt / n;
    for (let i = 0; i < n; i++) { p.recV += (-900 * p.rec - 24 * p.recV) * h; p.rec += p.recV * h; } }

  // ---- Weapon Sway: инерционное запаздывание оружия и наклон при повороте мыши (yaw / pitch) ----
  const sw = p.sw, dtS = Math.max(dt, 1e-3);
  const dYaw = clamp((p.yaw - p.swYaw) / dtS, -10, 10), dPitch = clamp((p.pitch - p.swPitch) / dtS, -10, 10);
  p.swYaw = p.yaw; p.swPitch = p.pitch;
  const SK = 1 - 0.7 * ae;   // при прицеливании инерция слабее
  const tX = clamp(dYaw * 0.0062, -0.06, 0.06) * SK, tY = clamp(-dPitch * 0.0062, -0.05, 0.05) * SK;   // повернули влево → оружие отстаёт вправо; вверх → вниз
  sw.vx += ((tX - sw.x) * 190 - sw.vx * 17) * dt; sw.x += sw.vx * dt;
  sw.vy += ((tY - sw.y) * 190 - sw.vy * 17) * dt; sw.y += sw.vy * dt;

  // ---- Strafe Tilt: лёгкий крен оружия при движении влево/вправо ----
  const lat = clamp((p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) / 3.7, -1.5, 1.5);
  p.latS += (lat - p.latS) * Math.min(1, dt * 8);

  // ---- Sprint Pose: при беге оружие опускается и уводится в сторону по диагонали ----
  p.sprT += ((sprinting ? 1 : 0) - p.sprT) * Math.min(1, dt * 7);
  const spr = p.sprT * p.sprT * (3 - 2 * p.sprT);

  // ---- доставание оружия (drawT) при смене слота ----
  const Wc = cw(), drawDur = Wc.melee ? 0.42 : Wc.slot === 'pistol' ? 0.38 : 0.55;
  p.drawT = Math.min(1, p.drawT + dt / drawDur);
  const u1 = p.drawT - 1, drawE = 1 + 2.4 * u1 * u1 * u1 + 1.4 * u1 * u1, dd = 1 - drawE;   // easeOutBack: оружие выезжает снизу с лёгким перелётом

  // ---- осмотр оружия (T): ствол боком к камере, руки перебирают пальцами ----
  if (p.inspectOn && (p.reloadT > 0 || p.swingT > 0 || sprinting || ae > 0.12 || fireHeld || p.drawT < 0.6 || p.inspectT > INSPECT_DUR)) p.inspectOn = false;
  if (p.inspectOn) p.inspectT += dt;
  p.inspect += ((p.inspectOn ? 1 : 0) - p.inspect) * Math.min(1, dt * 7);
  if (p.inspect < 0.002 && !p.inspectOn) p.inspect = 0;
  const iw = p.inspect * p.inspect * (3 - 2 * p.inspect), insT = p.inspectT;

  const bobX = Math.sin(p.bobT * 0.5) * 0.008 * bk, bobY = Math.abs(Math.sin(p.bobT)) * 0.008 * bk;
  let vx = 0.22 + (axp - 0.22) * ae + bobX, vy = -0.12 + (ayp + 0.12) * ae + bobY - rl * 0.18, vz = -0.45 + (AM.z + 0.45) * ae + p.rec * 0.07 * (1 - 0.6 * ae);
  let rx = p.rec * 0.22 * (1 - 0.5 * ae) + rl * 0.5, ry = 0, rz = 0;
  vx += sw.x; vy += sw.y; ry += -sw.x * 1.8; rx += sw.y * 1.6; rz += -sw.x * 2.2;                       // sway
  const SK2 = 1 - 0.8 * ae; rz += -p.latS * 0.05 * SK2; vx -= p.latS * 0.012 * SK2; ry += p.latS * 0.03 * SK2;   // strafe tilt
  vx += 0.055 * spr; vy += -0.1 * spr + Math.sin(p.bobT) * 0.014 * spr; vz += 0.03 * spr;               // sprint: вниз и в сторону
  rx += -0.42 * spr; ry += 0.62 * spr; rz += (0.3 + Math.sin(p.bobT * 0.5) * 0.04) * spr;
  vy -= dd * 0.42; vz += dd * 0.06; rx -= dd * 1.1; ry -= dd * 0.5; rz -= dd * 0.4;                    // draw
  vx += -0.15 * iw; vy += 0.05 * iw + Math.sin(insT * 1.7) * 0.006 * iw; vz += 0.1 * iw;                  // inspect
  ry += -1.05 * iw + Math.sin(insT * 1.3) * 0.12 * iw; rz += (0.22 + 0.32 * Math.sin(insT * 1.9)) * iw; rx += (0.1 + 0.1 * Math.sin(insT * 1.4)) * iw;
  vm.position.set(vx, vy, vz); vm.rotation.set(rx, ry, rz);

  // разведка карты и зона
  if (lv.xferT > 0) lv.xferT -= dt;
  if (lv.inRefuge && lv.cur && lv.cur.merchant) lv.cur.merchant.userData.update(time, p.x, p.z);   // торговец дышит и следит за вами
  if (lv.inRefuge && lv.cur && lv.cur.survivors) for (const sv of lv.cur.survivors) sv.mesh.userData.update(time, p.x, p.z);
  if (!lv.inRefuge) {
    const cx = cellOf(p.x), cz = cellOf(p.z);
    lv.exp[cz][cx] = true;
    for (let d = 0; d < 4; d++) if (canGo(cx, cz, d)) lv.exp[cz + DZ[d]][cx + DX[d]] = true;
    const zk = lv.zone[cz * lv.N + cx];
    if (zk !== lv.curZone) lv.curZone = zk;
  }

  // взаимодействие
  const it = (invOpen || shopOpen) ? null : nearestItem();
  const holding = down('interact');
  if (it) {
    let txt, canHold = true;
    const picks = bagCount('pick');
    if (it.kind === 'door') txt = bindName('interact') + (lv.surf ? ' (держать) — спуститься в люк, вернуться в убежище' : ' (держать) — вернуться в убежище');
    else if (it.kind === 'rdoor') txt = it.codeLock ? `${bindName('interact')} (держать) — кодовый замок 🔢 «Позывной ${it.codeLock.callsign}»: ввести код · блокнот — N` : bindName('interact') + ' (держать) — войти: ' + (it.room && it.room.depot ? 'армейский склад, замок открыт' : 'тяжёлая дверь, надпись мелом «Тихо. Здесь живут.»');
    else if (it.kind === 'rexit') txt = bindName('interact') + ' (держать) — выйти обратно в коридоры сети';
    else if (it.kind === 'sdoor') txt = bindName('interact') + ' (держать) — войти: «ЛАВКА · товар · обмен · без вопросов»';
    else if (it.kind === 'trader') { txt = bindName('interact') + ' — торговать с торговцем · сдать задание'; canHold = false; }
    else if (it.kind === 'survivor') { txt = bindName('interact') + ' — поговорить с выжившим: ' + it.sv.name + (it.sv.quest ? ' · есть задание' : ''); canHold = false; }
    else if (it.searched) { txt = `${bindName('interact')} — открыть: ${it.name} (${it.items.length ? it.items.length + ' предм.' : 'пусто'})`; canHold = false; }
    else if (it.locked) {
      if (it.codeLock) txt = `${bindName('interact')} (держать) — кодовый замок 🔢 «Позывной ${it.codeLock.callsign}»: ввести код · блокнот — N`;
      else if (it.keyOnly) {
        if (p.hasKey) txt = `${bindName('interact')} (держать) — открыть картой доступа: ${it.name} 💳`;
        else { txt = `Заперто: ${it.name}. Сейф открывает только карта доступа 💳 — отмычкой его не вскрыть`; canHold = false; }
      } else if (picks > 0) txt = `${bindName('interact')} (держать) — взломать отмычкой: ${it.name} · 🗝 ${picks}`;
      else { txt = `Заперто: ${it.name}. Нужна отмычка 🗝 (делается из металлолома на верстаке) — карта доступа не подойдёт`; canHold = false; }
    }
    else txt = `${bindName('interact')} (держать) — обыскать: ${it.name}`;
    $('promptText').textContent = txt; show('prompt');
    if (holding && canHold) {
      p.prog += dt / (it.locked ? 0.5 : it.time); p.burst = Math.max(p.burst, it.locked ? 10 : 8);
      if (p.prog >= 1) {
        p.prog = 0;
        if (it.kind === 'door') { sfx.door(); endSortie('return'); return; }
        if (it.kind === 'rdoor') { if (it.codeLock) { beginCodeLock(it); return; } enterRefuge(it.room || lv.refuge); return; }
        if (it.kind === 'sdoor') { enterRefuge(lv.shop); return; }
        if (it.kind === 'rexit') { leaveRefuge(); return; }
        if (it.locked) { beginLockpick(it); return; }
        it.searched = true;
        updateLed(it); openContainerAnimated(it); return;
      }
    } else p.prog = Math.max(0, p.prog - dt * 2);
    $('promptBar').style.width = (p.prog * 100) + '%';
  } else { show('prompt', false); p.prog = 0; }

  let danger = 0;
  // в убежище выжившего сеть «замирает»: Бывшие не двигаются, пока вы внутри
  if (!lv.inRefuge) for (const m of lv.monsters) {
    updateMonster(m, dt);
    if (!m.dead && m.state === 'chase') danger = Math.max(danger, clamp(1 - Math.hypot(m.x - p.x, m.z - p.z) / 16, 0, 1));
  }
  $('danger').style.opacity = danger * 0.7;
  bunkerAmbient.setTension(danger);
  p.heartT -= dt;
  if (danger > 0.25 && p.heartT <= 0) { p.heartT = 1.15 - danger * 0.65; sfx.heart(0.3 + danger * 0.5); }
  if (!lv.inRefuge) lv.spawnT -= dt;
  const alive = lv.monsters.filter(m => !m.dead).length;
  if (lv.spawnT <= 0) {
    lv.spawnT = 75;
    if (alive < 12) {
      for (let tries = 0; tries < 20; tries++) {
        const x = (ri(0, lv.N - 1) + 0.5) * CELL, z = (ri(0, lv.N - 1) + 0.5) * CELL;
        if (Math.hypot(x - p.x, z - p.z) > 22 && !losClear(x, z, p.x, p.z)) {
          for (const m of spawnGroup(pickType(), x, z)) { m.state = 'investigate'; m.tx = p.x; m.tz = p.z; m.arrived = false; }
          toast('Где-то хлопнула гермодверь...', 'bad'); break;
        }
      }
    }
  }
  updateLamps(dt, time);
  lv.ambT -= dt;
  if (lv.ambT <= 0 && !lv.inRefuge) {
    lv.ambT = rand(12, 28); const pan = rand(-1, 1);
    if (Math.random() < 0.5) { tone(rand(120, 220), 0.9, 'square', 0.04, -40, pan); noise(0.5, 0.05, 800, pan); }
    else growl(rand(22, 30), pan, 1.2);
  }
  updateParts(dt); updateFlames(dt); updateProjs(dt); updateFx(dt);
  if (lv.casings) lv.casings.update(dt, lv.cols, casingImpact);
  if (Math.floor(time * 5) !== Math.floor((time - dt) * 5)) drawMini();
  updateHUD();
}

/* ====================== ВЫЛАЗКА: СТАРТ / КОНЕЦ ====================== */
function startSortie(surf = null) {
  // рацион: 1 порция еды из ящиков (или из неразложенного)
  const fed = baseTake('food', 1) > 0 || removeFrom(save.hubBag, 'food', 1) === 0 || removeFrom(save.carry, 'food', 1) === 0;
  const p = player, up = save.up;
  const u2 = save.up2; p.maxHp = 100; if (!fed) p.maxHp = Math.round(p.maxHp * 0.65);
  p.hp = p.maxHp; p.baseStam = 100 * (1 + 0.25 * up.stam + 0.2 * (u2.stam | 0)); p.maxStam = p.baseStam * (1 + gearSum('stam')); p.stam = p.maxStam; p.exhausted = false;
  p.battDur = 150 * (1 + 0.3 * up.light + 0.4 * (u2.light | 0)); p.batt = 100; p.flash = true; p.boots = up.boots + (2 / 3) * (u2.boots | 0); p.caf = 0;
  // С собой уходит только то, что игрок сам положил в инвентарь игрока (save.carry)
  p.bagCap = carryCap(); p.bag = save.carry; save.carry = [];
  fixEquip();
  p.mags = initMags({});   // все виды огнестрела (включая deagle, an94, groza, vintorez, kar98, spas, obrez, mp5s, ak74u, zip) = 0
  // экипированное огнестрельное оружие заряжается из патронов, лежащих в инвентаре
  for (const sl of SLOTS) {
    const wid = slotWeapon(sl.id), W = wid && WEAPONS[wid]; if (!W || W.melee) continue;
    const n = Math.min(W.mag, bagCount(W.ammo)); p.mags[wid] = n; if (n > 0) bagRemove(W.ammo, n);
  }
  store();
  p.weapon = isEquipped(save.wpn) ? save.wpn : 'pistol'; p.drawT = 0; p.inspectOn = false; p.inspect = 0; p.recT = -1; p.rec = p.recV = 0; p.fovKick = 0;
  p.loot = {}; p.hasKey = false; p.opened = 0; p.kills = 0;
  p.vx = p.vz = 0; p.noise = 2; p.burst = 0; p.reloadT = 0; p.prog = 0; p.shake = 0; p.aimT = 0; aiming = false;
  invOpen = false; invCont = null; invSel = null; invNote = null; pendingOpen = null; show('scr-inv', false); setLiveInv();
  shopOpen = false; shop.close();
  cancelPlacing(); leaveHubScene();
  buildLevel(surf);
  if (surf) { scene.background = new THREE.Color(surf.sky); scene.fog = new THREE.FogExp2(surf.fog, surf.fogD); }
  p.x = CELL / 2; p.z = CELL / 2; p.yaw = -Math.PI / 2; p.pitch = 0;
  lv.exp[0][0] = true; lv.curZone = surf ? 'hatchpad' : 'airlock'; lv.dust.reset(p.x, p.z);
  state = 'sortie'; running = false; applyGear();
  menuMusic.stop(1.0); syncMusic();
  hideHubUI(); show('scr-menu', false); show('scr-result', false);
  show('hud'); show('vig'); show('prompt', false); show('noteBox', false);
  $('toasts').innerHTML = '';
  const sector = pick(SECTORS) + '-' + ri(2, 29);
  openLock(`Вылазка №${save.sorties + 1}`,
    `Сеть бункеров, сектор ${sector}. Живых здесь нет — только вы. Коридоры разделены гермопроёмами на зоны: жилые блоки, медпункты, склады, серверные… В каждой — своя добыча. Обыскивайте контейнеры — в холодильниках еда, в оружейных патроны, в аптечных шкафах бинты. Армейские шкафы заперты: их вскрывают <b>только 🗝 отмычками</b> — карта доступа к ним не подходит. В сети стоит всего <b>один сейф</b> (обычный, редкий или золотой): отмычкой он не поддаётся, его открывает <b>только 💳 карта доступа</b> — она лежит в одном из обычных контейнеров. Иногда в самом дальнем конце сети есть <b>хранилище</b> — сейф там встречается намного чаще. Вернитесь к зелёному шлюзу с добычей. <b>${bindName('inventory')}</b> — инвентарь, <b>${bindName('interact')}</b> — обыск, <b>${bindName('aim')}</b> — прицел.` +
    ` <br><span style="color:#ffd34a">💳 Сейф в сети: ${lv.safes.length ? 'один' : 'не нашёлся'} (откроет только карта доступа). ${lv.vaultI >= 0 ? 'В дальнем конце сети есть <b>хранилище</b> — сейф вероятнее всего там.' : 'Хранилища в этой сети нет — сейф стоит в одной из обычных зон.'}</span>` +
    (lv.bpPlaced.length ? ` <br><span style="color:#9fe8ff">📐 Ходят слухи: в оружейных ящиках этой сети лежит чертёж ${lv.bpPlaced.map(w => BLUEPRINTS[w].name).join(', ')}.</span>` : '') +
    (lv.advBpPlaced ? ' <br><span style="color:#ffd27a">📐 Ходят слухи: в одном из армейских шкафов лежит чертёж продвинутого верстака.</span>' : '') +
    (lv.monsters.some(m => m.type === 'corridor') ? ' <br><span style="color:#ff5a4a">☠ Датчики сети фиксируют <b>Коридорного</b>: он быстрый, бьёт насмерть за 3–4 удара и бродит по сети в одиночку. Без брони не связывайтесь.</span>' : '') +
    (lv.schemPlaced ? ' <br><span style="color:#ffd27a">📑 В сейфе этой сети запрятаны промышленные схемы.</span>' : '') +
    (bagCount('pick') > 0 ? '' : ' <br><span style="color:#ffcf6a">У вас нет отмычек: их делают из металлолома на верстаке в убежище.</span>') +
    (fed ? '' : ' <br><span style="color:#ff8c80">Вы голодны: здоровье снижено.</span>') +
    (WEAPON_ORDER.some(w => p.mags[w] > 0) || WEAPON_ORDER.some(w => !WEAPONS[w].melee && bagCount(WEAPONS[w].ammo) > 0) ? '' : ' <br><span style="color:#ffcf6a">Вы вышли без патронов: в инвентарь игрока ничего не положили.</span>'), 'Начать вылазку');
  if (surf) openSurfacePanel(surf);
  if (save.day === 1) setTimeout(() => { if (state === 'sortie') toast(`Подсказка: красться (${bindName('crouch')}) — тише, бег (${bindName('sprint')}) — слышно далеко`, 'info'); }, 4000);
  camera.position.set(p.x, p.eye, p.z); camera.rotation.set(0, p.yaw, 0);
  drawMini(); updateHUD();
}
// Панель перед выходом на поверхность: какая сейчас локация, насколько она опасна и что в ней водится
function openSurfacePanel(loc) {
  const pips = Array.from({ length: 5 }, (_, i) => `<span style="display:inline-block;width:2.1rem;height:.6rem;margin-right:4px;border-radius:2px;background:${i < loc.danger ? loc.color : 'rgba(255,255,255,.14)'}"></span>`).join('');
  const row = SURFACE_ORDER.map(k => { const L = SURFACE_LOCS[k], on = k === loc.id; return `<span style="display:inline-block;margin:2px;padding:2px 8px;border-radius:9999px;font-size:.72rem;border:1px solid ${on ? L.color : 'rgba(255,255,255,.18)'};color:${on ? '#fff' : 'rgba(255,255,255,.45)'};background:${on ? 'rgba(255,255,255,.1)' : 'transparent'}">${L.icon} ${L.name}</span>`; }).join('<span style="opacity:.35">›</span>');
  openLock(`Вылазка №${save.sorties + 1} — выход на поверхность`,
    `<div style="text-align:center;margin-bottom:.4rem"><div style="font-size:.7rem;letter-spacing:.3em;opacity:.55">СЕЙЧАС ЛОКАЦИЯ</div>
      <div style="font-size:2.1rem;font-weight:900;letter-spacing:.12em;color:${loc.color};text-shadow:0 0 18px ${loc.color}66">${loc.icon} ${loc.name.toUpperCase()}</div>
      <div style="margin:.35rem 0">${pips}</div>
      <div style="font-size:.85rem">Опасность: <b style="color:${loc.color}">${loc.dangerName}</b> · ${loc.danger} из 5</div>
      <div style="margin:.4rem 0 .2rem;line-height:1.9">${row}</div></div>
     <p style="margin:.5rem 0">${loc.blurb}</p>
     <p style="color:#ffb27a;margin:.4rem 0">⚠ ${loc.threats}</p>
     <p style="color:#9fd4ff;font-size:.82rem;margin:.4rem 0">☣ ${STORY_VIRUS}</p>
     <p style="font-size:.8rem;opacity:.75;margin:.4rem 0">Градация локаций по опасности: Лес → Поле → Пригород → Город → НИИ. Локация каждый раз случайная. Ищите заброшенные армейские склады — там лежит экипировка. Вернуться можно через тот же люк.</p>`,
    'Вылезти из люка');
}
function endSortie(kind) {
  const p = player;
  running = false; fireHeld = false; aiming = false; player.aimT = 0; state = 'result'; shopOpen = false; shop.close(); invOpen = false; pendingOpen = null; show('scr-inv', false); setLiveInv();
  bunkerAmbient.stop(3); show('maskOv', false);
  if (document.pointerLockElement) document.exitPointerLock();
  show('lockHint'); show('scr-lock', false); show('hud', false); show('vig', false);
  $('danger').style.opacity = 0;
  let title, emoji, html = '';
  const carried = {};
  for (const s of p.bag) if (STASH_KEYS.includes(s.id)) carried[s.id] = (carried[s.id] || 0) + s.n;
  for (const wid of WEAPON_ORDER) if (p.mags[wid] > 0) { const k = WEAPONS[wid].ammo; carried[k] = (carried[k] || 0) + p.mags[wid]; }
  const fmt = o => Object.entries(o).filter(([, n]) => n > 0).map(([k, n]) => `${LABELS[k]} ×${n}`).join(' · ') || 'ничего';
  if (kind === 'return') {
    // Инвентарь игрока — один и тот же в убежище и на вылазке: всё, что вы несли, возвращается в него же
    const over = {}, back = {};
    const putBack = (id, n) => {
      if (n <= 0) return;
      const left = addTo(save.carry, carryCap(), id, n);
      back[id] = (back[id] || 0) + n - left;
      if (left > 0) { over[id] = (over[id] || 0) + left; overflowToBase(id, left); }
    };
    for (const s of p.bag) { if (s.id === 'note' || s.id === 'key' || KEEP_ITEMS.includes(s.id)) continue; putBack(s.id, s.n); }
    for (const wid of WEAPON_ORDER) if (p.mags[wid] > 0) putBack(WEAPONS[wid].ammo, p.mags[wid]);   // остатки в магазинах — снова патронами в инвентарь
    const fmtI = o => Object.entries(o).filter(([, n]) => n > 0).map(([k, n]) => `${ITEMS[k].name} ×${n}`).join(' · ') || 'ничего';
    const gotBps = Object.keys(BLUEPRINTS).filter(w => bagCount(BLUEPRINTS[w].item) > 0 && !save.blueprints[w]); for (const w of gotBps) save.blueprints[w] = true;
    const gotAdvBp = bagCount('bpAdv') > 0 && !save.advBp && !save.advBench; if (gotAdvBp) save.advBp = true;
    const gotSchem = save.advBench ? 0 : bagCount('schem'); if (gotSchem) save.schemes += gotSchem;
    title = 'Вы вернулись!'; emoji = '🚪';
    html = `<p>${lv.surf ? 'Тяжёлая крышка люка захлопнулась над головой. Вы спустились по скобам, стянули противогаз — внизу тихо, как всегда: вы здесь один, и можно перевести дух.' : 'Шлюз захлопнулся за спиной. В убежище тихо, как всегда: вы здесь один, и можно наконец перевести дух.'}</p>
      <p class="mt-3">Найдено за вылазку: <b>${fmt(p.loot)}</b></p>
      <p>Теперь в вашем инвентаре: <b>${fmtI(back)}</b></p>
      <p class="text-white/55 text-xs">Это тот же инвентарь, с которым вы ходите на вылазки (${kbd('inventory')}): добыча лежит в нём. Чтобы использовать ресурсы в мастерской и на стеллаже, разложите их по ящикам — а чего не положите с собой, с тем и пойдёте налегке.</p>
      ${Object.keys(over).length ? `<p class="text-amber-200 text-xs">Не поместилось в инвентарь (${fmtI(over)}) — отправлено в ящики убежища / в «Инвентарь убежища».</p>` : ''}
      <p>Убито бывших: <b>${p.kills}</b></p>
      <p>Вскрыто сейфов и армейских шкафов: <b>${p.opened}</b>${lv.lockedTotal ? ' из ' + lv.lockedTotal : ''}</p>
      ${gotBps.map(w => `<p class="mt-2" style="color:#9fe8ff">📐 <b>Чертёж ${BLUEPRINTS[w].name} доставлен!</b> Теперь оружие можно собрать на верстаке.</p>`).join('')}
      ${gotAdvBp ? '<p class="mt-2" style="color:#ffd27a">📐 <b>Чертёж продвинутого верстака доставлен!</b> Откройте вкладку «Улучшить верстак» на верстаке — он заменится продвинутым.</p>' : ''}
      ${gotSchem ? `<p class="mt-2" style="color:#ffd27a">📑 <b>Промышленные схемы: +${gotSchem}</b> (всего ${save.schemes} из ${ADV_BENCH.schemes}).</p>` : ''}`;
  } else if (kind === 'dead') {
    for (const s of p.bag) { if (ITEMS[s.id].wp) stowHub(ITEMS[s.id].wp); else if (ITEMS[s.id].gear) stowGear(s.id); }   // оружие и снаряжение не теряются
    save.deaths++; title = 'Вы погибли'; emoji = '💀';
    html = `<p>Бывшие нашли вас в темноте. Вы очнулись у шлюза — аварийная автоматика втянула вас внутрь, но вся добыча из рюкзака потеряна (оружие и снаряжение остаются при вас).</p>
      <p class="mt-3">Потеряно: <b>${fmt(carried)}</b>${bagCount('bpAdv') || bagCount('schem') ? ' · 📐 чертёж верстака и 📑 схемы — придётся искать снова' : ''}${BP_ITEMS.some(k => bagCount(k)) ? ' · 📐 чертежи (' + Object.keys(BLUEPRINTS).filter(w => bagCount(BLUEPRINTS[w].item)).map(w => BLUEPRINTS[w].name).join(', ') + ') — придётся искать снова' : ''}</p><p>Убито бывших: <b>${p.kills}</b></p>`;
  } else {
    for (const s of p.bag) { if (ITEMS[s.id].wp) stowHub(ITEMS[s.id].wp); else if (ITEMS[s.id].gear) stowGear(s.id); }   // оружие и снаряжение не теряются
    title = 'Вылазка прервана'; emoji = '🏃';
    html = `<p>Вы бросили вылазку и добрались до шлюза. Всё, что несли с собой, осталось в коридорах.</p>`;
  }
  save.sorties++; save.needSleep = true; store();   // день не меняется: следующий наступит только после сна
  html += `<p class="mt-3" style="color:#9fd4ff">🛏 Вы вернулись в убежище, но день ещё не закончился. Шлюз закрыт: пока не поспите на кровати, снова выйти в сеть бункеров нельзя.</p>`;
  $('resEmoji').textContent = emoji; $('resTitle').textContent = title; $('resBody').innerHTML = html;
  show('scr-result');
}

/* ====================== ЭКРАНЫ ====================== */
function openLock(title, text, btn) {
  $('lockTitle').textContent = title; $('lockText').innerHTML = text; $('btnLockGo').textContent = btn;
  $('lockHint').textContent = ''; show('scr-lock');
}
function pauseGame() {
  if (state !== 'sortie' || !running) return;
  running = false; Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; player.aimT = 0;
  openLock('Пауза', 'Бывшие тоже замерли — но только пока вы не вернётесь.', 'Продолжить');
  if (document.pointerLockElement) document.exitPointerLock();
}
function resumeGame() {
  initAudio();
  if (fallback) { running = true; show('scr-lock', false); return; }
  try { const r = dom.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { fallback = true; running = true; show('scr-lock', false); }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === dom;
  if (state === 'hub') { if (locked) lockErrors = 0; else if (hubMode === 'walk' && !fallback) hubPause(); return; }
  if (locked) { lockErrors = 0; running = true; show('scr-lock', false); }
  else if (running && state === 'sortie') pauseGame();
});
document.addEventListener('pointerlockerror', () => {
  lockErrors++;
  if (state === 'hub') { if (lockErrors >= 2) { fallback = true; hubSetMode('walk'); show('scr-hubpause', false); } else hubPause(); return; }
  if (state !== 'sortie' || invOpen || lockpickActive()) return;
  if (lockErrors >= 2) { fallback = true; running = true; show('scr-lock', false); toast('Захват мыши недоступен: используйте мышь/стрелки для обзора', 'info'); }
  else {
    if ($('scr-lock').classList.contains('off')) openLock('Пауза', 'Нажмите «Продолжить», чтобы вернуться в игру.', 'Продолжить');
    $('lockHint').textContent = 'Не удалось захватить мышь. Нажмите ещё раз через секунду.';
  }
});
$('btnLockGo').onclick = resumeGame;
$('btnLockQuit').onclick = () => { if (state === 'sortie') endSortie('abandon'); };
addEventListener('blur', () => pauseGame());

/* ====================== УБЕЖИЩЕ: 3D-КОМНАТА ====================== */
let hub = null, hubMain = null, hubBase = null, hubLoc = 'main', hubMode = 'pause', hubNear = null, hubStation = null;
// мебель делится по помещениям: верхняя комната убежища (по умолчанию) и подвал (rec.room === 'base')
const placedIn = loc => save.placed.filter(r => (r.room === 'base' ? 'base' : 'main') === loc);
const hp = { x: 5.5, z: 7.3, yaw: 0, pitch: 0, vx: 0, vz: 0, bobT: 0, stepT: 0, eye: 1.65, sit: false };
const REST_LINES = [
  'Матрас пахнет сыростью и хозяйственным мылом. Где-то за стеной тихо гудит генератор — этот звук уже стал колыбельной. Ты закрываешь глаза и считаешь шаги до шлюза. Девяносто три.',
  'Над головой мигает гирлянда — ты включил её сам, просто чтобы в убежище стало чуть теплее. Ты вспоминаешь коридоры сети и стараешься не вспоминать, как светились глаза в темноте. Получается плохо, но ты всё равно засыпаешь.',
  'Медведь на подушке смотрит на тебя пластиковыми глазами. Ты давно решил, что он остаётся «охранять». Усмехаешься и обещаешь вернуться с вылазки с консервами.',
  'Часы на стене тикают ровно. Единственный звук в убежище, который не вызывает тревоги. Ты отдыхаешь — ровно столько, сколько позволяет совесть.',
  'Сон приходит быстро и без снов. Это лучшее, что можно получить в мире, где за дверью бродят Бывшие. Утром — снова за шлюз.',
  'За стеной шипит радио. Если очень захотеть, в этом шипении можно расслышать слова. Ты знаешь, что там только помехи, и всё равно накрываешься одеялом с головой.'
];
const PROMPTS = {
  bench: 'Верстак — крафт оружия, мебели и улучшения',
  gen: 'Генератор — заправить, запустить, подключить кабель',
  bed: 'Кровать — отдохнуть',
  table: 'Стол — записи, сводка и альманах',
  shelf: 'Стеллаж — учёт ресурсов на базе',
  door: 'Шлюз — выйти на вылазку',
  hatch: 'Люк — спуститься в подвал',
  skyhatch: 'Люк на потолке — выйти на поверхность (только в противогазе)',
  stairs: 'Лестница — подняться в убежище'
};
const STATION_TITLES = { bench: '🛠 Верстак', gen: '⚡ Генератор убежища', bed: '🛏 Кровать', table: '📖 Стол — записи, сводка и альманах Бывших', shelf: '📦 Стеллаж — общий учёт ресурсов' };

function hideHubUI() {
  radioOff();
  show('hubhud', false); show('scr-hubpause', false); show('scr-station', false);
  $('hfade').style.opacity = 0;
}
function hubSetMode(m) {
  hubMode = m; show('hcross', m === 'walk');
  if (m !== 'walk') { Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; player.aimT = 0; show('hPrompt', false); }
}
// освобождаем память старой комнаты (геометрии, материалы, текстуры) при её перестройке
function disposeRoom(room) {
  if (!room || !room.group) return;
  const tex = new Set(), mats = new Set();
  room.group.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) mats.add(m);
    if (o.isLight && o.shadow && o.shadow.map) o.shadow.map.dispose();
  });
  for (const m of mats) { for (const k in m) { const v = m[k]; if (v && v.isTexture) tex.add(v); } m.dispose(); }
  for (const t of tex) t.dispose();
}
function enterHubScene() {
  if (hubMain && hubMain.level !== (save.roomExp | 0)) { scene.remove(hubMain.group); disposeRoom(hubMain); hubMain = null; }
  if (!hubMain) hubMain = createHubRoom(save.roomExp | 0);
  if (hubBase) scene.remove(hubBase.group);
  hub = hubMain; hubLoc = 'main';
  disposeLevel();
  scene.add(hub.group);
  scene.background = new THREE.Color(0x080605); scene.fog = null;
  ambient.color.set(0xffe2bd); ambBase = 1.25; ambient.intensity = ambBase * settings.bright;
  vm.visible = false; spot.visible = false; gunLight.visible = false; flashCone.visible = false;
  camera.fov = settings.fov; camera.updateProjectionMatrix(); $('scope').style.opacity = 0; lastScope = -1; lastCross = -1;
  reconcileWeapons(); hub.syncPlaced(placedIn(hubLoc)); hub.refresh(save); hp.sit = false; sitC = null; hp.eye = 1.65; hub.setRadio(false);
  player.bag = save.carry; player.bagCap = carryCap();
  const s = hub.spawn; hp.x = s.x; hp.z = s.z; hp.yaw = s.yaw; hp.pitch = s.pitch; hp.vx = hp.vz = 0;
  camera.position.set(hp.x, 1.65, hp.z); camera.rotation.set(hp.pitch, hp.yaw, 0);
}
// спуск в подвал / подъём в убежище: смена комнаты с затемнением
function switchHubRoom(loc) {
  if (loc === 'base' && !save.basement) return;
  hubSetMode('busy'); initAudio(); sfx.door();
  const f = $('hfade'); f.style.opacity = 1;
  setTimeout(() => {
    if (state !== 'hub') return;
    cancelPlacing(); radioOff();
    if (hub) scene.remove(hub.group);
    if (loc === 'base') { if (!hubBase) hubBase = createBasementRoom(); hub = hubBase; }
    else hub = hubMain;
    hubLoc = loc;
    scene.add(hub.group);
    hub.syncPlaced(placedIn(loc)); hub.refresh(save); hub.setRadio(false);
    hp.sit = false; sitC = null; hp.eye = 1.65;
    const sp = loc === 'base' ? hub.spawn : { x: 7.9, z: hub.ROOM_DIMS.D - 2.35, yaw: Math.PI, pitch: 0 };
    hp.x = sp.x; hp.z = sp.z; hp.yaw = sp.yaw; hp.pitch = sp.pitch; hp.vx = hp.vz = 0;
    camera.position.set(hp.x, 1.65, hp.z); camera.rotation.set(hp.pitch, hp.yaw, 0);
    hubSetMode('walk'); f.style.opacity = 0;
    toast(loc === 'base' ? '🕳 Вы спустились в подвал — здесь пусто, расставьте мебель по вкусу' : '🏠 Вы поднялись в убежище', 'info');
  }, 650);
}
function leaveHubScene() {
  cancelPlacing(); radioOff();
  if (hub) scene.remove(hub.group);
  scene.background = new THREE.Color(FOG_COL); scene.fog = new THREE.FogExp2(FOG_COL, FOG_DENS);
  ambient.color.set(AMB_COL); ambBase = AMB_INT; ambient.intensity = ambBase * settings.bright;
  vm.visible = true; spot.visible = true; gunLight.visible = true;
}
function renderHubHud() {
  $('hubDay').textContent = save.day; $('hSort').textContent = save.sorties; $('hKills').textContent = save.kills; $('hDeaths').textContent = save.deaths;
  $('hubChips').innerHTML = (save.dev ? '<span class="chip" title="Новая игра по коду devel01">🛠 devel01 · всё доступно · M — меню разработчика</span>' : '') + STASH_KEYS.map(k => `<span class="chip" title="${LABELS[k]} — всего в ящиках">${ITEMS[k].icon} <b>${save[k]}</b></span>`).join('');
  const un = hubUnplaced(), nb = $('hubUnplaced');
  let msg = '';
  if (!crateRecs().length) msg = `📦 В убежище нет ящиков. Возьмите большой ящик из инвентаря (${bindName('inventory')}) или сделайте новый на верстаке.`;
  else if (un > 0) msg = `🎒 Не влезло в инвентарь и лежит на полу: <b>${un}</b> шт. — освободите ячейки в инвентаре (${bindName('inventory')}), вещи подтянутся сами.`;
  nb.innerHTML = msg; nb.classList.toggle('off', !msg);
}
// содержимое ящиков или инвентаря убежища изменилось: пересчитать общий учёт и сохранить
function hubStorageChanged() {
  flushHubBag(); syncStash(); store();
  if (hub) hub.refresh(save);
  if (state === 'hub') renderHubHud();
}
function hubResume() {
  initAudio();
  show('scr-hubpause', false); show('scr-station', false);
  hubSetMode('walk');
  if (fallback) return;
  try { const r = dom.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { fallback = true; }
}
function hubPause() {
  if (state !== 'hub' || hubMode === 'busy') return;
  cancelPlacing(); hubSetMode('pause');
  $('hpDay').textContent = save.day;
  $('hubText').textContent = HUB_LINES[Math.min(HUB_LINES.length - 1, Math.floor((save.day - 1) / 2))];
  show('scr-hubpause');
}


/* ---------- Мебель: радио, свеча, стул, картина ---------- */
const RADIO_WAVES = ['выключено', '🎵 музыка · 101.4 УКВ', '📡 эфирные помехи', '📟 сигнал сети'];
const RADIO_WAVES_MIL = [...RADIO_WAVES, '🪖 военный канал · шифр'];
const isRadioId = id => id === 'radio' || id === 'milradio';
const wavesOf = rec => (rec && rec.id === 'milradio' ? RADIO_WAVES_MIL : RADIO_WAVES);
let radioRec = null, radioLast = 0;   // какое именно радио сейчас играет и когда в последний раз списывали заряд
// радио, из которого идёт звук: то, что включили; иначе ближайшее
function nearestRadio() {
  if (radioRec && hub && save.placed.includes(radioRec) && hub.placed.has(radioRec.uid)) return radioRec;
  let best = null, bd = 1e9;
  if (hub) for (const it of hub.placed.values()) if (isRadioId(it.rec.id)) { const d = Math.hypot(it.rec.x - hp.x, it.rec.z - hp.z); if (d < bd) { bd = d; best = it.rec; } }
  return best;
}
const fmtCharge = rec => { const t = Math.max(0, Math.ceil(rec.charge || 0)), m = Math.floor(t / 60), sec = t % 60; return m + ':' + String(sec).padStart(2, '0'); };
// вставить батарейку: из инвентаря, из «пола» убежища или из ящиков
function insertBattery(rec) {
  let ok = false;
  if (removeFrom(save.carry, 'batt', 1) === 0) ok = true;
  else if (removeFrom(save.hubBag, 'batt', 1) === 0) ok = true;
  else if (baseTake('batt', 1) === 1) ok = true;
  if (!ok) return false;
  rec.charge = (rec.charge || 0) + RADIO_BATT[rec.id];
  sfx.click(); noise(0.1, 0.05, 1500);
  toast(`🔋 Батарейка вставлена — эфира примерно на ${Math.round(RADIO_BATT[rec.id] / 60)} мин`, 'good');
  hubStorageChanged();
  return true;
}
// Меню военной радиостанции: пеленгатор, номерные станции, связь; кодовый замок и блокнот на вылазке
var radio = createRadio({
  getSave: () => save, store, toast, tone: (...a) => tone(...a), noise: (...a) => noise(...a), initAudio, sfx, ITEMS,
  vol: () => settings.vol,
  drain: (rec, dt) => { if (save.dev) return 9999; rec.charge = Math.max(0, (rec.charge || 0) - dt); return rec.charge; },
  fmtCharge: rec => (save.dev ? '∞' : fmtCharge(rec)),
  onClose: (rec, reason) => {
    if (rec) rec.rOn = false;
    if (radioRec === rec) radioRec = null;
    if (hub) hub.setRadio(false);
    if (state === 'hub' && reason !== 'forced' && hubMode === 'radio') hubResume();
  }
});
function openRadioMenu(rec) {
  initAudio();
  if ((rec.charge || 0) <= 0) {
    if (save.dev) rec.charge = RADIO_BATT[rec.id];
    else if (!insertBattery(rec)) {
      noise(0.12, 0.05, 1200); sfx.empty();
      toast('🔋 Военная радиостанция не работает без батареек. Возьмите батарейку (их находят в серверных, генераторных, ящиках) или сделайте на верстаке', 'bad');
      return;
    }
  }
  radioOff(); radioRec = rec; rec.rOn = true; radioLast = performance.now(); hub.setRadio(true);
  hubSetMode('radio');
  if (document.pointerLockElement) document.exitPointerLock();
  radio.open(rec);
}
const RADIO_CHORDS = [[50, 53, 57, 62], [46, 50, 53, 58], [43, 46, 50, 55], [45, 49, 52, 57]];   // Dm · Bb · Gm · A
const MORSE = '··−·−−··−−−·−·  −·−−··−·−  ';
const MIL_TONES = [1000, 1250, 900, 1500, 1100];
let radioWave = 0, radioTimer = 0, radioStep = 0, morseI = 0;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function radioVol() { const r = nearestRadio(); return r ? clamp(1.3 - Math.hypot(hp.x - r.x, hp.z - r.z) / 8, 0.22, 1) * (r.id === 'milradio' ? 1.3 : 1) : 0.22; }
function radioTick() {
  radioTimer = 0;
  if (radioWave && !nearestRadio()) { radioOff(); return; }
  // батарейки: пока радио играет, заряд тает
  if (radioWave && radioRec && state === 'hub') {
    const now = performance.now(); radioRec.charge = Math.max(0, (radioRec.charge || 0) - (now - radioLast) / 1000); radioLast = now;
    if (radioRec.charge <= 0 && !save.dev) {
      initAudio(); noise(0.5, 0.06, 2400); tone(260, 0.5, 'sine', 0.04, -200);
      toast('🔋 Батарейка села — радио замолчало. Вставьте новую (взаимодействие с радио)', 'bad');
      radioOff(); return;
    }
  }
  if (!radioWave || state !== 'hub' || !AC) { if (radioWave && state === 'hub') radioTimer = setTimeout(radioTick, 400); return; }
  const vf = radioVol(); let delay = 0.3;
  if (radioWave === 1) {
    // ламповая шкатулка: арпеджио по аккордам d-moll + бас + лёгкий шорох эфира
    const ch = RADIO_CHORDS[Math.floor(radioStep / 8) % RADIO_CHORDS.length], i = radioStep % 8;
    if (i === 0) { tone(mtof(ch[0] - 12), 1.6, 'sine', 0.09 * vf); tone(mtof(ch[0]), 1.4, 'triangle', 0.025 * vf); }
    if (i % 2 === 0) {
      const n = ch[(i / 2 + (Math.random() < 0.3 ? 1 : 0)) % ch.length] + 12;
      tone(mtof(n), 0.9, 'triangle', 0.055 * vf); tone(mtof(n + 12), 0.45, 'sine', 0.012 * vf);
    }
    if (i === 3 || i === 7) { const m = ch[Math.floor(Math.random() * ch.length)] + 24; tone(mtof(m), 0.7, 'sine', 0.035 * vf, -10); }
    noise(0.45, 0.012 * vf, 5200);
    if (Math.random() < 0.18) noise(0.03, 0.05 * vf, 6000);   // треск
    delay = 0.46;
  } else if (radioWave === 2) {
    // помехи: шипение, свист настройки, обрывки «голосов»
    noise(0.34, (0.035 + Math.random() * 0.04) * vf, rand(1800, 6500));
    const r = Math.random();
    if (r < 0.14) tone(rand(500, 1900), rand(0.2, 0.5), 'sine', 0.02 * vf, rand(-700, 700));
    else if (r < 0.26) { const n = ri(3, 7), f0 = rand(110, 190); for (let k = 0; k < n; k++) setTimeout(() => { if (radioWave === 2) { tone(f0 * rand(0.8, 1.6), 0.09, 'sawtooth', 0.018 * vf); noise(0.08, 0.03 * vf, 2600); } }, k * rand(110, 170)); }
    delay = 0.3;
  } else if (radioWave === 3) {
    // «сигнал сети»: азбука Морзе на несущей
    const ch = MORSE[morseI % MORSE.length]; morseI++;
    noise(0.2, 0.015 * vf, 4200);
    if (ch === '·') { tone(820, 0.09, 'sine', 0.06 * vf); delay = 0.2; }
    else if (ch === '−') { tone(820, 0.27, 'sine', 0.06 * vf); delay = 0.38; }
    else delay = 0.45;
    if (morseI % MORSE.length === 0) delay = 2.4;
  } else if (radioWave === 4) {
    // военный канал (только у радиостанции): низкий гул несущей, группы тоновых шифр-посылок и «свип» между передачами
    const k = radioStep % 26;
    if (k === 0) { tone(mtof(33), 3.6, 'sine', 0.06 * vf); tone(mtof(40), 3.2, 'triangle', 0.014 * vf); }
    if (k < 20) {
      if (k % 5 !== 4) { tone(MIL_TONES[(radioStep * 3 + k * 7) % 5] * (k % 2 ? 1 : 0.5), 0.07, 'square', 0.02 * vf); noise(0.07, 0.012 * vf, 3600); delay = 0.13; }
      else delay = 0.42;
    } else if (k === 20) { tone(300, 0.9, 'sawtooth', 0.016 * vf, 1400); noise(0.9, 0.03 * vf, 3000); delay = 0.9; }
    else if (k === 21) { for (let q = 0; q < 6; q++) setTimeout(() => { if (radioWave === 4) { tone(rand(140, 210) * (1 + q * 0.04), 0.1, 'sawtooth', 0.02 * vf); noise(0.08, 0.026 * vf, 2400); } }, q * 150); delay = 1.0; }
    else { noise(0.3, 0.02 * vf, 5000); delay = 0.3; }
  }
  radioStep++;
  radioTimer = setTimeout(radioTick, delay * 1000);
}
function radioOff() {
  if (radio && radio.isOpen()) radio.close('forced');
  if (radioTimer) clearTimeout(radioTimer); radioTimer = 0; radioWave = 0; radioRec = null;
  if (save && Array.isArray(save.placed)) for (const r of save.placed) if (r.rOn) r.rOn = false;
  if (hub) hub.setRadio(false);
}
function radioNext(rec) {
  initAudio();
  const waves = wavesOf(rec), name = rec.id === 'milradio' ? 'Радиостанция' : 'Радио';
  if (radioRec && radioRec !== rec && radioWave) { radioRec.rOn = false; radioWave = 0; }       // переключились на другое радио
  const cur = radioRec === rec ? radioWave : 0;
  if (cur === 0 && (rec.charge || 0) <= 0) {
    if (save.dev) rec.charge = RADIO_BATT[rec.id];
    else if (!insertBattery(rec)) {
      noise(0.12, 0.05, 1200); sfx.empty();
      toast(`🔋 ${name} не работает без батареек. Возьмите батарейку (их находят в серверных, генераторных, ящиках) или сделайте на верстаке`, 'bad');
      return;
    }
  }
  radioRec = rec; radioWave = (cur + 1) % waves.length; radioStep = 0; morseI = 0; radioLast = performance.now();
  if (radioTimer) { clearTimeout(radioTimer); radioTimer = 0; }
  rec.rOn = radioWave > 0;
  hub.setRadio(radioWave > 0);
  noise(0.25, 0.1, 5000); tone(rand(500, 1500), 0.25, 'sine', 0.03, rand(-500, 500));   // щелчок + настройка
  if (radioWave) toast(`📻 ${name}: ${waves[radioWave]} · 🔋 ${fmtCharge(rec)}`, 'good'); else { toast(`📻 ${name}: выключено · 🔋 ${fmtCharge(rec)}`, 'info'); radioRec = null; }
  if (radioWave) radioTimer = setTimeout(radioTick, 380);
}
let sitC = null;
function sitDown(rec) {
  const c = sitC = { x: rec.x, z: rec.z, theta: rec.ry, yaw: rec.ry + Math.PI, eye: 1.12 };
  hp.sit = true; hp.x = c.x; hp.z = c.z; hp.vx = hp.vz = 0; hp.yaw = c.yaw; hp.pitch = -0.05;
  sfx.click();
}
function standUp() {
  const c = sitC || { x: hp.x, z: hp.z, theta: 0 };
  hp.sit = false; sitC = null; hp.x = c.x + Math.sin(c.theta) * 0.8; hp.z = c.z + Math.cos(c.theta) * 0.8; hp.vx = hp.vz = 0;
  sfx.click();
}
const PAINTING_LINES = [
  '🖼 «Свет над пустошью»: закат, холмы и одинокое дерево. Ты ловишь себя на том, что ищешь на холстике шлюз. Его там нет — и от этого немного легче.',
  '🖼 Мазки густые, краска потрескалась по углам. Кто бы это ни написал — он очень хотел вспомнить, как выглядит небо.',
  '🖼 Над холмом нарисовано солнце. Настоящее ты не видел уже… сколько? Лучше не считать.'
];
let paintI = 0;

/* ---------- Панели станций ---------- */
const upCard = k => {
  const u = UPS[k], l = save.up[k], maxed = l >= u.max, cost = u.cost(l);
  const pips = Array.from({ length: u.max }, (_, i) => `<span class="pip ${i < l ? 'on' : ''}"></span>`).join('');
  return `<div class="up"><div class="flex justify-between items-center"><b class="text-sm">${u.name}</b><span>${pips}</span></div>
    <div class="text-xs text-white/55 my-1">${u.desc}</div>
    <button class="btn sm" data-act="up" data-id="${k}" ${maxed || save.scrap < cost ? 'disabled' : ''}>${maxed ? 'Максимум' : 'Улучшить · ' + cost + ' 🔩'}</button></div>`;
};
let tableTab = 'notes', almSel = 'walker', benchTab = 'weapons';
const almKnown = id => !!(save.bestiary && save.bestiary[id]);
function almanacHTML() {
  const total = ALMANAC_ORDER.length, got = ALMANAC_ORDER.filter(almKnown).length;
  if (!ALMANAC_ORDER.includes(almSel)) almSel = ALMANAC_ORDER[0];
  const list = ALMANAC_ORDER.map(id => {
    const k = almKnown(id), c = MT[id];
    return `<button class="almcard ${almSel === id ? 'sel' : ''} ${k ? '' : 'unk'}" data-act="alm" data-id="${id}">
      <span class="almico">${k ? ALMANAC[id].icon : '❓'}</span>
      <span class="almtxt"><b>${k ? c.name : 'Неизвестно'}</b><i>${k ? 'убито: ' + save.bestiary[id] : 'не убит'}</i></span>
      ${k ? '' : '<span class="almlock">🔒</span>'}</button>`;
  }).join('');
  const id = almSel, k = almKnown(id), c = MT[id], a = ALMANAC[id];
  const bar = (n, v, max, txt) => `<div><span>${n}${txt ? ' · <b>' + txt + '</b>' : ''}</span><i><b style="width:${Math.min(100, v / max * 100)}%"></b></i></div>`;
  let info;
  if (k) {
    const dmg = c.explode ? c.explode.dmg : c.dmg, dang = '☠'.repeat(a.danger) + '<span style="opacity:.25">' + '☠'.repeat(5 - a.danger) + '</span>';
    info = `<div class="flex justify-between items-start gap-2 mb-1"><div><div class="text-lg font-black text-amber-200">${a.icon} ${c.name}</div><div class="text-[11px] text-white/55">${a.cls}</div></div>
        <div class="text-right"><div class="text-sm" style="color:#ff8c80" title="Опасность">${dang}</div><div class="text-[10px] text-white/45">убито вами: <b class="text-white/80">${save.bestiary[id]}</b></div></div></div>
      <div class="wstats my-2">
        ${bar('Здоровье', c.hp, 170, c.hp)}${bar('Урон', dmg, 45, dmg + (c.explode ? ' (взрыв)' : ''))}
        ${bar('Скорость погони', c.chase, 5.6, c.chase.toFixed(1) + ' м/с')}${bar('Зрение', c.sight, 16, c.sight + ' м')}
      </div>
      <div class="almmeta"><span>📍 ${a.zones}</span><span>📅 ${a.since}</span><span>🎯 ${a.weak}</span></div>
      <h4 class="almh">📜 Досье</h4><p class="almp">${a.lore}</p>
      <h4 class="almh">🧠 Поведение</h4><p class="almp">${a.behavior}</p>
      <h4 class="almh">💡 Как выжить</h4><ul class="almul">${a.tips.map(t => `<li>${t}</li>`).join('')}</ul>`;
  } else {
    info = `<div class="text-lg font-black text-white/70">❓ Неизвестное существо</div>
      <div class="text-[11px] text-white/45 mb-3">Запись заблокирована</div>
      <div class="almlocked"><div class="text-4xl mb-2">🔒</div>
        <p class="text-sm text-white/70 leading-relaxed">В альманахе пока только силуэт. Данные об этом существе откроются, когда вы убьёте его в сети бункеров — досье, характеристики и 3D-модель.</p></div>`;
  }
  return `<div class="alm-head"><h3 class="font-bold text-sm text-emerald-300">📕 Альманах Бывших <span class="text-white/50 text-xs">(открыто ${got} / ${total})</span></h3>
      <div class="almprog"><i style="width:${got / total * 100}%"></i></div></div>
    <div class="alm-grid"><div class="alm-list">${list}</div>
      <div class="alm-view"><div class="alm-stage"><canvas id="almCanvas" title="Потяните мышью, чтобы повернуть"></canvas>
        ${k ? '<div class="plv-hint">Потяните мышью, чтобы повернуть модель</div>' : '<div class="plv-hint">Силуэт · убейте, чтобы открыть</div>'}</div></div>
      <div class="alm-info">${info}</div></div>`;
}
const furnCount = id => save.placed.filter(r => r.id === id).length + countIn(save.hubBag, 'fn_' + id) + countIn(save.carry, 'fn_' + id);
function furnitureHTML() {
  const cards = FURNITURE.map(f => {
    const n = furnCount(f.id), can = save.dev || save.wood >= f.cost;
    return `<div class="wcard ${n ? 'have' : ''}">
      <canvas class="wprev" data-furn="${f.id}" title="Потяните мышью, чтобы повернуть"></canvas>
      <div class="wbody">
        <div class="flex justify-between items-start gap-2"><b class="text-sm">${f.icon} ${f.name}</b>${n ? `<span class="wtag">✓ в убежище: ${n}</span>` : ''}</div>
        <div class="text-[11px] text-white/55 leading-snug my-1">${f.desc}</div>
        <div class="text-[11px] text-emerald-300/90">${f.hint}</div>
        <div class="flex items-center gap-2 mt-2"><button class="btn sm main" data-act="fcraft" data-id="${f.id}" ${can ? '' : 'disabled'}>🔨 Сделать · ${save.dev ? 'бесплатно' : f.cost + ' 🪵'}</button>${can ? '' : `<span class="text-[10px] text-white/45">не хватает: ${f.cost - save.wood} 🪵</span>`}</div>
      </div></div>`;
  }).join('');
  return `<div class="chip mb-3">🪵 Древесина в ящиках: <b>${save.wood}</b></div>${benchMsg ? `<div class="bench-msg">${benchMsg}</div>` : ''}
    <h3 class="font-bold mb-2 text-sm text-emerald-300">🪑 Мебель и ящики для убежища</h3>
    <div class="space-y-2">${cards}</div>
    <p class="text-xs text-white/45 mt-3">Древесина берётся <b>из ящиков убежища</b> — её находят в ящиках сети бункеров. Готовая мебель попадает в <b>инвентарь</b> (${kbd('inventory')}): оттуда её ставят куда угодно кнопкой «Поставить». <b>Стойка для оружия</b> хранит всё собранное, но не экипированное оружие — без неё оно занимает ячейки инвентаря (а если они все заняты, новое оружие не собрать). Ящики нужны, чтобы раскладывать ресурсы: что лежит в ящиках, то и считается запасами на стеллаже.</p>`;
}
// ---- Экипировка: крафт ТОЛЬКО на продвинутом верстаке. Цена зависит от класса и характеристик вещи ----
let gearSlotTab = 'pack';
const gearCostParts = g => Object.entries(g.cost).map(([k, n]) => ({ k, n, have: k === 'schem' ? (save.schemes | 0) : (save[k] | 0) }));
const gearCan = g => save.dev || gearCostParts(g).every(c => c.have >= c.n);
function gearBenchHTML() {
  const sub = GEAR_SLOTS.map(sl => `<button class="btn sm ${gearSlotTab === sl.id ? 'main' : ''}" data-act="gslot" data-id="${sl.id}">${sl.icon} ${sl.name}</button>`).join('');
  const cards = GEAR_IDS.filter(id => GEAR[id].slot === gearSlotTab).sort((a, b) => GEAR[a].cls - GEAR[b].cls).map(id => {
    const g = GEAR[id], can = gearCan(g);
    const owned = gearIn(g.slot) === id ? 1 : countIn(save.carry, id) + countIn(save.hubBag, id);
    const costTxt = save.dev ? '<span class="gcost ok">бесплатно</span>' : gearCostParts(g).map(c => `<span class="gcost ${c.have >= c.n ? 'ok' : 'no'}" title="есть: ${c.have}">${COST_LABEL[c.k]} ${c.n}</span>`).join('');
    return `<div class="wcard ${owned ? 'have' : ''}">
      <div class="gcico gcthumb">${gThumbImg(id, g)}</div>
      <div class="wbody">
        <div class="flex justify-between items-start gap-2"><b class="text-sm">${g.name} <span class="gcls c${g.cls}">${GEAR_CLASS_NAME[g.cls]}</span></b>${owned ? `<span class="wtag">✓ у вас: ${owned}</span>` : ''}</div>
        <div class="text-[11px] text-white/55 leading-snug my-1">${g.desc}</div>
        <div class="gfxrow">${gearFxHTML(g)}</div>
        <div class="flex items-center flex-wrap gap-2 mt-2"><button class="btn sm main" data-act="gcraft" data-id="${id}" ${can ? '' : 'disabled'}>🔨 Сделать</button><div class="gcosts">${costTxt}</div></div>
      </div></div>`;
  }).join('');
  return `<h3 class="font-bold mb-2 text-sm text-emerald-300">🦺 Экипировка</h3>
    <div class="flex flex-wrap gap-1.5 mb-3">${sub}</div>
    <div class="flex flex-wrap gap-2 mb-3"><div class="chip">🪵 Древесина: <b>${save.wood}</b></div><div class="chip">🔌 Кабель: <b>${save.cable | 0}</b></div><div class="chip">🔋 Батареи: <b>${save.batt | 0}</b></div><div class="chip">🩹 Бинты: <b>${save.band | 0}</b></div><div class="chip">📑 Схемы: <b>${save.schemes | 0}</b></div></div>
    <div class="space-y-2">${cards}</div>
    <p class="text-xs text-white/45 mt-3">Экипировка делается <b>только здесь</b>, на продвинутом верстаке — материалы берутся из ящиков убежища, а цена зависит от <b>класса</b> и характеристик вещи (классы IV–V требуют ещё и 📑 промышленные схемы). Готовая вещь попадёт в <b>инвентарь</b> (${kbd('inventory')}): оттуда её надевают в слот — модель персонажа изменится. Без рюкзака у вас только 8 ячеек. Дешевле всего экипировку найти: в сейфах, армейских шкафах и военных ящиках сети — с небольшим шансом.</p>`;
}
const canCraftType = c => !c.need || [].concat(c.need).some(n => save.weapons[n]);
const canAfford = c => save.dev || save.scrap >= (c.cost || 0) && save.powder >= (c.powder || 0) && save.water >= (c.water || 0) && save.caffeine >= (c.caffeine || 0) && (save.batt | 0) >= (c.batt || 0) && (save.schemes | 0) >= (c.schem || 0);
let benchMsg = '', advTab = 'weapons';
const advCan = () => ({ bp: save.dev || save.advBp, sch: save.dev || save.schemes >= ADV_BENCH.schemes, scr: save.dev || save.scrap >= ADV_BENCH.scrap });
function advBuildHTML() {
  if (save.advBench) {
    return `${benchMsg ? `<div class="bench-msg">${benchMsg}</div>` : ''}<div class="wcard have"><div class="wbody">
      <div class="flex justify-between items-start gap-2"><b class="text-base">🏭 Продвинутый верстак</b><span class="wtag">✓ верстак улучшен</span></div>
      <div class="text-sm text-white/70 leading-snug my-2">Ваш верстак у северной стены уже заменён продвинутым. Откройте вкладку «Продвинутый режим»: там серийное производство патронов и расходников, усиленные улучшения и крафт экипировки (костюмы, бронежилеты, шлемы, противогазы, рюкзаки).</div>
      <div class="text-[12px] my-2" style="color:#ffd27a">⚡ Станок работает от электричества: заправьте и запустите <b>генератор</b> (юго-восточный угол убежища) и подключите к нему кабель. Сейчас: ${benchPowered() ? '<b style="color:#8dffb8">питание есть</b>' : '<b style="color:#ff8c80">питания нет</b>'}.</div></div></div>`;
  }
  const c = advCan(), ok = c.bp && c.sch && c.scr;
  const row = (done, txt, extra) => `<div class="adv-req ${done ? 'ok' : ''}"><span class="adv-mark">${done ? '✔' : '✖'}</span><div><b>${txt}</b>${extra ? `<div class="text-[11px] text-white/55">${extra}</div>` : ''}</div></div>`;
  return `${benchMsg ? `<div class="bench-msg">${benchMsg}</div>` : ''}<div class="wcard ${ok ? 'have' : 'locked'}"><div class="wbody">
    <div class="flex justify-between items-start gap-2"><b class="text-base">🏭 Продвинутый верстак</b><span class="wtag" style="color:#ffd27a">${ok ? 'всё готово' : 'не улучшен'}</span></div>
    <div class="text-[12px] text-white/65 leading-snug my-2">Промышленный стенд со сверлильным станком, паяльной станцией и чертёжным экраном. Серийный крафт патронов и расходников выгоднее обычного, плюс усиленные улучшения выносливости, фонаря и обуви и крафт экипировки: костюмы, бронежилеты, шлемы, противогазы и рюкзаки.</div>
    <div class="space-y-2 my-3">
      ${row(c.bp, '📐 Чертёж продвинутого верстака', c.bp ? 'доставлен в убежище' : 'лежит только в армейских шкафах (вскрываются отмычкой)')}
      ${row(c.sch, `📑 Промышленные схемы: ${save.dev ? ADV_BENCH.schemes : save.schemes} / ${ADV_BENCH.schemes}`, c.sch ? 'комплект собран' : 'выпадают только из сейфов (нужна карта доступа)')}
      ${row(c.scr, `🔩 Металлолом: ${save.scrap} / ${ADV_BENCH.scrap}`, c.scr ? 'хватает' : 'берётся из ящиков убежища')}
    </div>
    <button class="btn main" data-act="advbuild" ${ok ? '' : 'disabled'}>🔨 Улучшить верстак · ${ADV_BENCH.schemes} 📑 + ${ADV_BENCH.scrap} 🔩</button>
    <div class="text-[11px] mt-2" style="color:#ffd27a">⚡ После постройки станку потребуется электричество: генератор убежища с топливом и силовой кабель (${GEN.cables} 🔌 — делается на этом верстаке из металлолома).</div>
    ${save.dev ? '<div class="text-[11px] text-amber-200 mt-2">🛠 devel01: постройка бесплатна.</div>' : ''}
  </div></div>`;
}
const basementCan = () => {
  const c = BASEMENT_COST, have = { scrap: save.scrap, wood: save.wood, cable: save.cable | 0 };
  return { have, ok: save.dev || Object.keys(c).every(k => have[k] >= c[k]) };
};
function basementHTML() {
  const c = BASEMENT_COST, bc = basementCan(), powered = benchPowered();
  const row = (k, ico2, name) => { const done = save.dev || bc.have[k] >= c[k]; return `<div class="adv-req ${done ? 'ok' : ''}"><span class="adv-mark">${done ? '✔' : '✖'}</span><div><b>${ico2} ${name}: ${save.dev ? c[k] : bc.have[k]} / ${c[k]}</b><div class="text-[11px] text-white/55">${done ? 'хватает' : 'берётся из ящиков убежища'}</div></div></div>`; };
  if (save.basement) {
    return `<div class="wcard have"><div class="wbody">
      <div class="flex justify-between items-start gap-2"><b class="text-base">🕳 Подвал</b><span class="wtag">✓ построен</span></div>
      <div class="text-sm text-white/70 leading-snug my-2">Под жилой комнатой выкопан и забетонирован подвал. Вход — стальной <b>люк в полу</b> у южной стены, между шлюзом и генератором. Внутри пусто: ящики, стойки для оружия, стулья, свечи, радио и картины вы расставляете сами — так же, как наверху.</div>
      <div class="text-[11px] text-white/55">Ящики в подвале входят в общий учёт ресурсов на стеллаже.</div></div></div>`;
  }
  return `<div class="wcard ${bc.ok && powered ? 'have' : 'locked'}"><div class="wbody">
    <div class="flex justify-between items-start gap-2"><b class="text-base">🕳 Подвал убежища</b><span class="wtag" style="color:#ffd27a">${bc.ok ? 'материалов достаточно' : 'не хватает материалов'}</span></div>
    <div class="text-[12px] text-white/65 leading-snug my-2">Продвинутый верстак умеет резать бетон и варить арматуру. С его помощью под убежищем можно пробить подвал: большое <b>пустое</b> помещение 12×10 м с лестницей и люком. Никакой обстановки там нет — чем его наполнить, решаете вы: склад из ящиков, оружейная со стойками, уютный уголок со свечами и радио.</div>
    <div class="space-y-2 my-3">
      ${row('scrap', '🔩', 'Металлолом')}
      ${row('wood', '🪵', 'Древесина')}
      ${row('cable', '🔌', 'Силовой кабель')}
    </div>
    <button class="btn main" data-act="basebuild" ${bc.ok && powered ? '' : 'disabled'}>🔨 Построить подвал · ${c.scrap} 🔩 + ${c.wood} 🪵 + ${c.cable} 🔌</button>
    ${powered ? '' : '<div class="text-[11px] mt-2" style="color:#ff8c80">⚡ Продвинутый верстак без питания: заправьте и запустите генератор и подключите кабель.</div>'}
    ${save.dev ? '<div class="text-[11px] text-amber-200 mt-2">🛠 devel01: постройка бесплатна.</div>' : ''}
  </div></div>`;
}
// ---- Расширение жилой комнаты убежища (вкладка «Постройки» продвинутого верстака) ----
const roomExpNext = () => ROOM_EXP[(save.roomExp | 0) + 1] || null;
const roomExpCan = () => {
  const nx = roomExpNext(); if (!nx) return { ok: false, have: {} };
  const have = { scrap: save.scrap, wood: save.wood, cable: save.cable | 0 };
  return { have, ok: save.dev || Object.keys(nx.cost).every(k => have[k] >= nx.cost[k]) };
};
function roomExpHTML() {
  const lv = save.roomExp | 0, cur = ROOM_EXP[lv], nx = roomExpNext(), powered = benchPowered();
  const dim = (r) => `${11 + r.dw}×${9 + r.dd} м`;
  const pips = ROOM_EXP.slice(1).map((_, i) => `<span class="pip ${i < lv ? 'on' : ''}"></span>`).join('');
  if (!nx) {
    return `<div class="wcard have"><div class="wbody">
      <div class="flex justify-between items-start gap-2"><b class="text-base">🏠 Расширение комнаты</b><span class="wtag">✓ максимум</span></div>
      <div class="my-1">${pips}</div>
      <div class="text-sm text-white/70 leading-snug my-2">Жилая комната расширена до максимума: <b>${dim(cur)}</b> — «${cur.name}». Шлюз, генератор и люк переехали к новым стенам, а мебель осталась на своих местах. Новое место свободно — расставляйте мебель так, как хочется.</div>
    </div></div>`;
  }
  const c = roomExpCan(), cost = nx.cost;
  const row = (k, ico2, name) => { const done = save.dev || c.have[k] >= cost[k]; return `<div class="adv-req ${done ? 'ok' : ''}"><span class="adv-mark">${done ? '✔' : '✖'}</span><div><b>${ico2} ${name}: ${save.dev ? cost[k] : c.have[k]} / ${cost[k]}</b><div class="text-[11px] text-white/55">${done ? 'хватает' : 'берётся из ящиков убежища'}</div></div></div>`; };
  const dirs = [];
  if (nx.dw - cur.dw) dirs.push(`на <b>${nx.dw - cur.dw} м</b> к востоку`);
  if (nx.dd - cur.dd) dirs.push(`на <b>${nx.dd - cur.dd} м</b> к югу`);
  return `<div class="wcard ${c.ok && powered ? 'have' : 'locked'}"><div class="wbody">
    <div class="flex justify-between items-start gap-2"><b class="text-base">🏠 Расширить комнату — ${nx.name}</b><span class="wtag" style="color:#ffd27a">${c.ok ? 'материалов достаточно' : 'не хватает материалов'}</span></div>
    <div class="my-1">${pips} <span class="text-[11px] text-white/55">уровень ${lv} / ${ROOM_EXP.length - 1}</span></div>
    <div class="text-[12px] text-white/65 leading-snug my-2">Верстак вырежет часть несущих стен и усилит перекрытия балками. Стены отодвинутся ${dirs.join(' и ')}: комната станет <b>${dim(cur)} → ${dim(nx)}</b>. Шлюз, генератор и люк в подвал переедут к новым стенам, силовой кабель удлинится сам. Вся мебель останется там, где стоит.</div>
    <div class="space-y-2 my-3">
      ${row('scrap', '🔩', 'Металлолом')}
      ${row('wood', '🪵', 'Древесина')}
      ${row('cable', '🔌', 'Силовой кабель')}
    </div>
    <button class="btn main" data-act="roomexp" ${c.ok && powered ? '' : 'disabled'}>🔨 Расширить · ${cost.scrap} 🔩 + ${cost.wood} 🪵 + ${cost.cable} 🔌</button>
    ${powered ? '' : '<div class="text-[11px] mt-2" style="color:#ff8c80">⚡ Продвинутый верстак без питания: заправьте и запустите генератор и подключите кабель.</div>'}
    ${save.dev ? '<div class="text-[11px] text-amber-200 mt-2">🛠 devel01: постройка бесплатна.</div>' : ''}
  </div></div>`;
}
// пересобрать жилую комнату после расширения (мебель и состояние переносятся)
function rebuildMainRoom() {
  const old = hubMain;
  if (old) { scene.remove(old.group); disposeRoom(old); }
  hubMain = createHubRoom(save.roomExp | 0);
  if (hubLoc === 'main') {
    hub = hubMain; scene.add(hub.group);
    hub.syncPlaced(placedIn('main')); hub.refresh(save);
  }
}
function weaponCardsHTML(list) {
    const statsHTML = st => `<div class="wstats">${st.map(([n, v]) => `<div><span>${n}</span><i><b style="width:${v}%"></b></i></div>`).join('')}</div>`;
    const slotName = id => SLOTS.find(x => x.id === WEAPONS[id].slot).name;
    // кнопка/метка слота для собранного оружия ближнего боя и основного
    const equipCtl = id => { if (isEquipped(id)) return ` <span class="wtag" style="margin-left:.4rem">⚔ в слоте «${slotName(id)}»</span>`;
      const f = isStarter(id) ? null : findWeapon(id);
      return (f ? ` <span class="wtag" style="margin-left:.4rem">${f.kind === 'rack' ? '🗄 на стойке' : f.kind === 'bag' ? '🎒 в инвентаре' : '🏠 в убежище'}</span>` : '')
        + ` <button class="btn sm main" style="margin-left:.4rem" data-act="hubequip" data-id="${id}">⚔ Экипировать в слот «${slotName(id)}»</button>`; };
    return list.map(w => {
      const have = save.weapons[w.id], stow = canStow(), can = (save.dev || save.scrap >= w.cost) && stow;
      const locked = w.blueprint && !save.blueprints[w.blueprint];
      if (locked) {
        return `<div class="wcard locked">
        <div class="wprev-wrap"><canvas class="wprev dark" data-wpn="${w.id}"></canvas><span class="lockico">🔒</span></div>
        <div class="wbody">
          <div class="flex justify-between items-start gap-2"><b class="text-sm">${w.name}</b><span class="wtag" style="color:#ffcf7a">📐 нет чертежа</span></div>
          <div class="text-[11px] text-white/55 leading-snug my-1">Секретная разработка. Чтобы собрать это оружие, нужно найти его <b>чертёж</b> — он спрятан в ящиках сети бункеров. Исследуйте контейнеры (особенно ящики, оружейные и инструментальные) и вернитесь в убежище с находкой.</div>
          <div class="wstats" style="opacity:.35">${w.stats.map(([n]) => `<div><span>${n}</span><i><b style="width:0%"></b></i></div>`).join('')}</div>
          <div class="mt-2"><button class="btn sm" disabled>🔒 Чертёж не найден</button></div>
        </div></div>`;
      }
      return `<div class="wcard ${have ? 'have' : ''}">
        <canvas class="wprev" data-wpn="${w.id}" title="Потяните мышью, чтобы повернуть"></canvas>
        <div class="wbody">
          <div class="flex justify-between items-start gap-2"><b class="text-sm">${w.name}</b>${have ? '<span class="wtag">✓ в арсенале</span>' : w.blueprint ? '<span class="wtag" style="color:#9fe8ff">📐 чертёж найден</span>' : ''}</div>
          <div class="text-[11px] text-white/55 leading-snug my-1">${w.desc}</div>
          ${statsHTML(w.stats)}
          ${have
            ? `<div class="text-[11px] text-emerald-300/90 mt-1.5">${w.melee ? `Слот «Ближний бой» · клавиша ${kbd('w3')}.` : `Патроны — ниже, в мастерской. Слот «${slotName(w.id)}» · клавиша ${kbd(WEAPONS[w.id].slot === 'pistol' ? 'w2' : 'w1')}.`}${equipCtl(w.id)}</div>`
            : `<div class="flex items-center gap-2 mt-2"><button class="btn sm main" data-act="wcraft" data-id="${w.id}" ${can ? '' : 'disabled'}>🔨 Собрать · ${w.cost} 🔩</button><span class="text-[10px] text-white/45">${w.giveTxt}</span></div>${stow ? '' : '<div class="text-[11px] mt-1" style="color:#ffb27a">🎒 Нет места: все ячейки инвентаря заняты. Освободите ячейку или сделайте 🗄 стойку для оружия (вкладка «Мебель»).</div>'}`}
        </div></div>`;
    }).join('');
}
function bench2HTML() {
  const tabs = `<div class="set-tabs" style="max-width:52rem"><button data-act="atab" data-id="weapons" class="${advTab === 'weapons' ? 'on' : ''}">🔫 Оружие</button><button data-act="atab" data-id="craft" class="${advTab === 'craft' ? 'on' : ''}">🏭 Серийное производство</button><button data-act="atab" data-id="ups" class="${advTab === 'ups' ? 'on' : ''}">⬆ Усиленные улучшения</button><button data-act="atab" data-id="gear" class="${advTab === 'gear' ? 'on' : ''}">🦺 Экипировка</button><button data-act="atab" data-id="build" class="${advTab === 'build' ? 'on' : ''}">🏗 Постройки</button></div>`;
  const chips = `<div class="flex flex-wrap gap-2 mb-3"><div class="chip">🔩 Металлолом: <b>${save.scrap}</b></div><div class="chip">🧨 Порох: <b>${save.powder}</b></div><div class="chip">💧 Вода: <b>${save.water}</b></div><div class="chip">☕ Кофеин: <b>${save.caffeine}</b></div><div class="chip">🔋 Батареи: <b>${save.batt | 0}</b></div><div class="chip">📑 Схемы: <b>${save.schemes | 0}</b></div><div class="chip gen-chip" id="genChip">⚡ Генератор: <b>${genFuelTxt()}</b></div></div>`;
  const msg = benchMsg ? `<div class="bench-msg">${benchMsg}</div>` : '';
  if (advTab === 'weapons') {
    const list = WCRAFT.filter(w => w.adv);
    return tabs + chips + msg + `<h3 class="font-bold mb-2 text-sm text-emerald-300">🔫 Заводское оружие</h3>
      <p class="text-xs text-white/55 mb-2">Всё заводское огнестрельное оружие теперь собирается <b>только здесь</b> — на продвинутом верстаке (нужен генератор). На обычном верстаке остались самопалы (обрез, самопальный MP5, самопальный АК-74У, «Поджига») и оружие ближнего боя.</p>
      <div class="space-y-2 mb-4">${weaponCardsHTML(list)}</div>`;
  }
  if (advTab === 'gear') return tabs + msg + gearBenchHTML();
  if (advTab === 'build') return tabs + chips + msg + roomExpHTML() + basementHTML();
  if (advTab === 'ups') {
    const cards = Object.keys(ADV_UPS).map(k => {
      const u = ADV_UPS[k], l = save.up2[k] | 0, maxed = l >= u.max, cost = u.cost(l), can = save.dev || save.scrap >= cost;
      const pips = Array.from({ length: u.max }, (_, i) => `<span class="pip ${i < l ? 'on' : ''}"></span>`).join('');
      return `<div class="up"><div class="flex justify-between items-center"><b class="text-sm">${u.name}</b><span>${pips}</span></div>
        <div class="text-xs text-white/55 my-1">${u.desc}</div>
        <button class="btn sm" data-act="aup" data-id="${k}" ${maxed || !can ? 'disabled' : ''}>${maxed ? 'Максимум' : 'Улучшить · ' + (save.dev ? 'бесплатно' : cost + ' 🔩')}</button></div>`;
    }).join('');
    return tabs + chips + msg + `<h3 class="font-bold mb-2 text-sm text-emerald-300">⬆ Усиленные улучшения (сверх обычных)</h3><div class="grid sm:grid-cols-2 gap-2">${cards}</div>
      <p class="text-xs text-white/45 mt-3">Эти улучшения складываются с обычными, которые делают на простом верстаке. Металлолом берётся из ящиков убежища.</p>`;
  }
  const items = ADV_CRAFT.filter(canCraftType);
  const list = Object.keys(ADV_GROUPS).map(gk => {
    const l = items.filter(c => c.grp === gk); if (!l.length) return '';
    return `<h4 class="sec-h">${ADV_GROUPS[gk]}</h4><div class="grid sm:grid-cols-2 gap-2">${l.map(c => `<button class="btn sm" style="width:100%" data-act="acraft" data-id="${c.id}" ${canAfford(c) ? '' : 'disabled'}>${c.name}</button>`).join('')}</div>`;
  }).join('');
  return tabs + chips + msg + `<h3 class="font-bold mb-2 text-sm text-emerald-300">🏭 Серийное производство</h3>${list}
    <p class="text-xs text-white/45 mt-3">Станок делает те же патроны и расходники, что и обычный верстак, но в 1,5–3 раза больше за те же материалы, а ещё — оптовые партии и наборы. Он работает от генератора: следите за топливом. Готовое попадает в <b>инвентарь</b> — разложите его по ящикам.</p>`;
}
/* ====================== ГЕНЕРАТОР И ЭЛЕКТРИЧЕСТВО ======================
   Генератор убежища работает на топливе (🛢 из ящиков), его заправляют вручную. Пока он запущен — топливо горит
   (медленно в простое, быстрее, когда открыт продвинутый верстак). Продвинутый верстак работает только если:
   кабель подключён к генератору (мини-игра с проводами), генератор запущен и в баке есть топливо. */
const genCap = () => GEN.cap + 30 * (save.gen.up.tank | 0);
const genUse = loaded => (loaded ? GEN.load : GEN.idle) * (1 - 0.2 * (save.gen.up.eco | 0));
const genRunning = () => !!save.gen.on && (save.dev || save.gen.fuel > 0);
const benchPowered = () => !!save.advBench && !!save.gen.wired && genRunning();
// продвинутый режим — это вкладка того же верстака (после улучшения верстак заменяется продвинутым)
const advOnBench = () => !!save.advBench && hubStation === 'bench' && benchTab === 'adv';
const genFuelTxt = () => `${Math.floor(save.dev ? genCap() : save.gen.fuel)} / ${genCap()} 🛢${genRunning() ? ' · работает' : ''}`;
let genMsg = '', genMsgBad = false, genView = 'main', wire = null, genSaveT = 0, genUiT = 0, genHumN = null;
const setGenMsg = (t, bad = false) => { genMsg = t; genMsgBad = bad; };
const WIRE_COLORS = [{ id: 'r', c: '#ff5a4a', n: 'красный' }, { id: 'b', c: '#4aa8ff', n: 'синий' }, { id: 'y', c: '#ffd24a', n: 'жёлтый' }, { id: 'g', c: '#5cdc80', n: 'зелёный' }];
function newWire() {
  const ids = WIRE_COLORS.map(w => w.id); let right;
  do { right = shuffle(ids.slice()); } while (right.every((c, i) => c === ids[i]));
  return { right, done: [], sel: null, msg: '', errs: 0 };
}
function genUpdateGauge() {
  const cap = genCap(), f = save.dev ? cap : save.gen.fuel, pct = Math.round(f / cap * 100);
  const bar = $('genFuelBar'), tx = $('genFuelTxt'), chip = $('genChip');
  if (bar) { bar.style.width = pct + '%'; bar.classList.toggle('low', pct < 20); }
  if (tx) tx.innerHTML = `🛢 Бак: <b>${Math.floor(f)}</b> / ${cap}`;
  if (chip) chip.innerHTML = `⚡ Генератор: <b>${genFuelTxt()}</b>`;
}
function genTick(dt) {
  const g = save.gen; if (!g || !g.on || hubMode === 'pause') return;
  if (!save.dev) {
    g.fuel = Math.max(0, g.fuel - genUse(g.wired && advOnBench()) * dt);
    if (g.fuel <= 0) {
      g.fuel = 0; g.on = false; store(); sfx.genStop(); toast('⛽ Генератор заглох: кончилось топливо', 'bad');
      if (hubStation === 'gen' || advOnBench()) renderStation();
      return;
    }
  }
  genSaveT += dt; if (genSaveT > 4) { genSaveT = 0; store(); }
  genUiT += dt; if (genUiT > 0.4) { genUiT = 0; genUpdateGauge(); }
}
// ровный гул генератора: слышен по всему убежищу, громче вблизи
function genHum(on, dist) {
  if (!AC) return;
  if (!genHumN) {
    const g = AC.createGain(); g.gain.value = 0;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240;
    const am = AC.createGain(); am.gain.value = 0.7;
    const o1 = AC.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 41;
    const o2 = AC.createOscillator(); o2.type = 'square'; o2.frequency.value = 82.6;
    const lfo = AC.createOscillator(); lfo.frequency.value = 9; const lg = AC.createGain(); lg.gain.value = 0.3;
    o1.connect(lp); o2.connect(lp); lp.connect(am); am.connect(g); g.connect(master); lfo.connect(lg); lg.connect(am.gain);
    o1.start(); o2.start(); lfo.start();
    genHumN = { g, on: false };
  }
  genHumN.on = on;
  const v = on ? 0.012 + 0.05 * clamp(1 - dist / 10, 0, 1) : 0;
  genHumN.g.gain.setTargetAtTime(v, AC.currentTime, 0.25);
}
const reqRow = (done, txt, extra) => `<div class="adv-req ${done ? 'ok' : ''}"><span class="adv-mark">${done ? '✔' : '✖'}</span><div><b>${txt}</b>${extra ? `<div class="text-[11px] text-white/55">${extra}</div>` : ''}</div></div>`;
function benchOffHTML() {
  const g = save.gen, fuel = save.dev || g.fuel > 0;
  return `<div class="wcard locked"><div class="wbody">
    <div class="flex justify-between items-start gap-2"><b class="text-base">🏭 Продвинутый верстак</b><span class="wtag" style="color:#ff8c80">⚡ нет питания</span></div>
    <div class="text-[12px] text-white/65 leading-snug my-2">Экран погашен, станок обесточен. Продвинутому верстаку нужно электричество — его даёт генератор убежища. Выполните три условия:</div>
    <div class="space-y-2 my-3">
      ${reqRow(!!g.wired, '🔌 Кабель подключён к генератору', g.wired ? 'линия проложена вдоль стен' : `подключается в панели генератора · нужно ${GEN.cables} 🔌 (в ящиках: ${save.cable}). Кабель делается на обычном верстаке из металлолома.`)}
      ${reqRow(fuel, '🛢 В баке есть топливо', fuel ? `в баке ${Math.floor(g.fuel)} / ${genCap()}` : `бак пуст · топлива в ящиках: ${save.fuel}`)}
      ${reqRow(genRunning(), '⚡ Генератор запущен', genRunning() ? 'работает' : 'запускается кнопкой в панели генератора')}
    </div>
    <div class="text-[12px] leading-snug" style="color:#ffd27a">📍 Генератор — большой зелёный агрегат в юго-восточном углу убежища. Подойдите к нему и нажмите ${kbd('interact')}.</div>
  </div></div>`;
}
function wireHTML(msg) {
  const w = wire, Y = i => 44 + i * 50, lx = 52, rx = 268;
  let svg = `<rect x="6" y="26" width="44" height="${Y(3) - 26 + 28}" rx="8" fill="#243038" stroke="#46555f"/><rect x="270" y="26" width="44" height="${Y(3) - 26 + 28}" rx="8" fill="#2a2f36" stroke="#46555f"/>
    <text x="28" y="16" fill="#9fb4ba" font-size="11" text-anchor="middle" font-weight="700">ГЕНЕРАТОР</text><text x="292" y="16" fill="#9fb4ba" font-size="11" text-anchor="middle" font-weight="700">ВЕРСТАК</text>`;
  for (const id of w.done) {
    const c = WIRE_COLORS.find(x => x.id === id), li = WIRE_COLORS.indexOf(c), ri = w.right.indexOf(id);
    svg += `<path d="M${lx} ${Y(li)} C ${lx + 90} ${Y(li)}, ${rx - 90} ${Y(ri)}, ${rx} ${Y(ri)}" fill="none" stroke="#111" stroke-width="9" stroke-linecap="round"/><path d="M${lx} ${Y(li)} C ${lx + 90} ${Y(li)}, ${rx - 90} ${Y(ri)}, ${rx} ${Y(ri)}" fill="none" stroke="${c.c}" stroke-width="5" stroke-linecap="round"/>`;
  }
  WIRE_COLORS.forEach((c, i) => {
    const done = w.done.includes(c.id), sel = w.sel === c.id;
    svg += `<g data-act="wire_l" data-id="${c.id}" style="cursor:${done ? 'default' : 'pointer'}"><circle cx="${lx}" cy="${Y(i)}" r="24" fill="transparent"/><rect x="14" y="${Y(i) - 5}" width="${lx - 14}" height="10" rx="3" fill="${c.c}"/><circle cx="${lx}" cy="${Y(i)}" r="${sel ? 13 : 10}" fill="${c.c}" stroke="${sel ? '#fff' : '#111'}" stroke-width="${sel ? 3 : 2}"/>${sel ? `<circle cx="${lx}" cy="${Y(i)}" r="18" fill="none" stroke="#fff" stroke-opacity=".6" stroke-dasharray="4 3"/>` : ''}</g>`;
  });
  w.right.forEach((id, i) => {
    const c = WIRE_COLORS.find(x => x.id === id), done = w.done.includes(id);
    svg += `<g data-act="wire_r" data-id="${id}" style="cursor:${done ? 'default' : 'pointer'}"><circle cx="${rx}" cy="${Y(i)}" r="24" fill="transparent"/><rect x="${rx}" y="${Y(i) - 5}" width="${306 - rx}" height="10" rx="3" fill="${c.c}"/><circle cx="${rx}" cy="${Y(i)}" r="10" fill="${done ? c.c : '#1b2227'}" stroke="${c.c}" stroke-width="3"/></g>`;
  });
  return `<div class="wcard have"><div class="wbody">
    <div class="flex justify-between items-start gap-2"><b class="text-base">🔌 Подключение кабеля</b><span class="wtag">${w.done.length} / ${WIRE_COLORS.length}</span></div>
    <div class="text-[12px] text-white/65 leading-snug my-2">Соедините провода одного цвета: нажмите на клемму генератора слева, затем на клемму того же цвета справа — на верстаке. Перепутанные провода дают искру, но ничего не ломают.</div>
    ${msg}${w.msg ? `<div class="bench-msg bad">${w.msg}</div>` : ''}
    <div class="wire-box"><svg viewBox="0 0 320 ${Y(3) + 40}" class="wire-svg">${svg}</svg></div>
    <div class="flex items-center gap-2 mt-3"><button class="btn sm" data-act="gen_wirecancel">← Отмена</button><span class="text-[11px] text-white/45">Кабели спишутся (${GEN.cables} 🔌), когда все провода будут подключены.</span></div>
  </div></div>`;
}
function genHTML() {
  const g = save.gen, cap = genCap(), fuel = save.dev ? cap : g.fuel, pct = Math.round(fuel / cap * 100), run = genRunning();
  const msg = genMsg ? `<div class="bench-msg ${genMsgBad ? 'bad' : ''}">${genMsg}</div>` : '';
  if (genView === 'wire' && wire) return wireHTML(msg);
  const tag = run ? '<span class="wtag" style="color:#8dffb8">● работает</span>' : fuel > 0 ? '<span class="wtag" style="color:#ffd27a">○ заглушен</span>' : '<span class="wtag" style="color:#ff8c80">⛽ бак пуст</span>';
  const room = Math.floor(cap - fuel + 1e-6);
  const idleM = (genUse(false) * 60).toFixed(1), loadM = (genUse(true) * 60).toFixed(1);
  let wiring;
  if (!save.advBench) wiring = `<div class="text-[12px] text-white/60 leading-snug">Подключать пока нечего: верстак ещё не улучшен до продвинутого (вкладка «⬆ Улучшить верстак» на верстаке).</div>`;
  else if (g.wired) wiring = `${reqRow(true, '🏭 Продвинутый верстак — кабель подключён', run ? 'линия под напряжением' : 'линия готова — запустите генератор')}<button class="btn sm mt-2" data-act="gen_unwire">✂ Отсоединить кабель (вернёт ${GEN.cables} 🔌)</button>`;
  else wiring = `${reqRow(false, '🏭 Продвинутый верстак — не подключён', `нужно ${GEN.cables} 🔌 кабеля · в ящиках: ${save.cable}${save.cable < GEN.cables && !save.dev ? ' — сделайте на обычном верстаке (3 🔩 → 2 🔌)' : ''}`)}<button class="btn sm main mt-2" data-act="gen_wire" ${save.dev || save.cable >= GEN.cables ? '' : 'disabled'}>🔌 Подключить кабель · ${GEN.cables} 🔌</button>`;
  const ups = Object.keys(GEN_UPS).map(k => {
    const u = GEN_UPS[k], l = g.up[k] | 0, maxed = l >= u.max, cost = u.cost(l), can = save.dev || save.scrap >= cost;
    const pips = Array.from({ length: u.max }, (_, i) => `<span class="pip ${i < l ? 'on' : ''}"></span>`).join('');
    return `<div class="up"><div class="flex justify-between items-center"><b class="text-sm">${u.name}</b><span>${pips}</span></div><div class="text-xs text-white/55 my-1">${u.desc}</div>
      <button class="btn sm" data-act="gen_up" data-id="${k}" ${maxed || !can ? 'disabled' : ''}>${maxed ? 'Максимум' : 'Улучшить · ' + (save.dev ? 'бесплатно' : cost + ' 🔩')}</button></div>`;
  }).join('');
  return `<div class="flex flex-wrap gap-2 mb-3"><div class="chip">🛢 Топливо в ящиках: <b>${save.fuel}</b></div><div class="chip">🔌 Кабели: <b>${save.cable}</b></div><div class="chip">🔩 Металлолом: <b>${save.scrap}</b></div></div>
    ${msg}
    <div class="bench-grid"><div>
      <div class="wcard ${run ? 'have' : ''}"><div class="wbody">
        <div class="flex justify-between items-start gap-2"><b class="text-base">⚡ Бензиновый генератор «Искра»</b>${tag}</div>
        <div class="text-[12px] text-white/65 leading-snug my-2">Даёт электричество убежищу. Работает на топливе 🛢, которое нужно заправлять вручную; заглохнет, когда бак опустеет. Потребителям нужен кабель.</div>
        <div class="gen-bar"><i id="genFuelBar" class="${pct < 20 ? 'low' : ''}" style="width:${pct}%"></i></div>
        <div class="text-sm my-1" id="genFuelTxt">🛢 Бак: <b>${Math.floor(fuel)}</b> / ${cap}</div>
        <div class="text-[11px] text-white/50">Расход: ${idleM} ед./мин в простое · ${loadM} ед./мин при работе верстака.${save.dev ? ' 🛠 devel01: топливо не тратится.' : ''}</div>
        <div class="flex flex-wrap gap-2 mt-3">
          <button class="btn sm" data-act="gen_fill" ${room < 1 || (!save.dev && save.fuel < 1) ? 'disabled' : ''}>🛢 Заправить +${GEN.fill}</button>
          <button class="btn sm" data-act="gen_full" ${room < 1 || (!save.dev && save.fuel < 1) ? 'disabled' : ''}>🛢 Залить до полного</button>
          <button class="btn sm ${run ? '' : 'main'}" data-act="gen_toggle">${run ? '⏹ Заглушить' : '▶ Запустить'}</button>
        </div>
        <div class="text-[11px] text-white/45 mt-2">Топливо берётся из ящиков убежища. Его находят в ящиках сети (особенно в генераторных и инструментальных ящиках), а ещё делают на верстаке: 3 🔩 → 10 🛢.</div>
      </div></div>
      <h3 class="font-bold mt-4 mb-2 text-sm text-emerald-300">🔌 Подключения</h3>
      <div class="wcard"><div class="wbody">${wiring}</div></div>
    </div>
    <div><h3 class="font-bold mb-2 text-sm text-emerald-300">⬆ Улучшения генератора</h3><div class="space-y-2">${ups}</div></div></div>`;
}
function genAct(act, id) {
  const g = save.gen; let ch = false, re = true;
  if (act === 'gen_fill' || act === 'gen_full') {
    const cap = genCap(), room = Math.floor(cap - g.fuel + 1e-6), want = act === 'gen_full' ? room : Math.min(GEN.fill, room);
    if (room < 1) setGenMsg('Бак уже полон.', true);
    else if (!save.dev && save.fuel < 1) setGenMsg('В ящиках убежища нет топлива 🛢. Найдите его в сети бункеров или сделайте на верстаке.', true);
    else {
      const n = save.dev ? want : baseTake('fuel', Math.min(want, save.fuel));
      g.fuel = Math.min(cap, g.fuel + n); ch = true; sfx.pour();
      setGenMsg(`✔ Заправлено: +${n} 🛢. В баке ${Math.floor(g.fuel)} / ${cap}.`);
    }
  } else if (act === 'gen_toggle') {
    if (g.on) { g.on = false; sfx.genStop(); setGenMsg('Генератор заглушен. Электричество отключено.'); }
    else if (!save.dev && g.fuel < 0.05) { setGenMsg('Бак пуст — сначала заправьте генератор.', true); sfx.click(); }
    else { g.on = true; sfx.genStart(); setGenMsg('✔ Генератор запущен.' + (g.wired ? ' Продвинутый верстак под напряжением.' : save.advBench ? ' Но кабель к верстаку не подключён — подключите его ниже.' : '')); }
    ch = true;
  } else if (act === 'gen_wire') {
    if (!save.advBench) return;
    if (!save.dev && save.cable < GEN.cables) { setGenMsg(`Не хватает кабеля: нужно ${GEN.cables} 🔌.`, true); }
    else { genView = 'wire'; wire = newWire(); setGenMsg(''); sfx.click(); }
  } else if (act === 'gen_wirecancel') { genView = 'main'; wire = null; setGenMsg(''); sfx.click(); }
  else if (act === 'gen_unwire') {
    g.wired = false; if (!save.dev) baseGive('cable', GEN.cables); ch = true; sfx.click();
    setGenMsg(`Кабель отсоединён — ${GEN.cables} 🔌 лежат в вашем инвентаре. Продвинутый верстак обесточен.`);
  } else if (act === 'gen_up') {
    const u = GEN_UPS[id], l = g.up[id] | 0, cost = u && u.cost(l);
    if (u && l < u.max && (save.dev || save.scrap >= cost)) { if (!save.dev) baseTake('scrap', cost); g.up[id] = l + 1; ch = true; sfx.heal(); setGenMsg(`✔ ${u.name.replace(/^\S+\s/, '')}: уровень ${l + 1}`); }
  } else if (act === 'wire_l') {
    if (!wire || wire.done.includes(id)) return;
    wire.sel = id; wire.msg = ''; sfx.click();
  } else if (act === 'wire_r') {
    if (!wire || wire.done.includes(id)) return;
    if (!wire.sel) { wire.msg = 'Сначала выберите провод слева — на клемме генератора.'; sfx.click(); }
    else if (wire.sel === id) {
      wire.done.push(id); wire.sel = null; wire.msg = ''; sfx.pick();
      if (wire.done.length === WIRE_COLORS.length) {
        if (!save.dev) baseTake('cable', GEN.cables);
        g.wired = true; genView = 'main'; wire = null; ch = true; sfx.heal();
        setGenMsg('✔ Кабель подключён: линия «генератор → продвинутый верстак» проложена вдоль стен.' + (genRunning() ? ' Верстак под напряжением!' : ' Осталось заправить и запустить генератор.'));
      }
    } else { wire.sel = null; wire.errs++; wire.msg = '⚡ Искра! Цвета не совпадают — проверьте провода.'; sfx.spark(); }
  }
  if (ch) { syncStash(); store(); hub.refresh(save); renderHubHud(); }
  if (re) renderStation();
}
function stationHTML(id) {
  if (id === 'gen') return genHTML();
  if (id === 'bench') {
    const btabs = `<div class="set-tabs" style="max-width:50rem"><button data-act="btab" data-id="weapons" class="${benchTab === 'weapons' ? 'on' : ''}">🔫 Оружие и мастерская</button><button data-act="btab" data-id="furniture" class="${benchTab === 'furniture' ? 'on' : ''}">🪑 Мебель</button><button data-act="btab" data-id="adv" class="${benchTab === 'adv' ? 'on' : ''}">${save.advBench ? '🏭 Продвинутый режим' + (benchPowered() ? ' ⚡' : '') : '⬆ Улучшить верстак'}</button></div>` + (save.dev ? '<div class="bench-msg">🛠 Режим devel01: всё оружие и вся мебель уже доступны, крафт и улучшения бесплатны.</div>' : '');
    if (benchTab === 'furniture') return btabs + furnitureHTML();
    if (benchTab === 'adv') return btabs + (save.advBench ? (benchPowered() ? bench2HTML() : benchOffHTML()) : advBuildHTML());
    const statsHTML = st => `<div class="wstats">${st.map(([n, v]) => `<div><span>${n}</span><i><b style="width:${v}%"></b></i></div>`).join('')}</div>`;
    const slotName = id => SLOTS.find(x => x.id === WEAPONS[id].slot).name;
    const starter = (pc, id, slotN, tail) => `<div class="wcard have">
        <canvas class="wprev" data-wpn="${id}" title="Потяните мышью, чтобы повернуть"></canvas>
        <div class="wbody">
          <div class="flex justify-between items-start gap-2"><b class="text-sm">${pc.name}</b><span class="wtag">✓ стартовое</span></div>
          <div class="text-[11px] text-white/55 leading-snug my-1">${pc.desc}</div>
          ${statsHTML(pc.stats)}
          <div class="text-[11px] text-emerald-300/90 mt-1.5">${tail}${id === 'pipe' || (id === 'pistol' && save.weapons.revolver) ? equipCtl(id) : ''}</div>
        </div></div>`;
    // кнопка/метка слота для собранного оружия ближнего боя и основного
    const equipCtl = id => { if (isEquipped(id)) return ` <span class="wtag" style="margin-left:.4rem">⚔ в слоте «${slotName(id)}»</span>`;
      const f = isStarter(id) ? null : findWeapon(id);
      return (f ? ` <span class="wtag" style="margin-left:.4rem">${f.kind === 'rack' ? '🗄 на стойке' : f.kind === 'bag' ? '🎒 в инвентаре' : '🏠 в убежище'}</span>` : '')
        + ` <button class="btn sm main" style="margin-left:.4rem" data-act="hubequip" data-id="${id}">⚔ Экипировать в слот «${slotName(id)}»</button>`; };
    const pcard = starter(PISTOL_CARD, 'pistol', 2, `Слот «Пистолет» · клавиша ${kbd('w2')}`)
      + starter(PIPE_CARD, 'pipe', 3, `Слот «Ближний бой» · клавиша ${kbd('w3')} · быстрый удар ${kbd('melee')}.`);
    const wcards = weaponCardsHTML(WCRAFT.filter(w => !w.adv));
    const craft = CRAFT.filter(canCraftType).map(c => `<button class="btn sm" style="width:100%" data-act="craft" data-id="${c.id}" ${canAfford(c) ? '' : 'disabled'} title="${c.powder && save.powder < c.powder ? 'Не хватает пороха — ищите его в сети бункеров (особенно в оружейных, складах и генераторных)' : (c.water && (save.water < c.water || save.caffeine < c.caffeine)) ? 'Вода и кофеин лежат в холодильниках и ящиках столовой' : ''}">${c.name}</button>`).join('');
    return btabs + `<div class="bench-grid">
      <div><div class="flex flex-wrap gap-2 mb-3"><div class="chip">🔩 Металлолом: <b>${save.scrap}</b></div><div class="chip">🧨 Порох: <b>${save.powder}</b></div><div class="chip">💧 Вода: <b>${save.water}</b></div><div class="chip">☕ Кофеин: <b>${save.caffeine}</b></div></div>
        ${benchMsg ? `<div class="bench-msg">${benchMsg}</div>` : ''}
        <h3 class="font-bold mb-2 text-sm text-emerald-300">🔫 Самопалы и ближний бой</h3><p class="text-xs text-white/50 mb-2">Заводское оружие (винтовки, АК-74М, АС «Вал», револьвер, дробовик, огнемёт) собирается только на 🏭 продвинутом верстаке.</p><div class="space-y-2 mb-4">${pcard}${wcards}</div>
        <h3 class="font-bold mb-2 text-sm text-emerald-300">🛠 Мастерская</h3><div class="grid sm:grid-cols-2 gap-2">${craft}</div>
        <p class="text-xs text-white/45 mt-3">Материалы верстак берёт <b>из ящиков убежища</b>, а готовое кладёт в <b>инвентарь</b> — разложите его по ящикам сами. 🥤 <b>Энергетик</b> делают из 💧 воды и ☕ кофеина (их находят в столовой): после глотка выносливость восстанавливается быстрее 60 секунд. Металлолом приносят с вылазок. Из него выходят оружие, бинты, аптечки, батареи и 🗝 <b>отмычки</b> — ими на вылазках вскрывают <b>армейские шкафы</b> (карта доступа к ним не подходит); сейфы отмычкой не открыть. Отмычка может сломаться, так что делайте с запасом. <b>Патроны</b> делают из металлолома и 🧨 пороха — порох ищут в ящиках сети бункеров, особенно в оружейных, на складах и в генераторных.</p></div>
      <div><h3 class="font-bold mb-2 text-sm text-emerald-300">⬆ Улучшения</h3><div class="space-y-2">${Object.keys(UPS).map(upCard).join('')}</div></div></div>`;
  }
  if (id === 'table') {
    const tabs = `<div class="set-tabs" style="max-width:26rem"><button data-act="tab" data-id="notes" class="${tableTab === 'notes' ? 'on' : ''}">📻 Сводка и дневник</button><button data-act="tab" data-id="almanac" class="${tableTab === 'almanac' ? 'on' : ''}">📕 Альманах Бывших</button></div>`;
    if (tableTab === 'almanac') return tabs + almanacHTML();
    const jr = save.notes.length
      ? save.notes.map((i, k) => `<div class="noteitem diary-line" data-act="note" data-id="${i}"><span class="diary-no">${k + 1}.</span> ${NOTES[i][0]}</div>`).join('')
      : '<div class="diary-line diary-empty">Пока пусто. Записки найдутся в ящиках и хранилищах. Всего их ' + NOTES.length + '.</div>';
    return tabs + `<div class="grid md:grid-cols-5 gap-4 items-start">
      <div class="md:col-span-2"><h3 class="font-bold mb-2 text-sm text-emerald-300">📻 Сводка дня ${save.day}</h3>
        <p class="text-sm text-white/80 leading-relaxed">${HUB_LINES[Math.min(HUB_LINES.length - 1, Math.floor((save.day - 1) / 2))]}</p></div>
      <div class="md:col-span-3"><div class="diary-paper">
        <div class="diary-pin"></div>
        <h3 class="diary-title">Дневник находок</h3>
        <div class="diary-count">записей: ${save.notes.length} из ${NOTES.length}</div>
        <div class="diary-list">${jr}</div>
        <div id="stNote" class="diary-note">${save.notes.length ? '<span class="diary-hint">Нажми на строчку — я перепишу запись целиком…</span>' : ''}</div>
      </div></div></div>`;
  }
  if (id === 'shelf') {
    const cap = carryCap(), rationOk = save.food > 0 || hubBagHas('food') || countIn(save.carry, 'food') > 0, crates = crateRecs(), used = crates.reduce((a, r) => a + r.items.length, 0), total = crates.reduce((a, r) => a + CRATES[r.id].cap, 0), un = hubUnplaced();
    return `<div class="grid md:grid-cols-2 gap-4">
      <div><div class="text-xs text-white/55 mb-2">Общее количество ресурсов во всех ящиках убежища:</div>${STASH_KEYS.map(k => `<div class="stat"><span>${LABELS[k]}</span><b>${save[k]}</b></div>`).join('')}</div>
      <div class="text-sm">${rationOk
        ? `<span class="text-white/60">Рацион: −1 🍞 перед вылазкой. С собой на вылазку уходит весь инвентарь игрока (${kbd('inventory')}) — слева, там же лежит добыча прошлых вылазок. Положили патроны — пойдёте с патронами, ничего не положили — пойдёте пустым.</span>`
        : `<span style="color:#ff8c80">Еды в ящиках нет! Вы выйдете голодным: −35% к здоровью.</span>`}
        <div class="text-white/60 mt-2">🎒 Рюкзак: <b>${cap}</b> ячеек.</div>
        <div class="text-white/60 mt-2">🗄 Ящиков: <b>${crates.length}</b> · занято ячеек: <b>${used} / ${total}</b></div>
        ${un ? `<div class="mt-2 text-amber-200">🎒 Не влезло в инвентарь и лежит на полу: <b>${un}</b> шт. — освободите ячейки, вещи подтянутся автоматически.</div>` : ''}
        <p class="text-xs text-white/45 mt-3">Стеллаж ничего не хранит — он только показывает общий учёт. «Инвентарь убежища» в инвентаре (${kbd('inventory')}) работает так же: это просмотр, оттуда ресурсы взять нельзя. Подойдите к нужному ящику, нажмите ${kbd('interact')} и заберите предметы прямо из ящика. Банки, аптечки, патроны и батареи на полках соответствуют тому, что лежит в ящиках.</p></div></div>`;
  }
  if (id === 'bed') {
    return `<div class="grid md:grid-cols-2 gap-4">
      <div>
        <div class="stat"><span>День</span><b>${save.day}</b></div>
        <div class="stat"><span>Вылазок</span><b>${save.sorties}</b></div>
        <div class="stat"><span>Убито бывших</span><b>${save.kills}</b></div>
        <div class="stat"><span>Потерь</span><b>${save.deaths}</b></div>
        <button class="btn main mt-4" data-act="rest">${save.needSleep ? '😴 Лечь спать — до следующего дня' : '😴 Прилечь и отдохнуть'}</button>
        ${save.needSleep ? '<div class="text-xs mt-2" style="color:#ffd34a">Вы вернулись с вылазки. Шлюз закрыт, пока не поспите — тогда наступит новый день.</div>' : ''}</div>
      <div><div id="stRest" class="rest-text">Узкая кровать у стены. Единственное место в убежище, где можно ненадолго забыть о коридорах.</div></div></div>`;
  }
  return '';
}
let previewer = null, almViewer = null, furnPreviewer = null;
function renderStation() {
  if (!hubStation) return;
  $('stBody').innerHTML = stationHTML(hubStation);
  if (hubStation === 'bench' && benchTab === 'weapons') {
    try {
      if (!previewer) previewer = new WeaponPreviewer(['pistol', 'pipe', ...WCRAFT.map(w => w.id)]);
      previewer.attach([...document.querySelectorAll('#stBody canvas[data-wpn]')]); previewer.start();
    } catch (err) { console.warn('weapon preview failed', err); }
  } else if (previewer) previewer.stop();
  if (hubStation === 'bench' && benchTab === 'furniture') {
    try {
      if (!furnPreviewer) furnPreviewer = new FurniturePreviewer(FURNITURE.map(f => f.id));
      furnPreviewer.attach([...document.querySelectorAll('#stBody canvas[data-furn]')]); furnPreviewer.start();
    } catch (err) { console.warn('furniture preview failed', err); }
  } else if (furnPreviewer) furnPreviewer.stop();
  if (hubStation === 'table' && tableTab === 'almanac') {
    try {
      if (!almViewer) almViewer = new MonsterViewer(tp => { const m = buildMonster(tp); m.userData.almHunch = MT[tp].hunch; return m; });
      almViewer.mount($('almCanvas'), almSel, almKnown(almSel));
    } catch (err) { console.warn('almanac viewer failed', err); }
  } else if (almViewer) almViewer.stop();
}
function openStation(id) {
  hubStation = id; benchMsg = ''; genMsg = ''; genView = 'main'; wire = null; hubSetMode('panel');
  if (document.pointerLockElement) document.exitPointerLock();
  $('stTitle').textContent = STATION_TITLES[id]; renderStation();
  show('scr-station'); sfx.open();
}
function closeStation() {
  if (hubMode !== 'panel') return;
  hubStation = null; if (previewer) previewer.stop(); if (furnPreviewer) furnPreviewer.stop(); if (almViewer) almViewer.stop(); show('scr-station', false); hubResume();
}
$('stClose').onclick = closeStation;
$('scr-station').addEventListener('click', e => {
  if (e.target === $('scr-station')) { closeStation(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = b.dataset.id, act = b.dataset.act;
  let changed = false;
  if (act.startsWith('gen_') || act === 'wire_l' || act === 'wire_r') { genAct(act, id); return; }
  if (act === 'tab') { tableTab = id; sfx.click(); renderStation(); return; }
  if (act === 'gslot') { gearSlotTab = id; sfx.click(); renderStation(); return; }
  if (act === 'atab') { advTab = id; benchMsg = ''; sfx.click(); renderStation(); return; }
  if (act === 'btab') { benchTab = id; benchMsg = ''; sfx.click(); renderStation(); return; }
  if (act === 'alm') { almSel = id; sfx.click(); renderStation(); return; }
  if (act === 'craft') {
    const c = CRAFT.find(x => x.id === id);
    if (c && canCraftType(c) && canAfford(c)) {
      if (!save.dev) { baseTake('scrap', c.cost || 0); baseTake('powder', c.powder || 0); baseTake('water', c.water || 0); baseTake('caffeine', c.caffeine || 0); baseTake('batt', c.batt || 0); if (c.schem) save.schemes = Math.max(0, (save.schemes | 0) - c.schem); }
      for (const k in c.give) baseGive(k, c.give[k]);
      benchMsg = `✔ Готово: ${Object.entries(c.give).map(([k, n]) => `${ITEMS[k].icon} ${ITEMS[k].name} ×${n}`).join(', ')} — лежит в вашем инвентаре — разложите по ящикам.`;
      changed = true; sfx.pick();
    }
  } else if (act === 'gcraft') {
    const g = GEAR[id];
    if (!benchPowered()) { renderStation(); return; }       // экипировка делается только на продвинутом верстаке под напряжением
    if (g && gearCan(g)) {
      if (!save.dev) for (const [k, n] of Object.entries(g.cost)) { if (k === 'schem') save.schemes = Math.max(0, (save.schemes | 0) - n); else baseTake(k, n); }
      baseGive(id, 1);
      benchMsg = `✔ Готово: ${g.name} (${GEAR_CLASS_NAME[g.cls]}) — лежит в вашем инвентаре. Откройте его (${bindName('inventory')}) и наденьте в слот снаряжения.`;
      changed = true; sfx.pick();
    }
  } else if (act === 'acraft') {
    const c = ADV_CRAFT.find(x => x.id === id);
    if (!benchPowered()) { renderStation(); return; }
    if (c && canCraftType(c) && canAfford(c)) {
      if (!save.dev) { baseTake('scrap', c.cost || 0); baseTake('powder', c.powder || 0); baseTake('water', c.water || 0); baseTake('caffeine', c.caffeine || 0); }
      for (const k in c.give) baseGive(k, c.give[k]);
      benchMsg = `✔ Готово: ${Object.entries(c.give).map(([k, n]) => `${ITEMS[k].icon} ${ITEMS[k].name} ×${n}`).join(', ')} — лежит в вашем инвентаре — разложите по ящикам.`;
      changed = true; sfx.pick();
    }
  } else if (act === 'aup') {
    const u = ADV_UPS[id], l = save.up2[id] | 0, cost = u && u.cost(l);
    if (!benchPowered()) { renderStation(); return; }
    if (u && l < u.max && (save.dev || save.scrap >= cost)) { if (!save.dev) baseTake('scrap', cost); save.up2[id] = l + 1; benchMsg = `✔ ${u.name.replace(/^\S+\s/, '')}: уровень ${l + 1}`; changed = true; sfx.heal(); }
  } else if (act === 'roomexp') {
    if (!benchPowered()) { renderStation(); return; }
    const nx = roomExpNext();
    if (nx && roomExpCan().ok) {
      if (!save.dev) for (const k of Object.keys(nx.cost)) baseTake(k, nx.cost[k]);
      save.roomExp = (save.roomExp | 0) + 1;
      rebuildMainRoom();
      benchMsg = `✔ Комната расширена: «${nx.name}», ${11 + nx.dw}×${9 + nx.dd} м. Стены отодвинуты, шлюз и генератор переехали к новым стенам — осмотритесь!`;
      changed = true; sfx.heal(); setTimeout(() => sfx.pick(), 150);
    }
  } else if (act === 'basebuild') {
    if (!benchPowered()) { renderStation(); return; }
    if (!save.basement && basementCan().ok) {
      if (!save.dev) for (const k of Object.keys(BASEMENT_COST)) baseTake(k, BASEMENT_COST[k]);
      save.basement = true;
      benchMsg = '✔ Подвал построен! Стальной люк в полу у южной стены, между шлюзом и генератором. Внутри пусто — расставляйте мебель.';
      changed = true; sfx.heal(); setTimeout(() => sfx.pick(), 150);
    }
  } else if (act === 'advbuild') {
    const c = advCan();
    if (!save.advBench && c.bp && c.sch && c.scr) {
      if (!save.dev) { baseTake('scrap', ADV_BENCH.scrap); save.schemes -= ADV_BENCH.schemes; }
      save.advBench = true; save.advBp = true;
      benchMsg = '✔ Верстак улучшен! Старый верстак заменён продвинутым — на том же месте у северной стены. Продвинутый режим работает от генератора.';
      changed = true; sfx.heal(); setTimeout(() => sfx.pick(), 150);
    }
  } else if (act === 'wcraft') {
    const w = WCRAFT.find(x => x.id === id);
    if (w && w.adv && !(save.dev || benchPowered())) { benchMsg = '✖ Заводское оружие собирается только на продвинутом верстаке — он должен быть построен и запитан от генератора.'; sfx.empty(); changed = true; }
    else if (w && !save.weapons[id] && (save.dev || save.scrap >= w.cost) && (!w.blueprint || save.blueprints[w.blueprint])) {
      if (!canStow()) {
        benchMsg = '✖ Некуда положить оружие: все ячейки инвентаря заняты, а стойки для оружия нет (или она полна). Освободите ячейку или сделайте стойку на верстаке — вкладка «Мебель».';
        sfx.empty(); changed = true;
      } else {
        if (!save.dev) baseTake('scrap', w.cost); save.weapons[id] = true;
        const where = stowWeapon(id);
        for (const k in w.give) baseGive(k, w.give[k]);
        benchMsg = `✔ ${w.name} собрано — лежит ${where === 'rack' ? 'на стойке для оружия' : 'в ячейке инвентаря игрока'}. Чтобы взять его с собой, экипируйте его в слот: ${bindName('inventory')} или кнопка ниже.${w.giveTxt && !w.melee ? ` Боезапас (${w.giveTxt.replace('+', '')}) — в инвентаре убежища.` : ''}`;
        changed = true; sfx.heal(); setTimeout(() => sfx.pick(), 120);
      }
    }
  } else if (act === 'fcraft') {
    const f = FURNITURE.find(x => x.id === id);
    if (f && (save.dev || save.wood >= f.cost)) {
      if (!save.dev) baseTake('wood', f.cost); baseGive('fn_' + id, 1); changed = true; sfx.heal();
      benchMsg = `✔ ${f.name} — готово! Лежит в инвентаре (${bindName('inventory')}) — оттуда её можно поставить куда угодно.`;
    }
  } else if (act === 'hubequip') {
    const W = WEAPONS[id];
    if (W && isOwned(id) && !isEquipped(id)) { if (equipWeaponFrom(id)) { if (!W.melee) save.wpn = id; changed = true; } }
  } else if (act === 'up') {
    const u = UPS[id], l = save.up[id], cost = u.cost(l);
    if (l < u.max && (save.dev || save.scrap >= cost)) { if (!save.dev) baseTake('scrap', cost); save.up[id]++; changed = true; sfx.heal(); }
  } else if (act === 'note') {
    $('stNote').innerHTML = `<b class="diary-h">${NOTES[id][0]}</b><br>${NOTES[id][1]}`; sfx.click();
  } else if (act === 'rest') {
    if (!save.needSleep) { const r = $('stRest'); if (r) r.textContent = 'Спать пока не хочется: день ещё не закончился. Сходите на вылазку — после возвращения нужно будет выспаться, и только тогда наступит следующий день.'; sfx.click(); }
    else {
      const f = $('hfade'); f.style.opacity = 1; sfx.heal();
      setTimeout(() => {
        save.day++; save.needSleep = false; store();
        renderStation(); renderHubHud();
        const r = $('stRest'); if (r) r.innerHTML = pick(REST_LINES) + `<br><br><b style="color:#9fe8b0">Наступил день ${save.day}. Шлюз снова открыт.</b>`;
        f.style.opacity = 0;
      }, 900);
    }
  }
  if (changed) { syncStash(); store(); renderStation(); hub.refresh(save); renderHubHud(); }
});

/* ---------- Взаимодействие, ввод, обновление ---------- */
/* ---------- Расстановка мебели и ящиков ---------- */
let placing = null, ghost = null, hubPlacedNear = null;
const placeRay = new THREE.Raycaster();
const crateCont = rec => ({ name: CRATES[rec.id].name, cap: CRATES[rec.id].cap, items: rec.items, hubRec: rec });
function makeGhost(fid) {
  const g = buildFurniture(fid);
  g.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = false;
    o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.62; o.material.depthWrite = false;
  });
  g.visible = false; return g;
}
function tintGhost(ok) {
  if (!ghost || ghost.userData.ok === ok) return; ghost.userData.ok = ok;
  ghost.traverse(o => { if (o.isMesh && o.material.emissive) { o.material.emissive.setHex(ok ? 0x1d7a35 : 0x8a1a10); o.material.emissiveIntensity = 1; } });
}
function startPlacing(itemId) {
  const fid = ITEMS[itemId] && ITEMS[itemId].furn;
  if (!fid || state !== 'hub') return;
  if (invOpen) { invOpen = false; invCont = null; invSel = null; show('scr-inv', false); hubStorageChanged(); hubResume(); }
  cancelPlacing();
  ghost = makeGhost(fid); scene.add(ghost);
  placing = { itemId, fid, ry: PLACE_KIND[fid] === 'wall' ? 0 : (hp.yaw + Math.PI), ok: false, pos: null, why: '', targets: hub.pickables() };
  placing.ry = Math.round(placing.ry / (Math.PI / 12)) * (Math.PI / 12);
  sfx.click();
}
function cancelPlacing() {
  if (ghost) { scene.remove(ghost); ghost.traverse(o => { if (o.isMesh) o.material.dispose(); }); ghost = null; }
  placing = null;
}
function updatePlacing() {
  const pl = placing, kind = PLACE_KIND[pl.fid], dims = furnDims(pl.fid), { W, D, H } = hub.ROOM_DIMS;
  placeRay.setFromCamera({ x: 0, y: 0 }, camera); placeRay.far = 5.5;
  const h = placeRay.intersectObjects(pl.targets, false)[0];
  pl.ok = false; pl.pos = null;
  if (!h) { pl.why = 'Смотрите на пол, стену или поверхность'; ghost.visible = false; return; }
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld), pt = h.point;
  let x = pt.x, y = pt.y, z = pt.z, ry = pl.ry, ok = true, why = '';
  if (kind === 'wall') {
    if (!h.object.userData.isWall || Math.abs(n.y) > 0.2) { ok = false; why = 'Картину можно повесить только на стену'; }
    ry = Math.atan2(n.x, n.z);
    x += n.x * 0.032; z += n.z * 0.032; y = clamp(y, 1.05, H - 0.75);
    if (Math.abs(n.x) > 0.5) z = clamp(z, 0.7, D - 0.7); else x = clamp(x, 0.7, W - 0.7);
  } else {
    if (n.y < 0.85) { ok = false; why = 'Нужна ровная горизонтальная поверхность'; }
    else if (kind === 'floor' && pt.y > 0.06) { ok = false; why = 'Этот предмет ставится только на пол'; }
    if (ok) {
      if (pt.y < 0.06) y = 0;
      if (y + dims.h > H - 0.25) { ok = false; why = 'Слишком высоко'; }
      else if (SOLID_FURN[pl.fid] && y < 0.06 && !hub.floorFree(pl.fid, x, z, ry, hp.x, hp.z)) { ok = false; why = 'Здесь тесно — место занято'; }
    }
  }
  pl.ok = ok; pl.why = why; pl.pos = { x, y, z, ry };
  ghost.position.set(x, y, z); ghost.rotation.y = ry; ghost.visible = true; tintGhost(ok);
}
function tryPlace() {
  const pl = placing; if (!pl) return;
  if (!pl.ok || !pl.pos) { toast(pl.why || 'Сюда поставить нельзя', 'bad'); sfx.empty(); return; }
  if (removeFrom(save.carry, pl.itemId, 1) > 0 && removeFrom(save.hubBag, pl.itemId, 1) > 0) { cancelPlacing(); return; }   // мебель берётся из инвентаря игрока (или с пола)
  const rec = { uid: nextUid(), id: pl.fid, x: +pl.pos.x.toFixed(3), y: +pl.pos.y.toFixed(3), z: +pl.pos.z.toFixed(3), ry: pl.pos.ry };
  if (hubLoc === 'base') rec.room = 'base';
  if (CRATES[pl.fid] || pl.fid === 'rack') rec.items = [];
  save.placed.push(rec); hub.addPlaced(rec); sfx.pick(); noise(0.12, 0.05, 900);
  pl.targets = hub.pickables();
  if (!countIn(save.carry, pl.itemId) && !countIn(save.hubBag, pl.itemId)) cancelPlacing();
  hubStorageChanged();
}
function pickupPlaced() {
  const it = hubPlacedNear; if (hubMode !== 'walk' || placing || hp.sit) return;
  if (!it) { toast('Наведитесь на мебель или ящик, который нужно убрать', 'info'); return; }
  const rec = it.rec;
  if ((CRATES[rec.id] || rec.id === 'rack') && rec.items.length) { toast(rec.id === 'rack' ? 'Сначала снимите оружие со стойки' : 'Сначала опустошите ящик — переложите вещи в другой', 'bad'); sfx.empty(); return; }
  if (hub.restingOn(rec.uid)) { toast('Сначала уберите то, что стоит сверху', 'bad'); sfx.empty(); return; }
  save.placed = save.placed.filter(r => r !== rec); hub.removePlaced(rec.uid);
  baseGive('fn_' + rec.id, 1);
  if (isRadioId(rec.id) && radioRec === rec) radioOff();
  sfx.pick(); toast(`${ITEMS['fn_' + rec.id].name} — убрано в инвентарь`, 'info');
  hubPlacedNear = null; hubStorageChanged();
}
function interactPlaced(it) {
  const rec = it.rec;
  if (CRATES[rec.id]) { openInventory(crateCont(rec)); return; }
  if (rec.id === 'rack') { openInventory(rackCont(rec)); return; }
  if (rec.id === 'chair') { if (rec.y < 0.06) sitDown(rec); }
  else if (rec.id === 'milradio') openRadioMenu(rec);
  else if (isRadioId(rec.id)) radioNext(rec);
  else if (rec.id === 'candle') { it.lit = !it.lit; sfx.click(); noise(0.18, 0.05, 1800); toast(it.lit ? '🕯 Свеча зажжена' : '🕯 Свеча погашена', 'info'); }
  else if (rec.id === 'painting') { sfx.click(); toast(PAINTING_LINES[paintI++ % PAINTING_LINES.length], 'info'); }
}
// на какую мебель смотрит игрок (луч + небольшой допуск)
function lookPlaced() {
  const cp = Math.cos(hp.pitch), fx = -Math.sin(hp.yaw) * cp, fy = Math.sin(hp.pitch), fz = -Math.cos(hp.yaw) * cp;
  let best = null, bt = 1e9;
  for (const it of hub.placed.values()) {
    const vx = it.rec.x - hp.x, vy = it.rec.y + it.dims.cy - hp.eye, vz = it.rec.z - hp.z;
    const t = vx * fx + vy * fy + vz * fz; if (t < 0.15 || t > 3.1) continue;
    const px = vx - fx * t, py = vy - fy * t, pz = vz - fz * t;
    if (Math.hypot(px, py, pz) > it.dims.r * 0.95 + 0.1) continue;
    if (t < bt) { bt = t; best = it; }
  }
  return best ? { it: best, t: bt } : null;
}

/* ---------- Взаимодействие, ввод, обновление ---------- */
function hubInteract() {
  if (hubMode === 'walk' && hp.sit) { standUp(); return; }
  if (hubMode !== 'walk') return;
  if (placing) { tryPlace(); return; }
  if (hubPlacedNear) { interactPlaced(hubPlacedNear); return; }
  if (!hubNear) return;
  if (hubNear.id === 'skyhatch') {
    if (save.needSleep) { sfx.click(); toast('Люк заперт: сначала поспите на кровати — тогда наступит новый день', 'bad'); return; }
    if (!hasGasMask() && !save.dev) { sfx.click(); toast('☣ Снаружи заражённый воздух: без противогаза наверх не выйти. Наденьте противогаз (ГП-5 и лучше) в слот «Противогаз» — найти его можно на армейских складах.', 'bad'); return; }
    hubSetMode('busy'); initAudio(); sfx.door();
    if (document.pointerLockElement) document.exitPointerLock();
    const f = $('hfade'); f.style.opacity = 1;
    const loc = rollSurface();
    setTimeout(() => { if (state !== 'hub') return; startSortie(loc); f.style.opacity = 0; }, 850);
    return;
  }
  if (hubNear.id === 'door' && save.needSleep) { sfx.click(); toast('Шлюз заблокирован: сначала поспите на кровати — тогда наступит новый день', 'bad'); return; }
  if (hubNear.id === 'hatch') { switchHubRoom('base'); return; }
  if (hubNear.id === 'stairs') { switchHubRoom('main'); return; }
  if (hubNear.id === 'door') {
    hubSetMode('busy'); initAudio(); sfx.door();
    if (document.pointerLockElement) document.exitPointerLock();
    const f = $('hfade'); f.style.opacity = 1;
    setTimeout(() => { if (state !== 'hub') return; startSortie(); f.style.opacity = 0; }, 850);
    return;
  }
  openStation(hubNear.id);
}
function hubKey(e) {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (hubMode === 'inv') { if (e.code === 'Escape' || actionOf(e.code) === 'inventory') closeInventory(); return; }
  if (hubMode === 'panel') { if (e.code === 'Escape' || actionOf(e.code) === 'interact') closeStation(); return; }
  if (hubMode === 'radio') return;
  if (hubMode !== 'walk') return;
  keys[e.code] = true;
  const act = actionOf(e.code);
  if (placing && e.code === 'KeyR') { placing.ry += (e.shiftKey ? -1 : 1) * Math.PI / 4; return; }
  if (placing && e.code === 'KeyQ') { cancelPlacing(); sfx.click(); return; }
  if (act === 'interact') hubInteract();
  else if (act === 'inventory') openInventory(null);
  else if (act === 'pickup') pickupPlaced();
  else if (e.code === 'Escape' && fallback) hubPause();
}
function updateHub(dt) {
  time += dt; const p = hp;
  genTick(dt);
  let spd = 0;
  if (hubMode === 'walk') {
    if (keys.ArrowLeft) p.yaw += 2 * dt; if (keys.ArrowRight) p.yaw -= 2 * dt;
    if (keys.ArrowUp) p.pitch = clamp(p.pitch + 1.5 * dt, -1.4, 1.4); if (keys.ArrowDown) p.pitch = clamp(p.pitch - 1.5 * dt, -1.4, 1.4);
    const f = (down('forward') ? 1 : 0) - (down('back') ? 1 : 0), s = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
    const sp = down('sprint') ? 4.6 : 2.9;
    let tx = 0, tz = 0;
    if (f || s) {
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      tx = fx * f + rx * s; tz = fz * f + rz * s; const l = Math.hypot(tx, tz); tx = tx / l * sp; tz = tz / l * sp;
    }
    if (p.sit && (f || s)) standUp();      // любое движение — встать со стула
    if (p.sit) { tx = tz = 0; }
    const k = Math.min(1, dt * 9); p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
  } else { const k = Math.min(1, dt * 9); p.vx -= p.vx * k; p.vz -= p.vz * k; }
  if (p.sit && sitC) { p.vx = p.vz = 0; p.x = sitC.x; p.z = sitC.z; }
  else { p.x += p.vx * dt; p.z += p.vz * dt; hub.collide(p, 0.34); }
  spd = Math.hypot(p.vx, p.vz);
  p.eye += (((p.sit && sitC) ? sitC.eye : 1.65) - p.eye) * Math.min(1, dt * 6);
  if (spd > 0.5) { p.stepT -= dt * spd; if (p.stepT <= 0) { p.stepT = 1.9; sfx.step(0.045); } }
  p.bobT += spd * dt * 2.2;
  const bob = settings.bob ? Math.sin(p.bobT) * 0.03 * Math.min(1, spd / 2.9) : 0;
  camera.position.set(p.x, p.eye + bob, p.z); camera.rotation.set(p.pitch, p.yaw, 0);

  let near = null, bd = 1e9;
  if (hubMode === 'walk' && !p.sit && !placing) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (const st of hub.stations) {
      if (st.enabled === false) continue;
      const d = Math.hypot(st.x - p.x, st.z - p.z); if (d >= st.reach) continue;
      const mx = st.marker[0] - p.x, mz = st.marker[2] - p.z, md = Math.hypot(mx, mz) || 1;
      if ((md < 1.1 || (mx * fx + mz * fz) / md > 0.35) && d < bd) { near = st; bd = d; }
    }
  }
  // мебель, на которую смотрит игрок, важнее станций
  hubPlacedNear = null;
  if (hubMode === 'walk' && !p.sit && !placing) {
    const lp = lookPlaced();
    if (lp) { hubPlacedNear = lp.it; near = null; }   // луч точно попал в мебель — она важнее станции за ней
  }
  hubNear = near;
  const pk = $('hPromptKey'), hpEl = $('hPrompt').firstElementChild;
  if (placing && hubMode === 'walk') {
    updatePlacing();
    pk.textContent = 'ЛКМ';
    $('hPromptText').textContent = placing.ok ? `Поставить: ${ITEMS[placing.itemId].name} · R / колесо — повернуть · Q — отмена` : `${placing.why} · Q — отмена`;
    hpEl.classList.remove('go'); hpEl.classList.toggle('bad', !placing.ok); show('hPrompt');
  } else if (hubPlacedNear) {
    const r = hubPlacedNear.rec; let txt;
    if (CRATES[r.id]) txt = `${CRATES[r.id].name} (${r.items.length} / ${CRATES[r.id].cap}) — открыть`;
    else if (r.id === 'rack') txt = `Стойка для оружия (${r.items.length} / ${RACK.cap}) — открыть`;
    else if (isRadioId(r.id)) {
      const nm = r.id === 'milradio' ? 'Военная радиостанция' : 'Радио', playing = radioRec === r && radioWave;
      if (r.id === 'milradio') txt = nm + ((r.charge || 0) > 0 || save.dev ? ` — открыть меню связи (пеленгатор · номерные станции · связь) · 🔋 ${save.dev ? '∞' : fmtCharge(r)}` : ` — нет заряда: вставить 🔋 батарейку и включить (${countIn(save.carry, 'batt') + countIn(save.hubBag, 'batt') + (save.batt | 0)} шт.)`);
      else txt = nm + (playing ? ` — сменить волну / выключить · 🔋 ${fmtCharge(r)}` : (r.charge || 0) > 0 ? ` — включить · 🔋 ${fmtCharge(r)}` : ` — нет заряда: вставить 🔋 батарейку (${countIn(save.carry, 'batt') + countIn(save.hubBag, 'batt') + (save.batt | 0)} шт.)`);
    }
    else if (r.id === 'candle') txt = 'Свеча — ' + (hubPlacedNear.lit ? 'задуть' : 'зажечь');
    else if (r.id === 'chair') txt = r.y < 0.06 ? 'Стул — присесть' : 'Стул';
    else txt = 'Картина — рассмотреть';
    pk.textContent = bindName('interact'); $('hPromptText').textContent = txt + ` · ${bindName('pickup')} — убрать`;
    hpEl.classList.remove('go', 'bad'); show('hPrompt');
  } else if (near) {
    let txt = PROMPTS[near.id];
    if (near.id === 'bench' && save.advBench) txt = 'Продвинутый верстак — серийный крафт, усиленные улучшения, оружие и мебель' + (benchPowered() ? '' : ' (продвинутый режим без питания ⚡)');
    else if (near.id === 'gen') txt += genRunning() ? ' (работает)' : ' (выключен)';
    if (near.id === 'skyhatch') txt = save.needSleep ? 'Люк заперт — сначала нужно поспать' : (hasGasMask() || save.dev) ? PROMPTS.skyhatch : '☣ Люк на улицу — нужен противогаз (наденьте его в слоте снаряжения)';
    if (near.id === 'door' && save.needSleep) txt = 'Шлюз заперт — сначала нужно поспать';
    else if (near.id === 'door') { if (save.food <= 0 && !hubBagHas('food') && !countIn(save.carry, 'food')) txt += ' (без еды!)'; }
    $('hPromptText').textContent = txt; pk.textContent = bindName('interact');
    hpEl.classList.toggle('go', (near.id === 'door' && !save.needSleep) || (near.id === 'skyhatch' && !save.needSleep && (hasGasMask() || !!save.dev))); hpEl.classList.toggle('bad', (near.id === 'door' && !!save.needSleep) || (near.id === 'skyhatch' && (!!save.needSleep || (!hasGasMask() && !save.dev))));
    show('hPrompt');
  } else if (hp.sit && hubMode === 'walk') {
    $('hPromptText').textContent = 'Встать со стула (или просто пойти)'; pk.textContent = bindName('interact');
    hpEl.classList.remove('go', 'bad'); show('hPrompt');
  } else show('hPrompt', false);
  { const g = save.gen, cap = genCap(), run = genRunning();
    hub.setPower({ on: run, frac: save.dev ? 1 : clamp(g.fuel / cap, 0, 1), wired: !!g.wired && !!save.advBench, loaded: advOnBench() });
    genHum(run, hubLoc === 'base' ? 14 : Math.hypot(p.x - 9.9, p.z - 8.1)); }
  hub.update(time, dt, near ? near.id : null, p.x, p.z);
}
const hubBagHas = id => save.hubBag.some(s => s.id === id);

function goHub() {
  menuMusic.stop(1.6); bunkerAmbient.stop(2);
  state = 'hub'; running = false; invOpen = false; invCont = null; cancelPlacing();
  show('scr-menu', false); show('scr-result', false); show('scr-lock', false); show('scr-inv', false); show('hud', false); show('vig', false);
  $('danger').style.opacity = 0; $('dmg').style.opacity = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  enterHubScene();
  hideHubUI(); show('hubhud'); renderHubHud();
  hubStation = null; hubSetMode('pause'); hubPause();
}
function goMenu() {
  state = 'menu'; hideHubUI(); show('scr-result', false); show('scr-menu');
  if (document.pointerLockElement) document.exitPointerLock();
  initLockpickUI();
applySettings(); refreshHints();
show('btnContinue', !!save);
}

$('btnMusic').onclick = () => { settings.music = !settings.music; storeSettings(); syncMusic(); sfx.click(); };
$('btnContinue').onclick = () => { initAudio(); goHub(); };
$('btnNew').onclick = () => {
  if (save && !confirm('Начать заново? Текущее сохранение будет удалено.')) return;
  save = JSON.parse(JSON.stringify(DEF_SAVE)); initStorage(); store(); initAudio(); goHub();
};
/* ====================== КОД: devel01 → новая игра, где всё доступно ====================== */
const DEV_CODE = 'devel01';
function makeDevSave() {
  const d = JSON.parse(JSON.stringify(DEF_SAVE));
  d.dev = true;
  for (const k of Object.keys(d.weapons)) d.weapons[k] = true;          // всё оружие собрано
  for (const k of Object.keys(d.blueprints)) d.blueprints[k] = true;    // все чертежи найдены
  d.advBp = true; d.advBench = true; d.basement = true; d.roomExp = ROOM_EXP.length - 1;                                    // продвинутый верстак построен
  d.gen = { fuel: GEN.cap, on: true, wired: true, up: { tank: 0, eco: 0 } };   // генератор заправлен, запущен и подключён (топливо в devel не тратится)
  for (const k of Object.keys(UPS)) d.up[k] = UPS[k].max;               // все улучшения куплены
  d.equip = { primary: 'ak74', pistol: 'revolver', melee: 'machete' };
  d.wpn = 'ak74';
  // запасы: по полному стаку каждого ресурса — в стартовом ящике (initStorage разложит), боеприпасы и лечение — в инвентарь
  for (const k of STASH_KEYS) d[k] = 0;
  for (const k of ['food', 'scrap', 'wood', 'powder', 'water', 'caffeine', 'energy', 'ammoR', 'ammoV', 'shells', 'fuel', 'cable']) d[k] = ITEMS[k].max;
  d.meds = ITEMS.meds.max; d.band = ITEMS.band.max; d.ammo = ITEMS.ammo.max;
  return d;
}
function startDevGame() {
  save = makeDevSave();
  initStorage();     // стартовый ящик, оружие (на стойке / в инвентаре), запасы
  for (const [k, n] of [['ammoK', 60], ['ammoRv', 18], ['pick', 8], ['batt', 3]]) addTo(save.carry, carryCap(), k, n);
  // вся мебель — сразу в инвентаре (ставится кнопкой «Поставить»); на верстаке её можно делать бесплатно сколько угодно
  for (const [id, n] of [['rack', 1], ['crateS', 2], ['crateL', 2], ['candle', 2], ['chair', 2], ['painting', 2], ['radio', 1], ['milradio', 1]]) addTo(save.carry, carryCap(), 'fn_' + id, n);
  syncStash(); store();
  initAudio(); goHub();
}
let codeMsg = '', codeCls = '', codeVal = '';
function setCodeMsg(t, cls) { codeMsg = t; codeCls = cls || ''; const m = $('codeMsg'); if (m) { m.textContent = t; m.className = 'bind-note code-msg ' + (cls || ''); } }
function applyCode() {
  const v = ($('codeInput') ? $('codeInput').value : codeVal).trim().toLowerCase();
  if (!v) { setCodeMsg('Введите код и нажмите «Применить».', ''); return; }
  if (v !== DEV_CODE) { setCodeMsg('Неверный код.', 'bad'); return; }
  if (state === 'sortie') { setCodeMsg('Код вводят в главном меню или в убежище — сначала вернитесь из вылазки.', 'bad'); return; }
  if (save && !confirm('Код принят. Запустить НОВУЮ игру, где всё доступно и ничего не нужно крафтить? Текущее сохранение будет заменено.')) return;
  codeVal = ''; setCodeMsg('', '');
  closeSettings();
  startDevGame();
}
$('setBody').addEventListener('input', e => { if (e.target.id === 'codeInput') codeVal = e.target.value; });
$('setBody').addEventListener('click', e => { if (e.target.closest('#codeBtn')) applyCode(); });
// ввод в поле кода не должен попадать в игровые обработчики клавиш
addEventListener('keydown', e => {
  if (!e.target || e.target.id !== 'codeInput' || e.code === 'Escape') return;
  e.stopImmediatePropagation();
  if (e.code === 'Enter') { e.preventDefault(); applyCode(); }
}, true);
addEventListener('keyup', e => { if (e.target && e.target.id === 'codeInput') e.stopImmediatePropagation(); }, true);
/* ====================== СОХРАНЕНИЯ: выгрузка и загрузка файлом ====================== */
let saveMsgT = 0;
function setSaveMsg(t, cls) {
  const m = $('saveMsg'); if (!m) return;
  m.textContent = t; m.style.color = cls === 'bad' ? '#ff8a7a' : cls === 'good' ? '#7ee8a2' : 'rgba(255,255,255,.55)';
  clearTimeout(saveMsgT); if (t) saveMsgT = setTimeout(() => { m.textContent = ''; }, 7000);
}
function exportSave() {
  if (!save) { setSaveMsg('Нет сохранения: сначала начните игру.', 'bad'); return; }
  store();
  const payload = { format: SAVE_FORMAT, schema: SAVE_SCHEMA, game: 'БЫВШИЕ', exportedAt: new Date().toISOString(), save, settings };
  const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
  const d = new Date(), z = n => String(n).padStart(2, '0');
  const name = `bunker-save-day${save.day}-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.json`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  setSaveMsg('Сохранение выгружено: ' + name, 'good');
}
function importSaveText(text) {
  let data; try { data = JSON.parse(text); } catch (e) { setSaveMsg('Файл повреждён: это не JSON.', 'bad'); return; }
  // поддерживаем и «конверт» (format: bunker-save), и «голый» объект сохранения из localStorage старых версий
  const raw = data && data.format === SAVE_FORMAT && data.save ? data.save : data;
  const norm = normalizeSave(raw);
  if (!norm) { setSaveMsg('Это не файл сохранения игры «БЫВШИЕ».', 'bad'); return; }
  if (save && !confirm(`Заменить текущее сохранение загруженным (день ${norm.day}, вылазок: ${norm.sorties | 0})?`)) return;
  save = norm; initStorage(); store();
  if (data && data.format === SAVE_FORMAT && data.settings && typeof data.settings === 'object') {
    Object.assign(settings, data.settings, { binds: Object.assign({}, DEF_BINDS, data.settings.binds || {}) }); storeSettings(); applySettings(); refreshHints();
  }
  show('btnContinue', true);
  setSaveMsg(`Сохранение загружено: день ${save.day}, вылазок: ${save.sorties | 0}${save.dev ? ' · режим разработчика' : ''}. Нажмите «Продолжить».`, 'good');
}
$('btnExport').onclick = () => { sfx.click(); exportSave(); };
$('btnImport').onclick = () => { sfx.click(); const f = $('saveFile'); f.value = ''; f.click(); };
$('saveFile').onchange = e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => importSaveText(String(r.result || ''));
  r.onerror = () => setSaveMsg('Не удалось прочитать файл.', 'bad');
  r.readAsText(f);
};
// периодическая страховка: пока игра открыта, сохранение пишется в localStorage (в вылазке — состояние убежища, которое было на старте)
addEventListener('beforeunload', () => { if (save && state !== 'sortie') store(); });

/* ====================== МЕНЮ РАЗРАБОТЧИКА (клавиша M, только в игре по коду devel01) ====================== */
let devOpen = false, devTab = 'items', devQty = 1, devFilter = '', devPack = false, devGod = false;
const devItemIds = () => Object.keys(ITEMS).filter(k => k !== 'note');
function devItemCells() {
  const f = devFilter.trim().toLowerCase();
  const ids = devItemIds().filter(k => !f || ITEMS[k].name.toLowerCase().includes(f) || k.toLowerCase().includes(f));
  if (!ids.length) return '<div class="text-white/45 text-sm p-2">Ничего не найдено.</div>';
  return ids.map(k => { const d = ITEMS[k]; return `<button class="dev-cell" data-dev="give" data-id="${k}" title="${d.name}"><span class="ic">${d.icon}</span><span><b>${d.name}</b><small>стек до ${d.max}</small></span></button>`; }).join('');
}
function devMonsterCells() {
  return Object.keys(MT).map(k => { const m = MT[k]; return `<button class="dev-cell mon" data-dev="spawn" data-id="${k}" title="${m.name}"><span class="ic">👾</span><span><b>${m.name}</b><small>HP ${m.hp}${m.pack > 1 ? ' · стая ×' + m.pack : ''}</small></span></button>`; }).join('');
}
function renderDev() {
  const sortie = state === 'sortie';
  let h = `<div class="dev-tabs"><button data-dev="tab" data-id="items" class="${devTab === 'items' ? 'on' : ''}">🎒 Выдать предметы</button><button data-dev="tab" data-id="mon" class="${devTab === 'mon' ? 'on' : ''}">👾 Спавн монстров</button><button data-dev="tab" data-id="me" class="${devTab === 'me' ? 'on' : ''}">❤ Игрок</button></div>`;
  if (devTab === 'items') {
    h += `<div class="dev-bar"><input id="devSearch" type="text" placeholder="Поиск предмета…" value="${devFilter.replace(/"/g, '&quot;')}" autocomplete="off" />Количество: ${[[1, '×1'], [5, '×5'], [0, 'Полный стак']].map(([q, l]) => `<button class="qb ${devQty === q ? 'on' : ''}" data-dev="qty" data-id="${q}">${l}</button>`).join('')}</div>`;
    h += `<div class="text-[11px] text-white/45 mb-2">Предметы попадают в ${sortie ? 'рюкзак' : 'инвентарь игрока'} (${sortie ? 'вылазка' : 'убежище'}). Не влезло — останется на полу убежища.</div><div id="devGrid" class="dev-grid">${devItemCells()}</div>`;
  } else if (devTab === 'mon') {
    h += `<div class="dev-bar"><button class="qb ${devPack ? 'on' : ''}" data-dev="pack">${devPack ? '☑' : '☐'} Стаей (если у вида есть стая)</button>${sortie ? '' : '<span style="color:#ffb27a">Монстры появляются только во время вылазки.</span>'}</div>`;
    h += `<div class="dev-grid ${sortie ? '' : 'opacity-40 pointer-events-none'}">${devMonsterCells()}</div><div class="text-[11px] text-white/45 mt-2">Монстр появляется в нескольких шагах перед вами и сразу идёт на вас.</div>`;
  } else {
    h += `<div class="flex flex-wrap gap-2"><button class="btn sm" data-dev="heal">❤ Полностью вылечиться</button><button class="btn sm" data-dev="god">${devGod ? '☑' : '☐'} Бессмертие</button><button class="btn sm ${sortie ? '' : 'off'}" data-dev="killall">☠ Убить всех монстров</button></div><div class="text-[11px] text-white/45 mt-2">Здоровье и бессмертие работают во время вылазки.</div>`;
  }
  $('devBody').innerHTML = h; iconizeDom($('devBody'));
}
function openDev() {
  if (devOpen || !save || !save.dev) return;
  if (lockpickActive() || invOpen) return;
  if (state === 'sortie') {
    if (!running || pendingOpen) return;
    running = false; Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; aiming = false; player.aimT = 0; player.prog = 0; show('prompt', false);
  } else if (state === 'hub') {
    if (hubMode !== 'walk') return;
    cancelPlacing(); hubSetMode('inv');
  } else return;
  if (document.pointerLockElement) document.exitPointerLock();
  devOpen = true; show('scr-dev'); renderDev();
}
function closeDev() {
  if (!devOpen) return;
  devOpen = false; show('scr-dev', false);
  if (state === 'sortie') resumeGame(); else if (state === 'hub') hubResume();
}
function devGive(id, qty) {
  const d = ITEMS[id]; if (!d) return;
  const n = qty > 0 ? qty : d.max, sortie = state === 'sortie';
  let left;
  if (sortie) left = bagAdd(id, n);
  else { player.bagCap = carryCap(); left = addTo(save.carry, carryCap(), id, n); if (left > 0) addTo(save.hubBag, Infinity, id, left); }
  const got = n - left;
  if (sortie) { if (left > 0) toast(`Рюкзак полон: выдано ${got} из ${n}`, 'bad'); else toast(`+${got} · ${d.name}`, 'good'); }
  else toast(left > 0 ? `${d.name}: ${got} в инвентарь, ${left} — на пол убежища` : `+${got} · ${d.name}`, 'good');
  if (d.wp) { save.weapons[d.wp] = true; if (!WEAPONS[d.wp] || !WEAPONS[d.wp].melee) { if (player.mags[d.wp] === undefined) player.mags[d.wp] = 0; } }
  initMags(player.mags);
  invChanged(); if (!sortie) { syncStash(); renderHubHud(); } store(); sfx.pick();
}
function devSpawn(type) {
  if (state !== 'sortie' || !lv) { toast('Монстры спавнятся только на вылазке', 'bad'); return; }
  const p = player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  let d = 5.5, x = p.x + fx * d, z = p.z + fz * d;
  for (; d >= 1.8; d -= 0.5) { x = p.x + fx * d; z = p.z + fz * d; if (losClear(p.x, p.z, x, z)) break; }
  if (MT[type].unique && lv.monsters.some(m => m.type === type && !m.dead)) { toast(MT[type].name + ' уже на карте — он бывает только один', 'bad'); return; }
  const list = devPack ? spawnGroup(type, x, z) : [spawnMonster(type, x, z)];
  for (const m of list) { m.state = 'investigate'; m.tx = p.x; m.tz = p.z; m.arrived = false; m.yaw = Math.atan2(p.x - m.x, p.z - m.z); }
  sfx.click(); toast(`Появился: ${MT[type].name}${list.length > 1 ? ' ×' + list.length : ''}`, 'info');
}
$('scr-dev').addEventListener('click', e => {
  const b = e.target.closest('[data-dev]'); if (!b) return;
  const a = b.dataset.dev, id = b.dataset.id;
  if (a === 'close') closeDev();
  else if (a === 'tab') { devTab = id; renderDev(); }
  else if (a === 'qty') { devQty = +id; renderDev(); }
  else if (a === 'pack') { devPack = !devPack; renderDev(); }
  else if (a === 'give') devGive(id, devQty);
  else if (a === 'spawn') devSpawn(id);
  else if (a === 'heal') { if (state === 'sortie') { player.hp = player.maxHp; toast('Здоровье восстановлено', 'good'); } else toast('Здоровье лечится на вылазке', 'info'); sfx.heal(); }
  else if (a === 'god') { devGod = !devGod; renderDev(); toast(devGod ? 'Бессмертие включено' : 'Бессмертие выключено', 'info'); }
  else if (a === 'killall') { if (lv) for (const m of lv.monsters) if (!m.dead) hurtMonster(m, 99999, m.x, 1, m.z, true); toast('Все монстры убиты', 'info'); }
});
$('scr-dev').addEventListener('input', e => {
  if (e.target.id !== 'devSearch') return;
  devFilter = e.target.value; const g = $('devGrid'); if (g) { g.innerHTML = devItemCells(); iconizeDom(g); }
});
// M — открыть/закрыть меню; пока оно открыто, игровые обработчики клавиш не получают события
addEventListener('keydown', e => {
  const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (devOpen) {
    if (e.code === 'Escape' || (e.code === 'KeyM' && !typing)) { e.preventDefault(); e.stopImmediatePropagation(); closeDev(); return; }
    e.stopImmediatePropagation(); if (!typing && ['Space', 'Tab'].includes(e.code)) e.preventDefault();
    return;
  }
  if (e.code !== 'KeyM' || e.repeat || typing || !save || !save.dev) return;
  if (state !== 'sortie' && state !== 'hub') return;
  if (!$('scr-settings').classList.contains('off')) return;
  e.preventDefault(); e.stopImmediatePropagation(); openDev();
}, true);
addEventListener('keyup', e => { if (devOpen && !(e.target && e.target.tagName === 'INPUT')) e.stopImmediatePropagation(); }, true);
$('btnHelp').onclick = () => $('helpBox').classList.toggle('off');
$('hubMenu').onclick = goMenu;
$('hubEnter').onclick = hubResume;
$('btnResult').onclick = goHub;


/* ====================== НАСТРОЙКИ: ИНТЕРФЕЙС ====================== */
const SENS = () => 0.0022 * settings.sens * (camera.fov / settings.fov);   // при зуме чувствительность падает пропорционально
const SET_ROWS = [
  { tab: 'main', h: '🔊 Звук' },
  { tab: 'main', k: 'vol', t: 'Общая громкость', type: 'range', min: 0, max: 1, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
  { tab: 'main', k: 'music', t: 'Музыка в главном меню', type: 'check' },
  { tab: 'main', k: 'musicVol', t: 'Громкость музыки', type: 'range', min: 0, max: 1, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
  { tab: 'main', h: '🖥 Изображение' },
  { tab: 'main', k: 'fov', t: 'Поле зрения (FOV)', type: 'range', min: 60, max: 110, step: 1, fmt: v => v + '°' },
  { tab: 'main', k: 'bright', t: 'Яркость', type: 'range', min: 0.6, max: 2, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
  { tab: 'main', k: 'quality', t: 'Качество графики', type: 'select', opts: ['Низкое', 'Среднее', 'Высокое'] },
  { tab: 'main', k: 'post', t: 'Пост-обработка: свечение (Bloom), ACES (не на «Низком»)', type: 'check' },
  { tab: 'main', k: 'shadows', t: 'Тени от фонаря', type: 'check' },
  { tab: 'main', k: 'bob', t: 'Покачивание камеры при ходьбе', type: 'check' },
  { tab: 'main', k: 'shake', t: 'Тряска камеры (выстрелы, удары)', type: 'check' },
  { tab: 'ctrl', h: '🖱 Мышь' },
  { tab: 'ctrl', k: 'sens', t: 'Чувствительность мыши', type: 'range', min: 0.3, max: 3, step: 0.05, fmt: v => '×' + (+v).toFixed(2) },
  { tab: 'ctrl', k: 'invertY', t: 'Инвертировать ось Y (взгляд вверх/вниз)', type: 'check' },
  { tab: 'ctrl', k: 'aimToggle', t: 'Прицеливание переключателем (а не удержанием)', type: 'check' }
];
// Переназначаемые действия: [id, подпись]
const BIND_GROUPS = [
  ['🚶 Движение', [['forward', 'Вперёд'], ['back', 'Назад'], ['left', 'Влево'], ['right', 'Вправо'], ['sprint', 'Бег'], ['crouch', 'Красться (держать)']]],
  ['🔫 Оружие', [['fire', 'Выстрел'], ['aim', 'Прицеливание'], ['reload', 'Перезарядка'], ['melee', 'Быстрый удар ближним оружием'],
    ['w1', 'Слот 1 — основное оружие'], ['w2', 'Слот 2 — пистолет'], ['w3', 'Слот 3 — ближний бой'], ['inspect', 'Осмотр оружия']]],
  ['🎒 Действия', [['interact', 'Использовать / обыскать (держать)'], ['inventory', 'Инвентарь'], ['flash', 'Фонарь'], ['heal', 'Лечение'], ['energy', 'Выпить энергетик'], ['pickup', 'Убрать мебель / ящик (в убежище)']]]
];
const BIND_LABEL = {}; BIND_GROUPS.forEach(([, l]) => l.forEach(([a, t]) => BIND_LABEL[a] = t));
let setTab = 'main', listening = null, suppressBindClick = 0, bindMsg = '';
function syncMusic() {
  menuMusic.setVolume(settings.vol * settings.musicVol);
  bunkerAmbient.setVolume(settings.vol * settings.musicVol * 1.15);
  if (state === 'menu' && settings.music) menuMusic.start(); else menuMusic.stop(1.4);
  if (state === 'sortie' && settings.music && !(lv && lv.surf)) bunkerAmbient.start(); else bunkerAmbient.stop(state === 'sortie' ? 1.5 : 2.5);
  const b = $('btnMusic'); if (b) b.textContent = settings.music ? '🎵 Музыка: вкл' : '🔇 Музыка: выкл';
}
menuMusic.onTrack = tr => { const el = $('musicName'); if (el) el.textContent = tr ? `♪ «${tr.name}» — ${tr.mood}` : ''; };
function applySettings() {
  camera.fov = settings.fov; camera.updateProjectionMatrix();
  if (master) master.gain.value = settings.vol;
  syncMusic();
  renderer.setPixelRatio(QUALITY_PR[settings.quality] ?? 1); renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(QUALITY_PR[settings.quality] ?? 1); composer.setSize(innerWidth, innerHeight); }
  spot.castShadow = settings.shadows;
  ambient.intensity = ambBase * settings.bright;
}
function settingRowHTML(r) {
  if (r.h) return `<div class="set-h">${r.h}</div>`;
  const v = settings[r.k];
  if (r.type === 'range') return `<label class="set-row"><span>${r.t}</span><input type="range" data-set="${r.k}" min="${r.min}" max="${r.max}" step="${r.step}" value="${v}"><b data-val="${r.k}">${r.fmt(v)}</b></label>`;
  if (r.type === 'check') return `<label class="set-row"><span>${r.t}</span><input type="checkbox" data-set="${r.k}" ${v ? 'checked' : ''}><i class="sw"></i></label>`;
  return `<label class="set-row"><span>${r.t}</span><select data-set="${r.k}">${r.opts.map((o, i) => `<option value="${i}" ${i === +v ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
}
function renderSettings() {
  const tabs = `<div class="set-tabs"><button data-tab="main" class="${setTab === 'main' ? 'on' : ''}">🖥 Общие</button><button data-tab="ctrl" class="${setTab === 'ctrl' ? 'on' : ''}">🎮 Управление</button></div>`;
  let body = '';
  if (setTab === 'main') {
    body = SET_ROWS.filter(r => r.tab === 'main').map(settingRowHTML).join('');
    body += `<div class="set-h">🔑 Код</div>
      <div class="code-row"><input id="codeInput" class="code-input" type="text" maxlength="32" placeholder="Введите код…" autocomplete="off" autocapitalize="off" spellcheck="false" value="${codeVal.replace(/"/g, '')}"><button id="codeBtn" class="btn sm main">Применить</button></div>
      <p id="codeMsg" class="bind-note code-msg ${codeCls}">${codeMsg || 'Есть секретный код? Введите его здесь.'}</p>`;
  }
  else {
    body = SET_ROWS.filter(r => r.tab === 'ctrl').map(settingRowHTML).join('');
    for (const [title, list] of BIND_GROUPS) {
      body += `<div class="set-h">${title}</div>` + list.map(([a, t]) => {
        const on = listening === a;
        return `<div class="bind-row"><span>${t}</span><button class="bind-btn ${on ? 'listen' : ''}" data-bind="${a}">${on ? 'Нажмите клавишу…' : bindName(a)}</button></div>`;
      }).join('');
    }
    body += `<p class="bind-note">${listening ? `Нажмите клавишу или кнопку мыши для действия «${BIND_LABEL[listening]}». <b>Esc</b> — отмена.` : (bindMsg || 'Нажмите на кнопку справа от действия, затем — на новую клавишу или кнопку мыши. Если клавиша уже занята, действия поменяются местами.')}</p>`
      + `<p class="bind-note">Неизменяемые: <kbd>Esc</kbd> — пауза · колесо мыши — смена оружия · стрелки — поворот камеры.</p>`;
  }
  const keepScroll = $('setBody').scrollTop;
  $('setBody').innerHTML = tabs + body; $('setBody').scrollTop = keepScroll;
}
function refreshHints() {
  const K = kbd, mv = `${K('forward')}${K('left')}${K('back')}${K('right')}`;
  $('invCloseKey').textContent = bindName('inventory');
  $('hPromptKey').textContent = bindName('interact');
  $('helpBox').innerHTML = `
      <p>${mv} — ходьба · ${K('sprint')} — бег · ${K('crouch')} (держать) — красться</p>
      <p><kbd>Мышь</kbd> — обзор · ${K('fire')} — выстрел · ${K('aim')} — прицеливание (держать${settings.aimToggle ? ' / переключить' : ''}) · ${K('melee')} — быстрый удар ближним оружием</p>
      <p>${K('interact')} (держать) — обыск ящиков и тел, шлюз · ${K('interact')} — открыть уже обысканный контейнер</p>
      <p>${K('inventory')} / <kbd>I</kbd> — инвентарь (игра на паузе) · ${K('heal')} — лечение · ${K('flash')} — фонарь · ${K('reload')} — перезарядка · ${K('inspect')} — осмотр оружия</p>
      <p>${K('w1')} основное · ${K('w2')} пистолет · ${K('w3')} ближний бой · колесо мыши — смена оружия · огнемёт и АС «Вал» стреляют, пока ${K('fire')} зажата</p>
      <p>Прицеливание приближает картинку, уменьшает разброс и отдачу, но замедляет ход. У винтовки — настоящая оптика. Бег, перезарядка и удар ближним оружием сбивают прицел.</p>
      <p><kbd>Esc</kbd> — пауза · стрелки — поворот камеры · раскладку можно изменить в «Настройки → Управление»</p>
      <p class="text-amber-200/90 pt-2">Бывшие реагируют на <b>шум</b> и <b>свет</b>. У каждого контейнера — своё содержимое и ограниченное число ячеек: берите нужное, кладите лишнее обратно. Рюкзак тоже ограничен. Найдите карту доступа и откройте сейф (он в сети всего один; иногда он стоит в хранилище), армейские шкафы вскрывайте отмычками — и возвращайтесь к шлюзу. Погибнете — потеряете всё, что несли.</p>
      <p class="text-amber-100/90">🪵 В ящиках (особенно деревянных) встречается <b>древесина</b>. На верстаке, во вкладке «Мебель», из неё делают малые и большие <b>ящики</b>, свечу, стул, картину и радио. Готовая мебель попадает в инвентарь: откройте его в убежище (${K('inventory')}) и нажмите «Поставить» — предмет встанет туда, куда вы смотрите (R / колесо — повернуть, ${K('pickup')} — убрать).</p>
      <p class="text-amber-100/90">📦 <b>Ресурсы нужно раскладывать самому.</b> Всё, что вы принесли с вылазки, лежит в инвентаре игрока. Подойдите к ящику, нажмите ${K('interact')} и переложите вещи — только то, что лежит в ящиках, считается запасами. Стеллаж и «Инвентарь убежища» лишь показывают общий учёт — <b>брать ресурсы оттуда нельзя</b>, их забирают из самих ящиков. Верстак и рацион берут ресурсы из ящиков.</p>
      <p class="text-lime-200/90">🥤 <b>Энергетик</b> делают на верстаке из 💧 воды и ☕ кофеина — их находят в столовой (холодильники и ящики). После глотка (${K('energy')}) 60 секунд выносливость восстанавливается быстрее; иконка эффекта видна на экране.</p>
      <p class="text-cyan-200/90">📐 На верстаке можно собрать винтовку, дробовик и огнемёт. А вот бесшумный <b>АС «Вал»</b>, револьвер, АК-74М и Мосин — только по чертежам, которые встречаются <b>лишь в оружейных ящиках</b> (зелёные ящики в оружейных) и довольно редко. Найдите чертёж и донесите до убежища.</p>
      <p class="text-white/60">Сеть разбита на зоны: жилой блок, медпункт, столовая, склад, серверная, генераторная, оружейная. В каждой — своя обстановка и своя добыча. Ты здесь один — рассчитывай только на себя.</p>`;
}
function openSettings() { listening = null; bindMsg = ''; renderSettings(); show('scr-settings'); }
function closeSettings() { listening = null; show('scr-settings', false); storeSettings(); refreshHints(); }
function onSettingInput(e) {
  const el = e.target.closest('[data-set]'); if (!el) return;
  const row = SET_ROWS.find(r => r.k === el.dataset.set); if (!row) return;
  settings[row.k] = row.type === 'check' ? el.checked : +el.value;
  if (row.type === 'range') { const b = $('setBody').querySelector(`[data-val="${row.k}"]`); if (b) b.textContent = row.fmt(settings[row.k]); }
  applySettings(); storeSettings(); refreshHints();
}
function setBind(a, code) {
  const old = settings.binds[a]; bindMsg = '';
  if (old === code) return;
  for (const o in settings.binds) if (o !== a && settings.binds[o] === code) { settings.binds[o] = old; bindMsg = `«${keyName(code)}» уже была занята — действие «${BIND_LABEL[o]}» теперь на «${keyName(old)}».`; }
  settings.binds[a] = code; storeSettings(); refreshHints();
}
function finishListen(code) {
  if (code) setBind(listening, code);
  listening = null; if (code && code.startsWith('Mouse')) suppressBindClick = performance.now() + 350; renderSettings();
}
$('setBody').addEventListener('input', onSettingInput);
$('setBody').addEventListener('change', e => { onSettingInput(e); if (e.target.dataset.set === 'vol') { initAudio(); sfx.click(); } });
$('setBody').addEventListener('click', e => {
  const t = e.target.closest('[data-tab]');
  if (t) { setTab = t.dataset.tab; listening = null; sfx.click(); renderSettings(); return; }
  const b = e.target.closest('[data-bind]');
  if (b && performance.now() > suppressBindClick) { listening = listening === b.dataset.bind ? null : b.dataset.bind; bindMsg = ''; sfx.click(); renderSettings(); }
});
$('setClose').onclick = closeSettings;
$('setReset').onclick = () => {
  listening = null; bindMsg = '';
  if (setTab === 'ctrl') { settings.binds = Object.assign({}, DEF_BINDS); for (const k of ['sens', 'invertY', 'aimToggle']) settings[k] = DEF_SET[k]; }
  else for (const k of ['vol', 'music', 'musicVol', 'fov', 'bright', 'quality', 'post', 'shadows', 'bob', 'shake']) settings[k] = DEF_SET[k];
  applySettings(); storeSettings(); refreshHints(); renderSettings();
};
$('scr-settings').addEventListener('mousedown', e => { if (e.target === $('scr-settings')) closeSettings(); });
$('btnSettings').onclick = openSettings;
$('hubSettings').onclick = openSettings;
$('lockSettings').onclick = openSettings;
// перехват клавиш и кнопок мыши в режиме «назначить»
addEventListener('keydown', e => {
  if (listening) {
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') finishListen(null);
    else if (!['MetaLeft', 'MetaRight', 'ContextMenu'].includes(e.code)) finishListen(e.code);
    return;
  }
  if (e.code === 'Escape' && !$('scr-settings').classList.contains('off')) { e.stopImmediatePropagation(); e.preventDefault(); closeSettings(); }
}, true);
addEventListener('mousedown', e => {
  if (!listening) return;
  const t = e.target;
  if (t.closest('#setClose, #setReset, [data-tab]') || !t.closest('#scr-settings .panel')) { listening = null; renderSettings(); return; }
  const b = t.closest('[data-bind]'); if (b && b.dataset.bind !== listening) return;   // клик по другой кнопке — просто переключит выбор
  e.preventDefault(); e.stopPropagation(); finishListen('Mouse' + e.button);
}, true);
addEventListener('mouseup', e => { if (listening || performance.now() < suppressBindClick) e.preventDefault(); }, true);
addEventListener('auxclick', e => { if (listening || performance.now() < suppressBindClick) e.preventDefault(); }, true);

/* ====================== ВВОД ====================== */
// Нажатие действия (в вылазке, игра идёт). Клавиши и кнопки мыши приходят сюда одинаково — по привязкам из настроек.
function pressAction(a) {
  if (a === 'inventory') openInventory(null);
  else if (a === 'interact') { const it = nearestItem(); if (it && it.kind === 'box' && it.searched) openInventory(it); else if (it && it.kind === 'trader') openShop(); else if (it && it.kind === 'survivor') openTalk(it.sv); }
  else if (a === 'flash') toggleFlash();
  else if (a === 'inspect') toggleInspect();
  else if (a === 'reload') reload();
  else if (a === 'heal') heal();
  else if (a === 'energy') drinkEnergy();
  else if (a === 'melee') melee();
  else if (a === 'fire') { fireHeld = true; if (!cw().auto) shoot(); }
  else if (a === 'aim') aiming = settings.aimToggle ? !aiming : true;
  else if (/^w[1-3]$/.test(a)) selectSlot(SLOTS[+a.slice(1) - 1].id);
}
function releaseAction(a) {
  if (a === 'fire') fireHeld = false;
  else if (a === 'aim' && !settings.aimToggle) aiming = false;
}
addEventListener('keydown', e => {
  if (lockpickActive()) { lockpickKeyDown(e); return; }
  if (state === 'hub') { hubKey(e); return; }
  if (state !== 'sortie') return;
  const act = actionOf(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) || act) e.preventDefault();
  if (e.repeat) return;
  if (shopOpen) {
    if (e.code === 'Escape' || act === 'inventory' || act === 'interact') closeShop();
    return;
  }
  if (invOpen) {
    if (e.code === 'Escape' || act === 'inventory') closeInventory();
    return;
  }
  keys[e.code] = true;
  if (!running) return;
  if (e.code === 'Escape') { if (fallback) pauseGame(); return; }
  if (e.code === 'KeyN' && !act) { openNotebookSortie(); return; }
  if (act) pressAction(act);
});
addEventListener('keyup', e => {
  if (lockpickActive()) { lockpickKeyUp(e); return; }
  keys[e.code] = false;
  if (state === 'sortie') releaseAction(actionOf(e.code));
});
addEventListener('mousemove', e => {
  if (state === 'hub') {
    if (hubMode !== 'walk' || !(locked || fallback)) return;
    hp.yaw -= (e.movementX || 0) * SENS(); hp.pitch = clamp(hp.pitch - (e.movementY || 0) * SENS() * (settings.invertY ? -1 : 1), -1.4, 1.4);
    return;
  }
  if (state !== 'sortie' || !running || !(locked || fallback)) return;
  const p = player;
  p.yaw -= (e.movementX || 0) * SENS(); p.pitch = clamp(p.pitch - (e.movementY || 0) * SENS() * (settings.invertY ? -1 : 1), -1.45, 1.45);
});
addEventListener('mousedown', e => {
  const code = 'Mouse' + e.button;
  if (state === 'hub') {
    if (hubMode !== 'walk') return;
    keys[code] = true; if (e.button !== 0 && e.button !== 2) e.preventDefault();
    if (placing && e.button === 0 && (locked || fallback)) { tryPlace(); return; }
    const ha = actionOf(code);
    if (ha === 'interact') hubInteract(); else if (ha === 'pickup') pickupPlaced(); else if (ha === 'inventory') openInventory(null);
    return;
  }
  if (state !== 'sortie' || !running) return;
  if (e.button !== 0 && e.button !== 2) e.preventDefault();   // СКМ / боковые кнопки: без автопрокрутки и навигации «назад»
  keys[code] = true;
  const act = actionOf(code); if (act) pressAction(act);
});
addEventListener('mouseup', e => {
  const code = 'Mouse' + e.button;
  keys[code] = false;
  if (e.button !== 0 && e.button !== 2 && (state === 'sortie' || state === 'hub')) e.preventDefault();
  if (state === 'sortie') releaseAction(actionOf(code));
});
addEventListener('auxclick', e => { if (state === 'sortie' || state === 'hub') e.preventDefault(); });
addEventListener('wheel', e => {
  if (state === 'hub' && placing && hubMode === 'walk') { placing.ry += (e.deltaY > 0 ? 1 : -1) * Math.PI / 12; return; }
  if (state !== 'sortie' || !running) return;
  const own = equippedList(); if (own.length < 2) return;
  const i = own.indexOf(player.weapon);
  switchWeapon(own[(i + (e.deltaY > 0 ? 1 : -1) + own.length) % own.length]);
}, { passive: true });
addEventListener('contextmenu', e => e.preventDefault());

/* ====================== ЦИКЛ ====================== */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state === 'hub') { updateHub(dt); flashCone.visible = false; renderFrame(dt); return; }
  if (genHumN && genHumN.on) genHum(false, 99);
  if (state !== 'sortie' || !lv) return;
  if (running || liveInv()) update(dt);
  if (liveInv()) { const ln = $('liveNote'); if (ln) ln.textContent = `⏱ Время не останавливается · ❤ ${Math.ceil(player.hp)} · бывших в погоне: ${lv.monsters.filter(m => !m.dead && m.state === 'chase').length}`; }
  animDoors(dt);
  renderFrame(dt);
}
requestAnimationFrame(frame);

applySettings(); refreshHints();
show('btnContinue', !!save);
window.__bk = { get radio() { return radio; }, openRadioMenu, endSortie, lookPlaced, get hubMode() { return hubMode; }, get placedNear() { return hubPlacedNear; }, get placing() { return placing; }, startPlacing, tryPlace, hp, hubInteract, hubSetMode, get hub() { return hub; }, store, openStation, startSortie, player, get save() { return save; }, openInventory, pressAction, resumeGame, renderStation, get lv() { return lv; }, update, melee, switchWeapon, equipWeapon, stationHTML, goHub, hubStation: () => hubStation, set hs(v) { hubStation = v; }, buildLevel, NET_SIZES, enterRefuge, openShop, closeShop, shop, bagAdd, equipWeaponFrom, shoot, WEAPONS, get shopOpen() { return shopOpen; }, set running(v) { running = v; }, get running() { return running; }, get state() { return state; }, camera, bagCount };
}
