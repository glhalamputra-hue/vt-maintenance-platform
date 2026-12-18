import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  CornerDownLeft,
  Compass,
  Zap,
  Sparkles,
  X
} from 'lucide-react';
import { AppModule } from '../../types/index.js';
import {
  buildCommandItems,
  CommandCategory,
  CommandPaletteItem,
  filterCommandItems
} from '../../utils/commandPalette.js';
import { dispatchBangbooCommand } from '../../utils/bangbooPatrol.js';
import { playUiSound } from '../../utils/soundEffects.js';
import { ZzzHazardBar } from './ZzzChrome.js';
import { useTheme } from '../../context/ThemeContext.js';

interface ZzzCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  userRole?: string;
  isDark: boolean;
  onNavigate: (view: string, mod?: AppModule) => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onOpenInbox: () => void;
  onOpenHandOver: () => void;
  onOpenExport?: () => void;
}

const CATEGORY_ORDER: CommandCategory[] = ['Navigasi', 'Aksi Cepat', 'Bangboo Squad'];

/**
 * Dual-Skin Quick Command Palette (Ctrl+K / Cmd+K):
 * - Professional skin: clean Corporate Modern modal with Teal highlights, instant skin switch, no Bangboo actions
 * - ZZZ skin: chamfered Volt Lime Command Deck + Bangboo Squad mini-commands
 */
export const ZzzCommandPalette: React.FC<ZzzCommandPaletteProps> = ({
  isOpen,
  onClose,
  userRole,
  isDark,
  onNavigate,
  onToggleTheme,
  onRefresh,
  onOpenInbox,
  onOpenHandOver,
  onOpenExport
}) => {
  const { skin, isProfessional, toggleSkin } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const allItems = useMemo(() => {
    const built = buildCommandItems(userRole, isDark, skin);
    return onOpenExport ? built : built.filter((it) => it.actionId !== 'open-export');
  }, [userRole, isDark, skin, onOpenExport]);

  const filteredItems = useMemo(
    () => filterCommandItems(allItems, query),
    [allItems, query]
  );

  // Ordered flat list matching visual category grouping so ArrowUp/ArrowDown match DOM order
  const groupedSections = useMemo(() => {
    const groups: Array<{ category: CommandCategory; items: CommandPaletteItem[] }> = [];
    for (const cat of CATEGORY_ORDER) {
      const matching = filteredItems.filter((it) => it.category === cat);
      if (matching.length > 0) {
        groups.push({ category: cat, items: matching });
      }
    }
    return groups;
  }, [filteredItems]);

  const flatVisibleItems = useMemo(
    () => groupedSections.flatMap((g) => g.items),
    [groupedSections]
  );

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keep highlighted row scrolled into view
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-cmd-index="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  const executeItem = (item: CommandPaletteItem) => {
    onClose();

    if (item.targetView) {
      playUiSound('tab');
      onNavigate(item.targetView, item.targetModule);
      return;
    }

    switch (item.actionId) {
      case 'switch-skin':
        toggleSkin();
        break;
      case 'toggle-theme':
        playUiSound('tab');
        onToggleTheme();
        break;
      case 'refresh':
        playUiSound('palette');
        onRefresh();
        break;
      case 'open-inbox':
        playUiSound('palette');
        onOpenInbox();
        break;
      case 'open-handover':
        playUiSound('palette');
        onOpenHandOver();
        break;
      case 'open-export':
        playUiSound('palette');
        onOpenExport?.();
        break;
      case 'bangboo-rally':
        playUiSound('bangboo', { pitchBoost: 1.15 });
        dispatchBangbooCommand('rally');
        break;
      case 'bangboo-boost':
        playUiSound('bangboo', { pitchBoost: 1.28 });
        dispatchBangbooCommand('boost');
        break;
      case 'bangboo-snack':
        playUiSound('bangboo', { pitchBoost: 0.96 });
        dispatchBangbooCommand('snack');
        break;
      default:
        break;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (flatVisibleItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatVisibleItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatVisibleItems.length) % flatVisibleItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatVisibleItems[activeIndex];
      if (target) executeItem(target);
    }
  };

  const renderCategoryIcon = (cat: CommandCategory) => {
    if (isProfessional) {
      if (cat === 'Navigasi') return <Compass className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />;
      return <Zap className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />;
    }
    if (cat === 'Navigasi') return <Compass className="w-3.5 h-3.5 text-[#EA4A12] dark:text-[#D8FF00]" />;
    if (cat === 'Aksi Cepat') return <Zap className="w-3.5 h-3.5 text-[#EA4A12] dark:text-[#FF5A1F]" />;
    return <Sparkles className="w-3.5 h-3.5 text-[#EC4899]" />;
  };

  let runningIdx = 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-start justify-center pt-[10vh] sm:pt-[12vh] px-3 sm:px-4"
          data-testid="zzz-command-palette"
          onKeyDown={handleKeyDown}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className={
              isProfessional
                ? 'fixed inset-0 bg-[#0F172A]/45 dark:bg-black/70 backdrop-blur-[3px]'
                : 'fixed inset-0 bg-black/70 backdrop-blur-[2px]'
            }
          />

          {isProfessional ? (
            /* Corporate Modern Professional Command Palette */
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.985 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-[600px] rounded-2xl bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xl overflow-hidden flex flex-col"
            >
              {/* Search Header Row */}
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A]">
                <Search className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0 stroke-[2.25]" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari modul, halaman, tema, atau ganti skin..."
                  data-testid="zzz-command-input"
                  className="w-full !bg-transparent !border-0 !shadow-none outline-none text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B]"
                />
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md font-mono text-[10px] font-semibold bg-[#F1F5F9] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8] border border-[#E2E8F0] dark:border-[#334155] shrink-0">
                  ESC
                </kbd>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer"
                  aria-label="Close Command Palette"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Command Results List */}
              <div
                ref={listRef}
                className="max-h-[370px] overflow-y-auto p-2.5 space-y-3 bg-[#F8FAFC] dark:bg-[#0B1120]"
              >
                {groupedSections.length === 0 ? (
                  <div className="py-10 text-center space-y-1">
                    <div className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      Perintah tidak ditemukan
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Coba ketik &ldquo;pm&rdquo;, &ldquo;breakdown&rdquo;, &ldquo;tema&rdquo;, atau &ldquo;skin&rdquo;
                    </p>
                  </div>
                ) : (
                  groupedSections.map((group) => (
                    <div key={group.category} className="space-y-1">
                      <div className="flex items-center gap-1.5 px-2.5 pt-1 pb-0.5">
                        {renderCategoryIcon(group.category)}
                        <span className="text-[11px] font-semibold tracking-wider uppercase text-[#64748B] dark:text-[#94A3B8]">
                          {group.category}
                        </span>
                      </div>
                      {group.items.map((item) => {
                        const idx = runningIdx++;
                        const isActive = idx === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-cmd-index={idx}
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => executeItem(item)}
                            className={`w-full rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer border ${
                              isActive
                                ? 'bg-[#0F766E] dark:bg-[#14B8A6] text-white dark:text-[#042F2E] border-transparent shadow-sm'
                                : 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0F766E]/40 dark:hover:border-[#14B8A6]/50'
                            }`}
                          >
                            <div className="min-w-0 flex items-center gap-2.5">
                              {item.badge && (
                                <span
                                  className={`px-1.5 py-0.5 rounded-md font-mono text-[9.5px] font-bold tracking-wider uppercase shrink-0 ${
                                    isActive
                                      ? 'bg-white/20 dark:bg-[#042F2E]/20 text-white dark:text-[#042F2E]'
                                      : 'bg-[#F0FDFA] dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#2DD4BF] border border-[#CCFBF1] dark:border-[#14B8A6]/30'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="font-display text-[13px] font-bold leading-tight truncate">
                                  {item.label}
                                </div>
                                <div
                                  className={`text-[11px] font-normal truncate mt-0.5 ${
                                    isActive
                                      ? 'text-white/85 dark:text-[#042F2E]/80'
                                      : 'text-[#64748B] dark:text-[#94A3B8]'
                                  }`}
                                >
                                  {item.subtitle}
                                </div>
                              </div>
                            </div>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase shrink-0">
                                <span>Buka</span>
                                <CornerDownLeft className="w-3.5 h-3.5 stroke-[2.25]" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>

              {/* Footer Shortcut Hints */}
              <div className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-[#0F172A] border-t border-[#E2E8F0] dark:border-[#1E293B] text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                <div className="flex items-center gap-3">
                  <span>↑↓ Pilih</span>
                  <span>↵ Jalankan</span>
                  <span>ESC Tutup</span>
                </div>
                <span className="font-mono text-[10.5px]">{flatVisibleItems.length} perintah</span>
              </div>
            </motion.div>
          ) : (
            /* Chamfered ZZZ Command Deck */
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.965 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 480, damping: 30 }}
              className="relative z-10 w-full max-w-[600px]"
            >
              {/* Hard Offset Comic Shadow */}
              <div
                aria-hidden="true"
                className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[6px] translate-y-[6px] bg-black/90"
              />

              {/* Outer Chamfer Frame */}
              <div className="relative zzz-chamfer-panel p-[2px] bg-[#0E0E11] dark:bg-[#D8FF00]">
                <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#14141A] overflow-hidden flex flex-col">
                  {/* Top ZZZ Header Strip */}
                  <div className="flex items-center justify-between px-4 py-2 bg-[#EAEAE2] dark:bg-[#1C1C26] border-b-2 border-[#D4D4CC] dark:border-[#2C2C3A]">
                    <div className="flex items-center gap-2">
                      <ZzzHazardBar tone="volt" className="w-8 h-2.5" />
                      <span className="font-display text-[11px] font-black tracking-wider uppercase text-[#0E0E11] dark:text-[#D8FF00]">
                        HDD QUICK COMMAND
                      </span>
                    </div>
                    <button
                      type="button"
                      data-zzz-custom-sound="true"
                      onClick={onClose}
                      className="zzz-chamfer-sm p-1 text-[#52525E] dark:text-[#9A9AA8] hover:bg-[#D8FF00] hover:text-[#0E0E11] transition-colors cursor-pointer"
                      aria-label="Close Command Palette"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Search Input Row */}
                  <div className="flex items-center gap-3 px-4 py-3 border-b border-[#D4D4CC] dark:border-[#282836] bg-white dark:bg-[#14141A]">
                    <Search className="w-4 h-4 text-[#EA4A12] dark:text-[#D8FF00] shrink-0 stroke-[2.5]" />
                    <input
                      ref={inputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Cari modul, halaman, tema, skin, atau perintah Bangboo..."
                      data-testid="zzz-command-input"
                      className="w-full !bg-transparent !border-0 !shadow-none outline-none text-sm font-semibold text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#6E6E7C] dark:placeholder:text-[#7E7E90]"
                    />
                    <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 font-mono text-[10px] font-bold bg-[#EAEAE2] dark:bg-[#232330] text-[#3F3F4A] dark:text-[#A4A4B4] border border-[#C8C8BE] dark:border-[#343446] shrink-0">
                      ESC
                    </kbd>
                  </div>

                  {/* Command Results List */}
                  <div
                    ref={listRef}
                    className="max-h-[360px] overflow-y-auto p-2 space-y-2.5 bg-[#F7F7F2] dark:bg-[#111116]"
                  >
                    {groupedSections.length === 0 ? (
                      <div className="py-10 text-center space-y-1">
                        <div className="font-display text-sm font-black text-[#0E0E11] dark:text-[#F4F4F6]">
                          Perintah tidak ditemukan
                        </div>
                        <p className="text-xs font-mono text-[#52525E] dark:text-[#8E8E9E]">
                          Coba ketik &ldquo;pm&rdquo;, &ldquo;breakdown&rdquo;, &ldquo;skin&rdquo;, atau &ldquo;bangboo&rdquo;
                        </p>
                      </div>
                    ) : (
                      groupedSections.map((group) => (
                        <div key={group.category} className="space-y-1">
                          <div className="flex items-center gap-1.5 px-2.5 pt-1 pb-0.5">
                            {renderCategoryIcon(group.category)}
                            <span className="font-mono text-[10px] font-black tracking-widest uppercase text-[#52525E] dark:text-[#8E8E9E]">
                              {group.category}
                            </span>
                          </div>
                          {group.items.map((item) => {
                            const idx = runningIdx++;
                            const isActive = idx === activeIndex;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                data-cmd-index={idx}
                                data-zzz-custom-sound="true"
                                onMouseEnter={() => setActiveIndex(idx)}
                                onClick={() => executeItem(item)}
                                className={`w-full zzz-chamfer-sm px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer border ${
                                  isActive
                                    ? 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt border-[#0E0E11] shadow-[2px_2px_0_#000]'
                                    : 'bg-white dark:bg-[#17171F] text-[#0E0E11] dark:text-[#F4F4F6] border-[#E0E0D8] dark:border-[#242430] hover:border-[#D8FF00]'
                                }`}
                              >
                                <div className="min-w-0 flex items-center gap-2.5">
                                  {item.badge && (
                                    <span
                                      className={`px-1.5 py-0.5 font-mono text-[9.5px] font-black tracking-wider uppercase border shrink-0 ${
                                        isActive
                                          ? 'bg-[#0E0E11] text-[#D8FF00] zzz-volt-on-ink border-[#0E0E11]'
                                          : 'bg-[#EAEAE2] dark:bg-[#232330] text-[#0E0E11] dark:text-[#D8FF00] border-[#C8C8BE] dark:border-[#343446]'
                                      }`}
                                    >
                                      {item.badge}
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <div className="font-display text-[13px] font-black leading-tight truncate">
                                      {item.label}
                                    </div>
                                    <div
                                      className={`text-[11px] font-medium truncate mt-0.5 ${
                                        isActive
                                          ? 'text-[#0E0E11]/80'
                                          : 'text-[#52525E] dark:text-[#8E8E9E]'
                                      }`}
                                    >
                                      {item.subtitle}
                                    </div>
                                  </div>
                                </div>
                                {isActive && (
                                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-black uppercase shrink-0">
                                    <span>RUN</span>
                                    <CornerDownLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Footer Shortcut Hints */}
                  <div className="flex items-center justify-between px-4 py-2 bg-[#EAEAE2] dark:bg-[#1A1A22] border-t border-[#D4D4CC] dark:border-[#2A2A35] text-[10px] font-mono font-bold text-[#52525E] dark:text-[#8E8E9E]">
                    <div className="flex items-center gap-3">
                      <span>↑↓ Pilih</span>
                      <span>↵ Jalankan</span>
                      <span>ESC Tutup</span>
                    </div>
                    <span>{flatVisibleItems.length} perintah</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
};
