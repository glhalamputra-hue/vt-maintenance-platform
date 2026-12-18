import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, PencilLine, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import {
  initSoundUnlock,
  SaveNotificationEvent,
  subscribeSaveNotifications
} from '../../utils/soundEffects.js';
import { triggerCelebrationBurst } from '../../utils/zzzMotionEngine.js';
import { SPRING_BOUNCY } from './PlayfulMotion.js';
import { useTheme } from '../../context/ThemeContext.js';

export const SuccessSoundToast: React.FC = () => {
  const { isProfessional, capabilities } = useTheme();
  const [activeToast, setActiveToast] = useState<SaveNotificationEvent | null>(null);
  const timerRef = useRef<number | null>(null);
  const confettiAllowedRef = useRef(capabilities.enableComboAndConfetti);

  useEffect(() => {
    confettiAllowedRef.current = capabilities.enableComboAndConfetti;
  }, [capabilities.enableComboAndConfetti]);

  useEffect(() => {
    initSoundUnlock();

    const unsubscribe = subscribeSaveNotifications((event) => {
      setActiveToast(event);

      // Fire ZZZ geometric confetti celebration only when ZZZ skin FX are enabled
      if (confettiAllowedRef.current && event.kind !== 'delete' && typeof window !== 'undefined') {
        triggerCelebrationBurst({
          x: window.innerWidth - 170,
          y: window.innerHeight - 95,
          count: 30
        });
      }

      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setActiveToast((current) => (current?.id === event.id ? null : current));
      }, 3000);
    });

    return () => {
      unsubscribe();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (typeof document === 'undefined') return null;

  const dismiss = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setActiveToast(null);
  };

  const accent = isProfessional
    ? activeToast?.kind === 'delete'
      ? {
          stripe: 'bg-[#E11D48]',
          iconBg: 'bg-[#FFF1F2] dark:bg-[#E11D48]/15 text-[#E11D48] dark:text-[#FB7185]',
          tag: 'Dihapus',
          tagColor: 'text-[#E11D48] dark:text-[#FB7185]',
          Icon: Trash2
        }
      : activeToast?.kind === 'edit'
      ? {
          stripe: 'bg-[#0F766E] dark:bg-[#14B8A6]',
          iconBg: 'bg-[#F0FDFA] dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#2DD4BF]',
          tag: 'Diperbarui',
          tagColor: 'text-[#0F766E] dark:text-[#2DD4BF]',
          Icon: PencilLine
        }
      : {
          stripe: 'bg-[#10B981]',
          iconBg: 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#34D399]',
          tag: 'Tersimpan',
          tagColor: 'text-[#059669] dark:text-[#34D399]',
          Icon: CheckCircle2
        }
    : activeToast?.kind === 'delete'
    ? {
        stripe: 'bg-[#FF5A1F]',
        iconBg: 'bg-[#FF5A1F] text-[#0E0E11]',
        tag: 'REMOVED',
        tagColor: 'text-[#EA4A12] dark:text-[#D8FF00]',
        Icon: Trash2
      }
    : activeToast?.kind === 'edit'
    ? {
        stripe: 'bg-[#D8FF00]',
        iconBg: 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt',
        tag: 'UPDATED',
        tagColor: 'text-[#EA4A12] dark:text-[#D8FF00]',
        Icon: PencilLine
      }
    : {
        stripe: 'bg-[#22C55E]',
        iconBg: 'bg-[#22C55E] text-[#0E0E11]',
        tag: 'CONFIRMED',
        tagColor: 'text-[#EA4A12] dark:text-[#D8FF00]',
        Icon: CheckCircle2
      };

  const AccentIcon = accent.Icon;

  return createPortal(
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[110] pointer-events-none flex flex-col items-end max-w-[calc(100vw-2.5rem)]"
    >
      <AnimatePresence>
        {activeToast &&
          (isProfessional ? (
            <motion.div
              key={activeToast.id}
              data-testid="zzz-success-toast"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto relative overflow-hidden rounded-xl bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] shadow-xl flex items-center gap-3 px-3.5 py-3"
            >
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 3, ease: 'linear' }}
                style={{ transformOrigin: 'left center' }}
                className={`absolute top-0 left-0 right-0 h-[3px] ${accent.stripe}`}
              />

              <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${accent.iconBg}`}>
                <AccentIcon className="w-4 h-4 stroke-[2.25]" />
              </span>

              <div className="min-w-0 pr-1">
                <span className={`text-[10px] font-bold tracking-wider uppercase ${accent.tagColor}`}>
                  {accent.tag}
                </span>
                <p className="font-display text-[13px] font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-snug truncate max-w-[260px] sm:max-w-[320px]">
                  {activeToast.message}
                </p>
              </div>

              <button
                type="button"
                onClick={dismiss}
                aria-label="Tutup notifikasi"
                className="p-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5 stroke-[2.25]" />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key={activeToast.id}
              data-testid="zzz-success-toast"
              initial={{ opacity: 0, x: 36, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.92 }}
              transition={SPRING_BOUNCY}
              className="pointer-events-auto relative"
            >
              {/* Hard Offset Shadow */}
              <div
                aria-hidden="true"
                className="zzz-chamfer-sm absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/90 pointer-events-none"
              />
              <div className="relative z-10 zzz-chamfer-sm p-[2px] bg-[#0E0E11] dark:bg-[#D8FF00]">
                <div className="zzz-chamfer-sm relative overflow-hidden bg-white dark:bg-[#16161B] flex items-center gap-3 pl-3 pr-3 py-2.5">
                  {/* Animated countdown progress bar along top edge */}
                  <motion.div
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: 0 }}
                    transition={{ duration: 3, ease: 'linear' }}
                    style={{ transformOrigin: 'left center' }}
                    className={`absolute top-0 left-0 right-0 h-[3px] ${accent.stripe}`}
                  />

                  <span
                    className={`zzz-chamfer-sm w-9 h-9 flex items-center justify-center shrink-0 border border-[#0E0E11] ${accent.iconBg}`}
                  >
                    <AccentIcon className="w-4 h-4 stroke-[2.5]" />
                  </span>

                  <div className="min-w-0 pr-1">
                    <div className="flex items-center gap-2">
                      <span className={`font-mono text-[9px] font-black tracking-widest uppercase ${accent.tagColor}`}>
                        {accent.tag}
                      </span>
                    </div>
                    <p className="font-display text-[13px] font-black text-[#0E0E11] dark:text-[#F4F4F6] leading-snug truncate max-w-[260px] sm:max-w-[320px]">
                      {activeToast.message}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] font-mono font-semibold text-[#52525E] dark:text-[#9A9AA8] mt-0.5">
                      {activeToast.soundPlayed ? (
                        <>
                          <Volume2 className="w-3 h-3 text-[#16A34A] dark:text-[#4ADE80] shrink-0" />
                          <span>Audio aktif</span>
                        </>
                      ) : (
                        <>
                          <VolumeX className="w-3 h-3 text-[#52525E] dark:text-[#8E8E9E] shrink-0" />
                          <span>Audio dibisukan</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={dismiss}
                    aria-label="Tutup notifikasi"
                    className="p-1.5 text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#D8FF00] transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
      </AnimatePresence>
    </div>,
    document.body
  );
};
