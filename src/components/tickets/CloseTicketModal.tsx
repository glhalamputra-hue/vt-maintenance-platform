import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { Ticket, ErrorCode, ComponentItem } from '../../types/index.js';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { formatVendorName, formatDate, getWIBDate, getWIBTime } from '../../utils/format.js';
import { MultiComponentDropdown, HandledComponentItem } from '../common/MultiComponentDropdown.js';
import { MultiErrorCodeDropdown } from '../common/MultiErrorCodeDropdown.js';

interface CloseTicketModalProps {
  isOpen?: boolean;
  onClose: () => void;
  ticket: Ticket | null;
  onSuccess: () => void;
}

const cleanName = (name: string): string => {
  if (!name) return '';
  return name.replace(/\s*\([^)]*\)/g, '').trim();
};

export const CloseTicketModal: React.FC<CloseTicketModalProps> = ({
  isOpen = true,
  onClose,
  ticket,
  onSuccess
}) => {
  const { user } = useAuth();
  const [progress, setProgress] = useState('');
  const [selectedErrorCodes, setSelectedErrorCodes] = useState<string[]>([]);
  
  // Multiple Handled Components with Quantity & Unit (PCS / SET)
  const [handledComponents, setHandledComponents] = useState<HandledComponentItem[]>([]);
  const [isNoComponentReplacement, setIsNoComponentReplacement] = useState(false);

  const [elevatorErrorCode, setElevatorErrorCode] = useState('');
  const [closedBy, setClosedBy] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [closeTime, setCloseTime] = useState('');

  const [errorCodes, setErrorCodes] = useState<ErrorCode[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [reporters, setReporters] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (ticket) {
      setCloseDate(getWIBDate());
      setCloseTime(getWIBTime());
      setClosedBy(user?.role?.toLowerCase() !== 'vendor' ? cleanName(user?.name || '') : '');
      setProgress('');
      setSelectedErrorCodes([]);

      // Parse existing component if already recorded
      if (ticket.component && ticket.component.trim() && ticket.component.trim().toUpperCase() !== 'N/A') {
        setIsNoComponentReplacement(false);
        const parts = ticket.component.split(',').map((s) => s.trim()).filter(Boolean);
        const parsed: HandledComponentItem[] = parts.map((part) => {
          const match = part.match(/^(.*?)\s*\((\d+)\s*(PCS|SET)\)$/i);
          if (match) {
            return {
              id: Math.random().toString(36).substring(2, 9),
              name: match[1].trim(),
              quantity: parseInt(match[2], 10) || 1,
              unit: match[3].toUpperCase() === 'SET' ? 'SET' : 'PCS'
            };
          }
          return {
            id: Math.random().toString(36).substring(2, 9),
            name: part.trim(),
            quantity: 1,
            unit: 'PCS'
          };
        });
        setHandledComponents(parsed);
      } else {
        setIsNoComponentReplacement(true);
        setHandledComponents([]);
      }
      setElevatorErrorCode(ticket.error_code || '');
      setErrorMsg('');

      // Fetch master data for dropdowns
      apiRequest<{ success: boolean; data: any }>('/master/all')
        .then((res) => {
          if (res.success && res.data) {
            setErrorCodes(res.data.errorCodes || []);
            setComponents(res.data.components || []);
            setReporters((res.data.reporters || []).map(cleanName));
          }
        })
        .catch(() => {});
    }
  }, [ticket, user]);

  if (!ticket) return null;



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!progress.trim()) {
      setErrorMsg('Work resolution progress description is required before closing this ticket.');
      return;
    }

    const isElevator = ticket.unit_type === 'Elevator';
    const finalErrorCodesList = isElevator
      ? (elevatorErrorCode.trim()
          ? elevatorErrorCode
              .split(/[,/]+/)
              .map((s) => s.trim().toUpperCase())
              .filter(Boolean)
          : [])
      : selectedErrorCodes;

    const finalComponent = isNoComponentReplacement || handledComponents.length === 0
      ? 'N/A'
      : handledComponents.map((c) => `${c.name.trim()} (${c.quantity} ${c.unit})`).join(', ');

    const finalClosedBy = cleanName(closedBy) || cleanName(user?.name || 'Technician');

    setLoading(true);
    try {
      await apiRequest(`/tickets/${ticket.id}/close`, {
        method: 'POST',
        body: JSON.stringify({
          progress: progress.trim(),
          error_code: finalErrorCodesList,
          component: finalComponent || 'N/A',
          closed_by: finalClosedBy,
          close_date: closeDate,
          close_time: closeTime
        })
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to close ticket.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Close Ticket: ${ticket.ticket_number}`}
      subtitle={`Unit: ${ticket.unit_name} (${formatVendorName(ticket.vendor_name)})`}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[12px] flex items-start gap-2.5 text-xs text-[#C53B49]">
            <AlertTriangle className="w-4 h-4 text-[#C53B49] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Problem summary banner */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[14px] p-3 text-xs space-y-1">
          <div className="text-[#64748B] font-medium">Reported Finding:</div>
          <div className="text-[#0F172A] font-semibold">{ticket.finding_category || ticket.problem_detail_text}</div>
          {ticket.additional_finding && (
            <div className="text-[#64748B] italic">Remarks: "{ticket.additional_finding}"</div>
          )}
        </div>

        {/* Progress Pekerjaan */}
        <div>
          <label className="block text-xs font-bold text-[#0F172A] mb-1">
            Work Resolution Progress <span className="text-[#C53B49]">*</span>
          </label>
          <textarea
            required
            rows={4}
            value={progress}
            onChange={(e) => setProgress(e.target.value)}
            placeholder="e.g. Inspected elevator motor and resolved circuit safety switch trip. Tested operation with full load cycle, unit operates nominally."
            className="w-full text-xs px-3.5 py-2.5 border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 text-[#1E293B]"
          />
        </div>

        {/* Component */}
        <MultiComponentDropdown
          components={components.filter(
            (c) => (c.unit_type || 'Eskalator') === ticket.unit_type
          )}
          value={handledComponents}
          onChange={setHandledComponents}
          isNoReplacement={isNoComponentReplacement}
          onToggleNoReplacement={setIsNoComponentReplacement}
        />

        {/* Error Codes */}
        <div>
          {ticket.unit_type === 'Elevator' ? (
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Error Code
              </label>
              <input
                type="text"
                value={elevatorErrorCode}
                onChange={(e) => setElevatorErrorCode(e.target.value)}
                placeholder="Type error code(s) (e.g. E52, E101)..."
                className="w-full text-xs px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 font-mono uppercase text-[#1E293B]"
              />
            </div>
          ) : (
            <MultiErrorCodeDropdown
              errorCodes={errorCodes}
              value={selectedErrorCodes}
              onChange={setSelectedErrorCodes}
              label="Error Codes (Multi-select)"
              placeholder="-- Select Error Code(s) --"
            />
          )}
        </div>

        {/* Technician & Resolution Date */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Technician <span className="text-[#C53B49]">*</span>
            </label>
            <select
              value={closedBy}
              onChange={(e) => setClosedBy(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] focus:outline-none focus:border-[#0D9488] text-[#1E293B] font-semibold"
            >
              {reporters.map((rep) => (
                <option key={rep} value={rep}>
                  {rep}
                </option>
              ))}
              {user && user.role?.toLowerCase() !== 'vendor' && !reporters.includes(cleanName(user.name)) && (
                <option value={cleanName(user.name)}>{cleanName(user.name)}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Resolution Date <span className="text-[#C53B49]">*</span>
            </label>
            <input
              type="date"
              required
              value={closeDate}
              onChange={(e) => setCloseDate(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-[#E2E8F0] rounded-[10px] font-mono text-[#1E293B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Resolution Time <span className="text-[#C53B49]">*</span>
            </label>
            <input
              type="time"
              required
              value={closeTime}
              onChange={(e) => setCloseTime(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-[#E2E8F0] rounded-[10px] font-mono text-[#1E293B]"
            />
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-[#334155] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-[10px] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[#21834A] hover:bg-[#1A6B3C] rounded-[10px] shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Closing Ticket...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Confirm Ticket Closure</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
