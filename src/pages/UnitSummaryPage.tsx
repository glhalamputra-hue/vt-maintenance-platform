import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  Loader2,
  AlertTriangle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Layers,
  Repeat,
  Wrench,
  Calendar,
  X,
  Clock,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  Activity
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Modal } from '../components/common/Modal.js';
import {
  PartReplacement,
  UnitSummaryPartBreakdown,
  UnitSummaryPartReplacementEvent,
  UnitSummaryResponse,
  UnitSummaryRow,
  UnitSummarySection
} from '../types/index.js';
import { formatDate } from '../utils/format.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  InteractiveSpotlightCard,
  SlidingTabGroup
} from '../components/common/PlayfulMotion.js';

type SortKey =
  | 'unit_name'
  | 'total_replacements'
  | 'part_types_replaced'
  | 'repeat_replacements'
  | 'latest_replacement'
  | 'replacements_last_12m'
  | 'rank';

type SortDir = 'asc' | 'desc';

function getLast12mCellClass(count: number, maxCount: number): string {
  if (count <= 0) return '';
  if (maxCount <= 0) return 'bg-[#ECF7F0] text-[#21834A] dark:bg-emerald-900/25 dark:text-emerald-200';
  const ratio = count / Math.max(maxCount, 1);
  if (ratio >= 0.7) {
    return 'bg-[#BDE4CC] text-[#114D2A] font-semibold dark:bg-emerald-700/45 dark:text-emerald-100';
  }
  if (ratio >= 0.35) {
    return 'bg-[#D6EFE0] text-[#176437] font-medium dark:bg-emerald-800/35 dark:text-emerald-200';
  }
  return 'bg-[#ECF7F0] text-[#21834A] dark:bg-emerald-900/20 dark:text-emerald-200';
}

function parseIsoUtc(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const m = String(dateStr).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return new Date(Date.UTC(y, mo - 1, d));
}

function getTodayIsoWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

function computeCalendarInterval(startStr: string, endStr: string): {
  totalDays: number;
  label: string;
  shortLabel: string;
} {
  const d1 = parseIsoUtc(startStr);
  const d2 = parseIsoUtc(endStr);
  if (!d1 || !d2) {
    return { totalDays: 0, label: '-', shortLabel: '-' };
  }
  const totalDays = Math.max(0, Math.round((d2.getTime() - d1.getTime()) / 86400000));
  if (totalDays === 0) {
    return { totalDays: 0, label: 'Same day', shortLabel: '0d' };
  }

  let years = d2.getUTCFullYear() - d1.getUTCFullYear();
  let months = d2.getUTCMonth() - d1.getUTCMonth();
  let days = d2.getUTCDate() - d1.getUTCDate();

  if (days < 0) {
    const prevMonthLastDay = new Date(Date.UTC(d2.getUTCFullYear(), d2.getUTCMonth(), 0)).getUTCDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  if (years < 0) {
    years = 0;
    months = 0;
    days = totalDays;
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mo' : 'mos'}`);
  if (days > 0 || parts.length === 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);

  return {
    totalDays,
    label: parts.join(' '),
    shortLabel: `${totalDays}d`
  };
}

function formatAverageDaysSummary(avgDays: number): { main: string; sub: string } {
  const rounded = Math.round(avgDays);
  if (rounded === 0) return { main: '0 days', sub: 'Same-day cycle' };
  if (rounded < 30) {
    return { main: `${rounded} ${rounded === 1 ? 'day' : 'days'}`, sub: `~${(rounded / 7).toFixed(1)} wks` };
  }
  if (rounded < 365) {
    return { main: `${rounded} days`, sub: `~${(rounded / 30.44).toFixed(1)} mos` };
  }
  return { main: `${rounded} days`, sub: `~${(rounded / 365.25).toFixed(1)} yrs` };
}

function formatQtyText(pcs: number, set: number, total?: number): string {
  const pieces: string[] = [];
  if (pcs > 0) pieces.push(`${pcs} PCS`);
  if (set > 0) pieces.push(`${set} SET`);
  if (pieces.length > 0) return pieces.join(', ');
  return total !== undefined ? `${total}` : '-';
}

export const UnitSummaryPage: React.FC = () => {
  const [data, setData] = useState<UnitSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Separate Escalator vs Elevator tabs
  const [activeUnitType, setActiveUnitType] = useState<'Eskalator' | 'Elevator'>('Eskalator');
  const [vendorFilter, setVendorFilter] = useState<'ALL' | 'VERTEX' | 'APEX' | 'KINETIX'>('ALL');
  const [seriesFilter, setSeriesFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [unitFilterMode, setUnitFilterMode] = useState<'ALL' | 'REPLACED' | 'REPEAT'>('ALL');

  // Default sort: Rank (by total) ascending -> highest total replacements first
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  // Detail modal when clicking a unit row + companion timeline popup on right
  const [selectedUnit, setSelectedUnit] = useState<UnitSummaryRow | null>(null);
  const [selectedPartTimeline, setSelectedPartTimeline] = useState<UnitSummaryPartBreakdown | null>(null);
  const [timelinePanelVisible, setTimelinePanelVisible] = useState(false);

  const closeUnitModal = useCallback(() => {
    setTimelinePanelVisible(false);
    setSelectedPartTimeline(null);
    setSelectedUnit(null);
  }, []);

  const closeTimelinePanel = useCallback(() => {
    setTimelinePanelVisible(false);
    setSelectedPartTimeline(null);
  }, []);

  useEffect(() => {
    setTimelinePanelVisible(false);
    setSelectedPartTimeline(null);
  }, [selectedUnit?.unit_id]);

  const handleSelectPartRow = useCallback((part: UnitSummaryPartBreakdown) => {
    setSelectedPartTimeline((prev) => {
      if (prev && prev.part_name === part.part_name) {
        setTimelinePanelVisible(false);
        return null;
      }
      return part;
    });
  }, []);

  // Animate right popup entrance smoothly
  useEffect(() => {
    if (!selectedPartTimeline) {
      setTimelinePanelVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setTimelinePanelVisible(true));
    return () => cancelAnimationFrame(raf);
  }, [selectedPartTimeline]);

  // Body scroll lock & Escape key handling for Unit Breakdown + Timeline dual modal
  useEffect(() => {
    if (!selectedUnit) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedPartTimeline) {
          closeTimelinePanel();
        } else {
          closeUnitModal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedUnit, selectedPartTimeline, closeTimelinePanel, closeUnitModal]);

  // Precompute timeline events and interval analysis for the selected part
  const partTimelineAnalysis = useMemo(() => {
    if (!selectedPartTimeline) return null;
    const rawEvents: UnitSummaryPartReplacementEvent[] =
      selectedPartTimeline.replacement_events && selectedPartTimeline.replacement_events.length > 0
        ? [...selectedPartTimeline.replacement_events].sort(
            (a, b) => a.date.localeCompare(b.date) || a.report_id - b.report_id
          )
        : (() => {
            const fallback: UnitSummaryPartReplacementEvent[] = [];
            if (selectedPartTimeline.first_replacement) {
              fallback.push({
                report_id: 1,
                report_number: '',
                date: selectedPartTimeline.first_replacement,
                source_category: '',
                total_qty: selectedPartTimeline.total_qty,
                pcs_qty: selectedPartTimeline.pcs_qty,
                set_qty: selectedPartTimeline.set_qty
              });
            }
            if (
              selectedPartTimeline.latest_replacement &&
              selectedPartTimeline.latest_replacement !== selectedPartTimeline.first_replacement
            ) {
              fallback.push({
                report_id: 2,
                report_number: '',
                date: selectedPartTimeline.latest_replacement,
                source_category: '',
                total_qty: 0,
                pcs_qty: 0,
                set_qty: 0
              });
            }
            return fallback;
          })();

    const intervals: Array<{
      fromIndex: number;
      toIndex: number;
      fromDate: string;
      toDate: string;
      totalDays: number;
      label: string;
      shortLabel: string;
    }> = [];

    for (let i = 0; i < rawEvents.length - 1; i++) {
      const iv = computeCalendarInterval(rawEvents[i].date, rawEvents[i + 1].date);
      intervals.push({
        fromIndex: i + 1,
        toIndex: i + 2,
        fromDate: rawEvents[i].date,
        toDate: rawEvents[i + 1].date,
        ...iv
      });
    }

    const todayIso = getTodayIsoWib();
    const latestDate = rawEvents.length > 0 ? rawEvents[rawEvents.length - 1].date : null;
    const firstDate = rawEvents.length > 0 ? rawEvents[0].date : null;

    const sinceLatest = latestDate ? computeCalendarInterval(latestDate, todayIso) : null;
    const totalSpan =
      firstDate && latestDate && rawEvents.length > 1
        ? computeCalendarInterval(firstDate, latestDate)
        : null;

    const avgDays =
      intervals.length > 0
        ? intervals.reduce((sum, iv) => sum + iv.totalDays, 0) / intervals.length
        : null;

    let shortestGap = intervals.length > 0 ? intervals[0] : null;
    let longestGap = intervals.length > 0 ? intervals[0] : null;
    for (const iv of intervals) {
      if (shortestGap && iv.totalDays < shortestGap.totalDays) shortestGap = iv;
      if (longestGap && iv.totalDays > longestGap.totalDays) longestGap = iv;
    }

    let trend: 'shortening' | 'extending' | 'stable' | null = null;
    let trendDeltaDays: number | null = null;
    if (intervals.length >= 2) {
      const prevGap = intervals[intervals.length - 2].totalDays;
      const lastGap = intervals[intervals.length - 1].totalDays;
      trendDeltaDays = lastGap - prevGap;
      if (trendDeltaDays <= -7) trend = 'shortening';
      else if (trendDeltaDays >= 7) trend = 'extending';
      else trend = 'stable';
    }

    return {
      events: rawEvents,
      intervals,
      avgDays,
      shortestGap,
      longestGap,
      totalSpan,
      sinceLatest,
      todayIso,
      trend,
      trendDeltaDays
    };
  }, [selectedPartTimeline]);

  // Date history popup when clicking Latest replacement date
  const [dateHistoryModal, setDateHistoryModal] = useState<{
    unit: UnitSummaryRow;
    sortDir: 'asc' | 'desc';
    searchQuery: string;
    loading: boolean;
    error: string;
    reportCount: number;
    events: Array<{
      key: string;
      date: string;
      component_name: string;
      quantity: number;
      unit: 'PCS' | 'SET';
      pcs_qty: number;
      set_qty: number;
    }>;
  } | null>(null);

  const openDateHistoryModal = async (unit: UnitSummaryRow) => {
    setDateHistoryModal({
      unit,
      sortDir: 'desc',
      searchQuery: '',
      loading: true,
      error: '',
      reportCount: 0,
      events: []
    });
    try {
      const q = new URLSearchParams({
        unit_id: String(unit.unit_id),
        unit_type: activeUnitType,
        limit: 'all'
      });
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);

      const res = await apiRequest<{ success: boolean; data: PartReplacement[] }>(
        `/part-replacements?${q.toString()}`
      );
      const reports = res.data || [];
      const mapped: Array<{
        key: string;
        date: string;
        component_name: string;
        quantity: number;
        unit: 'PCS' | 'SET';
        pcs_qty: number;
        set_qty: number;
      }> = [];

      for (const rep of reports) {
        const items = (rep.items || []).filter(
          (it) =>
            String(it.component_name || '').trim() !== '' &&
            String(it.component_name || '').trim().toUpperCase() !== 'N/A'
        );
        if (items.length === 0) {
          mapped.push({
            key: `${rep.id}-empty`,
            date: rep.replacement_date,
            component_name: '-',
            quantity: 0,
            unit: 'PCS',
            pcs_qty: 0,
            set_qty: 0
          });
        } else {
          items.forEach((it, idx) => {
            const qty = Number(it.quantity || 0);
            const unitTypeLabel: 'PCS' | 'SET' =
              String(it.unit || 'PCS').toUpperCase() === 'SET' ? 'SET' : 'PCS';
            mapped.push({
              key: `${rep.id}-${it.id ?? idx}`,
              date: rep.replacement_date,
              component_name: String(it.component_name || '').trim(),
              quantity: qty,
              unit: unitTypeLabel,
              pcs_qty: unitTypeLabel === 'PCS' ? qty : 0,
              set_qty: unitTypeLabel === 'SET' ? qty : 0
            });
          });
        }
      }

      setDateHistoryModal((prev) =>
        prev
          ? { ...prev, loading: false, reportCount: reports.length, events: mapped }
          : null
      );
    } catch (err: any) {
      setDateHistoryModal((prev) =>
        prev
          ? { ...prev, loading: false, error: err?.message || 'Failed to load replacement history.' }
          : null
      );
    }
  };

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const q = new URLSearchParams();
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);
      const res = await apiRequest<{ success: boolean; data: UnitSummaryResponse }>(
        `/part-replacements/units-summary${q.toString() ? `?${q.toString()}` : ''}`
      );
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load unit summary.');
    } finally {
      setLoading(false);
    }
  }, [vendorFilter]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const activeSection: UnitSummarySection | null = data ? data[activeUnitType] : null;
  const isEscalator = activeUnitType === 'Eskalator';

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'unit_name' || key === 'rank' ? 'asc' : 'desc');
    }
  };

  const filteredAndSortedUnits = useMemo(() => {
    if (!activeSection) return [];
    const q = search.trim().toLowerCase();

    const filtered = activeSection.units.filter((u) => {
      if (seriesFilter !== 'ALL' && u.series !== seriesFilter) return false;
      if (unitFilterMode === 'REPLACED' && u.total_replacements === 0) return false;
      if (unitFilterMode === 'REPEAT' && u.repeat_replacements === 0) return false;
      if (q) {
        const matchUnit = u.unit_name.toLowerCase().includes(q);
        const matchSeries = u.series.toLowerCase().includes(q);
        const matchArea = (u.unit_area || '').toLowerCase().includes(q);
        const matchPart = u.part_breakdown.some((p) => p.part_name.toLowerCase().includes(q));
        if (!matchUnit && !matchSeries && !matchArea && !matchPart) return false;
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortKey === 'unit_name') {
        return a.unit_name.localeCompare(b.unit_name, undefined, { numeric: true, sensitivity: 'base' }) * mult;
      }
      if (sortKey === 'latest_replacement') {
        const va = a.latest_replacement || '';
        const vb = b.latest_replacement || '';
        if (!va && !vb) return a.unit_name.localeCompare(b.unit_name, undefined, { numeric: true });
        if (!va) return 1;
        if (!vb) return -1;
        return va.localeCompare(vb) * mult;
      }
      if (sortKey === 'rank') {
        if (a.rank === null && b.rank === null) {
          return a.unit_name.localeCompare(b.unit_name, undefined, { numeric: true, sensitivity: 'base' });
        }
        if (a.rank === null) return 1;
        if (b.rank === null) return -1;
        const rDiff = (a.rank - b.rank) * mult;
        if (rDiff !== 0) return rDiff;
        return a.unit_name.localeCompare(b.unit_name, undefined, { numeric: true, sensitivity: 'base' });
      }
      const diff = (a[sortKey] - b[sortKey]) * mult;
      if (diff !== 0) return diff;
      return a.unit_name.localeCompare(b.unit_name, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [activeSection, search, seriesFilter, unitFilterMode, sortKey, sortDir]);

  const displayedDateHistoryEvents = useMemo(() => {
    if (!dateHistoryModal) return [];
    const q = dateHistoryModal.searchQuery.trim().toLowerCase();
    const filtered = dateHistoryModal.events.filter((ev) => {
      if (!q) return true;
      const formattedDate = formatDate(ev.date).toLowerCase();
      return (
        ev.component_name.toLowerCase().includes(q) ||
        ev.date.toLowerCase().includes(q) ||
        formattedDate.includes(q)
      );
    });
    const mult = dateHistoryModal.sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date) * mult;
      if (dateCmp !== 0) return dateCmp;
      return a.component_name.localeCompare(b.component_name);
    });
  }, [dateHistoryModal]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3 h-3 opacity-45 shrink-0" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#0D9488] shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#0D9488] shrink-0" />
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="bg-white p-4 sm:p-5 rounded-[20px] border border-[#E2E8F0] shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0F766E]" />
              <h2 className="text-[17px] font-bold text-[#0F172A]">Unit Summary</h2>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Summary of part replacements across every unit, part types replaced, repeat replacements, last 12 months activity, and rank
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchSummary}
              disabled={loading}
              className="p-2 text-[#64748B] hover:text-[#0F766E] hover:bg-[#F0FDFA] rounded-[10px] border border-[#E2E8F0] transition-colors cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Escalator vs Elevator Separation Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#E2E8F0]/80">
          <SlidingTabGroup<'Eskalator' | 'Elevator'>
            layoutId="unit-summary-unit-tabs"
            value={activeUnitType}
            onChange={(val) => {
              setActiveUnitType(val);
              setSeriesFilter('ALL');
              setSelectedUnit(null);
            }}
            options={[
              { id: 'Eskalator', label: 'Escalator' },
              { id: 'Elevator', label: 'Elevator' }
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={seriesFilter}
              onChange={(e) => setSeriesFilter(e.target.value)}
              className="text-xs font-semibold px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            >
              <option value="ALL">All Series</option>
              {(activeSection?.series_list || []).map((s) => (
                <option key={s} value={s}>
                  Series {s}
                </option>
              ))}
            </select>

            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value as any)}
              className="text-xs font-semibold px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            >
              <option value="ALL">All Vendors</option>
              <option value="VERTEX">Vertex</option>
              <option value="APEX">ApexLift</option>
              <option value="KINETIX">Kinetix</option>
            </select>

            <SlidingTabGroup<'ALL' | 'REPLACED' | 'REPEAT'>
              layoutId="unit-summary-mode-tabs"
              variant="segmented"
              value={unitFilterMode}
              onChange={(val) => setUnitFilterMode(val)}
              options={[
                { id: 'ALL', label: 'All Units' },
                { id: 'REPLACED', label: 'Replaced' },
                { id: 'REPEAT', label: 'With Repeats' }
              ]}
            />
          </div>
        </div>

        {/* Search Bar + Fleet Info */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${isEscalator ? 'Escalator' : 'Elevator'} unit, series, area, or replaced part...`}
              className="w-full text-xs pl-9 pr-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          {activeSection && (
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B] tabular-nums">
              <span>
                Showing <strong className="text-[#0F172A]">{filteredAndSortedUnits.length}</strong> of{' '}
                <strong className="text-[#0F172A]">{activeSection.total_fleet_units}</strong> units
              </span>
              {data?.last_12m_cutoff && (
                <>
                  <span className="hidden sm:inline text-[#E2E8F0]">|</span>
                  <span>
                    Last 12m since <strong className="font-mono text-[#0F172A]">{formatDate(data.last_12m_cutoff)}</strong>
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact KPI Row */}
      {activeSection && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <InteractiveSpotlightCard
            delay={0}
            className="bg-white p-3.5 rounded-[16px] border border-[#E2E8F0] shadow-2xs"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">
              Total {isEscalator ? 'Escalator' : 'Elevator'} Units
            </div>
            <div className="text-xl font-bold font-mono text-[#0F172A] mt-1 tabular-nums">
              <AnimatedNumber value={activeSection.total_fleet_units} />
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">All active fleet units</div>
          </InteractiveSpotlightCard>

          <InteractiveSpotlightCard
            delay={0.04}
            className="bg-white p-3.5 rounded-[16px] border border-[#E2E8F0] shadow-2xs"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">Units with Replacements</div>
            <div className="text-xl font-bold font-mono text-[#0F172A] mt-1 tabular-nums">
              <AnimatedNumber value={activeSection.replaced_units_count} />
              <span className="text-xs font-normal text-[#64748B]"> / {activeSection.total_fleet_units}</span>
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">
              {activeSection.total_fleet_units > 0
                ? `${((activeSection.replaced_units_count / activeSection.total_fleet_units) * 100).toFixed(1)}% of fleet`
                : '0.0% of fleet'}
            </div>
          </InteractiveSpotlightCard>

          <InteractiveSpotlightCard
            delay={0.08}
            className="bg-white p-3.5 rounded-[16px] border border-[#E2E8F0] shadow-2xs"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">Total Replacements</div>
            <div className="text-xl font-bold font-mono text-[#0D9488] mt-1 tabular-nums">
              <AnimatedNumber value={activeSection.total_replacements} />
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">Part replacement events</div>
          </InteractiveSpotlightCard>

          <InteractiveSpotlightCard
            delay={0.12}
            className="bg-white p-3.5 rounded-[16px] border border-[#E2E8F0] shadow-2xs"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">Repeat Replacements</div>
            <div
              className={`text-xl font-bold font-mono mt-1 tabular-nums ${
                activeSection.total_repeat_replacements > 0 ? 'text-[#C53B49]' : 'text-[#21834A]'
              }`}
            >
              <AnimatedNumber value={activeSection.total_repeat_replacements} />
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">Repeated part types</div>
          </InteractiveSpotlightCard>

          <InteractiveSpotlightCard
            delay={0.16}
            className="bg-white p-3.5 rounded-[16px] border border-[#E2E8F0] shadow-2xs col-span-2 lg:col-span-1"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">Last 12 Months</div>
            <div className="text-xl font-bold font-mono text-[#21834A] mt-1 tabular-nums">
              <AnimatedNumber value={activeSection.replacements_last_12m} />
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">Recent replacement events</div>
          </InteractiveSpotlightCard>
        </div>
      )}

      {errorMsg && (
        <div className="vt-badge-rejected p-3 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[12px] flex items-center gap-2 text-xs text-[#C53B49] font-semibold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Unit Summary Table */}
      <div className="bg-white rounded-[20px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-center text-[11px] min-w-[760px] border-collapse">
            <thead>
              <tr className="bg-[#F0FDFA] text-[#0F172A] border-b border-[#C5D8F6] font-bold select-none">
                <th className="py-2.5 px-3 border-r border-[#C5D8F6]/70 w-[17%] text-left">
                  <button
                    type="button"
                    onClick={() => handleSort('unit_name')}
                    className="w-full flex items-center justify-between gap-1 text-left cursor-pointer hover:opacity-80"
                  >
                    <span className="truncate flex-1 text-left">Unit</span>
                    {renderSortIcon('unit_name')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[18%]">
                  <button
                    type="button"
                    onClick={() => handleSort('total_replacements')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">Total replacements</span>
                    {renderSortIcon('total_replacements')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[13%]">
                  <button
                    type="button"
                    onClick={() => handleSort('part_types_replaced')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">Part types replaced</span>
                    {renderSortIcon('part_types_replaced')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[15%]">
                  <button
                    type="button"
                    onClick={() => handleSort('repeat_replacements')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">Repeat replacements</span>
                    {renderSortIcon('repeat_replacements')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[14%] text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('latest_replacement')}
                    className="w-full flex items-center justify-end gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-right flex-1">Latest replacement</span>
                    {renderSortIcon('latest_replacement')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[14%]">
                  <button
                    type="button"
                    onClick={() => handleSort('replacements_last_12m')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">Replacements in last 12 months</span>
                    {renderSortIcon('replacements_last_12m')}
                  </button>
                </th>
                <th className="py-2.5 px-2 w-[9%]">
                  <button
                    type="button"
                    onClick={() => handleSort('rank')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">
                      Rank
                      <span className="block text-[9.5px] font-semibold opacity-80">(by total)</span>
                    </span>
                    {renderSortIcon('rank')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <ElevatorLoader
                      label={`Calculating ${isEscalator ? 'Escalator' : 'Elevator'} unit summary...`}
                    />
                  </td>
                </tr>
              ) : filteredAndSortedUnits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-[#64748B]">
                    No {isEscalator ? 'Escalator' : 'Elevator'} units match your current filter.
                  </td>
                </tr>
              ) : (
                filteredAndSortedUnits.map((row) => {
                  const maxTotal = activeSection?.max_total_replacements || 1;
                  const barPct =
                    row.total_replacements > 0
                      ? Math.max(6, Math.round((row.total_replacements / maxTotal) * 100))
                      : 0;

                  const repeatSeverity =
                    row.repeat_replacements >= 5
                      ? 'high'
                      : row.repeat_replacements > 0
                      ? 'medium'
                      : 'none';

                  const last12mClass = getLast12mCellClass(
                    row.replacements_last_12m,
                    activeSection?.max_last_12m || 0
                  );

                  return (
                    <tr
                      key={row.unit_id}
                      onClick={() => setSelectedUnit(row)}
                      className="table-row-hover transition-colors cursor-pointer"
                      title="Click to inspect replaced parts for this unit"
                    >
                      {/* Unit */}
                      <td className="py-2 px-3 border-r border-[#E2E8F0]/70 font-mono font-bold text-[#0F172A] text-left">
                        <div className="truncate text-left" title={`${row.unit_name}${row.unit_area ? ` · ${row.unit_area}` : ''}`}>
                          {row.unit_name}
                        </div>
                      </td>

                      {/* Total replacements with analytical blue data bar */}
                      <td className="py-2 px-2 border-r border-[#E2E8F0]/70 text-center font-mono tabular-nums">
                        {row.total_replacements > 0 ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <div className="flex-1 h-3.5 bg-transparent flex items-center min-w-0">
                              <div
                                className="vt-bar-slide vt-bar-sheen h-3 rounded-[2px] border border-[#0D9488]/45 bg-gradient-to-r from-[#0D9488] to-[#91BDF2] transition-all"
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                            <span className="text-[#0F172A] font-semibold min-w-[22px] text-center shrink-0">
                              {row.total_replacements}
                            </span>
                          </div>
                        ) : (
                          <div className="text-center text-[#64748B]">-</div>
                        )}
                      </td>

                      {/* Part types replaced */}
                      <td
                        className="py-2 px-2 border-r border-[#E2E8F0]/70 text-center font-mono tabular-nums text-[#0F172A]"
                        title={
                          row.part_breakdown.length > 0
                            ? row.part_breakdown.map((p) => `${p.part_name} (${p.replacement_count}x)`).join(', ')
                            : 'No parts replaced'
                        }
                      >
                        {row.part_types_replaced > 0 ? (
                          row.part_types_replaced
                        ) : (
                          <span className="text-[#64748B]">-</span>
                        )}
                      </td>

                      {/* Repeat replacements */}
                      <td
                        className={`py-2 px-2 border-r border-[#E2E8F0]/70 text-center font-mono tabular-nums ${
                          repeatSeverity === 'high' ? 'bg-[#FDF0F1] text-[#C53B49] font-bold' : ''
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
                              repeatSeverity === 'high'
                                ? 'bg-[#C53B49] border-[#A62F3B]/60'
                                : repeatSeverity === 'medium'
                                ? 'bg-[#F29B38] border-[#B87514]/60'
                                : 'bg-[#21834A] border-[#176437]/50'
                            }`}
                            title={
                              repeatSeverity === 'none'
                                ? 'No repeat part replacements'
                                : `${row.repeat_replacements} repeat replacement(s) across ${row.repeat_part_types_count} part type(s)`
                            }
                          />
                          <span
                            className={
                              repeatSeverity === 'high'
                                ? 'text-[#C53B49] font-bold'
                                : repeatSeverity === 'medium'
                                ? 'text-[#0F172A] font-semibold'
                                : 'text-[#64748B]'
                            }
                          >
                            {row.repeat_replacements > 0 ? row.repeat_replacements : '-'}
                          </span>
                        </div>
                      </td>

                      {/* Latest replacement */}
                      <td className="py-2 px-2 border-r border-[#E2E8F0]/70 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                        {row.latest_replacement ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDateHistoryModal(row);
                            }}
                            title="Click to view all replacement dates, components, and quantities"
                            className="inline-flex items-center justify-end font-mono tabular-nums text-[#0F172A] hover:text-[#0D9488] hover:underline decoration-[#0D9488]/70 underline-offset-2 cursor-pointer transition-colors"
                          >
                            {formatDate(row.latest_replacement)}
                          </button>
                        ) : (
                          <span className="text-[#64748B]">-</span>
                        )}
                      </td>

                      {/* Replacements in last 12 months */}
                      <td
                        className={`py-2 px-2 border-r border-[#E2E8F0]/70 text-center font-mono tabular-nums whitespace-nowrap ${last12mClass}`}
                      >
                        {row.replacements_last_12m > 0 ? (
                          row.replacements_last_12m
                        ) : (
                          <span className="text-[#64748B]">-</span>
                        )}
                      </td>

                      {/* Rank (by total) */}
                      <td className="py-2 px-2 text-center font-mono tabular-nums">
                        {row.rank !== null ? (
                          <span
                            className={`inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded font-bold ${
                              row.rank === 1
                                ? 'bg-[#0F766E] text-white'
                                : row.rank <= 3
                                ? 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] border border-[#C5D8F6]'
                                : 'text-[#0F172A]'
                            }`}
                          >
                            {row.rank}
                          </span>
                        ) : (
                          <span className="text-[#64748B]">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Legend */}
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#64748B]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#21834A] border border-[#176437]/50" />
              <span>0 Repeat</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F29B38] border border-[#B87514]/60" />
              <span>1–4 Repeats</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C53B49] border border-[#A62F3B]/60" />
              <span>5+ Repeats (High)</span>
            </span>
          </div>
          <span>Click any unit row to inspect all replaced part types and repeat details</span>
        </div>
      </div>

      {/* Unit Part Breakdown Modal + Companion Part Timeline Popup */}
      {selectedUnit && (
        <div className="vt-modal-stage fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          {/* Backdrop */}
          <div
            className="vt-modal-backdrop fixed inset-0 bg-[#0F172A]/60 backdrop-blur-xs transition-opacity"
            onClick={closeUnitModal}
          />

          {/* Dual-Popup Container: Centers when single, smoothly shifts left + reveals timeline on right */}
          <div
            className={`relative z-10 my-auto w-full flex flex-col lg:flex-row items-stretch justify-center gap-4 transition-all duration-300 ease-out ${
              selectedPartTimeline ? 'max-w-[1380px]' : 'max-w-3xl'
            }`}
          >
            {/* LEFT POPUP: Unit Part Breakdown */}
            <div
              className={`vt-modal-pop bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-[#E2E8F0] max-h-[92vh] flex flex-col overflow-hidden transition-all duration-300 ease-out ${
                selectedPartTimeline ? 'w-full lg:w-[53%] shrink-0' : 'w-full'
              }`}
              role="dialog"
              aria-modal="true"
            >
              {/* Header */}
              <div className="flex items-start justify-between p-5 border-b shrink-0 border-[#E2E8F0] bg-[#F8FAFC]">
                <div>
                  <h3 className="text-base font-bold leading-tight text-[#0F172A]">
                    {selectedUnit.unit_name} ({selectedUnit.series})
                  </h3>
                  <p className="text-xs mt-0.5 text-[#64748B]">
                    {isEscalator ? 'Escalator' : 'Elevator'} · {selectedUnit.vendor_name}
                    {selectedUnit.unit_area ? ` · ${selectedUnit.unit_area}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeUnitModal}
                  className="p-1.5 rounded-lg transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer text-[#64748B] hover:text-[#0F172A] hover:bg-[#F0FDFA]"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 overflow-y-auto flex-1">
                <div className="space-y-4 text-xs">
                  {/* Summary Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Total Replacements</div>
                      <div className="text-base font-bold font-mono text-[#0F766E] mt-0.5 tabular-nums">
                        {selectedUnit.total_replacements}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {selectedUnit.rank !== null ? `Rank #${selectedUnit.rank} by total` : 'No replacements yet'}
                      </div>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Part Types Replaced</div>
                      <div className="text-base font-bold font-mono text-[#0F172A] mt-0.5 tabular-nums">
                        {selectedUnit.part_types_replaced}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        Qty: {selectedUnit.pcs_qty} PCS · {selectedUnit.set_qty} SET
                      </div>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Repeat Replacements</div>
                      <div
                        className={`text-base font-bold font-mono mt-0.5 tabular-nums ${
                          selectedUnit.repeat_replacements > 0 ? 'text-[#C53B49]' : 'text-[#21834A]'
                        }`}
                      >
                        {selectedUnit.repeat_replacements}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {selectedUnit.repeat_part_types_count} part type(s) repeated
                      </div>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Last 12 Months</div>
                      <div className="text-base font-bold font-mono text-[#21834A] mt-0.5 tabular-nums">
                        {selectedUnit.replacements_last_12m}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        Latest: {formatDate(selectedUnit.latest_replacement)}
                      </div>
                    </div>
                  </div>

                  {/* Replaced Parts List */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                        <Wrench className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Replaced Part Types ({selectedUnit.part_breakdown.length})</span>
                      </div>
                      <span className="text-[11px] text-[#64748B]">
                        Click any part row to view replacement timeline &amp; interval analysis
                      </span>
                    </div>

                    {selectedUnit.part_breakdown.length === 0 ? (
                      <div className="py-8 text-center text-[#64748B] bg-[#F8FAFC] rounded-[12px] border border-[#E2E8F0]">
                        No part replacements recorded for this unit yet.
                      </div>
                    ) : (
                      <div className="max-h-[380px] overflow-y-auto border border-[#E2E8F0] rounded-[12px]">
                        <table className="w-full text-center text-xs">
                          <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold sticky top-0 z-10">
                            <tr>
                              <th className="py-2.5 px-3 text-left">Part</th>
                              <th className="py-2.5 px-3 text-center">Replacements</th>
                              <th className="py-2.5 px-3 text-center">Qty</th>
                              <th className="py-2.5 px-3 text-right">First</th>
                              <th className="py-2.5 px-3 text-right">Latest</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]/70">
                            {selectedUnit.part_breakdown.map((p) => {
                              const isSelectedRow = selectedPartTimeline?.part_name === p.part_name;
                              return (
                                <tr
                                  key={p.part_name}
                                  onClick={() => handleSelectPartRow(p)}
                                  title="Click to inspect replacement timeline and interval analysis"
                                  className={`cursor-pointer transition-colors ${
                                    isSelectedRow
                                      ? 'bg-[#EDF3FC]'
                                      : 'table-row-hover'
                                  }`}
                                >
                                  <td className="py-2.5 px-3 font-semibold text-[#0F172A] text-left">
                                    <div className="flex items-center justify-start gap-1.5">
                                      <span className={isSelectedRow ? 'text-[#3566B3] font-bold' : ''}>
                                        {p.part_name}
                                      </span>
                                      {p.repeat_count > 0 && (
                                        <span className="vt-badge-rejected inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FDF0F1] text-[#C53B49] border border-[#F4C5CA] text-[10px] font-bold">
                                          <Repeat className="w-2.5 h-2.5" />
                                          +{p.repeat_count}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono font-bold tabular-nums text-[#0F172A]">
                                    {p.replacement_count}x
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#64748B]">
                                    {formatQtyText(p.pcs_qty, p.set_qty, p.total_qty)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                                    {formatDate(p.first_replacement)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      <span>{formatDate(p.latest_replacement)}</span>
                                      <ChevronRight
                                        className={`w-3.5 h-3.5 transition-transform ${
                                          isSelectedRow
                                            ? 'text-[#0D9488] translate-x-0.5'
                                            : 'text-[#64748B]/60'
                                        }`}
                                      />
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT POPUP: Straight-Line Replacement Timeline & Interval Analysis */}
            {selectedPartTimeline && partTimelineAnalysis && (
              <div
                className={`bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-[#E2E8F0] max-h-[92vh] flex flex-col overflow-hidden w-full lg:w-[47%] shrink-0 transition-all duration-300 ease-out ${
                  timelinePanelVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-4'
                }`}
                role="dialog"
                aria-label={`${selectedPartTimeline.part_name} Replacement Timeline`}
              >
                {/* Right Popup Header */}
                <div className="flex items-start justify-between p-5 border-b shrink-0 border-[#E2E8F0] bg-[#F8FAFC]">
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0D9488]">
                      <Activity className="w-3.5 h-3.5 shrink-0" />
                      <span>Replacement Timeline &amp; Interval Analysis</span>
                    </div>
                    <h3 className="text-base font-bold leading-tight text-[#0F172A] mt-0.5 truncate">
                      {selectedPartTimeline.part_name}
                    </h3>
                    <p className="text-xs mt-0.5 text-[#64748B]">
                      {selectedUnit.unit_name} · {partTimelineAnalysis.events.length} replacement
                      {partTimelineAnalysis.events.length === 1 ? '' : 's'} recorded
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeTimelinePanel}
                    className="p-1.5 rounded-lg transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer text-[#64748B] hover:text-[#0F172A] hover:bg-[#F0FDFA] shrink-0"
                    aria-label="Close timeline panel"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Right Popup Body */}
                <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
                  {/* Top Interval KPI Cards */}
                  <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Average Gap</div>
                      {partTimelineAnalysis.avgDays !== null ? (
                        <>
                          <div className="text-sm font-bold font-mono text-[#0D9488] mt-0.5">
                            {formatAverageDaysSummary(partTimelineAnalysis.avgDays).main}
                          </div>
                          <div className="text-[10px] text-[#64748B]">
                            {formatAverageDaysSummary(partTimelineAnalysis.avgDays).sub}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-sm font-bold font-mono text-[#0F172A] mt-0.5">-</div>
                          <div className="text-[10px] text-[#64748B]">1st replacement</div>
                        </>
                      )}
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">
                        {partTimelineAnalysis.intervals.length >= 2
                          ? 'Shortest / Longest'
                          : partTimelineAnalysis.intervals.length === 1
                          ? 'Interval (#1 → #2)'
                          : 'Total Qty'}
                      </div>
                      {partTimelineAnalysis.intervals.length >= 2 &&
                      partTimelineAnalysis.shortestGap &&
                      partTimelineAnalysis.longestGap ? (
                        <>
                          <div className="text-sm font-bold font-mono text-[#0F172A] mt-0.5">
                            {partTimelineAnalysis.shortestGap.totalDays}d / {partTimelineAnalysis.longestGap.totalDays}d
                          </div>
                          <div className="text-[10px] text-[#64748B]">
                            Min #{partTimelineAnalysis.shortestGap.fromIndex}→#{partTimelineAnalysis.shortestGap.toIndex} · Max #{partTimelineAnalysis.longestGap.fromIndex}→#{partTimelineAnalysis.longestGap.toIndex}
                          </div>
                        </>
                      ) : partTimelineAnalysis.intervals.length === 1 ? (
                        <>
                          <div className="text-sm font-bold font-mono text-[#0F172A] mt-0.5">
                            {partTimelineAnalysis.intervals[0].totalDays} days
                          </div>
                          <div className="text-[10px] text-[#64748B]">
                            {partTimelineAnalysis.intervals[0].label}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-sm font-bold font-mono text-[#0F172A] mt-0.5">
                            {formatQtyText(
                              selectedPartTimeline.pcs_qty,
                              selectedPartTimeline.set_qty,
                              selectedPartTimeline.total_qty
                            )}
                          </div>
                          <div className="text-[10px] text-[#64748B]">Single event</div>
                        </>
                      )}
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Since Latest</div>
                      {partTimelineAnalysis.sinceLatest ? (
                        <>
                          <div className="text-sm font-bold font-mono text-[#21834A] mt-0.5">
                            {partTimelineAnalysis.sinceLatest.totalDays}d ago
                          </div>
                          <div className="text-[10px] text-[#64748B] truncate">
                            {partTimelineAnalysis.sinceLatest.label}
                          </div>
                        </>
                      ) : (
                        <div className="text-sm font-bold font-mono text-[#64748B] mt-0.5">-</div>
                      )}
                    </div>
                  </div>

                  {/* Straight-Line Replacement Timeline with Horizontal Side Branches */}
                  <div className="rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                        <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Chronological Replacement Line</span>
                      </div>
                      <span className="text-[10px] font-mono text-[#64748B]">
                        Oldest (#1) → Latest (#{partTimelineAnalysis.events.length})
                      </span>
                    </div>

                    {partTimelineAnalysis.events.length === 0 ? (
                      <div className="py-6 text-center text-[#64748B]">
                        No dated replacement records available.
                      </div>
                    ) : (
                      <div className="relative pl-1">
                        {partTimelineAnalysis.events.map((ev, idx) => {
                          const isFirst = idx === 0;
                          const isLatest = idx === partTimelineAnalysis.events.length - 1;
                          const nextInterval =
                            idx < partTimelineAnalysis.intervals.length
                              ? partTimelineAnalysis.intervals[idx]
                              : null;

                          const intervalBadgeStyle =
                            nextInterval && nextInterval.totalDays < 30
                              ? 'vt-badge-rejected bg-[#FDF0F1] text-[#C53B49] border-[#F4C5CA]'
                              : nextInterval && nextInterval.totalDays < 90
                              ? 'vt-badge-pending bg-[#FDF6E9] text-[#B87514] border-[#F3D8A8]'
                              : 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] border-[#C5D8F6]';

                          return (
                            <div key={`${ev.report_id}-${idx}`}>
                              {/* Timeline Point Row: Vertical Spine + Node + Horizontal Side Line + Date Card */}
                              <div className="flex items-stretch">
                                {/* Vertical Straight Spine Column */}
                                <div className="w-7 shrink-0 flex flex-col items-center relative">
                                  {/* Top segment of straight line */}
                                  <div
                                    className={`w-[2.5px] flex-1 ${
                                      isFirst ? 'bg-transparent' : 'bg-[#0D9488]'
                                    }`}
                                  />
                                  {/* Numbered Node on the Straight Line */}
                                  <div
                                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] font-mono font-bold z-10 shrink-0 shadow-2xs ${
                                      isLatest && partTimelineAnalysis.events.length > 1
                                        ? 'bg-[#21834A] border-[#21834A] text-white'
                                        : 'bg-[#0F766E] border-[#0F766E] text-white'
                                    }`}
                                  >
                                    {idx + 1}
                                  </div>
                                  {/* Bottom segment of straight line */}
                                  <div
                                    className={`w-[2.5px] flex-1 ${
                                      isLatest
                                        ? 'border-l-[2.5px] border-dashed border-[#0D9488]/45 w-0'
                                        : 'bg-[#0D9488]'
                                    }`}
                                  />
                                </div>

                                {/* Horizontal Side Line ("garis kesamping") at the Date Point */}
                                <div className="w-7 sm:w-8 shrink-0 flex items-center">
                                  <div className="w-full h-[2px] bg-[#0D9488] relative">
                                    <span className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                                  </div>
                                </div>

                                {/* Date & Replacement Details Card */}
                                <div className="flex-1 min-w-0 py-1">
                                  <div
                                    className={`p-2.5 rounded-[11px] border bg-white shadow-2xs transition-colors ${
                                      isLatest && partTimelineAnalysis.events.length > 1
                                        ? 'border-[#BDE4CC]'
                                        : 'border-[#E2E8F0]'
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-mono font-extrabold text-[13px] text-[#0F172A] whitespace-nowrap">
                                          {formatDate(ev.date)}
                                        </span>
                                        <span
                                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                                            isFirst && isLatest
                                              ? 'vt-badge-open bg-[#EDF3FC] text-[#3566B3]'
                                              : isFirst
                                              ? 'vt-badge-open bg-[#EDF3FC] text-[#3566B3]'
                                              : isLatest
                                              ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A]'
                                              : 'bg-[#F8FAFC] text-[#334155]'
                                          }`}
                                        >
                                          {isFirst && isLatest
                                            ? 'Replacement #1'
                                            : isFirst
                                            ? '#1 · First'
                                            : isLatest
                                            ? `#${idx + 1} · Latest`
                                            : `Replacement #${idx + 1}`}
                                        </span>
                                      </div>

                                      <span className="font-mono font-bold text-[11px] text-[#0D9488] whitespace-nowrap">
                                        {formatQtyText(ev.pcs_qty, ev.set_qty, ev.total_qty)}
                                      </span>
                                    </div>

                                    {ev.source_category && (
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[10px] text-[#64748B]">
                                        <span>{ev.source_category}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Consecutive Interval Gap Segment Along the Vertical Line */}
                              {nextInterval && (
                                <div className="flex items-stretch">
                                  <div className="w-7 shrink-0 flex justify-center">
                                    <div className="w-[2.5px] bg-[#0D9488] min-h-[38px]" />
                                  </div>
                                  <div className="flex-1 pl-4 py-1.5 flex items-center">
                                    <div
                                      className={`inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-[9px] border text-[11px] font-semibold tabular-nums ${intervalBadgeStyle}`}
                                    >
                                      <Clock className="w-3 h-3 shrink-0" />
                                      <span className="font-mono text-[10px] opacity-80">
                                        #{nextInterval.fromIndex} → #{nextInterval.toIndex}:
                                      </span>
                                      <span className="font-bold">{nextInterval.label}</span>
                                      <span className="font-mono text-[10px] opacity-80">
                                        ({nextInterval.totalDays}{' '}
                                        {nextInterval.totalDays === 1 ? 'day' : 'days'})
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* Continuation Line to Today (Time in Service Since Latest Replacement) */}
                        {partTimelineAnalysis.sinceLatest && (
                          <div className="flex items-stretch">
                            <div className="w-7 shrink-0 flex flex-col items-center">
                              <div className="border-l-[2.5px] border-dashed border-[#0D9488]/45 h-3" />
                              <div className="w-3 h-3 rounded-full border-2 border-[#0D9488]/60 bg-white shrink-0" />
                            </div>
                            <div className="w-7 sm:w-8 shrink-0 flex items-center pt-1.5">
                              <div className="w-full border-t-[2px] border-dashed border-[#0D9488]/45" />
                            </div>
                            <div className="flex-1 pl-0 pt-1.5">
                              <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                                <span className="font-bold text-[#0F172A]">Today</span>
                                <span className="font-mono">({formatDate(partTimelineAnalysis.todayIso)})</span>
                                <span>·</span>
                                <span className="font-semibold text-[#21834A]">
                                  In service {partTimelineAnalysis.sinceLatest.label} ({partTimelineAnalysis.sinceLatest.totalDays}d)
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Interval Analysis Insights Box */}
                  <div className="rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                        Interval Analysis Summary
                      </span>
                      {partTimelineAnalysis.trend === 'shortening' && (
                        <span className="vt-badge-rejected inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDF0F1] text-[#C53B49] border border-[#F4C5CA]">
                          <TrendingDown className="w-3 h-3" />
                          Shortening Cycle
                        </span>
                      )}
                      {partTimelineAnalysis.trend === 'extending' && (
                        <span className="vt-badge-closed inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECF7F0] text-[#21834A] border border-[#BDE4CC]">
                          <TrendingUp className="w-3 h-3" />
                          Extending Cycle
                        </span>
                      )}
                      {partTimelineAnalysis.trend === 'stable' && (
                        <span className="vt-badge-open inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EDF3FC] text-[#3566B3] border border-[#C5D8F6]">
                          <Activity className="w-3 h-3" />
                          Consistent Cycle
                        </span>
                      )}
                    </div>

                    {partTimelineAnalysis.intervals.length === 0 ? (
                      <p className="text-xs text-[#1E293B] leading-relaxed">
                        This part has only been replaced once on{' '}
                        <strong className="font-mono text-[#0F172A]">
                          {formatDate(partTimelineAnalysis.events[0]?.date)}
                        </strong>
                        . No repeat replacement interval exists yet
                        {partTimelineAnalysis.sinceLatest
                          ? ` — currently in service for ${partTimelineAnalysis.sinceLatest.label} (${partTimelineAnalysis.sinceLatest.totalDays} days).`
                          : '.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5 text-xs text-[#1E293B] leading-relaxed">
                        <p>
                          Across{' '}
                          <strong className="text-[#0F172A]">{partTimelineAnalysis.events.length} replacements</strong>
                          {partTimelineAnalysis.totalSpan
                            ? ` spanning ${partTimelineAnalysis.totalSpan.label} (${partTimelineAnalysis.totalSpan.totalDays} days)`
                            : ''}
                          , the average gap between replacements is{' '}
                          <strong className="text-[#0D9488]">
                            {partTimelineAnalysis.avgDays !== null
                              ? `${formatAverageDaysSummary(partTimelineAnalysis.avgDays).main} (${formatAverageDaysSummary(partTimelineAnalysis.avgDays).sub})`
                              : '-'}
                          </strong>
                          .
                        </p>

                        {partTimelineAnalysis.intervals.length >= 2 &&
                          partTimelineAnalysis.shortestGap &&
                          partTimelineAnalysis.longestGap && (
                            <p className="text-[11px] text-[#64748B]">
                              Shortest interval:{' '}
                              <strong className="text-[#0F172A]">
                                #{partTimelineAnalysis.shortestGap.fromIndex} → #{partTimelineAnalysis.shortestGap.toIndex} ({partTimelineAnalysis.shortestGap.label}, {partTimelineAnalysis.shortestGap.totalDays}d)
                              </strong>
                              {' · '}Longest interval:{' '}
                              <strong className="text-[#0F172A]">
                                #{partTimelineAnalysis.longestGap.fromIndex} → #{partTimelineAnalysis.longestGap.toIndex} ({partTimelineAnalysis.longestGap.label}, {partTimelineAnalysis.longestGap.totalDays}d)
                              </strong>
                              .
                            </p>
                          )}

                        {partTimelineAnalysis.trend === 'shortening' &&
                          partTimelineAnalysis.trendDeltaDays !== null && (
                            <p className="text-[11px] text-[#C53B49] font-semibold">
                              Latest replacement occurred {Math.abs(partTimelineAnalysis.trendDeltaDays)} days sooner than the previous cycle — inspect for recurring wear or root-cause issues.
                            </p>
                          )}
                        {partTimelineAnalysis.trend === 'extending' &&
                          partTimelineAnalysis.trendDeltaDays !== null && (
                            <p className="text-[11px] text-[#21834A] font-semibold">
                              Latest replacement interval lasted {partTimelineAnalysis.trendDeltaDays} days longer than the previous cycle, indicating improved component longevity.
                            </p>
                          )}
                        {partTimelineAnalysis.trend === 'stable' && (
                          <p className="text-[11px] text-[#3566B3] font-semibold">
                            Replacement intervals are consistent within ±7 days across the last two cycles.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Replacement Date History Modal (Triggered by Clicking Latest Replacement Date) */}
      {dateHistoryModal && (
        <Modal
          isOpen={!!dateHistoryModal}
          onClose={() => setDateHistoryModal(null)}
          title={dateHistoryModal.unit.unit_name}
          subtitle={`${isEscalator ? 'Escalator' : 'Elevator'} · ${dateHistoryModal.unit.vendor_name}${
            dateHistoryModal.unit.unit_area ? ` · ${dateHistoryModal.unit.unit_area}` : ''
          } — Replacement Date History`}
          maxWidth="xl"
        >
          <div className="space-y-4 text-xs">
            {/* Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5 tabular-nums">
              <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-[10px] font-semibold text-[#64748B] uppercase">Replacements</div>
                <div className="text-base font-bold font-mono text-[#0F766E] mt-0.5">
                  {dateHistoryModal.reportCount}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {new Set(dateHistoryModal.events.map((e) => e.date)).size} distinct date(s)
                </div>
              </div>

              <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-[10px] font-semibold text-[#64748B] uppercase">Components</div>
                <div className="text-base font-bold font-mono text-[#0F172A] mt-0.5">
                  {new Set(dateHistoryModal.events.map((e) => e.component_name)).size}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  distinct part type(s)
                </div>
              </div>

              <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-[10px] font-semibold text-[#64748B] uppercase">Total Quantity</div>
                <div className="text-base font-bold font-mono text-[#0F172A] mt-0.5">
                  {dateHistoryModal.events.reduce((s, e) => s + e.quantity, 0)}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {dateHistoryModal.events.reduce((s, e) => s + e.pcs_qty, 0)} PCS ·{' '}
                  {dateHistoryModal.events.reduce((s, e) => s + e.set_qty, 0)} SET
                </div>
              </div>
            </div>

            {/* Filter & Sort Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={dateHistoryModal.searchQuery}
                  onChange={(e) =>
                    setDateHistoryModal((prev) =>
                      prev ? { ...prev, searchQuery: e.target.value } : null
                    )
                  }
                  placeholder="Filter by date or component..."
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[9px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setDateHistoryModal((prev) =>
                    prev ? { ...prev, sortDir: prev.sortDir === 'asc' ? 'desc' : 'asc' } : null
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] text-xs font-bold text-[#0F172A] transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>{dateHistoryModal.sortDir === 'asc' ? 'Oldest First' : 'Newest First'}</span>
                {dateHistoryModal.sortDir === 'asc' ? (
                  <ArrowUp className="w-3 h-3 text-[#0D9488]" />
                ) : (
                  <ArrowDown className="w-3 h-3 text-[#0D9488]" />
                )}
              </button>
            </div>

            {/* Events Table */}
            {dateHistoryModal.loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-[#64748B]">
                <Loader2 className="w-5 h-5 text-[#0D9488] animate-spin" />
                <span>Loading replacement date history...</span>
              </div>
            ) : dateHistoryModal.error ? (
              <div className="p-3 rounded-[10px] bg-[#FDF0F1] border border-[#F4C5CA] text-[#C53B49] font-semibold">
                {dateHistoryModal.error}
              </div>
            ) : displayedDateHistoryEvents.length === 0 ? (
              <div className="py-8 text-center text-[#64748B]">
                No replacement records found.
              </div>
            ) : (
              <div className="max-h-[360px] overflow-y-auto border border-[#E2E8F0] rounded-[12px]">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3 text-left">Component</th>
                      <th className="py-2.5 px-3 text-right">Replacement Date</th>
                      <th className="py-2.5 px-3 text-right">Quantity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/70">
                    {displayedDateHistoryEvents.map((ev) => (
                      <tr key={ev.key} className="table-row-hover">
                        <td className="py-2 px-3 font-semibold text-[#0F172A]">
                          {ev.component_name}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-[#0F172A] whitespace-nowrap">
                          {formatDate(ev.date)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#0D9488] whitespace-nowrap">
                          {ev.quantity} {ev.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#F8FAFC] border-t border-[#E2E8F0] font-bold text-[#0F172A] sticky bottom-0">
                    <tr>
                      <td colSpan={2} className="py-2 px-3 text-[11px] uppercase tracking-wider text-[#334155]">
                        Total ({displayedDateHistoryEvents.length} item{displayedDateHistoryEvents.length === 1 ? '' : 's'})
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-extrabold text-[#0D9488] whitespace-nowrap">
                        {(() => {
                          const sumPcs = displayedDateHistoryEvents.reduce((s, e) => s + e.pcs_qty, 0);
                          const sumSet = displayedDateHistoryEvents.reduce((s, e) => s + e.set_qty, 0);
                          if (sumPcs > 0 && sumSet > 0) return `${sumPcs} PCS, ${sumSet} SET`;
                          if (sumPcs > 0) return `${sumPcs} PCS`;
                          if (sumSet > 0) return `${sumSet} SET`;
                          return '0';
                        })()}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
