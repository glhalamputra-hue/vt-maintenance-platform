import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
  XCircle
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { PmReport } from '../types/index.js';
import { formatDate, formatVendorName } from '../utils/format.js';
import {
  copyTextToClipboard,
  getVendorShortLabel,
  isReplacementAction
} from '../constants/pmCatalog.js';
import {
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSticker
} from '../components/common/ZzzChrome.js';

interface PmDetailPageProps {
  reportId: number;
  onBack: () => void;
  onEdit: (reportId: number) => void;
  onOpenPartReport: (partReportId: number) => void;
  onRefreshBadge: () => void;
}

export const PmDetailPage: React.FC<PmDetailPageProps> = ({
  reportId,
  onBack,
  onEdit,
  onOpenPartReport,
  onRefreshBadge
}) => {
  const { user } = useAuth();
  const [report, setReport] = useState<PmReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Approval & Delete actions
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isPrivileged = user?.role === 'Admin' || user?.role === 'Coordinator';

  const fetchDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ success: boolean; data: PmReport }>(`/pm/${reportId}`);
      if (res.success && res.data) {
        setReport(res.data);
      } else {
        setError('PM report not found.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load PM report details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [reportId]);

  const handleCopy = async () => {
    if (!report?.whatsapp_text) return;
    const ok = await copyTextToClipboard(report.whatsapp_text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleApprove = async () => {
    if (!report) return;
    setActionLoading(true);
    setActionError('');
    setActionMessage('');
    try {
      const res = await apiRequest<{
        success: boolean;
        synced_part_replacement_id?: number | null;
        message?: string;
      }>(`/pm/${report.id}/approve`, { method: 'POST' });
      if (res.success) {
        setActionMessage(
          res.synced_part_replacement_id
            ? 'PM report approved and part replacements successfully synced to Part Report.'
            : res.message || 'PM report approved successfully.'
        );
        setShowRejectBox(false);
        await fetchDetail();
        onRefreshBadge();
      } else {
        setActionError(res.message || 'Failed to approve PM report.');
      }
    } catch (err: any) {
      setActionError(err?.message || 'Failed to approve PM report.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!report) return;
    if (!rejectReason.trim()) {
      setActionError('Rejection reason is required.');
      return;
    }
    setActionLoading(true);
    setActionError('');
    setActionMessage('');
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/pm/${report.id}/reject`,
        {
          method: 'POST',
          body: JSON.stringify({ rejection_reason: rejectReason.trim() })
        }
      );
      if (res.success) {
        setActionMessage('PM report has been rejected.');
        setShowRejectBox(false);
        setRejectReason('');
        await fetchDetail();
        onRefreshBadge();
      } else {
        setActionError(res.message || 'Failed to reject PM report.');
      }
    } catch (err: any) {
      setActionError(err?.message || 'Failed to reject PM report.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!report) return;
    setActionLoading(true);
    setActionError('');
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(`/pm/${report.id}`, {
        method: 'DELETE'
      });
      if (res.success) {
        onRefreshBadge();
        onBack();
      } else {
        setActionError(res.message || 'Failed to delete PM report.');
      }
    } catch (err: any) {
      setActionError(err?.message || 'Failed to delete PM report.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#D8FF00] animate-spin" />
        <p className="text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">
          Loading PM report details...
        </p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="bg-white dark:bg-[#16161B] border-2 border-[#FF5A1F] p-8 text-center space-y-3 shadow-[4px_4px_0px_#000000]">
        <AlertCircle className="w-8 h-8 text-[#FF5A1F] mx-auto" />
        <p className="text-sm font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
          {error || 'Report not found.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-4 py-2 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      </div>
    );
  }

  const isCreator = Number(report.created_by_user_id) === Number(user?.id);
  const canEdit =
    user?.role !== 'Vendor' &&
    (isPrivileged || (isCreator && report.approval_status !== 'Approved'));
  const canDelete = isPrivileged || (isCreator && report.approval_status !== 'Approved');
  const replacementActivities = (report.activities || []).filter((a) => a.is_replacement);

  const statusBadgeClass =
    report.approval_status === 'Approved'
      ? 'bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border-[#22C55E]'
      : report.approval_status === 'Rejected'
      ? 'bg-[#F43F5E]/15 text-[#BE123C] dark:text-[#FB7185] border-[#F43F5E]'
      : 'bg-[#FF5A1F]/15 text-[#C2410C] dark:text-[#FF7849] border-[#FF5A1F]';

  return (
    <div className="space-y-6 pb-10">
      {/* ==================== TOP ACTION BAR ==================== */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/90"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#2F2F3D]">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                className="p-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] hover:bg-[#D8FF00] hover:text-[#0E0E11] text-[#0E0E11] dark:text-[#F4F4F6] cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <ZzzHazardBar tone="volt" className="w-6 h-3 hidden sm:inline-block" />
                  <h1 className="text-lg sm:text-xl font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6]">
                    {report.report_number}
                  </h1>
                  <span
                    className={`zzz-chamfer-sm text-[10px] font-display font-black uppercase tracking-wider px-2.5 py-0.5 border ${statusBadgeClass}`}
                  >
                    {report.approval_status}
                  </span>
                </div>
                <p className="text-xs font-mono text-[#52525E] dark:text-[#9A9AA8] mt-0.5">
                  {report.unit_name} ({formatVendorName(report.vendor_name)}) ·{' '}
                  {report.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'} · {report.area || '-'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(report.id)}
                  className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3.5 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] hover:border-[#D8FF00] hover:bg-[#D8FF00] hover:text-[#0E0E11] text-xs font-display font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6] cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
              {canDelete && !confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3.5 py-2 border-2 border-[#F43F5E] bg-[#F43F5E]/10 hover:bg-[#F43F5E] text-xs font-display font-black uppercase tracking-wider text-[#BE123C] dark:text-[#FB7185] hover:text-white cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
              {confirmDelete && (
                <div className="flex items-center gap-1.5 bg-[#F43F5E]/15 border-2 border-[#F43F5E] px-3 py-1.5">
                  <span className="text-xs font-mono font-bold text-[#BE123C] dark:text-[#FB7185]">
                    Confirm delete?
                  </span>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleDelete}
                    className="px-2.5 py-1 bg-[#F43F5E] hover:bg-[#E11D48] text-white text-xs font-display font-black uppercase cursor-pointer"
                  >
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 text-xs font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#F4F4F6] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Banners */}
      {actionMessage && (
        <div className="zzz-chamfer-sm bg-[#22C55E]/15 border-2 border-[#22C55E] px-4 py-3 text-xs font-mono font-bold text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2 shadow-[3px_3px_0px_#000000]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}
      {actionError && (
        <div className="zzz-chamfer-sm bg-[#F43F5E]/15 border-2 border-[#F43F5E] px-4 py-3 text-xs font-mono font-bold text-[#BE123C] dark:text-[#FB7185] flex items-center gap-2 shadow-[3px_3px_0px_#000000]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Admin/Coordinator Approval Panel */}
      {isPrivileged && report.approval_status === 'Pending Approval' && (
        <div className="bg-[#FF5A1F]/10 dark:bg-[#1E1816] border-2 border-[#FF5A1F] shadow-[4px_4px_0px_#000000] p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-[#FF5A1F] text-[#0E0E11] border-2 border-[#0E0E11] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6]">
                    Pending Admin / Coordinator Approval
                  </h3>
                  <ZzzSticker label="ACTION REQ" tone="orange" tilt="left" />
                </div>
                <p className="text-xs text-[#52525E] dark:text-[#9A9AA8] mt-0.5">
                  {replacementActivities.length > 0
                    ? `This report includes ${replacementActivities.length} part replacement(s) that will automatically sync to the Part Report module once approved.`
                    : 'Review the PM details below and choose Approve or Reject.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setShowRejectBox((v) => !v)}
                className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3.5 py-2 border-2 border-[#F43F5E] bg-white dark:bg-[#16161B] hover:bg-[#F43F5E] text-[#BE123C] dark:text-[#FB7185] hover:text-white text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleApprove}
                className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-4 py-2 bg-[#22C55E] hover:bg-[#4ADE80] text-[#0E0E11] border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
              >
                {actionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Approve PM
              </button>
            </div>
          </div>

          {showRejectBox && (
            <div className="pt-3 border-t-2 border-dashed border-[#FF5A1F]/50 space-y-2">
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter reason for rejecting this PM report..."
                className="w-full px-3 py-2 border-2 border-[#F43F5E] bg-white dark:bg-[#14141A] text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectBox(false)}
                  className="px-3 py-1.5 text-xs font-display font-bold uppercase text-[#52525E] dark:text-[#9A9AA8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleReject}
                  className="zzz-chamfer-sm px-4 py-1.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white border-2 border-[#0E0E11] text-xs font-display font-black uppercase cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rejection Notice */}
      {report.approval_status === 'Rejected' && (
        <div className="bg-[#F43F5E]/15 border-2 border-[#F43F5E] p-4 flex items-start gap-3 shadow-[4px_4px_0px_#000000]">
          <XCircle className="w-5 h-5 text-[#F43F5E] shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <div className="font-display font-black uppercase tracking-wider text-[#BE123C] dark:text-[#FB7185]">
              Rejected by {report.rejected_by || 'Coordinator'}
            </div>
            <p className="text-[#0E0E11] dark:text-[#F4F4F6]">
              {report.rejection_reason || 'No reason provided.'}
            </p>
          </div>
        </div>
      )}

      {/* ==================== MAIN CONTENT GRID ==================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Details Column */}
        <div className="xl:col-span-7 space-y-5">
          {/* General Info */}
          <ZzzFolderPanel
            tabLabel="PM INFORMATION"
            tabAccent="volt"
            barcode="PM-DTL-01"
            halftone
            bodyClassName="p-4 sm:p-5 space-y-4"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  PM Date
                </div>
                <div className="font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] mt-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#FF5A1F]" />
                  {formatDate(report.pm_date)}
                </div>
              </div>
              <div>
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Unit &amp; Area
                </div>
                <div className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] mt-1">
                  {report.unit_name}
                </div>
                <div className="text-[11px] text-[#52525E] dark:text-[#9A9AA8]">
                  {report.area || '-'}
                </div>
              </div>
              <div>
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  PM Type
                </div>
                <div className="font-mono font-black text-[#0284C7] dark:text-[#38BDF8] mt-1">
                  Type {report.pm_type} ({report.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'})
                </div>
              </div>
              <div>
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Time &amp; Duration
                </div>
                <div className="font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6] mt-1 flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#22C55E]" />
                  {report.start_time}-{report.end_time} WIB
                </div>
                <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                  {report.duration_minutes} min
                  {report.is_overnight === 1 ? ' (overnight)' : ''}
                </div>
              </div>
              <div>
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Vendor
                </div>
                <div className="font-bold text-[#0E0E11] dark:text-[#F4F4F6] mt-1">
                  {formatVendorName(report.vendor_name)}
                </div>
              </div>
              <div>
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Created By
                </div>
                <div className="font-bold text-[#0E0E11] dark:text-[#F4F4F6] mt-1">
                  {report.created_by_name || '-'}
                </div>
                {report.approved_by && (
                  <div className="text-[11px] font-mono font-bold text-[#15803D] dark:text-[#22C55E]">
                    Approved: {report.approved_by}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t-2 border-dashed border-[#D4D4CC] dark:border-[#2F2F3D] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-[#F5F5F0] dark:bg-[#1C1C24] border-2 border-[#D4D4CC] dark:border-[#2F2F3D] p-3">
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#D8FF00] flex items-center gap-1.5 mb-1">
                  <Users className="w-3.5 h-3.5" />
                  GI Technicians
                </div>
                <div className="font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                  {[report.pic_gi_1, report.pic_gi_2].filter(Boolean).join(', ') || '-'}
                </div>
              </div>
              <div className="bg-[#F5F5F0] dark:bg-[#1C1C24] border-2 border-[#D4D4CC] dark:border-[#2F2F3D] p-3">
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#38BDF8] flex items-center gap-1.5 mb-1">
                  <Users className="w-3.5 h-3.5" />
                  {getVendorShortLabel(report.vendor_name)} Technicians
                </div>
                <div className="font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                  {(report.vendor_technicians || []).join(', ') || '-'}
                </div>
              </div>
            </div>
          </ZzzFolderPanel>

          {/* Checklist & Component Activities */}
          <ZzzFolderPanel
            tabLabel="ACTIVITIES & CHECKLIST"
            tabAccent="volt"
            barcode="PM-DTL-02"
            bodyClassName="p-4 sm:p-5 space-y-4"
          >
            {(report.checklist_items || []).length > 0 && (
              <div className="space-y-2">
                <div className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Documentation &amp; Operational Test
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {report.checklist_items.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2 text-xs font-medium text-[#0E0E11] dark:text-[#F4F4F6] bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D] px-3 py-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(report.activities || []).length > 0 && (
              <div className="space-y-2">
                <div className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Component Activities ({report.activities.length})
                </div>
                <div className="divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D] border-2 border-[#1C1C22] dark:border-[#2F2F3D] overflow-hidden">
                  {report.activities.map((act, idx) => (
                    <div
                      key={act.id || idx}
                      className="p-3 bg-white dark:bg-[#14141A] flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5 text-xs">
                        <div className="font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                          {act.component_name}
                        </div>
                        <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                          {act.locations.length ? act.locations.join(' · ') : 'Unspecified location'}
                        </div>
                        <div className="text-[#0E0E11] dark:text-[#D4D4D8]">
                          {act.activities
                            .map((a) =>
                              isReplacementAction(a)
                                ? `${a} (${act.quantity} ${act.uom || 'pcs'})`
                                : a
                            )
                            .join(' · ')}
                        </div>
                      </div>
                      {act.is_replacement && (
                        <span className="zzz-chamfer-sm text-[10px] font-display font-black uppercase tracking-wider px-2 py-0.5 bg-[#38BDF8]/15 text-[#0369A1] dark:text-[#38BDF8] border border-[#38BDF8] shrink-0">
                          Replacement
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ZzzFolderPanel>

          {/* Replaced Parts & Auto-Sync Link */}
          {replacementActivities.length > 0 && (
            <ZzzFolderPanel
              tabLabel="PART REPLACEMENTS SYNC"
              tabAccent="mint"
              barcode="PM-SYNC"
              sticker={{ label: `${replacementActivities.length} PARTS`, tone: 'mint' }}
              bodyClassName="p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6] flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#22C55E]" />
                  Synced Component Replacements
                </h2>
                {report.linked_part_replacement_id ? (
                  <button
                    type="button"
                    onClick={() => onOpenPartReport(report.linked_part_replacement_id!)}
                    className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] border-2 border-[#0E0E11] text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Part Report {report.linked_part_report_number || ''}
                  </button>
                ) : (
                  <span className="text-[11px] font-mono font-bold text-[#C2410C] dark:text-[#FF5A1F]">
                    Will sync automatically once PM is Approved
                  </span>
                )}
              </div>
              <div className="space-y-1.5 text-xs">
                {replacementActivities.map((act, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D] px-3 py-2"
                  >
                    <div>
                      <span className="font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                        {act.component_name}
                      </span>
                      {act.locations.length > 0 && (
                        <span className="text-[#52525E] dark:text-[#9A9AA8]">
                          {' '}
                          — {act.locations.join(' & ')}
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-black text-[#15803D] dark:text-[#22C55E] tabular-nums">
                      {act.quantity} {act.uom || 'pcs'}
                    </span>
                  </div>
                ))}
              </div>
            </ZzzFolderPanel>
          )}

          {/* Findings, Outstanding & Note */}
          <ZzzFolderPanel
            tabLabel="FINDINGS & NOTES"
            tabAccent="orange"
            barcode="PM-DTL-03"
            bodyClassName="p-4 sm:p-5 space-y-4"
          >
            <div className="space-y-2 text-xs">
              <div className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                PM Findings
              </div>
              {report.finding_status === 'yes' && report.findings.length > 0 ? (
                <div className="space-y-2">
                  {report.findings.map((f, idx) => (
                    <div
                      key={f.id || idx}
                      className="flex items-start gap-2 bg-[#FF5A1F]/10 border-l-4 border-[#FF5A1F] px-3 py-2.5"
                    >
                      <AlertTriangle className="w-4 h-4 text-[#FF5A1F] shrink-0 mt-0.5" />
                      <div className="text-[#0E0E11] dark:text-[#F4F4F6]">
                        <span className="font-bold">{f.issue_condition}</span> on{' '}
                        <span className="font-semibold">{f.component_name}</span>
                        {f.location ? (
                          <span className="text-[#52525E] dark:text-[#9A9AA8]"> ({f.location})</span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">
                  {report.finding_status === 'unknown'
                    ? 'Not yet known'
                    : 'No findings (N/A)'}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t-2 border-dashed border-[#D4D4CC] dark:border-[#2F2F3D] text-xs">
              <div className="bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D] p-3">
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] mb-1">
                  Outstanding
                </div>
                <p className="whitespace-pre-wrap text-[#0E0E11] dark:text-[#F4F4F6]">
                  {report.outstanding || '-'}
                </p>
              </div>
              <div className="bg-[#F5F5F0] dark:bg-[#1C1C24] border border-[#D4D4CC] dark:border-[#2F2F3D] p-3">
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] mb-1">
                  Note
                </div>
                <p className="whitespace-pre-wrap text-[#0E0E11] dark:text-[#F4F4F6]">
                  {report.note || '-'}
                </p>
              </div>
            </div>
          </ZzzFolderPanel>
        </div>

        {/* Right Sticky Column: WhatsApp Format Preview */}
        <aside className="xl:col-span-5 xl:sticky xl:top-20">
          <ZzzFolderPanel
            tabLabel="WHATSAPP FORMAT"
            tabAccent="dark"
            barcode="WA-SYNC"
            scanlines
            rightSlot={
              <button
                type="button"
                onClick={handleCopy}
                className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3 py-1 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] border-2 border-[#0E0E11] text-[11px] font-display font-black uppercase tracking-wider transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy WA'}
              </button>
            }
            bodyClassName="p-4 sm:p-5"
          >
            <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mb-3">
              Copy ready-to-send report for WhatsApp operations group
            </p>
            <pre className="font-sans whitespace-pre-wrap break-words text-[13px] leading-relaxed bg-[#F5F5F0] dark:bg-[#121217] border-2 border-[#1C1C22] dark:border-[#2F2F3D] p-4 max-h-[65vh] overflow-y-auto text-[#0E0E11] dark:text-[#F4F4F6]">
              {report.whatsapp_text || '-'}
            </pre>
          </ZzzFolderPanel>
        </aside>
      </div>
    </div>
  );
};
