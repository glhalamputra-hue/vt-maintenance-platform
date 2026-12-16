import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  Loader2,
  AlertTriangle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  TableProperties,
  Repeat,
  CheckCircle2,
  Clock,
  Calendar,
  X,
  ChevronRight
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Modal } from '../components/common/Modal.js';
import { ReplacementTimelinePanel } from '../components/parts/ReplacementTimelinePanel.js';
import {
  PartReplacement,
  PartSummaryResponse,
  PartSummaryRow,
  PartSummarySection,
  PartSummaryUnitBreakdown
} from '../types/index.js';
import { formatDate, formatVendorName } from '../utils/format.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  InteractiveSpotlightCard,
  SlidingTabGroup
} from '../components/common/PlayfulMotion.js';

type SortKey =
  | 'part_name'
  | 'units_replaced'
  | 'total_replacements'
  | 'repeat_replacements'
  | 'covered_units_pct'
  | 'first_replacement'
  | 'latest_replacement'
  | 'replacements_last_12m';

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

export const PartSummaryPage: React.FC = () => {
  const [data, setData] = useState<PartSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Separate Escalator vs Elevator tabs
  const [activeUnitType, setActiveUnitType] = useState<'Eskalator' | 'Elevator'>('Eskalator');
  const [vendorFilter, setVendorFilter] = useState<'ALL' | 'VERTEX' | 'APEX' | 'KINETIX'>('ALL');
  const [search, setSearch] = useState('');
  const [partFilterMode, setPartFilterMode] = useState<'ALL' | 'REPLACED' | 'REPEAT'>('ALL');

  // Sorting state (default: Part Name A-Z like the reference table)
  const [sortKey, setSortKey] = useState<SortKey>('part_name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  // Detail modal state when clicking a part row + companion timeline popup on right
  const [selectedPart, setSelectedPart] = useState<PartSummaryRow | null>(null);
  const [modalTab, setModalTab] = useState<'replaced' | 'remaining'>('replaced');
  const [selectedUnitTimeline, setSelectedUnitTimeline] = useState<PartSummaryUnitBreakdown | null>(null);
  const [timelinePanelVisible, setTimelinePanelVisible] = useState(false);

  const closePartModal = useCallback(() => {
    setTimelinePanelVisible(false);
    setSelectedUnitTimeline(null);
    setSelectedPart(null);
  }, []);

  const closeTimelinePanel = useCallback(() => {
    setTimelinePanelVisible(false);
    setSelectedUnitTimeline(null);
  }, []);

  useEffect(() => {
    setTimelinePanelVisible(false);
    setSelectedUnitTimeline(null);
  }, [selectedPart?.part_name]);

  const handleSelectUnitRow = useCallback((unit: PartSummaryUnitBreakdown) => {
    setSelectedUnitTimeline((prev) => {
      if (prev && prev.unit_id === unit.unit_id) {
        setTimelinePanelVisible(false);
        return null;
      }
      return unit;
    });
  }, []);

  useEffect(() => {
    if (!selectedUnitTimeline) {
      setTimelinePanelVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setTimelinePanelVisible(true));
    return () => cancelAnimationFrame(raf);
  }, [selectedUnitTimeline]);

  useEffect(() => {
    if (!selectedPart) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedUnitTimeline) {
          closeTimelinePanel();
        } else {
          closePartModal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedPart, selectedUnitTimeline, closeTimelinePanel, closePartModal]);

  // Date history popup state when clicking First/Latest replacement date
  const [dateHistoryModal, setDateHistoryModal] = useState<{
    part: PartSummaryRow;
    sortDir: 'asc' | 'desc';
    searchQuery: string;
    loading: boolean;
    error: string;
    events: Array<{
      id: number;
      date: string;
      report_number: string;
      unit_name: string;
      vendor_name: string;
      unit_area?: string | null;
      pcs_qty: number;
      set_qty: number;
      total_qty: number;
    }>;
  } | null>(null);

  const openDateHistoryModal = async (part: PartSummaryRow, initialSortDir: 'asc' | 'desc') => {
    setDateHistoryModal({
      part,
      sortDir: initialSortDir,
      searchQuery: '',
      loading: true,
      error: '',
      events: []
    });
    try {
      const q = new URLSearchParams({
        component_name: part.part_name,
        unit_type: activeUnitType,
        limit: 'all'
      });
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);

      const res = await apiRequest<{ success: boolean; data: PartReplacement[] }>(
        `/part-replacements?${q.toString()}`
      );
      const targetKey = part.part_name.trim().toLowerCase();
      const mapped = (res.data || []).map((rep) => {
        const matchingItems = (rep.items || []).filter(
          (it) => String(it.component_name || '').trim().toLowerCase() === targetKey
        );
        let pcs = 0;
        let set = 0;
        for (const it of matchingItems) {
          const qty = Number(it.quantity || 0);
          if (String(it.unit || 'PCS').toUpperCase() === 'SET') set += qty;
          else pcs += qty;
        }
        return {
          id: rep.id,
          date: rep.replacement_date,
          report_number: rep.report_number,
          unit_name: rep.unit_name,
          vendor_name: formatVendorName(rep.vendor_name),
          unit_area: rep.unit_area,
          pcs_qty: pcs,
          set_qty: set,
          total_qty: pcs + set
        };
      });

      setDateHistoryModal((prev) =>
        prev ? { ...prev, loading: false, events: mapped } : null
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
      const res = await apiRequest<{ success: boolean; data: PartSummaryResponse }>(
        `/part-replacements/summary${q.toString() ? `?${q.toString()}` : ''}`
      );
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load part summary.');
    } finally {
      setLoading(false);
    }
  }, [vendorFilter]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const activeSection: PartSummarySection | null = data ? data[activeUnitType] : null;
  const isEscalator = activeUnitType === 'Eskalator';

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'part_name' ? 'asc' : 'desc');
    }
  };

  const filteredAndSortedParts = useMemo(() => {
    if (!activeSection) return [];
    const q = search.trim().toLowerCase();

    const filtered = activeSection.parts.filter((p) => {
      if (q && !p.part_name.toLowerCase().includes(q)) return false;
      if (partFilterMode === 'REPLACED' && p.total_replacements === 0) return false;
      if (partFilterMode === 'REPEAT' && p.repeat_replacements === 0) return false;
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortKey === 'part_name') {
        return a.part_name.localeCompare(b.part_name, undefined, { sensitivity: 'base' }) * mult;
      }
      if (sortKey === 'first_replacement' || sortKey === 'latest_replacement') {
        const va = a[sortKey] || '';
        const vb = b[sortKey] || '';
        if (!va && !vb) return a.part_name.localeCompare(b.part_name);
        if (!va) return 1;
        if (!vb) return -1;
        return va.localeCompare(vb) * mult;
      }
      const diff = (a[sortKey] - b[sortKey]) * mult;
      if (diff !== 0) return diff;
      return a.part_name.localeCompare(b.part_name, undefined, { sensitivity: 'base' });
    });
  }, [activeSection, search, partFilterMode, sortKey, sortDir]);

  const remainingUnitsForSelectedPart = useMemo(() => {
    if (!selectedPart || !activeSection) return [];
    const replacedIds = new Set(selectedPart.unit_breakdown.map((u) => u.unit_id));
    return activeSection.fleet_units.filter((u) => !replacedIds.has(u.id));
  }, [selectedPart, activeSection]);

  const displayedDateHistoryEvents = useMemo(() => {
    if (!dateHistoryModal) return [];
    const q = dateHistoryModal.searchQuery.trim().toLowerCase();
    const filtered = dateHistoryModal.events.filter((ev) => {
      if (!q) return true;
      const formattedDate = formatDate(ev.date).toLowerCase();
      return (
        ev.unit_name.toLowerCase().includes(q) ||
        ev.vendor_name.toLowerCase().includes(q) ||
        ev.date.toLowerCase().includes(q) ||
        formattedDate.includes(q) ||
        (ev.unit_area || '').toLowerCase().includes(q)
      );
    });
    const mult = dateHistoryModal.sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date) * mult;
      if (dateCmp !== 0) return dateCmp;
      return a.unit_name.localeCompare(b.unit_name);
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
              <TableProperties className="w-4 h-4 text-[#0F766E]" />
              <h2 className="text-[17px] font-bold text-[#0F172A]">Part Summary</h2>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Summary of all replaced parts, unit coverage, repeat replacements on the same unit, and last 12 months activity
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
            layoutId="part-summary-unit-tabs"
            value={activeUnitType}
            onChange={(val) => {
              setActiveUnitType(val);
              setSelectedPart(null);
            }}
            options={[
              { id: 'Eskalator', label: 'Escalator' },
              { id: 'Elevator', label: 'Elevator' }
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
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
              layoutId="part-summary-mode-tabs"
              variant="segmented"
              value={partFilterMode}
              onChange={(val) => setPartFilterMode(val)}
              options={[
                { id: 'ALL', label: 'All Parts' },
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
              placeholder={`Search ${isEscalator ? 'Escalator' : 'Elevator'} part name...`}
              className="w-full text-xs pl-9 pr-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          {activeSection && (
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B] tabular-nums">
              <span>
                Showing <strong className="text-[#0F172A]">{filteredAndSortedParts.length}</strong> of{' '}
                <strong className="text-[#0F172A]">{activeSection.total_parts}</strong> parts
              </span>
              <span className="hidden sm:inline text-[#E2E8F0]">|</span>
              <span>
                Fleet Base:{' '}
                <strong className="text-[#0F172A]">
                  {activeSection.total_fleet_units} {isEscalator ? 'Escalator' : 'Elevator'} units
                </strong>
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

      {/* Compact KPI Row for Active Unit Type */}
      {activeSection && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <InteractiveSpotlightCard
            delay={0}
            className="bg-white p-3.5 rounded-[16px] border border-[#E2E8F0] shadow-2xs"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">
              {isEscalator ? 'Escalator' : 'Elevator'} Fleet Units
            </div>
            <div className="text-xl font-bold font-mono text-[#0F172A] mt-1 tabular-nums">
              <AnimatedNumber value={activeSection.total_fleet_units} />
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">Active units denominator</div>
          </InteractiveSpotlightCard>

          <InteractiveSpotlightCard
            delay={0.04}
            className="bg-white p-3.5 rounded-[16px] border border-[#E2E8F0] shadow-2xs"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">Parts Tracked</div>
            <div className="text-xl font-bold font-mono text-[#0F172A] mt-1 tabular-nums">
              <AnimatedNumber value={activeSection.replaced_parts_count} />
              <span className="text-xs font-normal text-[#64748B]"> / {activeSection.total_parts}</span>
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">Replaced / Total catalog</div>
          </InteractiveSpotlightCard>

          <InteractiveSpotlightCard
            delay={0.08}
            className="bg-white p-3.5 rounded-[16px] border border-[#E2E8F0] shadow-2xs"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">Total Replacements</div>
            <div className="text-xl font-bold font-mono text-[#0D9488] mt-1 tabular-nums">
              <AnimatedNumber value={activeSection.total_replacements} />
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">All replacement events</div>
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
            <div className="text-[10px] text-[#64748B] mt-0.5">Repeated on same unit</div>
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

      {/* Main Summary Table (Reference Spreadsheet Layout) */}
      <div className="bg-white rounded-[20px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-center text-[11px] min-w-[780px] border-collapse">
            <thead>
              <tr className="bg-[#F0FDFA] text-[#0F172A] border-b border-[#C5D8F6] font-bold select-none">
                <th className="py-2.5 px-3 border-r border-[#C5D8F6]/70 w-[21%] text-left">
                  <button
                    type="button"
                    onClick={() => handleSort('part_name')}
                    className="w-full flex items-center justify-between gap-1 text-left cursor-pointer hover:opacity-80"
                  >
                    <span className="truncate flex-1 text-left">Part</span>
                    {renderSortIcon('part_name')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[9.5%]">
                  <button
                    type="button"
                    onClick={() => handleSort('units_replaced')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">Units Replacement</span>
                    {renderSortIcon('units_replaced')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[13.5%]">
                  <button
                    type="button"
                    onClick={() => handleSort('total_replacements')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">Total replacements</span>
                    {renderSortIcon('total_replacements')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[13.5%]">
                  <button
                    type="button"
                    onClick={() => handleSort('repeat_replacements')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">
                      Repeat replacements
                      <span className="block text-[9.5px] font-semibold opacity-80">(same unit)</span>
                    </span>
                    {renderSortIcon('repeat_replacements')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[9.5%]">
                  <button
                    type="button"
                    onClick={() => handleSort('covered_units_pct')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">% of covered units</span>
                    {renderSortIcon('covered_units_pct')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[11%] text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('first_replacement')}
                    className="w-full flex items-center justify-end gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-right flex-1">First replacement</span>
                    {renderSortIcon('first_replacement')}
                  </button>
                </th>
                <th className="py-2.5 px-2 border-r border-[#C5D8F6]/70 w-[11%] text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('latest_replacement')}
                    className="w-full flex items-center justify-end gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-right flex-1">Latest replacement</span>
                    {renderSortIcon('latest_replacement')}
                  </button>
                </th>
                <th className="py-2.5 px-2 w-[11%]">
                  <button
                    type="button"
                    onClick={() => handleSort('replacements_last_12m')}
                    className="w-full flex items-center justify-between gap-1 cursor-pointer hover:opacity-80"
                  >
                    <span className="leading-tight text-center flex-1">Replacements in last 12 months</span>
                    {renderSortIcon('replacements_last_12m')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/80">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <ElevatorLoader
                      label={`Calculating ${isEscalator ? 'Escalator' : 'Elevator'} part summary...`}
                    />
                  </td>
                </tr>
              ) : filteredAndSortedParts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-[#64748B]">
                    No {isEscalator ? 'Escalator' : 'Elevator'} parts match your current filter.
                  </td>
                </tr>
              ) : (
                filteredAndSortedParts.map((row) => {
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
                      key={row.part_name}
                      onClick={() => {
                        setSelectedPart(row);
                        setModalTab(row.units_replaced > 0 ? 'replaced' : 'remaining');
                      }}
                      className="table-row-hover transition-colors cursor-pointer"
                      title="Click to view unit breakdown"
                    >
                      {/* Part Name */}
                      <td className="py-2 px-3 border-r border-[#E2E8F0]/70 font-semibold text-[#0F172A] text-left">
                        <div className="flex items-center justify-start gap-1.5 min-w-0">
                          <span className="truncate" title={row.part_name}>
                            {row.part_name}
                          </span>
                          {!row.is_master && (
                            <span className="vt-badge-open text-[9px] font-bold uppercase px-1 py-0.5 rounded bg-[#EDF3FC] text-[#3566B3] border border-[#C5D8F6] shrink-0">
                              Custom
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Units Replacement */}
                      <td className="py-2 px-2 border-r border-[#E2E8F0]/70 text-center font-mono tabular-nums text-[#0F172A]">
                        {row.units_replaced > 0 ? row.units_replaced : <span className="text-[#64748B]">-</span>}
                      </td>

                      {/* Total replacements with horizontal analytical blue data bar */}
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

                      {/* Repeat replacements (same unit) with traffic-light indicator */}
                      <td
                        className={`py-2 px-2 border-r border-[#E2E8F0]/70 text-center font-mono tabular-nums ${
                          repeatSeverity === 'high'
                            ? 'bg-[#FDF0F1] text-[#C53B49] font-bold'
                            : ''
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
                                ? 'No repeat replacements'
                                : `${row.repeat_replacements} repeat replacement(s) across ${row.repeat_units_count} unit(s)`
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

                      {/* % of covered units */}
                      <td
                        className="py-2 px-2 border-r border-[#E2E8F0]/70 text-center font-mono tabular-nums text-[#0F172A]"
                        title={`${row.units_replaced} replaced / ${row.units_remaining} not yet replaced (out of ${activeSection?.total_fleet_units || 0} units)`}
                      >
                        <span className={row.covered_units_pct >= 75 ? 'font-bold text-[#0F172A]' : ''}>
                          {row.covered_units_pct.toFixed(1)}%
                        </span>
                      </td>

                      {/* First replacement */}
                      <td className="py-2 px-2 border-r border-[#E2E8F0]/70 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                        {row.first_replacement ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDateHistoryModal(row, 'asc');
                            }}
                            title="Click to view all replacement dates, units, and quantities"
                            className="inline-flex items-center justify-end font-mono tabular-nums text-[#0F172A] hover:text-[#0D9488] hover:underline decoration-[#0D9488]/70 underline-offset-2 cursor-pointer transition-colors"
                          >
                            {formatDate(row.first_replacement)}
                          </button>
                        ) : (
                          <span className="text-[#64748B]">-</span>
                        )}
                      </td>

                      {/* Latest replacement */}
                      <td className="py-2 px-2 border-r border-[#E2E8F0]/70 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                        {row.latest_replacement ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDateHistoryModal(row, 'desc');
                            }}
                            title="Click to view all replacement dates, units, and quantities"
                            className="inline-flex items-center justify-end font-mono tabular-nums text-[#0F172A] hover:text-[#0D9488] hover:underline decoration-[#0D9488]/70 underline-offset-2 cursor-pointer transition-colors"
                          >
                            {formatDate(row.latest_replacement)}
                          </button>
                        ) : (
                          <span className="text-[#64748B]">-</span>
                        )}
                      </td>

                      {/* Replacements in last 12 months with conditional green shading */}
                      <td
                        className={`py-2 px-2 text-center font-mono tabular-nums whitespace-nowrap ${last12mClass}`}
                      >
                        {row.replacements_last_12m > 0 ? (
                          row.replacements_last_12m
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
          <span>Click any part row to inspect replaced units, repeat units, and remaining uncovered units</span>
        </div>
      </div>

      {/* Unit Coverage & Repeat Breakdown Modal + Companion Unit Timeline Popup */}
      {selectedPart && activeSection && (
        <div className="vt-modal-stage fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          {/* Backdrop */}
          <div
            className="vt-modal-backdrop fixed inset-0 bg-[#0F172A]/60 backdrop-blur-xs transition-opacity"
            onClick={closePartModal}
          />

          {/* Dual-Popup Container: Centers when single, smoothly shifts left + reveals timeline on right */}
          <div
            className={`relative z-10 my-auto w-full flex flex-col lg:flex-row items-stretch justify-center gap-4 transition-all duration-300 ease-out ${
              selectedUnitTimeline ? 'max-w-[1380px]' : 'max-w-3xl'
            }`}
          >
            {/* LEFT POPUP: Unit Coverage & Repeat Breakdown */}
            <div
              className={`vt-modal-pop bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-[#E2E8F0] max-h-[92vh] flex flex-col overflow-hidden transition-all duration-300 ease-out ${
                selectedUnitTimeline ? 'w-full lg:w-[53%] shrink-0' : 'w-full'
              }`}
              role="dialog"
              aria-modal="true"
            >
              {/* Header */}
              <div className="flex items-start justify-between p-5 border-b shrink-0 border-[#E2E8F0] bg-[#F8FAFC]">
                <div>
                  <h3 className="text-base font-bold leading-tight text-[#0F172A]">
                    {selectedPart.part_name}
                  </h3>
                  <p className="text-xs mt-0.5 text-[#64748B]">
                    {isEscalator ? 'Escalator' : 'Elevator'} Part Coverage &amp; Repeat Replacement Breakdown
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closePartModal}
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
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Units Replaced</div>
                      <div className="text-base font-bold font-mono text-[#0F172A] mt-0.5 tabular-nums">
                        {selectedPart.units_replaced} / {activeSection.total_fleet_units}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {selectedPart.covered_units_pct.toFixed(1)}% covered
                      </div>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Total Replacements</div>
                      <div className="text-base font-bold font-mono text-[#0D9488] mt-0.5 tabular-nums">
                        {selectedPart.total_replacements}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        Qty: {selectedPart.pcs_qty} PCS · {selectedPart.set_qty} SET
                      </div>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Repeat (Same Unit)</div>
                      <div
                        className={`text-base font-bold font-mono mt-0.5 tabular-nums ${
                          selectedPart.repeat_replacements > 0 ? 'text-[#C53B49]' : 'text-[#21834A]'
                        }`}
                      >
                        {selectedPart.repeat_replacements}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {selectedPart.repeat_units_count} unit(s) repeated
                      </div>
                    </div>

                    <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[10px] font-semibold text-[#64748B] uppercase">Last 12 Months</div>
                      <div className="text-base font-bold font-mono text-[#21834A] mt-0.5 tabular-nums">
                        {selectedPart.replacements_last_12m}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        Latest: {formatDate(selectedPart.latest_replacement)}
                      </div>
                    </div>
                  </div>

                  {/* Modal Sub-Tabs */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
                    <SlidingTabGroup<'replaced' | 'remaining'>
                      layoutId="part-summary-modal-tabs"
                      value={modalTab}
                      onChange={(tab) => {
                        setModalTab(tab);
                        if (tab === 'remaining') closeTimelinePanel();
                      }}
                      options={[
                        {
                          id: 'replaced',
                          label: (
                            <span className="inline-flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Replaced Units ({selectedPart.unit_breakdown.length})</span>
                            </span>
                          )
                        },
                        {
                          id: 'remaining',
                          label: (
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" />
                              <span>Not Yet Replaced ({remainingUnitsForSelectedPart.length})</span>
                            </span>
                          )
                        }
                      ]}
                    />
                    {modalTab === 'replaced' && selectedPart.unit_breakdown.length > 0 && (
                      <span className="text-[11px] text-[#64748B]">
                        Click any unit row to view replacement timeline &amp; intervals
                      </span>
                    )}
                  </div>

                  {modalTab === 'replaced' ? (
                    selectedPart.unit_breakdown.length === 0 ? (
                      <div className="py-8 text-center text-[#64748B]">
                        No units have had this part replaced yet.
                      </div>
                    ) : (
                      <div className="max-h-[380px] overflow-y-auto border border-[#E2E8F0] rounded-[12px]">
                        <table className="w-full text-center text-xs">
                          <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold sticky top-0 z-10">
                            <tr>
                              <th className="py-2.5 px-3 text-center">Unit</th>
                              <th className="py-2.5 px-3 text-center">Vendor &amp; Area</th>
                              <th className="py-2.5 px-3 text-center">Replacements</th>
                              <th className="py-2.5 px-3 text-center">Qty</th>
                              <th className="py-2.5 px-3 text-center">First</th>
                              <th className="py-2.5 px-3 text-center">Latest</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]/70">
                            {selectedPart.unit_breakdown.map((u) => {
                              const isSelectedRow = selectedUnitTimeline?.unit_id === u.unit_id;
                              return (
                                <tr
                                  key={u.unit_id}
                                  onClick={() => handleSelectUnitRow(u)}
                                  title="Click to inspect replacement timeline and interval analysis"
                                  className={`cursor-pointer transition-colors ${
                                    isSelectedRow
                                      ? 'bg-[#EDF3FC]'
                                      : 'table-row-hover'
                                  }`}
                                >
                                  <td className="py-2.5 px-3 font-mono font-bold text-[#0F172A] whitespace-nowrap text-center">
                                    <div className="flex items-center justify-center gap-1.5">
                                      <span className={isSelectedRow ? 'text-[#3566B3]' : ''}>
                                        {u.unit_name}
                                      </span>
                                      {u.repeat_count > 0 && (
                                        <span className="vt-badge-rejected inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FDF0F1] text-[#C53B49] border border-[#F4C5CA] text-[10px] font-bold">
                                          <Repeat className="w-2.5 h-2.5" />
                                          +{u.repeat_count}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-[#64748B] text-center">
                                    {u.vendor_name}
                                    {u.unit_area ? ` · ${u.unit_area}` : ''}
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono font-bold tabular-nums text-[#0F172A]">
                                    {u.replacement_count}x
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#64748B]">
                                    {u.pcs_qty > 0 ? `${u.pcs_qty} PCS` : ''}
                                    {u.pcs_qty > 0 && u.set_qty > 0 ? ', ' : ''}
                                    {u.set_qty > 0 ? `${u.set_qty} SET` : ''}
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                                    {formatDate(u.first_replacement)}
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                                    <div className="inline-flex items-center justify-center gap-1">
                                      <span>{formatDate(u.latest_replacement)}</span>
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
                    )
                  ) : remainingUnitsForSelectedPart.length === 0 ? (
                    <div className="py-8 text-center text-[#21834A] font-semibold">
                      100% of active {isEscalator ? 'Escalator' : 'Elevator'} units have had this part replaced.
                    </div>
                  ) : (
                    <div className="max-h-[340px] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 p-1">
                      {remainingUnitsForSelectedPart.map((u) => (
                        <div
                          key={u.id}
                          className="px-2.5 py-2 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0]"
                        >
                          <div className="font-mono font-bold text-[#0F172A] text-xs">{u.name}</div>
                          <div className="text-[10px] text-[#64748B] truncate">
                            {u.vendor_name}
                            {u.area ? ` · ${u.area}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT POPUP: Straight-Line Replacement Timeline & Interval Analysis */}
            {selectedUnitTimeline && (
              <ReplacementTimelinePanel
                title={selectedUnitTimeline.unit_name}
                subtitle={`${selectedPart.part_name} · ${selectedUnitTimeline.vendor_name}${
                  selectedUnitTimeline.unit_area ? ` · ${selectedUnitTimeline.unit_area}` : ''
                }`}
                events={selectedUnitTimeline.replacement_events || []}
                totalQty={selectedUnitTimeline.total_qty}
                pcsQty={selectedUnitTimeline.pcs_qty}
                setQty={selectedUnitTimeline.set_qty}
                firstReplacement={selectedUnitTimeline.first_replacement}
                latestReplacement={selectedUnitTimeline.latest_replacement}
                visible={timelinePanelVisible}
                onClose={closeTimelinePanel}
              />
            )}
          </div>
        </div>
      )}

      {/* Replacement Date History Modal (Triggered by Clicking Date Cells) */}
      {dateHistoryModal && (
        <Modal
          isOpen={!!dateHistoryModal}
          onClose={() => setDateHistoryModal(null)}
          title={dateHistoryModal.part.part_name}
          subtitle={`${isEscalator ? 'Escalator' : 'Elevator'} Replacement Date History — Dates, Units & Quantities`}
          maxWidth="xl"
        >
          <div className="space-y-4 text-xs">
            {/* Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5 tabular-nums">
              <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-[10px] font-semibold text-[#64748B] uppercase">Replacements</div>
                <div className="text-base font-bold font-mono text-[#0D9488] mt-0.5">
                  {dateHistoryModal.events.length}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {new Set(dateHistoryModal.events.map((e) => e.date)).size} distinct date(s)
                </div>
              </div>

              <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-[10px] font-semibold text-[#64748B] uppercase">Units Replaced</div>
                <div className="text-base font-bold font-mono text-[#0F172A] mt-0.5">
                  {new Set(dateHistoryModal.events.map((e) => e.unit_name)).size}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {isEscalator ? 'Escalator' : 'Elevator'} units
                </div>
              </div>

              <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-[10px] font-semibold text-[#64748B] uppercase">Total Quantity</div>
                <div className="text-base font-bold font-mono text-[#0F172A] mt-0.5">
                  {dateHistoryModal.events.reduce((s, e) => s + e.total_qty, 0)}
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
                  placeholder="Filter by date or unit..."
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
                  <ArrowUp className="w-3 h-3 text-[#0F766E]" />
                ) : (
                  <ArrowDown className="w-3 h-3 text-[#0F766E]" />
                )}
              </button>
            </div>

            {/* Events Table */}
            {dateHistoryModal.loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-[#64748B]">
                <Loader2 className="w-5 h-5 text-[#0F766E] animate-spin" />
                <span>Loading replacement date history...</span>
              </div>
            ) : dateHistoryModal.error ? (
              <div className="vt-badge-rejected p-3 rounded-[10px] bg-[#FDF0F1] border border-[#F4C5CA] text-[#C53B49] font-semibold">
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
                      <th className="py-2.5 px-3 text-left">Unit</th>
                      <th className="py-2.5 px-3 text-left">Vendor &amp; Area</th>
                      <th className="py-2.5 px-3 text-right">Replacement Date</th>
                      <th className="py-2.5 px-3 text-right">Quantity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/70">
                    {displayedDateHistoryEvents.map((ev) => (
                      <tr key={ev.id} className="table-row-hover">
                        <td className="py-2 px-3 font-mono font-bold text-[#0F172A] whitespace-nowrap">
                          {ev.unit_name}
                        </td>
                        <td className="py-2 px-3 text-[#64748B]">
                          {ev.vendor_name}
                          {ev.unit_area ? ` · ${ev.unit_area}` : ''}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-[#0F172A] whitespace-nowrap">
                          {formatDate(ev.date)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#0D9488] whitespace-nowrap">
                          {ev.pcs_qty > 0 && `${ev.pcs_qty} PCS`}
                          {ev.pcs_qty > 0 && ev.set_qty > 0 && ', '}
                          {ev.set_qty > 0 && `${ev.set_qty} SET`}
                          {ev.pcs_qty === 0 && ev.set_qty === 0 && `${ev.total_qty}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#F8FAFC] border-t border-[#E2E8F0] font-bold text-[#0F172A] sticky bottom-0">
                    <tr>
                      <td colSpan={3} className="py-2 px-3 text-[11px] uppercase tracking-wider text-[#64748B]">
                        Total ({displayedDateHistoryEvents.length} record{displayedDateHistoryEvents.length === 1 ? '' : 's'})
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
