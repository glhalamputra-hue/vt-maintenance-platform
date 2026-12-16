import React, { useState, useEffect, useMemo } from 'react';
import { Edit3, AlertTriangle, Loader2, Save } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { Ticket, ErrorCode, ComponentItem } from '../../types/index.js';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { formatDate } from '../../utils/format.js';
import {
  ELEVATOR_FINDINGS,
  ESKALATOR_FINDINGS,
  isEscalatorShutdownTrigger
} from '../../pages/CreateTicketPage.js';

interface EditTicketModalProps {
  isOpen?: boolean;
  onClose: () => void;
  ticket: Ticket | null;
  onSuccess: () => void;
}

export const EditTicketModal: React.FC<EditTicketModalProps> = ({
  isOpen = true,
  onClose,
  ticket,
  onSuccess
}) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin' || user?.role === 'Coordinator';

  const [problemDetailText, setProblemDetailText] = useState('');
  const [additionalFinding, setAdditionalFinding] = useState('');
  const [lastPmDate, setLastPmDate] = useState('');
  const [escalatorShutdownStatus, setEscalatorShutdownStatus] = useState<'' | 'Yes' | 'No'>('');
  const [reporterName, setReporterName] = useState('');
  const [progress, setProgress] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [component, setComponent] = useState('N/A');
  const [closedBy, setClosedBy] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [closeTime, setCloseTime] = useState('');

  const [errorCodes, setErrorCodes] = useState<ErrorCode[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [reporters, setReporters] = useState<string[]>([]);
  const [dbProblemDetails, setDbProblemDetails] = useState<{ id: number; name: string; unit_type?: string }[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const availableFindings = useMemo(() => {
    if (!ticket) return [];
    const preset = ticket.unit_type === 'Elevator' ? [...ELEVATOR_FINDINGS] : [...ESKALATOR_FINDINGS];
    const fromDb = dbProblemDetails
      .filter((pd) => !pd.unit_type || pd.unit_type === ticket.unit_type || pd.unit_type === 'All')
      .map((pd) => pd.name)
      .filter(Boolean);
    return Array.from(new Set([...preset, ...fromDb]));
  }, [ticket?.unit_type, dbProblemDetails]);

  useEffect(() => {
    if (isOpen && ticket) {
      setProblemDetailText(ticket.problem_detail_text || '');
      setAdditionalFinding(ticket.additional_finding || '');
      setLastPmDate(ticket.last_pm_date || '');
      setEscalatorShutdownStatus(
        ticket.is_escalator_shutdown === 1 || ticket.is_escalator_shutdown === true
          ? 'Yes'
          : ticket.is_escalator_shutdown === 0 || ticket.is_escalator_shutdown === false
          ? 'No'
          : ''
      );
      setReporterName(ticket.reporter_name || '');
      setProgress(ticket.progress || '');
      setErrorCode(ticket.error_code || '');
      setComponent(ticket.component || 'N/A');
      setClosedBy(ticket.closed_by || '');
      setCloseDate(ticket.close_date || '');
      setCloseTime(ticket.close_time || '');
      setErrorMsg('');

      apiRequest<{ success: boolean; data: any }>('/master/all')
        .then(res => {
          if (res.success && res.data) {
            setErrorCodes(res.data.errorCodes || []);
            setComponents(res.data.components || []);
            setReporters(res.data.reporters || []);
            setDbProblemDetails(res.data.problemDetails || []);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, ticket]);

  if (!ticket) return null;

  const showEscalatorShutdown =
    ticket.unit_type === 'Eskalator' &&
    problemDetailText
      .split(',')
      .map((s) => s.trim())
      .some((part) => isEscalatorShutdownTrigger(part));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (showEscalatorShutdown && !escalatorShutdownStatus) {
      setErrorMsg('Please select Yes or No for "Is the escalator turned off during operating hours?".');
      return;
    }

    setLoading(true);

    const body: Record<string, any> = {
      problem_detail_text: problemDetailText.trim(),
      additional_finding: additionalFinding.trim(),
      reporter_name: reporterName,
      last_pm_date: lastPmDate.trim() || null,
      is_escalator_shutdown: showEscalatorShutdown
        ? (escalatorShutdownStatus === 'Yes' ? 1 : 0)
        : null
    };

    if (isAdmin && ticket.status === 'CLOSE') {
      body.progress = progress.trim();
      body.error_code = errorCode || null;
      body.component = component || 'N/A';
      body.closed_by = closedBy;
      body.close_date = closeDate;
      body.close_time = closeTime;
    }

    try {
      await apiRequest(`/tickets/${ticket.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body)
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update ticket.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit Ticket: ${ticket.ticket_number}`}
      subtitle={`Unit: ${ticket.unit_name} (${ticket.vendor_name}) · Current Status: ${ticket.status}`}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3.5 bg-[#FDF0F1] border border-[#F4C5CA] rounded-xl flex items-start gap-2.5 text-xs text-[#C53B49]">
            <AlertTriangle className="w-4 h-4 text-[#C53B49] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Unit Finding <span className="text-[#C53B49]">*</span>
          </label>
          <select
            required
            value={problemDetailText}
            onChange={(e) => setProblemDetailText(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer text-[#0F172A] font-semibold"
          >
            <option value="">-- Select Unit Finding ({ticket.unit_type}) --</option>
            {problemDetailText && !availableFindings.includes(problemDetailText) && (
              <option value={problemDetailText}>{problemDetailText}</option>
            )}
            {availableFindings.map((finding) => (
              <option key={finding} value={finding}>
                {finding}
              </option>
            ))}
          </select>
        </div>

        {showEscalatorShutdown && (
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-2">
            <label className="block text-xs font-semibold text-[#0F172A]">
              Is the escalator turned off during operating hours? <span className="text-[#C53B49]">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2 max-w-[240px]">
              {(['Yes', 'No'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setEscalatorShutdownStatus(opt)}
                  className={`py-2 px-3 text-xs font-bold rounded-[10px] border text-center transition-all cursor-pointer ${
                    escalatorShutdownStatus === opt
                      ? opt === 'Yes'
                        ? 'bg-[#C53B49] text-white border-[#C53B49] shadow-2xs'
                        : 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                      : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Additional Finding Note
          </label>
          <textarea
            rows={2}
            value={additionalFinding}
            onChange={(e) => setAdditionalFinding(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 bg-white text-[#1E293B] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Last Preventive Maintenance (Last PM)
          </label>
          <input
            type="date"
            value={lastPmDate}
            onChange={(e) => setLastPmDate(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 font-mono text-[#0F172A]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Reporter Name
          </label>
          <select
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            className="w-full text-xs px-3.5 py-2.5 bg-white text-[#1E293B] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer"
          >
            {reporters.map(rep => (
              <option key={rep} value={rep}>{rep}</option>
            ))}
          </select>
        </div>

        {/* If CLOSED and user is Admin, allow editing close data */}
        {ticket.status === 'CLOSE' && isAdmin && (
          <div className="pt-4 border-t border-[#E2E8F0] space-y-4">
            <div className="text-xs font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0D9488]"></span>
              Resolution Information (Administrator Only)
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Work Progress
              </label>
              <textarea
                rows={3}
                required
                value={progress}
                onChange={(e) => setProgress(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 bg-white text-[#1E293B] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Handled Component(s) (Qty & Unit)
                </label>
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={component}
                    onChange={(e) => setComponent(e.target.value)}
                    placeholder={ticket.unit_type === 'Elevator' ? "Isi manual komponen (misal: Door Motor (1 PCS), Rope (1 SET) atau N/A)..." : "e.g. Step (2 PCS), Comb Plate (1 SET) or N/A..."}
                    className="w-full text-xs px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 text-[#0F172A]"
                  />
                  {ticket.unit_type !== 'Elevator' && (
                    <div className="flex items-center gap-1.5">
                      <select
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const part = `${e.target.value} (1 PCS)`;
                          setComponent((prev) => (!prev || prev === 'N/A' ? part : `${prev}, ${part}`));
                          e.target.value = '';
                        }}
                        className="text-[11px] py-1 px-2 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] text-[#0F172A] cursor-pointer"
                      >
                        <option value="">+ Quick Add Preset Component...</option>
                        {components.filter(c => c.name !== 'N/A').map(c => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Error Code
                </label>
                {ticket.unit_type === 'Elevator' ? (
                  <input
                    type="text"
                    value={errorCode}
                    onChange={(e) => setErrorCode(e.target.value)}
                    placeholder="Type error code..."
                    className="w-full text-xs px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 font-mono uppercase text-[#0F172A]"
                  />
                ) : (
                  <select
                    value={errorCode}
                    onChange={(e) => setErrorCode(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 bg-white text-[#1E293B] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer"
                  >
                    <option value="">-- None --</option>
                    {errorCodes.map(ec => (
                      <option key={ec.id} value={ec.code}>{ec.code}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Closed By
                </label>
                <select
                  value={closedBy}
                  onChange={(e) => setClosedBy(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 bg-white text-[#1E293B] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer"
                >
                  {reporters.map(rep => (
                    <option key={rep} value={rep}>{rep}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Resolution Date
                </label>
                <input
                  type="date"
                  value={closeDate}
                  onChange={(e) => setCloseDate(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 bg-white text-[#0F172A] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 font-mono"
                />
                {closeDate && (
                  <span className="text-[10px] text-[#21834A] font-mono font-semibold mt-1 block">
                    {formatDate(closeDate)}
                  </span>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Resolution Time
                </label>
                <input
                  type="time"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 bg-white text-[#0F172A] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 font-mono"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E2E8F0]">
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
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
