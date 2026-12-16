import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Wrench,
  ExternalLink,
  Edit2,
  Trash2,
  Calendar,
  Building2,
  User,
  FileText,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { PartReplacement } from '../types/index.js';
import { Modal } from '../components/common/Modal.js';
import { formatDate, formatDateTime, formatVendorName } from '../utils/format.js';

interface PartReplacementDetailPageProps {
  reportId: number;
  onBack: () => void;
  onEdit: (reportId: number) => void;
  onOpenCallCenterTicket: (ticketId: number) => void;
  onRefreshBadge: () => void;
}

const formatUnitTypeLabel = (type?: string | null) =>
  type === 'Eskalator' ? 'Escalator' : type || '';

const formatSourceLabel = (source?: string | null) =>
  source === 'Temuan' || source === 'Finding' || source === 'Breakdown'
    ? 'Finding/Corrective Maintenance'
    : source || '';

export const PartReplacementDetailPage: React.FC<PartReplacementDetailPageProps> = ({
  reportId,
  onBack,
  onEdit,
  onOpenCallCenterTicket,
  onRefreshBadge
}) => {
  const { user } = useAuth();
  const [report, setReport] = useState<PartReplacement | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiRequest<{ success: boolean; data: PartReplacement }>(
        `/part-replacements/${reportId}`
      );
      if (res.success && res.data) {
        setReport(res.data);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load part replacement report details.');
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleDelete = async () => {
    if (!report) return;
    setActionBusy(true);
    setErrorMsg('');
    try {
      await apiRequest(`/part-replacements/${report.id}`, { method: 'DELETE' });
      setShowDeleteModal(false);
      onRefreshBadge();
      onBack();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete report.');
      setActionBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-[20px] border border-[#E2E8F0] p-14 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#0F766E] animate-spin" />
        <p className="text-xs text-[#64748B]">Loading part replacement report details...</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="bg-white rounded-[20px] border border-[#E2E8F0] p-8 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-[#C53B49] mx-auto" />
        <p className="text-sm font-bold text-[#0F172A]">{errorMsg || 'Report not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] cursor-pointer"
        >
          Back
        </button>
      </div>
    );
  }

  const isFromCallCenter = Boolean(report.source_ticket_id);
  const canEdit = !isFromCallCenter && user?.role !== 'Vendor';
  const canDelete = !isFromCallCenter && (user?.role === 'Admin' || user?.role === 'Coordinator');

  const totalPcs = (report.items || [])
    .filter((i) => i.unit === 'PCS')
    .reduce((sum, i) => sum + Number(i.quantity || 0), 0);
  const totalSet = (report.items || [])
    .filter((i) => i.unit === 'SET')
    .reduce((sum, i) => sum + Number(i.quantity || 0), 0);

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-[10px] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to List</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(report.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] shadow-xs transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#C53B49] bg-white hover:bg-[#FDF0F1] border border-[#F4C5CA] rounded-[10px] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[12px] text-xs text-[#C53B49] font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Call Center Synced Banner */}
      {isFromCallCenter && (
        <div className="p-4 bg-[#EDF3FC] border border-[#C5D8F6] rounded-[16px] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-[#0F172A]">
              Automatically Synced from Call Center Module
            </div>
            <p className="text-[11px] text-[#1E293B]">
              This part replacement record originates from Call Center ticket{' '}
              <strong className="font-mono text-[#3566B3]">{report.source_ticket_number || report.report_number}</strong>{' '}
              (CLOSED &amp; Approved). Any edits should be made directly in the Call Center ticket.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCallCenterTicket(report.source_ticket_id!)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Call Center Ticket</span>
          </button>
        </div>
      )}

      {/* Main Detail Card */}
      <div className="bg-white rounded-[20px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[#EDF3FC] text-[#0F766E] flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-extrabold font-mono text-[#0F172A]">
                  {report.report_number}
                </h2>
                <span className="vt-badge-open text-xs font-semibold px-2.5 py-0.5 rounded-[6px] bg-[#EDF3FC] text-[#3566B3] border border-[#C5D8F6]">
                  {formatSourceLabel(report.source_category)}
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                Created on {formatDateTime(report.created_at)}
                {report.created_by_name ? ` by ${report.created_by_name}` : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs">
          <div>
            <div className="text-[11px] font-semibold text-[#64748B] flex items-center gap-1 mb-1">
              <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Replacement Date</span>
            </div>
            <div className="font-mono font-bold text-[#0F172A] text-sm tabular-nums">
              {formatDate(report.replacement_date)}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#64748B] flex items-center gap-1 mb-1">
              <Building2 className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Unit &amp; Area</span>
            </div>
            <div className="font-mono font-bold text-[#0F172A] text-sm">
              {report.unit_name}
            </div>
            <div className="text-[11px] text-[#64748B]">
              {formatUnitTypeLabel(report.unit_type)} {report.unit_area ? `· ${report.unit_area}` : ''}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#64748B] mb-1">Vendor</div>
            <div className="font-bold text-[#0F172A] text-sm">
              {formatVendorName(report.vendor_name)}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#64748B] flex items-center gap-1 mb-1">
              <User className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Technician</span>
            </div>
            <div className="font-bold text-[#0F172A] text-sm">{report.technician_name}</div>
          </div>
        </div>

        {/* Replaced Components Table */}
        <div className="p-5 space-y-3 border-b border-[#E2E8F0]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
              Replaced Components ({(report.items || []).length} {(report.items || []).length === 1 ? 'item' : 'items'})
            </h3>
            <div className="text-xs font-mono font-bold text-[#0F766E] tabular-nums">
              Total: {totalPcs > 0 ? `${totalPcs} PCS` : ''}
              {totalPcs > 0 && totalSet > 0 ? ' · ' : ''}
              {totalSet > 0 ? `${totalSet} SET` : ''}
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E2E8F0] rounded-[12px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
                <tr>
                  <th className="py-2.5 px-4 w-12">No.</th>
                  <th className="py-2.5 px-4">Component Name</th>
                  <th className="py-2.5 px-4 text-center w-24">Qty</th>
                  <th className="py-2.5 px-4 text-center w-24">Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/60">
                {(report.items || []).map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="py-2.5 px-4 font-mono text-[#64748B] tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-4 font-bold text-[#0F172A]">{item.component_name}</td>
                    <td className="py-2.5 px-4 text-center font-mono font-bold text-[#0F766E] tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-4 text-center font-mono font-semibold text-[#0F172A]">
                      {item.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Work Notes */}
        <div className="p-5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
            <FileText className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>Replacement Work Notes</span>
          </div>
          <div className="p-3.5 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#1E293B] whitespace-pre-wrap leading-relaxed">
            {report.work_notes && report.work_notes.trim() ? report.work_notes : 'No additional notes provided.'}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete Part Replacement Report?"
        subtitle={`Report ${report.report_number} will be permanently deleted.`}
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#64748B]">
            Are you sure you want to delete this report? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setShowDeleteModal(false)}
              className="px-4 py-2 font-semibold text-[#64748B] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[10px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={handleDelete}
              className="px-4 py-2 font-bold text-white bg-[#C53B49] hover:bg-[#A62F3B] rounded-[10px] cursor-pointer disabled:opacity-50"
            >
              {actionBusy ? 'Deleting...' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
