import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialBangboos,
  stepBangbooPatrol,
  stepBangbooPatrolWithSnack,
  triggerBangbooReaction,
  triggerSquadBoost,
  triggerSquadRally
} from './bangbooPatrol.ts';

test('createInitialBangboos returns Eous, Safety, and Amillion inside bounds', () => {
  const roster = createInitialBangboos();
  assert.equal(roster.length, 3);
  assert.deepEqual(
    roster.map((b) => b.id),
    ['eous', 'safety', 'amillion']
  );
  for (const b of roster) {
    assert.ok(b.x >= 10 && b.x <= 90);
  }
});

test('stepBangbooPatrol moves agents and bounces direction cleanly at stage bounds', () => {
  const initial = createInitialBangboos();
  const nearRightEdge = initial.map((b) =>
    b.id === 'eous' ? { ...b, x: 89.5, dir: 1 as const, pauseTimer: 0 } : b
  );
  const next = stepBangbooPatrol(nearRightEdge, 0.08, { min: 10, max: 90 }, () => 0.5);
  const eous = next.find((b) => b.id === 'eous')!;
  assert.equal(eous.x, 90);
  assert.equal(eous.dir, -1);
  assert.ok(eous.pauseTimer > 0);
});

test('triggerBangbooReaction pauses horizontal movement during celebration and cycles quotes', () => {
  const initial = createInitialBangboos();
  const reacted = triggerBangbooReaction(initial, 'safety', 1.4);
  const safety = reacted.find((b) => b.id === 'safety')!;
  assert.equal(safety.reactTimer, 1.4);
  assert.equal(safety.reactionCount, 1);
  assert.ok(safety.activeQuote.length > 0);

  const afterStep = stepBangbooPatrol(reacted, 0.05);
  const safetyAfter = afterStep.find((b) => b.id === 'safety')!;
  assert.equal(safetyAfter.x, safety.x);
  assert.ok(safetyAfter.reactTimer < safety.reactTimer);

  const reactedAgain = triggerBangbooReaction(reacted, 'safety', 1.4);
  const safetySecond = reactedAgain.find((b) => b.id === 'safety')!;
  assert.notEqual(safetySecond.activeQuote, safety.activeQuote);
});

test('triggerSquadRally activates celebration on all 3 agents and triggerSquadBoost speeds movement', () => {
  const initial = createInitialBangboos();
  const rallied = triggerSquadRally(initial, 1.6);
  assert.ok(rallied.every((a) => a.reactTimer === 1.6 && a.reactionCount === 1));

  const boosted = triggerSquadBoost(initial, 3.0);
  const normalStep = stepBangbooPatrol(
    initial.map((a) => ({ ...a, pauseTimer: 0 })),
    0.05
  );
  const boostStep = stepBangbooPatrol(boosted, 0.05);
  const normalDx = Math.abs(normalStep[0].x - initial[0].x);
  const boostDx = Math.abs(boostStep[0].x - initial[0].x);
  assert.ok(boostDx > normalDx * 2);
});

test('stepBangbooPatrolWithSnack guides Bangboos toward snack and marks winner when reached', () => {
  const initial = createInitialBangboos();
  const result = stepBangbooPatrolWithSnack(initial, 54, 0.05);
  assert.equal(result.eatenBy, 'safety');
  const safety = result.agents.find((a) => a.id === 'safety')!;
  assert.ok(safety.reactTimer > 0);
});
