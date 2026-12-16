export interface GlyphTransform {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  strength: number;
}

/**
 * Pure physics helper for magnetic letter repulsion.
 * Computes displacement vector pushing a glyph radially away from the pointer
 * within the given magnetic radius.
 */
export function calculateMagneticGlyphOffset(
  pointerX: number,
  pointerY: number,
  glyphCenterX: number,
  glyphCenterY: number,
  index: number,
  radius = 128,
  maxPush = 28
): GlyphTransform {
  const dx = glyphCenterX - pointerX;
  const dy = glyphCenterY - pointerY;
  const dist = Math.hypot(dx, dy);

  if (dist >= radius) {
    return { x: 0, y: 0, rotate: 0, scale: 1, strength: 0 };
  }

  // Smooth nonlinear falloff: strongest right near the pointer
  const normalized = 1 - dist / radius;
  const force = Math.pow(normalized, 1.55);

  // Deterministic angle fallback when pointer sits dead-center on a glyph
  const safeAngle = dist > 0.5 ? Math.atan2(dy, dx) : ((index % 2 === 0 ? -1 : 1) * Math.PI) / 2.6;

  // Add directional vertical scatter per glyph so adjacent repelled letters fan cleanly in 2D space
  const verticalBias = ((index % 3) - 1) * 7.5 * force;
  const push = force * maxPush;
  const x = Math.cos(safeAngle) * push * 0.88;
  const y = Math.sin(safeAngle) * push + verticalBias;

  // Kinetic ZZZ tilt proportional to horizontal dispersion
  const spinDir = index % 2 === 0 ? 1 : -1;
  const rotate = (x / maxPush) * 14 + spinDir * force * 6;
  const scale = 1 + force * 0.14;

  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    rotate: Number(rotate.toFixed(2)),
    scale: Number(scale.toFixed(3)),
    strength: Number(force.toFixed(3))
  };
}
