export type SparkShape = 'diamond' | 'shard' | 'dot';

export interface CursorSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  life: number;
  maxLife: number;
  color: 'volt' | 'orange' | 'white';
  shape: SparkShape;
}

export interface ClickImpact {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  rotation: number;
  interactive: boolean;
}

export interface ReticlePoint {
  x: number;
  y: number;
}

export function lerpReticle(
  current: ReticlePoint,
  target: ReticlePoint,
  factor = 0.24
): ReticlePoint {
  const clamped = Math.max(0, Math.min(1, factor));
  return {
    x: current.x + (target.x - current.x) * clamped,
    y: current.y + (target.y - current.y) * clamped
  };
}

export function createSparkParticles(
  x: number,
  y: number,
  dx: number,
  dy: number,
  mode: 'trail' | 'click' | 'interactive-click',
  rng: () => number = Math.random
): CursorSpark[] {
  const count = mode === 'interactive-click' ? 10 : mode === 'click' ? 7 : 2;
  const out: CursorSpark[] = [];
  const baseAngle = Math.atan2(dy, dx) + Math.PI;

  for (let i = 0; i < count; i++) {
    const isBurst = mode !== 'trail';
    const angle = isBurst
      ? (Math.PI * 2 * i) / count + (rng() - 0.5) * 0.45
      : baseAngle + (rng() - 0.5) * 1.1;

    const speed =
      mode === 'interactive-click'
        ? 110 + rng() * 145
        : mode === 'click'
        ? 75 + rng() * 105
        : 18 + rng() * 34;

    const roll = rng();
    const color: CursorSpark['color'] =
      mode === 'interactive-click'
        ? roll < 0.45
          ? 'orange'
          : roll < 0.85
          ? 'volt'
          : 'white'
        : roll < 0.58
        ? 'volt'
        : roll < 0.9
        ? 'orange'
        : 'white';

    const shape: SparkShape =
      isBurst ? (i % 2 === 0 ? 'shard' : 'diamond') : roll > 0.45 ? 'diamond' : 'shard';

    out.push({
      x: x + (rng() - 0.5) * (isBurst ? 5 : 4),
      y: y + (rng() - 0.5) * (isBurst ? 5 : 4),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: isBurst ? 3.2 + rng() * 3.4 : 2.1 + rng() * 2.1,
      angle,
      spin: (rng() - 0.5) * 9,
      life: 0,
      maxLife: isBurst ? 0.34 + rng() * 0.16 : 0.28 + rng() * 0.14,
      color,
      shape
    });
  }

  return out;
}

export function createClickImpact(
  x: number,
  y: number,
  interactive: boolean,
  rng: () => number = Math.random
): ClickImpact {
  return {
    x,
    y,
    life: 0,
    maxLife: interactive ? 0.38 : 0.31,
    maxRadius: interactive ? 38 : 28,
    rotation: (rng() - 0.5) * 0.32,
    interactive
  };
}

export function stepCursorEffects(
  sparks: CursorSpark[],
  impacts: ClickImpact[],
  dt: number
): { sparks: CursorSpark[]; impacts: ClickImpact[] } {
  const safeDt = Math.min(0.05, Math.max(0, dt));
  const drag = Math.pow(0.05, safeDt);

  const nextSparks: CursorSpark[] = [];
  for (const s of sparks) {
    const life = s.life + safeDt;
    if (life >= s.maxLife) continue;
    nextSparks.push({
      ...s,
      life,
      x: s.x + s.vx * safeDt,
      y: s.y + s.vy * safeDt,
      vx: s.vx * drag,
      vy: s.vy * drag + 22 * safeDt,
      angle: s.angle + s.spin * safeDt
    });
  }

  const nextImpacts: ClickImpact[] = [];
  for (const imp of impacts) {
    const life = imp.life + safeDt;
    if (life >= imp.maxLife) continue;
    nextImpacts.push({
      ...imp,
      life
    });
  }

  return { sparks: nextSparks, impacts: nextImpacts };
}
