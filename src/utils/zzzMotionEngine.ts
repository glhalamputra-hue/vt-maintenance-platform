// Pure math & physics helpers for ZZZ 3D card tilt, click combos, and celebration confetti.

export interface CardTiltResult {
  rotateX: number;
  rotateY: number;
  glareX: number; // 0..100 percentage
  glareY: number; // 0..100 percentage
}

/**
 * Computes subtle 3D perspective tilt angles and specular glare coordinates
 * from normalized pointer coordinates (relX, relY in [0..1]).
 */
export function computeCardTilt(
  relX: number,
  relY: number,
  maxDeg = 5.5
): CardTiltResult {
  const cx = Math.max(0, Math.min(1, relX));
  const cy = Math.max(0, Math.min(1, relY));
  const rotateY = Number(((cx - 0.5) * 2 * maxDeg).toFixed(2));
  const rotateX = Number(((0.5 - cy) * 2 * maxDeg).toFixed(2));
  return {
    rotateX,
    rotateY,
    glareX: Math.round(cx * 100),
    glareY: Math.round(cy * 100)
  };
}

export type ComboTier = 'NONE' | 'CHAIN' | 'HYPER' | 'OVERDRIVE';

export interface ClickComboState {
  count: number;
  lastClickAt: number;
  tier: ComboTier;
  label: string;
}

export const INITIAL_CLICK_COMBO: ClickComboState = {
  count: 0,
  lastClickAt: 0,
  tier: 'NONE',
  label: ''
};

export function resolveComboTier(count: number): { tier: ComboTier; label: string } {
  if (count >= 8) return { tier: 'OVERDRIVE', label: `${count}x OVERDRIVE!` };
  if (count >= 5) return { tier: 'HYPER', label: `${count}x HYPER!` };
  if (count >= 2) return { tier: 'CHAIN', label: `${count}x CHAIN` };
  return { tier: 'NONE', label: '' };
}

/**
 * Advances rapid-click combo state within `windowMs`. Resets to 1 when idle past window.
 */
export function advanceClickCombo(
  prev: ClickComboState,
  nowMs: number,
  windowMs = 950
): ClickComboState {
  const withinWindow = prev.lastClickAt > 0 && nowMs - prev.lastClickAt <= windowMs;
  const count = withinWindow ? Math.min(99, prev.count + 1) : 1;
  const { tier, label } = resolveComboTier(count);
  return {
    count,
    lastClickAt: nowMs,
    tier,
    label
  };
}

export interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  rotation: number;
  spin: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'rect' | 'diamond' | 'slash';
}

const CONFETTI_COLORS = ['#D8FF00', '#FF5A1F', '#22C55E', '#38BDF8', '#EC4899', '#F4F4F6'];

export function createConfettiBurst(
  originX: number,
  originY: number,
  count = 28,
  rng: () => number = Math.random
): ConfettiPiece[] {
  const out: ConfettiPiece[] = [];
  const safeCount = Math.max(4, Math.min(80, count));
  for (let i = 0; i < safeCount; i++) {
    const spread = -Math.PI * 0.9 + rng() * Math.PI * 0.8;
    const speed = 150 + rng() * 320;
    const shapes: ConfettiPiece['shape'][] = ['rect', 'diamond', 'slash'];
    out.push({
      x: originX + (rng() - 0.5) * 18,
      y: originY + (rng() - 0.5) * 12,
      vx: Math.cos(spread) * speed,
      vy: Math.sin(spread) * speed - 60,
      width: 5 + rng() * 6,
      height: 3 + rng() * 4,
      rotation: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 12,
      life: 0,
      maxLife: 0.95 + rng() * 0.55,
      color: CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)],
      shape: shapes[i % shapes.length]
    });
  }
  return out;
}

export function stepConfettiParticles(
  particles: ConfettiPiece[],
  dt: number
): ConfettiPiece[] {
  const safeDt = Math.min(0.05, Math.max(0, dt));
  const drag = Math.pow(0.28, safeDt);
  const gravity = 520;
  const next: ConfettiPiece[] = [];
  for (const p of particles) {
    const life = p.life + safeDt;
    if (life >= p.maxLife) continue;
    next.push({
      ...p,
      life,
      x: p.x + p.vx * safeDt,
      y: p.y + p.vy * safeDt,
      vx: p.vx * drag,
      vy: p.vy * drag + gravity * safeDt,
      rotation: p.rotation + p.spin * safeDt
    });
  }
  return next;
}

// Global Celebration Burst Event Bus (bridges Toast, Bangboo Rally, and Canvas FX)
export interface CelebrationBurstEvent {
  x?: number;
  y?: number;
  count?: number;
}

type CelebrationListener = (event: CelebrationBurstEvent) => void;
const celebrationListeners = new Set<CelebrationListener>();

export function triggerCelebrationBurst(event: CelebrationBurstEvent = {}): void {
  celebrationListeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // ignore
    }
  });
}

export function subscribeCelebrationBurst(listener: CelebrationListener): () => void {
  celebrationListeners.add(listener);
  return () => {
    celebrationListeners.delete(listener);
  };
}
