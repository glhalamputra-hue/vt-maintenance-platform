import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Tag,
  Wrench
} from 'lucide-react';
import { Modal } from './Modal.js';
import { StatusBadge } from './Badge.js';
import { apiRequest } from '../../services/api.js';
import { useTheme } from '../../context/ThemeContext.js';
import { AppModule } from '../../types/index.js';
import { formatDate, formatVendorName } from '../../utils/format.js';

interface NotificationTicketItem {
  id: number;
  ticket_number: string;
  problem_date: string;
  problem_time: string;
  unit_type: string;
  problem_detail_text: string;
  reporter_name: string;
  status: 'OPEN' | 'CLOSE' | string;
  approval_status?: string;
  coordinator_category?: string | null;
  is_entrapment?: number;
  vendor_name?: string;
  unit_name?: string;
  unit_area?: string;
}

interface NotificationPartItem {
  id: number;
  report_number: string;
  replacement_date: string;
  unit_type: string;
  source_category?: string;
  technician_name?: string;
  vendor_name?: string;
  unit_name?: string;
  unit_area?: string;
  items?: Array<{
    component_name: string;
    quantity: number;
    unit: 'PCS' | 'SET' | string;
  }>;
}

interface NotificationPmItem {
  id: number;
  report_number: string;
  pm_date: string;
  unit_type: 'Eskalator' | 'Elevator' | string;
  pm_type: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  pic_gi_1: string;
  pic_gi_2?: string | null;
  finding_status: string;
  outstanding?: string | null;
  approval_status: string;
  area?: string | null;
  vendor_name?: string;
  unit_name?: string;
}

interface EntryNotificationData {
  today: {
    date: string;
    total: number;
    tickets: NotificationTicketItem[];
  };
  yesterday: {
    date: string;
    total: number;
    tickets: NotificationTicketItem[];
  };
  open: {
    total: number;
    tickets: NotificationTicketItem[];
  };
  partReplacements7d?: {
    start_date: string;
    end_date: string;
    total: number;
    total_pcs: number;
    total_set: number;
    total_quantity: number;
    escalator?: {
      total: number;
      pcs: number;
      set: number;
    };
    elevator?: {
      total: number;
      pcs: number;
      set: number;
    };
    reports: NotificationPartItem[];
  };
  categorySummary?: {
    start_date: string;
    end_date: string;
    breakdown7d: {
      total: number;
      tickets: NotificationTicketItem[];
    };
    needCategory: {
      total: number;
      tickets: NotificationTicketItem[];
    };
    otherCategory7d: {
      total: number;
      tickets: NotificationTicketItem[];
    };
  };
  pmSummary?: {
    start_date: string;
    end_date: string;
    last7d: {
      total: number;
      escalator: number;
      elevator: number;
      reports: NotificationPmItem[];
    };
    pendingApproval: {
      total: number;
      reports: NotificationPmItem[];
    };
    findingsOrOutstanding: {
      total: number;
      reports: NotificationPmItem[];
    };
  };
}

interface EntryNotificationModalProps {
  isOpen: boolean;
  activeModule: AppModule;
  onClose: () => void;
  onSelectTicket: (ticketId: number) => void;
  onSelectPartReport?: (reportId: number) => void;
  onSelectPmReport?: (reportId: number) => void;
  onNavigateToOpen: () => void;
  onNavigateToPartAll?: () => void;
  onNavigateToBreakdown?: () => void;
  onNavigateToPmAll?: () => void;
  userName?: string;
}

type CallCenterTab = 'today' | 'yesterday' | 'open' | null;
type PartTab = 'all' | 'Eskalator' | 'Elevator' | null;
type CategoryTab = 'breakdown7d' | 'needCategory' | 'otherCategory7d' | null;
type PmTab = 'last7d' | 'pendingApproval' | 'findingsOrOutstanding' | null;

export const EntryNotificationModal: React.FC<EntryNotificationModalProps> = ({
  isOpen,
  activeModule,
  onClose,
  onSelectTicket,
  onSelectPartReport,
  onSelectPmReport,
  onNavigateToOpen,
  onNavigateToPartAll,
  onNavigateToBreakdown,
  onNavigateToPmAll,
  userName
}) => {
  const { isProfessional } = useTheme();
  const [data, setData] = useState<EntryNotificationData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ccTab, setCcTab] = useState<CallCenterTab>(null);
  const [partTab, setPartTab] = useState<PartTab>(null);
  const [partOriginFilter, setPartOriginFilter] = useState<'ALL' | 'ticket' | 'direct'>('ALL');
  const [catTab, setCatTab] = useState<CategoryTab>(null);
  const [pmTab, setPmTab] = useState<PmTab>(null);

  const [loadedModule, setLoadedModule] = useState<AppModule | null>(null);

  const isPartModule = activeModule === 'part-replacement';
  const isCategoryModule = activeModule === 'report-category';
  const isPmModule = activeModule === 'preventive-maintenance';

  const fetchSummary = async (targetModule: AppModule = activeModule) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ success: boolean; data: EntryNotificationData }>(
        `/dashboard/entry-notifications?module=${encodeURIComponent(targetModule)}`
      );
      if (res.success && res.data) {
        setData(res.data);
        setLoadedModule(targetModule);
      } else {
        setError('Failed to load report summary.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load report notification data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCcTab(null);
      setPartTab(null);
      setPartOriginFilter('ALL');
      setCatTab(null);
      setPmTab(null);
      if (loadedModule && loadedModule !== activeModule) {
        setData(null);
      }
      fetchSummary(activeModule);
    }
  }, [isOpen, activeModule]);

  const handleOpenTicket = (ticketId: number) => {
    onClose();
    onSelectTicket(ticketId);
  };

  const handleOpenPartReport = (reportId: number) => {
    if (!onSelectPartReport) return;
    onClose();
    onSelectPartReport(reportId);
  };

  const handleOpenPmReport = (reportId: number) => {
    if (!onSelectPmReport) return;
    onClose();
    onSelectPmReport(reportId);
  };

  const handleGoToOpenReports = () => {
    onClose();
    onNavigateToOpen();
  };

  const handleGoToPartAll = () => {
    if (!onNavigateToPartAll) return;
    onClose();
    onNavigateToPartAll();
  };

  const handleGoToBreakdown = () => {
    if (!onNavigateToBreakdown) return;
    onClose();
    onNavigateToBreakdown();
  };

  const handleGoToPmAll = () => {
    if (!onNavigateToPmAll) return;
    onClose();
    onNavigateToPmAll();
  };

  const renderTicketList = (
    tickets: NotificationTicketItem[],
    emptyMessage: string,
    showCategoryBadge = false
  ) => {
    if (tickets.length === 0) {
      return (
        <div className="py-5 px-4 text-center rounded-xl border border-dashed bg-[#F8FAFC] border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">
            {emptyMessage}
          </p>
        </div>
      );
    }

    return (
      <div className="divide-y divide-[#E2E8F0] rounded-xl bg-white overflow-hidden max-h-[320px] overflow-y-auto border border-[#E2E8F0]">
        {tickets.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleOpenTicket(t.id)}
            className="w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-3 cursor-pointer group table-row-hover"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#0F766E] group-hover:underline">
                  {t.ticket_number}
                </span>
                <span className="text-[11px] font-bold font-mono text-[#0F172A]">
                  {t.unit_name || '-'}
                </span>
                {t.vendor_name && (
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    ({formatVendorName(t.vendor_name)})
                  </span>
                )}
                {t.coordinator_category && showCategoryBadge && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase border ${
                      t.coordinator_category === 'Breakdown'
                        ? 'bg-[#FDF0F2] text-[#C53B49] border-[#F6C8CE] vt-badge-breakdown'
                        : t.coordinator_category === 'Inconvenience'
                        ? 'bg-[#FDF6E9] text-[#B87514] border-[#F3D8A8] vt-badge-inconvenience'
                        : t.coordinator_category === 'Eksternal'
                        ? 'bg-[#E8F6F8] text-[#087F8C] border-[#B5E1E6] vt-badge-external'
                        : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]'
                    }`}
                  >
                    {t.coordinator_category === 'Eksternal' ? 'External' : t.coordinator_category}
                  </span>
                )}
                {t.is_entrapment === 1 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FDF0F1] text-[#C53B49] border border-[#F4C5CA] uppercase vt-badge-rejected">
                    Entrapment
                  </span>
                )}
              </div>

              <p
                className="text-xs font-medium line-clamp-2 text-[#1E293B]"
                title={t.problem_detail_text}
              >
                {t.problem_detail_text || '-'}
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3" />
                  {formatDate(t.problem_date)} {t.problem_time ? `• ${t.problem_time}` : ''}
                </span>
                <span>Reporter: {t.reporter_name || '-'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pt-0.5">
              <StatusBadge status={t.status} />
              <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#0F766E] transition-colors" />
            </div>
          </button>
        ))}
      </div>
    );
  };

  const isTicketLinkedPart = (rep: NotificationPartItem) =>
    rep.source_category === 'Call Center';

  const formatDirectSubtype = (source?: string) => {
    if (!source || source === 'Call Center') return '';
    if (source === 'Preventive Maintenance') return 'Preventive Maintenance';
    return 'Corrective / Finding';
  };

  const renderPartReportsList = (reports: NotificationPartItem[], emptyMessage: string) => {
    if (reports.length === 0) {
      return (
        <div className="py-5 px-4 text-center bg-[#F8FAFC] rounded-xl border border-dashed border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">{emptyMessage}</p>
        </div>
      );
    }

    return (
      <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl bg-white overflow-hidden max-h-[320px] overflow-y-auto">
        {reports.map((rep) => {
          const fromTicket = isTicketLinkedPart(rep);
          const directSubtype = formatDirectSubtype(rep.source_category);

          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => handleOpenPartReport(rep.id)}
              className={`w-full text-left px-3.5 py-2.5 hover:bg-[#F0FDFA]/60 transition-colors flex items-start justify-between gap-3 group ${
                onSelectPartReport ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-[#0F766E] group-hover:underline">
                    {rep.report_number}
                  </span>
                  <span className="text-[11px] font-bold text-[#0F172A] font-mono">
                    {rep.unit_name || '-'}
                  </span>
                  {rep.vendor_name && (
                    <span className="text-[11px] font-semibold text-[#64748B]">
                      ({formatVendorName(rep.vendor_name)})
                    </span>
                  )}
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F0FDFA] text-[#334155] border border-[#E2E8F0]">
                    {rep.unit_type === 'Eskalator' ? 'Escalator' : rep.unit_type}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                      fromTicket
                        ? 'bg-[#EDF3FC] text-[#3566B3] border-[#C5D8F6] vt-badge-open'
                        : 'bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC] vt-badge-closed'
                    }`}
                  >
                    {fromTicket ? 'From Ticket' : 'Direct Entry'}
                  </span>
                </div>

                <p className="text-xs font-medium text-[#1E293B] line-clamp-2 tabular-nums">
                  {(rep.items || []).length > 0
                    ? (rep.items || [])
                        .map((it) => `${it.component_name} (${it.quantity} ${it.unit})`)
                        .join(', ')
                    : '-'}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {formatDate(rep.replacement_date)}
                  </span>
                  {!fromTicket && directSubtype && <span>{directSubtype}</span>}
                  {rep.technician_name && <span>Technician: {rep.technician_name}</span>}
                </div>
              </div>

              {onSelectPartReport && (
                <div className="flex items-center shrink-0 pt-1">
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#0F766E] transition-colors" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const renderPmReportsList = (reports: NotificationPmItem[], emptyMessage: string) => {
    if (reports.length === 0) {
      return (
        <div className="py-5 px-4 text-center bg-[#F8FAFC] rounded-xl border border-dashed border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#64748B]">{emptyMessage}</p>
        </div>
      );
    }

    return (
      <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl bg-white overflow-hidden max-h-[320px] overflow-y-auto">
        {reports.map((rep) => (
          <button
            key={rep.id}
            type="button"
            onClick={() => handleOpenPmReport(rep.id)}
            className="w-full text-left px-3.5 py-2.5 hover:bg-[#F0FDFA]/60 transition-colors flex items-start justify-between gap-3 cursor-pointer group"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-bold text-[#0F766E] group-hover:underline">
                  {rep.report_number}
                </span>
                <span className="text-[11px] font-bold text-[#0F172A] font-mono">
                  {rep.unit_name || '-'}
                </span>
                {rep.vendor_name && (
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    ({formatVendorName(rep.vendor_name)})
                  </span>
                )}
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F0FDFA] text-[#334155] border border-[#E2E8F0]">
                  {rep.unit_type === 'Eskalator' ? 'ESC' : 'ELV'} · Type {rep.pm_type}
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                    rep.approval_status === 'Approved'
                      ? 'bg-[#E8F6F8] text-[#087F8C] border-[#B5E1E6] vt-badge-approved'
                      : rep.approval_status === 'Rejected'
                      ? 'bg-[#FDF0F1] text-[#C53B49] border-[#F4C5CA] vt-badge-rejected'
                      : 'bg-[#FDF6E9] text-[#B87514] border-[#F3D8A8] vt-badge-pending'
                  }`}
                >
                  {rep.approval_status}
                </span>
              </div>

              {rep.outstanding && rep.outstanding.trim() && rep.outstanding.trim() !== '-' && (
                <p className="text-xs font-medium text-[#B87514] line-clamp-1">
                  Outstanding: {rep.outstanding}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="w-3 h-3" />
                  {formatDate(rep.pm_date)} · {rep.duration_minutes}m
                </span>
                <span>PIC GI: {rep.pic_gi_1 || '-'}</span>
                {rep.finding_status === 'yes' && (
                  <span className="font-semibold text-[#B87514]">Has Findings</span>
                )}
              </div>
            </div>

            <div className="flex items-center shrink-0 pt-1">
              <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#0F766E] transition-colors" />
            </div>
          </button>
        ))}
      </div>
    );
  };

  const modalTitle = isPartModule
    ? 'Part Report Inbox'
    : isCategoryModule
    ? 'Breakdown & Category Inbox'
    : isPmModule
    ? 'Preventive Maintenance Inbox'
    : 'Call Center Inbox';

  const greeting = userName ? `Welcome ${userName}, ` : 'Welcome, ';
  const modalSubtitle = isPartModule
    ? `${greeting}here is the summary of part replacements performed over the last 7 days.`
    : isCategoryModule
    ? `${greeting}here are the breakdown reports in the last 7 days and closed reports awaiting categorization.`
    : isPmModule
    ? `${greeting}here is the Preventive Maintenance summary for the last 7 days, pending approvals, and active findings.`
    : `${greeting}here are the Call Center reports created today, yesterday, and all reports still in OPEN status.`;

  // Data shortcuts
  const todayCount = data?.today.total ?? 0;
  const yesterdayCount = data?.yesterday.total ?? 0;
  const openCount = data?.open.total ?? 0;

  const parts7d = data?.partReplacements7d;
  const parts7dCount = parts7d?.total ?? 0;
  const parts7dPcs = parts7d?.total_pcs ?? 0;
  const parts7dSet = parts7d?.total_set ?? 0;
  const parts7dEsc = parts7d?.escalator ?? { total: 0, pcs: 0, set: 0 };
  const parts7dElev = parts7d?.elevator ?? { total: 0, pcs: 0, set: 0 };
  const unitScopedPartReports =
    partTab === 'Eskalator'
      ? (parts7d?.reports || []).filter((r) => r.unit_type === 'Eskalator')
      : partTab === 'Elevator'
      ? (parts7d?.reports || []).filter((r) => r.unit_type === 'Elevator')
      : parts7d?.reports || [];
  const partFromTicketCount = unitScopedPartReports.filter(isTicketLinkedPart).length;
  const partDirectEntryCount = unitScopedPartReports.length - partFromTicketCount;
  const filteredPartReports =
    partOriginFilter === 'ticket'
      ? unitScopedPartReports.filter(isTicketLinkedPart)
      : partOriginFilter === 'direct'
      ? unitScopedPartReports.filter((r) => !isTicketLinkedPart(r))
      : unitScopedPartReports;

  const catSummary = data?.categorySummary;
  const breakdown7dCount = catSummary?.breakdown7d.total ?? 0;
  const needCategoryCount = catSummary?.needCategory.total ?? 0;
  const otherCategory7dCount = catSummary?.otherCategory7d.total ?? 0;

  const pmSummary = data?.pmSummary;
  const pm7dTotal = pmSummary?.last7d.total ?? 0;
  const pm7dEsc = pmSummary?.last7d.escalator ?? 0;
  const pm7dElv = pmSummary?.last7d.elevator ?? 0;
  const pmPendingCount = pmSummary?.pendingApproval.total ?? 0;
  const pmFindingsCount = pmSummary?.findingsOrOutstanding.total ?? 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      subtitle={modalSubtitle}
      maxWidth="2xl"
    >
      {loading && !data ? (
        <div className="py-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#0F766E]" />
          <p className="text-xs font-medium text-[#64748B]">
            Loading inbox summary...
          </p>
        </div>
      ) : error && !data ? (
        <div className="py-8 px-4 text-center space-y-3 rounded-2xl border bg-[#F8FAFC] border-[#E2E8F0]">
          <AlertCircle className="w-7 h-7 text-[#B87514] mx-auto" />
          <p className="text-xs font-semibold text-[#0F172A]">
            {error}
          </p>
          <button
            type="button"
            onClick={() => fetchSummary(activeModule)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-xl transition-colors cursor-pointer bg-[#0F766E] hover:bg-[#115E59]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try Again
          </button>
        </div>
      ) : isPmModule ? (
        /* ==================== PREVENTIVE MAINTENANCE INBOX ==================== */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* PM 7 Days */}
            <button
              type="button"
              onClick={() => setPmTab((prev) => (prev === 'last7d' ? null : 'last7d'))}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                pmTab === 'last7d'
                  ? 'bg-[#F0FDFA] border-[#0D9488] ring-2 ring-[#0D9488]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#0D9488]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                  PM 7 Days
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#F0FDFA] border border-[#E2E8F0] flex items-center justify-center text-[#0F766E]">
                  <ClipboardCheck className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums font-mono">
                  {pm7dTotal}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Reports</span>
              </div>
              <p className="text-[11px] font-mono text-[#64748B] mt-0.5 tabular-nums">
                ESC {pm7dEsc} · ELV {pm7dElv}
              </p>
            </button>

            {/* Pending Approval */}
            <button
              type="button"
              onClick={() =>
                setPmTab((prev) => (prev === 'pendingApproval' ? null : 'pendingApproval'))
              }
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                pmTab === 'pendingApproval'
                  ? 'bg-[#FDF6E9] border-[#B87514] ring-2 ring-[#B87514]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#B87514]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Pending Approval
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#FDF6E9] border border-[#F3D8A8] flex items-center justify-center text-[#B87514]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#B87514] tabular-nums font-mono">
                  {pmPendingCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Waiting</span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Awaiting Coordinator approval
              </p>
            </button>

            {/* Findings / Outstanding */}
            <button
              type="button"
              onClick={() =>
                setPmTab((prev) =>
                  prev === 'findingsOrOutstanding' ? null : 'findingsOrOutstanding'
                )
              }
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                pmTab === 'findingsOrOutstanding'
                  ? 'bg-[#E8F6F8] border-[#087F8C] ring-2 ring-[#087F8C]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#087F8C]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Findings / Outstanding
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#E8F6F8] border border-[#B5E1E6] flex items-center justify-center text-[#087F8C]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums font-mono">
                  {pmFindingsCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Reports</span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                PM reports with findings or outstanding notes
              </p>
            </button>
          </div>

          {pmTab !== null && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ClipboardCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A] truncate">
                    {pmTab === 'last7d'
                      ? 'Preventive Maintenance — Last 7 Days'
                      : pmTab === 'pendingApproval'
                      ? 'PM Reports Pending Approval'
                      : 'PM Reports with Findings / Outstanding'}
                  </h4>
                </div>
                <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] border border-[#E2E8F0] shrink-0">
                  Total:{' '}
                  {pmTab === 'last7d'
                    ? pm7dTotal
                    : pmTab === 'pendingApproval'
                    ? pmPendingCount
                    : pmFindingsCount}
                </span>
              </div>
              {renderPmReportsList(
                pmTab === 'last7d'
                  ? pmSummary?.last7d.reports || []
                  : pmTab === 'pendingApproval'
                  ? pmSummary?.pendingApproval.reports || []
                  : pmSummary?.findingsOrOutstanding.reports || [],
                pmTab === 'last7d'
                  ? 'No PM reports in the last 7 days.'
                  : pmTab === 'pendingApproval'
                  ? 'No PM reports awaiting approval.'
                  : 'No PM reports with findings or outstanding items.'
              )}
            </section>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
            {onNavigateToPmAll ? (
              <button
                type="button"
                onClick={handleGoToPmAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] hover:bg-[#dce8f6] border border-[#E2E8F0] rounded-xl transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open All PM Reports
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-xl transition-colors shadow-xs cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      ) : isPartModule ? (
        /* ==================== PART REPORT INBOX ==================== */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* All Part Replacements (7 Days) */}
            <button
              type="button"
              onClick={() => setPartTab((prev) => (prev === 'all' ? null : 'all'))}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                partTab === 'all'
                  ? 'bg-[#F0FDFA] border-[#0D9488] ring-2 ring-[#0D9488]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#0D9488]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                  7 Days Total
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#F0FDFA] border border-[#E2E8F0] flex items-center justify-center text-[#0F766E]">
                  <Wrench className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums font-mono">
                  {parts7dCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Reports</span>
              </div>
              <p className="text-[11px] font-mono text-[#64748B] mt-0.5 tabular-nums">
                {parts7dPcs} PCS · {parts7dSet} SET
              </p>
            </button>

            {/* Escalator (7 Days) */}
            <button
              type="button"
              onClick={() => setPartTab((prev) => (prev === 'Eskalator' ? null : 'Eskalator'))}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                partTab === 'Eskalator'
                  ? 'bg-[#E8F6F8] border-[#28B5CD] ring-2 ring-[#28B5CD]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#28B5CD]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Escalator (7 Days)
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#E8F6F8] border border-[#B5E1E6] flex items-center justify-center text-[#087F8C]">
                  <Layers className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums font-mono">
                  {parts7dEsc.total}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Reports</span>
              </div>
              <p className="text-[11px] font-mono text-[#64748B] mt-0.5 tabular-nums">
                {parts7dEsc.pcs} PCS · {parts7dEsc.set} SET
              </p>
            </button>

            {/* Elevator (7 Days) */}
            <button
              type="button"
              onClick={() => setPartTab((prev) => (prev === 'Elevator' ? null : 'Elevator'))}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                partTab === 'Elevator'
                  ? 'bg-[#EDF3FC] border-[#0D9488] ring-2 ring-[#0D9488]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#0D9488]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Elevator (7 Days)
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#EDF3FC] border border-[#C5D8F6] flex items-center justify-center text-[#0D9488]">
                  <Layers className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums font-mono">
                  {parts7dElev.total}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Reports</span>
              </div>
              <p className="text-[11px] font-mono text-[#64748B] mt-0.5 tabular-nums">
                {parts7dElev.pcs} PCS · {parts7dElev.set} SET
              </p>
            </button>
          </div>

          {/* Entry Origin Breakdown Strip (From Ticket vs Direct Entry) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (partOriginFilter === 'ticket') {
                  setPartOriginFilter('ALL');
                } else {
                  setPartOriginFilter('ticket');
                  if (partTab === null) setPartTab('all');
                }
              }}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                partOriginFilter === 'ticket'
                  ? 'bg-[#EDF3FC] border-[#0D9488] ring-2 ring-[#0D9488]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#0D9488]/60'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0F172A] truncate">From Ticket</div>
                  <div className="text-[10px] text-[#64748B] truncate">Linked to incident ticket</div>
                </div>
              </div>
              <span className="text-base font-extrabold font-mono text-[#0D9488] tabular-nums shrink-0">
                {partFromTicketCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (partOriginFilter === 'direct') {
                  setPartOriginFilter('ALL');
                } else {
                  setPartOriginFilter('direct');
                  if (partTab === null) setPartTab('all');
                }
              }}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                partOriginFilter === 'direct'
                  ? 'bg-[#ECF7F0] border-[#38B58C] ring-2 ring-[#38B58C]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#38B58C]/60'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38B58C] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0F172A] truncate">Direct Entry</div>
                  <div className="text-[10px] text-[#64748B] truncate">Preventive &amp; corrective log</div>
                </div>
              </div>
              <span className="text-base font-extrabold font-mono text-[#21834A] tabular-nums shrink-0">
                {partDirectEntryCount}
              </span>
            </button>
          </div>

          {/* Expandable 7-Day Part Replacements List */}
          {partTab !== null && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Wrench className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A] truncate">
                    {partTab === 'Eskalator'
                      ? 'Escalator Part Replacements'
                      : partTab === 'Elevator'
                      ? 'Elevator Part Replacements'
                      : 'All Part Replacements'}
                    {partOriginFilter === 'ticket'
                      ? ' · From Ticket'
                      : partOriginFilter === 'direct'
                      ? ' · Direct Entry'
                      : ''}{' '}
                    — Last 7 Days
                    {parts7d?.start_date && parts7d?.end_date
                      ? ` (${formatDate(parts7d.start_date)} – ${formatDate(parts7d.end_date)})`
                      : ''}
                  </h4>
                </div>
                <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] border border-[#E2E8F0] shrink-0">
                  Total: {filteredPartReports.length}
                </span>
              </div>
              {renderPartReportsList(
                filteredPartReports,
                partOriginFilter === 'ticket'
                  ? 'No ticket-linked part replacements recorded in the last 7 days.'
                  : partOriginFilter === 'direct'
                  ? 'No direct-entry part replacements recorded in the last 7 days.'
                  : partTab === 'Eskalator'
                  ? 'No Escalator part replacements recorded in the last 7 days.'
                  : partTab === 'Elevator'
                  ? 'No Elevator part replacements recorded in the last 7 days.'
                  : 'No part replacements recorded in the last 7 days.'
              )}
            </section>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
            {onNavigateToPartAll ? (
              <button
                type="button"
                onClick={handleGoToPartAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] hover:bg-[#dce8f6] border border-[#E2E8F0] rounded-xl transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open All Part Reports
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-xl transition-colors shadow-xs cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      ) : isCategoryModule ? (
        /* ==================== BREAKDOWN / CATEGORY INBOX ==================== */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Breakdown (7 Days) */}
            <button
              type="button"
              onClick={() => setCatTab((prev) => (prev === 'breakdown7d' ? null : 'breakdown7d'))}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                catTab === 'breakdown7d'
                  ? 'bg-[#FDF0F2] border-[#EB6979] ring-2 ring-[#EB6979]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#EB6979]/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#C53B49]">
                  Breakdown (7 Days)
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#FDF0F2] border border-[#F6C8CE] flex items-center justify-center text-[#EB6979]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#C53B49] tabular-nums font-mono">
                  {breakdown7dCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Reports</span>
              </div>
              <p className="text-[11px] font-mono text-[#64748B] mt-0.5">
                {catSummary?.start_date ? `${formatDate(catSummary.start_date)} – ${formatDate(catSummary.end_date)}` : 'Last 7 days'}
              </p>
            </button>

            {/* Need Categorization */}
            <button
              type="button"
              onClick={() => setCatTab((prev) => (prev === 'needCategory' ? null : 'needCategory'))}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                catTab === 'needCategory'
                  ? 'bg-[#FDF6E9] border-[#B87514] ring-2 ring-[#B87514]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#B87514]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Need Category
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#FDF6E9] border border-[#F3D8A8] flex items-center justify-center text-[#B87514]">
                  <Tag className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#B87514] tabular-nums font-mono">
                  {needCategoryCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Pending</span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Approved reports awaiting category
              </p>
            </button>

            {/* Inconvenience & External (7 Days) */}
            <button
              type="button"
              onClick={() =>
                setCatTab((prev) => (prev === 'otherCategory7d' ? null : 'otherCategory7d'))
              }
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                catTab === 'otherCategory7d'
                  ? 'bg-[#F0FDFA] border-[#0D9488] ring-2 ring-[#0D9488]/20'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#0D9488]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Other (7 Days)
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#F0FDFA] border border-[#E2E8F0] flex items-center justify-center text-[#0F766E]">
                  <CalendarClock className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums font-mono">
                  {otherCategory7dCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">Reports</span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Inconvenience &amp; External
              </p>
            </button>
          </div>

          {catTab !== null && (
            <div className="space-y-4">
              {catTab === 'breakdown7d' && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#EB6979]" />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                        Breakdown Reports — Last 7 Days
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#FDF0F2] text-[#C53B49] border border-[#F6C8CE] vt-badge-breakdown">
                      Total: {breakdown7dCount}
                    </span>
                  </div>
                  {renderTicketList(
                    catSummary?.breakdown7d.tickets || [],
                    'No breakdown reports recorded in the last 7 days.',
                    true
                  )}
                </section>
              )}

              {catTab === 'needCategory' && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Tag className="w-4 h-4 text-[#B87514]" />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                        Approved Reports Awaiting Categorization
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#FDF6E9] text-[#B87514] border border-[#F3D8A8] vt-badge-pending">
                      Total: {needCategoryCount}
                    </span>
                  </div>
                  {renderTicketList(
                    catSummary?.needCategory.tickets || [],
                    'All approved reports have been categorized.',
                    true
                  )}
                </section>
              )}

              {catTab === 'otherCategory7d' && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-[#0F766E]" />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                        Inconvenience &amp; External — Last 7 Days
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] border border-[#E2E8F0]">
                      Total: {otherCategory7dCount}
                    </span>
                  </div>
                  {renderTicketList(
                    catSummary?.otherCategory7d.tickets || [],
                    'No Inconvenience or External reports recorded in the last 7 days.',
                    true
                  )}
                </section>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
            {onNavigateToBreakdown ? (
              <button
                type="button"
                onClick={handleGoToBreakdown}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] hover:bg-[#dce8f6] border border-[#E2E8F0] rounded-xl transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Breakdown Focus
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-xl transition-colors shadow-xs cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      ) : (
        /* ==================== CALL CENTER INBOX ==================== */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Today */}
            <button
              type="button"
              onClick={() => setCcTab((prev) => (prev === 'today' ? null : 'today'))}
              className={`zzz-chamfer-sm zzz-tactical-press relative text-left p-3.5 border-2 transition-all cursor-pointer overflow-hidden ${
                ccTab === 'today'
                  ? 'bg-[#1E2212] border-[#D8FF00]'
                  : 'bg-[#F8FAFC] dark:bg-[#1B1B23] border-[#E2E8F0] dark:border-[#2F2F3D] hover:border-[#D8FF00]/70'
              }`}
            >
              <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 w-5 h-5 zzz-diagonal-accent-volt opacity-35" />
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                  Today
                </span>
                <div className="zzz-chamfer-sm w-7 h-7 bg-[#F0FDFA] dark:bg-[#23232E] border border-[#E2E8F0] dark:border-[#323240] flex items-center justify-center text-[#EA4A12] dark:text-[#D8FF00]">
                  <Calendar className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F4F4F6] tabular-nums font-mono">
                  {todayCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#9A9AA8]">Reports</span>
              </div>
              <p className="text-[11px] font-mono text-[#64748B] dark:text-[#8E8E9E] mt-0.5">
                {data?.today.date ? formatDate(data.today.date) : '-'}
              </p>
            </button>

            {/* Yesterday */}
            <button
              type="button"
              onClick={() => setCcTab((prev) => (prev === 'yesterday' ? null : 'yesterday'))}
              className={`zzz-chamfer-sm zzz-tactical-press relative text-left p-3.5 border-2 transition-all cursor-pointer overflow-hidden ${
                ccTab === 'yesterday'
                  ? 'bg-[#1E2212] border-[#D8FF00]'
                  : 'bg-[#F8FAFC] dark:bg-[#1B1B23] border-[#E2E8F0] dark:border-[#2F2F3D] hover:border-[#D8FF00]/70'
              }`}
            >
              <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 w-5 h-5 zzz-diagonal-accent-volt opacity-25" />
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                  Yesterday
                </span>
                <div className="zzz-chamfer-sm w-7 h-7 bg-white dark:bg-[#23232E] border border-[#E2E8F0] dark:border-[#323240] flex items-center justify-center text-[#9A9AA8]">
                  <CalendarClock className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F4F4F6] tabular-nums font-mono">
                  {yesterdayCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#9A9AA8]">Reports</span>
              </div>
              <p className="text-[11px] font-mono text-[#64748B] dark:text-[#8E8E9E] mt-0.5">
                {data?.yesterday.date ? formatDate(data.yesterday.date) : '-'}
              </p>
            </button>

            {/* All OPEN */}
            <button
              type="button"
              onClick={() => setCcTab((prev) => (prev === 'open' ? null : 'open'))}
              className={
                isProfessional
                  ? `relative text-left p-3.5 rounded-xl border transition-all cursor-pointer overflow-hidden ${
                      ccTab === 'open'
                        ? 'bg-[#FFFBEB] dark:bg-[#F59E0B]/15 border-[#F59E0B] ring-2 ring-[#F59E0B]/20'
                        : 'bg-[#F8FAFC] dark:bg-[#1E293B]/60 border-[#E2E8F0] dark:border-[#334155] hover:border-[#F59E0B]/70'
                    }`
                  : `zzz-chamfer-sm zzz-tactical-press relative text-left p-3.5 border-2 transition-all cursor-pointer overflow-hidden ${
                      ccTab === 'open'
                        ? 'bg-[#251814] border-[#FF5A1F]'
                        : 'bg-[#F8FAFC] dark:bg-[#1B1B23] border-[#E2E8F0] dark:border-[#FF5A1F]/40 hover:border-[#FF5A1F]'
                    }`
              }
            >
              {!isProfessional && (
                <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 w-5 h-5 zzz-diagonal-accent-orange opacity-45" />
              )}
              <div className="flex items-center justify-between gap-2">
                <span
                  className={
                    isProfessional
                      ? 'text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#FBBF24]'
                      : 'font-display text-[11px] font-black uppercase tracking-wider text-[#FF5A1F]'
                  }
                >
                  All OPEN Status
                </span>
                <div
                  className={
                    isProfessional
                      ? 'w-7 h-7 rounded-lg bg-[#FEF3C7] dark:bg-[#F59E0B]/20 border border-[#FDE68A] dark:border-[#F59E0B]/30 flex items-center justify-center text-[#D97706] dark:text-[#FBBF24]'
                      : 'zzz-chamfer-sm w-7 h-7 bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F]'
                  }
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  className={`text-2xl font-extrabold tabular-nums font-mono ${
                    isProfessional ? 'text-[#D97706] dark:text-[#FBBF24]' : 'text-[#FF5A1F]'
                  }`}
                >
                  {openCount}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">Active / Open</span>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                Total tickets not yet closed
              </p>
            </button>
          </div>

          {ccTab !== null && (
            <div className="space-y-4">
              {ccTab === 'today' && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#0D9488]" />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                        Reports Created Today ({data?.today.date ? formatDate(data.today.date) : '-'})
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] border border-[#E2E8F0]">
                      Total: {todayCount}
                    </span>
                  </div>
                  {renderTicketList(
                    data?.today.tickets || [],
                    'No reports have been created today.'
                  )}
                </section>
              )}

              {ccTab === 'yesterday' && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-[#64748B]" />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                        Reports Created Yesterday ({data?.yesterday.date ? formatDate(data.yesterday.date) : '-'})
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0]">
                      Total: {yesterdayCount}
                    </span>
                  </div>
                  {renderTicketList(
                    data?.yesterday.tickets || [],
                    'No reports were created yesterday.'
                  )}
                </section>
              )}

              {ccTab === 'open' && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-[#3566B3]" />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                        All Reports with OPEN Status
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#EDF3FC] text-[#3566B3] border border-[#C5D8F6] vt-badge-open">
                      Total: {openCount}
                    </span>
                  </div>
                  {renderTicketList(
                    data?.open.tickets || [],
                    'All reports are completed (no OPEN tickets).'
                  )}
                </section>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleGoToOpenReports}
              className={
                isProfessional
                  ? 'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF] bg-[#F0FDFA] dark:bg-[#14B8A6]/15 border border-[#CCFBF1] dark:border-[#14B8A6]/30 hover:bg-[#CCFBF1] dark:hover:bg-[#14B8A6]/25 transition-colors cursor-pointer'
                  : 'zzz-arcade-btn inline-flex items-center gap-1.5 px-4 py-2 font-display text-xs font-black uppercase tracking-wider text-[#0F766E] dark:text-[#D8FF00] bg-[#F0FDFA] dark:bg-[#1E1E26] hover:bg-[#dce8f6] dark:hover:bg-[#272733] transition-colors cursor-pointer'
              }
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Active Reports ({openCount})
            </button>

            <button
              type="button"
              onClick={onClose}
              className={
                isProfessional
                  ? 'px-5 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#042F2E] bg-[#0F172A] hover:bg-[#1E293B] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] transition-colors cursor-pointer'
                  : 'zzz-arcade-btn px-5 py-2 font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] bg-[#FF5A1F] hover:bg-[#FF7340] transition-colors cursor-pointer'
              }
            >
              Close
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
