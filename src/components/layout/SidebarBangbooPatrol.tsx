import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BangbooAgentState,
  BangbooId,
  createInitialBangboos,
  stepBangbooPatrolWithSnack,
  subscribeBangbooCommands,
  triggerBangbooReaction,
  triggerSquadBoost,
  triggerSquadRally
} from '../../utils/bangbooPatrol.js';
import { playUiSound } from '../../utils/soundEffects.js';
import { triggerCelebrationBurst } from '../../utils/zzzMotionEngine.js';

interface SidebarBangbooPatrolProps {
  collapsed?: boolean;
}

const EousSprite: React.FC<{ excited: boolean; walkPhase: number; dir?: 1 | -1 }> = ({
  excited,
  walkPhase,
  dir = 1
}) => {
  const earSwing = excited ? 14 : Math.sin(walkPhase) * 6;
  const footL = excited ? -2 : Math.sin(walkPhase) * 2.2;
  const footR = excited ? -2 : -Math.sin(walkPhase) * 2.2;

  return (
    <svg
      width="46"
      height="56"
      viewBox="0 0 64 76"
      fill="none"
      className="overflow-visible select-none drop-shadow-[0_3px_0_rgba(0,0,0,0.75)]"
      aria-hidden="true"
    >
      {/* Left Floppy Ear */}
      <g transform={`rotate(${-10 - earSwing} 21 20)`}>
        <path
          d="M22 22C16 14 10 4 15 2C20 0 26 10 27 21Z"
          fill="#1B1C23"
          stroke="#0E0E11"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M16.8 6.5C18.5 7 21.5 12 22.8 18.2" stroke="#D8FF00" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Right Floppy Ear */}
      <g transform={`rotate(${10 + earSwing} 43 20)`}>
        <path
          d="M42 22C48 14 54 4 49 2C44 0 38 10 37 21Z"
          fill="#1B1C23"
          stroke="#0E0E11"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M47.2 6.5C45.5 7 42.5 12 41.2 18.2" stroke="#D8FF00" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Feet */}
      <ellipse cx="24" cy={68 + footL} rx="5.5" ry="4" fill="#1B1C23" stroke="#0E0E11" strokeWidth="2" />
      <ellipse cx="40" cy={68 + footR} rx="5.5" ry="4" fill="#1B1C23" stroke="#0E0E11" strokeWidth="2" />

      {/* Stubby Arms */}
      <path
        d={excited ? 'M14 45L7 33' : 'M15 47L10 55'}
        stroke="#1B1C23"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d={excited ? 'M50 45L57 33' : 'M49 47L54 55'}
        stroke="#1B1C23"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Capsule Body & Hood */}
      <rect
        x="14"
        y="19"
        width="36"
        height="48"
        rx="18"
        fill="#1F2029"
        stroke="#0E0E11"
        strokeWidth="2.5"
      />

      {/* Cream Belly Plate */}
      <path
        d="M19 46C19 42 45 42 45 46V56C45 62 39 65 32 65C25 65 19 62 19 56V46Z"
        fill="#F1F0E8"
      />

      {/* Iconic "01" Badge (counter-flipped when walking left so it never mirrors to "10") */}
      <text
        x="32"
        y="58.5"
        textAnchor="middle"
        fill="#0E0E11"
        fontSize="10.5"
        fontWeight="900"
        fontFamily="monospace"
        transform={dir === -1 ? 'translate(64, 0) scale(-1, 1)' : undefined}
      >
        01
      </text>

      {/* Signature Green/Volt Phaethon Scarf */}
      <path
        d="M16 42C22 46 42 46 48 42L47 47.5C40 50.5 24 50.5 17 47.5L16 42Z"
        fill="#22C55E"
        stroke="#0E0E11"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M41 45L49 53L43 55L38 47Z"
        fill="#D8FF00"
        stroke="#0E0E11"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Face Monitor Visor */}
      <rect
        x="19"
        y="24"
        width="26"
        height="17"
        rx="8.5"
        fill="#0A0B0F"
        stroke="#363846"
        strokeWidth="1.6"
      />

      {/* Expressive LED Eyes */}
      {excited ? (
        <>
          <path d="M23.5 34L27 29.5L30.5 34" stroke="#D8FF00" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M33.5 34L37 29.5L40.5 34" stroke="#D8FF00" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <ellipse cx="27" cy="32.5" rx="2.4" ry="3.2" fill="#D8FF00" />
          <ellipse cx="37" cy="32.5" rx="2.4" ry="3.2" fill="#D8FF00" />
          <circle cx="27.8" cy="31.2" r="0.8" fill="#FFFFFF" />
          <circle cx="37.8" cy="31.2" r="0.8" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
};

const SafetySprite: React.FC<{ excited: boolean; walkPhase: number }> = ({
  excited,
  walkPhase
}) => {
  const footL = excited ? -1.5 : Math.sin(walkPhase) * 2;
  const footR = excited ? -1.5 : -Math.sin(walkPhase) * 2;

  return (
    <svg
      width="46"
      height="56"
      viewBox="0 0 64 76"
      fill="none"
      className="overflow-visible select-none drop-shadow-[0_3px_0_rgba(0,0,0,0.75)]"
      aria-hidden="true"
    >
      {/* Reinforced Construction Ears */}
      <rect x="17" y="4" width="8" height="16" rx="4" transform="rotate(-12 17 4)" fill="#F59E0B" stroke="#0E0E11" strokeWidth="2.2" />
      <rect x="39" y="4" width="8" height="16" rx="4" transform="rotate(12 43 4)" fill="#F59E0B" stroke="#0E0E11" strokeWidth="2.2" />

      {/* Heavy Boots */}
      <rect x="18" y={63 + footL} width="11" height="7.5" rx="3.5" fill="#2A2C36" stroke="#0E0E11" strokeWidth="2" />
      <rect x="35" y={63 + footR} width="11" height="7.5" rx="3.5" fill="#2A2C36" stroke="#0E0E11" strokeWidth="2" />

      {/* Left Arm */}
      <path
        d={excited ? 'M14 45L7 37' : 'M15 47L10 55'}
        stroke="#FF5A1F"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Right Arm + Belobog Mini Drill/Wrench */}
      <g transform={excited ? 'rotate(-36 49 45)' : 'rotate(0 49 45)'}>
        <path d="M49 46L56 52" stroke="#FF5A1F" strokeWidth="6" strokeLinecap="round" />
        {/* Industrial Drill/Wrench Tool */}
        <path d="M55 49L62 42L64 46L57 53Z" fill="#CBD5E1" stroke="#0E0E11" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="56" cy="51" r="2.6" fill="#F59E0B" stroke="#0E0E11" strokeWidth="1.4" />
      </g>

      {/* Armored Capsule Body */}
      <rect
        x="14"
        y="19"
        width="36"
        height="47"
        rx="16"
        fill="#2B2D38"
        stroke="#0E0E11"
        strokeWidth="2.5"
      />

      {/* Safety Orange Belobog Work Vest */}
      <path
        d="M15.5 43H48.5V56C48.5 61.5 43 65 32 65C21 65 15.5 61.5 15.5 56V43Z"
        fill="#FF5A1F"
        stroke="#0E0E11"
        strokeWidth="2"
      />
      {/* High-Vis Reflective Yellow Stripe */}
      <rect x="17" y="51" width="30" height="4.5" fill="#FACC15" />
      <rect x="29.5" y="44" width="5" height="19" fill="#181920" />

      {/* Belobog Yellow Hard Hat Cap */}
      <path
        d="M14 27C14 17 21 12 32 12C43 12 50 17 50 27H14Z"
        fill="#FACC15"
        stroke="#0E0E11"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {/* Hard-hat Hazard Stripe */}
      <path d="M12 25.5H52" stroke="#0E0E11" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="28" y="15" width="8" height="5" rx="1" fill="#FF5A1F" stroke="#0E0E11" strokeWidth="1.4" />

      {/* Visor Screen */}
      <rect
        x="19"
        y="27"
        width="26"
        height="15"
        rx="7.5"
        fill="#0A0B0F"
        stroke="#474A59"
        strokeWidth="1.5"
      />

      {/* Expressive LED Eyes */}
      {excited ? (
        <>
          <text x="27" y="38.5" textAnchor="middle" fill="#FACC15" fontSize="11" fontWeight="900">
            ★
          </text>
          <text x="37" y="38.5" textAnchor="middle" fill="#FACC15" fontSize="11" fontWeight="900">
            ★
          </text>
        </>
      ) : (
        <>
          <rect x="24.5" y="32" width="4.5" height="5.2" rx="2" fill="#FACC15" />
          <rect x="35" y="32" width="4.5" height="5.2" rx="2" fill="#FACC15" />
        </>
      )}
    </svg>
  );
};

const AmillionSprite: React.FC<{ excited: boolean; walkPhase: number }> = ({
  excited,
  walkPhase
}) => {
  const earTilt = excited ? 16 : Math.sin(walkPhase) * 7;
  const footL = excited ? -2 : Math.sin(walkPhase) * 2.4;
  const footR = excited ? -2 : -Math.sin(walkPhase) * 2.4;

  return (
    <svg
      width="46"
      height="56"
      viewBox="0 0 64 76"
      fill="none"
      className="overflow-visible select-none drop-shadow-[0_3px_0_rgba(0,0,0,0.75)]"
      aria-hidden="true"
    >
      {/* Street-Punk Rabbit Ears with Cunning Hares Hot-Pink Inner Accent */}
      <g transform={`rotate(${-14 - earTilt} 21 20)`}>
        <path
          d="M22 22C15 13 11 3 16 1C21 -1 26 9 27 21Z"
          fill="#262533"
          stroke="#0E0E11"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M17.2 6L22.2 17" stroke="#EC4899" strokeWidth="2.8" strokeLinecap="round" />
      </g>
      <g transform={`rotate(${14 + earTilt} 43 20)`}>
        <path
          d="M42 22C49 13 53 3 48 1C43 -1 38 9 37 21Z"
          fill="#262533"
          stroke="#0E0E11"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M46.8 6L41.8 17" stroke="#EC4899" strokeWidth="2.8" strokeLinecap="round" />
      </g>

      {/* Feet */}
      <ellipse cx="24" cy={68 + footL} rx="5.5" ry="4" fill="#262533" stroke="#0E0E11" strokeWidth="2" />
      <ellipse cx="40" cy={68 + footR} rx="5.5" ry="4" fill="#262533" stroke="#0E0E11" strokeWidth="2" />

      {/* Arms */}
      <path
        d={excited ? 'M14 44L6 31' : 'M15 47L9 53'}
        stroke="#262533"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d={excited ? 'M50 44L58 31' : 'M49 47L55 53'}
        stroke="#262533"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Sleek Cunning Hares Chassis */}
      <rect
        x="14"
        y="19"
        width="36"
        height="48"
        rx="18"
        fill="#2B2A3A"
        stroke="#0E0E11"
        strokeWidth="2.5"
      />

      {/* Street Jacket Vest & Pink Emblem */}
      <path
        d="M17 45H47V57C47 62 41 65 32 65C23 65 17 62 17 57V45Z"
        fill="#181822"
      />
      {/* Cunning Hares Pink Scarf */}
      <path
        d="M16 42C24 47 40 47 48 42L46.5 48.5C39 51 25 51 17.5 48.5L16 42Z"
        fill="#EC4899"
        stroke="#0E0E11"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Gold Coin/Star Emblem */}
      <polygon
        points="32,51 34,55 38,55.5 35,58 36,62 32,60 28,62 29,58 26,55.5 30,55"
        fill="#D8FF00"
        stroke="#0E0E11"
        strokeWidth="1.1"
      />

      {/* Face Monitor Visor */}
      <rect
        x="19"
        y="24"
        width="26"
        height="17"
        rx="8.5"
        fill="#0A0B0F"
        stroke="#EC4899"
        strokeOpacity="0.65"
        strokeWidth="1.6"
      />

      {/* Expressive LED Eyes */}
      {excited ? (
        <>
          <path d="M23.5 30L28.5 32.5L23.5 35" stroke="#EC4899" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M40.5 30L35.5 32.5L40.5 35" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="27" cy="32.5" r="2.8" fill="#EC4899" />
          <circle cx="37" cy="32.5" r="2.8" fill="#38BDF8" />
          <circle cx="27.9" cy="31.5" r="0.9" fill="#FFFFFF" />
          <circle cx="37.9" cy="31.5" r="0.9" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
};

const BANGBOO_PITCH: Record<BangbooId, number> = {
  eous: 1.0,
  safety: 0.85,
  amillion: 1.22
};

/**
 * Interactive 3-Bangboo Patrol Bay pinned at the bottom of the Sidebar navigation region:
 * - Eous (01), Safety (Belobog), and Amillion (Cunning Hares) walk left-right independently
 * - Clicking any Bangboo triggers its unique ZZZ celebration animation + synth chirp + speech bubble
 * - Interactive mini-actions: RALLY (sync jump + confetti), BOOST (turbo sprint + speed lines), SNACK (battery chase)
 */
export const SidebarBangbooPatrol: React.FC<SidebarBangbooPatrolProps> = ({
  collapsed = false
}) => {
  const [agents, setAgents] = useState<BangbooAgentState[]>(() => createInitialBangboos());
  const [lastInteracted, setLastInteracted] = useState<string | null>(null);
  const [snackX, setSnackX] = useState<number | null>(null);
  const [squadEnergy, setSquadEnergy] = useState<number>(45);
  const agentsRef = useRef<BangbooAgentState[]>(agents);
  const snackXRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const bayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    agentsRef.current = agents;
  }, [agents]);

  useEffect(() => {
    snackXRef.current = snackX;
  }, [snackX]);

  const bumpEnergy = useCallback((delta: number) => {
    setSquadEnergy((prev) => {
      const next = Math.min(100, Math.max(0, prev + delta));
      return next;
    });
  }, []);

  const fireBayConfetti = useCallback((count = 24) => {
    const rect = bayRef.current?.getBoundingClientRect();
    if (rect) {
      triggerCelebrationBurst({
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.45,
        count
      });
    } else {
      triggerCelebrationBurst({ count });
    }
  }, []);

  const handleRally = useCallback(() => {
    playUiSound('bangboo', { pitchBoost: 1.15 });
    const next = triggerSquadRally(agentsRef.current, 1.65);
    agentsRef.current = next;
    setAgents(next);
    setLastInteracted('SQUAD RALLY!');
    bumpEnergy(25);
    fireBayConfetti(28);
  }, [bumpEnergy, fireBayConfetti]);

  const handleBoost = useCallback(() => {
    playUiSound('bangboo', { pitchBoost: 1.3 });
    const next = triggerSquadBoost(agentsRef.current, 3.8);
    agentsRef.current = next;
    setAgents(next);
    setLastInteracted('TURBO BOOST!');
    bumpEnergy(20);
  }, [bumpEnergy]);

  const handleSnack = useCallback(() => {
    playUiSound('bangboo', { pitchBoost: 0.94 });
    const dropPos = Math.round(18 + Math.random() * 64);
    snackXRef.current = dropPos;
    setSnackX(dropPos);
    setLastInteracted('SNACK DROP!');
    bumpEnergy(15);
  }, [bumpEnergy]);

  // Subscribe to Command Palette Bangboo Squad commands
  useEffect(() => {
    return subscribeBangbooCommands((cmd) => {
      if (cmd === 'rally') handleRally();
      else if (cmd === 'boost') handleBoost();
      else if (cmd === 'snack') handleSnack();
    });
  }, [handleRally, handleBoost, handleSnack]);

  // Patrol animation loop (supports normal patrol + snack chase + boost sprint)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let rafId = 0;
    const loop = (now: number) => {
      const dt = lastFrameRef.current
        ? Math.min(0.06, Math.max(0.004, (now - lastFrameRef.current) / 1000))
        : 0.016;
      lastFrameRef.current = now;

      const { agents: nextAgents, eatenBy } = stepBangbooPatrolWithSnack(
        agentsRef.current,
        snackXRef.current,
        dt,
        { min: 13, max: 87 }
      );
      agentsRef.current = nextAgents;
      setAgents(nextAgents);

      if (eatenBy) {
        snackXRef.current = null;
        setSnackX(null);
        const winnerName =
          eatenBy === 'eous' ? 'Eous' : eatenBy === 'safety' ? 'Safety' : 'Amillion';
        setLastInteracted(`${winnerName} WON!`);
        playUiSound('bangboo', { pitchBoost: BANGBOO_PITCH[eatenBy] * 1.1 });
        bumpEnergy(20);
        fireBayConfetti(20);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      lastFrameRef.current = 0;
    };
  }, [bumpEnergy, fireBayConfetti]);

  const handleClickBangboo = (id: BangbooId, name: string) => {
    playUiSound('bangboo', { pitchBoost: BANGBOO_PITCH[id] });
    const next = triggerBangbooReaction(agentsRef.current, id, 1.45);
    agentsRef.current = next;
    setAgents(next);
    setLastInteracted(`${name}!`);
    bumpEnergy(12);
  };

  const anyBoosted = agents.some((a) => (a.boostTimer || 0) > 0);
  const isMaxEnergy = squadEnergy >= 100;

  // Compact single-Bangboo interactive slot when sidebar is collapsed
  if (collapsed) {
    const eous = agents[0];
    const isExcited = eous.reactTimer > 0;
    return (
      <div className="mt-auto pt-3 flex flex-col items-center">
        <div className="relative flex flex-col items-center">
          <AnimatePresence>
            {isExcited && (
              <motion.span
                key={`collapsed-bubble-${eous.reactionCount}`}
                initial={{ opacity: 0, y: 6, scale: 0.7 }}
                animate={{ opacity: 1, y: -4, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.8 }}
                className="pointer-events-none absolute -top-6 z-30 whitespace-nowrap bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt font-display text-[9px] font-black px-1.5 py-0.5 border border-[#0E0E11] shadow-[2px_2px_0_#000]"
              >
                {eous.activeQuote}
              </motion.span>
            )}
          </AnimatePresence>
          <motion.button
            type="button"
            data-zzz-custom-sound="true"
            onClick={() => handleClickBangboo('eous', 'Eous')}
            aria-label="Interact with Eous Bangboo"
            title="Click Eous (01)!"
            animate={isExcited ? { y: [0, -10, 0, -6, 0], rotate: [0, -8, 8, 0] } : { y: 0, rotate: 0 }}
            transition={{ duration: 0.55 }}
            className="zzz-chamfer-sm w-12 h-14 flex items-center justify-center bg-[#181820] border border-[#2F2F3D] hover:border-[#D8FF00] cursor-pointer"
          >
            <div className="scale-[0.72]">
              <EousSprite excited={isExcited} walkPhase={eous.walkPhase} />
            </div>
          </motion.button>
        </div>
      </div>
    );
  }

  return (
    <div ref={bayRef} className="mt-auto pt-4 shrink-0" data-testid="zzz-bangboo-patrol">
      {/* ZZZ Chamfered Bangboo Patrol Deck */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-sm pointer-events-none absolute inset-0 translate-x-[3px] translate-y-[3px] bg-black/80"
        />
        <div className="relative z-10 zzz-chamfer-sm p-[1.5px] bg-[#2D2D3A] dark:bg-[#343445]">
          <div className="zzz-chamfer-sm relative bg-[#EFEFE8] dark:bg-[#101016] overflow-hidden">
            {/* Top Mini Hazard Strip, Title & Squad Mood Gauge */}
            <div className="px-2.5 py-1.5 border-b border-[#D4D4CC] dark:border-[#242430] bg-[#E5E5DC] dark:bg-[#171720] space-y-1">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="inline-flex items-center gap-0.5 shrink-0" aria-hidden="true">
                    <span className="w-2 h-2.5 -skew-x-[22deg] bg-[#D8FF00] border border-[#0E0E11]" />
                    <span className="w-2 h-2.5 -skew-x-[22deg] bg-[#FF5A1F] border border-[#0E0E11]" />
                  </span>
                  <span className="font-display text-[10px] font-black tracking-wider uppercase text-[#0E0E11] dark:text-[#D8FF00] truncate">
                    BANGBOO BAY
                  </span>
                </div>
                <span className="font-mono text-[9px] font-black text-[#EA4A12] dark:text-[#D8FF00] shrink-0 truncate max-w-[92px]">
                  {lastInteracted || 'CLICK US'}
                </span>
              </div>

              {/* Squad Energy / Hype Gauge */}
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[8px] font-bold uppercase text-[#52525E] dark:text-[#8E8E9E] shrink-0">
                  {isMaxEnergy ? 'MAX' : 'SYNC'}
                </span>
                <div className="flex-1 h-1.5 -skew-x-[18deg] bg-[#CFCFC5] dark:bg-[#232330] overflow-hidden border border-[#1C1C22]/25 dark:border-[#323244]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isMaxEnergy
                        ? 'bg-[#FF5A1F]'
                        : anyBoosted
                        ? 'bg-[#D8FF00]'
                        : 'bg-[#22C55E]'
                    }`}
                    style={{ width: `${squadEnergy}%` }}
                  />
                </div>
                <span className="font-mono text-[8px] font-black tabular-nums text-[#0E0E11] dark:text-[#D4D4DC] w-6 text-right shrink-0">
                  {squadEnergy}%
                </span>
              </div>
            </div>

            {/* Interactive Patrol Runway */}
            <div className="relative h-[112px] w-full overflow-hidden">
              {/* Subtle CRT Scanlines & Halftone Atmosphere */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 zzz-crt-scanlines opacity-40" />
              <div aria-hidden="true" className="pointer-events-none absolute top-0 right-0 w-24 h-16 zzz-halftone-corner opacity-40" />

              {/* Runway Floor Platform Line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 inset-x-0 h-[18px] bg-[#E2E2D8] dark:bg-[#181822] border-t border-dashed border-[#B8B8AE] dark:border-[#2E2E3E]"
              >
                <div className="h-full w-full flex items-center justify-between px-3 opacity-55 font-mono text-[8px] text-[#52525E] dark:text-[#8E8E9E]">
                  <span>01</span>
                  <span>{anyBoosted ? '⚡ TURBO PATROL ⚡' : '── HDD PATROL ──'}</span>
                  <span>03</span>
                </div>
              </div>

              {/* Dropped Volt Energy Battery Snack */}
              <AnimatePresence>
                {snackX !== null && (
                  <motion.div
                    key={`snack-${snackX}`}
                    initial={{ opacity: 0, y: -42, scale: 0.7 }}
                    animate={{ opacity: 1, y: 0, scale: [1, 1.12, 1] }}
                    exit={{ opacity: 0, scale: 1.4 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                    style={{ left: `${snackX}%` }}
                    data-testid="bangboo-snack-item"
                    className="pointer-events-none absolute bottom-[16px] -translate-x-1/2 z-25 flex flex-col items-center"
                  >
                    <div className="w-5 h-6 zzz-chamfer-sm bg-[#D8FF00] border-2 border-[#0E0E11] shadow-[2px_2px_0_#000] flex items-center justify-center">
                      <span className="text-[10px] font-black leading-none text-[#0E0E11]">⚡</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 3 Patrolling Interactive Bangboos */}
              {agents.map((agent) => {
                const isExcited = agent.reactTimer > 0;
                const isBoosted = (agent.boostTimer || 0) > 0;
                const isPaused = agent.pauseTimer > 0 && !isBoosted;
                const waddleY =
                  isExcited || isPaused
                    ? 0
                    : Math.abs(Math.sin(agent.walkPhase)) * (isBoosted ? -5 : -3.5);
                const waddleRot =
                  isExcited || isPaused ? 0 : Math.sin(agent.walkPhase) * (isBoosted ? 6 : 4);

                // Unique per-Bangboo click celebration motion
                const reactionMotion = !isExcited
                  ? { y: 0, rotate: 0, scale: 1 }
                  : agent.id === 'eous'
                  ? { y: [0, -18, 0, -12, 0], rotate: [0, -8, 8, -4, 0], scale: [1, 1.08, 0.96, 1.05, 1] }
                  : agent.id === 'safety'
                  ? { y: [0, -10, -2, -8, 0], rotate: [0, -10, 6, -6, 0], scale: [1, 1.1, 1, 1.06, 1] }
                  : { y: [0, -20, 0], rotate: [0, 360], scale: [1, 1.12, 1] };

                const bubbleClass =
                  agent.id === 'eous'
                    ? 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt border-[#0E0E11]'
                    : agent.id === 'safety'
                    ? 'bg-[#FF5A1F] text-[#0E0E11] border-[#0E0E11]'
                    : 'bg-[#EC4899] text-white border-[#0E0E11]';

                const bubbleAlignClass =
                  agent.x < 34
                    ? 'left-0 translate-x-0'
                    : agent.x > 66
                    ? 'right-0 translate-x-0'
                    : 'left-1/2 -translate-x-1/2';

                return (
                  <div
                    key={agent.id}
                    style={{
                      left: `${agent.x}%`,
                      zIndex: isExcited ? 30 : agent.id === 'safety' ? 20 : 15
                    }}
                    className="absolute bottom-[10px] -translate-x-1/2"
                  >
                    {/* Ehn-na! Speech Bubble on Click / Rally / Snack */}
                    <AnimatePresence>
                      {isExcited && (
                        <motion.div
                          key={`${agent.id}-quote-${agent.reactionCount}`}
                          initial={{ opacity: 0, y: 6, scale: 0.7 }}
                          animate={{ opacity: 1, y: -4, scale: 1 }}
                          exit={{ opacity: 0, y: -10, scale: 0.78 }}
                          transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                          className={`pointer-events-none absolute -top-7 whitespace-nowrap px-1.5 py-0.5 font-display text-[9.5px] font-black tracking-wide border-[1.5px] shadow-[2px_2px_0_#000000] ${bubbleAlignClass} ${bubbleClass}`}
                        >
                          {agent.activeQuote}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Turbo Boost Speed Lines */}
                    {isBoosted && !isExcited && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-5 flex flex-col gap-1 ${
                          agent.dir === 1 ? '-left-4' : '-right-4 scale-x-[-1]'
                        }`}
                      >
                        <span className="zzz-speed-line block w-3.5 h-[2px] bg-[#D8FF00]" />
                        <span
                          className="zzz-speed-line block w-2.5 h-[2px] bg-[#FF5A1F]"
                          style={{ animationDelay: '120ms' }}
                        />
                      </div>
                    )}

                    {/* Mini Burst Sparks Around Clicked Bangboo */}
                    <AnimatePresence>
                      {isExcited && (
                        <motion.div
                          key={`${agent.id}-sparks-${agent.reactionCount}`}
                          initial={{ opacity: 1, scale: 0.5 }}
                          animate={{ opacity: 0, scale: 1.5 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.65, ease: 'easeOut' }}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        >
                          <span className="absolute -top-2 -left-2 w-2 h-2 rotate-45 bg-[#D8FF00]" />
                          <span className="absolute -top-1 -right-2 w-1.5 h-1.5 rotate-45 bg-[#FF5A1F]" />
                          <span className="absolute top-3 -right-3 w-2 h-2 rotate-45 bg-[#EC4899]" />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Clickable Bangboo Hitbox */}
                    <motion.button
                      type="button"
                      data-zzz-custom-sound="true"
                      onClick={() => handleClickBangboo(agent.id, agent.name)}
                      aria-label={`Interact with ${agent.name} Bangboo`}
                      title={`${agent.name} (${agent.tag}) — Click to interact!`}
                      animate={reactionMotion}
                      transition={
                        agent.id === 'amillion'
                          ? { duration: 0.68, ease: [0.22, 1, 0.36, 1] }
                          : { duration: 0.72, ease: 'easeInOut' }
                      }
                      className="group relative flex flex-col items-center justify-end min-w-[44px] min-h-[54px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF00]"
                    >
                      {/* Ground Contact Shadow */}
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 w-7 h-1.5 rounded-full bg-black/45 blur-[1px]"
                      />
                      {/* Waddling & Facing Wrapper */}
                      <div
                        style={{
                          transform: `translateY(${waddleY.toFixed(1)}px) scaleX(${agent.dir}) rotate(${waddleRot.toFixed(1)}deg)`
                        }}
                        className="transition-transform duration-75 will-change-transform group-hover:scale-110"
                      >
                        {agent.id === 'eous' ? (
                          <EousSprite excited={isExcited} walkPhase={agent.walkPhase} dir={agent.dir} />
                        ) : agent.id === 'safety' ? (
                          <SafetySprite excited={isExcited} walkPhase={agent.walkPhase} />
                        ) : (
                          <AmillionSprite excited={isExcited} walkPhase={agent.walkPhase} />
                        )}
                      </div>
                    </motion.button>
                  </div>
                );
              })}
            </div>

            {/* Interactive Squad Mini-Action Bar (RALLY / BOOST / SNACK) */}
            <div className="grid grid-cols-3 gap-1 p-1.5 bg-[#E5E5DC] dark:bg-[#171720] border-t border-[#D4D4CC] dark:border-[#242430]">
              <button
                type="button"
                data-testid="bangboo-btn-rally"
                data-zzz-custom-sound="true"
                onClick={handleRally}
                className="zzz-chamfer-sm py-1 px-1.5 text-[9.5px] font-display font-black uppercase tracking-wider bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt hover:bg-[#E5FF4D] border border-[#0E0E11] transition-transform active:scale-95 cursor-pointer"
                title="Panggil semua Bangboo melompat serempak!"
              >
                RALLY
              </button>
              <button
                type="button"
                data-testid="bangboo-btn-boost"
                data-zzz-custom-sound="true"
                onClick={handleBoost}
                className={`zzz-chamfer-sm py-1 px-1.5 text-[9.5px] font-display font-black uppercase tracking-wider border border-[#0E0E11] transition-transform active:scale-95 cursor-pointer ${
                  anyBoosted
                    ? 'bg-[#FF5A1F] text-[#0E0E11]'
                    : 'bg-white dark:bg-[#232332] text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#FF5A1F] hover:text-[#0E0E11]'
                }`}
                title="Aktifkan mode sprint turbo!"
              >
                BOOST
              </button>
              <button
                type="button"
                data-testid="bangboo-btn-snack"
                data-zzz-custom-sound="true"
                onClick={handleSnack}
                className={`zzz-chamfer-sm py-1 px-1.5 text-[9.5px] font-display font-black uppercase tracking-wider border border-[#0E0E11] transition-transform active:scale-95 cursor-pointer ${
                  snackX !== null
                    ? 'bg-[#22C55E] text-[#0E0E11]'
                    : 'bg-white dark:bg-[#232332] text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#22C55E] hover:text-[#0E0E11]'
                }`}
                title="Lempar baterai energi untuk dikejar!"
              >
                SNACK
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

