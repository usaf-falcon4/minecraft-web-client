import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileMolang, compareToSource, fitOffset, keyframeReport, restRotations } from './compare.mjs';

test('evaluates the Molang subset with degree trig and anim_time', () => {
  const f = compileMolang('math.sin(query.anim_time*360)*50-60');
  assert.ok(Math.abs(f(0) - -60) < 1e-9);
  assert.ok(Math.abs(f(0.25) - -10) < 1e-6);
});

test('rejects Molang outside the supported subset', () => {
  assert.throws(() => compileMolang('query.owner_speed'), /unsupported/);
});

test('rest rotations are read from the geometry bones', () => {
  const geo = { 'minecraft:geometry': [{ bones: [{ name: 'leftArm', rotation: [0, 0, 62.5] }, { name: 'main' }] }] };
  assert.deepEqual(restRotations(geo), { leftArm: [0, 0, 62.5] });
});

test('a capture generated from the source expression with a known offset fits that offset', () => {
  const src = { bones: { b: { rotation: [0, 0, 'math.sin(query.anim_time*360)*10'] } } };
  const ticks = [];
  for (let i = 0; i < 200; i++) {
    const tick = i * 0.5;
    const deg = Math.sin(((tick - 2) / 20) * 360 * Math.PI / 180) * 10;
    ticks.push({ tick, bones: { b: [0, 0, deg * Math.PI / 180, 0, 0, 0, 1] } });
  }
  const cap = { clip: 'c', ticks };
  const fit = fitOffset(src, cap, { min: -4, max: 4, step: 0.1 });
  assert.ok(Math.abs(fit.offsetTicks - -2) < 0.11, `offset ${fit.offsetTicks}`);
  const r = compareToSource(src, cap, { offsetTicks: -2 });
  assert.ok(r['b.rotation[2]'].maxAbsError < 1e-3);
});

test('blend rows stay out of the steady max and the offset fit', () => {
  const src = { bones: { b: { rotation: [0, 0, 'math.sin(query.anim_time*360)*10'] } } };
  const ticks = [{ tick: 0, phase: 'blend', bones: { b: [0, 0, 2, 0, 0, 0, 1] } }];
  for (let i = 1; i < 200; i++) {
    const tick = i * 0.5;
    const deg = Math.sin(((tick - 2) / 20) * 360 * Math.PI / 180) * 10;
    ticks.push({ tick, phase: 'steady', bones: { b: [0, 0, deg * Math.PI / 180, 0, 0, 0, 1] } });
  }
  const cap = { clip: 'c', ticks };
  const fit = fitOffset(src, cap, { min: -4, max: 4, step: 0.1 });
  assert.ok(Math.abs(fit.offsetTicks - -2) < 0.11, `offset ${fit.offsetTicks}`);
  const r = compareToSource(src, cap, { offsetTicks: -2 });
  assert.ok(r['b.rotation[2]'].maxAbsError < 1e-3);
  assert.ok(r['b.rotation[2]'].firstBlend > 50);
  assert.equal(r['b.rotation[2]'].blendSamples, 1);
});

test('a vector channel with no keyframe times is reported as no keyframes', () => {
  const src = { bones: { leftear: { rotation: { vector: ['math.cos(query.anim_time*360)*20', '0', '0'] } } } };
  assert.equal(keyframeReport(src), 'no keyframes');
  const report = compareToSource(src, { ticks: [{ tick: 1, phase: 'steady', bones: { leftear: [0, 0, 0, 0, 0, 0, 1] } }] });
  assert.deepEqual(report, {});
});
