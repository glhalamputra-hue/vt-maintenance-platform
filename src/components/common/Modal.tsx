import React, { useEffect, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { ZzzBarcode, ZzzCornerBrackets, ZzzHazardBar } from './ZzzChrome.js';
import { useTheme } from '../../context/ThemeContext.js';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  accent?: 'blue' | 'purple' | 'yellow' | 'crimson' | 'emerald';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'lg',
  accent
}) => {
  const { isProfessional } = useTheme();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md sm:max-w-lg',
    lg: 'max-w-lg sm:max-w-xl md:max-w-2xl',
    xl: 'max-w-xl sm:max-w-2xl md:max-w-3xl',
    '2xl': 'max-w-2xl sm:max-w-3xl md:max-w-4xl'
  }[maxWidth];

  const isOrangeAccent = accent === 'crimson' || accent === 'yellow';

  const modalNode = isProfessional ? (
    <div className="vt-modal-stage fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <div
        className="vt-modal-backdrop fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        className={`vt-modal-pop relative w-full ${maxWidthClasses} z-10 my-auto flex flex-col max-h-[92vh] rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden`}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/70 shrink-0">
          <div className="pr-4">
            <h3 className="text-base font-bold leading-tight text-[#0F172A] dark:text-[#F8FAFC]">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg min-w-[34px] min-h-[34px] flex items-center justify-center cursor-pointer text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-[#F8FAFC] transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>
        </div>

        <div className="vt-modal-body relative z-10 p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  ) : (
    <div className="vt-modal-stage fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="vt-modal-backdrop fixed inset-0 bg-black/80"
        onClick={onClose}
      />

      {/* ZZZ Tabbed & Chamfered Double-Frame Dialog */}
      <div
        className={`vt-modal-pop relative w-full ${maxWidthClasses} z-10 my-auto flex flex-col max-h-[92vh]`}
        role="dialog"
        aria-modal="true"
      >
        {/* Top Folder Tab Shoulder */}
        <div className="flex items-end justify-between gap-2 px-1 relative z-10">
          <div className="flex items-end gap-2">
            <div
              className={`zzz-folder-tab inline-flex items-center gap-2 pl-3.5 pr-6 py-1 font-display text-[10px] font-black tracking-widest uppercase border-t-2 border-l-2 border-[#0E0E11] -mb-[2px] ${
                isOrangeAccent
                  ? 'bg-[#FF5A1F] text-[#0E0E11]'
                  : 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt'
              }`}
            >
              <span className="w-1.5 h-2.5 bg-[#0E0E11] -skew-x-12 inline-block" aria-hidden="true" />
              <span>OPS DIALOG</span>
            </div>
            <ZzzHazardBar
              tone={isOrangeAccent ? 'orange' : 'volt'}
              className="hidden sm:inline-block w-16 h-2.5 mb-1.5"
            />
          </div>
          <ZzzBarcode code="GI-HUD" compact className="pb-1.5 pr-1 text-[#9A9AA8]" />
        </div>

        {/* Chamfered Double-Border Modal Body */}
        <div className="relative flex flex-col max-h-[calc(92vh-28px)]">
          <div
            aria-hidden="true"
            className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[6px] translate-y-[6px] bg-black/95"
          />
          <div
            className={`relative z-10 zzz-chamfer-panel p-[2px] flex flex-col max-h-full ${
              isOrangeAccent ? 'bg-[#FF5A1F]' : 'bg-[#1C1C22] dark:bg-[#D8FF00]/80'
            }`}
          >
            <div className="zzz-chamfer-panel-inner relative bg-white dark:bg-[#16161B] flex flex-col max-h-full overflow-hidden">
              <ZzzCornerBrackets
                colorClass={isOrangeAccent ? 'border-[#FF5A1F]/40' : 'border-[#D8FF00]/35'}
                size="sm"
              />

              <div className="relative z-10 flex items-start justify-between p-5 border-b-2 border-[#D4D4CC] dark:border-[#2A2A35] bg-[#F2F2ED] dark:bg-[#1C1C23] shrink-0 overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 w-36 h-full zzz-halftone-corner opacity-50"
                />
                <div className="relative z-10 pr-4">
                  <h3 className="font-display text-base font-black leading-tight text-[#0E0E11] dark:text-[#F4F4F6]">
                    {title}
                  </h3>
                  {subtitle && (
                    <p className="text-xs font-mono mt-0.5 text-[#52525E] dark:text-[#9A9AA8]">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="zzz-arcade-btn relative z-10 p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer bg-[#EAEAE2] dark:bg-[#131318] text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#D8FF00] hover:text-[#0E0E11] transition-colors"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              <div className="vt-modal-body relative z-10 p-5 overflow-y-auto flex-1">
                {children}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
