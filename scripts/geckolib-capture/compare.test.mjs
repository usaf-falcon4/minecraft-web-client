import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileMolang, compareRecording, compareToSource, fitOffset, keyframeReport, restRotations, sampleTimeline } from './compare.mjs';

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
  const fitted = compareRecording(src, { ticks: [{ tick: 1, phase: 'steady', bones: { leftear: [0, 0, 0, 0, 0, 0, 1] } }] });
  assert.equal(fitted.label, 'no keyframes');
  assert.equal(fitted.offsetTicks, null);
});

test('a timestamped channel is scored on the per-recording offset', () => {
  const src = { animation_length: 1, bones: { head: { position: { '0.0': { vector: [0, 0, 0] }, '1.0': { vector: [20, 0, 0] } } } } };
  const ticks = [];
  for (let i = 0; i < 40; i++) {
    const tick = 8 + i * 0.5;
    const age = ((tick - 8) % 20);
    const x = (age / 20) * 20;
    ticks.push({ tick, phase: 'steady', bones: { head: [0, 0, 0, x, 0, 0, 1] } });
  }
  const result = compareRecording(src, { ticks }, { min: -20, max: 0, step: 0.1 });
  assert.equal(result.label, 'fitted');
  assert.ok(Math.abs(result.offsetTicks - -8) < 0.05, `offset ${result.offsetTicks}`);
  assert.ok(result.worstSteady.degrees < 0.05, `worst ${result.worstSteady.degrees}`);
});

test('easeInQuad holds the start and reaches a quarter of the span at the midpoint', () => {
  const channel = { '0.0': { vector: [0, 0, 0] }, '1.0': { vector: [10, 0, 0], easing: 'easeInQuad' } };
  const mid = sampleTimeline(channel, 10);
  assert.ok(Math.abs(mid[0] - 2.5) < 1e-9, `mid ${mid[0]}`);
});

test('a looping clip reports every close offset and marks the one it kept', () => {
  const src = { bones: { b: { rotation: [0, 0, 'math.sin(query.anim_time*360)*10'] } } };
  const ticks = [];
  for (let i = 0; i < 80; i++) {
    const tick = 10 + i * 0.5;
    const deg = Math.sin(((tick - 10) / 20) * 360 * Math.PI / 180) * 10;
    ticks.push({ tick, phase: 'steady', bones: { b: [0, 0, deg * Math.PI / 180, 0, 0, 0, 1] } });
  }
  const result = compareRecording(src, { ticks }, { min: -40, max: 5, step: 0.1 });
  assert.equal(result.label, 'fitted');
  assert.ok(Math.abs(result.offsetTicks - -10) < 0.05, `offset ${result.offsetTicks}`);
  assert.ok(result.meanR > 0.99);
  assert.ok(result.worstSteady.degrees < 0.05);
  const kept = result.candidates.filter((candidate) => candidate.kept);
  assert.equal(kept.length, 1);
  assert.ok(Math.abs(kept[0].offsetTicks - result.offsetTicks) < 1e-9);
  assert.ok(result.candidates.some((candidate) => !candidate.kept && Math.abs(candidate.offsetTicks - -30) < 0.2));
});

test('a loop restart rebases the clock on the crossing sample', () => {
  const src = { animation_length: 1, bones: { h: { position: { '0.0': { vector: [0, 0, 0] }, '1.0': { vector: [10, 0, 0] } } } } };
  const ticks = [0, 10, 21, 31].map((tick) => ({
    tick,
    phase: 'steady',
    bones: { h: [0, 0, 0, tick === 0 || tick === 21 ? 0 : 5, 0, 0, 1] },
  }));
  const result = compareRecording(src, { ticks }, { min: -1, max: 1, step: 0.1 });
  assert.equal(result.label, 'fitted');
  assert.ok(result.worstSteady.degrees < 0.05, `worst ${result.worstSteady.degrees}`);
});

test('a tick that moves backwards is the same pose and stays out of the fit', () => {
  const src = { animation_length: 1, bones: { h: { position: { '0.0': { vector: [0, 0, 0] }, '1.0': { vector: [10, 0, 0] } } } } };
  const ticks = [];
  for (let i = 0; i < 10; i++) {
    const tick = 4 + i;
    const age = tick - 4;
    ticks.push({ tick, phase: 'steady', bones: { h: [0, 0, 0, (age / 20) * 10, 0, 0, 1] } });
    ticks.push({ tick: tick - 10, phase: 'steady', bones: { h: [0, 0, 0, (age / 20) * 10, 0, 0, 1] } });
  }
  const result = compareRecording(src, { ticks }, { min: -10, max: 0, step: 0.1 });
  assert.equal(result.duplicateTicks, 10);
  assert.ok(Math.abs(result.offsetTicks - -4) < 0.05, `offset ${result.offsetTicks}`);
  assert.ok(result.worstSteady.degrees < 0.05, `worst ${result.worstSteady.degrees}`);
});

test('a capture with no phase mark flags its first row as blend', () => {
  const src = { bones: { b: { rotation: [0, 0, 'math.sin(query.anim_time*360)*10'] } } };
  const ticks = [{ tick: 0.58, bones: { b: [0, 0, 2, 0, 0, 0, 1] } }];
  for (let i = 1; i < 80; i++) {
    const tick = i * 0.5;
    const deg = Math.sin(((tick - 2) / 20) * 360 * Math.PI / 180) * 10;
    ticks.push({ tick, bones: { b: [0, 0, deg * Math.PI / 180, 0, 0, 0, 1] } });
  }
  const result = compareRecording(src, { ticks }, { min: -6, max: 2, step: 0.1 });
  assert.equal(result.unmarkedFirstRow.tick, 0.58);
  assert.ok(Math.abs(result.offsetTicks - -2) < 0.05, `offset ${result.offsetTicks}`);
  assert.ok(result.worstSteady.degrees < 0.05, `worst ${result.worstSteady.degrees}`);
  assert.ok(result.channels['b.rotation[2]'].firstBlend > 50);
});

test('the held-out error is the second half, and the fitted error is the same rows as the offset', () => {
  const src = { animation_length: 5, bones: { h: { position: { '0.0': { vector: [0, 0, 0] }, '1.0': { vector: [20, 0, 0] } } } } };
  const ticks = [];
  for (let i = 0; i < 20; i++) {
    const tick = 4 + i * 0.5;
    const age = tick - 4;
    const x = i < 10 ? (age / 20) * 20 : 0;
    ticks.push({ tick, phase: 'steady', bones: { h: [0, 0, 0, x, 0, 0, 1] } });
  }
  const result = compareRecording(src, { ticks }, { min: -10, max: 0, step: 0.1 });
  assert.equal(result.worstSteady.sameRowsAsFit, true);
  assert.equal(result.heldOut.disjoint, true);
  assert.equal(result.heldOut.sameRowsAsFit, false);
  assert.equal(result.heldOut.fitRows, 10);
  assert.equal(result.heldOut.scoreRows, 10);
  assert.ok(result.heldOut.worstSteady.degrees > 1, `held-out ${result.heldOut.worstSteady.degrees}`);
  assert.ok(Math.abs(result.heldOut.offsetTicks - -4) < 0.05, `held-out offset ${result.heldOut.offsetTicks}`);
});
