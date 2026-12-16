import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Clock,
  Repeat,
  PowerOff,
  MapPin,
  Filter,
  Search,
  X
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import {
  CategoryDashboardSummary,
  CategoryAnalyticsReportRow
} from '../types/index.js';
import { CoordinatorCategoryBadge } from '../components/common/Badge.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  SlidingTabGroup,
  SPRING_SNAPPY
} from '../components/common/PlayfulMotion.js';
import {
  ZzzEnergyBar,
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSticker,
  ZzzTacticalCard
} from '../components/common/ZzzChrome.js';
import { formatDurationCompact } from './CategoryDashboardPage.js';
import { formatDate, formatVendorName } from '../utils/format.js';

interface BreakdownFocusPageProps {
  initialUnitType?: 'ALL' | 'Elevator' | 'Eskalator';
  onSelectTicket: (ticketId: number) => void;
}

export const BreakdownFocusPage: React.FC<BreakdownFocusPageProps> = ({
  initialUnitType = 'ALL',
  onSelectTicket
}) => {
  const [period, setPeriod] = useState<'all' | 'today' | 'week' | 'this_month' | 'month' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [unitTypeFilter, setUnitTypeFilter] = useState<'ALL' | 'Elevator' | 'Eskalator'>(initialUnitType);
  const [vendorFilter, setVendorFilter] = useState<'ALL' | 'VERTEX' | 'APEX' | 'KINETIX'>('ALL');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    setUnitTypeFilter(initialUnitType);
    setPage(1);
  }, [initialUnitType]);

  const [summary, setSummary] = useState<CategoryDashboardSummary | null>(null);
  const [reports, setReports] = useState<CategoryAnalyticsReportRow[]>([]);
  const [totalReports, setTotalReports] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingReports, setLoadingReports] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const q = new URLSearchParams({ period });
      if (period === 'custom') {
        if (startDate) q.set('start_date', startDate);
        if (endDate) q.set('end_date', endDate);
      }
      if (unitTypeFilter !== 'ALL') q.set('unit_type', unitTypeFilter);
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);
      if (areaFilter !== 'ALL') q.set('area', areaFilter);

      const res = await apiRequest<{ success: boolean; data: CategoryDashboardSummary }>(
        `/category-analytics/summary?${q.toString()}`
      );
      if (res.success && res.data) {
        setSummary(res.data);
      }
    } catch (err) {
      console.error('Failed to load breakdown focus summary:', err);
    } finally {
      setLoadingSummary(false);
    }
  }, [period, startDate, endDate, unitTypeFilter, vendorFilter, areaFilter]);

  const fetchReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const q = new URLSearchParams({
        category: 'Breakdown',
        period,
        page: String(page),
        limit: '20'
      });
      if (period === 'custom') {
        if (startDate) q.set('start_date', startDate);
        if (endDate) q.set('end_date', endDate);
      }
      if (unitTypeFilter !== 'ALL') q.set('unit_type', unitTypeFilter);
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);
      if (areaFilter !== 'ALL') q.set('area', areaFilter);
      if (debouncedSearch.trim()) q.set('search', debouncedSearch.trim());

      const res = await apiRequest<{
        success: boolean;
        data: CategoryAnalyticsReportRow[];
        pagination: { total: number; totalPages: number };
      }>(`/category-analytics/reports?${q.toString()}`);

      if (res.success) {
        setReports(res.data || []);
        setTotalReports(res.pagination?.total ?? 0);
        setTotalPages(res.pagination?.totalPages ?? 1);
      }
    } catch (err) {
      console.error('Failed to load breakdown reports:', err);
    } finally {
      setLoadingReports(false);
    }
  }, [period, startDate, endDate, unitTypeFilter, vendorFilter, areaFilter, debouncedSearch, page]);

  useEffect(() => {
    if (period === 'custom' && (!startDate || !endDate)) return;
    fetchSummary();
  }, [fetchSummary, period, startDate, endDate]);

  useEffect(() => {
    if (period === 'custom' && (!startDate || !endDate)) return;
    fetchReports();
  }, [fetchReports, period, startDate, endDate]);

  const kpis = summary?.kpis;
  const elevSplit = summary?.unitTypeSplit.Elevator;
  const escSplit = summary?.unitTypeSplit.Eskalator;
  const recurringUnits = (summary?.topBreakdownUnits || []).filter((u) => u.breakdown_count >= 2);
  const displayUnits = recurringUnits.length > 0 ? recurringUnits : summary?.topBreakdownUnits || [];
  const maxAreaBreakdown = Math.max(
    1,
    ...(summary?.areaDistribution || []).map((a) => a.breakdown)
  );

  return (
    <div className="space-y-5 pb-6">
      {/* Unit Type Separation Deck: All Breakdown | Breakdown Elevator | Breakdown Escalator */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/85"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#FF5A1F]/55">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <ZzzHazardBar tone="orange" className="hidden sm:inline-block w-10 h-3 mr-1" />
              {[
                {
                  id: 'ALL' as const,
                  label: 'All Breakdown',
                  badge: unitTypeFilter === 'ALL' ? kpis?.breakdownCount : undefined,
                  activeBg: 'bg-[#FF5A1F]'
                },
                {
                  id: 'Elevator' as const,
                  label: 'Breakdown Elevator (Lift)',
                  badge: unitTypeFilter === 'ALL' || unitTypeFilter === 'Elevator' ? elevSplit?.breakdown : undefined,
                  activeBg: 'bg-[#D8FF00]'
                },
                {
                  id: 'Eskalator' as const,
                  label: 'Breakdown Escalator',
                  badge: unitTypeFilter === 'ALL' || unitTypeFilter === 'Eskalator' ? escSplit?.breakdown : undefined,
                  activeBg: 'bg-[#FF5A1F]'
                }
              ].map((tab) => {
                const isActive = unitTypeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setUnitTypeFilter(tab.id);
                      setPage(1);
                    }}
                    className={`relative zzz-chamfer-sm inline-flex items-center gap-2 px-3.5 py-2 text-xs font-display font-black uppercase tracking-wider border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-[#0E0E11] border-[#0E0E11]'
                        : 'bg-[#F5F5F0] dark:bg-[#1E1E26] text-[#0E0E11] dark:text-[#F4F4F6] border-[#D4D4CC] dark:border-[#2F2F3D] hover:border-[#FF5A1F]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="bf-unit-tabs"
                        transition={SPRING_SNAPPY}
                        className={`absolute inset-0 zzz-chamfer-sm ${tab.activeBg}`}
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    {typeof tab.badge === 'number' && (
                      <span
                        className={`relative z-10 px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums border ${
                          isActive
                            ? 'bg-[#0E0E11] text-[#D8FF00] border-[#0E0E11]'
                            : 'bg-[#FF5A1F]/15 text-[#FF5A1F] border-[#FF5A1F]/40'
                        }`}
                      >
                        <AnimatedNumber value={tab.badge} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5">
              <ZzzSticker label="INCIDENT RADAR" tone="orange" tilt="right" />
              <span className="hidden xl:inline text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                {unitTypeFilter === 'ALL'
                  ? 'Combined Lift & Escalator Breakdowns'
                  : unitTypeFilter === 'Elevator'
                  ? 'Elevator (Lift) Breakdowns Only'
                  : 'Escalator Breakdowns Only'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[3px] translate-y-[3px] bg-black/80"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#2F2F3D]">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-black text-[#0E0E11] dark:text-[#FF5A1F] uppercase tracking-wider mr-0.5">
                  <Filter className="w-3.5 h-3.5 text-[#FF5A1F]" />
                  Period
                </span>
                <SlidingTabGroup<'all' | 'today' | 'week' | 'this_month' | 'custom'>
                  layoutId="bf-period-tabs"
                  value={period === 'month' ? 'this_month' : period}
                  onChange={(val) => {
                    setPeriod(val);
                    setPage(1);
                  }}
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
                <select
                  value={unitTypeFilter}
                  onChange={(e) => {
                    setUnitTypeFilter(e.target.value as any);
                    setPage(1);
                  }}
                  className="text-xs font-mono font-bold px-3 py-1.5 bg-[#F5F5F0] dark:bg-[#1E1E26] border-2 border-[#D4D4CC] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                >
                  <option value="ALL">All Units</option>
                  <option value="Elevator">Elevator</option>
                  <option value="Eskalator">Escalator</option>
                </select>

                <select
                  value={vendorFilter}
                  onChange={(e) => {
                    setVendorFilter(e.target.value as any);
                    setPage(1);
                  }}
                  className="text-xs font-mono font-bold px-3 py-1.5 bg-[#F5F5F0] dark:bg-[#1E1E26] border-2 border-[#D4D4CC] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                >
                  <option value="ALL">All Vendors</option>
                  <option value="VERTEX">Vertex</option>
                  <option value="APEX">ApexLift</option>
                  <option value="KINETIX">Kinetix</option>
                </select>

                <select
                  value={areaFilter}
                  onChange={(e) => {
                    setAreaFilter(e.target.value);
                    setPage(1);
                  }}
                  className="text-xs font-mono font-bold px-3 py-1.5 bg-[#F5F5F0] dark:bg-[#1E1E26] border-2 border-[#D4D4CC] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                >
                  <option value="ALL">All Areas</option>
                  <option value="North Wing">North Wing</option>
                  <option value="South Wing">South Wing</option>
                  <option value="Central Atrium">Central Atrium</option>
                </select>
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
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#D4D4CC] dark:border-[#2A2A36]">
                    <span className="text-xs font-display font-bold uppercase text-[#52525E] dark:text-[#9A9AA8]">
                      Range:
                    </span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="text-xs font-mono px-2.5 py-1.5 border-2 border-[#D4D4CC] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                    />
                    <span className="text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">to</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="text-xs font-mono px-2.5 py-1.5 border-2 border-[#D4D4CC] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* 4 Breakdown Focus KPI Cartridges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <ZzzTacticalCard
          variant="orange"
          layered
          halftone
          brackets
          innerClassName="p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-display font-black uppercase tracking-wider text-[#FF5A1F]">
              {unitTypeFilter === 'Elevator'
                ? 'Elevator Breakdowns'
                : unitTypeFilter === 'Eskalator'
                ? 'Escalator Breakdowns'
                : 'Total Breakdowns'}
            </span>
            <div className="w-8 h-8 zzz-chamfer-sm bg-[#FF5A1F] text-[#0E0E11] flex items-center justify-center border border-[#0E0E11]">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-[32px] font-extrabold font-mono text-[#FF5A1F] mt-2 leading-none">
            {loadingSummary && !summary ? '-' : <AnimatedNumber value={kpis?.breakdownCount ?? 0} />}
          </div>
          <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-2.5 pt-2 border-t border-[#E5E5DC] dark:border-[#262632]">
            {unitTypeFilter === 'ALL'
              ? `Lift: ${elevSplit?.breakdown ?? 0} · Escalator: ${escSplit?.breakdown ?? 0}`
              : `${kpis?.breakdownPct ?? 0}% of ${kpis?.totalCategorized ?? 0} categorized`}
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard
          variant="default"
          layered
          diagonalCorner
          brackets
          innerClassName="p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-display font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
              Avg Repair Time
            </span>
            <div className="w-8 h-8 zzz-chamfer-sm bg-[#1E1E26] text-[#D8FF00] flex items-center justify-center border border-[#2F2F3D]">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-[30px] font-extrabold font-mono text-[#0E0E11] dark:text-[#F4F4F6] mt-2 leading-none">
            {loadingSummary && !summary ? '-' : formatDurationCompact(kpis?.breakdownMttrMinutes)}
          </div>
          <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-2.5 pt-2 border-t border-[#E5E5DC] dark:border-[#262632]">
            Longest:{' '}
            <strong className="text-[#0E0E11] dark:text-[#D8FF00]">
              {formatDurationCompact(kpis?.breakdownMaxMinutes)}
            </strong>
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard
          variant="volt"
          layered
          halftone
          brackets
          innerClassName="p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-display font-black uppercase tracking-wider text-[#0E0E11]">
              Repeat Breakdown Units
            </span>
            <div className="w-8 h-8 zzz-chamfer-sm bg-[#0E0E11]/12 border-2 border-[#0E0E11] text-[#0E0E11] flex items-center justify-center">
              <Repeat className="w-4 h-4" />
            </div>
          </div>
          <div className="text-[32px] font-extrabold font-mono text-[#0E0E11] mt-2 leading-none">
            {loadingSummary && !summary ? '-' : <AnimatedNumber value={kpis?.breakdownRecurringUnitsCount ?? 0} />}
          </div>
          <div className="text-[11px] font-mono font-bold text-[#0E0E11]/80 mt-2.5 pt-2 border-t border-[#0E0E11]/20">
            2+ breakdowns · of{' '}
            <strong className="text-[#0E0E11]">
              <AnimatedNumber value={kpis?.breakdownUniqueUnitsCount ?? 0} />
            </strong>{' '}
            affected units
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard
          variant="orange"
          layered
          diagonalCorner
          brackets
          innerClassName="p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-display font-black uppercase tracking-wider text-[#F43F5E]">
              Critical Impact
            </span>
            <div className="w-8 h-8 zzz-chamfer-sm bg-[#F43F5E] text-white flex items-center justify-center border border-[#0E0E11]">
              <PowerOff className="w-4 h-4" />
            </div>
          </div>
          <div className="text-[32px] font-extrabold font-mono text-[#F43F5E] mt-2 leading-none">
            {loadingSummary && !summary ? (
              '-'
            ) : (
              <AnimatedNumber
                value={(kpis?.breakdownEscalatorShutdownCount ?? 0) + (kpis?.breakdownEntrapmentCount ?? 0)}
              />
            )}
          </div>
          <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-2.5 pt-2 border-t border-[#E5E5DC] dark:border-[#262632]">
            Esc Off:{' '}
            <strong className="text-[#0E0E11] dark:text-[#F4F4F6]">
              <AnimatedNumber value={kpis?.breakdownEscalatorShutdownCount ?? 0} />
            </strong>{' '}
            · Entrapment:{' '}
            <strong className="text-[#F43F5E]">
              <AnimatedNumber value={kpis?.breakdownEntrapmentCount ?? 0} />
            </strong>
          </div>
        </ZzzTacticalCard>
      </div>

      {/* Row 2: Breakdown by Mall Area + Recurring Breakdown Units */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Mall Area Distribution */}
        <ZzzFolderPanel
          tabLabel="MALL AREA ZONES"
          tabAccent="orange"
          sticker={{ label: 'ZONE SCAN', tone: 'orange' }}
          halftone
          className="lg:col-span-4"
          bodyClassName="p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between pb-2.5 border-b border-[#E5E5DC] dark:border-[#262632]">
            <div>
              <h3 className="text-sm font-display font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                Breakdown by Mall Area
              </h3>
              <p className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] mt-0.5">
                Click a zone to filter breakdown list
              </p>
            </div>
            <MapPin className="w-4 h-4 text-[#FF5A1F]" />
          </div>

          <div className="space-y-2.5">
            {(summary?.areaDistribution || []).map((a) => {
              const isSelected = areaFilter === a.area;
              return (
                <button
                  key={a.area}
                  type="button"
                  onClick={() => {
                    setAreaFilter(isSelected ? 'ALL' : a.area);
                    setPage(1);
                  }}
                  className={`w-full p-3 zzz-chamfer-sm border-2 text-left transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-[#FF5A1F]/15 border-[#FF5A1F] shadow-[3px_3px_0px_#000000]'
                      : 'bg-[#F5F5F0] dark:bg-[#1C1C24] border-[#D4D4CC] dark:border-[#2D2D3A] hover:border-[#FF5A1F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-display font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                      {a.area}
                    </span>
                    <span className="font-mono text-sm font-black text-[#FF5A1F] tabular-nums">
                      <AnimatedNumber value={a.breakdown} /> BRK
                    </span>
                  </div>
                  <ZzzEnergyBar
                    value={a.breakdown}
                    maxValue={maxAreaBreakdown}
                    tone={isSelected ? 'volt' : 'orange'}
                    segments={14}
                    heightClass="h-2"
                  />
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                    <span>Inconv: {a.inconvenience} · Ext: {a.eksternal}</span>
                    <span>All: {a.total}</span>
                  </div>
                </button>
              );
            })}
            {areaFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => {
                  setAreaFilter('ALL');
                  setPage(1);
                }}
                className="w-full py-2 zzz-chamfer-sm text-[11px] font-display font-black uppercase tracking-wider bg-[#1E1E26] text-[#D8FF00] border border-[#D8FF00]/50 hover:bg-[#D8FF00] hover:text-[#0E0E11] transition-colors cursor-pointer"
              >
                Clear Area Filter ({areaFilter})
              </button>
            )}
          </div>
        </ZzzFolderPanel>

        {/* Recurring Breakdown Units Table */}
        <ZzzFolderPanel
          tabLabel={recurringUnits.length > 0 ? 'REPEAT BREAKDOWN UNITS' : 'AFFECTED UNITS'}
          tabAccent="orange"
          barcode="GI-BRK-02"
          sticker={{ label: `${displayUnits.length} UNITS`, tone: 'crimson' }}
          className="lg:col-span-8"
          bodyClassName="p-0 flex flex-col"
        >
          <div className="px-5 py-3.5 border-b border-[#E5E5DC] dark:border-[#262632] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                {recurringUnits.length > 0 ? 'Repeat Breakdown Units (2+ Incidents)' : 'Affected Breakdown Units'}
              </h3>
              <p className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] mt-0.5">
                Priority units ranked by repeat breakdown frequency and repair time
              </p>
            </div>
            <ZzzSticker label="PRIORITY ALERT" tone="orange" tilt="left" />
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs min-w-[600px]">
              <thead className="bg-[#EFEFE8] dark:bg-[#1C1C24] border-b-2 border-[#D4D4CC] dark:border-[#2D2D3A] text-[#0E0E11] dark:text-[#D8FF00] font-display uppercase tracking-wider text-[10.5px]">
                <tr>
                  <th className="py-2.5 px-4">Unit</th>
                  <th className="py-2.5 px-4">Vendor / Area</th>
                  <th className="py-2.5 px-4 text-center">Breakdowns</th>
                  <th className="py-2.5 px-4 text-right">Avg Repair Time</th>
                  <th className="py-2.5 px-4">Dominant Finding</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Last Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5DC] dark:divide-[#262632]">
                {displayUnits.length > 0 ? (
                  displayUnits.slice(0, 10).map((u) => (
                    <tr
                      key={u.unit_id}
                      onClick={() => setSearch(u.unit_name)}
                      className="table-row-hover cursor-pointer transition-colors"
                      title={`Filter breakdown tickets for ${u.unit_name}`}
                    >
                      <td className="py-2.5 px-4 font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] whitespace-nowrap">
                        {u.unit_name}
                      </td>
                      <td className="py-2.5 px-4 text-[#52525E] dark:text-[#9A9AA8] whitespace-nowrap">
                        {u.vendor_name} · {u.unit_area || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 zzz-chamfer-sm bg-[#FF5A1F] text-[#0E0E11] border border-[#0E0E11] font-mono font-black text-[11px] tabular-nums">
                          {u.breakdown_count}x
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums whitespace-nowrap">
                        {formatDurationCompact(u.avg_mttr_minutes)}
                      </td>
                      <td className="py-2.5 px-4 max-w-[200px] truncate text-[#1C1C22] dark:text-[#E2E2EA]" title={u.top_finding}>
                        {u.top_finding}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#52525E] dark:text-[#9A9AA8] whitespace-nowrap tabular-nums">
                        {u.last_breakdown_date ? formatDate(u.last_breakdown_date) : '-'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-[#52525E] dark:text-[#9A9AA8]">
                      No breakdown units found for the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ZzzFolderPanel>
      </div>

      {/* Row 3: Full Breakdown Ticket Table */}
      <ZzzFolderPanel
        tabLabel="BREAKDOWN INCIDENT LOG"
        tabAccent="orange"
        barcode="GI-BRK-03"
        sticker={{ label: `${totalReports} LOGS`, tone: 'dark' }}
        bodyClassName="p-0"
      >
        <div className="p-4 sm:p-5 border-b border-[#E5E5DC] dark:border-[#262632] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-display font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
              Breakdown Incident Reports ({totalReports})
            </h3>
            <p className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] mt-0.5">
              All approved tickets categorized as Breakdown
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#52525E] dark:text-[#9A9AA8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket, unit, finding, component..."
              className="w-full pl-8 pr-8 py-1.5 text-xs bg-[#F5F5F0] dark:bg-[#1E1E26] border-2 border-[#D4D4CC] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#787886] focus:outline-none focus:border-[#FF5A1F]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#52525E] dark:text-[#9A9AA8] hover:text-[#FF5A1F] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[880px]">
            <thead className="bg-[#EFEFE8] dark:bg-[#1C1C24] border-b-2 border-[#D4D4CC] dark:border-[#2D2D3A] text-[#0E0E11] dark:text-[#D8FF00] font-display uppercase tracking-wider text-[10.5px]">
              <tr>
                <th className="py-3 px-4">Ticket &amp; Date</th>
                <th className="py-3 px-4">Unit &amp; Area</th>
                <th className="py-3 px-4">Vendor</th>
                <th className="py-3 px-4">Finding &amp; Impact</th>
                <th className="py-3 px-4">Component</th>
                <th className="py-3 px-4 text-right">Repair Time</th>
                <th className="py-3 px-4">Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5DC] dark:divide-[#262632]">
              {loadingReports ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <ElevatorLoader label="Loading Breakdown reports..." />
                  </td>
                </tr>
              ) : reports.length > 0 ? (
                reports.map((rep) => (
                  <tr
                    key={rep.id}
                    onClick={() => onSelectTicket(rep.id)}
                    className="table-row-hover cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-[#FF5A1F] dark:text-[#D8FF00]">
                        {rep.ticket_number}
                      </div>
                      <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                        {formatDate(rep.problem_date)} {rep.problem_time}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                        {rep.unit_name}
                      </div>
                      <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8]">
                        {rep.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'}
                        {rep.unit_area ? ` · ${rep.unit_area}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-semibold text-[#1C1C22] dark:text-[#E2E2EA]">
                      {formatVendorName(rep.vendor_name)}
                    </td>
                    <td className="py-3 px-4 max-w-[260px]">
                      <div
                        className="font-medium text-[#0E0E11] dark:text-[#F4F4F6] truncate"
                        title={rep.finding_category || rep.problem_detail_text}
                      >
                        {rep.finding_category || rep.problem_detail_text || '-'}
                      </div>
                      {(Number(rep.is_escalator_shutdown) === 1 || Number(rep.is_entrapment) === 1) && (
                        <div className="flex items-center gap-1.5 mt-1">
                          {Number(rep.is_escalator_shutdown) === 1 && (
                            <span className="text-[10px] font-display font-black uppercase tracking-wider text-white bg-[#F43F5E] border border-[#0E0E11] px-1.5 py-0.5">
                              Escalator Off
                            </span>
                          )}
                          {Number(rep.is_entrapment) === 1 && (
                            <span className="text-[10px] font-display font-black uppercase tracking-wider text-[#0E0E11] bg-[#FF5A1F] border border-[#0E0E11] px-1.5 py-0.5">
                              Entrapment
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-[160px] truncate text-[#52525E] dark:text-[#9A9AA8]">
                      {rep.component && rep.component !== 'N/A' ? rep.component : '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] whitespace-nowrap tabular-nums">
                      {formatDurationCompact(rep.duration_minutes)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <CoordinatorCategoryBadge category={rep.coordinator_category} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#52525E] dark:text-[#9A9AA8]">
                    No Breakdown tickets found matching your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-[#E5E5DC] dark:border-[#262632] bg-[#EFEFE8] dark:bg-[#1C1C24] flex items-center justify-between text-xs">
            <span className="text-[#52525E] dark:text-[#9A9AA8] font-mono tabular-nums">
              Page {page} of {totalPages} ({totalReports} records)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 zzz-chamfer-sm border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#16161B] text-[#0E0E11] dark:text-[#F4F4F6] font-display font-bold uppercase hover:border-[#FF5A1F] disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 zzz-chamfer-sm border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#16161B] text-[#0E0E11] dark:text-[#F4F4F6] font-display font-bold uppercase hover:border-[#FF5A1F] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </ZzzFolderPanel>
    </div>
  );
};
