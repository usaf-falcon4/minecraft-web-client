// Compares captured bone transforms with the source animation's constant and Molang channels.
// Molang here is the small subset used by the pack's bat clip: numbers, + - * /, parentheses,
// query.anim_time, math.sin / math.cos (degrees), math.pi unused. Anything else is reported as unsupported.
import fs from 'node:fs';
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
          let fn;
          try {
            fn = compileMolang(src[ch][i]);
          } catch {
            continue;
          }
          const sign = ch === 'rotation' ? AXIS_SIGN[i] : 1;
          const restDeg = ch === 'rotation' ? (rest[bone]?.[i] ?? 0) : 0;
          const expected = sign * (fn(t) + restDeg);
          const actual = got[offset + i] * (ch === 'rotation' ? 180 / Math.PI : 1);
          const err = Math.abs(expected - actual);
          const key = bone + '.' + ch + '[' + i + ']';
          const cur = (report[key] ??= { maxAbsError: 0, samples: 0, firstBlend: null, blendMax: null, blendSamples: 0 });
          if (blend) {
            if (cur.firstBlend == null) cur.firstBlend = err;
            cur.blendMax = Math.max(cur.blendMax ?? 0, err);
            cur.blendSamples++;
          } else {
            if (err > cur.maxAbsError) {
              cur.maxAbsError = err;
              cur.worstTick = row.tick;
            }
            cur.samples++;
          }
        }
      }
    }
  }
  return report;
}

function channelShape(value) {
  if (Array.isArray(value)) return 'array';
  if (value && typeof value === 'object' && Array.isArray(value.vector)) return 'vector';
  if (value && typeof value === 'object' && Object.keys(value).some((key) => !Number.isNaN(Number(key)))) return 'timeline';
  return 'other';
}

/** "no keyframes" when the clip has no array channels and no timestamped keyframes. */
export function keyframeReport(sourceAnim) {
  for (const src of Object.values(sourceAnim?.bones ?? {})) {
    for (const ch of ['rotation', 'position', 'scale']) {
      const shape = channelShape(src[ch]);
      if (shape === 'array' || shape === 'timeline') return null;
    }
  }
  return 'no keyframes';
}

function hasTimeline(sourceAnim) {
  for (const src of Object.values(sourceAnim?.bones ?? {})) {
    if (channelShape(src.rotation) === 'timeline' || channelShape(src.position) === 'timeline' || channelShape(src.scale) === 'timeline') return true;
  }
  return false;
}

/** Array channels whose Molang this comparator can evaluate. Unsupported axes are listed and left unscored. */
function supportedAnim(sourceAnim) {
  const unsupported = [];
  for (const [bone, src] of Object.entries(sourceAnim.bones ?? {})) {
    for (const ch of ['rotation', 'position']) {
      if (!Array.isArray(src[ch])) continue;
      src[ch].forEach((expr, i) => {
        try { compileMolang(expr); } catch (error) { unsupported.push(`${bone}.${ch}[${i}]: ${error.message}`); }
      });
    }
  }
  return { bones: sourceAnim.bones, unsupported };
}

/** Geometry rest rotations (degrees) per bone, read from the .geo.json: applied on top of the animation. */
export function restRotations(geo) {
  const out = {};
  for (const b of (geo['minecraft:geometry']?.[0]?.bones ?? [])) if (b.rotation) out[b.name] = b.rotation;
  return out;
}

function rotationChannels(sourceAnim) {
  const channels = [];
  for (const [bone, src] of Object.entries(sourceAnim.bones ?? {})) {
    if (!Array.isArray(src.rotation)) continue;
    src.rotation.forEach((expr, i) => {
      if (typeof expr !== 'string') return;
      try {
        channels.push({ bone, i, f: compileMolang(expr) });
      } catch {
        // Unsupported Molang stays out of the fit and is listed by supportedAnim.
      }
    });
  }
  return channels;
}

function meanCorrelation(channels, ticks, off, timeScale) {
  const rs = [];
  for (const ch of channels) {
    const xs = [];
    const ys = [];
    for (const row of ticks) {
      if (row.phase === 'blend') continue;
      const g = row.bones[ch.bone];
      if (!g) continue;
      xs.push(AXIS_SIGN[ch.i] * ch.f((row.tick + off) * timeScale));
      ys.push(g[ch.i] * 180 / Math.PI);
    }
    if (xs.length > 1) rs.push(pearson(xs, ys));
  }
  if (rs.length === 0) return -Infinity;
  return rs.reduce((a, b) => a + b, 0) / rs.length;
}

function percentile(values, p) {
  if (values.length === 0) return Infinity;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))];
}

function compiledBones(sourceAnim) {
  const bones = [];
  for (const [bone, src] of Object.entries(sourceAnim.bones ?? {})) {
    bones.push({
      bone,
      rotation: Array.isArray(src.rotation) ? src.rotation.map((expr) => {
        try { return compileMolang(expr); } catch { return null; }
      }) : null,
      position: Array.isArray(src.position) ? src.position.map((expr) => {
        try { return compileMolang(expr); } catch { return null; }
      }) : null,
    });
  }
  return bones;
}

function steadyAbsErrors(bones, capture, offsetTicks, rest, timeScale) {
  const errors = [];
  for (const row of capture.ticks) {
    if (row.phase === 'blend') continue;
    const t = (row.tick + offsetTicks) * timeScale;
    for (const src of bones) {
      const got = row.bones[src.bone];
      if (!got) continue;
      if (src.rotation) {
        for (let i = 0; i < 3; i++) {
          if (!src.rotation[i]) continue;
          const expected = AXIS_SIGN[i] * (src.rotation[i](t) + (rest[src.bone]?.[i] ?? 0));
          errors.push(Math.abs(expected - got[i] * 180 / Math.PI));
        }
      }
      if (src.position) {
        for (let i = 0; i < 3; i++) {
          if (!src.position[i]) continue;
          errors.push(Math.abs(src.position[i](t) - got[3 + i]));
        }
      }
    }
  }
  return errors;
}

/** A file with no phase marks has its first row flagged as blend so that opening sample is not fitted. */
function flagUnmarkedFirstRow(capture) {
  const ticks = capture.ticks ?? [];
  if (ticks.length === 0 || ticks.some((row) => row.phase != null)) {
    return { capture, unmarkedFirstRow: null };
  }
  return {
    capture: {
      ...capture,
      ticks: ticks.map((row, index) => index === 0 ? { ...row, phase: 'blend' } : { ...row, phase: 'steady' }),
    },
    unmarkedFirstRow: { tick: ticks[0].tick, reason: 'no phase mark; first row flagged as blend' },
  };
}

/** Contiguous offsets within `band` of the best correlation, one candidate per run. */
function correlationCandidates(scanned, band) {
  const bestR = scanned.reduce((best, row) => Number.isFinite(row.meanR) ? Math.max(best, row.meanR) : best, -Infinity);
  const runs = [];
  for (const row of scanned) {
    if (!Number.isFinite(row.meanR) || bestR - row.meanR > band) {
      runs.push(null);
      continue;
    }
    const open = runs.at(-1);
    if (open) open.push(row);
    else runs.push([row]);
  }
  return runs.filter(Boolean).map((run) => run.reduce((best, row) => row.meanR > best.meanR ? row : best));
}

/**
 * Fits one offset per recording from steady rows and scores that offset.
 * A vector-only clip is "no keyframes" and is not a pass.
 * Every offset whose correlation is within 0.001 of the best is reported.
 * The kept one is the candidate nearest the negation of the first steady tick,
 * which is this recording's clock zero and changes from run to run.
 */
export function compareRecording(sourceAnim, capture, { timeScale = 1 / 20, rest = {}, min, max, step = 0.1 } = {}) {
  const blank = { offsetTicks: null, meanR: null, firstSteadyTick: null, worstSteady: null, candidates: [], unmarkedFirstRow: null, unsupported: [], channels: {} };
  if (keyframeReport(sourceAnim) === 'no keyframes') return { label: 'no keyframes', ...blank };
  const usable = supportedAnim(sourceAnim);
  if (rotationChannels(usable).length === 0) {
    const label = hasTimeline(sourceAnim) ? 'unscored keyframes' : 'unsupported';
    return { label, ...blank, unsupported: usable.unsupported };
  }
  const flagged = flagUnmarkedFirstRow(capture);
  capture = flagged.capture;
  const steady = capture.ticks.filter((row) => row.phase !== 'blend');
  const firstSteadyTick = steady[0]?.tick ?? 0;
  const searchMin = min ?? Math.min(-5, -Math.ceil(firstSteadyTick) - 40);
  const searchMax = max ?? 5;
  const channels = rotationChannels(usable);
  const bones = compiledBones(usable);
  const scanned = [];
  for (let off = searchMin; off <= searchMax + 1e-9; off += step) {
    const offsetTicks = Math.round(off * 100) / 100;
    scanned.push({ offsetTicks, meanR: meanCorrelation(channels, capture.ticks, offsetTicks, timeScale) });
  }
  const found = correlationCandidates(scanned, 0.001);
  const target = -firstSteadyTick;
  const nearest = (found.length ? found : [{ offsetTicks: target, meanR: null }])
    .reduce((best, row) => Math.abs(row.offsetTicks - target) < Math.abs(best.offsetTicks - target) ? row : best);
  let offsetTicks = nearest.offsetTicks;
  let bestP = Infinity;
  for (let off = offsetTicks - step; off <= offsetTicks + step + 1e-9; off += 0.01) {
    const candidate = Math.round(off * 100) / 100;
    const p95 = percentile(steadyAbsErrors(bones, capture, candidate, rest, timeScale), 0.95);
    const closer = Math.abs(candidate - target) < Math.abs(offsetTicks - target);
    if (p95 < bestP - 1e-6 || (Math.abs(p95 - bestP) <= 1e-6 && closer)) {
      bestP = p95;
      offsetTicks = candidate;
    }
  }
  const scored = compareToSource(usable, capture, { timeScale, offsetTicks, rest });
  let worstSteady = null;
  for (const [channel, cur] of Object.entries(scored)) {
    if (cur.samples > 0 && (!worstSteady || cur.maxAbsError > worstSteady.degrees)) {
      worstSteady = { channel, degrees: cur.maxAbsError, tick: cur.worstTick ?? null };
    }
  }
  const meanR = meanCorrelation(channels, capture.ticks, offsetTicks, timeScale);
  const candidates = found.map((row) => ({
    offsetTicks: Math.abs(row.offsetTicks - nearest.offsetTicks) < 1e-9 ? offsetTicks : row.offsetTicks,
    meanR: Math.abs(row.offsetTicks - nearest.offsetTicks) < 1e-9 ? meanR : row.meanR,
    kept: Math.abs(row.offsetTicks - nearest.offsetTicks) < 1e-9,
  }));
  return {
    label: 'fitted',
    offsetTicks,
    meanR,
    firstSteadyTick,
    worstSteady,
    candidates,
    unmarkedFirstRow: flagged.unmarkedFirstRow,
    unsupported: usable.unsupported,
    channels: scored,
  };
}

/** Per-bone steady max, first blend error and blend max, in degrees for rotation. */
export function boneTable(channels) {
  const bones = {};
  for (const [key, cur] of Object.entries(channels)) {
    const bone = key.slice(0, key.indexOf('.'));
    const row = bones[bone] ??= { steadyMax: 0, firstBlend: null, blendMax: null };
    row.steadyMax = Math.max(row.steadyMax, cur.maxAbsError);
    if (cur.firstBlend != null) row.firstBlend = Math.max(row.firstBlend ?? 0, cur.firstBlend);
    if (cur.blendMax != null) row.blendMax = Math.max(row.blendMax ?? 0, cur.blendMax);
  }
  return bones;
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

function loadCapture(path) {
  const lines = fs.readFileSync(path, 'utf8').trim().split(/\n/);
  const header = JSON.parse(lines[0]);
  return { clip: header.clip, ticks: lines.slice(1).map((line) => JSON.parse(line)) };
}

if (process.argv[1] && process.argv[1].endsWith('compare.mjs')) {
  const [geoPath, animPath, clip, capturePath] = process.argv.slice(2);
  if (!capturePath) {
    console.error('usage: compare.mjs <geo.json> <animation.json> <clip> <capture.jsonl>');
    process.exit(2);
  }
  const geo = JSON.parse(fs.readFileSync(geoPath, 'utf8'));
  const animation = JSON.parse(fs.readFileSync(animPath, 'utf8'));
  const source = animation.animations?.[clip];
  if (!source) {
    console.error(`clip ${clip} not in animation file`);
    process.exit(2);
  }
  const capture = loadCapture(capturePath);
  const result = compareRecording(source, capture, { rest: restRotations(geo) });
  if (result.label !== 'fitted') {
    console.log(`${clip}: ${result.label}`);
    for (const line of result.unsupported) console.log(`  ${line}`);
    process.exit(0);
  }
  const worst = result.worstSteady;
  console.log(`${clip}: offset ${result.offsetTicks}  meanR ${result.meanR.toFixed(6)}  firstSteady ${result.firstSteadyTick}  worst ${worst.degrees.toFixed(3)} deg ${worst.channel} at tick ${worst.tick}`);
  if (result.unmarkedFirstRow) console.log(`  flagged ${result.unmarkedFirstRow.reason} at tick ${result.unmarkedFirstRow.tick}`);
  for (const candidate of result.candidates) {
    console.log(`  candidate ${candidate.offsetTicks}  meanR ${candidate.meanR.toFixed(6)}${candidate.kept ? '  kept' : ''}`);
  }
  for (const line of result.unsupported) console.log(`  unsupported ${line}`);
  const table = boneTable(result.channels);
  for (const [bone, row] of Object.entries(table).sort((a, b) => b[1].steadyMax - a[1].steadyMax)) {
    const blend = row.firstBlend == null ? '' : `  firstBlend ${row.firstBlend.toFixed(3)}  blendMax ${row.blendMax.toFixed(3)}`;
    console.log(`  ${bone}  steady ${row.steadyMax.toFixed(3)}${blend}`);
  }
}
