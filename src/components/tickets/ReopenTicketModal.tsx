import React, { useState } from 'react';
import { RotateCcw, AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { Ticket } from '../../types/index.js';
import { apiRequest } from '../../services/api.js';

interface ReopenTicketModalProps {
  isOpen?: boolean;
  onClose: () => void;
  ticket: Ticket | null;
  onSuccess: () => void;
}

export const ReopenTicketModal: React.FC<ReopenTicketModalProps> = ({
  isOpen = true,
  onClose,
  ticket,
  onSuccess
}) => {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!ticket) return null;

  const handleReopen = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      await apiRequest(`/tickets/${ticket.id}/reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim() })
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to re-open ticket.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Re-Open Ticket No. ${ticket.ticket_number}`}
      subtitle="Administrator Authorization Required"
      maxWidth="md"
    >
      <form onSubmit={handleReopen} className="space-y-4">
        {errorMsg && (
          <div className="p-3.5 bg-[#FDF0F1] border border-[#F4C5CA] rounded-xl flex items-start gap-2.5 text-xs text-[#C53B49]">
            <AlertTriangle className="w-4 h-4 text-[#C53B49] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="p-4 bg-[#FDF6E9] border border-[#F3D8A8] rounded-2xl text-xs text-[#0F172A] space-y-1.5">
          <div className="font-bold flex items-center gap-1.5 text-[#B87514] text-sm">
            <RotateCcw className="w-4 h-4 text-[#B87514]" />
            <span>Operational Advisory</span>
          </div>
          <p className="leading-relaxed">
            Ticket status will be returned from <strong>CLOSE</strong> to <strong>OPEN</strong>. Previous resolution data will remain preserved in Closure History.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Reason for RE-OPEN <span className="text-[#C53B49]">*</span>
          </label>
          <textarea
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Unusual noise re-occurred after 2 hours of normal operation; tensioner re-inspection required."
            className="w-full text-xs px-3.5 py-2.5 border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 placeholder:text-[#64748B]/60 text-[#1E293B] transition-colors"
          />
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
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#3566B3] hover:bg-[#2A5294] rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Re-opening...</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Confirm RE-OPEN</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
