import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle, Loader2, CheckCircle2 } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { Ticket } from '../../types/index.js';
import { apiRequest } from '../../services/api.js';
import { formatVendorName } from '../../utils/format.js';

interface ApproveTicketModalProps {
  isOpen?: boolean;
  onClose: () => void;
  ticket: Ticket | null;
  onSuccess: () => void;
}

export const ApproveTicketModal: React.FC<ApproveTicketModalProps> = ({
  isOpen = true,
  onClose,
  ticket,
  onSuccess
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!ticket) return null;

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await apiRequest<{ success: boolean; message: string }>(`/tickets/${ticket.id}/approve`, {
        method: 'POST'
      });
      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setErrorMsg(res.message || 'Failed to approve report.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to approve report.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Approve Report: ${ticket.ticket_number}`}
      subtitle="Administrator Authorization and Final Resolution Verification"
      maxWidth="md"
    >
      <form onSubmit={handleApprove} className="space-y-4">
        {errorMsg && (
          <div className="p-3.5 bg-[#FDF0F1] border border-[#F4C5CA] rounded-xl flex items-start gap-2.5 text-xs text-[#C53B49]">
            <AlertTriangle className="w-4 h-4 text-[#C53B49] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="p-4 bg-[#E8F6F8] border border-[#B5E1E6] rounded-2xl text-xs space-y-2">
          <div className="font-bold flex items-center gap-2 text-[#087F8C] text-sm">
            <ShieldCheck className="w-5 h-5 text-[#087F8C] shrink-0" />
            <span>Official Resolution Approval</span>
          </div>
          <p className="leading-relaxed text-[#0F172A]">
            Are you sure you want to approve resolution report for Ticket No. <strong>{ticket.ticket_number}</strong>?
          </p>
          <p className="text-[11px] text-[#087F8C] leading-normal">
            Status will be officially marked as <strong>Approved</strong> with an immutable timestamp in the audit trail, concluding this ticket.
          </p>
        </div>

        {/* Ticket Summary */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2 text-xs">
          <div className="grid grid-cols-2 gap-3 text-[#334155]">
            <div>
              <span className="text-[11px] text-[#64748B] block font-semibold uppercase tracking-wider">Unit:</span>
              <span className="font-bold font-mono text-[#0F172A]">{ticket.unit_name || `Unit #${ticket.unit_id}`}</span>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] block font-semibold uppercase tracking-wider">Vendor:</span>
              <span className="font-bold text-[#0F172A]">{formatVendorName(ticket.vendor_name) || '-'}</span>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] block font-semibold uppercase tracking-wider">Resolved By:</span>
              <span className="font-bold text-[#0F172A]">{ticket.closed_by || '-'}</span>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] block font-semibold uppercase tracking-wider">Resolution Date:</span>
              <span className="font-mono text-[#0F172A]">{ticket.close_date || '-'} {ticket.close_time || ''}</span>
            </div>
          </div>

          {ticket.progress && (
            <div className="pt-2.5 border-t border-[#E2E8F0]">
              <span className="text-[11px] text-[#64748B] block font-semibold mb-1 uppercase tracking-wider">Technician Work Progress:</span>
              <p className="text-[#1E293B] italic bg-white p-2.5 rounded-xl border border-[#E2E8F0] text-[11px]">
                "{ticket.progress}"
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-[#334155] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#087F8C] hover:bg-[#066B76] rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Approving Report...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Yes, Approve Report</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
