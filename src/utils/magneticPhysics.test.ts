import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMagneticGlyphOffset } from './magneticPhysics';

test('returns zero transform when pointer is outside magnetic radius', () => {
  const res = calculateMagneticGlyphOffset(0, 0, 200, 0, 0, 120, 28);
  assert.deepEqual(res, { x: 0, y: 0, rotate: 0, scale: 1, strength: 0 });
});

test('repels glyph radially away from pointer when inside radius', () => {
  // Pointer is to the left of glyph (pointerX=80, glyphX=120) -> should push right (+x)
  const rightPush = calculateMagneticGlyphOffset(80, 50, 120, 50, 1, 120, 30);
  assert.ok(rightPush.x > 0, `expected positive x push, got ${rightPush.x}`);
  assert.ok(rightPush.strength > 0 && rightPush.strength < 1);
  assert.ok(rightPush.scale > 1);

  // Pointer is to the right of glyph (pointerX=160, glyphX=120) -> should push left (-x)
  const leftPush = calculateMagneticGlyphOffset(160, 50, 120, 50, 1, 120, 30);
  assert.ok(leftPush.x < 0, `expected negative x push, got ${leftPush.x}`);
});

test('stronger repulsion when pointer is closer to glyph', () => {
  const near = calculateMagneticGlyphOffset(100, 50, 115, 50, 2, 130, 30);
  const far = calculateMagneticGlyphOffset(40, 50, 115, 50, 2, 130, 30);
  assert.ok(near.strength > far.strength);
  assert.ok(Math.abs(near.x) > Math.abs(far.x));
});

test('handles dead-center pointer deterministically without NaN', () => {
  const evenGlyph = calculateMagneticGlyphOffset(100, 100, 100, 100, 0, 120, 28);
  const oddGlyph = calculateMagneticGlyphOffset(100, 100, 100, 100, 1, 120, 28);
  assert.equal(Number.isNaN(evenGlyph.x), false);
  assert.equal(Number.isNaN(evenGlyph.y), false);
  assert.equal(evenGlyph.strength, 1);
  assert.equal(oddGlyph.strength, 1);
  // Even and odd indices scatter in opposite vertical directions at dead-center
  assert.ok(evenGlyph.y < 0);
  assert.ok(oddGlyph.y > 0);
});
