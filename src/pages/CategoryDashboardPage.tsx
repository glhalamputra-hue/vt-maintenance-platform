import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  AlertCircle,
  Globe,
  Calendar,
  ArrowUpRight,
  Wrench,
  FileSearch
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import {
  CategoryDashboardSummary,
  CategoryTopUnitRow,
  CategoryAnalyticsReportRow
} from '../types/index.js';
import { BreakdownPdfAnalyticsSection } from '../components/category/BreakdownPdfAnalyticsSection.js';
import { CoordinatorCategoryBadge } from '../components/common/Badge.js';
import { Modal } from '../components/common/Modal.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  SlidingTabGroup,
  SPRING_BOUNCY,
  SPRING_SNAPPY
} from '../components/common/PlayfulMotion.js';
import {
  ZzzEnergyBar,
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSticker,
  ZzzTacticalCard
} from '../components/common/ZzzChrome.js';
import { formatDate } from '../utils/format.js';

interface CategoryDashboardPageProps {
  onNavigateToBreakdown: (unitType?: 'ALL' | 'Elevator' | 'Eskalator') => void;
  onNavigateToAll: (initialCategory?: 'all' | 'Breakdown' | 'Inconvenience' | 'Eksternal' | 'uncategorized') => void;
  onSelectTicket: (ticketId: number) => void;
}

export function formatDurationCompact(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || isNaN(minutes)) return '-';
  if (minutes < 60) return `${minutes}m`;
  const days = Math.floor(minutes / 1440);
  const hrs = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export const CategoryDashboardPage: React.FC<CategoryDashboardPageProps> = ({
  onNavigateToBreakdown,
  onNavigateToAll,
  onSelectTicket
}) => {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<CategoryDashboardSummary | null>(null);
  const [period, setPeriod] = useState<'all' | 'today' | 'week' | 'this_month' | 'month' | 'custom'>('all');
  const [unitTypeFilter, setUnitTypeFilter] = useState<'Eskalator' | 'Elevator'>('Eskalator');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [topUnitsTab, setTopUnitsTab] = useState<'ALL' | 'Elevator' | 'Eskalator'>('ALL');
  const [findingTab, setFindingTab] = useState<'Breakdown' | 'Inconvenience' | 'Eksternal'>('Breakdown');

  // Unit Drilldown Modal
  const [drillUnit, setDrillUnit] = useState<CategoryTopUnitRow | null>(null);
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillTickets, setDrillTickets] = useState<CategoryAnalyticsReportRow[]>([]);
  const [drillCatFilter, setDrillCatFilter] = useState<'all' | 'Breakdown' | 'Inconvenience' | 'Eksternal'>('Breakdown');

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      q.set('period', period);
      q.set('unit_type', unitTypeFilter);
      if (period === 'custom') {
        if (startDate) q.set('start_date', startDate);
        if (endDate) q.set('end_date', endDate);
      }

      const res = await apiRequest<{ success: boolean; data: CategoryDashboardSummary }>(
        `/category-analytics/summary?${q.toString()}`
      );
      if (res.success && res.data) {
        setSummary(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch category dashboard summary:', err);
    } finally {
      setLoading(false);
    }
  }, [period, unitTypeFilter, startDate, endDate]);

  useEffect(() => {
    if (period === 'custom' && (!startDate || !endDate)) return;
    fetchSummary();
  }, [fetchSummary, period, unitTypeFilter, startDate, endDate]);

  const openUnitDrilldown = async (unit: CategoryTopUnitRow) => {
    setDrillUnit(unit);
    setDrillCatFilter(unit.breakdown_count > 0 ? 'Breakdown' : 'all');
    setDrillLoading(true);
    try {
      const q = new URLSearchParams({
        unit_id: String(unit.unit_id),
        category: 'all',
        period,
        limit: '100'
      });
      if (period === 'custom') {
        if (startDate) q.set('start_date', startDate);
        if (endDate) q.set('end_date', endDate);
      }
      const res = await apiRequest<{ success: boolean; data: CategoryAnalyticsReportRow[] }>(
        `/category-analytics/reports?${q.toString()}`
      );
      setDrillTickets(res.data || []);
    } catch {
      setDrillTickets([]);
    } finally {
      setDrillLoading(false);
    }
  };

  const kpis = summary?.kpis;
  const breakdownUnits =
    topUnitsTab === 'Elevator'
      ? summary?.topBreakdownUnitsByType?.Elevator ||
        (summary?.topBreakdownUnits || []).filter((u) => u.unit_type === 'Elevator')
      : topUnitsTab === 'Eskalator'
      ? summary?.topBreakdownUnitsByType?.Eskalator ||
        (summary?.topBreakdownUnits || []).filter((u) => u.unit_type === 'Eskalator')
      : summary?.topBreakdownUnits || [];
  const maxUnitBreakdowns = Math.max(1, ...breakdownUnits.map((u) => u.breakdown_count));

  const elevStats = summary?.unitTypeSplit.Elevator;
  const escStats = summary?.unitTypeSplit.Eskalator;
  const elevBreakdown = elevStats?.breakdown ?? 0;
  const escBreakdown = escStats?.breakdown ?? 0;
  const totalUnitTypeBreakdown = Math.max(1, elevBreakdown + escBreakdown);
  const elevBreakPct =
    elevStats?.breakdown_pct ?? (elevBreakdown + escBreakdown > 0 ? Math.round((elevBreakdown / totalUnitTypeBreakdown) * 100) : 0);
  const escBreakPct =
    escStats?.breakdown_pct ?? (elevBreakdown + escBreakdown > 0 ? 100 - elevBreakPct : 0);

  const activeFindings = summary?.topFindings[findingTab] || [];
  const maxFindingCount = Math.max(1, ...activeFindings.map((f) => f.count));

  const filteredDrillTickets = drillTickets.filter((t) =>
    drillCatFilter === 'all' ? true : t.coordinator_category === drillCatFilter
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Unified Top Command Deck (ZZZ Safety Orange Emergency Header) */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/90"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#FF5A1F]/60">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <ZzzHazardBar tone="orange" className="w-8 h-3 hidden sm:inline-block" />
                <ZzzSticker label="BREAKDOWN OPS" tone="orange" tilt="left" />
                <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-black text-[#52525E] dark:text-[#9A9AA8] uppercase tracking-wider">
                  <Calendar className="w-3.5 h-3.5 text-[#FF5A1F]" />
                  <span>Period:</span>
                </span>
                <SlidingTabGroup<'all' | 'today' | 'week' | 'this_month' | 'custom'>
                  layoutId="category-period-tabs"
                  value={period === 'month' ? 'this_month' : period}
                  onChange={(val) => setPeriod(val)}
                  options={[
                    { id: 'all', label: 'All Time' },
                    { id: 'today', label: 'Today' },
                    { id: 'week', label: '7 Days' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'custom', label: 'Custom' }
                  ]}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SlidingTabGroup<'Eskalator' | 'Elevator'>
                  layoutId="category-unittype-tabs"
                  variant="segmented"
                  size="sm"
                  value={unitTypeFilter}
                  onChange={setUnitTypeFilter}
                  options={[
                    { id: 'Eskalator', label: 'Escalator' },
                    { id: 'Elevator', label: 'Elevator' }
                  ]}
                />

                <button
                  type="button"
                  onClick={() => onNavigateToBreakdown(unitTypeFilter)}
                  className="zzz-chamfer-sm zzz-tactical-press inline-flex items-center gap-1.5 h-8 px-3.5 font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11] bg-[#FF5A1F] hover:bg-[#FF7340] border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Breakdown Focus</span>
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {period === 'custom' && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -6 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -6 }}
                  transition={SPRING_SNAPPY}
                  className="overflow-hidden"
                >
                  <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t-2 border-dashed border-[#D4D4CC] dark:border-[#2F2F3D]">
                    <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                      Range:
                    </span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="h-8 text-xs font-mono px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#121216] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                    />
                    <span className="text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">to</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="h-8 text-xs font-mono px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#121216] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {loading && !summary ? (
        <div className="bg-white dark:bg-[#16161B] border-2 border-[#1C1C22] dark:border-[#2F2F3D] shadow-[4px_4px_0px_#000000] p-14 flex flex-col items-center justify-center">
          <ElevatorLoader label="Loading report category & breakdown analytics..." />
        </div>
      ) : (
        <>
          {/* Row 1: 4 Layered ZZZ KPI Cartridges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Breakdown (Safety Orange Alert) */}
            <ZzzTacticalCard
              variant="orange"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => onNavigateToBreakdown(unitTypeFilter)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateToBreakdown(unitTypeFilter);
                }
              }}
              innerClassName="p-4 sm:p-5 min-h-[152px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#C2410C] dark:text-[#FF5A1F]">
                  Breakdown
                </span>
                <div className="w-8 h-8 bg-[#FF5A1F]/15 border-2 border-[#FF5A1F] text-[#C2410C] dark:text-[#FF5A1F] flex items-center justify-center group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-200">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center py-2">
                <div className="text-[36px] font-black font-mono text-[#C2410C] dark:text-[#FF5A1F] tabular-nums leading-none text-center">
                  <AnimatedNumber value={kpis?.breakdownCount ?? 0} />
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-[#D4D4CC] dark:border-[#2F2F3D] text-[11px] flex items-center justify-between gap-2 tabular-nums">
                <span className="font-mono font-bold text-[#C2410C] dark:text-[#FF5A1F]">
                  <AnimatedNumber value={kpis?.breakdownPct ?? 0} suffix="%" />{' '}
                  <span className="font-sans font-medium text-[#52525E] dark:text-[#9A9AA8]">of total</span>
                </span>
                <span className="font-display font-black uppercase text-[#C2410C] dark:text-[#FF5A1F] inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform shrink-0">
                  Focus <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </ZzzTacticalCard>

            {/* KPI 2: Inconvenience */}
            <ZzzTacticalCard
              variant="default"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => onNavigateToAll('Inconvenience')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateToAll('Inconvenience');
                }
              }}
              innerClassName="p-4 sm:p-5 min-h-[152px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#B45309] dark:text-[#F59E0B]">
                  Inconvenience
                </span>
                <div className="w-8 h-8 bg-[#F59E0B]/15 border-2 border-[#F59E0B] text-[#B45309] dark:text-[#F59E0B] flex items-center justify-center group-hover:scale-110 group-hover:rotate-6 transition-transform duration-200">
                  <AlertCircle className="w-4 h-4" />
                </div>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center py-2">
                <div className="text-[36px] font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums leading-none text-center">
                  <AnimatedNumber value={kpis?.inconvenienceCount ?? 0} />
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-[#D4D4CC] dark:border-[#2F2F3D] text-[11px] flex items-center justify-between gap-2 tabular-nums">
                <span className="font-mono font-bold text-[#B45309] dark:text-[#F59E0B]">
                  <AnimatedNumber value={kpis?.inconveniencePct ?? 0} suffix="%" />{' '}
                  <span className="font-sans font-medium text-[#52525E] dark:text-[#9A9AA8]">of total</span>
                </span>
                <span className="font-display font-black uppercase text-[#B45309] dark:text-[#F59E0B] group-hover:translate-x-0.5 transition-transform shrink-0">
                  View →
                </span>
              </div>
            </ZzzTacticalCard>

            {/* KPI 3: External */}
            <ZzzTacticalCard
              variant="default"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => onNavigateToAll('Eksternal')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateToAll('Eksternal');
                }
              }}
              innerClassName="p-4 sm:p-5 min-h-[152px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8]">
                  External
                </span>
                <div className="w-8 h-8 bg-[#38BDF8]/15 border-2 border-[#38BDF8] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center group-hover:scale-110 group-hover:rotate-12 transition-transform duration-200">
                  <Globe className="w-4 h-4" />
                </div>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center py-2">
                <div className="text-[36px] font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums leading-none text-center">
                  <AnimatedNumber value={kpis?.eksternalCount ?? 0} />
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-[#D4D4CC] dark:border-[#2F2F3D] text-[11px] flex items-center justify-between gap-2 tabular-nums">
                <span className="font-mono font-bold text-[#0284C7] dark:text-[#38BDF8]">
                  <AnimatedNumber value={kpis?.eksternalPct ?? 0} suffix="%" />{' '}
                  <span className="font-sans font-medium text-[#52525E] dark:text-[#9A9AA8]">of total</span>
                </span>
                <span className="font-display font-black uppercase text-[#0284C7] dark:text-[#38BDF8] group-hover:translate-x-0.5 transition-transform shrink-0">
                  View →
                </span>
              </div>
            </ZzzTacticalCard>

            {/* KPI 4: 10-Day Post Maintenance (Volt Lime Highlight) */}
            <ZzzTacticalCard
              variant="volt"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => onNavigateToBreakdown(unitTypeFilter)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateToBreakdown(unitTypeFilter);
                }
              }}
              innerClassName="p-4 sm:p-5 min-h-[152px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11]/85">
                  10-Day Post Maintenance
                </span>
                <div className="w-8 h-8 bg-[#0E0E11]/12 border-2 border-[#0E0E11] text-[#0E0E11] flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:-rotate-12 transition-transform duration-200">
                  <Wrench className="w-4 h-4" />
                </div>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center py-2">
                <div className="text-[36px] font-black font-mono text-[#0E0E11] tabular-nums leading-none text-center">
                  <AnimatedNumber value={kpis?.postMaintenance10dCount ?? 0} />
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-[#0E0E11]/20 text-[11px] flex items-center justify-between gap-2 tabular-nums">
                <span className="font-mono font-black text-[#0E0E11]">
                  <AnimatedNumber value={kpis?.postMaintenance10dPct ?? 0} suffix="%" />{' '}
                  <span className="font-sans font-semibold text-[#0E0E11]/75">of breakdowns</span>
                </span>
                <span className="font-display font-black uppercase text-[#0E0E11] group-hover:translate-x-0.5 transition-transform shrink-0">
                  Focus →
                </span>
              </div>
            </ZzzTacticalCard>
          </div>

          {/* Row 1B: Dedicated Breakdown Separation — Elevator (Lift) vs Escalator (Eskalator) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Breakdown Elevator (Lift) Card */}
            <ZzzTacticalCard
              variant="default"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => onNavigateToBreakdown('Elevator')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateToBreakdown('Elevator');
                }
              }}
              innerClassName="p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="zzz-chamfer-sm w-10 h-9 bg-[#1C1C24] border-2 border-[#D8FF00] text-[#D8FF00] flex items-center justify-center font-mono font-black text-xs shrink-0 group-hover:scale-105 transition-transform">
                    LIFT
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#FF5A1F] dark:group-hover:text-[#D8FF00] transition-colors">
                      Breakdown Elevator
                    </h3>
                    <span className="text-[10px] font-mono text-[#52525E] dark:text-[#9A9AA8] uppercase">
                      Vertical Fleet Telemetry
                    </span>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-2xl font-black font-mono text-[#0E0E11] dark:text-[#D8FF00] leading-none">
                    <AnimatedNumber value={elevBreakdown} />
                  </div>
                  <div className="text-[10px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] mt-1">
                    <AnimatedNumber value={elevBreakPct} suffix="%" /> of Breakdowns
                  </div>
                </div>
              </div>

              <ZzzEnergyBar value={elevBreakPct} maxValue={100} tone="volt" segments={20} heightClass="h-2.5" />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#D4D4CC] dark:border-[#2F2F3D] text-[11px] tabular-nums">
                <div className="p-2 bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D]">
                  <div className="text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8]">Avg Repair</div>
                  <div className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] mt-0.5">
                    {formatDurationCompact(elevStats?.avg_mttr_minutes)}
                  </div>
                </div>
                <div className="p-2 bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D]">
                  <div className="text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8]">Affected</div>
                  <div className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] mt-0.5">
                    <AnimatedNumber value={elevStats?.unique_units ?? 0} />
                  </div>
                </div>
                <div
                  className="p-2 bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D]"
                  title="Units with 2 or more breakdowns"
                >
                  <div className="text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8]">Repeat</div>
                  <div className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] mt-0.5">
                    <AnimatedNumber value={elevStats?.recurring_units ?? 0} />
                  </div>
                </div>
                <div className="p-2 bg-[#F43F5E]/10 border border-[#F43F5E]/50">
                  <div className="text-[10px] font-mono font-bold uppercase text-[#BE123C] dark:text-[#FB7185]">Entrapment</div>
                  <div className="font-mono font-black text-[#BE123C] dark:text-[#FB7185] mt-0.5">
                    <AnimatedNumber value={elevStats?.entrapment_count ?? 0} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                <span>
                  Other Lift categories: Inconv{' '}
                  <strong className="font-mono text-[#B45309] dark:text-[#F59E0B]">
                    <AnimatedNumber value={elevStats?.inconvenience ?? 0} />
                  </strong>{' '}
                  · Ext{' '}
                  <strong className="font-mono text-[#0284C7] dark:text-[#38BDF8]">
                    <AnimatedNumber value={elevStats?.eksternal ?? 0} />
                  </strong>
                </span>
                <span className="font-display font-black uppercase text-[#0E0E11] dark:text-[#D8FF00] group-hover:translate-x-1 transition-transform">
                  Detail Lift →
                </span>
              </div>
            </ZzzTacticalCard>

            {/* Breakdown Escalator (Eskalator) Card */}
            <ZzzTacticalCard
              variant="orange"
              layered
              halftone
              brackets
              interactive
              role="button"
              tabIndex={0}
              onClick={() => onNavigateToBreakdown('Eskalator')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateToBreakdown('Eskalator');
                }
              }}
              innerClassName="p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="zzz-chamfer-sm w-10 h-9 bg-[#FF5A1F] border-2 border-[#0E0E11] text-[#0E0E11] flex items-center justify-center font-mono font-black text-xs shrink-0 group-hover:scale-105 transition-transform">
                    ESC
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#FF5A1F] transition-colors">
                      Breakdown Escalator
                    </h3>
                    <span className="text-[10px] font-mono text-[#52525E] dark:text-[#9A9AA8] uppercase">
                      Conveyor Fleet Telemetry
                    </span>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-2xl font-black font-mono text-[#C2410C] dark:text-[#FF5A1F] leading-none">
                    <AnimatedNumber value={escBreakdown} />
                  </div>
                  <div className="text-[10px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] mt-1">
                    <AnimatedNumber value={escBreakPct} suffix="%" /> of Breakdowns
                  </div>
                </div>
              </div>

              <ZzzEnergyBar value={escBreakPct} maxValue={100} tone="orange" segments={20} heightClass="h-2.5" />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#D4D4CC] dark:border-[#2F2F3D] text-[11px] tabular-nums">
                <div className="p-2 bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D]">
                  <div className="text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8]">Avg Repair</div>
                  <div className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] mt-0.5">
                    {formatDurationCompact(escStats?.avg_mttr_minutes)}
                  </div>
                </div>
                <div className="p-2 bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D]">
                  <div className="text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8]">Affected</div>
                  <div className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] mt-0.5">
                    <AnimatedNumber value={escStats?.unique_units ?? 0} />
                  </div>
                </div>
                <div
                  className="p-2 bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D]"
                  title="Units with 2 or more breakdowns"
                >
                  <div className="text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8]">Repeat</div>
                  <div className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] mt-0.5">
                    <AnimatedNumber value={escStats?.recurring_units ?? 0} />
                  </div>
                </div>
                <div className="p-2 bg-[#F43F5E]/10 border border-[#F43F5E]/50">
                  <div className="text-[10px] font-mono font-bold uppercase text-[#BE123C] dark:text-[#FB7185]">Esc. Off</div>
                  <div className="font-mono font-black text-[#BE123C] dark:text-[#FB7185] mt-0.5">
                    <AnimatedNumber value={escStats?.escalator_shutdown_count ?? 0} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                <span>
                  Other Escalator categories: Inconv{' '}
                  <strong className="font-mono text-[#B45309] dark:text-[#F59E0B]">
                    <AnimatedNumber value={escStats?.inconvenience ?? 0} />
                  </strong>{' '}
                  · Ext{' '}
                  <strong className="font-mono text-[#0284C7] dark:text-[#38BDF8]">
                    <AnimatedNumber value={escStats?.eksternal ?? 0} />
                  </strong>
                </span>
                <span className="font-display font-black uppercase text-[#C2410C] dark:text-[#FF5A1F] group-hover:translate-x-1 transition-transform">
                  Detail Escalator →
                </span>
              </div>
            </ZzzTacticalCard>
          </div>

          {/* PDF-Style Breakdown Analytics Suite (Monthly Summaries, Unit Status, Error Codes, Weekday vs Weekend, Breakdown Types) */}
          {summary && <BreakdownPdfAnalyticsSection summary={summary} />}

          {/* Row 4: Top Breakdown Units (6 cols) + Top Findings / Components (6 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Top Breakdown Units (Separated by All / Elevator / Escalator) */}
            <ZzzFolderPanel
              tabLabel="TOP BREAKDOWN UNITS"
              tabAccent="orange"
              barcode="GI-BD-TOP"
              halftone
              className="lg:col-span-6 h-full"
              rightSlot={
                <SlidingTabGroup<'ALL' | 'Elevator' | 'Eskalator'>
                  layoutId="category-top-units-tabs"
                  variant="segmented"
                  size="sm"
                  value={topUnitsTab}
                  onChange={setTopUnitsTab}
                  options={[
                    { id: 'ALL', label: 'All' },
                    { id: 'Elevator', label: 'Elevator' },
                    { id: 'Eskalator', label: 'Escalator' }
                  ]}
                />
              }
            >
              {breakdownUnits.length > 0 ? (
                <div key={`top-units-${topUnitsTab}-${period}`} className="space-y-2.5 flex-1">
                  {breakdownUnits.slice(0, 8).map((u, idx) => (
                    <button
                      key={u.unit_id}
                      type="button"
                      onClick={() => openUnitDrilldown(u)}
                      className="w-full text-left p-2.5 bg-[#F5F5F0] dark:bg-[#1C1C24] border-2 border-[#D4D4CC] dark:border-[#2F2F3D] hover:border-[#FF5A1F] transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 bg-[#FF5A1F] text-[#0E0E11] border border-[#0E0E11] font-mono font-black text-[10px] flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <span className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#FF5A1F] dark:group-hover:text-[#D8FF00] transition-colors truncate">
                            {u.unit_name}
                          </span>
                          <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] truncate">
                            {u.vendor_name} · {u.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'}
                            {u.unit_area ? ` · ${u.unit_area}` : ''}
                          </span>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <span className="font-mono font-black text-[#C2410C] dark:text-[#FF5A1F]">
                            <AnimatedNumber value={u.breakdown_count} suffix="x" />
                          </span>
                          <span className="text-[10px] font-mono text-[#52525E] dark:text-[#9A9AA8] ml-1.5">
                            Avg {formatDurationCompact(u.avg_mttr_minutes)}
                          </span>
                        </div>
                      </div>
                      <ZzzEnergyBar
                        value={u.breakdown_count}
                        maxValue={maxUnitBreakdowns}
                        tone="orange"
                        segments={18}
                        heightClass="h-2"
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex-1 py-10 text-center text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">
                  No Breakdown units recorded in this filter period.
                </div>
              )}
            </ZzzFolderPanel>

            {/* Top Findings */}
            <ZzzFolderPanel
              tabLabel="TOP FINDINGS"
              tabAccent="dark"
              barcode="GI-BD-FND"
              halftone
              className="lg:col-span-6 h-full"
              rightSlot={
                <SlidingTabGroup<'Breakdown' | 'Inconvenience' | 'Eksternal'>
                  layoutId="category-top-findings-tabs"
                  variant="segmented"
                  size="sm"
                  value={findingTab}
                  onChange={setFindingTab}
                  options={[
                    { id: 'Breakdown', label: 'Breakdown' },
                    { id: 'Inconvenience', label: 'Inconv' },
                    { id: 'Eksternal', label: 'External' }
                  ]}
                />
              }
            >
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mb-3">
                <FileSearch className="w-3.5 h-3.5 text-[#FF5A1F]" />
                <span>Most recurring technical findings for <strong className="text-[#0E0E11] dark:text-[#F4F4F6]">{findingTab === 'Eksternal' ? 'External' : findingTab}</strong></span>
              </div>

              {activeFindings.length > 0 ? (
                <div key={`findings-${findingTab}-${period}`} className="space-y-2.5 flex-1">
                  {activeFindings.slice(0, 8).map((f, idx) => {
                    const barTone: 'orange' | 'amber' | 'cyan' =
                      findingTab === 'Inconvenience'
                        ? 'amber'
                        : findingTab === 'Eksternal'
                        ? 'cyan'
                        : 'orange';
                    return (
                      <div
                        key={`${f.name}-${idx}`}
                        className="space-y-1.5 p-2 bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D]"
                      >
                        <div className="flex items-center justify-between text-xs gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 text-[11px] font-mono font-black text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span className="font-bold text-[#0E0E11] dark:text-[#F4F4F6] truncate" title={f.name}>
                              {f.name}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-black text-[#0E0E11] dark:text-[#D8FF00] shrink-0 tabular-nums">
                            <AnimatedNumber value={f.count} suffix="x" />
                          </span>
                        </div>
                        <ZzzEnergyBar
                          value={f.count}
                          maxValue={maxFindingCount}
                          tone={barTone}
                          segments={18}
                          heightClass="h-2"
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 py-10 text-center text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">
                  No finding records for this category filter.
                </div>
              )}
            </ZzzFolderPanel>
          </div>
        </>
      )}

      {/* Unit Drilldown Modal */}
      {drillUnit && (
        <Modal
          isOpen={!!drillUnit}
          onClose={() => setDrillUnit(null)}
          title={`Unit Category History: ${drillUnit.unit_name}`}
          subtitle={`${drillUnit.vendor_name} · ${drillUnit.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'}${
            drillUnit.unit_area ? ` · ${drillUnit.unit_area}` : ''
          }`}
          maxWidth="2xl"
          accent="blue"
        >
          <div className="space-y-4">
            {/* Quick summary chips */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
              <div className="p-2.5 bg-[#FF5A1F]/12 border-2 border-[#FF5A1F]">
                <div className="font-display text-[10px] font-black text-[#C2410C] dark:text-[#FF5A1F] uppercase">
                  Breakdown
                </div>
                <div className="text-lg font-black font-mono text-[#C2410C] dark:text-[#FF5A1F]">
                  <AnimatedNumber value={drillUnit.breakdown_count} />
                </div>
              </div>
              <div className="p-2.5 bg-[#F59E0B]/12 border-2 border-[#F59E0B]">
                <div className="font-display text-[10px] font-black text-[#B45309] dark:text-[#F59E0B] uppercase">
                  Inconvenience
                </div>
                <div className="text-lg font-black font-mono text-[#B45309] dark:text-[#F59E0B]">
                  <AnimatedNumber value={drillUnit.inconvenience_count} />
                </div>
              </div>
              <div className="p-2.5 bg-[#38BDF8]/12 border-2 border-[#38BDF8]">
                <div className="font-display text-[10px] font-black text-[#0284C7] dark:text-[#38BDF8] uppercase">
                  External
                </div>
                <div className="text-lg font-black font-mono text-[#0284C7] dark:text-[#38BDF8]">
                  <AnimatedNumber value={drillUnit.eksternal_count} />
                </div>
              </div>
              <div className="p-2.5 bg-[#F5F5F0] dark:bg-[#1C1C24] border-2 border-[#1C1C22] dark:border-[#2F2F3D]">
                <div className="font-display text-[10px] font-black text-[#52525E] dark:text-[#9A9AA8] uppercase">
                  Avg Repair Time
                </div>
                <div className="text-lg font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6]">
                  {formatDurationCompact(drillUnit.avg_mttr_minutes)}
                </div>
              </div>
            </div>

            {/* Filter tabs */}
            <SlidingTabGroup<'Breakdown' | 'all' | 'Inconvenience' | 'Eksternal'>
              layoutId="category-drill-tabs"
              size="sm"
              value={drillCatFilter}
              onChange={setDrillCatFilter}
              options={[
                { id: 'Breakdown', label: 'Breakdown' },
                { id: 'all', label: 'All Categories' },
                { id: 'Inconvenience', label: 'Inconvenience' },
                { id: 'Eksternal', label: 'External' }
              ]}
            />

            {drillLoading ? (
              <div className="py-10 flex items-center justify-center">
                <ElevatorLoader label="Loading unit history..." />
              </div>
            ) : filteredDrillTickets.length === 0 ? (
              <div className="py-8 text-center text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">
                No tickets found for this category on {drillUnit.unit_name}.
              </div>
            ) : (
              <div className="max-h-[380px] overflow-y-auto divide-y divide-[#D4D4CC] dark:divide-[#2F2F3D] border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0]/50 dark:bg-[#121216]">
                {filteredDrillTickets.map((t) => (
                  <motion.div
                    key={t.id}
                    whileHover={{ x: 3 }}
                    transition={SPRING_BOUNCY}
                    onClick={() => {
                      setDrillUnit(null);
                      onSelectTicket(t.id);
                    }}
                    className="py-3 px-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FF5A1F]/10 cursor-pointer transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-black text-[#C2410C] dark:text-[#FF5A1F]">
                          {t.ticket_number}
                        </span>
                        <CoordinatorCategoryBadge category={t.coordinator_category} />
                        <span className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                          {formatDate(t.problem_date)} {t.problem_time}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums">
                          Repair {formatDurationCompact(t.duration_minutes)}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[#0E0E11] dark:text-[#F4F4F6]">
                        {t.finding_category || t.problem_detail_text}
                      </div>
                    </div>
                    <span className="font-display text-[11px] font-black uppercase text-[#0E0E11] dark:text-[#D8FF00] shrink-0">
                      Detail →
                    </span>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
