import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileMolang, compareToSource, fitOffset, restRotations } from './compare.mjs';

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
