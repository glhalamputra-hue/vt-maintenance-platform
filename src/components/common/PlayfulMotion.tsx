import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { playUiSound } from '../../utils/soundEffects.js';

export const SPRING_BOUNCY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 22,
  mass: 0.7
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 28,
  mass: 0.6
};

export const SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 26
};

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  format?: (val: number) => string;
  suffix?: string;
  prefix?: string;
  className?: string;
}

/**
 * Smoothly rolls/counts numeric KPI values when data loads or filters change.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 560,
  format = (n) => Math.round(n).toLocaleString('en-US'),
  suffix = '',
  prefix = '',
  className = ''
}) => {
  const [display, setDisplay] = useState<number>(value);
  const [popKey, setPopKey] = useState<number>(0);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const startVal = prevValueRef.current;
    const endVal = value;
    prevValueRef.current = endVal;

    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    setPopKey((k) => k + 1);

    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(endVal);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Smooth cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(startVal + (endVal - startVal) * eased);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(endVal);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);

  return (
    <span
      key={popKey > 0 ? `num-${popKey}` : undefined}
      className={`tabular-nums inline-block ${popKey > 0 ? 'zzz-number-pop' : ''} ${className}`}
    >
      {prefix}
      {format(display)}
      {suffix}
    </span>
  );
};

interface InteractiveSpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  delay?: number;
  primary?: boolean;
  interactive?: boolean;
}

/**
 * Interactive KPI / metric card with mouse-tracking radial spotlight glow,
 * playful spring hover elevation, and tactile click squash (zero blur at rest).
 */
export const InteractiveSpotlightCard: React.FC<InteractiveSpotlightCardProps> = ({
  children,
  delay = 0,
  primary = false,
  interactive = true,
  className = '',
  onMouseMove,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  title,
  ...rest
}) => {
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    onMouseMove?.(e);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.965 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...SPRING_BOUNCY, delay }}
      whileHover={interactive ? { y: -4, scale: 1.012 } : { y: -2 }}
      whileTap={interactive ? { scale: 0.975 } : undefined}
      onMouseMove={handleMouseMove}
      onClick={onClick}
      onKeyDown={onKeyDown}
      role={role}
      tabIndex={tabIndex}
      title={title}
      className={`vt-spotlight-card ${primary ? 'vt-spotlight-card-primary' : ''} ${className}`}
      {...(rest as any)}
    >
      {children}
    </motion.div>
  );
};

interface SlidingTabOption<T extends string> {
  id: T;
  label: React.ReactNode;
  activeBgClass?: string;
}

interface SlidingTabGroupProps<T extends string> {
  layoutId: string;
  options: Array<SlidingTabOption<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: 'pill' | 'segmented';
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Animated tab / period selector with spring layoutId sliding indicator.
 */
export function SlidingTabGroup<T extends string>({
  layoutId,
  options,
  value,
  onChange,
  variant = 'pill',
  size = 'md',
  className = ''
}: SlidingTabGroupProps<T>) {
  const handleSelect = (id: T) => {
    if (id !== value) {
      playUiSound('tab');
    }
    onChange(id);
  };

  if (variant === 'segmented') {
    return (
      <div
        className={`zzz-chamfer-sm inline-flex items-center gap-0.5 bg-[#F8FAFC] dark:bg-[#111116] p-0.5 border border-[#E2E8F0] dark:border-[#2C2C38] ${className}`}
      >
        {options.map((opt) => {
          const isActive = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-zzz-custom-sound="true"
              onClick={() => handleSelect(opt.id)}
              className={`zzz-chamfer-sm relative ${
                size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'h-7 px-3 text-xs'
              } font-display font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'text-[#0E0E11] zzz-ink-on-volt'
                  : 'text-[#64748B] dark:text-[#9A9AA8] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  transition={SPRING_BOUNCY}
                  className={`zzz-chamfer-sm absolute inset-0 pointer-events-none ${
                    opt.activeBgClass || 'bg-[#FF5A1F]'
                  }`}
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {options.map((opt) => {
        const isActive = value === opt.id;
        return (
          <motion.button
            key={opt.id}
            type="button"
            data-zzz-custom-sound="true"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => handleSelect(opt.id)}
            className={`zzz-chamfer-sm relative ${
              size === 'sm' ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-xs'
            } font-display font-bold uppercase tracking-wider border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isActive
                ? 'text-[#0E0E11] zzz-ink-on-volt border-[#D8FF00]'
                : 'bg-white dark:bg-[#1C1C24] text-[#0F172A] dark:text-[#C4C4D0] border-[#E2E8F0] dark:border-[#2E2E3A] hover:border-[#D8FF00]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_BOUNCY}
                className={`zzz-chamfer-sm absolute inset-0 pointer-events-none ${
                  opt.activeBgClass || 'bg-[#D8FF00]'
                }`}
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

interface ElevatorLoaderProps {
  label?: string;
  compact?: boolean;
}

/**
 * Cute domain-native animated elevator cab loader for Vertical Transportation views.
 */
export const ElevatorLoader: React.FC<ElevatorLoaderProps> = ({
  label = 'Memuat data...',
  compact = false
}) => {
  return (
    <div className={`flex flex-col items-center justify-center ${compact ? 'gap-2 py-6' : 'gap-3.5 py-10'}`}>
      <div className="relative flex items-center justify-center">
        {/* Mini Elevator Shaft */}
        <div
          className={`relative rounded-[14px] border-2 border-[#0F766E]/35 dark:border-[#5B9BF0]/40 bg-[#F0FDFA]/70 dark:bg-[#162A40] overflow-hidden flex items-center justify-center shadow-xs ${
            compact ? 'w-11 h-14' : 'w-14 h-18'
          }`}
        >
          {/* Shaft Guide Rails */}
          <div className="absolute inset-y-1.5 left-2 w-[1.5px] bg-[#0F766E]/20 dark:bg-[#91BDF2]/20 rounded-full" />
          <div className="absolute inset-y-1.5 right-2 w-[1.5px] bg-[#0F766E]/20 dark:bg-[#91BDF2]/20 rounded-full" />

          {/* Moving Cute Elevator Cab */}
          <motion.div
            animate={{
              y: compact ? [10, -10, -10, 10] : [14, -14, -14, 14],
              scaleY: [0.95, 1.04, 1, 0.95]
            }}
            transition={{
              duration: 1.7,
              repeat: Infinity,
              ease: 'easeInOut'
            }}
            className={`relative z-10 rounded-[7px] bg-[#0F766E] dark:bg-[#0D9488] shadow-sm flex flex-col items-center justify-center ${
              compact ? 'w-7 h-7' : 'w-9 h-9'
            }`}
          >
            {/* Little Up/Down indicator LED */}
            <motion.div
              animate={{ opacity: [0.45, 1, 0.45] }}
              transition={{ duration: 0.85, repeat: Infinity }}
              className="w-2.5 h-1 rounded-full bg-[#91BDF2] mb-1"
            />
            {/* Sliding doors */}
            <div className="flex gap-[2px]">
              <div className={`${compact ? 'w-2 h-3' : 'w-2.5 h-4'} rounded-[2px] bg-white/90`} />
              <div className={`${compact ? 'w-2 h-3' : 'w-2.5 h-4'} rounded-[2px] bg-white/90`} />
            </div>
          </motion.div>
        </div>

        {/* Little bouncing directional chevrons next to shaft */}
        <motion.div
          animate={{ y: [-3, 3, -3] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
          className="ml-2 flex flex-col gap-0.5 text-[#0D9488]"
          aria-hidden="true"
        >
          <span className="text-[10px] leading-none font-bold">▲</span>
          <span className="text-[10px] leading-none font-bold opacity-55">▼</span>
        </motion.div>
      </div>

      {label && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-[#9FB9D3]">
          <span>{label}</span>
          <span className="inline-flex gap-0.5" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={{ y: [0, -3.5, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.14 }}
                className="w-1 h-1 rounded-full bg-[#0D9488] inline-block"
              />
            ))}
          </span>
        </div>
      )}
    </div>
  );
};
