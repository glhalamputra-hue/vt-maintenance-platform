import React, { useState } from 'react';
import { Menu, RefreshCw, FileDown, Inbox, User as UserIcon, ClipboardCopy } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext.js';
import { AppModule } from '../../types/index.js';
import { SPRING_SNAPPY } from '../common/PlayfulMotion.js';
import { ZzzHazardBar } from '../common/ZzzChrome.js';

interface HeaderProps {
  title: string;
  subtitle?: string;
  activeModule?: AppModule;
  onOpenMobile: () => void;
  onRefresh?: () => void;
  onExport?: () => void;
  onOpenInbox?: () => void;
  onOpenHandOver?: () => void;
  inboxBadgeCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle = 'Vertical Transit Engineering · Grand Indonesia',
  activeModule = 'call-center',
  onOpenMobile,
  onRefresh,
  onExport,
  onOpenInbox,
  onOpenHandOver,
  inboxBadgeCount
}) => {
  const { user } = useAuth();
  const [refreshSpins, setRefreshSpins] = useState(0);
  const isPartModule = activeModule === 'part-replacement';
  const isCategoryModule = activeModule === 'report-category';
  const isPmModule = activeModule === 'preventive-maintenance';

  const handleRefreshClick = () => {
    setRefreshSpins((s) => s + 1);
    onRefresh?.();
  };

  const actionBtnShell = 'zzz-drop-shadow-sm shrink-0';
  const actionBtnClass =
    'zzz-arcade-btn flex items-center gap-1.5 px-3 py-2 text-xs font-display font-extrabold text-[#0E0E11] dark:text-[#F4F4F6] bg-[#EAEAE2] dark:bg-[#1E1E28] hover:bg-[#D8FF00] hover:text-[#0E0E11] dark:hover:bg-[#272736] whitespace-nowrap shrink-0 cursor-pointer border-t border-l border-[#FFFFFF]/15';

  return (
    <header className="h-[76px] bg-white dark:bg-[#141419] border-b-2 border-[#D4D4CC] dark:border-[#2A2A35] px-4 sm:px-6 md:px-8 flex items-center justify-between gap-3 sticky top-0 z-30 shrink-0 w-full relative overflow-hidden">
      {/* Subtle Top-Right Halftone Wash on Header Chrome */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 w-44 h-full zzz-halftone-corner opacity-35"
      />

      {/* Left: Mobile Menu Trigger + ZZZ Slanted Slash + Bold Title */}
      <div className="relative z-10 flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="zzz-arcade-btn p-2 -ml-1 text-[#52525E] dark:text-[#F4F4F6] bg-[#EAEAE2] dark:bg-[#1E1E28] hover:bg-[#D8FF00] hover:text-[#0E0E11] lg:hidden shrink-0 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5 stroke-[2.2]" />
        </button>

        {/* Angled ZZZ Tactical Title Marker */}
        <div className="hidden sm:flex flex-col gap-1 shrink-0" aria-hidden="true">
          <span className="w-1.5 h-5 bg-[#D8FF00] -skew-x-12 block" />
          <span className="w-1.5 h-2 bg-[#FF5A1F] -skew-x-12 block" />
        </div>

        <div className="min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
            <motion.h1
              key={title}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRING_SNAPPY}
              className="font-display text-[18px] sm:text-[21px] font-black text-[#0E0E11] dark:text-[#F4F4F6] leading-tight truncate tracking-tight"
            >
              {title}
            </motion.h1>
            <ZzzHazardBar tone="volt" className="hidden xl:inline-block w-10 h-2 opacity-80" />
          </div>
          <p className="text-[11px] font-mono font-medium text-[#52525E] dark:text-[#8E8E9E] leading-tight truncate mt-0.5">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Right Controls — Chunky Chamfered Arcade Keys */}
      <div className="relative z-10 flex items-center gap-2 sm:gap-2.5 shrink-0">
        {onRefresh && (
          <div className={actionBtnShell}>
            <button
              type="button"
              onClick={handleRefreshClick}
              className={actionBtnClass}
              title="Refresh Data"
              aria-label="Refresh Data"
            >
              <motion.span
                animate={{ rotate: refreshSpins * 360 }}
                transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                className="inline-flex items-center justify-center"
              >
                <RefreshCw className="w-3.5 h-3.5 stroke-[2.3] text-[#FF5A1F] dark:text-[#D8FF00]" />
              </motion.span>
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        )}

        {onExport && (
          <div className={actionBtnShell}>
            <button
              type="button"
              onClick={onExport}
              className={actionBtnClass}
              title={
                isPartModule
                  ? 'Export Part Replacement Excel'
                  : isCategoryModule
                  ? 'Export Report Category Excel'
                  : isPmModule
                  ? 'Export Preventive Maintenance Excel'
                  : 'Export to Excel'
              }
              aria-label="Export to Excel"
            >
              <FileDown className="w-3.5 h-3.5 stroke-[2.3] text-[#FF5A1F] dark:text-[#D8FF00]" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        )}

        {onOpenInbox && (
          <div className={actionBtnShell}>
            <button
              type="button"
              onClick={onOpenInbox}
              className={actionBtnClass}
              title="Report Summary Inbox"
              aria-label="Report Summary Inbox"
            >
              <Inbox className="w-3.5 h-3.5 stroke-[2.3] text-[#FF5A1F] dark:text-[#D8FF00]" />
              <span className="hidden sm:inline">Inbox</span>
              {typeof inboxBadgeCount === 'number' && inboxBadgeCount > 0 && (
                <span className="-skew-x-12 inline-flex items-center justify-center px-1.5 py-0.5 bg-[#FF5A1F] text-[#0E0E11] leading-none">
                  <span className="skew-x-12 font-mono text-[10px] font-black tabular-nums">
                    {inboxBadgeCount}
                  </span>
                </span>
              )}
            </button>
          </div>
        )}

        {onOpenHandOver && (
          <div className={actionBtnShell}>
            <button
              type="button"
              onClick={onOpenHandOver}
              className={actionBtnClass}
              title="Generate Teks Hand Over Call Center"
              aria-label="Generate Teks Hand Over Call Center"
            >
              <ClipboardCopy className="w-3.5 h-3.5 stroke-[2.3] text-[#FF5A1F] dark:text-[#D8FF00]" />
              <span className="hidden sm:inline">Hand Over</span>
            </button>
          </div>
        )}

        {/* User Profile — Chamfered Cartridge Avatar */}
        <div className="flex items-center gap-2.5 pl-2.5 sm:pl-3 border-l-2 border-[#D4D4CC] dark:border-[#2A2A35]">
          <div className="zzz-drop-shadow-sm shrink-0">
            <div className="w-9 h-9 zzz-chamfer-sm bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt flex items-center justify-center font-display font-black text-sm select-none">
              {user?.name ? user.name.charAt(0).toUpperCase() : <UserIcon className="w-4 h-4" />}
            </div>
          </div>
          <div className="leading-tight hidden md:block text-left">
            <span className="text-[13px] font-display font-extrabold text-[#0E0E11] dark:text-[#F4F4F6] block truncate max-w-[130px]">
              {user?.name || 'Engineer'}
            </span>
            <span className="text-[10px] font-mono font-bold text-[#FF5A1F] dark:text-[#D8FF00] block uppercase tracking-wider">
              {user?.role}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
