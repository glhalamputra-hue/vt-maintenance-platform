import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Plus,
  RotateCcw,
  Search,
  Wrench
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { PmReport } from '../types/index.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  SlidingTabGroup
} from '../components/common/PlayfulMotion.js';
import {
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSticker
} from '../components/common/ZzzChrome.js';
import { formatDate, formatVendorName } from '../utils/format.js';
import { copyTextToClipboard } from '../constants/pmCatalog.js';

interface PmReportsListPageProps {
  initialStatus?: string;
  onSelectReport: (reportId: number) => void;
  onNavigateToCreate: () => void;
}

export const PmReportsListPage: React.FC<PmReportsListPageProps> = ({
  initialStatus = '',
  onSelectReport,
  onNavigateToCreate
}) => {
  const { user } = useAuth();
  const [reports, setReports] = useState<PmReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRows, setTotalRows] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [approvalStatus, setApprovalStatus] = useState(initialStatus);
  const [unitType, setUnitType] = useState('ALL');
  const [vendorGroup, setVendorGroup] = useState('all');
  const [findingStatus, setFindingStatus] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, approvalStatus, unitType, vendorGroup, findingStatus, startDate, endDate]);

  useEffect(() => {
    let active = true;
    const fetchList = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        params.set('page', String(page));
        params.set('limit', '20');
        if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
        if (approvalStatus) params.set('approval_status', approvalStatus);
        if (unitType !== 'ALL') params.set('unit_type', unitType);
        if (vendorGroup !== 'all') params.set('vendor_group', vendorGroup);
        if (findingStatus !== 'all') params.set('finding_status', findingStatus);
        if (startDate) params.set('start_date', startDate);
        if (endDate) params.set('end_date', endDate);

        const res = await apiRequest<{
          success: boolean;
          data: PmReport[];
          pagination: { total: number; page: number; totalPages: number };
        }>(`/pm?${params.toString()}`);

        if (active && res.success) {
          setReports(res.data || []);
          setTotalRows(res.pagination?.total ?? 0);
          setTotalPages(res.pagination?.totalPages ?? 1);
        }
      } catch (err: any) {
        if (active) setError(err?.message || 'Failed to load PM reports list.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchList();
    return () => {
      active = false;
    };
  }, [page, debouncedSearch, approvalStatus, unitType, vendorGroup, findingStatus, startDate, endDate]);

  const handleResetFilters = () => {
    setSearch('');
    setApprovalStatus('');
    setUnitType('ALL');
    setVendorGroup('all');
    setFindingStatus('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const handleQuickCopy = async (e: React.MouseEvent, rep: PmReport) => {
    e.stopPropagation();
    const ok = await copyTextToClipboard(rep.whatsapp_text || '');
    if (ok) {
      setCopiedId(rep.id);
      setTimeout(() => setCopiedId((prev) => (prev === rep.id ? null : prev)), 2000);
    }
  };

  const statusBadgeClass = (status: string) => {
    if (status === 'Approved')
      return 'bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border-[#22C55E]';
    if (status === 'Rejected')
      return 'bg-[#F43F5E]/15 text-[#BE123C] dark:text-[#FB7185] border-[#F43F5E]';
    return 'bg-[#FF5A1F]/15 text-[#C2410C] dark:text-[#FF7849] border-[#FF5A1F]';
  };

  return (
    <div className="space-y-5 pb-8">
      {/* ==================== FILTER COMMAND DECK ==================== */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/90"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#2F2F3D]">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <ZzzHazardBar tone="volt" className="w-8 h-3 hidden sm:inline-block" />
                <SlidingTabGroup<string>
                  layoutId="pm-list-status-tabs"
                  value={approvalStatus}
                  onChange={setApprovalStatus}
                  options={[
                    { id: '', label: 'All Status' },
                    { id: 'Pending Approval', label: 'Pending Approval', activeBgClass: 'bg-[#FF5A1F]' },
                    { id: 'Approved', label: 'Approved', activeBgClass: 'bg-[#22C55E]' },
                    { id: 'Rejected', label: 'Rejected', activeBgClass: 'bg-[#F43F5E]' }
                  ]}
                />
              </div>

              <div className="flex items-center gap-2">
                <ZzzSticker label="ARCHIVE" tone="dark" tilt="right" className="hidden md:inline-flex" />
                {user?.role !== 'Vendor' && (
                  <button
                    type="button"
                    onClick={onNavigateToCreate}
                    className="zzz-chamfer-sm zzz-tactical-press h-9 px-4 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] zzz-ink-on-volt border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] text-xs font-display font-black uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Create PM Report
                  </button>
                )}
              </div>
            </div>

            {/* Search & Secondary Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="lg:col-span-2 relative">
                <Search className="w-4 h-4 text-[#52525E] dark:text-[#9A9AA8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search report number, unit, PIC GI..."
                  className="w-full h-9 pl-9 pr-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono text-xs text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none focus:border-[#D8FF00]"
                />
              </div>

              <select
                value={unitType}
                onChange={(e) => setUnitType(e.target.value)}
                className="h-9 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono font-bold text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
              >
                <option value="ALL">All Units</option>
                <option value="Eskalator">Escalator</option>
                <option value="Elevator">Elevator</option>
              </select>

              <select
                value={vendorGroup}
                onChange={(e) => setVendorGroup(e.target.value)}
                className="h-9 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono font-bold text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
              >
                <option value="all">All Vendors</option>
                <option value="kinetix">Kinetix</option>
                <option value="vertex">Vertex</option>
                <option value="fujitec">FUJITEC</option>
              </select>

              <select
                value={findingStatus}
                onChange={(e) => setFindingStatus(e.target.value)}
                className="h-9 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono font-bold text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
              >
                <option value="all">All Findings</option>
                <option value="yes">Has Findings</option>
                <option value="none">No Findings</option>
                <option value="unknown">Not Yet Known</option>
              </select>

              <button
                type="button"
                onClick={handleResetFilters}
                className="zzz-chamfer-sm h-9 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#1E1E26] hover:border-[#FF5A1F] hover:text-[#FF5A1F] text-xs font-display font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="pt-2.5 border-t-2 border-dashed border-[#D4D4CC] dark:border-[#2F2F3D] flex flex-wrap items-center gap-2 text-xs text-[#52525E] dark:text-[#9A9AA8]">
              <span className="font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00]">
                PM Date:
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
              />
              <span className="font-mono">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-8 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
              />
              <span className="ml-auto font-mono font-black text-[#0E0E11] dark:text-[#D8FF00] tabular-nums">
                <AnimatedNumber value={totalRows} /> report{totalRows === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== PM REPORTS ARCHIVE TABLE ==================== */}
      <ZzzFolderPanel
        tabLabel="PM REPORTS ARCHIVE"
        tabAccent="volt"
        barcode="GI-PM-LIST"
        sticker={{ label: `${totalRows} LOGS`, tone: 'volt' }}
        bodyClassName="p-0"
      >
        {loading ? (
          <div className="py-14 flex flex-col items-center justify-center">
            <ElevatorLoader label="Loading PM reports..." />
          </div>
        ) : error ? (
          <div className="py-12 px-4 text-center text-xs font-mono font-bold text-[#F43F5E]">
            {error}
          </div>
        ) : reports.length === 0 ? (
          <div className="py-16 px-4 text-center space-y-2.5">
            <ClipboardCheck className="w-9 h-9 text-[#52525E] dark:text-[#9A9AA8] mx-auto" />
            <p className="text-sm font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
              No PM reports found
            </p>
            <p className="text-xs text-[#52525E] dark:text-[#9A9AA8]">
              Adjust your search filters or create a new Preventive Maintenance report.
            </p>
            {user?.role !== 'Vendor' && (
              <button
                type="button"
                onClick={onNavigateToCreate}
                className="zzz-chamfer-sm mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] zzz-ink-on-volt border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Create PM Report
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#EFEFE8] dark:bg-[#1C1C24] text-[10px] font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00]">
                  <th className="py-3 px-4">Report &amp; Date</th>
                  <th className="py-3 px-3">Unit &amp; Area</th>
                  <th className="py-3 px-3">PM Type &amp; Duration</th>
                  <th className="py-3 px-3">PIC GI</th>
                  <th className="py-3 px-3">Findings / Parts</th>
                  <th className="py-3 px-3">Approval</th>
                  <th className="py-3 px-4 text-right">WA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D] text-xs">
                {reports.map((rep) => (
                  <tr
                    key={rep.id}
                    onClick={() => onSelectReport(rep.id)}
                    className="hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-[#0284C7] dark:text-[#38BDF8]">
                        {rep.report_number}
                      </div>
                      <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono">
                        {formatDate(rep.pm_date)}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                        {rep.unit_name}
                        <span className="ml-1.5 font-sans font-normal text-[#52525E] dark:text-[#9A9AA8]">
                          ({formatVendorName(rep.vendor_name)})
                        </span>
                      </div>
                      <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8]">
                        {rep.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'} ·{' '}
                        {rep.area || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                      <div className="font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                        Type {rep.pm_type}
                      </div>
                      <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono">
                        {rep.start_time}-{rep.end_time} ({rep.duration_minutes}m)
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#0E0E11] dark:text-[#F4F4F6]">
                        {rep.pic_gi_1}
                        {rep.pic_gi_2 ? `, ${rep.pic_gi_2}` : ''}
                      </div>
                      <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] truncate max-w-[160px]">
                        {(rep.vendor_technicians || []).join(', ') || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-3 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rep.finding_status === 'yes' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C2410C] dark:text-[#FF5A1F]">
                            <AlertTriangle className="w-3 h-3" />
                            {rep.finding_count ?? rep.findings?.length ?? 1} findings
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8]">
                            {rep.finding_status === 'unknown' ? 'Not yet known' : 'N/A'}
                          </span>
                        )}
                      </div>
                      {(rep.replacement_count ?? 0) > 0 && (
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D] dark:text-[#22C55E]">
                          <Wrench className="w-3 h-3" />
                          {rep.replacement_count} parts
                          {rep.linked_part_report_number ? ' · Synced' : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`zzz-chamfer-sm inline-block text-[10px] font-display font-black uppercase tracking-wider px-2 py-0.5 border ${statusBadgeClass(
                          rep.approval_status
                        )}`}
                      >
                        {rep.approval_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => handleQuickCopy(e, rep)}
                        className="zzz-chamfer-sm inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] hover:border-[#D8FF00] hover:bg-[#D8FF00] hover:text-[#0E0E11] text-[11px] font-mono font-bold text-[#52525E] dark:text-[#F4F4F6] transition-colors cursor-pointer"
                      >
                        {copiedId === rep.id ? (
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

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0]/70 dark:bg-[#1B1B22] flex items-center justify-between text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">
            <span className="tabular-nums font-bold">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] hover:bg-[#D8FF00] hover:text-[#0E0E11] disabled:opacity-35 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] hover:bg-[#D8FF00] hover:text-[#0E0E11] disabled:opacity-35 cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </ZzzFolderPanel>
    </div>
  );
};
