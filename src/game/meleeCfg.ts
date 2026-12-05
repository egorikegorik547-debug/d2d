// Ближний бой от первого лица: поза в руке (покой), два чередующихся удара и возврат в стойку.
// Модель: рукоять у начала координат, клинок/труба — в −Z (у катаны начало — середина рукояти).
// Координаты p/r — в пространстве вьюмодели (камера → vm): vm стоит справа-внизу, поэтому оружие держится у нижнего правого угла экрана.
// Euler-порядок XYZ: сначала крен Z (вокруг оси клинка), затем рыскание Y, затем тангаж X.
//   r[0] — тангаж: +  = клинок вверх (≈0.5 рад ≈ 29° + наклон вьюмодели → ~30–35°: клинок/труба смотрят вперёд-вверх под ~30–35°, не закрывая прицел);
//   r[1] — рыскание: + = клинок влево;   r[2] — крен.
export const MVM: Record<string, { s: number; p: number[]; r: number[]; two?: boolean; amp?: number }> = {
  pipe: { s: 0.8, p: [0.12, -0.16, -0.04], r: [0.56, 0.04, -0.5] },
  machete: { s: 0.85, p: [0.12, -0.16, -0.03], r: [0.56, 0.04, -0.5] },
  kukri: { s: 1.05, p: [0.12, -0.16, -0.04], r: [0.56, 0.04, -0.5] },
  baton: { s: 0.82, p: [0.12, -0.16, -0.04], r: [0.56, 0.04, -0.5] },
  // катана: двуручный хват — правая рука у гарды, левая ниже по рукояти; клинок чуть дальше от центра, замах шире
  katana: { s: 0.8, p: [0.13, -0.17, -0.02], r: [0.56, 0.0, -0.42], two: true, amp: 1.15 }
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const add = (a: number[], d: number[]) => a.map((v, i) => v + d[i]);
const sc = (d: number[], k: number) => d.map(v => v * k);

// Смещения относительно позы покоя: [dp, dr]
// 0 — справа налево (прямой рубящий сверху-вниз по диагонали); 1 — слева направо с разворотом кисти (обратный)
const SWING = [
  {
    wind: { p: [0.1, 0.1, 0.05], r: [0.95, -0.5, -0.75] },
    hit: { p: [-0.4, -0.1, -0.1], r: [-0.8, 0.95, 0.55] }
  },
  {
    wind: { p: [-0.14, 0.07, 0.05], r: [0.7, 0.8, 0.95] },
    hit: { p: [0.24, -0.12, -0.1], r: [-0.75, -0.95, -1.15] }
  }
];

export const SWING_WIND = 0.22;      // доля взмаха, занятая замахом
export const MELEE_REC = 0.7;        // длительность возврата в стойку, с

function swingTarget(cf: { p: number[]; r: number[]; amp?: number }, v: number, which: 'wind' | 'hit') {
  const k = cf.amp || 1, S = SWING[v & 1][which];
  return { p: add(cf.p, sc(S.p, k)), r: add(cf.r, sc(S.r, k)) };
}

/** Положение/поворот оружия ближнего боя.
 *  swinging=false → поза покоя; swingP 0..1 — прогресс взмаха; variant — какой из двух ударов (чередуется);
 *  recT ≥ 0 — время с конца удара: плавный возврат в стойку по затухающей синусоиде. */
export function meleePose(k: string, swinging: boolean, swingP: number, variant = 0, recT = -1) {
  const cf = MVM[k];
  const idle = { p: cf.p, r: cf.r };
  if (swinging) {
    const A = swingTarget(cf, variant, 'wind'), B = swingTarget(cf, variant, 'hit');
    let from: any = idle, to: any = A, t = 0;
    if (swingP < SWING_WIND) { t = smooth(swingP / SWING_WIND); }
    else { from = A; to = B; t = (swingP - SWING_WIND) / (1 - SWING_WIND); t = 1 - Math.pow(1 - t, 3); }
    return { p: [0, 1, 2].map(i => lerp(from.p[i], to.p[i], t)), r: [0, 1, 2].map(i => lerp(from.r[i], to.r[i], t)) };
  }
  if (recT >= 0 && recT < MELEE_REC) {
    // затухающая синусоида: поза = покой + (конец удара − покой) · e^(−5.2t) · cos(10.5t)
    const B = swingTarget(cf, variant, 'hit');
    const a = Math.exp(-5.2 * recT) * Math.cos(10.5 * recT);
    return { p: [0, 1, 2].map(i => idle.p[i] + (B.p[i] - idle.p[i]) * a), r: [0, 1, 2].map(i => idle.r[i] + (B.r[i] - idle.r[i]) * a) };
  }
  return { p: idle.p.slice(), r: idle.r.slice() };
}
