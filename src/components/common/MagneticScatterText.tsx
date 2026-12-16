import React, { useRef, useState, useEffect, useCallback } from 'react';
import { calculateMagneticGlyphOffset, type GlyphTransform } from '../../utils/magneticPhysics';

export { calculateMagneticGlyphOffset, type GlyphTransform };

interface MagneticScatterTextProps {
  text: string;
  as?: 'h1' | 'h2' | 'span' | 'div';
  className?: string;
  radius?: number;
  maxPush?: number;
}

export const MagneticScatterText: React.FC<MagneticScatterTextProps> = ({
  text,
  as: Tag = 'h1',
  className = '',
  radius = 132,
  maxPush = 30
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const glyphRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [transforms, setTransforms] = useState<GlyphTransform[]>(() =>
    text.split('').map(() => ({ x: 0, y: 0, rotate: 0, scale: 1, strength: 0 }))
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  useEffect(() => {
    setTransforms(text.split('').map(() => ({ x: 0, y: 0, rotate: 0, scale: 1, strength: 0 })));
  }, [text]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (reducedMotion || !containerRef.current) return;
      const containerRect = containerRef.current.getBoundingClientRect();
      const pointerX = e.clientX - containerRect.left;
      const pointerY = e.clientY - containerRect.top;

      const next = text.split('').map((char, idx) => {
        if (char === ' ') {
          return { x: 0, y: 0, rotate: 0, scale: 1, strength: 0 };
        }
        const el = glyphRefs.current[idx];
        if (!el) {
          return { x: 0, y: 0, rotate: 0, scale: 1, strength: 0 };
        }
        // offsetLeft / offsetTop ignore CSS transform, preventing pointer feedback jitter
        const centerX = el.offsetLeft + el.offsetWidth / 2;
        const centerY = el.offsetTop + el.offsetHeight / 2;
        return calculateMagneticGlyphOffset(
          pointerX,
          pointerY,
          centerX,
          centerY,
          idx,
          radius,
          maxPush
        );
      });

      setTransforms(next);
    },
    [reducedMotion, text, radius, maxPush]
  );

  const handleMouseLeave = useCallback(() => {
    setTransforms(text.split('').map(() => ({ x: 0, y: 0, rotate: 0, scale: 1, strength: 0 })));
  }, [text]);

  return (
    <Tag
      ref={containerRef as any}
      aria-label={text}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative inline-flex flex-wrap items-center justify-center select-none cursor-default px-4 py-2 -mx-4 -my-2 ${className}`}
    >
      {text.split('').map((char, idx) => {
        if (char === ' ') {
          return (
            <span key={`space-${idx}`} aria-hidden="true" className="inline-block w-[0.34em]">
              &nbsp;
            </span>
          );
        }

        const t = transforms[idx] || { x: 0, y: 0, rotate: 0, scale: 1, strength: 0 };
        const isActive = t.strength > 0.04;
        const accentClass =
          t.strength > 0.62
            ? 'text-[#FF5A1F]'
            : t.strength > 0.22
            ? 'text-[#D8FF00]'
            : '';

        return (
          <span
            key={`${char}-${idx}`}
            ref={(el) => {
              glyphRefs.current[idx] = el;
            }}
            aria-hidden="true"
            className={`inline-block will-change-transform ${accentClass}`}
            style={{
              transform: `translate3d(${t.x}px, ${t.y}px, 0) rotate(${t.rotate}deg) scale(${t.scale})`,
              transition: isActive
                ? 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1), color 120ms ease'
                : 'transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1), color 240ms ease',
              textShadow:
                t.strength > 0.25
                  ? '3px 3px 0px rgba(0, 0, 0, 0.85)'
                  : undefined
            }}
          >
            {char}
          </span>
        );
      })}
    </Tag>
  );
};
