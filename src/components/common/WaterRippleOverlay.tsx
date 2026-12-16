import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';

interface WaterRippleItem {
  id: number;
  x: number;
  y: number;
  seedAngle: number;
}

const INTERACTIVE_SELECTOR = [
  'button',
  'a',
  'input',
  'textarea',
  'select',
  'option',
  'label',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="option"]',
  '[contenteditable="true"]',
  '.cursor-pointer',
  '.table-row-hover',
  '.part-table-row-hover',
  '.category-table-row-hover',
  '.pm-table-row-hover'
].join(', ');

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;

  if (target.closest(INTERACTIVE_SELECTOR)) {
    return true;
  }

  // Check computed cursor up a couple levels so any custom clickable card/cell is skipped
  let node: Element | null = target;
  for (let depth = 0; depth < 3 && node; depth++) {
    const cursor = window.getComputedStyle(node).cursor;
    if (
      cursor === 'pointer' ||
      cursor.endsWith('pointer') ||
      cursor === 'grab' ||
      cursor === 'grabbing' ||
      cursor === 'move' ||
      cursor === 'col-resize' ||
      cursor === 'row-resize'
    ) {
      return true;
    }
    node = node.parentElement;
  }

  return false;
}

/**
 * Renders realistic concentric water-pebble ripples whenever the user clicks
 * on an empty, non-interactive area of the interface.
 */
export const WaterRippleOverlay: React.FC = () => {
  const [ripples, setRipples] = useState<WaterRippleItem[]>([]);
  const seqRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      // Only primary click / touch
      if (e.button !== 0) return;

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }

      if (isInteractiveTarget(e.target)) {
        return;
      }

      const id = seqRef.current++;
      const newRipple: WaterRippleItem = {
        id,
        x: e.clientX,
        y: e.clientY,
        seedAngle: (id * 47) % 360
      };

      setRipples((prev) => [...prev.slice(-8), newRipple]);

      const timeoutId = window.setTimeout(() => {
        timersRef.current.delete(id);
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 1300);

      timersRef.current.set(id, timeoutId);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      timersRef.current.forEach((tid) => window.clearTimeout(tid));
      timersRef.current.clear();
    };
  }, []);

  if (typeof document === 'undefined' || ripples.length === 0) {
    return null;
  }

  return createPortal(
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[95] pointer-events-none overflow-hidden select-none"
    >
      {ripples.map((r) => {
        // 4 tiny micro splash droplets fanning out from the stone impact point
        const droplets = [0, 88, 185, 275].map((offsetDeg, idx) => {
          const rad = ((r.seedAngle + offsetDeg) * Math.PI) / 180;
          const dist = idx % 2 === 0 ? 15 : 11;
          return {
            dx: `${Math.round(Math.cos(rad) * dist)}px`,
            dy: `${Math.round(Math.sin(rad) * dist - 4)}px`,
            size: idx % 2 === 0 ? 4 : 3
          };
        });

        return (
          <div
            key={r.id}
            style={{ left: `${r.x}px`, top: `${r.y}px` }}
            className="fixed"
          >
            {/* Central impact flash / water surface dimple */}
            <span
              className="vt-water-core absolute block w-6 h-6 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(216,255,0,0.34) 0%, rgba(255,90,31,0.16) 55%, rgba(216,255,0,0) 75%)'
              }}
            />

            {/* Wave 1: Primary crisp ripple */}
            <span
              className="vt-water-wave-1 absolute block w-[112px] h-[112px] rounded-full border-[1.8px] border-[#0E0E11]/55 dark:border-[#D8FF00]/75"
              style={{
                boxShadow: 'inset 0 0 10px rgba(216, 255, 0, 0.2)'
              }}
            />

            {/* Wave 2: Secondary concentric ripple */}
            <span
              className="vt-water-wave-2 absolute block w-[144px] h-[144px] rounded-full border-[1.3px] border-[#FF5A1F]/45 dark:border-[#FF5A1F]/55"
            />

            {/* Wave 3: Outer dissolving shimmer */}
            <span
              className="vt-water-wave-3 absolute block w-[172px] h-[172px] rounded-full border border-[#0E0E11]/25 dark:border-[#D8FF00]/30"
            />

            {/* Micro splash droplets */}
            {droplets.map((drop, i) => (
              <span
                key={i}
                className="vt-water-droplet absolute block rounded-full bg-[#FF5A1F]/80 dark:bg-[#D8FF00]/85"
                style={
                  {
                    width: `${drop.size}px`,
                    height: `${drop.size}px`,
                    '--drop-x': drop.dx,
                    '--drop-y': drop.dy
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        );
      })}
    </div>,
    document.body
  );
};
