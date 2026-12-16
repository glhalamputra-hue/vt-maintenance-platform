import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  PlusCircle,
  Database,
  Users,
  ScrollText,
  LogOut,
  Image as ImageIcon,
  Moon,
  Sun,
  Headphones,
  Wrench,
  ClipboardList,
  TableProperties,
  Layers,
  Tag,
  AlertTriangle,
  ListFilter,
  ClipboardCheck,
  Settings,
  ChevronUp,
  CalendarDays,
  Award,
  BarChart3,
  Scale,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  MousePointer2
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext.js';
import { useLogo } from '../../context/LogoContext.js';
import { useTheme } from '../../context/ThemeContext.js';
import { GrandIndonesiaLogo } from '../common/GrandIndonesiaLogo.js';
import { SPRING_BOUNCY, SPRING_SNAPPY } from '../common/PlayfulMotion.js';
import { AppModule } from '../../types/index.js';
import {
  isSoundEnabled,
  playSuccessSound,
  setSoundEnabled,
  subscribeSoundPreference
} from '../../utils/soundEffects.js';
import {
  isCustomCursorEnabled,
  setCustomCursorEnabled,
  subscribeCustomCursorPreference
} from '../common/CustomCursorOverlay.js';
import { SidebarBangbooPatrol } from './SidebarBangbooPatrol.js';

interface SidebarProps {
  activeModule: AppModule;
  onSwitchModule: (module: AppModule) => void;
  currentView: string;
  onNavigate: (view: string) => void;
  openTicketCount: number;
  pendingApprovalCount?: number;
  pendingCategorizationCount?: number;
  pendingPmApprovalCount?: number;
  openVendorKpiActionsCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSwitchModule,
  currentView,
  onNavigate,
  openTicketCount,
  pendingApprovalCount = 0,
  pendingCategorizationCount = 0,
  pendingPmApprovalCount = 0,
  openVendorKpiActionsCount = 0,
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse
}) => {
  const { user, logout } = useAuth();
  const { openLogoModal } = useLogo();
  const { isDark, toggleTheme } = useTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [cursorOn, setCursorOn] = useState<boolean>(() => isCustomCursorEnabled());
  const settingsRef = useRef<HTMLDivElement>(null);
  const isPrivileged = user?.role === 'Admin' || user?.role === 'Coordinator';

  useEffect(() => {
    const unsubSound = subscribeSoundPreference(setSoundOn);
    const unsubCursor = subscribeCustomCursorPreference(setCursorOn);
    return () => {
      unsubSound();
      unsubCursor();
    };
  }, []);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    if (next) {
      playSuccessSound('save', { force: true });
    }
  };

  const handleToggleCursor = () => {
    setCustomCursorEnabled(!cursorOn);
  };

  const isPartModule = activeModule === 'part-replacement';
  const isCategoryModule = activeModule === 'report-category';
  const isPmModule = activeModule === 'preventive-maintenance';
  const isVendorKpiModule = activeModule === 'vendor-kpi';
  const isCallCenterModule = activeModule === 'call-center';

  useEffect(() => {
    if (!settingsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsOpen]);

  const borderClass = 'border-[#D4D4CC] dark:border-[#2A2A35]';
  const primaryTextClass = 'text-[#0E0E11] dark:text-[#F4F4F6]';
  const mutedTextClass = 'text-[#52525E] dark:text-[#9A9AA8]';
  const subtleBgClass = 'bg-[#F2F2ED] dark:bg-[#0E0E11]';
  const inactiveNavClass =
    'text-[#3F3F4A] dark:text-[#B4B4C2] hover:bg-[#EAEAE2] dark:hover:bg-[#1E1E26] hover:text-[#0E0E11] dark:hover:text-[#F4F4F6]';

  const handleNav = (view: string) => {
    setSettingsOpen(false);
    onNavigate(view);
    onCloseMobile();
  };

  const handleModuleSwitch = (mod: AppModule) => {
    setSettingsOpen(false);
    onSwitchModule(mod);
    onCloseMobile();
  };

  interface NavItem {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeColor?: string;
  }

  const rawCallCenterItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'create-ticket', label: 'Create Report', icon: PlusCircle },
    {
      id: 'open-status',
      label: 'Active Reports',
      icon: AlertCircle,
      badge: openTicketCount,
      badgeColor: 'bg-[#FF5A1F] text-[#0E0E11]'
    },
    {
      id: 'close-status',
      label: 'Completed Reports',
      icon: CheckCircle2,
      badge:
        user?.role === 'Coordinator' && pendingCategorizationCount > 0
          ? pendingCategorizationCount
          : user?.role === 'Admin' && pendingApprovalCount > 0
          ? pendingApprovalCount
          : undefined,
      badgeColor: 'bg-[#F59E0B] text-[#0E0E11]'
    },
    { id: 'all-reports', label: 'All Reports', icon: FileSpreadsheet }
  ];

  const rawPartItems: NavItem[] = [
    { id: 'part-dashboard', label: 'Part Dashboard', icon: LayoutDashboard },
    { id: 'part-create', label: 'Add Part Replacement', icon: PlusCircle },
    { id: 'part-summary', label: 'Part Summary', icon: TableProperties },
    { id: 'part-unit-summary', label: 'Unit Summary', icon: Layers },
    { id: 'part-all', label: 'All Part Reports', icon: ClipboardList }
  ];

  const categoryItems: NavItem[] = [
    { id: 'cat-dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'cat-breakdown', label: 'Breakdown Focus', icon: AlertTriangle },
    { id: 'cat-calendar', label: 'Breakdown Calendar', icon: CalendarDays },
    {
      id: 'cat-all',
      label: 'All Report Category',
      icon: ListFilter,
      badge:
        isPrivileged && pendingCategorizationCount > 0
          ? pendingCategorizationCount
          : undefined,
      badgeColor: 'bg-[#F59E0B] text-[#0E0E11]'
    }
  ];

  const vendorKpiItems: NavItem[] = [
    { id: 'vendor-kpi-overview', label: 'KPI Overview', icon: LayoutDashboard },
    { id: 'vendor-kpi-scorecard', label: 'Scorecard & Analytics', icon: BarChart3 },
    { id: 'vendor-kpi-calendar', label: 'Compliance Calendar', icon: CalendarDays },
    {
      id: 'vendor-kpi-penalties',
      label: 'Penalties & Actions',
      icon: Scale,
      badge: openVendorKpiActionsCount > 0 ? openVendorKpiActionsCount : undefined,
      badgeColor: 'bg-[#FF5A1F] text-[#0E0E11]'
    },
    ...(isPrivileged
      ? [{ id: 'vendor-kpi-config', label: 'Input & Contract Config', icon: SlidersHorizontal }]
      : [])
  ];

  const rawPmItems: NavItem[] = [
    { id: 'pm-dashboard', label: 'PM Dashboard', icon: LayoutDashboard },
    { id: 'pm-schedule', label: 'PM Schedule', icon: CalendarDays },
    { id: 'pm-create', label: 'Create PM Report', icon: PlusCircle },
    {
      id: 'pm-all',
      label: 'All PM Reports',
      icon: ClipboardCheck,
      badge:
        isPrivileged && pendingPmApprovalCount > 0
          ? pendingPmApprovalCount
          : undefined,
      badgeColor: 'bg-[#F59E0B] text-[#0E0E11]'
    }
  ];

  const callCenterItems =
    user?.role === 'Vendor'
      ? rawCallCenterItems.filter((item) => item.id !== 'create-ticket')
      : rawCallCenterItems;

  const partItems =
    user?.role === 'Vendor'
      ? rawPartItems.filter((item) => item.id !== 'part-create')
      : rawPartItems;

  const pmItems =
    user?.role === 'Vendor'
      ? rawPmItems.filter((item) => item.id !== 'pm-create')
      : rawPmItems;

  const activeNavItems = isPartModule
    ? partItems
    : isCategoryModule
    ? categoryItems
    : isPmModule
    ? pmItems
    : isVendorKpiModule
    ? vendorKpiItems
    : callCenterItems;

  const moduleButtons: Array<{
    id: AppModule;
    label: string;
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
  }> = [
    { id: 'call-center', label: 'Call Center', title: 'Call Center Reporting', icon: Headphones, active: isCallCenterModule },
    { id: 'part-replacement', label: 'Part Report', title: 'Part Replacement Reporting', icon: Wrench, active: isPartModule },
    { id: 'report-category', label: 'Breakdown', title: 'Report Category & Breakdown Analytics', icon: Tag, active: isCategoryModule },
    { id: 'preventive-maintenance', label: 'Maintenance', title: 'Preventive Maintenance', icon: ClipboardCheck, active: isPmModule },
    { id: 'vendor-kpi', label: 'Vendor KPI', title: 'Vendor KPI & Performance', icon: Award, active: isVendorKpiModule }
  ];

  const adminItems = [
    { id: 'master-data', label: 'Master Data', icon: Database },
    { id: 'user-management', label: 'User Management', icon: Users },
    { id: 'audit-logs', label: 'Audit Log', icon: ScrollText }
  ];

  const isAdminViewActive = adminItems.some((item) => item.id === currentView);

  return (
    <>
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="vt-mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
            onClick={onCloseMobile}
          />
        )}
      </AnimatePresence>

      {/* ZZZ Neo-Brutalist Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 bg-white dark:bg-[#141419] ${primaryTextClass} border-r-2 ${borderClass} flex flex-col transition-all duration-200 ease-in-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 w-[252px]' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[76px]' : 'lg:w-[252px]'}`}
      >
        {/* Thin ZZZ Top Accent Stripe */}
        <div className="h-1 w-full zzz-hazard-stripe shrink-0" />

        {/* Header with Logo */}
        <div
          className={`h-[72px] px-3 border-b-2 ${borderClass} flex items-center shrink-0 ${
            collapsed ? 'justify-center' : 'justify-between px-4'
          }`}
        >
          <GrandIndonesiaLogo
            variant="sidebar"
            isCollapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
            subtitle={
              isPartModule
                ? 'Part Replacement'
                : isCategoryModule
                ? 'Report Category'
                : isPmModule
                ? 'Preventive Maintenance'
                : isVendorKpiModule
                ? 'Vendor KPI & Performance'
                : 'Call Center Vendor'
            }
          />
        </div>

        {/* Module Switcher — ZZZ Volt Lime Active Block */}
        <div className={`px-3 pt-3 pb-3 border-b-2 ${borderClass}`}>
          {collapsed ? (
            <div className="flex flex-col gap-1.5 items-center">
              {moduleButtons.map((mod) => {
                const ModIcon = mod.icon;
                return (
                  <motion.button
                    key={mod.id}
                    type="button"
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => handleModuleSwitch(mod.id)}
                    title={mod.title}
                    className={`w-10 h-9 rounded-[8px] flex items-center justify-center transition-colors cursor-pointer relative border ${
                      mod.active
                        ? 'zzz-ink-on-volt border-[#0E0E11]'
                        : `${subtleBgClass} ${mutedTextClass} border-transparent hover:border-[#D8FF00]/60 hover:text-[#0E0E11] dark:hover:text-[#D8FF00]`
                    }`}
                  >
                    {mod.active && (
                      <motion.span
                        layoutId="vt-sidebar-module-pill-collapsed"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-[7px] bg-[#D8FF00] pointer-events-none"
                      />
                    )}
                    <ModIcon className="w-4 h-4 stroke-[2.2] relative z-10" />
                  </motion.button>
                );
              })}
            </div>
          ) : (
            <div className={`grid grid-cols-2 gap-1.5 p-1.5 ${subtleBgClass} border-2 ${borderClass} zzz-chamfer-sm`}>
              {moduleButtons.map((mod) => {
                const ModIcon = mod.icon;
                return (
                  <motion.button
                    key={mod.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleModuleSwitch(mod.id)}
                    title={mod.title}
                    className={`flex items-center justify-start gap-1 py-2 px-1.5 zzz-chamfer-sm text-[10.5px] font-display font-extrabold tracking-tight transition-colors cursor-pointer relative ${
                      mod.active
                        ? 'zzz-ink-on-volt'
                        : `${mutedTextClass} hover:text-[#0E0E11] dark:hover:text-[#F4F4F6] hover:bg-white/60 dark:hover:bg-[#1E1E26]`
                    }`}
                  >
                    {mod.active && (
                      <motion.span
                        layoutId="vt-sidebar-module-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 zzz-arcade-btn bg-[#D8FF00] pointer-events-none"
                      />
                    )}
                    <ModIcon className="w-3.5 h-3.5 shrink-0 stroke-[2.2] relative z-10" />
                    <span className="truncate relative z-10">{mod.label}</span>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Navigation Menu + Bottom Bangboo Patrol Zone */}
        <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col">
          <div>
            {!collapsed && (
              <div className={`text-[11px] font-mono font-bold ${mutedTextClass} tracking-wide px-2 mb-2.5 flex items-center justify-between gap-2`}>
                <span className="truncate uppercase">
                  {isPartModule
                    ? 'Part Replacement'
                    : isCategoryModule
                    ? 'Report Category'
                    : isPmModule
                    ? 'Preventive Maint.'
                    : isVendorKpiModule
                    ? 'Vendor Performance'
                    : 'Monitoring'}
                </span>
                <span className="zzz-hazard-stripe w-8 h-2 shrink-0 border border-[#0E0E11]" aria-hidden="true" />
              </div>
            )}
            <motion.nav
              key={activeModule}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={SPRING_SNAPPY}
              className="space-y-1.5"
            >
              {activeNavItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  currentView === item.id ||
                  (item.id === 'part-all' && currentView === 'part-detail') ||
                  (item.id === 'pm-all' && currentView === 'pm-detail');
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileHover={{ x: collapsed ? 0 : 2 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => handleNav(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`w-full flex items-center zzz-chamfer-sm text-[13px] transition-colors cursor-pointer relative ${
                      collapsed ? 'justify-center p-2' : 'justify-between px-3 py-2.5'
                    } ${isActive ? 'zzz-ink-on-volt font-display font-black' : `font-medium ${inactiveNavClass}`}`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={`vt-sidebar-nav-active-${activeModule}`}
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 zzz-arcade-btn bg-[#D8FF00] pointer-events-none"
                      />
                    )}
                    <div className="flex items-center gap-2.5 min-w-0 relative z-10">
                      <Icon
                        className={`w-4 h-4 shrink-0 stroke-[2.2] ${
                          isActive ? 'text-[#0E0E11]' : mutedTextClass
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!collapsed && typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className={`relative z-10 -skew-x-12 inline-flex items-center justify-center px-1.5 py-0.5 shrink-0 ${
                          isActive
                            ? 'bg-[#0E0E11] zzz-volt-on-ink'
                            : item.badgeColor || 'bg-[#FF5A1F] text-[#0E0E11]'
                        }`}
                      >
                        <span className="skew-x-12 text-[10px] font-mono font-black tabular-nums leading-none">
                          {item.badge}
                        </span>
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </motion.nav>
          </div>

          <SidebarBangbooPatrol collapsed={collapsed} />
        </div>

        {/* Bottom Navigation */}
        <div className={`p-3 border-t-2 ${borderClass} ${subtleBgClass} space-y-2`}>
          <div ref={settingsRef} className="relative">
            <AnimatePresence>
              {settingsOpen && (
                <motion.div
                  key="vt-settings-popover"
                  initial={{ opacity: 0, scale: 0.94, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 6 }}
                  transition={SPRING_BOUNCY}
                  style={{ transformOrigin: collapsed ? 'bottom left' : 'bottom center' }}
                  className={`absolute z-50 bg-white dark:bg-[#16161B] border-2 ${borderClass} rounded-[10px] zzz-shadow overflow-hidden ${
                    collapsed ? 'left-full bottom-0 ml-2 w-56' : 'bottom-full left-0 right-0 mb-2'
                  }`}
                >
                  <div className={`px-3 py-2.5 ${subtleBgClass} border-b-2 ${borderClass}`}>
                    <div className={`text-[12px] font-display font-extrabold ${primaryTextClass} truncate`}>
                      {user?.name}
                    </div>
                    <div className="text-[10px] font-mono font-bold text-[#FF5A1F] dark:text-[#D8FF00] truncate">
                      {user?.role}
                    </div>
                  </div>

                  {isPrivileged && (
                    <div className="p-1.5">
                      <div className={`text-[10px] font-mono font-bold ${mutedTextClass} px-2.5 pt-1 pb-1.5`}>
                        Administration
                      </div>
                      <nav className="space-y-0.5">
                        {adminItems.map((item) => {
                          const Icon = item.icon;
                          const isActive = currentView === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleNav(item.id)}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[7px] text-[12.5px] font-medium transition-all cursor-pointer ${
                                isActive
                                  ? 'bg-[#D8FF00] zzz-ink-on-volt font-bold'
                                  : inactiveNavClass
                              }`}
                            >
                              <Icon
                                className={`w-4 h-4 shrink-0 stroke-[2] ${
                                  isActive ? 'text-[#0E0E11]' : mutedTextClass
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </nav>
                    </div>
                  )}

                  <div className={`p-1.5 border-t ${borderClass}`}>
                    <div className={`text-[10px] font-mono font-bold ${mutedTextClass} px-2.5 pt-1 pb-1.5`}>
                      Appearance
                    </div>
                    <div className="space-y-0.5">
                      <button
                        type="button"
                        onClick={toggleTheme}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[7px] text-[12.5px] font-medium transition-all cursor-pointer ${inactiveNavClass}`}
                      >
                        {isDark ? (
                          <Sun className="w-4 h-4 text-[#D8FF00] stroke-[2]" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#FF5A1F] stroke-[2]" />
                        )}
                        <span className="truncate">{isDark ? 'ZZZ Light Mode' : 'ZZZ Dark Mode'}</span>
                      </button>

                      {isPrivileged && (
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsOpen(false);
                            openLogoModal();
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[7px] text-[12.5px] font-medium transition-all cursor-pointer ${inactiveNavClass}`}
                        >
                          <ImageIcon className={`w-4 h-4 shrink-0 stroke-[2] ${mutedTextClass}`} />
                          <span className="truncate">Change Logo</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={`p-1.5 border-t ${borderClass}`}>
                    <div className={`text-[10px] font-mono font-bold ${mutedTextClass} px-2.5 pt-1 pb-1.5`}>
                      Feedback &amp; Effects
                    </div>
                    <div className="space-y-0.5">
                      <button
                        type="button"
                        onClick={handleToggleSound}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[7px] text-[12.5px] font-medium transition-all cursor-pointer ${inactiveNavClass}`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {soundOn ? (
                            <Volume2 className="w-4 h-4 shrink-0 stroke-[2] text-[#16A34A] dark:text-[#22C55E]" />
                          ) : (
                            <VolumeX className={`w-4 h-4 shrink-0 stroke-[2] ${mutedTextClass}`} />
                          )}
                          <span className="truncate">Suara Simpan</span>
                        </span>
                        <span className={`text-[10px] font-mono font-bold shrink-0 ${soundOn ? 'text-[#16A34A] dark:text-[#22C55E]' : mutedTextClass}`}>
                          {soundOn ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleCursor}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[7px] text-[12.5px] font-medium transition-all cursor-pointer ${inactiveNavClass}`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <MousePointer2
                            className={`w-4 h-4 shrink-0 stroke-[2] ${
                              cursorOn ? 'text-[#EA4A12] dark:text-[#D8FF00]' : mutedTextClass
                            }`}
                          />
                          <span className="truncate">Efek Kursor</span>
                        </span>
                        <span className={`text-[10px] font-mono font-bold shrink-0 ${cursorOn ? 'text-[#EA4A12] dark:text-[#D8FF00]' : mutedTextClass}`}>
                          {cursorOn ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              title={collapsed ? 'Settings' : undefined}
              className={`zzz-press w-full flex items-center rounded-[8px] text-xs font-display font-bold border-2 cursor-pointer ${
                collapsed ? 'justify-center p-2' : 'justify-start gap-2 py-2 px-3'
              } ${
                isAdminViewActive || settingsOpen
                  ? 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt border-[#0E0E11] shadow-[2px_2px_0px_#000000]'
                  : `${primaryTextClass} bg-white dark:bg-[#18181F] ${borderClass} hover:border-[#D8FF00]`
              }`}
            >
              <Settings
                className={`w-3.5 h-3.5 shrink-0 ${
                  isAdminViewActive || settingsOpen ? 'text-[#0E0E11]' : 'text-[#FF5A1F] dark:text-[#D8FF00]'
                }`}
              />
              {!collapsed && (
                <>
                  <span>Settings</span>
                  <ChevronUp
                    className={`w-3.5 h-3.5 ml-auto shrink-0 transition-transform duration-150 ${
                      settingsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={logout}
            title={collapsed ? 'Sign Out' : undefined}
            className={`zzz-press w-full flex items-center rounded-[8px] text-xs font-display font-bold ${mutedTextClass} hover:text-[#FB7185] hover:border-[#F43F5E] border-2 ${borderClass} bg-white dark:bg-[#18181F] cursor-pointer ${
              collapsed ? 'justify-center p-2' : 'justify-start gap-2 py-2 px-3'
            }`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>
    </>
  );
};
