import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Edit3,
  Clock,
  Calendar,
  Building,
  User,
  History,
  FileCheck2,
  Loader2,
  Wrench,
  ShieldCheck,
  Users,
  Timer,
  Trash2,
  AlertTriangle,
  Power,
  Tag,
  Check
} from 'lucide-react';
import { Ticket, CoordinatorCategory } from '../types/index.js';
import { apiRequest } from '../services/api.js';
import { StatusBadge, ApprovalBadge, CoordinatorCategoryBadge } from '../components/common/Badge.js';
import { CloseTicketModal } from '../components/tickets/CloseTicketModal.js';
import { RejectTicketModal } from '../components/tickets/RejectTicketModal.js';
import { EditTicketModal } from '../components/tickets/EditTicketModal.js';
import { ApproveTicketModal } from '../components/tickets/ApproveTicketModal.js';
import { ReopenTicketModal } from '../components/tickets/ReopenTicketModal.js';
import { useAuth } from '../context/AuthContext.js';
import { formatVendorName, formatDate, formatDateTime } from '../utils/format.js';

interface TicketDetailPageProps {
  ticketId: number;
  onBack: () => void;
  onRefreshBadge: () => void;
}

export const TicketDetailPage: React.FC<TicketDetailPageProps> = ({
  ticketId,
  onBack,
  onRefreshBadge
}) => {
  const { user } = useAuth();
  const isCoordinator = user?.role?.toLowerCase() === 'coordinator';
  const isAdmin = user?.role?.toLowerCase() === 'admin' || isCoordinator;
  const isVendor = user?.role === 'Vendor';

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [categorizeLoading, setCategorizeLoading] = useState<CoordinatorCategory | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionErrorMsg, setActionErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Modals
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [pendingCategoryAction, setPendingCategoryAction] = useState<{
    mode: 'change' | 'uncheck';
    currentCategory: CoordinatorCategory;
    targetCategory: CoordinatorCategory | null;
  } | null>(null);

  const fetchTicket = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data: Ticket }>(`/tickets/${ticketId}`);
      if (res.success && res.data) {
        setTicket(res.data);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load ticket details.');
    } finally {
      setLoading(false);
      onRefreshBadge();
    }
  };

  useEffect(() => {
    fetchTicket();
  }, [ticketId]);

  const handleApprove = async () => {
    if (!ticket) return;
    setActionErrorMsg('');
    setSuccessMsg('');
    setActionLoading(true);
    try {
      const res = await apiRequest<{
        success: boolean;
        message: string;
        data?: {
          approval_status?: 'Approved' | 'Pending Approval';
          approved_by?: string | null;
          approved_at?: string | null;
          coordinator_category?: CoordinatorCategory | null;
          categorized_by?: string | null;
          categorized_at?: string | null;
        };
      }>(`/tickets/${ticket.id}/approve`, {
        method: 'POST'
      });
      if (res.success) {
        setSuccessMsg(`Ticket report ${ticket.ticket_number} successfully Approved.`);
        setTicket((prev) =>
          prev
            ? {
                ...prev,
                approval_status: 'Approved',
                approved_by: res.data?.approved_by ?? (user?.name || 'Admin'),
                approved_at: res.data?.approved_at ?? new Date().toISOString(),
                coordinator_category:
                  res.data?.coordinator_category !== undefined
                    ? res.data.coordinator_category
                    : prev.coordinator_category,
                categorized_by:
                  res.data?.categorized_by !== undefined
                    ? res.data.categorized_by
                    : prev.categorized_by,
                categorized_at:
                  res.data?.categorized_at !== undefined
                    ? res.data.categorized_at
                    : prev.categorized_at
              }
            : null
        );
        onRefreshBadge();
      } else {
        setActionErrorMsg(res.message || 'Failed to approve ticket report.');
      }
    } catch (err: any) {
      setActionErrorMsg(err.message || 'Failed to approve ticket report.');
    } finally {
      setActionLoading(false);
    }
  };

  const executeCategorize = async (category: CoordinatorCategory | null, buttonKey: CoordinatorCategory) => {
    if (!ticket || !isCoordinator) return;
    if (ticket.status !== 'CLOSE' || ticket.approval_status !== 'Approved') return;
    setActionErrorMsg('');
    setSuccessMsg('');
    setCategorizeLoading(buttonKey);
    try {
      const res = await apiRequest<{
        success: boolean;
        message: string;
        data?: {
          coordinator_category: CoordinatorCategory | null;
          categorized_by: string | null;
          categorized_at: string | null;
        };
      }>(`/tickets/${ticket.id}/categorize`, {
        method: 'POST',
        body: JSON.stringify({ coordinator_category: category })
      });
      if (res.success) {
        if (category === null) {
          setSuccessMsg(`Report category for ${ticket.ticket_number} has been unchecked.`);
        } else {
          setSuccessMsg(`Report category for ${ticket.ticket_number} set to ${category}.`);
        }
        setTicket((prev) =>
          prev
            ? {
                ...prev,
                coordinator_category:
                  res.data !== undefined ? res.data.coordinator_category : category,
                categorized_by:
                  res.data !== undefined
                    ? res.data.categorized_by
                    : category
                    ? user?.name || 'Coordinator'
                    : null,
                categorized_at:
                  res.data !== undefined
                    ? res.data.categorized_at
                    : category
                    ? new Date().toISOString()
                    : null
              }
            : null
        );
        onRefreshBadge();
      } else {
        setActionErrorMsg(res.message || 'Failed to update report category.');
      }
    } catch (err: any) {
      setActionErrorMsg(err.message || 'Failed to update report category.');
    } finally {
      setCategorizeLoading(null);
      setPendingCategoryAction(null);
    }
  };

  const handleCategorizeClick = (cat: CoordinatorCategory) => {
    if (!ticket || !isCoordinator) return;
    if (ticket.status !== 'CLOSE' || ticket.approval_status !== 'Approved') return;

    const currentCat = ticket.coordinator_category;
    if (!currentCat) {
      // First-time selection: assign immediately
      executeCategorize(cat, cat);
      return;
    }

    if (currentCat === cat) {
      // Already checked: ask confirmation before unchecking
      setPendingCategoryAction({
        mode: 'uncheck',
        currentCategory: currentCat,
        targetCategory: null
      });
    } else {
      // Changing to another category: ask confirmation before switching
      setPendingCategoryAction({
        mode: 'change',
        currentCategory: currentCat,
        targetCategory: cat
      });
    }
  };

  const handleDeleteTicket = async () => {
    if (!ticket || !isAdmin) return;
    setDeleteLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; message: string }>(`/tickets/${ticket.id}`, {
        method: 'DELETE'
      });
      if (res.success) {
        onRefreshBadge();
        setShowDeleteModal(false);
        onBack();
      } else {
        setActionErrorMsg(res.message || 'Failed to delete report.');
      }
    } catch (err: any) {
      setActionErrorMsg(err.message || 'Failed to delete report.');
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] p-12 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0F766E] mx-auto mb-2" />
        <p className="text-xs text-[#64748B]">Loading ticket details...</p>
      </div>
    );
  }

  if (!ticket || errorMsg) {
    return (
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] p-8 text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-[#C53B49] mx-auto" />
        <p className="text-sm font-semibold text-[#0F172A]">{errorMsg || 'Ticket not found.'}</p>
        <button
          onClick={onBack}
          className="px-4 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-[12px] transition-colors cursor-pointer"
        >
          Return to List
        </button>
      </div>
    );
  }

  const isApproved = ticket.approval_status === 'Approved';

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Top back & actions bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:text-[#0F766E] bg-white border border-[#E2E8F0] rounded-[12px] hover:bg-[#F8FAFC] transition-colors cursor-pointer shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Edit Button (Disabled for Vendor) */}
          {!isVendor && (ticket.status === 'OPEN' || isAdmin) && (
            <button
              onClick={() => setShowEditModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-[12px] transition-colors cursor-pointer shadow-2xs"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Edit Ticket</span>
            </button>
          )}

          {/* Close Action (Disabled for Vendor) */}
          {!isVendor && ticket.status === 'OPEN' && (
            <button
              onClick={() => setShowCloseModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#21834A] hover:bg-[#1B6D3D] rounded-[12px] shadow-sm transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Close This Ticket</span>
            </button>
          )}

          {/* Admin Approval Actions for Closed Tickets */}
          {ticket.status === 'CLOSE' && isAdmin && (
            <>
              {!isApproved ? (
                <button
                  onClick={handleApprove}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#087F8C] hover:bg-[#066873] rounded-[12px] shadow-xs transition-colors cursor-pointer"
                >
                  {actionLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Approving...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Approve Report</span>
                    </>
                  )}
                </button>
              ) : null}

              <button
                onClick={() => setShowRejectModal(true)}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#C53B49] bg-[#FDF0F1] hover:bg-[#F4C5CA]/50 border border-[#F4C5CA] rounded-[12px] transition-colors cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                <span>Reject</span>
              </button>
            </>
          )}

          {/* Admin Delete Report Button */}
          {isAdmin && (
            <button
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#C53B49] bg-[#FDF0F1] hover:bg-[#F4C5CA]/50 border border-[#F4C5CA] rounded-[12px] transition-colors cursor-pointer"
              title="Delete Report (Admin Only)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Report</span>
            </button>
          )}
        </div>
      </div>

      {actionErrorMsg && (
        <div className="p-3 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[14px] text-xs text-[#C53B49] font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#C53B49] shrink-0" />
          <span>{actionErrorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-[#ECF7F0] border border-[#BDE4CC] rounded-[14px] text-xs text-[#21834A] font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#21834A] shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Ticket Card */}
      <div className="bg-white p-6 sm:p-7 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-xs font-bold text-[#64748B] font-mono uppercase tracking-wider">
                TICKET
              </span>
              <StatusBadge status={ticket.status} />

              {ticket.status === 'CLOSE' && (
                <ApprovalBadge status={ticket.approval_status} />
              )}

              {ticket.status === 'CLOSE' && isApproved && (
                <CoordinatorCategoryBadge category={ticket.coordinator_category} showPending />
              )}
            </div>
            <h2 className="text-[22px] font-bold text-[#0F172A] font-mono tracking-tight">
              {ticket.ticket_number}
            </h2>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-[#64748B] block">Incident Timestamp</span>
            <span className="text-xs font-bold font-mono text-[#0F172A]">
              {formatDate(ticket.problem_date)} · {ticket.problem_time || '-'}
            </span>
          </div>
        </div>

        {/* Coordinator Report Category Classification (Available after Admin Approval) */}
        {ticket.status === 'CLOSE' && isApproved && (
          <div className="p-4 rounded-[18px] bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#0F766E]" />
              <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                Report Category
              </h4>
            </div>
            {isCoordinator ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(['Inconvenience', 'Breakdown', 'Eksternal'] as CoordinatorCategory[]).map((cat) => {
                  const catLabel = cat === 'Eksternal' ? 'External' : cat;
                  const isSelected = ticket.coordinator_category === cat;
                  const isSaving = categorizeLoading === cat;
                  const selectedStyles =
                    cat === 'Inconvenience'
                      ? 'bg-[#F29B38] text-white border-[#F29B38] shadow-xs'
                      : cat === 'Breakdown'
                      ? 'bg-[#EB6979] text-white border-[#EB6979] shadow-xs'
                      : 'bg-[#28B5CD] text-white border-[#28B5CD] shadow-xs';
                  const unselectedStyles =
                    cat === 'Inconvenience'
                      ? 'bg-white text-[#B87514] border-[#F3D8A8] hover:bg-[#FDF6E9]'
                      : cat === 'Breakdown'
                      ? 'bg-white text-[#C53B49] border-[#F6C8CE] hover:bg-[#FDF0F2]'
                      : 'bg-white text-[#087F8C] border-[#B5E1E6] hover:bg-[#E8F6F8]';
                  return (
                    <button
                      key={cat}
                      type="button"
                      disabled={categorizeLoading !== null}
                      onClick={() => handleCategorizeClick(cat)}
                      title={
                        isSelected
                          ? `Click to uncheck ${catLabel}`
                          : ticket.coordinator_category
                          ? `Click to change category to ${catLabel}`
                          : `Select ${catLabel}`
                      }
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-[12px] border text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                        isSelected ? selectedStyles : unselectedStyles
                      }`}
                    >
                      {isSaving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : isSelected ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                      ) : (
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{catLabel}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CoordinatorCategoryBadge category={ticket.coordinator_category} showPending />
              </div>
            )}

            {ticket.categorized_by && (
              <div className="text-[11px] text-[#64748B] pt-1 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Categorized by <strong className="text-[#0F172A]">{ticket.categorized_by}</strong>
                </span>
                {ticket.categorized_at && (
                  <span className="font-mono">{formatDateTime(ticket.categorized_at)}</span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Status & Action History Section */}
        <div className="p-4 rounded-[18px] bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#0F766E]" />
            <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
              Status & Action History
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-white rounded-[14px] border border-[#E2E8F0] space-y-0.5">
              <span className="text-[10px] font-bold text-[#3566B3] uppercase tracking-wider block">
                Open By
              </span>
              <span className="font-bold text-[#0F172A] block">{ticket.reporter_name || ticket.created_by_name || '-'}</span>
              <span className="text-[10px] text-[#64748B] font-mono block">{formatDateTime(ticket.created_at)}</span>
            </div>
            <div className="p-3 bg-white rounded-[14px] border border-[#E2E8F0] space-y-0.5">
              <span className="text-[10px] font-bold text-[#21834A] uppercase tracking-wider block">
                Closed By
              </span>
              <span className="font-bold text-[#0F172A] block">{ticket.closed_by || '-'}</span>
              <span className="text-[10px] text-[#64748B] font-mono block">
                {ticket.close_date ? `${formatDate(ticket.close_date)} ${ticket.close_time || ''}` : '-'}
              </span>
            </div>
            <div className="p-3 bg-white rounded-[14px] border border-[#E2E8F0] space-y-0.5">
              <span className="text-[10px] font-bold text-[#087F8C] uppercase tracking-wider block">
                Approved By
              </span>
              <span className="font-bold text-[#0F172A] block">{ticket.approved_by || '-'}</span>
              <span className="text-[10px] text-[#64748B] font-mono block">
                {ticket.approved_at ? formatDateTime(ticket.approved_at) : '-'}
              </span>
            </div>
            <div className="p-3 bg-white rounded-[14px] border border-[#E2E8F0] space-y-0.5">
              <span className="text-[10px] font-bold text-[#C53B49] uppercase tracking-wider block">
                Rejected By
              </span>
              <span className="font-bold text-[#0F172A] block">{ticket.rejected_by || '-'}</span>
              <span className="text-[10px] text-[#C53B49] block truncate" title={ticket.rejection_reason || ''}>
                {ticket.rejection_reason ? `Reason: ${ticket.rejection_reason}` : (ticket.rejected_at ? formatDateTime(ticket.rejected_at) : '-')}
              </span>
            </div>
          </div>
        </div>

        {/* Specifications Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 p-4 rounded-[18px] bg-[#F8FAFC] border border-[#E2E8F0]">
          <div>
            <span className="text-[11px] text-[#64748B] block uppercase tracking-wider font-semibold">Unit Type</span>
            <span className="text-xs font-bold text-[#0F172A]">{ticket.unit_type}</span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B] block uppercase tracking-wider font-semibold">Vendor</span>
            <span className="text-xs font-bold text-[#0F172A]">{formatVendorName(ticket.vendor_name)}</span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B] block uppercase tracking-wider font-semibold">Unit Name</span>
            <span className="text-xs font-bold text-[#0F172A] font-mono">
              {ticket.unit_name}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B] block uppercase tracking-wider font-semibold">Reporter Name</span>
            <span className="text-xs font-bold text-[#0F172A]">{ticket.reporter_name}</span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B] block uppercase tracking-wider font-semibold">Last Preventive Maintenance</span>
            <span className="text-xs font-bold text-[#0F172A] font-mono">
              {ticket.last_pm_date ? formatDate(ticket.last_pm_date) : '-'}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B] block uppercase tracking-wider font-semibold">Created Timestamp</span>
            <span className="text-xs font-medium text-[#0F172A] font-mono">
              {formatDateTime(ticket.created_at)}
            </span>
          </div>
          {ticket.status === 'CLOSE' && (
            <div>
              <span className="text-[11px] text-[#64748B] block uppercase tracking-wider font-semibold">Closed By</span>
              <span className="text-xs font-bold text-[#21834A]">
                {ticket.closed_by || '-'} ({formatDate(ticket.close_date)})
              </span>
            </div>
          )}
        </div>

        {/* Findings Section */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-[#334155] uppercase tracking-wider">
            Reported Finding Description
          </h4>
          <div className="p-4 bg-white rounded-[16px] border border-[#E2E8F0] text-xs font-medium text-[#1E293B] leading-relaxed">
            {ticket.problem_detail_text || ticket.finding_category || '-'}
          </div>

          {ticket.additional_finding && (
            <div className="mt-2 text-xs text-[#64748B] bg-[#F8FAFC] p-3 rounded-[12px] border border-[#E2E8F0]">
              <strong className="text-[#0F172A]">Additional Remarks:</strong> {ticket.additional_finding}
            </div>
          )}
        </div>

        {/* Entrapment Details (if any) */}
        {ticket.is_entrapment ? (
          <div className="p-3.5 bg-[#FDF6E9] border border-[#F3D8A8] rounded-[16px] text-xs space-y-1">
            <div className="font-bold text-[#B87514] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#B87514]" />
              <span>Passenger Entrapment Recorded</span>
            </div>
            <div className="text-[#1E293B]">
              Trapped Passengers: <strong className="text-[#0F172A]">{ticket.entrapment_passenger_count || '-'}</strong> · Duration: <strong className="text-[#0F172A]">{ticket.entrapment_duration || '-'}</strong>
            </div>
          </div>
        ) : null}

        {/* Escalator Operational Status (if recorded) */}
        {ticket.unit_type === 'Eskalator' &&
          (ticket.is_escalator_shutdown === 1 ||
            ticket.is_escalator_shutdown === 0 ||
            ticket.is_escalator_shutdown === true ||
            ticket.is_escalator_shutdown === false) && (
            <div
              className={`p-3.5 rounded-[16px] border text-xs flex flex-wrap items-center justify-between gap-2 ${
                ticket.is_escalator_shutdown === 1 || ticket.is_escalator_shutdown === true
                  ? 'bg-[#FDF0F1] border-[#F4C5CA]'
                  : 'bg-[#ECF7F0] border-[#BDE4CC]'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-[#0F172A]">
                <Power
                  className={`w-4 h-4 ${
                    ticket.is_escalator_shutdown === 1 || ticket.is_escalator_shutdown === true
                      ? 'text-[#C53B49]'
                      : 'text-[#21834A]'
                  }`}
                />
                <span>Is the escalator turned off during operating hours?</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-[8px] font-bold text-xs border ${
                  ticket.is_escalator_shutdown === 1 || ticket.is_escalator_shutdown === true
                    ? 'bg-[#C53B49] text-white border-[#C53B49]'
                    : 'bg-[#21834A] text-white border-[#21834A]'
                }`}
              >
                {ticket.is_escalator_shutdown === 1 || ticket.is_escalator_shutdown === true ? 'Yes' : 'No'}
              </span>
            </div>
          )}

        {/* Work Progress Resolution (if CLOSE) */}
        {ticket.status === 'CLOSE' && (
          <div className="p-4 rounded-[18px] bg-[#ECF7F0] border border-[#BDE4CC] space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#21834A]" />
              <h4 className="text-xs font-bold text-[#21834A] uppercase tracking-wider">
                Resolution & Closure Information
              </h4>
            </div>
            <div className="text-xs text-[#1E293B] leading-relaxed">
              <strong className="text-[#0F172A]">Progress:</strong> {ticket.progress || '-'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-[#BDE4CC]">
              <div>
                <span className="text-[#64748B] block text-[11px]">Component:</span>
                <span className="font-bold text-[#0F172A]">{ticket.component || 'N/A'}</span>
              </div>
              <div>
                <span className="text-[#64748B] block text-[11px]">Error Code:</span>
                <span className="font-bold font-mono text-[#0F172A]">{ticket.error_code || 'N/A'}</span>
              </div>
              <div>
                <span className="text-[#64748B] block text-[11px]">Resolution Time:</span>
                <span className="font-bold font-mono text-[#0F172A]">{ticket.close_time || '-'}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Report Category Change / Uncheck Confirmation Modal */}
      {pendingCategoryAction && (
        <div className="vt-modal-stage vt-modal-backdrop fixed inset-0 z-50 bg-[#0B1117]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="vt-modal-pop bg-white rounded-[24px] border border-[#E2E8F0] shadow-xl max-w-md w-full p-6 space-y-4">
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto ${
                pendingCategoryAction.mode === 'uncheck'
                  ? 'bg-[#FDF6E9] text-[#B87514]'
                  : 'bg-[#F0FDFA] text-[#0F766E]'
              }`}
            >
              <Tag className="w-6 h-6 stroke-[2]" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-[18px] font-bold text-[#0F172A]">
                {pendingCategoryAction.mode === 'uncheck'
                  ? 'Uncheck Report Category?'
                  : 'Change Report Category?'}
              </h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                {pendingCategoryAction.mode === 'uncheck' ? (
                  <>
                    Are you sure you want to uncheck the{' '}
                    <strong className="text-[#0F172A]">
                      {pendingCategoryAction.currentCategory === 'Eksternal'
                        ? 'External'
                        : pendingCategoryAction.currentCategory}
                    </strong>{' '}
                    category for ticket <strong className="text-[#0F172A]">{ticket.ticket_number}</strong>?
                    This ticket will be marked as uncategorized.
                  </>
                ) : (
                  <>
                    Are you sure you want to change the report category for ticket{' '}
                    <strong className="text-[#0F172A]">{ticket.ticket_number}</strong> from{' '}
                    <strong className="text-[#0F172A]">
                      {pendingCategoryAction.currentCategory === 'Eksternal'
                        ? 'External'
                        : pendingCategoryAction.currentCategory}
                    </strong>{' '}
                    to{' '}
                    <strong className="text-[#0F172A]">
                      {pendingCategoryAction.targetCategory === 'Eksternal'
                        ? 'External'
                        : pendingCategoryAction.targetCategory}
                    </strong>
                    ?
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setPendingCategoryAction(null)}
                disabled={categorizeLoading !== null}
                className="px-4 py-2 text-xs font-semibold text-[#334155] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-[12px] transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  executeCategorize(
                    pendingCategoryAction.targetCategory,
                    pendingCategoryAction.targetCategory || pendingCategoryAction.currentCategory
                  )
                }
                disabled={categorizeLoading !== null}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white rounded-[12px] transition-colors cursor-pointer disabled:opacity-50 ${
                  pendingCategoryAction.mode === 'uncheck'
                    ? 'bg-[#B87514] hover:bg-[#99600F]'
                    : 'bg-[#0F766E] hover:bg-[#115E59]'
                }`}
              >
                {categorizeLoading !== null ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>
                      {pendingCategoryAction.mode === 'uncheck'
                        ? 'Yes, Uncheck Category'
                        : 'Yes, Change Category'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="vt-modal-stage vt-modal-backdrop fixed inset-0 z-50 bg-[#0B1117]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="vt-modal-pop bg-white rounded-[24px] border border-[#E2E8F0] shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#FDF0F1] text-[#C53B49] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 stroke-[2]" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-[18px] font-bold text-[#0F172A]">
                Delete Maintenance Report?
              </h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                You are about to permanently delete ticket <strong className="text-[#0F172A]">{ticket.ticket_number}</strong>.
                This action is permanent and cannot be undone. All associated history records will be removed.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleteLoading}
                className="px-4 py-2 text-xs font-semibold text-[#334155] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-[12px] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteTicket}
                disabled={deleteLoading}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#C53B49] hover:bg-[#A62E3B] rounded-[12px] transition-colors cursor-pointer disabled:opacity-50"
              >
                {deleteLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Confirm Permanent Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Other Modals */}
      {showCloseModal && (
        <CloseTicketModal
          ticket={ticket}
          onClose={() => setShowCloseModal(false)}
          onSuccess={() => {
            setShowCloseModal(false);
            fetchTicket();
            onRefreshBadge();
          }}
        />
      )}

      {showRejectModal && (
        <RejectTicketModal
          ticket={ticket}
          onClose={() => setShowRejectModal(false)}
          onSuccess={() => {
            setShowRejectModal(false);
            fetchTicket();
            onRefreshBadge();
          }}
        />
      )}

      {showEditModal && (
        <EditTicketModal
          ticket={ticket}
          onClose={() => setShowEditModal(false)}
          onSuccess={() => {
            setShowEditModal(false);
            fetchTicket();
            onRefreshBadge();
          }}
        />
      )}

      {showReopenModal && (
        <ReopenTicketModal
          ticket={ticket}
          onClose={() => setShowReopenModal(false)}
          onSuccess={() => {
            setShowReopenModal(false);
            fetchTicket();
            onRefreshBadge();
          }}
        />
      )}
    </div>
  );
};
