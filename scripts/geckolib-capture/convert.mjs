// capture-v1 (JSON lines from the geckolib-capture spike) -> GeckoLib-style keyframe JSON.
// Rotations are radians in the capture and degrees in GeckoLib keyframes; positions stay in model units.
const DEG = 180 / Math.PI;
const round = (v) => Math.round(v * 1e6) / 1e6;

export function parseCapture(text) {
  const lines = text.split('\n').filter((l) => l.trim() !== '');
  if (lines.length === 0) throw new Error('capture is empty');
  const header = JSON.parse(lines[0]);
  if (header.schema !== 'capture-v1') throw new Error(`unsupported schema ${header.schema}`);
  if (typeof header.clip !== 'string' || header.clip === '') throw new Error('header.clip missing');
  const ticks = lines.slice(1).map((l, i) => {
    const row = JSON.parse(l);
    if (typeof row.tick !== 'number' || !Number.isFinite(row.tick)) throw new Error(`line ${i + 2}: tick missing`);
    if (!row.bones || typeof row.bones !== 'object') throw new Error(`line ${i + 2}: bones missing`);
    for (const [name, v] of Object.entries(row.bones)) {
      if (!Array.isArray(v) || v.length !== 7) throw new Error(`line ${i + 2}: bone ${name} must have 7 values`);
    }
    return row;
  });
  return { clip: header.clip, ticks };
}

/** Builds keyframes keyed by seconds (tick / 20), one keyframe per captured tick. */
export function toKeyframes({ clip, ticks }) {
  const bones = {};
  for (const row of ticks) {
    const t = round(row.tick / 20);
    for (const [name, v] of Object.entries(row.bones)) {
      const bone = (bones[name] ??= { rotation: {}, position: {}, scale: {} });
      bone.rotation[t] = [round(v[0] * DEG), round(v[1] * DEG), round(v[2] * DEG)];
      bone.position[t] = [round(v[3]), round(v[4]), round(v[5])];
      bone.scale[t] = [round(v[6]), round(v[6]), round(v[6])];
    }
  }
  const last = ticks.length ? ticks[ticks.length - 1].tick / 20 : 0;
  return { format_version: '1.8.0', animations: { [clip]: { animation_length: round(last), loop: true, bones } } };
}
