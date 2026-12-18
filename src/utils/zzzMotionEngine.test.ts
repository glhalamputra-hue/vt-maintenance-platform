import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_CLICK_COMBO,
  advanceClickCombo,
  computeCardTilt,
  createConfettiBurst,
  stepConfettiParticles
} from './zzzMotionEngine.ts';

test('computeCardTilt clamps coordinates and returns centered zero tilt at midpoint', () => {
  const center = computeCardTilt(0.5, 0.5, 6);
  assert.equal(center.rotateX, 0);
  assert.equal(center.rotateY, 0);
  assert.equal(center.glareX, 50);
  assert.equal(center.glareY, 50);

  const corner = computeCardTilt(1.5, -0.2, 5);
  assert.equal(corner.rotateY, 5);
  assert.equal(corner.rotateX, 5);
  assert.equal(corner.glareX, 100);
  assert.equal(corner.glareY, 0);
});

test('advanceClickCombo escalates CHAIN -> HYPER -> OVERDRIVE and resets after timeout', () => {
  let state = INITIAL_CLICK_COMBO;
  state = advanceClickCombo(state, 1000, 900);
  assert.equal(state.count, 1);
  assert.equal(state.tier, 'NONE');

  state = advanceClickCombo(state, 1200, 900);
  assert.equal(state.count, 2);
  assert.equal(state.tier, 'CHAIN');
  assert.equal(state.label, '2x CHAIN');

  for (let i = 0; i < 3; i++) {
    state = advanceClickCombo(state, 1300 + i * 100, 900);
  }
  assert.equal(state.count, 5);
  assert.equal(state.tier, 'HYPER');

  for (let i = 0; i < 3; i++) {
    state = advanceClickCombo(state, 1700 + i * 100, 900);
  }
  assert.equal(state.count, 8);
  assert.equal(state.tier, 'OVERDRIVE');

  // After gap > 900ms, resets back to 1
  state = advanceClickCombo(state, 3500, 900);
  assert.equal(state.count, 1);
  assert.equal(state.tier, 'NONE');
});

test('createConfettiBurst spawns bounded particles that advance and expire cleanly', () => {
  const burst = createConfettiBurst(200, 300, 20, () => 0.4);
  assert.equal(burst.length, 20);
  const moved = stepConfettiParticles(burst, 0.04);
  assert.equal(moved.length, 20);
  assert.notEqual(moved[0].y, burst[0].y);

  // Step enough frames to expire all particles
  let cur = moved;
  for (let i = 0; i < 60; i++) {
    cur = stepConfettiParticles(cur, 0.05);
  }
  assert.equal(cur.length, 0);
});
