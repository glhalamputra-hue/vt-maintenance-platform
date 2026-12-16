import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Filter,
  X,
  Tag,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { CategoryAnalyticsReportRow } from '../types/index.js';
import { CoordinatorCategoryBadge } from '../components/common/Badge.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  SPRING_SNAPPY
} from '../components/common/PlayfulMotion.js';
import {
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSticker
} from '../components/common/ZzzChrome.js';
import { formatDurationCompact } from './CategoryDashboardPage.js';
import { formatDate, formatDateTime, formatVendorName } from '../utils/format.js';

export type CategoryFilterTab = 'all' | 'Breakdown' | 'Inconvenience' | 'Eksternal' | 'uncategorized';

interface AllReportCategoryPageProps {
  initialCategory?: CategoryFilterTab;
  onSelectTicket: (ticketId: number) => void;
}

export const AllReportCategoryPage: React.FC<AllReportCategoryPageProps> = ({
  initialCategory = 'all',
  onSelectTicket
}) => {
  const { user } = useAuth();
  const isPrivileged = user?.role === 'Admin' || user?.role === 'Coordinator';

  const [activeTab, setActiveTab] = useState<CategoryFilterTab>(initialCategory);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState<'ALL' | 'VERTEX' | 'APEX' | 'KINETIX'>('ALL');
  const [unitTypeFilter, setUnitTypeFilter] = useState<'ALL' | 'Elevator' | 'Eskalator'>('ALL');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [reports, setReports] = useState<CategoryAnalyticsReportRow[]>([]);
  const [counts, setCounts] = useState({
    all: 0,
    Breakdown: 0,
    Inconvenience: 0,
    Eksternal: 0,
    uncategorized: 0
  });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setActiveTab(initialCategory);
    setPage(1);
  }, [initialCategory]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({
        category: activeTab,
        page: String(page),
        limit: '25'
      });
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);
      if (unitTypeFilter !== 'ALL') q.set('unit_type', unitTypeFilter);
      if (areaFilter !== 'ALL') q.set('area', areaFilter);
      if (startDate) q.set('start_date', startDate);
      if (endDate) q.set('end_date', endDate);
      if (debouncedSearch.trim()) q.set('search', debouncedSearch.trim());

      const res = await apiRequest<{
        success: boolean;
        data: CategoryAnalyticsReportRow[];
        counts: {
          all: number;
          Breakdown: number;
          Inconvenience: number;
          Eksternal: number;
          uncategorized: number;
        };
        pagination: { total: number; totalPages: number };
      }>(`/category-analytics/reports?${q.toString()}`);

      if (res.success) {
        setReports(res.data || []);
        if (res.counts) setCounts(res.counts);
        setTotal(res.pagination?.total ?? 0);
        setTotalPages(res.pagination?.totalPages ?? 1);
      }
    } catch (err) {
      console.error('Failed to fetch all report categories:', err);
    } finally {
      setLoading(false);
    }
  }, [activeTab, vendorFilter, unitTypeFilter, areaFilter, startDate, endDate, debouncedSearch, page]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const hasActiveFilters =
    vendorFilter !== 'ALL' ||
    unitTypeFilter !== 'ALL' ||
    areaFilter !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    search.trim() !== '';

  const resetFilters = () => {
    setVendorFilter('ALL');
    setUnitTypeFilter('ALL');
    setAreaFilter('ALL');
    setStartDate('');
    setEndDate('');
    setSearch('');
    setPage(1);
  };

  const tabs: Array<{
    id: CategoryFilterTab;
    label: string;
    count: number;
    activeBg: string;
    activeText: string;
    badgeClass: string;
  }> = [
    {
      id: 'all',
      label: 'All Categorized',
      count: counts.all,
      activeBg: 'bg-[#D8FF00]',
      activeText: 'text-[#0E0E11] zzz-ink-on-volt',
      badgeClass: 'bg-[#EFEFE8] dark:bg-[#252530] text-[#0E0E11] dark:text-[#F4F4F6]'
    },
    {
      id: 'Breakdown',
      label: 'Breakdown',
      count: counts.Breakdown,
      activeBg: 'bg-[#FF5A1F]',
      activeText: 'text-[#0E0E11]',
      badgeClass: 'bg-[#FF5A1F]/15 text-[#C2410C] dark:text-[#FF5A1F]'
    },
    {
      id: 'Inconvenience',
      label: 'Inconvenience',
      count: counts.Inconvenience,
      activeBg: 'bg-[#F59E0B]',
      activeText: 'text-[#0E0E11]',
      badgeClass: 'bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B]'
    },
    {
      id: 'Eksternal',
      label: 'External',
      count: counts.Eksternal,
      activeBg: 'bg-[#38BDF8]',
      activeText: 'text-[#0E0E11]',
      badgeClass: 'bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#38BDF8]'
    }
  ];

  if (isPrivileged) {
    tabs.push({
      id: 'uncategorized',
      label: 'Need Category',
      count: counts.uncategorized,
      activeBg: 'bg-[#1C1C24]',
      activeText: 'text-[#D8FF00]',
      badgeClass: 'bg-[#D8FF00]/20 text-[#0E0E11] dark:text-[#D8FF00]'
    });
  }

  return (
    <div className="space-y-5 pb-8">
      {/* ZZZ Chamfered Filter Command Deck */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/90"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#FF5A1F]/60">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] p-4 sm:p-5 space-y-3.5">
            {/* Header + Category Chamfered Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <ZzzHazardBar tone="orange" className="w-8 h-3 hidden sm:inline-block" />
                <ZzzSticker label="CATEGORY ARCHIVE" tone="orange" tilt="left" />
              </div>
              <span className="font-mono text-[11px] font-bold text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                TOTAL MATCHED: <strong className="text-[#0E0E11] dark:text-[#D8FF00]">{total}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setPage(1);
                    }}
                    className={`zzz-chamfer-sm relative inline-flex items-center gap-2 px-3.5 py-2 font-display text-[11px] font-black uppercase tracking-wider border-2 transition-colors cursor-pointer ${
                      isActive
                        ? `${tab.activeText} border-[#0E0E11] shadow-[2px_2px_0px_#000000]`
                        : 'bg-[#F5F5F0] dark:bg-[#1E1E26] text-[#0E0E11] dark:text-[#F4F4F6] border-[#1C1C22] dark:border-[#2F2F3D] hover:border-[#FF5A1F]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="all-cat-tabs"
                        transition={SPRING_SNAPPY}
                        className={`absolute inset-0 ${tab.activeBg}`}
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      {tab.id === 'Breakdown' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                      {tab.id === 'uncategorized' && <Tag className="w-3.5 h-3.5 shrink-0" />}
                      <span>{tab.label}</span>
                    </span>
                    <span
                      className={`relative z-10 px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums ${
                        isActive
                          ? tab.id === 'uncategorized'
                            ? 'bg-[#D8FF00] text-[#0E0E11]'
                            : 'bg-[#0E0E11]/15 text-[#0E0E11]'
                          : tab.badgeClass
                      }`}
                    >
                      <AnimatedNumber value={tab.count} />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search & Attribute Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-3 border-t-2 border-dashed border-[#D4D4CC] dark:border-[#2F2F3D]">
              <div className="lg:col-span-4 relative">
                <Search className="w-3.5 h-3.5 text-[#52525E] dark:text-[#9A9AA8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ticket, unit, finding, component, coordinator..."
                  className="w-full pl-8 pr-8 py-2 text-xs bg-[#F5F5F0] dark:bg-[#121216] border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#52525E] dark:placeholder:text-[#6E6E80] focus:outline-none focus:border-[#FF5A1F]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#52525E] dark:text-[#9A9AA8] hover:text-[#FF5A1F] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="lg:col-span-2">
                <select
                  value={vendorFilter}
                  onChange={(e) => {
                    setVendorFilter(e.target.value as any);
                    setPage(1);
                  }}
                  className="w-full text-xs font-bold px-3 py-2 bg-[#F5F5F0] dark:bg-[#121216] border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                >
                  <option value="ALL">All Vendors</option>
                  <option value="VERTEX">Vertex</option>
                  <option value="APEX">ApexLift</option>
                  <option value="KINETIX">Kinetix</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <select
                  value={unitTypeFilter}
                  onChange={(e) => {
                    setUnitTypeFilter(e.target.value as any);
                    setPage(1);
                  }}
                  className="w-full text-xs font-bold px-3 py-2 bg-[#F5F5F0] dark:bg-[#121216] border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                >
                  <option value="ALL">All Unit Types</option>
                  <option value="Elevator">Elevator</option>
                  <option value="Eskalator">Escalator</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <select
                  value={areaFilter}
                  onChange={(e) => {
                    setAreaFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full text-xs font-bold px-3 py-2 bg-[#F5F5F0] dark:bg-[#121216] border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                >
                  <option value="ALL">All Areas</option>
                  <option value="North Wing">North Wing</option>
                  <option value="South Wing">South Wing</option>
                  <option value="Central Atrium">Central Atrium</option>
                </select>
              </div>

              <div className="lg:col-span-2 flex items-center gap-1.5">
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="zzz-chamfer-sm w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] bg-[#FF5A1F] hover:bg-[#FF7340] border-2 border-[#0E0E11] shadow-[2px_2px_0px_#000000] cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                ) : (
                  <div className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] bg-[#F5F5F0] dark:bg-[#1C1C24] border-2 border-[#D4D4CC] dark:border-[#2F2F3D]">
                    <Filter className="w-3.5 h-3.5 text-[#FF5A1F]" />
                    <span className="tabular-nums">{total} rows</span>
                  </div>
                )}
              </div>
            </div>

            {/* Date Range Row */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-display text-[11px] font-black text-[#52525E] dark:text-[#9A9AA8] uppercase tracking-wider">
                Date Range:
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="text-xs font-mono px-2.5 py-1.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] bg-[#F5F5F0] dark:bg-[#121216] focus:outline-none focus:border-[#FF5A1F]"
              />
              <span className="font-mono text-[#52525E] dark:text-[#9A9AA8]">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="text-xs font-mono px-2.5 py-1.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] bg-[#F5F5F0] dark:bg-[#121216] focus:outline-none focus:border-[#FF5A1F]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Need Category Coordinator Notice */}
      {activeTab === 'uncategorized' && (
        <div className="p-3.5 bg-[#D8FF00]/15 dark:bg-[#D8FF00]/10 border-l-4 border-[#D8FF00] border-y-2 border-r-2 border-y-[#1C1C22] border-r-[#1C1C22] dark:border-y-[#2F2F3D] dark:border-r-[#2F2F3D] text-xs text-[#0E0E11] dark:text-[#F4F4F6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#FF5A1F] dark:text-[#D8FF00] shrink-0" />
            <span className="font-semibold">
              {user?.role === 'Coordinator'
                ? 'Click any approved ticket below to open Ticket Detail and assign its Report Category (Breakdown, Inconvenience, or External).'
                : 'Approved closed tickets awaiting category classification by Coordinator.'}
            </span>
          </div>
        </div>
      )}

      {/* Main High-Density Data Table inside ZZZ Folder Panel */}
      <ZzzFolderPanel
        tabLabel="REPORT CATEGORY LOG"
        tabAccent="orange"
        barcode="GI-CAT-LOG"
        sticker={{ label: activeTab === 'all' ? 'ALL LOGS' : activeTab.toUpperCase(), tone: activeTab === 'Breakdown' ? 'orange' : 'dark' }}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[940px]">
            <thead className="bg-[#EFEFE8] dark:bg-[#1C1C24] border-b-2 border-[#1C1C22] dark:border-[#2F2F3D] font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#FF5A1F]">
              <tr>
                <th className="py-3 px-4">Ticket &amp; Date</th>
                <th className="py-3 px-4">Report Category</th>
                <th className="py-3 px-4">Unit &amp; Area</th>
                <th className="py-3 px-4">Vendor / Type</th>
                <th className="py-3 px-4">Finding &amp; Impact</th>
                <th className="py-3 px-4 text-right">Repair Time</th>
                <th className="py-3 px-4">Categorized By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4CC] dark:divide-[#2F2F3D]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <ElevatorLoader label="Loading category reports..." />
                  </td>
                </tr>
              ) : reports.length > 0 ? (
                reports.map((rep) => (
                  <tr
                    key={rep.id}
                    onClick={() => onSelectTicket(rep.id)}
                    className="hover:bg-[#FF5A1F]/8 dark:hover:bg-[#FF5A1F]/10 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-black text-[#C2410C] dark:text-[#FF5A1F]">
                        {rep.ticket_number}
                      </div>
                      <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                        {formatDate(rep.problem_date)} {rep.problem_time}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {rep.coordinator_category ? (
                        <CoordinatorCategoryBadge category={rep.coordinator_category} />
                      ) : (
                        <span className="zzz-chamfer-sm inline-flex items-center gap-1 px-2 py-0.5 font-display text-[10px] font-black uppercase bg-[#D8FF00] text-[#0E0E11] border border-[#0E0E11]">
                          Need Category
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6]">
                        {rep.unit_name}
                      </div>
                      <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8]">
                        {rep.unit_area || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                        {formatVendorName(rep.vendor_name)}
                      </div>
                      <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                        {rep.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-[270px]">
                      <div
                        className="font-semibold text-[#0E0E11] dark:text-[#F4F4F6] truncate"
                        title={rep.finding_category || rep.problem_detail_text}
                      >
                        {rep.finding_category || rep.problem_detail_text || '-'}
                      </div>
                      {(Number(rep.is_escalator_shutdown) === 1 || Number(rep.is_entrapment) === 1) && (
                        <div className="flex items-center gap-1.5 mt-1">
                          {Number(rep.is_escalator_shutdown) === 1 && (
                            <span className="zzz-chamfer-sm font-display text-[10px] font-black uppercase text-white bg-[#F43F5E] border border-[#0E0E11] px-1.5 py-0.5">
                              Escalator Off
                            </span>
                          )}
                          {Number(rep.is_entrapment) === 1 && (
                            <span className="zzz-chamfer-sm font-display text-[10px] font-black uppercase text-white bg-[#F43F5E] border border-[#0E0E11] px-1.5 py-0.5">
                              Entrapment
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] whitespace-nowrap tabular-nums">
                      {formatDurationCompact(rep.duration_minutes)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {rep.categorized_by ? (
                        <div>
                          <div className="font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                            {rep.categorized_by}
                          </div>
                          {rep.categorized_at && (
                            <div className="text-[10px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                              {formatDateTime(rep.categorized_at)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="font-mono text-[#52525E] dark:text-[#9A9AA8]">-</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">
                    No reports found for this category and filter selection.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ZZZ Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#EFEFE8] dark:bg-[#1C1C24] flex items-center justify-between text-xs">
            <span className="text-[#52525E] dark:text-[#9A9AA8] font-mono font-bold tabular-nums">
              PAGE {page} / {totalPages} ({total} RECORDS)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="zzz-chamfer-sm px-3.5 py-1 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#16161B] text-[#0E0E11] dark:text-[#F4F4F6] font-display font-black uppercase tracking-wider hover:border-[#FF5A1F] disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="zzz-chamfer-sm px-3.5 py-1 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#16161B] text-[#0E0E11] dark:text-[#F4F4F6] font-display font-black uppercase tracking-wider hover:border-[#FF5A1F] disabled:opacity-40 cursor-pointer"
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
