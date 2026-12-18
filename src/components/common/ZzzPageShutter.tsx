import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { playUiSound } from '../../utils/soundEffects.js';
import { useTheme } from '../../context/ThemeContext.js';

interface ZzzPageShutterProps {
  transitionKey: string;
  label?: string;
}

const ZzzPageShutterInner: React.FC<ZzzPageShutterProps> = ({
  transitionKey,
  label
}) => {
  const prevKeyRef = useRef<string>(transitionKey);
  const [pulse, setPulse] = useState<{ id: number; label?: string } | null>(null);
  const seqRef = useRef(1);

  useEffect(() => {
    if (prevKeyRef.current === transitionKey) return;
    prevKeyRef.current = transitionKey;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    playUiSound('shutter');
    const id = seqRef.current++;
    setPulse({ id, label });

    const timer = window.setTimeout(() => {
      setPulse((curr) => (curr?.id === id ? null : curr));
    }, 340);

    return () => window.clearTimeout(timer);
  }, [transitionKey, label]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[94] pointer-events-none overflow-hidden select-none"
    >
      <AnimatePresence>
        {pulse && (
          <motion.div
            key={pulse.id}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="absolute inset-0"
          >
            {/* Primary Volt Lime Diagonal Wipe Blade */}
            <motion.div
              initial={{ x: '-125%', skewX: -18 }}
              animate={{ x: '135%', skewX: -18 }}
              transition={{ duration: 0.31, ease: [0.22, 1, 0.36, 1] }}
              className="absolute -inset-y-12 w-[32vw] min-w-[200px] bg-[#D8FF00]/85 border-x-4 border-[#0E0E11] shadow-[8px_0_0_#0E0E11]"
            />

            {/* Secondary Safety Orange Trailing Blade */}
            <motion.div
              initial={{ x: '-145%', skewX: -18 }}
              animate={{ x: '145%', skewX: -18 }}
              transition={{ duration: 0.33, delay: 0.035, ease: [0.22, 1, 0.36, 1] }}
              className="absolute -inset-y-12 w-[10vw] min-w-[70px] bg-[#FF5A1F]/90 border-r-2 border-[#0E0E11]"
            />

            {/* Quick Flash Module Stamp */}
            {pulse.label && (
              <motion.div
                initial={{ opacity: 0, x: -24, skewX: -12 }}
                animate={{ opacity: [0, 1, 0], x: [-24, 0, 28], skewX: -12 }}
                transition={{ duration: 0.29, ease: 'easeOut' }}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-5 py-2 bg-[#0E0E11] border-2 border-[#D8FF00] shadow-[5px_5px_0_#000000]"
              >
                <span className="block skew-x-12 font-display text-sm sm:text-base font-black tracking-[0.14em] uppercase text-[#D8FF00] whitespace-nowrap">
                  {pulse.label}
                </span>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};

/**
 * High-speed ZZZ Diagonal Wipe / Shutter transition overlay.
 * Automatically disabled in Professional skin so page switches stay calm and smooth.
 */
export const ZzzPageShutter: React.FC<ZzzPageShutterProps> = (props) => {
  const { capabilities } = useTheme();
  if (!capabilities.enablePageShutter) return null;
  return <ZzzPageShutterInner {...props} />;
};
