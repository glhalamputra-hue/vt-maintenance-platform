import React, { useState } from 'react';
import { XCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { Ticket } from '../../types/index.js';
import { apiRequest } from '../../services/api.js';

interface RejectTicketModalProps {
  isOpen?: boolean;
  onClose: () => void;
  ticket: Ticket | null;
  onSuccess: () => void;
}

export const RejectTicketModal: React.FC<RejectTicketModalProps> = ({
  isOpen = true,
  onClose,
  ticket,
  onSuccess
}) => {
  const [reason, setReason] = useState('');
  const [reopenTicket, setReopenTicket] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!ticket) return null;

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!reason.trim()) {
      setErrorMsg('Rejection reason is required.');
      return;
    }

    setLoading(true);
    try {
      await apiRequest(`/tickets/${ticket.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({
          reason: reason.trim(),
          reopen_ticket: reopenTicket
        })
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reject report.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reject Resolution Report: ${ticket.ticket_number}`}
      subtitle="Administrator Action - Return Report for Revision"
      maxWidth="md"
    >
      <form onSubmit={handleReject} className="space-y-4">
        {errorMsg && (
          <div className="p-3.5 bg-[#FDF0F1] border border-[#F4C5CA] rounded-xl flex items-start gap-2.5 text-xs text-[#C53B49]">
            <AlertTriangle className="w-4 h-4 text-[#C53B49] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="p-4 bg-[#FDF0F1] border border-[#F4C5CA] rounded-2xl text-xs text-[#0F172A] space-y-1.5">
          <div className="font-bold flex items-center gap-1.5 text-[#C53B49] text-sm">
            <XCircle className="w-4 h-4 text-[#C53B49] shrink-0" />
            <span>Rejection Confirmation</span>
          </div>
          <p className="leading-relaxed">
            You are rejecting the completion report for Ticket <strong>No. {ticket.ticket_number}</strong>.
            This action and your stated reasons will be permanently recorded in the ticket history and audit logs.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Reason for Rejection <span className="text-[#C53B49]">*</span>
          </label>
          <textarea
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Work progress note is incomplete or safety testing was not confirmed. Please re-inspect."
            className="w-full text-xs px-3.5 py-2.5 border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 placeholder:text-[#64748B]/60 text-[#1E293B] transition-colors"
          />
        </div>

        {/* Option to also reopen to OPEN or keep as CLOSE pending revision */}
        <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-2">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={reopenTicket}
              onChange={(e) => setReopenTicket(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0F766E] rounded border-[#E2E8F0] focus:ring-[#0D9488]"
            />
            <div className="text-xs">
              <span className="font-semibold text-[#0F172A]">
                Return ticket status to OPEN for technician rework
              </span>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {reopenTicket
                  ? 'Ticket status will immediately become OPEN so technician can log additional maintenance work.'
                  : 'If unchecked, ticket remains CLOSE with status flagged as Rejected pending review.'}
              </p>
            </div>
          </label>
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
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#C53B49] hover:bg-[#A82E3B] rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Processing Rejection...</span>
              </>
            ) : (
              <>
                <XCircle className="w-3.5 h-3.5" />
                <span>Confirm Rejection</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
