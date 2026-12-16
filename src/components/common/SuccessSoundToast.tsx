import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, PencilLine, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import {
  initSoundUnlock,
  SaveNotificationEvent,
  subscribeSaveNotifications
} from '../../utils/soundEffects.js';
import { SPRING_BOUNCY } from './PlayfulMotion.js';

export const SuccessSoundToast: React.FC = () => {
  const [activeToast, setActiveToast] = useState<SaveNotificationEvent | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    initSoundUnlock();

    const unsubscribe = subscribeSaveNotifications((event) => {
      setActiveToast(event);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setActiveToast((current) => (current?.id === event.id ? null : current));
      }, 2800);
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

  const accent =
    activeToast?.kind === 'delete'
      ? {
          ring: 'border-[#E6D5B8] bg-white',
          iconBg: 'bg-[#FFF5E6] text-[#B87514]',
          Icon: Trash2
        }
      : activeToast?.kind === 'edit'
      ? {
          ring: 'border-[#C8DDF5] bg-white',
          iconBg: 'bg-[#F0FDFA] text-[#3566B3]',
          Icon: PencilLine
        }
      : {
          ring: 'border-[#BEE7D2] bg-white',
          iconBg: 'bg-[#E9F9F0] text-[#178754]',
          Icon: CheckCircle2
        };

  const AccentIcon = accent.Icon;

  return createPortal(
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[110] pointer-events-none flex flex-col items-end max-w-[calc(100vw-2.5rem)]"
    >
      <AnimatePresence>
        {activeToast && (
          <motion.div
            key={activeToast.id}
            initial={{ opacity: 0, y: 18, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={SPRING_BOUNCY}
            className={`pointer-events-auto flex items-center gap-2.5 pl-2.5 pr-3 py-2.5 rounded-[14px] border shadow-lg ${accent.ring}`}
          >
            <span
              className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${accent.iconBg}`}
            >
              <AccentIcon className="w-4 h-4 stroke-[2.2]" />
            </span>

            <div className="min-w-0 pr-1">
              <p className="text-[13px] font-bold text-[#0F172A] leading-snug truncate max-w-[260px] sm:max-w-[320px]">
                {activeToast.message}
              </p>
              <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#64748B]">
                {activeToast.soundPlayed ? (
                  <>
                    <Volume2 className="w-3 h-3 text-[#178754] shrink-0" />
                    <span>Notifikasi suara aktif</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3 h-3 text-[#8AA0B8] shrink-0" />
                    <span>Suara dibisukan</span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={dismiss}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-[8px] text-[#7D95AD] hover:text-[#0F172A] hover:bg-[#F0FDFA] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};
