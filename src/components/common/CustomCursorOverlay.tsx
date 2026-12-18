import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ClickImpact,
  CursorSpark,
  createClickImpact,
  createSparkParticles,
  lerpReticle,
  stepCursorEffects
} from '../../utils/zzzCursorEngine.js';
import {
  ClickComboState,
  ComboTier,
  ConfettiPiece,
  INITIAL_CLICK_COMBO,
  advanceClickCombo,
  createConfettiBurst,
  stepConfettiParticles,
  subscribeCelebrationBurst
} from '../../utils/zzzMotionEngine.js';
import { initSoundUnlock, playUiSound } from '../../utils/soundEffects.js';
import { useTheme } from '../../context/ThemeContext.js';

const CURSOR_STORAGE_KEY = 'gi_vt_custom_cursor_enabled';

type CursorPrefListener = (enabled: boolean) => void;
const cursorListeners = new Set<CursorPrefListener>();

export function isCustomCursorEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = localStorage.getItem(CURSOR_STORAGE_KEY);
    if (saved === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setCustomCursorEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(CURSOR_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
  cursorListeners.forEach((listener) => {
    try {
      listener(enabled);
    } catch {
      // ignore
    }
  });
}

export function subscribeCustomCursorPreference(listener: CursorPrefListener): () => void {
  cursorListeners.add(listener);
  return () => {
    cursorListeners.delete(listener);
  };
}

const INTERACTIVE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  '[role="button"]',
  '[role="tab"]',
  '[role="menuitem"]',
  'select',
  'summary',
  '.cursor-pointer'
].join(', ');

const TEXT_INPUT_SELECTOR = [
  'input[type="text"]',
  'input[type="email"]',
  'input[type="password"]',
  'input[type="search"]',
  'input[type="number"]',
  'textarea',
  '[contenteditable="true"]'
].join(', ');

function isHoveringInteractive(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(INTERACTIVE_SELECTOR));
}

function isHoveringTextInput(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(TEXT_INPUT_SELECTOR));
}

function hasSilentAudioOptOut(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('[data-zzz-custom-sound="true"]'));
}

function drawChamferSquare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  chamferRatio = 0.28
) {
  const c = radius * chamferRatio;
  ctx.beginPath();
  ctx.moveTo(x - radius + c, y - radius);
  ctx.lineTo(x + radius - c, y - radius);
  ctx.lineTo(x + radius, y - radius + c);
  ctx.lineTo(x + radius, y + radius - c);
  ctx.lineTo(x + radius - c, y + radius);
  ctx.lineTo(x - radius + c, y + radius);
  ctx.lineTo(x - radius, y + radius - c);
  ctx.lineTo(x - radius, y - radius + c);
  ctx.closePath();
}

function drawCrossSlash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  arm: number,
  thickness: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-arm, 0);
    ctx.lineTo(0, -thickness);
    ctx.lineTo(arm, 0);
    ctx.lineTo(0, thickness);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hovering: boolean,
  pressed: boolean,
  angle: number,
  isDark: boolean
) {
  const baseRadius = hovering ? 13 : 17;
  const r = pressed ? baseRadius * 0.78 : baseRadius;
  const primary = hovering
    ? '#FF5A1F'
    : isDark
    ? '#D8FF00'
    : '#0E0E11';
  const secondary = hovering
    ? '#D8FF00'
    : '#FF5A1F';

  ctx.save();
  ctx.translate(x, y);

  ctx.save();
  ctx.rotate(angle);
  ctx.strokeStyle = primary;
  ctx.globalAlpha = hovering ? 0.92 : isDark ? 0.62 : 0.45;
  ctx.lineWidth = hovering ? 1.8 : 1.3;
  ctx.setLineDash(hovering ? [6, 3] : [4, 5]);
  drawChamferSquare(ctx, 0, 0, r, 0.34);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const b = hovering ? r + 3 : r + 5;
  const arm = hovering ? 5.5 : 3.5;
  ctx.strokeStyle = hovering ? secondary : primary;
  ctx.globalAlpha = hovering ? 0.95 : isDark ? 0.55 : 0.38;
  ctx.lineWidth = hovering ? 1.8 : 1.25;
  ctx.beginPath();
  ctx.moveTo(-b, -b + arm);
  ctx.lineTo(-b, -b);
  ctx.lineTo(-b + arm, -b);
  ctx.moveTo(b - arm, -b);
  ctx.lineTo(b, -b);
  ctx.lineTo(b, -b + arm);
  ctx.moveTo(b, b - arm);
  ctx.lineTo(b, b);
  ctx.lineTo(b - arm, b);
  ctx.moveTo(-b + arm, b);
  ctx.lineTo(-b, b);
  ctx.lineTo(-b, b - arm);
  ctx.stroke();

  ctx.restore();
}

interface ComboBadgePopup {
  id: number;
  x: number;
  y: number;
  label: string;
  tier: ComboTier;
}

/**
 * ZZZ Tactical Cursor, Combo Counter & Celebration Confetti Overlay:
 * - Sharp ZZZ tactical SVG arrow cursor + 60fps canvas reticle + spark trails
 * - 4-point cross-slash click impacts + rapid-click Combo Counter popups (CHAIN / HYPER / OVERDRIVE)
 * - Global geometric celebration confetti bursts triggered by saves, Bangboo Rally, and high combos
 * - Tactile low-latency Web Audio UI clicks on interactive elements
 */
const ZzzCursorCanvasOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [comboPopup, setComboPopup] = useState<ComboBadgePopup | null>(null);
  const comboTimerRef = useRef<number | null>(null);
  const comboSeqRef = useRef(1);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    initSoundUnlock();

    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    let enabled = !isCoarsePointer && isCustomCursorEnabled();

    const syncCursorClass = (active: boolean) => {
      document.documentElement.classList.toggle('vt-cursor-zzz', active);
    };
    syncCursorClass(enabled);

    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvasEl.width = Math.floor(window.innerWidth * dpr);
      canvasEl.height = Math.floor(window.innerHeight * dpr);
      canvasEl.style.width = `${window.innerWidth}px`;
      canvasEl.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();

    let pointerVisible = false;
    let pointerX = -100;
    let pointerY = -100;
    let reticleX = -100;
    let reticleY = -100;
    let lastSpawnX = -100;
    let lastSpawnY = -100;
    let hoveringInteractive = false;
    let hoveringText = false;
    let pointerPressed = false;
    let reticleAngle = 0;
    let rafId = 0;
    let lastTime = 0;

    let sparks: CursorSpark[] = [];
    let impacts: ClickImpact[] = [];
    let confetti: ConfettiPiece[] = [];
    let comboState: ClickComboState = INITIAL_CLICK_COMBO;

    const clearCanvas = () => {
      sparks = [];
      impacts = [];
      confetti = [];
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        clearCanvas();
        return;
      }

      const dt = lastTime ? Math.min(0.036, Math.max(0.004, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;

      const isDark = document.documentElement.classList.contains('dark');
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (enabled && pointerVisible) {
        const nextReticle = lerpReticle(
          { x: reticleX, y: reticleY },
          { x: pointerX, y: pointerY },
          hoveringInteractive ? 0.34 : 0.22
        );
        reticleX = nextReticle.x;
        reticleY = nextReticle.y;
        reticleAngle += dt * (hoveringInteractive ? 1.85 : 0.65);

        if (!hoveringText) {
          drawReticle(
            ctx,
            reticleX,
            reticleY,
            hoveringInteractive,
            pointerPressed,
            reticleAngle,
            isDark
          );
        }
      }

      const stepped = stepCursorEffects(sparks, impacts, dt);
      sparks = stepped.sparks;
      impacts = stepped.impacts;
      confetti = stepConfettiParticles(confetti, dt);

      // Render Click Impacts (Cross-Slash + Chamfered Shockwaves)
      for (const imp of impacts) {
        const p = imp.life / imp.maxLife;
        const easeOut = 1 - Math.pow(1 - p, 3);
        const alpha = Math.max(0, 1 - p * p);

        const primaryStroke = imp.interactive
          ? '#FF5A1F'
          : isDark
          ? '#D8FF00'
          : '#0E0E11';
        const accentStroke = imp.interactive ? '#D8FF00' : '#FF5A1F';

        ctx.save();
        ctx.translate(imp.x, imp.y);
        ctx.rotate(Math.PI / 4 + imp.rotation + easeOut * 0.28);
        const r1 = 6 + imp.maxRadius * easeOut;
        ctx.strokeStyle = primaryStroke;
        ctx.globalAlpha = alpha * 0.92;
        ctx.lineWidth = Math.max(1, 2.8 * (1 - p * 0.65));
        drawChamferSquare(ctx, 0, 0, r1, 0.26);
        ctx.stroke();

        if (p < 0.85) {
          ctx.rotate(-easeOut * 0.55);
          const r2 = 3 + imp.maxRadius * 0.68 * easeOut;
          ctx.strokeStyle = accentStroke;
          ctx.globalAlpha = alpha * 0.72;
          ctx.lineWidth = 1.4;
          drawChamferSquare(ctx, 0, 0, r2, 0.32);
          ctx.stroke();
        }
        ctx.restore();

        if (p < 0.65) {
          const slashProgress = p / 0.65;
          const slashAlpha = 1 - slashProgress;
          const arm = (imp.interactive ? 24 : 18) * (0.45 + 0.65 * Math.sin(slashProgress * Math.PI));
          const thickness = (imp.interactive ? 3.2 : 2.5) * (1 - slashProgress * 0.75);

          ctx.save();
          ctx.globalAlpha = slashAlpha * 0.95;
          ctx.fillStyle = primaryStroke;
          drawCrossSlash(ctx, imp.x, imp.y, arm, thickness, Math.PI / 4 + imp.rotation);

          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = slashAlpha * 0.85;
          drawCrossSlash(ctx, imp.x, imp.y, arm * 0.58, thickness * 0.52, Math.PI / 4 + imp.rotation);
          ctx.restore();
        }
      }

      // Render Cursor Sparks
      for (const s of sparks) {
        const p = s.life / s.maxLife;
        const alpha = (1 - p) * (1 - p);
        const sz = Math.max(0.8, s.size * (1 - p * 0.55));

        const fill =
          s.color === 'volt'
            ? isDark
              ? '#D8FF00'
              : '#0E0E11'
            : s.color === 'orange'
            ? '#FF5A1F'
            : isDark
            ? '#FFFFFF'
            : '#FF5A1F';

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = fill;

        if (s.shape === 'shard') {
          ctx.beginPath();
          ctx.moveTo(-sz * 1.9, 0);
          ctx.lineTo(0, -sz * 0.55);
          ctx.lineTo(sz * 1.9, 0);
          ctx.lineTo(0, sz * 0.55);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz, 0);
          ctx.lineTo(0, sz);
          ctx.lineTo(-sz, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Render Geometric ZZZ Celebration Confetti
      for (const c of confetti) {
        const p = c.life / c.maxLife;
        const alpha = p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1;

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = c.color;
        ctx.strokeStyle = '#0E0E11';
        ctx.lineWidth = 1;

        if (c.shape === 'diamond') {
          const r = c.width * 0.6;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r, 0);
          ctx.lineTo(0, r);
          ctx.lineTo(-r, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (c.shape === 'slash') {
          ctx.beginPath();
          ctx.moveTo(-c.width, -c.height * 0.5);
          ctx.lineTo(c.width * 0.6, -c.height * 0.5);
          ctx.lineTo(c.width, c.height * 0.5);
          ctx.lineTo(-c.width * 0.6, c.height * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillRect(-c.width / 2, -c.height / 2, c.width, c.height);
          ctx.strokeRect(-c.width / 2, -c.height / 2, c.width, c.height);
        }
        ctx.restore();
      }

      const activeEffects = sparks.length > 0 || impacts.length > 0 || confetti.length > 0;
      const settledReticle =
        !enabled ||
        !pointerVisible ||
        (Math.abs(reticleX - pointerX) < 0.35 && Math.abs(reticleY - pointerY) < 0.35 && hoveringText);

      if (!activeEffects && settledReticle) {
        rafId = 0;
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    const ensureRunning = () => {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const unsubCelebration = subscribeCelebrationBurst((evt) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const ox = evt.x ?? window.innerWidth - 180;
      const oy = evt.y ?? window.innerHeight - 90;
      const pieceCount = evt.count ?? 32;
      confetti = [...confetti.slice(-90), ...createConfettiBurst(ox, oy, pieceCount)];
      ensureRunning();
    });

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        pointerVisible = false;
        return;
      }
      if (!enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }

      hoveringInteractive = isHoveringInteractive(e.target);
      hoveringText = isHoveringTextInput(e.target);

      if (!pointerVisible) {
        pointerVisible = true;
        pointerX = e.clientX;
        pointerY = e.clientY;
        reticleX = e.clientX;
        reticleY = e.clientY;
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
        ensureRunning();
        return;
      }

      pointerX = e.clientX;
      pointerY = e.clientY;

      const dx = e.clientX - lastSpawnX;
      const dy = e.clientY - lastSpawnY;
      const dist = Math.hypot(dx, dy);

      if (dist >= 18) {
        const added = createSparkParticles(e.clientX, e.clientY, dx, dy, 'trail');
        sparks = [...sparks.slice(-46), ...added];
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
      }
      ensureRunning();
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;

      const interactive = isHoveringInteractive(e.target);
      const customSound = hasSilentAudioOptOut(e.target);

      // Tactile Web Audio UI feedback on interactive clicks
      if (interactive && !customSound) {
        playUiSound('click');
      }

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      // Advance rapid-click combo counter on interactive clicks
      if (interactive) {
        comboState = advanceClickCombo(comboState, Date.now(), 950);
        if (comboState.tier !== 'NONE') {
          const clampedX = Math.max(70, Math.min(window.innerWidth - 110, e.clientX + 18));
          const clampedY = Math.max(52, Math.min(window.innerHeight - 40, e.clientY - 26));
          const id = comboSeqRef.current++;
          setComboPopup({
            id,
            x: clampedX,
            y: clampedY,
            label: comboState.label,
            tier: comboState.tier
          });
          if (comboTimerRef.current !== null) {
            window.clearTimeout(comboTimerRef.current);
          }
          comboTimerRef.current = window.setTimeout(() => {
            setComboPopup((curr) => (curr?.id === id ? null : curr));
          }, 760);

          if (!customSound && comboState.count >= 3) {
            playUiSound('combo', { pitchBoost: 1 + Math.min(comboState.count, 10) * 0.07 });
          }

          if (comboState.count === 5 || comboState.count === 8 || comboState.count % 10 === 0) {
            confetti = [
              ...confetti.slice(-90),
              ...createConfettiBurst(e.clientX, e.clientY, comboState.count >= 8 ? 28 : 16)
            ];
            ensureRunning();
          }
        }
      }

      if (e.pointerType === 'touch' || !enabled) return;

      pointerPressed = true;
      pointerX = e.clientX;
      pointerY = e.clientY;

      impacts = [...impacts.slice(-8), createClickImpact(e.clientX, e.clientY, interactive)];
      const burst = createSparkParticles(
        e.clientX,
        e.clientY,
        0,
        0,
        interactive ? 'interactive-click' : 'click'
      );
      sparks = [...sparks.slice(-52), ...burst];
      ensureRunning();
    };

    const handlePointerUp = () => {
      pointerPressed = false;
    };

    const handlePointerLeave = () => {
      pointerVisible = false;
      pointerPressed = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', handlePointerLeave, { passive: true });
    window.addEventListener('resize', resizeCanvas, { passive: true });

    const unsubPref = subscribeCustomCursorPreference((next) => {
      enabled = !isCoarsePointer && next;
      syncCursorClass(enabled);
      if (!enabled) {
        pointerVisible = false;
      }
    });

    return () => {
      unsubPref();
      unsubCelebration();
      syncCursorClass(false);
      if (comboTimerRef.current !== null) {
        window.clearTimeout(comboTimerRef.current);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      document.documentElement.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('resize', resizeCanvas);
      clearCanvas();
    };
  }, []);

  if (typeof document === 'undefined') return null;

  const comboStyle =
    comboPopup?.tier === 'OVERDRIVE'
      ? 'bg-[#FF5A1F] text-[#0E0E11] border-[#0E0E11]'
      : comboPopup?.tier === 'HYPER'
      ? 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt border-[#0E0E11]'
      : 'bg-[#0E0E11] text-[#D8FF00] border-[#D8FF00]';

  return createPortal(
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[96] pointer-events-none overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="fixed inset-0 block" />

      {/* Rapid-Click ZZZ Combo Counter Popup */}
      <AnimatePresence>
        {comboPopup && (
          <motion.div
            key={comboPopup.id}
            data-testid="zzz-combo-badge"
            initial={{ opacity: 0, scale: 0.65, y: 10, rotate: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: -3 }}
            exit={{ opacity: 0, scale: 0.85, y: -14 }}
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
            style={{ left: `${comboPopup.x}px`, top: `${comboPopup.y}px` }}
            className={`fixed z-[97] -skew-x-12 px-2.5 py-1 border-2 shadow-[3px_3px_0_#000000] font-display text-[11px] font-black tracking-wider uppercase whitespace-nowrap ${comboStyle}`}
          >
            <span className="inline-block skew-x-12">{comboPopup.label}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};

export const CustomCursorOverlay: React.FC = () => {
  const { capabilities } = useTheme();

  useEffect(() => {
    if (!capabilities.enableZzzCursor && typeof document !== 'undefined') {
      document.documentElement.classList.remove('vt-cursor-zzz');
    }
  }, [capabilities.enableZzzCursor]);

  if (!capabilities.enableZzzCursor) return null;
  return <ZzzCursorCanvasOverlay />;
};
