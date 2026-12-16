import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Copy,
  Check,
  RefreshCw,
  FileText,
  Calendar,
  ArrowRight,
  RotateCcw,
  AlertCircle
} from 'lucide-react';
import { motion } from 'motion/react';
import { Modal } from '../common/Modal.js';
import { apiRequest } from '../../services/api.js';
import { Ticket } from '../../types/index.js';
import { getWIBDate, getWIBTime } from '../../utils/format.js';
import { notifySaveSuccess } from '../../utils/soundEffects.js';
import { SPRING_BOUNCY } from '../common/PlayfulMotion.js';

interface HandOverModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

function formatDdMmmYyyy(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const clean = dateStr.trim();
  const match = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = match[3].padStart(2, '0');
    const monthName = MONTHS_SHORT[monthIdx] || match[2].padStart(2, '0');
    return `${day}-${monthName}-${year}`;
  }
  return clean;
}

function getPreviousDateStr(ymd: string): string {
  const match = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return ymd;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  const dt = new Date(Date.UTC(year, month, day));
  dt.setUTCDate(dt.getUTCDate() - 1);
  const py = dt.getUTCFullYear();
  const pm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const pd = String(dt.getUTCDate()).padStart(2, '0');
  return `${py}-${pm}-${pd}`;
}

function getDefaultShiftPair(): { from: string; to: string } {
  const time = getWIBTime();
  const hour = parseInt(time.split(':')[0] || '0', 10);
  if (hour >= 6 && hour < 15) return { from: '1', to: '2' };
  if (hour >= 15 && hour < 23) return { from: '2', to: '3' };
  return { from: '3', to: '1' };
}

function sortTicketsChronologically(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) => {
    const dateA = a.problem_date || '';
    const dateB = b.problem_date || '';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    const timeA = (a.problem_time || '').slice(0, 5);
    const timeB = (b.problem_time || '').slice(0, 5);
    if (timeA !== timeB) return timeA.localeCompare(timeB);
    return a.id - b.id;
  });
}

function formatTicketLine(ticket: Ticket, index: number): string {
  const unitName = (ticket.unit_name || '-').trim();
  const unitFinding = (ticket.problem_detail_text || '-').trim();
  const additionalInfo = (ticket.additional_finding || '').trim();
  const incidentDate = formatDdMmmYyyy(ticket.problem_date);
  const incidentTime = (ticket.problem_time || '-').trim().slice(0, 5);
  const ticketNumber = (ticket.ticket_number || '-').trim();

  const parts: string[] = [unitName, unitFinding];
  if (additionalInfo && additionalInfo !== '-') {
    parts.push(additionalInfo);
  }
  parts.push(incidentDate, incidentTime, ticketNumber);

  return `${index + 1}. ${parts.join(', ')}.`;
}

function formatSectionLines(tickets: Ticket[]): string {
  if (tickets.length === 0) {
    return '-';
  }
  return tickets.map((ticket, idx) => formatTicketLine(ticket, idx)).join('\n');
}

const SHIFT_PRESETS: Array<{ from: string; to: string; label: string }> = [
  { from: '1', to: '2', label: 'Shift 1 → 2' },
  { from: '2', to: '3', label: 'Shift 2 → 3' },
  { from: '3', to: '1', label: 'Shift 3 → 1' }
];

export const HandOverModal: React.FC<HandOverModalProps> = ({ isOpen, onClose }) => {
  const defaultShifts = useMemo(() => getDefaultShiftPair(), []);
  const [fromShift, setFromShift] = useState<string>(defaultShifts.from);
  const [toShift, setToShift] = useState<string>(defaultShifts.to);
  const [handOverDate, setHandOverDate] = useState<string>(() => getWIBDate());

  const [todayTickets, setTodayTickets] = useState<Ticket[]>([]);
  const [yesterdayTickets, setYesterdayTickets] = useState<Ticket[]>([]);
  const [openTickets, setOpenTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const [customText, setCustomText] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const yesterdayDate = useMemo(() => getPreviousDateStr(handOverDate), [handOverDate]);

  const fetchHandOverData = useCallback(async (targetDate: string) => {
    setLoading(true);
    setErrorMsg('');
    const prevDate = getPreviousDateStr(targetDate);
    try {
      const openRes = await apiRequest<{ success: boolean; data: Ticket[] }>(
        `/tickets?status=OPEN&limit=all`
      );

      const allOpenTickets = (openRes?.data || []).filter((t) => t.status === 'OPEN');

      const todayList = sortTicketsChronologically(
        allOpenTickets.filter((t) => (t.problem_date || '').slice(0, 10) === targetDate)
      );
      const yesterdayList = sortTicketsChronologically(
        allOpenTickets.filter((t) => (t.problem_date || '').slice(0, 10) === prevDate)
      );
      const olderOpenList = sortTicketsChronologically(
        allOpenTickets.filter((t) => {
          const pDate = (t.problem_date || '').slice(0, 10);
          return pDate !== '' && pDate < prevDate;
        })
      );

      setTodayTickets(todayList);
      setYesterdayTickets(yesterdayList);
      setOpenTickets(olderOpenList);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memuat data Call Center untuk Hand Over.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      const todayWib = getWIBDate();
      const shiftPair = getDefaultShiftPair();
      setHandOverDate(todayWib);
      setFromShift(shiftPair.from);
      setToShift(shiftPair.to);
      setCustomText(null);
      setCopied(false);
      fetchHandOverData(todayWib);
    }
  }, [isOpen, fetchHandOverData]);

  const generatedText = useMemo(() => {
    const sFrom = fromShift.trim() || '....';
    const sTo = toShift.trim() || '....';
    const dateLabel = formatDdMmmYyyy(handOverDate);

    return [
      'HAND OVER',
      `Shift ${sFrom} ke shift ${sTo} west dan East mall (${dateLabel})`,
      '',
      'Call Center Hari ini:',
      formatSectionLines(todayTickets),
      '',
      'Call Center Kemarin:',
      formatSectionLines(yesterdayTickets),
      '',
      'Call Center Bersetatus Open Lebih dari 2 Hari:',
      formatSectionLines(openTickets)
    ].join('\n');
  }, [fromShift, toShift, handOverDate, todayTickets, yesterdayTickets, openTickets]);

  const displayText = customText !== null ? customText : generatedText;

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) return;
    setHandOverDate(nextDate);
    setCustomText(null);
    fetchHandOverData(nextDate);
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(displayText);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = displayText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    notifySaveSuccess('Teks Hand Over berhasil disalin', 'save');
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Generate Teks Hand Over Call Center"
      maxWidth="2xl"
    >
      <div className="space-y-4">
        {/* Controls: Shift Presets, Manual Shift, Date */}
        <div className="p-3.5 rounded-[14px] bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {SHIFT_PRESETS.map((preset) => {
                const active = fromShift === preset.from && toShift === preset.to;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setFromShift(preset.from);
                      setToShift(preset.to);
                      setCustomText(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-[10px] text-xs font-bold transition-colors cursor-pointer border ${
                      active
                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                        : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F0FDFA] hover:text-[#0F172A]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setCustomText(null);
                fetchHandOverData(handOverDate);
              }}
              disabled={loading}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] text-xs font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F0FDFA] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0F766E] ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang Data</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                Dari Shift
              </label>
              <input
                type="text"
                value={fromShift}
                onChange={(e) => {
                  setFromShift(e.target.value);
                  setCustomText(null);
                }}
                placeholder="1"
                className="w-full px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#D4E1EE] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                Ke Shift
              </label>
              <div className="relative flex items-center">
                <ArrowRight className="w-3.5 h-3.5 text-[#8AA0B8] absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={toShift}
                  onChange={(e) => {
                    setToShift(e.target.value);
                    setCustomText(null);
                  }}
                  placeholder="2"
                  className="w-full pl-8 pr-3 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#D4E1EE] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                Tanggal Hand Over
              </label>
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-[#0F766E] absolute left-2.5 pointer-events-none" />
                <input
                  type="date"
                  value={handOverDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#D4E1EE] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Data Summary Strip (OPEN only) */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="px-3 py-2 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10.5px] font-semibold text-[#64748B] truncate">
              Open Hari Ini ({formatDdMmmYyyy(handOverDate)})
            </div>
            <div className="text-lg font-bold text-[#0F172A] tabular-nums">
              {loading ? '...' : todayTickets.length}
            </div>
          </div>
          <div className="px-3 py-2 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10.5px] font-semibold text-[#64748B] truncate">
              Open Kemarin ({formatDdMmmYyyy(yesterdayDate)})
            </div>
            <div className="text-lg font-bold text-[#0F172A] tabular-nums">
              {loading ? '...' : yesterdayTickets.length}
            </div>
          </div>
          <div className="px-3 py-2 rounded-[12px] bg-[#FFF8EB] border border-[#F3D9A4]">
            <div className="text-[10.5px] font-semibold text-[#945D10] truncate">
              Open &gt; 2 Hari
            </div>
            <div className="text-lg font-bold text-[#B87514] tabular-nums">
              {loading ? '...' : openTickets.length}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-[12px] bg-[#FDF0F1] border border-[#F2C6CA] text-xs font-semibold text-[#C53B49]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Live Generated Hand Over Text Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
              <FileText className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Preview Teks Hand Over (siap salin ke WhatsApp)</span>
            </div>
            {customText !== null && (
              <button
                type="button"
                onClick={() => setCustomText(null)}
                className="flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:text-[#0F172A] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Otomatis</span>
              </button>
            )}
          </div>

          <textarea
            value={loading ? 'Memuat data Call Center...' : displayText}
            onChange={(e) => setCustomText(e.target.value)}
            disabled={loading}
            rows={14}
            className="w-full p-3.5 rounded-[14px] bg-[#F8FBFF] border border-[#D4E1EE] text-[12.5px] font-mono leading-relaxed text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E] resize-y"
          />
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[12px] text-xs font-semibold text-[#64748B] bg-white border border-[#E2E8F0] hover:bg-[#F0FDFA] hover:text-[#0F172A] transition-colors cursor-pointer"
          >
            Tutup
          </button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_BOUNCY}
            onClick={handleCopy}
            disabled={loading}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-[12px] text-xs font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
              copied
                ? 'bg-[#178754] hover:bg-[#147448]'
                : 'bg-[#0F766E] hover:bg-[#3A6186]'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 stroke-[2.2]" />
                <span>Teks Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 stroke-[2]" />
                <span>Salin Teks Hand Over</span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </Modal>
  );
};
