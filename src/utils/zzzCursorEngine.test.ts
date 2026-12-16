import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lerpReticle,
  createSparkParticles,
  createClickImpact,
  stepCursorEffects
} from './zzzCursorEngine.ts';

test('lerpReticle smoothly interpolates and clamps factor', () => {
  const mid = lerpReticle({ x: 0, y: 10 }, { x: 100, y: 50 }, 0.25);
  assert.equal(mid.x, 25);
  assert.equal(mid.y, 20);

  const clamped = lerpReticle({ x: 10, y: 10 }, { x: 40, y: 80 }, 5);
  assert.deepEqual(clamped, { x: 40, y: 80 });
});

test('createSparkParticles spawns distinct counts for trail, click, and interactive-click', () => {
  const fixedRng = () => 0.5;
  const trail = createSparkParticles(100, 100, 12, 0, 'trail', fixedRng);
  const click = createSparkParticles(100, 100, 0, 0, 'click', fixedRng);
  const interactive = createSparkParticles(100, 100, 0, 0, 'interactive-click', fixedRng);

  assert.equal(trail.length, 2);
  assert.equal(click.length, 7);
  assert.equal(interactive.length, 10);
  assert.ok(interactive[0].size >= trail[0].size);
});

test('stepCursorEffects advances particles and expires completed impacts', () => {
  const fixedRng = () => 0.3;
  const sparks = createSparkParticles(50, 50, 10, 0, 'click', fixedRng);
  const impacts = [createClickImpact(50, 50, true, fixedRng)];

  const afterShort = stepCursorEffects(sparks, impacts, 0.04);
  assert.equal(afterShort.sparks.length, sparks.length);
  assert.equal(afterShort.impacts.length, 1);
  assert.ok(afterShort.impacts[0].life > 0);

  let curSparks = afterShort.sparks;
  let curImpacts = afterShort.impacts;
  for (let i = 0; i < 20; i++) {
    const res = stepCursorEffects(curSparks, curImpacts, 0.05);
    curSparks = res.sparks;
    curImpacts = res.impacts;
  }
  assert.equal(curSparks.length, 0);
  assert.equal(curImpacts.length, 0);
});
