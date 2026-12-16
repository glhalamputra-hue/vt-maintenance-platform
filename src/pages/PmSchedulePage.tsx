import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { Modal } from '../components/common/Modal.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  SlidingTabGroup
} from '../components/common/PlayfulMotion.js';
import {
  ZzzEnergyBar,
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSticker,
  ZzzTacticalCard
} from '../components/common/ZzzChrome.js';
import { formatDate } from '../utils/format.js';

export interface PmScheduleRowItem {
  unit_id: number;
  unit_name: string;
  unit_type: 'Eskalator' | 'Elevator';
  area: string;
  vendor_id: number;
  vendor_name: string;
  raw_vendor_name: string;
  tolerance_days: number;
  tolerance_mode: 'symmetric' | 'late_only';
  tolerance_label: string;
  schedule_id: number | null;
  planned_date: string | null;
  pm_type: string | null;
  is_excluded: boolean;
  exclusion_reason: string | null;
  notes: string | null;
  updated_by: string | null;
  updated_at: string | null;
  actual_pm_date: string | null;
  actual_report_id: number | null;
  actual_report_number: string | null;
  pending_pm_date: string | null;
  pending_report_id: number | null;
  pending_report_number: string | null;
  delta_days: number | null;
  compliance_status: 'Unscheduled' | 'Excluded' | 'On Time' | 'Late' | 'Missed' | 'Upcoming';
}

interface PmScheduleResponse {
  month: string;
  year: number;
  monthNum: number;
  todayIso: string;
  summary: {
    totalUnits: number;
    scheduledCount: number;
    unscheduledCount: number;
    onTimeCount: number;
    lateCount: number;
    missedCount: number;
    upcomingCount: number;
    excludedCount: number;
    evaluatedTotal: number;
    complianceRate: number | null;
  };
  items: PmScheduleRowItem[];
}

interface PmSchedulePageProps {
  onQuickCreateForUnit: (unitId: number, unitType: 'Eskalator' | 'Elevator') => void;
  onSelectReport: (reportId: number) => void;
  onNavigateToVendorKpi?: () => void;
}

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function getCurrentMonthWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()).slice(0, 7);
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return ym;
  return `${MONTHS_EN[m - 1]} ${y}`;
}

function formatEquipLabel(ut: string): string {
  return ut === 'Eskalator' ? 'Escalator' : 'Elevator';
}

function getStatusBadgeClass(status: PmScheduleRowItem['compliance_status']): string {
  switch (status) {
    case 'On Time':
      return 'bg-[#22C55E]/15 text-[#15803D] border-[#22C55E] dark:bg-[#22C55E]/20 dark:text-[#4ADE80]';
    case 'Late':
      return 'bg-[#FF5A1F]/15 text-[#C2410C] border-[#FF5A1F] dark:bg-[#FF5A1F]/20 dark:text-[#FF7849]';
    case 'Missed':
      return 'bg-[#F43F5E]/15 text-[#BE123C] border-[#F43F5E] dark:bg-[#F43F5E]/20 dark:text-[#FB7185]';
    case 'Upcoming':
      return 'bg-[#38BDF8]/15 text-[#0369A1] border-[#38BDF8] dark:bg-[#38BDF8]/20 dark:text-[#38BDF8]';
    case 'Excluded':
      return 'bg-[#F59E0B]/15 text-[#B45309] border-[#F59E0B] dark:bg-[#F59E0B]/20 dark:text-[#FBBF24]';
    default:
      return 'bg-[#F5F5F0] text-[#52525E] border-[#A1A1AA] border-dashed dark:bg-[#1E1E26] dark:text-[#9A9AA8] dark:border-[#3F3F4E]';
  }
}

export const PmSchedulePage: React.FC<PmSchedulePageProps> = ({
  onQuickCreateForUnit,
  onSelectReport,
  onNavigateToVendorKpi
}) => {
  const { user } = useAuth();
  const isAdminOrCoordinator = user?.role === 'Admin' || user?.role === 'Coordinator';
  const canCreatePm = user?.role !== 'Vendor';

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthWib());
  const [unitType, setUnitType] = useState<'ALL' | 'Elevator' | 'Eskalator'>('ALL');
  const [vendorGroup, setVendorGroup] = useState<'all' | 'fujitec' | 'mjee' | 'bsl'>('all');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PmScheduleRowItem['compliance_status']>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [payload, setPayload] = useState<PmScheduleResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [savingUnitId, setSavingUnitId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Batch selection & modals
  const [selectedUnitIds, setSelectedUnitIds] = useState<Set<number>>(new Set());
  const [batchModalOpen, setBatchModalOpen] = useState<boolean>(false);
  const [batchPlannedDate, setBatchPlannedDate] = useState<string>('');
  const [batchPmType, setBatchPmType] = useState<string>('');
  const [batchSubmitting, setBatchSubmitting] = useState<boolean>(false);

  const [copyModalOpen, setCopyModalOpen] = useState<boolean>(false);
  const [copyOverwrite, setCopyOverwrite] = useState<boolean>(false);
  const [copySubmitting, setCopySubmitting] = useState<boolean>(false);

  const [editItem, setEditItem] = useState<PmScheduleRowItem | null>(null);
  const [editDate, setEditDate] = useState<string>('');
  const [editPmType, setEditPmType] = useState<string>('');
  const [editExcluded, setEditExcluded] = useState<boolean>(false);
  const [editExclusionReason, setEditExclusionReason] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [editSubmitting, setEditSubmitting] = useState<boolean>(false);

  const fetchSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ month: selectedMonth });
      if (unitType !== 'ALL') qs.set('unit_type', unitType);
      if (vendorGroup !== 'all') qs.set('vendor_group', vendorGroup);

      const res = await apiRequest<{ success: boolean; data: PmScheduleResponse }>(
        `/pm/schedules?${qs.toString()}`
      );
      if (res.success && res.data) {
        setPayload(res.data);
      }
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal memuat jadwal PM.' });
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, unitType, vendorGroup]);

  useEffect(() => {
    fetchSchedules();
    setSelectedUnitIds(new Set());
  }, [fetchSchedules]);

  useEffect(() => {
    setBatchPlannedDate(`${selectedMonth}-15`);
  }, [selectedMonth]);

  const filteredItems = useMemo(() => {
    const items = payload?.items || [];
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'ALL' && item.compliance_status !== statusFilter) return false;
      if (q) {
        const hay = `${item.unit_name} ${item.area} ${item.vendor_name} ${item.actual_report_number || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payload, statusFilter, searchQuery]);

  const toggleSelectUnit = (unitId: number) => {
    setSelectedUnitIds((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) next.delete(unitId);
      else next.add(unitId);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    if (filteredItems.length === 0) return;
    const allSelected = filteredItems.every((it) => selectedUnitIds.has(it.unit_id));
    if (allSelected) {
      setSelectedUnitIds(new Set());
    } else {
      setSelectedUnitIds(new Set(filteredItems.map((it) => it.unit_id)));
    }
  };

  const handleInlineDateChange = async (item: PmScheduleRowItem, newDate: string) => {
    if (!isAdminOrCoordinator || !newDate) return;
    setSavingUnitId(item.unit_id);
    setFeedback(null);
    const [yr, mo] = selectedMonth.split('-').map(Number);
    try {
      await apiRequest('/pm/schedules/upsert', {
        method: 'POST',
        body: JSON.stringify({
          unit_id: item.unit_id,
          period_year: yr,
          period_month: mo,
          planned_date: newDate,
          pm_type: item.pm_type,
          is_excluded: item.is_excluded ? 1 : 0,
          exclusion_reason: item.exclusion_reason,
          notes: item.notes
        })
      });
      setFeedback({ type: 'ok', msg: `Jadwal ${item.unit_name} disimpan (${newDate}) & sinkron ke Vendor KPI.` });
      await fetchSchedules();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal menyimpan tanggal rencana.' });
    } finally {
      setSavingUnitId(null);
    }
  };

  const openEditModal = (item: PmScheduleRowItem) => {
    setEditItem(item);
    setEditDate(item.planned_date || `${selectedMonth}-15`);
    setEditPmType(item.pm_type || '');
    setEditExcluded(item.is_excluded);
    setEditExclusionReason(item.exclusion_reason || '');
    setEditNotes(item.notes || '');
  };

  const handleSaveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem || !editDate) return;
    setEditSubmitting(true);
    setFeedback(null);
    const [yr, mo] = selectedMonth.split('-').map(Number);
    try {
      await apiRequest('/pm/schedules/upsert', {
        method: 'POST',
        body: JSON.stringify({
          unit_id: editItem.unit_id,
          period_year: yr,
          period_month: mo,
          planned_date: editDate,
          pm_type: editPmType || null,
          is_excluded: editExcluded ? 1 : 0,
          exclusion_reason: editExcluded ? editExclusionReason || null : null,
          notes: editNotes || null
        })
      });
      setEditItem(null);
      setFeedback({ type: 'ok', msg: `Detail jadwal ${editItem.unit_name} berhasil diperbarui.` });
      await fetchSchedules();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal menyimpan detail jadwal.' });
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteSchedule = async (item: PmScheduleRowItem) => {
    if (!item.schedule_id) return;
    setSavingUnitId(item.unit_id);
    setFeedback(null);
    try {
      await apiRequest(`/pm/schedules/${item.schedule_id}`, { method: 'DELETE' });
      setFeedback({ type: 'ok', msg: `Jadwal ${item.unit_name} bulan ${formatMonthLabel(selectedMonth)} dihapus.` });
      await fetchSchedules();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal menghapus jadwal.' });
    } finally {
      setSavingUnitId(null);
    }
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchPlannedDate || selectedUnitIds.size === 0) return;
    setBatchSubmitting(true);
    setFeedback(null);
    const [yr, mo] = selectedMonth.split('-').map(Number);
    try {
      const items = Array.from(selectedUnitIds).map((uid) => ({
        unit_id: uid,
        period_year: yr,
        period_month: mo,
        planned_date: batchPlannedDate,
        pm_type: batchPmType || null
      }));
      const res = await apiRequest<{ success: boolean; message: string }>('/pm/schedules/upsert', {
        method: 'POST',
        body: JSON.stringify({ items })
      });
      setBatchModalOpen(false);
      setSelectedUnitIds(new Set());
      setFeedback({ type: 'ok', msg: res.message || 'Jadwal massal berhasil disimpan.' });
      await fetchSchedules();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal menyimpan jadwal massal.' });
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleCopyPreviousMonth = async () => {
    setCopySubmitting(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ success: boolean; message: string }>('/pm/schedules/copy-previous', {
        method: 'POST',
        body: JSON.stringify({
          target_month: selectedMonth,
          unit_type: unitType !== 'ALL' ? unitType : undefined,
          vendor_group: vendorGroup !== 'all' ? vendorGroup : undefined,
          overwrite: copyOverwrite
        })
      });
      setCopyModalOpen(false);
      setCopyOverwrite(false);
      setFeedback({ type: 'ok', msg: res.message });
      await fetchSchedules();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal menyalin jadwal bulan sebelumnya.' });
    } finally {
      setCopySubmitting(false);
    }
  };

  const summary = payload?.summary;
  const breachTotal = (summary?.lateCount ?? 0) + (summary?.missedCount ?? 0);

  return (
    <div className="space-y-6 pb-8">
      {/* ==================== HEADER & MONTH CONTROLS (ZZZ HDD COMMAND DECK) ==================== */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/90"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#2F2F3D]">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <ZzzHazardBar tone="volt" className="w-8 h-3 hidden sm:inline-block" />
                  <CalendarDays className="w-5 h-5 text-[#0E0E11] dark:text-[#D8FF00] shrink-0" />
                  <h1 className="font-display text-lg font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                    PM Schedule &amp; Compliance
                  </h1>
                  <ZzzSticker label="HDD SCHEDULE" tone="volt" tilt="left" />
                </div>
                <p className="text-xs text-[#52525E] dark:text-[#9A9AA8] mt-1">
                  <span className="font-mono font-bold text-[#0E0E11] dark:text-[#D8FF00] mr-1.5">
                    [{formatMonthLabel(selectedMonth)}]
                  </span>
                  Monthly planned PM dates automatically compared against Approved PM reports and synced live to Vendor KPI (APX-01, VTX-01, KNX-L01, KNX-E01)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1C1C24] overflow-hidden shadow-[2px_2px_0px_#000000]">
                  <button
                    type="button"
                    onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
                    className="p-2 hover:bg-[#D8FF00] hover:text-[#0E0E11] text-[#0E0E11] dark:text-[#F4F4F6] cursor-pointer transition-colors"
                    title="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => {
                      if (/^\d{4}-\d{2}$/.test(e.target.value)) setSelectedMonth(e.target.value);
                    }}
                    className="px-2 py-1 text-xs font-mono font-bold bg-transparent text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
                    className="p-2 hover:bg-[#D8FF00] hover:text-[#0E0E11] text-[#0E0E11] dark:text-[#F4F4F6] cursor-pointer transition-colors"
                    title="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {isAdminOrCoordinator && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCopyModalOpen(true)}
                      className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#1E1E26] hover:border-[#D8FF00] hover:bg-[#F5F5F0] dark:hover:bg-[#252530] text-xs font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6] cursor-pointer transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#FF5A1F]" />
                      Copy Prev Month
                    </button>
                    <button
                      type="button"
                      disabled={selectedUnitIds.size === 0}
                      onClick={() => setBatchModalOpen(true)}
                      className="zzz-chamfer-sm zzz-tactical-press inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D8FF00] hover:bg-[#E5FF4D] disabled:opacity-40 disabled:cursor-not-allowed text-[#0E0E11] zzz-ink-on-volt border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      Batch Set Date {selectedUnitIds.size > 0 ? `(${selectedUnitIds.size})` : ''}
                    </button>
                  </>
                )}

                {onNavigateToVendorKpi && (
                  <button
                    type="button"
                    onClick={onNavigateToVendorKpi}
                    className="zzz-chamfer-sm inline-flex items-center gap-1 px-3 py-2 border-2 border-[#1C1C22] dark:border-[#D8FF00]/60 bg-[#1C1C24] text-[#D8FF00] hover:bg-[#D8FF00] hover:text-[#0E0E11] text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    Vendor KPI
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={fetchSchedules}
                  disabled={loading}
                  className="p-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#1E1E26] hover:border-[#D8FF00] text-[#0E0E11] dark:text-[#F4F4F6] cursor-pointer transition-colors"
                  title="Refresh schedules"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="pt-3 border-t-2 border-dashed border-[#D4D4CC] dark:border-[#2F2F3D] flex flex-wrap items-center gap-2.5 text-xs">
              <SlidingTabGroup<'ALL' | 'Elevator' | 'Eskalator'>
                layoutId="pm-sched-unit-tabs"
                variant="segmented"
                size="sm"
                value={unitType}
                onChange={setUnitType}
                options={[
                  { id: 'ALL', label: 'All Units' },
                  { id: 'Elevator', label: 'Elevator' },
                  { id: 'Eskalator', label: 'Escalator' }
                ]}
              />

              <select
                value={vendorGroup}
                onChange={(e) => setVendorGroup(e.target.value as any)}
                className="h-9 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono font-bold text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
              >
                <option value="all">All Vendors</option>
                <option value="apex">ApexLift (≤+7d)</option>
                <option value="vertex">Vertex (≤+7d)</option>
                <option value="kinetix">Kinetix (Elev ≤+7d · Esc ±5d)</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="h-9 px-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono font-bold text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
              >
                <option value="ALL">All Status</option>
                <option value="On Time">On Time</option>
                <option value="Late">Late / Out of Window</option>
                <option value="Missed">Missed / Overdue</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Excluded">Excluded</option>
                <option value="Unscheduled">Unscheduled</option>
              </select>

              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#52525E] dark:text-[#9A9AA8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search unit code or area..."
                  className="w-full h-9 pl-8 pr-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono text-xs text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none focus:border-[#D8FF00]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`zzz-chamfer-sm px-4 py-2.5 border-2 text-xs font-mono font-bold flex items-center justify-between gap-2 shadow-[3px_3px_0px_#000000] ${
            feedback.type === 'ok'
              ? 'bg-[#22C55E]/15 border-[#22C55E] text-[#15803D] dark:text-[#4ADE80]'
              : 'bg-[#F43F5E]/15 border-[#F43F5E] text-[#BE123C] dark:text-[#FB7185]'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            {feedback.msg}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-display font-black uppercase underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== 4 SUMMARY METRIC CARTRIDGES ==================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ZzzTacticalCard variant="volt" layered halftone brackets innerClassName="p-4 space-y-2">
          <div className="font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11]/80">
            Scheduled Coverage
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-[#0E0E11]">
            {summary ? (
              <>
                <AnimatedNumber value={summary.scheduledCount} /> / {summary.totalUnits}
              </>
            ) : (
              '—'
            )}
          </div>
          {summary && summary.totalUnits > 0 && (
            <ZzzEnergyBar
              value={summary.scheduledCount}
              maxValue={summary.totalUnits}
              tone="mint"
              segments={12}
              heightClass="h-2"
            />
          )}
          <div className="text-[11px] text-[#0E0E11]/80 font-mono font-bold tabular-nums">
            {summary?.complianceRate !== null && summary?.complianceRate !== undefined
              ? `${summary.complianceRate}% due on time`
              : `${summary?.unscheduledCount ?? 0} unscheduled`}
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard variant="mint" layered halftone brackets innerClassName="p-4">
          <div className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
            On Time (Approved)
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-[#15803D] dark:text-[#22C55E] mt-1.5">
            <AnimatedNumber value={summary?.onTimeCount ?? 0} />
          </div>
          <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-1.5">
            Within contractual tolerance
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard variant="orange" layered halftone brackets innerClassName="p-4">
          <div className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 text-[#F43F5E]" />
            Late / Missed (KPI Breach)
          </div>
          <div
            className={`text-2xl font-black font-mono tabular-nums mt-1.5 ${
              breachTotal > 0
                ? 'text-[#BE123C] dark:text-[#F43F5E]'
                : 'text-[#15803D] dark:text-[#22C55E]'
            }`}
          >
            <AnimatedNumber value={breachTotal} />
          </div>
          <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-1.5 tabular-nums">
            {summary?.lateCount ?? 0} late · {summary?.missedCount ?? 0} missed
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard variant="default" layered halftone brackets innerClassName="p-4">
          <div className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
            Upcoming &amp; Excluded
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-[#0369A1] dark:text-[#38BDF8] mt-1.5">
            <AnimatedNumber value={summary?.upcomingCount ?? 0} />
          </div>
          <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-1.5 tabular-nums">
            {summary?.excludedCount ?? 0} contractual exclusion(s)
          </div>
        </ZzzTacticalCard>
      </div>

      {/* ==================== MAIN UNIT SCHEDULE MATRIX ==================== */}
      <ZzzFolderPanel
        tabLabel="HDD SCHEDULE MATRIX"
        tabAccent="volt"
        barcode="GI-PM-SCH"
        sticker={{ label: 'SLA SYNC', tone: 'dark' }}
        bodyClassName="p-0"
      >
        <div className="px-4 py-3 border-b-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0]/70 dark:bg-[#1B1B22] flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
            Unit Planned PM Schedule ({filteredItems.length} of {payload?.items.length ?? 0} units)
          </div>
          {isAdminOrCoordinator && (
            <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
              Pick a date directly in any row to save immediately, or check rows for batch setup
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#EFEFE8] dark:bg-[#1C1C24] text-[10px] font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00]">
                {isAdminOrCoordinator && (
                  <th className="py-2.5 pl-4 pr-2 w-8">
                    <input
                      type="checkbox"
                      checked={
                        filteredItems.length > 0 &&
                        filteredItems.every((it) => selectedUnitIds.has(it.unit_id))
                      }
                      onChange={toggleSelectAllVisible}
                      aria-label="Select all visible units"
                      className="accent-[#D8FF00] cursor-pointer"
                    />
                  </th>
                )}
                <th className={`py-2.5 ${isAdminOrCoordinator ? 'px-2' : 'pl-4 pr-2'}`}>Unit</th>
                <th className="py-2.5 px-2">Vendor / SLA</th>
                <th className="py-2.5 px-2">Planned PM Date</th>
                <th className="py-2.5 px-2">Actual PM (Approved)</th>
                <th className="py-2.5 px-2 text-right">Variance</th>
                <th className="py-2.5 px-2 text-right">Status</th>
                <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D]">
              {loading && !payload ? (
                <tr>
                  <td colSpan={isAdminOrCoordinator ? 8 : 7} className="py-10 text-center">
                    <ElevatorLoader label="Loading monthly PM schedule..." />
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={isAdminOrCoordinator ? 8 : 7} className="py-10 text-center text-[#52525E] dark:text-[#9A9AA8] font-mono">
                    No units match the current filter.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isRowSaving = savingUnitId === item.unit_id;
                  const deltaText =
                    item.delta_days === null
                      ? '—'
                      : item.delta_days === 0
                      ? '0d'
                      : item.delta_days > 0
                      ? `+${item.delta_days}d`
                      : `${item.delta_days}d`;
                  const isDeltaBad =
                    item.delta_days !== null &&
                    (item.tolerance_mode === 'symmetric'
                      ? Math.abs(item.delta_days) > item.tolerance_days
                      : item.delta_days > item.tolerance_days);

                  return (
                    <tr
                      key={item.unit_id}
                      className="hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26] transition-colors"
                    >
                      {isAdminOrCoordinator && (
                        <td className="py-2.5 pl-4 pr-2">
                          <input
                            type="checkbox"
                            checked={selectedUnitIds.has(item.unit_id)}
                            onChange={() => toggleSelectUnit(item.unit_id)}
                            aria-label={`Select ${item.unit_name}`}
                            className="accent-[#D8FF00] cursor-pointer"
                          />
                        </td>
                      )}
                      <td className={`py-2.5 ${isAdminOrCoordinator ? 'px-2' : 'pl-4 pr-2'} whitespace-nowrap`}>
                        <div className="font-bold font-mono text-[#0E0E11] dark:text-[#F4F4F6]">
                          {item.unit_name}
                        </div>
                        <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8]">
                          {formatEquipLabel(item.unit_type)} · {item.area}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <div className="font-semibold text-[#0E0E11] dark:text-[#F4F4F6]">
                          {item.vendor_name}
                        </div>
                        <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                          Tol: {item.tolerance_label}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {isAdminOrCoordinator ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="date"
                              value={item.planned_date || ''}
                              disabled={isRowSaving}
                              onChange={(e) => handleInlineDateChange(item, e.target.value)}
                              className="px-2 py-1 border-2 border-[#D4D4CC] dark:border-[#2F2F3D] focus:border-[#D8FF00] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6] font-mono text-[11px] focus:outline-none"
                            />
                            {isRowSaving && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D8FF00]" />
                            )}
                          </div>
                        ) : (
                          <span className="font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                            {item.planned_date ? formatDate(item.planned_date) : '—'}
                          </span>
                        )}
                        {item.is_excluded && item.exclusion_reason && (
                          <div className="text-[10px] font-mono text-[#B45309] dark:text-[#FBBF24] max-w-[190px] truncate mt-0.5">
                            Excl: {item.exclusion_reason}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {item.actual_report_id && item.actual_pm_date ? (
                          <div>
                            <div className="font-mono font-semibold text-[#0E0E11] dark:text-[#F4F4F6]">
                              {formatDate(item.actual_pm_date)}
                            </div>
                            <button
                              type="button"
                              onClick={() => onSelectReport(item.actual_report_id!)}
                              className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
                            >
                              {item.actual_report_number}
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        ) : item.pending_report_id && item.pending_pm_date ? (
                          <div>
                            <div className="font-mono font-semibold text-[#C2410C] dark:text-[#FF5A1F]">
                              {formatDate(item.pending_pm_date)} (Pending)
                            </div>
                            <button
                              type="button"
                              onClick={() => onSelectReport(item.pending_report_id!)}
                              className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[#52525E] dark:text-[#9A9AA8] hover:underline cursor-pointer"
                            >
                              {item.pending_report_number}
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-[#71717A] dark:text-[#6E6E80]">Not done</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            isDeltaBad
                              ? 'font-black text-[#BE123C] dark:text-[#F43F5E]'
                              : item.delta_days !== null
                              ? 'font-black text-[#15803D] dark:text-[#22C55E]'
                              : 'text-[#71717A]'
                          }
                        >
                          {deltaText}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        <span
                          className={`zzz-chamfer-sm inline-flex items-center px-2 py-0.5 border text-[10px] font-display font-black uppercase tracking-wider ${getStatusBadgeClass(
                            item.compliance_status
                          )}`}
                        >
                          {item.compliance_status}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canCreatePm && !item.actual_report_id && (
                            <button
                              type="button"
                              onClick={() => onQuickCreateForUnit(item.unit_id, item.unit_type)}
                              className="zzz-chamfer-sm inline-flex items-center gap-1 px-2 py-1 border border-[#1C1C22] dark:border-[#D8FF00]/60 bg-[#D8FF00]/15 hover:bg-[#D8FF00] text-[10px] font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00] dark:hover:text-[#0E0E11] cursor-pointer transition-colors"
                              title="Create PM Report for this unit"
                            >
                              <Plus className="w-3 h-3" />
                              PM
                            </button>
                          )}
                          {isAdminOrCoordinator && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="p-1.5 border border-transparent hover:border-[#1C1C22] dark:hover:border-[#D8FF00] text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#D8FF00] cursor-pointer transition-colors"
                                title="Edit schedule details / contractual exclusion"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {item.schedule_id && (
                                <button
                                  type="button"
                                  disabled={isRowSaving}
                                  onClick={() => handleDeleteSchedule(item)}
                                  className="p-1.5 border border-transparent hover:border-[#F43F5E] text-[#F43F5E] hover:bg-[#F43F5E]/10 cursor-pointer transition-colors"
                                  title="Clear planned date"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </ZzzFolderPanel>

      {/* ==================== BATCH SET DATE MODAL ==================== */}
      <Modal
        isOpen={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title="Batch Set Planned PM Date"
        subtitle={`Apply planned PM date to ${selectedUnitIds.size} selected unit(s) for ${formatMonthLabel(selectedMonth)}`}
        maxWidth="md"
      >
        <form onSubmit={handleBatchSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] mb-1.5">
              Planned PM Date
            </label>
            <input
              type="date"
              required
              value={batchPlannedDate}
              onChange={(e) => setBatchPlannedDate(e.target.value)}
              className="w-full px-3 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] focus:border-[#D8FF00] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6] font-mono focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] mb-1.5">
              PM Type (Optional)
            </label>
            <input
              type="text"
              value={batchPmType}
              onChange={(e) => setBatchPmType(e.target.value)}
              placeholder="e.g. Monthly Routine / Type A"
              className="w-full px-3 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] focus:border-[#D8FF00] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t-2 border-[#D4D4CC] dark:border-[#2F2F3D]">
            <button
              type="button"
              onClick={() => setBatchModalOpen(false)}
              className="px-3.5 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#F4F4F6] font-display font-bold uppercase tracking-wider cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={batchSubmitting}
              className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-4 py-2 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] zzz-ink-on-volt border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] font-display font-black uppercase tracking-wider cursor-pointer"
            >
              {batchSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Save {selectedUnitIds.size} Schedule(s)
            </button>
          </div>
        </form>
      </Modal>

      {/* ==================== COPY PREVIOUS MONTH MODAL ==================== */}
      <Modal
        isOpen={copyModalOpen}
        onClose={() => setCopyModalOpen(false)}
        title="Copy PM Schedules from Previous Month"
        subtitle={`Copy planned dates from ${formatMonthLabel(shiftMonth(selectedMonth, -1))} into ${formatMonthLabel(selectedMonth)}`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 bg-[#F5F5F0] dark:bg-[#1C1C24] border-l-4 border-[#D8FF00] text-[#0E0E11] dark:text-[#F4F4F6] leading-relaxed">
            This copies the scheduled day-of-month for matching units into{' '}
            <b className="font-mono">{formatMonthLabel(selectedMonth)}</b> (automatically clamping end-of-month dates such as 31st → 28th/30th).
          </div>
          <label className="flex items-center gap-2.5 text-[#0E0E11] dark:text-[#F4F4F6] font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={copyOverwrite}
              onChange={(e) => setCopyOverwrite(e.target.checked)}
              className="accent-[#D8FF00] w-4 h-4 cursor-pointer"
            />
            Overwrite units that already have a planned date in {formatMonthLabel(selectedMonth)}
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t-2 border-[#D4D4CC] dark:border-[#2F2F3D]">
            <button
              type="button"
              onClick={() => setCopyModalOpen(false)}
              className="px-3.5 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#F4F4F6] font-display font-bold uppercase tracking-wider cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={copySubmitting}
              onClick={handleCopyPreviousMonth}
              className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-4 py-2 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] zzz-ink-on-volt border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] font-display font-black uppercase tracking-wider cursor-pointer"
            >
              {copySubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5" />}
              Copy Schedules
            </button>
          </div>
        </div>
      </Modal>

      {/* ==================== EDIT SINGLE SCHEDULE & EXCLUSION MODAL ==================== */}
      <Modal
        isOpen={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title={editItem ? `PM Schedule — ${editItem.unit_name}` : ''}
        subtitle={
          editItem
            ? `${editItem.vendor_name} · ${formatEquipLabel(editItem.unit_type)} · Tolerance ${editItem.tolerance_label}`
            : ''
        }
        maxWidth="md"
      >
        {editItem && (
          <form onSubmit={handleSaveEditModal} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] mb-1.5">
                  Planned PM Date
                </label>
                <input
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-3 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] focus:border-[#D8FF00] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6] font-mono focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] mb-1.5">
                  Planned PM Type (Optional)
                </label>
                <input
                  type="text"
                  value={editPmType}
                  onChange={(e) => setEditPmType(e.target.value)}
                  placeholder="e.g. Type A / Routine"
                  className="w-full px-3 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] focus:border-[#D8FF00] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none"
                />
              </div>
            </div>

            <div className="p-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1C1C24] space-y-2">
              <label className="flex items-center gap-2 font-bold text-[#0E0E11] dark:text-[#F4F4F6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editExcluded}
                  onChange={(e) => setEditExcluded(e.target.checked)}
                  className="accent-[#FF5A1F] w-4 h-4 cursor-pointer"
                />
                Exclude from Vendor KPI penalty calculation (Contractual Exclusion)
              </label>
              {editExcluded && (
                <input
                  type="text"
                  required
                  value={editExclusionReason}
                  onChange={(e) => setEditExclusionReason(e.target.value)}
                  placeholder="Reason (e.g. Owner/Tenant access restriction, renovation, force majeure)"
                  className="w-full px-2.5 py-1.5 border-2 border-[#FF5A1F] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] mb-1.5">
                Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Additional scheduling notes..."
                className="w-full px-3 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] focus:border-[#D8FF00] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t-2 border-[#D4D4CC] dark:border-[#2F2F3D]">
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="px-3.5 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#F4F4F6] font-display font-bold uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSubmitting}
                className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-4 py-2 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] zzz-ink-on-volt border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] font-display font-black uppercase tracking-wider cursor-pointer"
              >
                {editSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Save Schedule
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
