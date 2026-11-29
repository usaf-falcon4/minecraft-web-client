import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCapture, toKeyframes } from './convert.mjs';

const header = '{"schema":"capture-v1","clip":"animation.test.clip"}';
const row = (tick, r) => JSON.stringify({ tick, bones: { head: [r, 0, 0, 1, 2, 3, 1] } });

test('converts radians to degrees and ticks to seconds', () => {
  const cap = parseCapture([header, row(0, Math.PI / 2), row(20, Math.PI)].join('\n'));
  const kf = toKeyframes(cap);
  const clip = kf.animations['animation.test.clip'];
  assert.equal(clip.animation_length, 1);
  assert.deepEqual(clip.bones.head.rotation['0'], [90, 0, 0]);
  assert.deepEqual(clip.bones.head.rotation['1'], [180, 0, 0]);
  assert.deepEqual(clip.bones.head.position['1'], [1, 2, 3]);
});

test('rejects a wrong schema, an empty file and a short bone array', () => {
  assert.throws(() => parseCapture('{"schema":"capture-v0","clip":"x"}\n'), /unsupported schema/);
  assert.throws(() => parseCapture(''), /empty/);
  assert.throws(() => parseCapture([header, '{"tick":0,"bones":{"head":[1,2]}}'].join('\n')), /7 values/);
});

test('rejects a missing tick', () => {
  assert.throws(() => parseCapture([header, '{"bones":{}}'].join('\n')), /tick missing/);
});
