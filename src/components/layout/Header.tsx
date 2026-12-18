import React, { useEffect, useMemo, useState } from 'react';
import {
  Menu,
  RefreshCw,
  FileDown,
  Inbox,
  User as UserIcon,
  ClipboardCopy,
  Search
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext.js';
import { useTheme } from '../../context/ThemeContext.js';
import { AppModule } from '../../types/index.js';
import { SPRING_SNAPPY } from '../common/PlayfulMotion.js';
import { ZzzHazardBar } from '../common/ZzzChrome.js';
import { playUiSound } from '../../utils/soundEffects.js';

interface HeaderProps {
  title: string;
  subtitle?: string;
  activeModule?: AppModule;
  onOpenMobile: () => void;
  onRefresh?: () => void;
  onExport?: () => void;
  onOpenInbox?: () => void;
  onOpenHandOver?: () => void;
  onOpenCommandPalette?: () => void;
  inboxBadgeCount?: number;
  openTicketCount?: number;
  pendingApprovalCount?: number;
  pendingPmApprovalCount?: number;
  pendingCategorizationCount?: number;
}

const MODULE_CODE_LABEL: Record<AppModule, string> = {
  'call-center': 'CALL CENTER',
  'part-replacement': 'PART TRACKER',
  'report-category': 'BREAKDOWN',
  'preventive-maintenance': 'PM SCHEDULE',
  'vendor-kpi': 'VENDOR KPI'
};

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle = 'Vertical Transit Engineering · Grand Indonesia',
  activeModule = 'call-center',
  onOpenMobile,
  onRefresh,
  onExport,
  onOpenInbox,
  onOpenHandOver,
  onOpenCommandPalette,
  inboxBadgeCount,
  openTicketCount = 0,
  pendingApprovalCount = 0,
  pendingPmApprovalCount = 0,
  pendingCategorizationCount = 0
}) => {
  const { user } = useAuth();
  const { isProfessional, capabilities } = useTheme();
  const [refreshSpins, setRefreshSpins] = useState(0);
  const [tickerIdx, setTickerIdx] = useState(0);
  const isPartModule = activeModule === 'part-replacement';
  const isCategoryModule = activeModule === 'report-category';
  const isPmModule = activeModule === 'preventive-maintenance';

  const tickerItems = useMemo(() => {
    const items: Array<{ label: string; value: string; tone: 'orange' | 'volt' | 'mint' }> = [
      {
        label: 'OPEN TICKETS',
        value: `${openTicketCount} ACTIVE`,
        tone: openTicketCount > 0 ? 'orange' : 'mint'
      },
      {
        label: 'MODULE',
        value: MODULE_CODE_LABEL[activeModule] || 'OPERATIONS',
        tone: 'volt'
      }
    ];

    if (pendingApprovalCount > 0) {
      items.push({
        label: 'CC APPROVAL',
        value: `${pendingApprovalCount} PENDING`,
        tone: 'orange'
      });
    }
    if (pendingPmApprovalCount > 0) {
      items.push({
        label: 'PM APPROVAL',
        value: `${pendingPmApprovalCount} PENDING`,
        tone: 'orange'
      });
    }
    if (pendingCategorizationCount > 0) {
      items.push({
        label: 'NEED CATEGORY',
        value: `${pendingCategorizationCount} ITEMS`,
        tone: 'volt'
      });
    }

    return items;
  }, [
    openTicketCount,
    pendingApprovalCount,
    pendingPmApprovalCount,
    pendingCategorizationCount,
    activeModule
  ]);

  useEffect(() => {
    if (!capabilities.enableHeaderRadar || tickerItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerItems.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [capabilities.enableHeaderRadar, tickerItems.length]);

  const currentTicker = tickerItems[tickerIdx % tickerItems.length];

  const handleRefreshClick = () => {
    setRefreshSpins((s) => s + 1);
    onRefresh?.();
  };

  const actionBtnShell = isProfessional ? 'shrink-0' : 'zzz-drop-shadow-sm shrink-0';
  const actionBtnClass = isProfessional
    ? 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-[#0F766E]/50 dark:hover:border-[#14B8A6]/50 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-2xs'
    : 'zzz-arcade-btn flex items-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-display font-extrabold text-[#0E0E11] dark:text-[#F4F4F6] bg-[#EAEAE2] dark:bg-[#1E1E28] hover:bg-[#D8FF00] hover:text-[#0E0E11] dark:hover:bg-[#272736] whitespace-nowrap shrink-0 cursor-pointer border-t border-l border-[#FFFFFF]/15';

  const iconAccentClass = isProfessional
    ? 'w-3.5 h-3.5 stroke-[2.1] text-[#0F766E] dark:text-[#2DD4BF]'
    : 'w-3.5 h-3.5 stroke-[2.3] text-[#FF5A1F] dark:text-[#D8FF00]';

  return (
    <header
      className={`h-[72px] px-4 sm:px-5 xl:px-6 flex items-center justify-between gap-2.5 sticky top-0 z-30 shrink-0 w-full relative overflow-hidden ${
        isProfessional
          ? 'bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800'
          : 'bg-white dark:bg-[#141419] border-b-2 border-[#D4D4CC] dark:border-[#2A2A35]'
      }`}
    >
      {/* ZZZ Halftone & Scanline Wash (ZZZ Skin Only) */}
      {!isProfessional && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 w-44 h-full zzz-halftone-corner opacity-35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 zzz-crt-scanlines opacity-25"
          />
        </>
      )}

      {/* Left: Mobile Menu Trigger + Title */}
      <div className="relative z-10 flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobile}
          className={`p-2 -ml-1 lg:hidden shrink-0 cursor-pointer transition-colors ${
            isProfessional
              ? 'rounded-lg text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
              : 'zzz-arcade-btn text-[#52525E] dark:text-[#F4F4F6] bg-[#EAEAE2] dark:bg-[#1E1E28] hover:bg-[#D8FF00] hover:text-[#0E0E11]'
          }`}
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5 stroke-[2.2]" />
        </button>

        {/* Title Marker */}
        {isProfessional ? (
          <div
            className="hidden sm:block w-1 h-7 rounded-full bg-[#0F766E] dark:bg-[#14B8A6] shrink-0"
            aria-hidden="true"
          />
        ) : (
          <div className="hidden sm:flex flex-col gap-1 shrink-0" aria-hidden="true">
            <span className="w-1.5 h-4 bg-[#D8FF00] -skew-x-12 block" />
            <span className="w-1.5 h-2 bg-[#FF5A1F] -skew-x-12 block" />
          </div>
        )}

        <div className="min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            <motion.h1
              key={title}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRING_SNAPPY}
              className={`leading-tight truncate tracking-tight ${
                isProfessional
                  ? 'text-[16px] sm:text-[18px] 2xl:text-[19px] font-bold text-[#0F172A] dark:text-[#F8FAFC]'
                  : 'font-display text-[16px] sm:text-[18px] 2xl:text-[20px] font-black text-[#0E0E11] dark:text-[#F4F4F6]'
              }`}
            >
              {title}
            </motion.h1>
            {!isProfessional && (
              <ZzzHazardBar tone="volt" className="hidden 2xl:inline-block w-9 h-2 opacity-80" />
            )}
          </div>
          <p
            className={`text-[11px] leading-tight truncate mt-0.5 ${
              isProfessional
                ? 'font-medium text-slate-500 dark:text-slate-400'
                : 'font-mono font-medium text-[#52525E] dark:text-[#8E8E9E]'
            }`}
          >
            {subtitle}
          </p>
        </div>
      </div>

      {/* Center-Right: Compact ZZZ Operational Mini-Radar + Live Status Ticker (ZZZ Skin Only) */}
      {capabilities.enableHeaderRadar && (
        <div
          className="relative z-10 hidden xl:flex items-center gap-2 px-2.5 py-1.5 zzz-chamfer-sm bg-[#F2F2ED] dark:bg-[#0E0E13] border border-[#D4D4CC] dark:border-[#2C2C3A] shrink-0 overflow-hidden cursor-pointer hover:border-[#EA4A12] dark:hover:border-[#D8FF00] transition-colors"
          data-testid="header-radar-ticker"
          onClick={() => {
            playUiSound('tab');
            onOpenInbox?.();
          }}
          title="Ringkasan operasional langsung — klik untuk membuka Inbox"
        >
          <div className="relative w-5 h-5 shrink-0 flex items-center justify-center" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" className="overflow-visible">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeOpacity="0.24" strokeWidth="1.2" className="text-[#0E0E11] dark:text-[#D8FF00]" />
              <circle cx="12" cy="12" r="5.5" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" className="text-[#0E0E11] dark:text-[#D8FF00]" />
              <line x1="12" y1="2" x2="12" y2="22" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" className="text-[#0E0E11] dark:text-[#D8FF00]" />
              <line x1="2" y1="12" x2="22" y2="12" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" className="text-[#0E0E11] dark:text-[#D8FF00]" />
              <g className="zzz-radar-sweep">
                <path
                  d="M12 12 L12 2 A10 10 0 0 1 20.6 7 Z"
                  fill={openTicketCount > 0 ? '#FF5A1F' : '#22C55E'}
                  fillOpacity="0.45"
                />
                <line
                  x1="12"
                  y1="12"
                  x2="12"
                  y2="2"
                  stroke={openTicketCount > 0 ? '#FF5A1F' : '#22C55E'}
                  strokeWidth="1.6"
                />
              </g>
              <circle cx="12" cy="12" r="1.8" fill={openTicketCount > 0 ? '#FF5A1F' : '#22C55E'} />
            </svg>
          </div>

          <div className="min-w-[104px] max-w-[126px] overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${currentTicker.label}-${currentTicker.value}`}
                initial={{ opacity: 0, y: 7 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -7 }}
                transition={{ duration: 0.2 }}
                className="leading-tight"
              >
                <div className="text-[8.5px] font-mono font-bold tracking-wider uppercase text-[#52525E] dark:text-[#8E8E9E] truncate">
                  {currentTicker.label}
                </div>
                <div
                  className={`text-[10.5px] font-display font-black tracking-wide uppercase truncate ${
                    currentTicker.tone === 'orange'
                      ? 'text-[#EA4A12] dark:text-[#FF7847]'
                      : currentTicker.tone === 'mint'
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : 'text-[#0E0E11] dark:text-[#D8FF00]'
                  }`}
                >
                  {currentTicker.value}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Right Controls */}
      <div className="relative z-10 flex items-center gap-1.5 sm:gap-2 shrink-0">
        {onOpenCommandPalette && (
          <div className={actionBtnShell}>
            <button
              type="button"
              data-testid="header-command-palette-btn"
              data-zzz-custom-sound="true"
              onClick={onOpenCommandPalette}
              className={actionBtnClass}
              title="Buka Quick Command Palette (Ctrl+K)"
              aria-label="Buka Quick Command Palette"
            >
              <Search
                className={
                  isProfessional
                    ? 'w-3.5 h-3.5 stroke-[2.2] text-[#0F766E] dark:text-[#2DD4BF]'
                    : 'w-3.5 h-3.5 stroke-[2.5] text-[#EA4A12] dark:text-[#D8FF00]'
                }
              />
              {isProfessional ? (
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 leading-none">
                  Ctrl+K
                </kbd>
              ) : (
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 font-mono text-[9.5px] font-black bg-[#16161B] text-[#D8FF00] zzz-volt-on-ink border border-[#0E0E11] leading-none">
                  Ctrl+K
                </kbd>
              )}
            </button>
          </div>
        )}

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
                <RefreshCw className={iconAccentClass} />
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
              <FileDown className={iconAccentClass} />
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
              <Inbox className={iconAccentClass} />
              <span className="hidden sm:inline">Inbox</span>
              {typeof inboxBadgeCount === 'number' && inboxBadgeCount > 0 && (
                isProfessional ? (
                  <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-amber-500 text-white font-mono text-[10px] font-bold tabular-nums leading-none">
                    {inboxBadgeCount}
                  </span>
                ) : (
                  <span className="-skew-x-12 inline-flex items-center justify-center px-1.5 py-0.5 bg-[#FF5A1F] text-[#0E0E11] leading-none">
                    <span className="skew-x-12 font-mono text-[10px] font-black tabular-nums">
                      {inboxBadgeCount}
                    </span>
                  </span>
                )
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
              <ClipboardCopy className={iconAccentClass} />
              <span className="hidden sm:inline">Hand Over</span>
            </button>
          </div>
        )}

        {/* User Profile */}
        <div
          className={`flex items-center gap-2.5 pl-2.5 sm:pl-3 ${
            isProfessional
              ? 'border-l border-slate-200 dark:border-slate-800'
              : 'border-l-2 border-[#D4D4CC] dark:border-[#2A2A35]'
          }`}
        >
          {isProfessional ? (
            <div className="w-9 h-9 rounded-full bg-[#0F766E] dark:bg-[#0D9488] text-white flex items-center justify-center font-bold text-sm select-none shrink-0 shadow-xs">
              {user?.name ? user.name.charAt(0).toUpperCase() : <UserIcon className="w-4 h-4" />}
            </div>
          ) : (
            <div className="zzz-drop-shadow-sm shrink-0">
              <div className="w-9 h-9 zzz-chamfer-sm bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt flex items-center justify-center font-display font-black text-sm select-none">
                {user?.name ? user.name.charAt(0).toUpperCase() : <UserIcon className="w-4 h-4" />}
              </div>
            </div>
          )}
          <div className="leading-tight hidden md:block text-left">
            <span
              className={`text-[13px] block truncate max-w-[130px] ${
                isProfessional
                  ? 'font-semibold text-[#0F172A] dark:text-[#F8FAFC]'
                  : 'font-display font-extrabold text-[#0E0E11] dark:text-[#F4F4F6]'
              }`}
            >
              {user?.name || 'Engineer'}
            </span>
            <span
              className={`text-[10px] font-mono font-bold block uppercase tracking-wider ${
                isProfessional
                  ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                  : 'text-[#FF5A1F] dark:text-[#D8FF00]'
              }`}
            >
              {user?.role}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
