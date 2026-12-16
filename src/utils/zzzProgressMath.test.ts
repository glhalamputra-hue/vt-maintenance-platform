import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSegmentedRatio,
  computeSingleBarFill,
  computeTriSegmentProgress
} from './zzzProgressMath';

test('computeSegmentedRatio handles zero total cleanly', () => {
  const res = computeSegmentedRatio(0, 0, 0);
  assert.deepEqual(res, {
    openPct: 0,
    closePct: 0,
    showOpenLabel: false,
    showCloseLabel: false,
    isEmpty: true
  });
});

test('computeSegmentedRatio sums openPct and closePct to 100', () => {
  const res = computeSegmentedRatio(3, 7, 10);
  assert.equal(res.openPct, 30);
  assert.equal(res.closePct, 70);
  assert.equal(res.openPct + res.closePct, 100);
  assert.equal(res.showOpenLabel, true);
  assert.equal(res.showCloseLabel, true);
  assert.equal(res.isEmpty, false);
});

test('computeSegmentedRatio hides label when slice is under 18%', () => {
  const res = computeSegmentedRatio(2, 13, 15);
  assert.equal(res.openPct, 13);
  assert.equal(res.closePct, 87);
  assert.equal(res.showOpenLabel, false);
  assert.equal(res.showCloseLabel, true);
});

test('computeSingleBarFill clamps bounds and lights at least 1 segment for small positive values', () => {
  assert.deepEqual(computeSingleBarFill(0, 50, 12), {
    pct: 0,
    litSegments: 0,
    totalSegments: 12
  });

  const tiny = computeSingleBarFill(1, 100, 12);
  assert.equal(tiny.pct, 1);
  assert.equal(tiny.litSegments, 1);

  const over = computeSingleBarFill(150, 100, 12);
  assert.equal(over.pct, 100);
  assert.equal(over.litSegments, 12);
});

test('computeTriSegmentProgress splits approved, pending, and remaining cleanly within 100%', () => {
  const empty = computeTriSegmentProgress(0, 0, 0);
  assert.equal(empty.isEmpty, true);
  assert.equal(empty.remainingPct, 100);

  const split = computeTriSegmentProgress(40, 20, 100);
  assert.equal(split.approvedPct, 40);
  assert.equal(split.pendingPct, 20);
  assert.equal(split.remainingPct, 40);
  assert.equal(split.showApprovedLabel, true);
  assert.equal(split.showPendingLabel, true);

  const clamped = computeTriSegmentProgress(80, 50, 100);
  assert.equal(clamped.approvedPct, 80);
  assert.equal(clamped.pendingPct, 20);
  assert.equal(clamped.remainingPct, 0);
});
