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
export function compareToSource(sourceAnim, capture, { timeScale = 1 / 20, offsetTicks = 0, rest = {}, include = null } = {}) {
  const report = {};
  const length = lengthTicks(sourceAnim);
  const ages = clockAges(capture.ticks, offsetTicks, length);
  for (const row of capture.ticks) {
    if (row.phase === 'duplicate') continue;
    const steadyRow = row.phase == null || row.phase === 'steady';
    if (steadyRow && include && !include.has(row)) continue;
    const age = ages.get(row);
    const t = age * timeScale;
    const blend = row.phase === 'blend';
    for (const [bone, src] of Object.entries(sourceAnim.bones ?? {})) {
      const got = row.bones[bone];
      if (!got) continue;
      for (const ch of ['rotation', 'position', 'scale']) {
        const shape = channelShape(src[ch]);
        if (shape !== 'array' && shape !== 'timeline') continue;
        const origin = ch === 'rotation' ? 0 : ch === 'position' ? 3 : 6;
        const axes = ch === 'scale' ? 1 : 3;
        let sampled = null;
        if (shape === 'timeline') {
          sampled = sampleTimeline(src[ch], age);
          if (!sampled) continue;
        }
        for (let i = 0; i < axes; i++) {
          let value;
          if (shape === 'array') {
            try {
              value = compileMolang(src[ch][i])(t);
            } catch {
              continue;
            }
          } else {
            value = sampled[i];
          }
          const sign = ch === 'rotation' ? AXIS_SIGN[i] : 1;
          const restDeg = ch === 'rotation' ? (rest[bone]?.[i] ?? 0) : 0;
          const expected = sign * (value + restDeg);
          const actual = got[origin + i] * (ch === 'rotation' ? 180 / Math.PI : 1);
          const raw = Math.abs(expected - actual);
          const err = ch === 'rotation' ? Math.min(raw % 360, 360 - (raw % 360)) : raw;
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

const EASE_BASE = {
  linear: (t) => t,
  quad: (t) => t * t,
  cubic: (t) => t * t * t,
  quart: (t) => t ** 4,
  sine: (t) => 1 - Math.cos((t * Math.PI) / 2),
  elastic: (t) => 1 - Math.cos((t * Math.PI) / 2) ** 3 * Math.cos(t * Math.PI),
};

/** GeckoLib's in / out / inOut wrappers. Null when the name is not one of those curves. */
function easePercent(name, t) {
  if (name == null || name === 'linear') return t;
  const match = /^(easeIn|easeOut|easeInOut)(Quad|Cubic|Quart|Sine|Elastic)$/.exec(name);
  if (!match) return null;
  const base = EASE_BASE[match[2].toLowerCase()];
  if (match[1] === 'easeIn') return base(t);
  if (match[1] === 'easeOut') return 1 - base(1 - t);
  return t < 0.5 ? base(t * 2) / 2 : 1 - base((1 - t) * 2) / 2;
}

function timelineKeys(channel) {
  return Object.entries(channel)
    .filter(([key]) => !Number.isNaN(Number(key)))
    .map(([key, frame]) => ({ time: Number(key), vector: frame.vector ?? frame, easing: frame.easing ?? null }))
    .sort((a, b) => a.time - b.time);
}

/** Keyframe value at an animation age in ticks. JSON times are seconds. Null if an easing is outside the known set. */
export function sampleTimeline(channel, ageTicks) {
  const keys = timelineKeys(channel);
  if (keys.length === 0) return null;
  let prevTime = 0;
  let prev = null;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const end = key.vector.map(Number);
    const start = i === 0 ? end : prev;
    const length = (key.time - prevTime) * 20;
    const segmentStart = prevTime * 20;
    if (ageTicks < segmentStart + length || i === keys.length - 1) {
      if (!(length > 0) || ageTicks >= segmentStart + length) return end;
      const pct = easePercent(key.easing, (ageTicks - segmentStart) / length);
      if (pct == null) return null;
      return start.map((value, axis) => value + pct * (end[axis] - value));
    }
    prev = end;
    prevTime = key.time;
  }
  return null;
}

function lengthTicks(sourceAnim) {
  if (typeof sourceAnim.animation_length === 'number') return sourceAnim.animation_length * 20;
  let last = 0;
  for (const src of Object.values(sourceAnim.bones ?? {})) {
    for (const ch of ['rotation', 'position', 'scale']) {
      if (channelShape(src[ch]) !== 'timeline') continue;
      for (const key of Object.keys(src[ch])) {
        const time = Number(key);
        if (!Number.isNaN(time)) last = Math.max(last, time);
      }
    }
  }
  return last * 20;
}

function clockAges(ticks, offsetTicks, length) {
  const ages = new Map();
  let origin = -offsetTicks;
  for (const row of ticks) {
    const steady = row.phase == null || row.phase === 'steady';
    if (!steady) {
      ages.set(row, row.tick + offsetTicks);
      continue;
    }
    let age = row.tick - origin;
    if (length > 0 && age >= length) {
      origin = row.tick;
      age = 0;
    }
    ages.set(row, age);
  }
  return ages;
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
  return { animation_length: sourceAnim.animation_length, loop: sourceAnim.loop, bones: sourceAnim.bones, unsupported };
}

/** Geometry rest rotations (degrees) per bone, read from the .geo.json: applied on top of the animation. */
export function restRotations(geo) {
  const out = {};
  for (const b of (geo['minecraft:geometry']?.[0]?.bones ?? [])) if (b.rotation) out[b.name] = b.rotation;
  return out;
}

function signalChannels(sourceAnim) {
  const channels = [];
  const push = (bone, expect, read) => channels.push({ bone, expect, read });
  for (const [bone, src] of Object.entries(sourceAnim.bones ?? {})) {
    if (Array.isArray(src.rotation)) {
      src.rotation.forEach((expr, i) => {
        if (typeof expr !== 'string') return;
        try {
          const f = compileMolang(expr);
          push(bone, (age) => AXIS_SIGN[i] * f(age / 20), (row) => row.bones[bone]?.[i] * 180 / Math.PI);
        } catch {
          // Unsupported Molang stays out of the fit and is listed by supportedAnim.
        }
      });
    }
    for (const ch of ['rotation', 'position', 'scale']) {
      if (channelShape(src[ch]) !== 'timeline') continue;
      const keys = timelineKeys(src[ch]);
      if (keys.some((key) => easePercent(key.easing, 0) == null)) continue;
      const origin = ch === 'rotation' ? 0 : ch === 'position' ? 3 : 6;
      const axes = ch === 'scale' ? 1 : 3;
      for (let i = 0; i < axes; i++) {
        const series = keys.map((key) => Number(key.vector[i]));
        if (series.every((value) => value === series[0])) continue;
        const sign = ch === 'rotation' ? AXIS_SIGN[i] : 1;
        push(
          bone,
          (age) => {
            const sampled = sampleTimeline(src[ch], age);
            return sampled ? sign * sampled[i] : null;
          },
          (row) => {
            const got = row.bones[bone];
            if (!got) return null;
            return got[origin + i] * (ch === 'rotation' ? 180 / Math.PI : 1);
          },
        );
      }
    }
  }
  return channels;
}

function meanCorrelation(channels, ticks, off, length, include) {
  const ages = clockAges(ticks, off, length);
  const rs = [];
  for (const ch of channels) {
    const xs = [];
    const ys = [];
    for (const row of ticks) {
      if (row.phase != null && row.phase !== 'steady') continue;
      if (include && !include.has(row)) continue;
      const actual = ch.read(row);
      const expected = ch.expect(ages.get(row));
      if (actual == null || expected == null) continue;
      xs.push(expected);
      ys.push(actual);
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

/** A tick that does not move forward is the same pose written again. It is flagged and left out of the fit. */
function flagDuplicateTicks(capture) {
  let last = -Infinity;
  let duplicateTicks = 0;
  const ticks = (capture.ticks ?? []).map((row) => {
    if (row.tick <= last) {
      duplicateTicks++;
      return { ...row, phase: 'duplicate' };
    }
    last = row.tick;
    return row;
  });
  return { capture: { ...capture, ticks }, duplicateTicks };
}
/** Contiguous offsets within `band` of the best correlation. Each run is one peak or plateau. */
function correlationRuns(scanned, band) {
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
  return runs.filter(Boolean);
}

function closestOffset(run, target) {
  return run.reduce((best, row) => Math.abs(row.offsetTicks - target) < Math.abs(best.offsetTicks - target) ? row : best);
}

function setsOverlap(a, b) {
  for (const row of a) if (b.has(row)) return true;
  return false;
}

function worstSteadyOf(report) {
  let worstSteady = null;
  for (const [channel, cur] of Object.entries(report)) {
    if (cur.samples > 0 && (!worstSteady || cur.maxAbsError > worstSteady.degrees)) {
      worstSteady = { channel, degrees: cur.maxAbsError, tick: cur.worstTick ?? null };
    }
  }
  return worstSteady;
}

/** Fits the offset using only `include`. The clock still walks every row, so a later half keeps the loop restarts from the first half. */
function fitSteady(signals, usable, capture, { timeScale, rest, length, target, searchMin, searchMax, step, include }) {
  const scanned = [];
  for (let off = searchMin; off <= searchMax + 1e-9; off += step) {
    const offsetTicks = Math.round(off * 100) / 100;
    scanned.push({ offsetTicks, meanR: meanCorrelation(signals, capture.ticks, offsetTicks, length, include) });
  }
  const runs = correlationRuns(scanned, 0.001);
  const chosen = runs.length
    ? runs.reduce((best, run) => Math.abs(closestOffset(run, target).offsetTicks - target) < Math.abs(closestOffset(best, target).offsetTicks - target) ? run : best)
    : null;
  let offsetTicks = chosen ? closestOffset(chosen, target).offsetTicks : target;
  let bestP = Infinity;
  for (let off = offsetTicks - step; off <= offsetTicks + step + 1e-9; off += 0.01) {
    const candidate = Math.round(off * 100) / 100;
    const trial = compareToSource(usable, capture, { timeScale, offsetTicks: candidate, rest, include });
    const worst = worstSteadyOf(trial);
    const worstDeg = worst ? worst.degrees : 0;
    const closer = Math.abs(candidate - target) < Math.abs(offsetTicks - target);
    if (worstDeg < bestP - 1e-6 || (Math.abs(worstDeg - bestP) <= 1e-6 && closer)) {
      bestP = worstDeg;
      offsetTicks = candidate;
    }
  }
  const meanR = signals.length === 0 ? null : meanCorrelation(signals, capture.ticks, offsetTicks, length, include);
  const candidates = runs.map((run) => {
    const peak = run.reduce((best, row) => row.meanR > best.meanR ? row : best);
    const kept = run === chosen;
    return {
      offsetTicks: kept ? offsetTicks : peak.offsetTicks,
      meanR: kept ? meanR : peak.meanR,
      kept,
    };
  });
  return { offsetTicks, meanR, candidates };
}

/**
 * Fits one offset per recording from steady rows and reports that in-sample error.
 * The fitted error uses the same rows as the offset, so it is not a score.
 * The held-out error fits the first half of the steady rows and scores the second half.
 * A vector-only clip is "no keyframes" and is not a pass.
 * Every offset whose correlation is within 0.001 of the best is reported.
 * The kept one is the candidate nearest the negation of the first steady tick,
 * which is this recording's clock zero and changes from run to run.
 */
export function compareRecording(sourceAnim, capture, { timeScale = 1 / 20, rest = {}, min, max, step = 0.1 } = {}) {
  const blank = { offsetTicks: null, meanR: null, firstSteadyTick: null, worstSteady: null, heldOut: null, candidates: [], unmarkedFirstRow: null, duplicateTicks: 0, unsupported: [], channels: {} };
  if (keyframeReport(sourceAnim) === 'no keyframes') return { label: 'no keyframes', ...blank };
  const usable = supportedAnim(sourceAnim);
  for (const [bone, body] of Object.entries(sourceAnim.bones ?? {})) {
    for (const ch of ['rotation', 'position', 'scale']) {
      if (channelShape(body[ch]) !== 'timeline') continue;
      for (const key of timelineKeys(body[ch])) {
        if (easePercent(key.easing, 0) == null) usable.unsupported.push(`${bone}.${ch}: easing ${key.easing}`);
      }
    }
  }
  const signals = signalChannels(sourceAnim);
  if (signals.length === 0 && !hasTimeline(sourceAnim)) {
    return { label: 'unsupported', ...blank, unsupported: usable.unsupported };
  }
  const flagged = flagUnmarkedFirstRow(capture);
  const duplicates = flagDuplicateTicks(flagged.capture);
  capture = duplicates.capture;
  const steady = capture.ticks.filter((row) => row.phase == null || row.phase === 'steady');
  const firstSteadyTick = steady[0]?.tick ?? 0;
  const length = lengthTicks(sourceAnim);
  const searchMin = min ?? Math.min(-5, -Math.ceil(firstSteadyTick) - 40);
  const searchMax = max ?? 5;
  const target = -firstSteadyTick;
  const allSteady = new Set(steady);
  const mid = Math.ceil(steady.length / 2);
  const fitHalf = new Set(steady.slice(0, mid));
  const holdHalf = new Set(steady.slice(mid));
  if (setsOverlap(fitHalf, holdHalf)) throw new Error('held-out rows overlap the rows the offset was fit on');
  const fitOptions = { timeScale, rest, length, target, searchMin, searchMax, step };
  const fitted = fitSteady(signals, usable, capture, { ...fitOptions, include: allSteady });
  const scored = compareToSource(usable, capture, { timeScale, offsetTicks: fitted.offsetTicks, rest, include: allSteady });
  const worstSteady = worstSteadyOf(scored);
  if (worstSteady) worstSteady.sameRowsAsFit = setsOverlap(allSteady, allSteady);
  const heldFit = fitSteady(signals, usable, capture, { ...fitOptions, include: fitHalf });
  const heldScore = compareToSource(usable, capture, { timeScale, offsetTicks: heldFit.offsetTicks, rest, include: holdHalf });
  const heldWorst = worstSteadyOf(heldScore);
  const heldSharesFitRows = setsOverlap(fitHalf, holdHalf);
  if (heldWorst) heldWorst.sameRowsAsFit = heldSharesFitRows;
  return {
    label: 'fitted',
    offsetTicks: fitted.offsetTicks,
    meanR: fitted.meanR,
    firstSteadyTick,
    worstSteady,
    heldOut: {
      offsetTicks: heldFit.offsetTicks,
      meanR: heldFit.meanR,
      worstSteady: heldWorst,
      fitRows: fitHalf.size,
      scoreRows: holdHalf.size,
      sameRowsAsFit: heldSharesFitRows,
      disjoint: !heldSharesFitRows,
    },
    candidates: fitted.candidates,
    unmarkedFirstRow: flagged.unmarkedFirstRow,
    duplicateTicks: duplicates.duplicateTicks,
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
  const mean = result.meanR == null ? 'none' : result.meanR.toFixed(6);
  const worst = result.worstSteady;
  const worstText = worst
    ? `${worst.degrees.toFixed(3)} ${worst.channel.includes('rotation') ? 'deg' : 'units'} ${worst.channel} at tick ${worst.tick}`
    : 'none';
  console.log(`${clip}: offset ${result.offsetTicks}  meanR ${mean}  firstSteady ${result.firstSteadyTick}  fitted ${worstText} (same rows as the offset)`);
  const held = result.heldOut;
  const heldWorst = held?.worstSteady;
  const heldText = heldWorst
    ? `${heldWorst.degrees.toFixed(3)} ${heldWorst.channel.includes('rotation') ? 'deg' : 'units'} ${heldWorst.channel} at tick ${heldWorst.tick}`
    : 'none';
  console.log(`  held-out offset ${held?.offsetTicks}  worst ${heldText}  fitRows ${held?.fitRows}  scoreRows ${held?.scoreRows}  disjoint ${held?.disjoint}`);
  if (result.unmarkedFirstRow) console.log(`  flagged ${result.unmarkedFirstRow.reason} at tick ${result.unmarkedFirstRow.tick}`);
  if (result.duplicateTicks) console.log(`  duplicate ticks left out of the fit: ${result.duplicateTicks}`);
  for (const candidate of result.candidates) {
    const r = candidate.meanR == null ? 'none' : candidate.meanR.toFixed(6);
    console.log(`  candidate ${candidate.offsetTicks}  meanR ${r}${candidate.kept ? '  kept' : ''}`);
  }
  for (const line of result.unsupported) console.log(`  unsupported ${line}`);
  const table = boneTable(result.channels);
  for (const [bone, row] of Object.entries(table).sort((a, b) => b[1].steadyMax - a[1].steadyMax)) {
    const blend = row.firstBlend == null ? '' : `  firstBlend ${row.firstBlend.toFixed(3)}  blendMax ${row.blendMax.toFixed(3)}`;
    console.log(`  ${bone}  steady ${row.steadyMax.toFixed(3)}${blend}`);
  }
}
