import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleClip } from './sample.mjs';

test('samples a constant rotation with the axis sign and rest pose applied', () => {
  const geo = { 'minecraft:geometry': [{ bones: [{ name: 'arm', rotation: [0, 0, 10] }] }] };
  const animation = { animations: { c: { bones: { arm: { rotation: [30, 0, 0] } } } } };
  const rows = sampleClip({ geo, animation, clip: 'c', maxTick: 2 });
  // X is negated: -(30 + 0) deg
  assert.ok(Math.abs(rows[0].bones.arm[0] - (-30 * Math.PI / 180)) < 1e-12);
  assert.ok(Math.abs(rows[0].bones.arm[2] - (10 * Math.PI / 180)) < 1e-12);
});

test('throws for an unknown clip', () => {
  assert.throws(() => sampleClip({ geo: { 'minecraft:geometry': [{ bones: [] }] }, animation: { animations: {} }, clip: 'missing', maxTick: 1 }), /not in animation/);
});
