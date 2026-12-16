import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  History,
  Layers,
  Plus,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Wrench
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { PmCompletedUnitItem, PmDashboardSummary } from '../types/index.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  SlidingTabGroup,
  SPRING_SNAPPY
} from '../components/common/PlayfulMotion.js';
import {
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSlantedTargetBar,
  ZzzSticker,
  ZzzTacticalCard
} from '../components/common/ZzzChrome.js';
import { formatDate, formatVendorName } from '../utils/format.js';
import { copyTextToClipboard } from '../constants/pmCatalog.js';

interface PmDashboardPageProps {
  onNavigateToCreate: () => void;
  onQuickCreateForUnit: (unitId: number, unitType: 'Eskalator' | 'Elevator') => void;
  onNavigateToAll: (initialStatus?: string) => void;
  onSelectReport: (reportId: number) => void;
}

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

function getCurrentMonthWib(): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  return today.slice(0, 7);
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return ym;
  return `${MONTHS_EN[m - 1]} ${y}`;
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const PmDashboardPage: React.FC<PmDashboardPageProps> = ({
  onNavigateToCreate,
  onQuickCreateForUnit,
  onNavigateToAll,
  onSelectReport
}) => {
  const { user } = useAuth();
  const currentMonthWib = useMemo(() => getCurrentMonthWib(), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthWib);
  const [recallOpen, setRecallOpen] = useState(false);
  const [unitType, setUnitType] = useState<'ALL' | 'Eskalator' | 'Elevator'>('ALL');
  const [vendorGroup, setVendorGroup] = useState<'all' | 'bsl' | 'mjee' | 'fujitec'>('all');

  const [summary, setSummary] = useState<PmDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const [rightTab, setRightTab] = useState<'watchlist' | 'findings'>('watchlist');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Unit Tracker panel state
  const [trackerTab, setTrackerTab] = useState<'remaining' | 'completed'>('remaining');
  const [trackerSearch, setTrackerSearch] = useState('');
  const [trackerArea, setTrackerArea] = useState('ALL');
  const [trackerUnitType, setTrackerUnitType] = useState<'ALL' | 'Eskalator' | 'Elevator'>('ALL');
  const [completedFilter, setCompletedFilter] = useState<'ALL' | 'Approved' | 'Pending' | 'Duplicate'>('ALL');

  // Area coverage card local unit type filter
  const [areaUnitType, setAreaUnitType] = useState<'ALL' | 'Eskalator' | 'Elevator'>('ALL');

  const recallRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (recallRef.current && !recallRef.current.contains(e.target as Node)) {
        setRecallOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const fetchSummary = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('month', selectedMonth);
      if (unitType !== 'ALL') params.set('unit_type', unitType);
      if (vendorGroup !== 'all') params.set('vendor_group', vendorGroup);

      const res = await apiRequest<{ success: boolean; data: PmDashboardSummary }>(
        `/pm/summary?${params.toString()}`
      );
      if (res.success && res.data) {
        setSummary(res.data);
      } else {
        setError('Failed to load Preventive Maintenance dashboard summary.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load PM dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [selectedMonth, unitType, vendorGroup]);

  useEffect(() => {
    setTrackerUnitType('ALL');
    setAreaUnitType('ALL');
  }, [unitType]);

  const handleQuickCopy = async (e: React.MouseEvent, item: PmCompletedUnitItem) => {
    e.stopPropagation();
    const ok = await copyTextToClipboard(item.whatsapp_text || '');
    if (ok) {
      setCopiedId(item.latest_report_id);
      setTimeout(() => setCopiedId((prev) => (prev === item.latest_report_id ? null : prev)), 2000);
    }
  };

  const isViewingCurrentMonth = selectedMonth === currentMonthWib;
  const canGoNextMonth = selectedMonth < currentMonthWib;

  const kpis = summary?.kpis;
  const monthMeta = summary?.monthMeta;
  const totalFleet = kpis?.totalFleetUnits ?? 0;
  const approvedUnits = kpis?.approvedUnitsCount ?? 0;
  const pendingUnits = kpis?.pendingOnlyUnitsCount ?? 0;
  const remainingUnits = kpis?.remainingUnitsCount ?? 0;

  const areaOptions = useMemo(() => {
    const set = new Set<string>();
    (summary?.areaCoverage || []).forEach((a) => set.add(a.area));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [summary]);

  const trackerScopedRemaining = useMemo(() => {
    return (summary?.unitTracker?.remainingUnits || []).filter((u) => {
      if (trackerUnitType !== 'ALL' && u.unit_type !== trackerUnitType) return false;
      return true;
    });
  }, [summary, trackerUnitType]);

  const trackerScopedCompleted = useMemo(() => {
    return (summary?.unitTracker?.completedUnits || []).filter((u) => {
      if (trackerUnitType !== 'ALL' && u.unit_type !== trackerUnitType) return false;
      return true;
    });
  }, [summary, trackerUnitType]);

  const trackerCounts = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let duplicate = 0;
    for (const u of trackerScopedCompleted) {
      if (u.monthly_status === 'Approved') approved++;
      else pending++;
      if (u.report_count > 1) duplicate++;
    }
    return {
      remaining: trackerScopedRemaining.length,
      completed: trackerScopedCompleted.length,
      approved,
      pending,
      duplicate
    };
  }, [trackerScopedRemaining, trackerScopedCompleted]);

  const filteredRemainingUnits = useMemo(() => {
    const q = trackerSearch.trim().toLowerCase();
    return trackerScopedRemaining.filter((u) => {
      if (trackerArea !== 'ALL' && u.area !== trackerArea) return false;
      if (!q) return true;
      return (
        u.unit_name.toLowerCase().includes(q) ||
        u.area.toLowerCase().includes(q) ||
        formatVendorName(u.vendor_name).toLowerCase().includes(q)
      );
    });
  }, [trackerScopedRemaining, trackerSearch, trackerArea]);

  const filteredCompletedUnits = useMemo(() => {
    const q = trackerSearch.trim().toLowerCase();
    return trackerScopedCompleted.filter((u) => {
      if (trackerArea !== 'ALL' && u.area !== trackerArea) return false;
      if (completedFilter === 'Approved' && u.monthly_status !== 'Approved') return false;
      if (completedFilter === 'Pending' && u.monthly_status !== 'Pending Approval') return false;
      if (completedFilter === 'Duplicate' && u.report_count <= 1) return false;
      if (!q) return true;
      return (
        u.unit_name.toLowerCase().includes(q) ||
        u.area.toLowerCase().includes(q) ||
        u.latest_report_number.toLowerCase().includes(q) ||
        (u.pic_gi_1 || '').toLowerCase().includes(q) ||
        formatVendorName(u.vendor_name).toLowerCase().includes(q)
      );
    });
  }, [trackerScopedCompleted, trackerSearch, trackerArea, completedFilter]);

  const filteredAreaCoverage = useMemo(() => {
    if (areaUnitType === 'ALL') {
      return summary?.areaCoverage || [];
    }
    const map = new Map<
      string,
      { area: string; total_fleet: number; approved_units: number; pending_units: number; remaining_units: number }
    >();
    const ensure = (areaName: string) => {
      const key = areaName || 'Other';
      let row = map.get(key);
      if (!row) {
        row = { area: key, total_fleet: 0, approved_units: 0, pending_units: 0, remaining_units: 0 };
        map.set(key, row);
      }
      return row;
    };
    for (const u of summary?.unitTracker?.remainingUnits || []) {
      if (u.unit_type !== areaUnitType) continue;
      const row = ensure(u.area);
      row.total_fleet++;
      row.remaining_units++;
    }
    for (const u of summary?.unitTracker?.completedUnits || []) {
      if (u.unit_type !== areaUnitType) continue;
      const row = ensure(u.area);
      row.total_fleet++;
      if (u.monthly_status === 'Approved') row.approved_units++;
      else row.pending_units++;
    }
    return Array.from(map.values()).sort(
      (a, b) => b.total_fleet - a.total_fleet || a.area.localeCompare(b.area)
    );
  }, [summary, areaUnitType]);

  const trendMax = useMemo(() => {
    if (!summary?.dailyTrend.length) return 1;
    return Math.max(...summary.dailyTrend.map((d) => d.total), 1);
  }, [summary]);

  return (
    <div className="space-y-6 pb-8">
      {/* ==================== UNIFIED TOP FILTER TOOLBAR (ZZZ COMMAND BAR) ==================== */}
      <div className="relative z-30">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/90"
        />
        <div className="relative z-10 bg-white dark:bg-[#16161B] border-2 border-[#1C1C22] dark:border-[#2F2F3D] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Period Label + Month Navigator (< Month >) + Recall Dropdown */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 mr-1">
                <ZzzHazardBar tone="volt" className="w-8 h-3 hidden sm:inline-block" />
                <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-black text-[#0E0E11] dark:text-[#D8FF00] uppercase tracking-wider">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>PM Cycle</span>
                </span>
              </div>

              <div className="inline-flex items-center h-9 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1C1C24] p-0.5 gap-0.5 shadow-[2px_2px_0px_#000000]">
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
                  title="Previous month"
                  className="w-7 h-7 flex items-center justify-center text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#D8FF00] hover:text-[#0E0E11] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="relative" ref={recallRef}>
                  <button
                    type="button"
                    onClick={() => setRecallOpen((o) => !o)}
                    className="h-7 px-3 bg-white dark:bg-[#14141A] border border-[#D4D4CC] dark:border-[#2F2F3D] hover:border-[#D8FF00] text-xs font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer uppercase tracking-wide"
                  >
                    <span>{formatMonthLabel(selectedMonth)}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#52525E] dark:text-[#D8FF00]" />
                  </button>

                  <AnimatePresence>
                    {recallOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={SPRING_SNAPPY}
                        className="absolute left-0 top-9 z-40 w-76 border-2 border-[#1C1C22] dark:border-[#D8FF00] bg-white dark:bg-[#16161B] shadow-[5px_5px_0px_#000000] overflow-hidden origin-top-left"
                      >
                        <div className="px-3.5 py-2.5 border-b-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#EFEFE8] dark:bg-[#1C1C24] flex items-center justify-between">
                          <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00] inline-flex items-center gap-1.5">
                            <History className="w-3.5 h-3.5" />
                            Monthly Archive Recall
                          </span>
                          {!isViewingCurrentMonth && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMonth(currentMonthWib);
                                setRecallOpen(false);
                              }}
                              className="text-[11px] font-mono font-black uppercase text-[#FF5A1F] hover:underline cursor-pointer"
                            >
                              This Month
                            </button>
                          )}
                        </div>

                        {/* Direct Month Picker Input */}
                        <div className="p-2.5 border-b border-[#D4D4CC] dark:border-[#2F2F3D]">
                          <input
                            type="month"
                            max={currentMonthWib}
                            value={selectedMonth}
                            onChange={(e) => {
                              if (e.target.value) {
                                setSelectedMonth(e.target.value);
                                setRecallOpen(false);
                              }
                            }}
                            className="w-full h-8 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-xs font-mono text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
                          />
                        </div>

                        {/* Archived Months List */}
                        <div className="max-h-60 overflow-y-auto divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D]">
                          {(summary?.availableMonths || [
                            { month: currentMonthWib, total_reports: 0, approved_units: 0, covered_units: 0 }
                          ]).map((opt) => {
                            const isSelected = opt.month === selectedMonth;
                            const isCur = opt.month === currentMonthWib;
                            return (
                              <button
                                key={opt.month}
                                type="button"
                                onClick={() => {
                                  setSelectedMonth(opt.month);
                                  setRecallOpen(false);
                                }}
                                className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#D8FF00] text-[#0E0E11] font-black'
                                    : 'text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-mono">
                                    {formatMonthLabel(opt.month)}
                                    {isCur && (
                                      <span
                                        className={`ml-1.5 text-[10px] font-bold uppercase ${
                                          isSelected ? 'text-[#0E0E11]' : 'text-[#22C55E]'
                                        }`}
                                      >
                                        (Current)
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <span
                                  className={`text-[11px] font-mono tabular-nums shrink-0 ${
                                    isSelected
                                      ? 'text-[#0E0E11]/80 font-bold'
                                      : 'text-[#52525E] dark:text-[#9A9AA8]'
                                  }`}
                                >
                                  {opt.covered_units} units · {opt.total_reports} rpts
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <button
                  type="button"
                  disabled={!canGoNextMonth}
                  onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
                  title="Next month"
                  className="w-7 h-7 flex items-center justify-center text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#D8FF00] hover:text-[#0E0E11] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {!isViewingCurrentMonth && (
                <button
                  type="button"
                  onClick={() => setSelectedMonth(currentMonthWib)}
                  className="h-9 px-3 border-2 border-[#1C1C22] dark:border-[#FF5A1F] bg-[#FF5A1F]/15 hover:bg-[#FF5A1F] text-[#FF5A1F] hover:text-[#0E0E11] text-xs font-display font-black uppercase tracking-wider inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  This Month
                </button>
              )}

              <ZzzSticker label="PM OPS" tone="volt" tilt="left" className="hidden xl:inline-flex ml-1" />
            </div>

            {/* Right: Unit Type, Vendor, Create CTA */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as 'ALL' | 'Eskalator' | 'Elevator')}
                className="h-9 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-xs font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
                aria-label="Filter unit type"
              >
                <option value="ALL">All Units</option>
                <option value="Eskalator">Escalator</option>
                <option value="Elevator">Elevator</option>
              </select>

              <select
                value={vendorGroup}
                onChange={(e) =>
                  setVendorGroup(e.target.value as 'all' | 'bsl' | 'mjee' | 'fujitec')
                }
                className="h-9 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-xs font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
                aria-label="Filter vendor"
              >
                <option value="all">All Vendors</option>
                <option value="kinetix">Kinetix</option>
                <option value="vertex">Vertex</option>
                <option value="fujitec">FUJITEC</option>
              </select>

              {user?.role !== 'Vendor' && (
                <button
                  type="button"
                  onClick={onNavigateToCreate}
                  className="zzz-chamfer-sm zzz-tactical-press inline-flex items-center gap-1.5 h-9 px-4 text-xs font-display font-black uppercase tracking-wider text-[#0E0E11] zzz-ink-on-volt bg-[#D8FF00] hover:bg-[#E5FF4D] border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Create PM Report</span>
                </button>
              )}
            </div>
          </div>

          {/* Archival Recall Context Line */}
          {!isViewingCurrentMonth && (
            <div className="pt-2.5 border-t-2 border-dashed border-[#D4D4CC] dark:border-[#2F2F3D] flex flex-wrap items-center justify-between gap-2 text-xs text-[#0E0E11] dark:text-[#F4F4F6]">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#FF5A1F] shrink-0" />
                <span>
                  Archive Recall Mode: viewing PM summary for{' '}
                  <strong className="font-mono text-[#0E0E11] dark:text-[#D8FF00]">
                    {formatMonthLabel(selectedMonth)}
                  </strong>
                  .
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                Active cycle: {formatMonthLabel(currentMonthWib)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Loading / Error State */}
      {loading && !summary ? (
        <div className="py-16 bg-white dark:bg-[#16161B] border-2 border-[#1C1C22] dark:border-[#2F2F3D] shadow-[4px_4px_0px_#000000] flex flex-col items-center justify-center">
          <ElevatorLoader label={`Loading PM summary for ${formatMonthLabel(selectedMonth)}...`} />
        </div>
      ) : error && !summary ? (
        <div className="bg-white dark:bg-[#16161B] border-2 border-[#FF5A1F] p-8 text-center space-y-3 shadow-[4px_4px_0px_#000000]">
          <AlertCircle className="w-8 h-8 text-[#FF5A1F] mx-auto" />
          <p className="text-sm font-bold text-[#0E0E11] dark:text-[#F4F4F6]">{error}</p>
          <button
            type="button"
            onClick={fetchSummary}
            className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-4 py-2 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reload
          </button>
        </div>
      ) : (
        <>
          {/* ==================== 4 MONTHLY KPI CARTRIDGES ==================== */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* KPI 1: Approved Units */}
            <ZzzTacticalCard
              variant="mint"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => {
                setTrackerTab('completed');
                setCompletedFilter('Approved');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setTrackerTab('completed');
                  setCompletedFilter('Approved');
                }
              }}
              innerClassName="p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Approved Units
                </span>
                <div className="w-8 h-8 bg-[#22C55E]/15 border-2 border-[#22C55E] text-[#15803D] dark:text-[#22C55E] flex items-center justify-center group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-200">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-[#15803D] dark:text-[#22C55E] font-mono tabular-nums">
                  <AnimatedNumber value={approvedUnits} />
                </span>
                <span className="text-xs font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                  / {totalFleet} (<AnimatedNumber value={kpis?.approvedCoveragePct ?? 0} suffix="%" />)
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#D4D4CC] dark:border-[#2F2F3D] flex items-center justify-between text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                <span>
                  ESC {kpis?.approvedEscUnits ?? 0} · ELV {kpis?.approvedElvUnits ?? 0}
                </span>
                <span className="font-black uppercase text-[#15803D] dark:text-[#22C55E]">
                  Verified
                </span>
              </div>
            </ZzzTacticalCard>

            {/* KPI 2: Pending Approval */}
            <ZzzTacticalCard
              variant="orange"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => {
                setTrackerTab('completed');
                setCompletedFilter('Pending');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setTrackerTab('completed');
                  setCompletedFilter('Pending');
                }
              }}
              innerClassName="p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Pending Approval
                </span>
                <div className="w-8 h-8 bg-[#FF5A1F]/15 border-2 border-[#FF5A1F] text-[#C2410C] dark:text-[#FF5A1F] flex items-center justify-center group-hover:scale-110 group-hover:rotate-6 transition-transform duration-200">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-[#C2410C] dark:text-[#FF5A1F] font-mono tabular-nums">
                  <AnimatedNumber value={pendingUnits} />
                </span>
                <span className="text-xs font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
                  units waiting
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#D4D4CC] dark:border-[#2F2F3D] flex items-center justify-between text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                <span>
                  <AnimatedNumber value={kpis?.pendingApprovalCount ?? 0} /> pending rpts
                </span>
                <span className="font-black uppercase text-[#C2410C] dark:text-[#FF5A1F]">
                  Needs review
                </span>
              </div>
            </ZzzTacticalCard>

            {/* KPI 3: Remaining Units */}
            <ZzzTacticalCard
              variant="volt"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => setTrackerTab('remaining')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setTrackerTab('remaining');
                }
              }}
              innerClassName="p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11]/80">
                  Not Yet PM
                </span>
                <div className="w-8 h-8 bg-[#0E0E11]/12 border-2 border-[#0E0E11] text-[#0E0E11] flex items-center justify-center group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-200">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-[#0E0E11] font-mono tabular-nums">
                  <AnimatedNumber value={remainingUnits} />
                </span>
                <span className="text-xs font-mono font-bold text-[#0E0E11]/75">units left</span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#0E0E11]/20 flex items-center justify-between text-[11px] font-mono text-[#0E0E11]/80 tabular-nums">
                <span>
                  ESC {kpis?.remainingEscUnits ?? 0} · ELV {kpis?.remainingElvUnits ?? 0}
                </span>
                {monthMeta?.isCurrentMonth && remainingUnits > 0 ? (
                  <span className="font-black text-[#0E0E11]">
                    ~{monthMeta.recommendedDailyPace}/day
                  </span>
                ) : (
                  <span className="font-black uppercase">
                    {remainingUnits === 0 && totalFleet > 0 ? '100% Target' : 'Remaining'}
                  </span>
                )}
              </div>
            </ZzzTacticalCard>

            {/* KPI 4: Duration & Findings */}
            <ZzzTacticalCard
              variant="default"
              layered
              halftone
              brackets
              innerClassName="p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Duration &amp; Findings
                </span>
                <div className="w-8 h-8 bg-[#38BDF8]/15 border-2 border-[#38BDF8] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-[#0E0E11] dark:text-[#F4F4F6] font-mono tabular-nums">
                  <AnimatedNumber value={kpis?.avgDurationMinutes ?? 0} />
                </span>
                <span className="text-xs font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
                  min avg
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#D4D4CC] dark:border-[#2F2F3D] flex items-center justify-between text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                <span>
                  <AnimatedNumber value={kpis?.totalFindingsCount ?? 0} /> findings ·{' '}
                  <AnimatedNumber value={kpis?.totalPartsItems ?? 0} /> parts
                </span>
                {(kpis?.duplicateUnitsCount ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTrackerTab('completed');
                      setCompletedFilter('Duplicate');
                    }}
                    className="font-black text-[#FF5A1F] hover:underline cursor-pointer"
                  >
                    {kpis?.duplicateUnitsCount} &gt;1x PM
                  </button>
                )}
              </div>
            </ZzzTacticalCard>
          </div>

          {/* ==================== 3-SEGMENT MONTHLY TARGET PROGRESS BAR ==================== */}
          <ZzzFolderPanel
            tabLabel="MONTHLY PM TARGET"
            tabAccent="volt"
            barcode="GI-PM-TGT"
            sticker={{ label: 'TARGET 1X', tone: 'volt' }}
            halftone
            bodyClassName="p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                  Monthly Target Progress — {formatMonthLabel(selectedMonth)}
                </h2>
                <p className="text-xs font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums mt-0.5">
                  Target: 1x PM per active unit ({totalFleet} units).
                  {monthMeta?.isCurrentMonth
                    ? ` Day ${monthMeta.daysElapsed} of ${monthMeta.daysInMonth} (${monthMeta.daysRemaining}d left).`
                    : ` Archived period (${monthMeta?.daysInMonth ?? 30}d).`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#15803D] dark:text-[#22C55E]">
                  <span className="w-2.5 h-2.5 -skew-x-12 bg-[#22C55E] border border-[#0E0E11]" />
                  Approved: <AnimatedNumber value={approvedUnits} />
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-[#C2410C] dark:text-[#FF5A1F]">
                  <span className="w-2.5 h-2.5 -skew-x-12 bg-[#FF5A1F] border border-[#0E0E11]" />
                  Pending: <AnimatedNumber value={pendingUnits} />
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-[#52525E] dark:text-[#9A9AA8]">
                  <span className="w-2.5 h-2.5 -skew-x-12 bg-[#D4D4CC] dark:bg-[#2F2F3D] border border-[#0E0E11]" />
                  Not Yet PM: <AnimatedNumber value={remainingUnits} />
                </span>
              </div>
            </div>

            <div key={`pm-progress-${selectedMonth}-${unitType}-${vendorGroup}`}>
              <ZzzSlantedTargetBar
                approved={approvedUnits}
                pending={pendingUnits}
                total={totalFleet}
                heightClass="h-6"
              />
            </div>
          </ZzzFolderPanel>

          {/* ==================== MONTHLY UNIT TRACKER (BELUM PM & SUDAH PM) ==================== */}
          <ZzzFolderPanel
            tabLabel="UNIT PM TRACKER"
            tabAccent="volt"
            barcode="GI-PM-TRK"
            sticker={{
              label: trackerTab === 'remaining' ? `${trackerCounts.remaining} LEFT` : `${trackerCounts.completed} LOGGED`,
              tone: trackerTab === 'remaining' ? 'orange' : 'mint'
            }}
            bodyClassName="p-0"
          >
            <div className="p-4 sm:p-5 border-b-2 border-[#1C1C22] dark:border-[#2F2F3D] flex flex-col gap-3 bg-[#F5F5F0]/60 dark:bg-[#1B1B22]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Main Tabs: Not Yet PM vs Completed PM */}
                <SlidingTabGroup<'remaining' | 'completed'>
                  layoutId="pm-tracker-tabs"
                  variant="segmented"
                  size="sm"
                  value={trackerTab}
                  onChange={setTrackerTab}
                  options={[
                    { id: 'remaining', label: `Not Yet PM (${trackerCounts.remaining})` },
                    { id: 'completed', label: `Completed PM (${trackerCounts.completed})` }
                  ]}
                />

                {/* Search, Unit Type & Area Filter */}
                <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
                  <SlidingTabGroup<'ALL' | 'Eskalator' | 'Elevator'>
                    layoutId="pm-tracker-unit-tabs"
                    variant="segmented"
                    size="sm"
                    value={trackerUnitType}
                    onChange={setTrackerUnitType}
                    options={[
                      { id: 'ALL', label: 'All' },
                      { id: 'Eskalator', label: 'Escalator' },
                      { id: 'Elevator', label: 'Elevator' }
                    ]}
                  />
                  <div className="relative flex-1 sm:w-52">
                    <Search className="w-3.5 h-3.5 text-[#52525E] dark:text-[#9A9AA8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={trackerSearch}
                      onChange={(e) => setTrackerSearch(e.target.value)}
                      placeholder="Search unit, area, vendor..."
                      className="w-full h-9 pl-8 pr-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] text-xs font-mono text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none focus:border-[#D8FF00]"
                    />
                  </div>
                  <select
                    value={trackerArea}
                    onChange={(e) => setTrackerArea(e.target.value)}
                    className="h-9 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] text-xs font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
                  >
                    <option value="ALL">All Areas</option>
                    {areaOptions.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Sub-filter inside Completed PM tab */}
              {trackerTab === 'completed' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <SlidingTabGroup<'ALL' | 'Approved' | 'Pending' | 'Duplicate'>
                    layoutId="pm-completed-sub-tabs"
                    size="sm"
                    value={completedFilter}
                    onChange={setCompletedFilter}
                    options={[
                      { id: 'ALL', label: `All (${trackerCounts.completed})` },
                      { id: 'Approved', label: `Approved (${trackerCounts.approved})`, activeBgClass: 'bg-[#22C55E]' },
                      { id: 'Pending', label: `Pending (${trackerCounts.pending})`, activeBgClass: 'bg-[#FF5A1F]' },
                      { id: 'Duplicate', label: `PM >1x (${trackerCounts.duplicate})`, activeBgClass: 'bg-[#F59E0B]' }
                    ]}
                  />
                  <button
                    type="button"
                    onClick={() => onNavigateToAll()}
                    className="inline-flex items-center gap-1 text-xs font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00] hover:underline cursor-pointer"
                  >
                    View All Reports
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Table Body */}
            {trackerTab === 'remaining' ? (
              filteredRemainingUnits.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-[#22C55E] mx-auto" />
                  <p className="text-sm font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                    {remainingUnits === 0 && totalFleet > 0
                      ? `All units have completed PM for ${formatMonthLabel(selectedMonth)}!`
                      : 'No units match the current filter.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 z-10 bg-[#EFEFE8] dark:bg-[#1C1C24] border-b-2 border-[#1C1C22] dark:border-[#2F2F3D]">
                      <tr className="text-[11px] font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00]">
                        <th className="py-2.5 px-4">Unit</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Area</th>
                        <th className="py-2.5 px-3">Vendor</th>
                        {user?.role !== 'Vendor' && (
                          <th className="py-2.5 px-4 text-right">Quick Action</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D] text-xs">
                      {filteredRemainingUnits.map((u) => (
                        <tr
                          key={u.unit_id}
                          className="hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26] transition-colors"
                        >
                          <td className="py-2.5 px-4 font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                            {u.unit_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[#52525E] dark:text-[#9A9AA8]">
                            {u.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'}
                          </td>
                          <td className="py-2.5 px-3 text-[#0E0E11] dark:text-[#F4F4F6]">{u.area}</td>
                          <td className="py-2.5 px-3 text-[#52525E] dark:text-[#9A9AA8]">
                            {formatVendorName(u.vendor_name)}
                          </td>
                          {user?.role !== 'Vendor' && (
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => onQuickCreateForUnit(u.unit_id, u.unit_type)}
                                className="zzz-chamfer-sm inline-flex items-center gap-1 px-3 py-1.5 border-2 border-[#0E0E11] dark:border-[#D8FF00] bg-[#D8FF00]/15 hover:bg-[#D8FF00] text-[#0E0E11] dark:text-[#D8FF00] dark:hover:text-[#0E0E11] text-[11px] font-display font-black uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Input PM
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : filteredCompletedUnits.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <ClipboardCheck className="w-8 h-8 text-[#52525E] dark:text-[#9A9AA8] mx-auto" />
                <p className="text-sm font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                  No PM reports recorded for {formatMonthLabel(selectedMonth)}
                </p>
                <p className="text-xs text-[#52525E] dark:text-[#9A9AA8]">
                  Switch to the Not Yet PM tab to select a unit and log a PM report.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#EFEFE8] dark:bg-[#1C1C24] border-b-2 border-[#1C1C22] dark:border-[#2F2F3D]">
                    <tr className="text-[11px] font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00]">
                      <th className="py-2.5 px-4">Unit &amp; Report</th>
                      <th className="py-2.5 px-3">Date &amp; Type</th>
                      <th className="py-2.5 px-3">PIC GI</th>
                      <th className="py-2.5 px-3">Monthly Status</th>
                      <th className="py-2.5 px-4 text-right">WA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D] text-xs">
                    {filteredCompletedUnits.map((u) => (
                      <tr
                        key={u.unit_id}
                        onClick={() => onSelectReport(u.latest_report_id)}
                        className="hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26] cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                              {u.unit_name}
                            </span>
                            <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8]">
                              {u.area} · {formatVendorName(u.vendor_name)}
                            </span>
                            {u.report_count > 1 && (
                              <span className="text-[10px] font-mono font-black uppercase px-1.5 py-0.5 bg-[#FF5A1F]/15 text-[#FF5A1F] border border-[#FF5A1F]/40 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                {u.report_count}x PM
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[#0284C7] dark:text-[#38BDF8] mt-0.5">
                            {u.latest_report_number}
                            {u.finding_count > 0 && (
                              <span className="ml-2 font-sans font-semibold text-[#C2410C] dark:text-[#FF5A1F]">
                                · {u.finding_count} findings
                              </span>
                            )}
                            {u.replacement_count > 0 && (
                              <span className="ml-2 font-sans font-semibold text-[#15803D] dark:text-[#22C55E]">
                                · {u.replacement_count} parts
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0E0E11] dark:text-[#F4F4F6]">
                            {formatDate(u.latest_pm_date)}
                          </div>
                          <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                            {u.unit_type === 'Eskalator' ? 'ESC' : 'ELV'} · Type {u.latest_pm_type} ·{' '}
                            {u.duration_minutes}m
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#0E0E11] dark:text-[#F4F4F6]">
                          {u.pic_gi_1 || '-'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`zzz-chamfer-sm inline-flex items-center px-2 py-0.5 text-[10px] font-display font-black uppercase tracking-wider border ${
                              u.monthly_status === 'Approved'
                                ? 'bg-[#22C55E]/15 text-[#15803D] dark:text-[#22C55E] border-[#22C55E]/50'
                                : 'bg-[#FF5A1F]/15 text-[#C2410C] dark:text-[#FF5A1F] border-[#FF5A1F]/50'
                            }`}
                          >
                            {u.monthly_status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => handleQuickCopy(e, u)}
                            className="zzz-chamfer-sm inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] hover:border-[#D8FF00] hover:bg-[#D8FF00] hover:text-[#0E0E11] text-[11px] font-mono font-bold text-[#52525E] dark:text-[#F4F4F6] transition-colors cursor-pointer"
                          >
                            {copiedId === u.latest_report_id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ZzzFolderPanel>

          {/* ==================== ANALYTICS & WATCHLIST ROW ==================== */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Daily Trend + Vendor Monthly Coverage */}
            <ZzzFolderPanel
              tabLabel="DAILY PM RHYTHM"
              tabAccent="volt"
              barcode="GI-PM-LOG"
              halftone
              className="lg:col-span-7"
              bodyClassName="p-4 sm:p-5 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                      Daily PM Rhythm — {formatMonthLabel(selectedMonth)}
                    </h3>
                    <p className="text-xs text-[#52525E] dark:text-[#9A9AA8]">
                      Escalator vs Elevator PM reports by date (click bar to pin)
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 -skew-x-12 bg-[#38BDF8] border border-[#0E0E11]" />
                      Escalator
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 -skew-x-12 bg-[#D8FF00] border border-[#0E0E11]" />
                      Elevator
                    </span>
                  </div>
                </div>

                {!summary?.dailyTrend.length ? (
                  <div className="h-44 flex flex-col items-center justify-center text-center bg-[#F5F5F0] dark:bg-[#1C1C24] border-2 border-dashed border-[#D4D4CC] dark:border-[#2F2F3D] p-4">
                    <Layers className="w-6 h-6 text-[#52525E] dark:text-[#9A9AA8] mb-1.5" />
                    <p className="text-xs font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                      No PM reports logged in {formatMonthLabel(selectedMonth)}
                    </p>
                  </div>
                ) : (
                  <div
                    key={`pm-daily-${selectedMonth}-${unitType}-${vendorGroup}`}
                    className="h-52 flex items-end gap-1.5 pt-12 pb-1 px-1 overflow-x-auto"
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    {summary.dailyTrend.map((d, idx) => {
                      const escPct = (d.escalator / trendMax) * 100;
                      const elvPct = (d.elevator / trendMax) * 100;
                      const activeIdx = hoveredIdx !== null ? hoveredIdx : pinnedIdx;
                      const isActive = activeIdx === idx;
                      const isDimmed = activeIdx !== null && activeIdx !== idx;
                      return (
                        <div
                          key={d.date}
                          onMouseEnter={() => setHoveredIdx(idx)}
                          onClick={() => setPinnedIdx((prev) => (prev === idx ? null : idx))}
                          style={{ opacity: isDimmed ? 0.48 : 1 }}
                          className="flex-1 min-w-[24px] h-full flex flex-col justify-end items-center group relative cursor-pointer transition-opacity duration-200"
                        >
                          {isActive && (
                            <div className="absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full z-20 whitespace-nowrap bg-[#0E0E11] text-[#F4F4F6] border-2 border-[#D8FF00] px-2.5 py-1.5 text-[10px] font-mono shadow-[3px_3px_0px_#000000] pointer-events-none vt-tooltip-pop-plain">
                              <div className="font-black text-[#D8FF00] flex items-center gap-1.5">
                                <span>{formatDate(d.date)}</span>
                                {pinnedIdx === idx && (
                                  <span className="text-[9px] px-1 bg-[#D8FF00] text-[#0E0E11] uppercase">
                                    Pinned
                                  </span>
                                )}
                              </div>
                              <div>
                                Total: {d.total} (ESC {d.escalator} · ELV {d.elevator})
                              </div>
                            </div>
                          )}

                          <div
                            className={`w-full max-w-[30px] h-[125px] flex flex-col justify-end gap-[2px] transition-transform duration-200 ${
                              isActive ? 'scale-x-105' : ''
                            }`}
                          >
                            {d.elevator > 0 && (
                              <div
                                className="w-full bg-[#D8FF00] border border-[#0E0E11] vt-bar-rise"
                                style={{
                                  height: `${Math.max(elvPct, 6)}%`,
                                  animationDelay: `${idx * 25}ms`
                                }}
                              />
                            )}
                            {d.escalator > 0 && (
                              <div
                                className="w-full bg-[#38BDF8] border border-[#0E0E11] vt-bar-rise"
                                style={{
                                  height: `${Math.max(escPct, 6)}%`,
                                  animationDelay: `${idx * 25 + 35}ms`
                                }}
                              />
                            )}
                          </div>

                          <span
                            className={`mt-1.5 text-[10px] font-mono transition-colors ${
                              isActive
                                ? 'text-[#0E0E11] dark:text-[#D8FF00] font-black'
                                : 'text-[#52525E] dark:text-[#9A9AA8]'
                            }`}
                          >
                            {d.date.slice(8)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Vendor Monthly Coverage */}
              {summary?.vendorCoverage && summary.vendorCoverage.length > 0 && (
                <div className="pt-4 border-t-2 border-[#D4D4CC] dark:border-[#2F2F3D] space-y-2.5">
                  <h4 className="font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6]">
                    Monthly Coverage by Vendor
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#EFEFE8] dark:bg-[#1C1C24] text-[10px] font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00]">
                          <th className="py-2 px-2.5">Vendor</th>
                          <th className="py-2 px-2 text-right">Approved</th>
                          <th className="py-2 px-2 text-right">Pending</th>
                          <th className="py-2 px-2 text-right">Not Yet PM</th>
                          <th className="py-2 px-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D] tabular-nums">
                        {summary.vendorCoverage.map((v) => (
                          <tr key={v.vendor_group} className="hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26]">
                            <td className="py-2 px-2.5 font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                              {v.vendor_group}
                            </td>
                            <td className="py-2 px-2 text-right font-mono font-black text-[#15803D] dark:text-[#22C55E]">
                              {v.approved_units}
                            </td>
                            <td className="py-2 px-2 text-right font-mono font-bold text-[#C2410C] dark:text-[#FF5A1F]">
                              {v.pending_units}
                            </td>
                            <td className="py-2 px-2 text-right font-mono text-[#52525E] dark:text-[#9A9AA8]">
                              {v.remaining_units}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6]">
                              {v.total_fleet}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </ZzzFolderPanel>

            {/* Right: Area Monthly Coverage + Outstanding / Top Findings Watchlist */}
            <div className="lg:col-span-5 space-y-5 flex flex-col">
              {/* Area 3-Segment Coverage */}
              <ZzzFolderPanel
                tabLabel="AREA COVERAGE"
                tabAccent="mint"
                barcode="GI-PM-AREA"
                bodyClassName="p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                      Coverage by Area
                    </h3>
                    <p className="text-xs text-[#52525E] dark:text-[#9A9AA8]">
                      Approved / Pending / Remaining fleet share
                    </p>
                  </div>
                  <SlidingTabGroup<'ALL' | 'Eskalator' | 'Elevator'>
                    layoutId="pm-area-unit-tabs"
                    variant="segmented"
                    size="sm"
                    value={areaUnitType}
                    onChange={setAreaUnitType}
                    options={[
                      { id: 'ALL', label: 'All' },
                      { id: 'Eskalator', label: 'Escalator' },
                      { id: 'Elevator', label: 'Elevator' }
                    ]}
                  />
                </div>

                {!filteredAreaCoverage.length ? (
                  <p className="text-xs text-[#52525E] dark:text-[#9A9AA8] py-4 text-center bg-[#F5F5F0] dark:bg-[#1C1C24] border border-dashed border-[#D4D4CC] dark:border-[#2F2F3D]">
                    {areaUnitType === 'ALL'
                      ? 'No active area data.'
                      : `No active ${areaUnitType === 'Eskalator' ? 'Escalator' : 'Elevator'} units in this filter.`}
                  </p>
                ) : (
                  <div key={`pm-area-${areaUnitType}-${selectedMonth}`} className="space-y-3">
                    {filteredAreaCoverage.slice(0, 6).map((area) => (
                      <div
                        key={area.area}
                        className="space-y-1.5 p-1.5 -mx-1.5 hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26] transition-colors"
                      >
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-bold text-[#0E0E11] dark:text-[#F4F4F6] truncate">
                            {area.area}
                          </span>
                          <span className="font-mono text-[11px] text-[#52525E] dark:text-[#9A9AA8] tabular-nums shrink-0">
                            <b className="text-[#15803D] dark:text-[#22C55E]">{area.approved_units}</b>
                            {area.pending_units > 0 && (
                              <span className="text-[#C2410C] dark:text-[#FF5A1F]">
                                {' '}
                                +{area.pending_units}p
                              </span>
                            )}{' '}
                            / {area.total_fleet}
                          </span>
                        </div>
                        <ZzzSlantedTargetBar
                          approved={area.approved_units}
                          pending={area.pending_units}
                          total={area.total_fleet}
                          heightClass="h-3"
                          showLabels={false}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </ZzzFolderPanel>

              {/* Outstanding / Top Findings Tabbed Card */}
              <ZzzFolderPanel
                tabLabel="WATCHLIST & FINDINGS"
                tabAccent="orange"
                barcode="GI-PM-OBS"
                bodyClassName="p-0"
              >
                <div className="px-4 py-3 border-b-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0]/60 dark:bg-[#1B1B22] flex items-center justify-between">
                  <SlidingTabGroup<'watchlist' | 'findings'>
                    layoutId="pm-right-tabs"
                    variant="segmented"
                    size="sm"
                    value={rightTab}
                    onChange={setRightTab}
                    options={[
                      { id: 'watchlist', label: `Outstanding (${summary?.outstandingWatchlist.length ?? 0})` },
                      { id: 'findings', label: `Top Findings (${summary?.topFindings.length ?? 0})` }
                    ]}
                  />
                </div>

                <div className="p-4">
                  {rightTab === 'watchlist' ? (
                    !summary?.outstandingWatchlist.length ? (
                      <div className="py-6 text-center space-y-1">
                        <CheckCircle2 className="w-6 h-6 text-[#22C55E] mx-auto" />
                        <p className="text-xs font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                          No outstanding items in {formatMonthLabel(selectedMonth)}
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D]">
                        {summary.outstandingWatchlist.slice(0, 5).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectReport(item.id)}
                            className="w-full text-left py-2.5 first:pt-0 last:pb-0 hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26] px-2 -mx-2 transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-black text-[#0E0E11] dark:text-[#F4F4F6]">
                                {item.unit_name} · Type {item.pm_type}
                              </span>
                              <span className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                                {formatDate(item.pm_date)}
                              </span>
                            </div>
                            <p className="text-xs text-[#C2410C] dark:text-[#FF5A1F] line-clamp-2 flex items-start gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-[#FF5A1F] shrink-0 mt-0.5" />
                              <span>{item.outstanding}</span>
                            </p>
                          </button>
                        ))}
                      </div>
                    )
                  ) : !summary?.topFindings.length ? (
                    <div className="py-6 text-center space-y-1">
                      <Wrench className="w-6 h-6 text-[#52525E] dark:text-[#9A9AA8] mx-auto" />
                      <p className="text-xs font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                        No PM findings in {formatMonthLabel(selectedMonth)}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D]">
                      {summary.topFindings.slice(0, 6).map((f, i) => (
                        <div
                          key={`${f.component_name}-${f.issue_condition}-${i}`}
                          className="flex items-center justify-between gap-3 py-2 px-1.5 -mx-1.5 hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26] first:pt-1 last:pb-1 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0E0E11] dark:text-[#F4F4F6] truncate">
                              {f.component_name}
                            </div>
                            <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] truncate">
                              {f.issue_condition}
                            </div>
                          </div>
                          <span className="font-mono text-sm font-black text-[#FF5A1F] tabular-nums shrink-0">
                            <AnimatedNumber value={f.count} suffix="x" />
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </ZzzFolderPanel>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
