// Compares captured bone transforms with the source animation's constant and Molang channels.
// Molang here is the small subset used by the pack's bat clip: numbers, + - * /, parentheses,
// query.anim_time, math.sin / math.cos (degrees), math.pi unused. Anything else is reported as unsupported.
const DEG = Math.PI / 180;

export function compileMolang(expr) {
  if (typeof expr === 'number') return () => expr;
  if (typeof expr !== 'string') throw new Error('unsupported channel value');
  if (/[^0-9+\-*/().\sA-Za-z_]/.test(expr)) throw new Error(`unsupported characters in ${expr}`);
  const js = expr
    .replace(/query\.anim_time/g, 't')
    .replace(/math\.sin\(/g, 'S(')
    .replace(/math\.cos\(/g, 'C(');
  if (/[A-Za-z_]/.test(js.replace(/\b[SCt]\b/g, ''))) throw new Error(`unsupported identifier in ${expr}`);
  // Reject anything the subset does not cover before evaluating.
  const fn = new Function('t', 'S', 'C', `return (${js});`);
  const S = (d) => Math.sin(d * DEG);
  const C = (d) => Math.cos(d * DEG);
  return (t) => fn(t, S, C);
}

/** Sign convention: the JSON rotation is negated on X and Y to reach the captured model space (Z matches). */
export const AXIS_SIGN = [-1, -1, 1];

/** Max absolute error per bone and channel, in captured units (degrees for rotation). Rows with phase "blend" stay out of the steady max. */
export function compareToSource(sourceAnim, capture, { timeScale = 1 / 20, offsetTicks = 0, rest = {} } = {}) {
  const report = {};
  for (const row of capture.ticks) {
    const t = (row.tick + offsetTicks) * timeScale;
    const blend = row.phase === 'blend';
    for (const [bone, src] of Object.entries(sourceAnim.bones ?? {})) {
      const got = row.bones[bone];
      if (!got) continue;
      for (const ch of ['rotation', 'position']) {
        if (!Array.isArray(src[ch])) continue;
        const offset = ch === 'rotation' ? 0 : 3;
        for (let i = 0; i < 3; i++) {
          const sign = ch === 'rotation' ? AXIS_SIGN[i] : 1;
          const restDeg = ch === 'rotation' ? (rest[bone]?.[i] ?? 0) : 0;
          const expected = sign * (compileMolang(src[ch][i])(t) + restDeg);
          const actual = got[offset + i] * (ch === 'rotation' ? 180 / Math.PI : 1);
          const err = Math.abs(expected - actual);
          const key = bone + '.' + ch + '[' + i + ']';
          const cur = (report[key] ??= { maxAbsError: 0, samples: 0, firstBlend: null, blendMax: null, blendSamples: 0 });
          if (blend) {
            if (cur.firstBlend == null) cur.firstBlend = err;
            cur.blendMax = Math.max(cur.blendMax ?? 0, err);
            cur.blendSamples++;
          } else {
            cur.maxAbsError = Math.max(cur.maxAbsError, err);
            cur.samples++;
          }
        }
      }
    }
  }
  return report;
}

/** "no keyframes" when every channel is a vector or missing, so an empty comparison is not a pass. */
export function keyframeReport(sourceAnim) {
  for (const src of Object.values(sourceAnim?.bones ?? {})) {
    if (Array.isArray(src.rotation) || Array.isArray(src.position)) return null;
  }
  return 'no keyframes';
}

/** Geometry rest rotations (degrees) per bone, read from the .geo.json: applied on top of the animation. */
export function restRotations(geo) {
  const out = {};
  for (const b of (geo['minecraft:geometry']?.[0]?.bones ?? [])) if (b.rotation) out[b.name] = b.rotation;
  return out;
}

/** Fits one global offset (in ticks) that maximises the mean correlation over rotation channels. */
export function fitOffset(sourceAnim, capture, { timeScale = 1 / 20, min = -6, max = 6, step = 0.1 } = {}) {
  let best = { offsetTicks: 0, meanR: -Infinity };
  for (let off = min; off <= max + 1e-9; off += step) {
    const rs = [];
    for (const [bone, src] of Object.entries(sourceAnim.bones ?? {})) {
      if (!Array.isArray(src.rotation)) continue;
      for (let i = 0; i < 3; i++) {
        if (typeof src.rotation[i] !== 'string') continue;
        const f = compileMolang(src.rotation[i]);
        const xs = [], ys = [];
        for (const row of capture.ticks) {
          if (row.phase === 'blend') continue;
          const g = row.bones[bone];
          if (!g) continue;
          xs.push(AXIS_SIGN[i] * f((row.tick + off) * timeScale));
          ys.push(g[i] * 180 / Math.PI);
        }
        if (xs.length > 1) rs.push(pearson(xs, ys));
      }
    }
    if (rs.length === 0) continue;
    const meanR = rs.reduce((a, b) => a + b, 0) / rs.length;
    if (meanR > best.meanR) best = { offsetTicks: Math.round(off * 100) / 100, meanR };
  }
  return best;
}

function pearson(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}
