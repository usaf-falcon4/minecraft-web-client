#!/usr/bin/env node
// Expected GeckoLib bone values per tick for one clip, from the geometry and animation JSON alone.
// Usage: node sample.mjs <geo.json> <animation.json> <clip> <maxTick> [--offset=-1.8] > out.jsonl
// Output lines follow capture-v1 rows: {tick, bones: {name: [rx, ry, rz, px, py, pz, sx]}} in captured units.
import fs from 'node:fs';
import { compileMolang, AXIS_SIGN, restRotations } from './compare.mjs';

export function sampleClip({ geo, animation, clip, maxTick, offsetTicks = 0, step = 1 }) {
  const anim = animation.animations?.[clip];
  if (!anim) throw new Error(`clip ${clip} not in animation file`);
  const rest = restRotations(geo);
  const compiled = {};
  for (const [bone, src] of Object.entries(anim.bones ?? {})) {
    compiled[bone] = {
      rotation: Array.isArray(src.rotation) ? src.rotation.map((v) => compileMolang(v)) : null,
      position: Array.isArray(src.position) ? src.position.map((v) => compileMolang(v)) : null,
    };
  }
  const rows = [];
  for (let tick = 0; tick <= maxTick; tick += step) {
    const t = (tick + offsetTicks) / 20; // anim_time is seconds
    const bones = {};
    for (const [bone, c] of Object.entries(compiled)) {
      const restR = rest[bone] ?? [0, 0, 0];
      const rot = [0, 1, 2].map((i) => {
        const v = c.rotation ? c.rotation[i](t) : 0;
        return AXIS_SIGN[i] * (v + restR[i]) * (Math.PI / 180); // captured units are radians
      });
      const pos = [0, 1, 2].map((i) => (c.position ? c.position[i](t) : 0));
      bones[bone] = [...rot, ...pos, 1];
    }
    rows.push({ tick, bones });
  }
  return rows;
}

if (process.argv[1] && process.argv[1].endsWith('sample.mjs')) {
  const [geoPath, animPath, clip, maxTick, ...flags] = process.argv.slice(2);
  if (!animPath || !clip || !maxTick) {
    console.error('usage: sample.mjs <geo.json> <animation.json> <clip> <maxTick> [--offset=N]');
    process.exit(2);
  }
  const offsetArg = flags.find((f) => f.startsWith('--offset='));
  const offsetTicks = offsetArg ? Number(offsetArg.split('=')[1]) : 0;
  const rows = sampleClip({
    geo: JSON.parse(fs.readFileSync(geoPath, 'utf8')),
    animation: JSON.parse(fs.readFileSync(animPath, 'utf8')),
    clip,
    maxTick: Number(maxTick),
    offsetTicks,
  });
  process.stdout.write(JSON.stringify({ schema: 'capture-v1', clip, note: 'expected values from sample.mjs' }) + '\n');
  for (const r of rows) process.stdout.write(JSON.stringify(r) + '\n');
}
