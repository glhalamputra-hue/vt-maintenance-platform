import React, { useState } from 'react';
import { Calendar, Check, Download, Loader2 } from 'lucide-react';
import { Modal } from './Modal.js';
import { downloadExportExcel } from '../../services/api.js';
import { getWIBDate } from '../../utils/format.js';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export type ExportPeriodOption = 'all' | 'today' | 'yesterday' | 'week' | 'month' | 'custom';

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose }) => {
  const [periodType, setPeriodType] = useState<ExportPeriodOption>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'OPEN' | 'CLOSE'>('all');
  const [vendorFilter, setVendorFilter] = useState<'ALL' | 'KINETIX' | 'VERTEX' | 'APEX'>('ALL');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!vendorFilter) {
      setErrorMsg('Please select a vendor first.');
      return;
    }

    const params: Record<string, any> = {
      vendor: vendorFilter
    };

    if (statusFilter !== 'all') {
      params.status = statusFilter;
    }

    if (periodType === 'all') {
      // No date filter - export entire historical records
    } else if (periodType === 'today') {
      const today = getWIBDate();
      params.start_date = today;
      params.end_date = today;
    } else if (periodType === 'yesterday') {
      const now = new Date();
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      const yStr = getWIBDate(yesterday);
      params.start_date = yStr;
      params.end_date = yStr;
    } else if (periodType === 'week') {
      const now = new Date();
      const today = getWIBDate(now);
      const weekAgo = new Date();
      weekAgo.setDate(now.getDate() - 7);
      params.start_date = getWIBDate(weekAgo);
      params.end_date = today;
    } else if (periodType === 'month') {
      const now = new Date();
      const today = getWIBDate(now);
      const monthAgo = new Date();
      monthAgo.setDate(now.getDate() - 30);
      params.start_date = getWIBDate(monthAgo);
      params.end_date = today;
    } else if (periodType === 'custom') {
      if (!startDate) {
        setErrorMsg('Please select a Start Date.');
        return;
      }
      if (!endDate) {
        setErrorMsg('Please select an End Date.');
        return;
      }
      if (startDate > endDate) {
        setErrorMsg('Start Date cannot be greater than End Date.');
        return;
      }
      params.start_date = startDate;
      params.end_date = endDate;
    }

    setLoading(true);
    try {
      await downloadExportExcel(params);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to export reports to Excel.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Export to Excel (.xlsx)"
      maxWidth="md"
    >
      <form onSubmit={handleExport} className="space-y-4 text-xs">
        {errorMsg && (
          <div className="p-3 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[12px] text-xs text-[#C53B49] font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Period Mode Selection */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-[#0F172A]">
            Report Period Range
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Option 1: All Periods */}
            <button
              type="button"
              onClick={() => setPeriodType('all')}
              className={`p-3.5 rounded-[14px] border text-left transition-all cursor-pointer flex items-center gap-3 ${
                periodType === 'all'
                  ? 'border-[#0F766E] bg-[#F0FDFA] ring-1 ring-[#0F766E]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  periodType === 'all'
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#E2E8F0] bg-white'
                }`}
              >
                {periodType === 'all' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </div>
              <div className="font-bold text-[#0F172A] text-sm">
                All Periods
              </div>
            </button>

            {/* Option 2: Custom Period */}
            <button
              type="button"
              onClick={() => setPeriodType('custom')}
              className={`p-3.5 rounded-[14px] border text-left transition-all cursor-pointer flex items-center gap-3 ${
                periodType === 'custom'
                  ? 'border-[#0F766E] bg-[#F0FDFA] ring-1 ring-[#0F766E]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  periodType === 'custom'
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#E2E8F0] bg-white'
                }`}
              >
                {periodType === 'custom' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </div>
              <div className="font-bold text-[#0F172A] text-sm">
                Custom Period
              </div>
            </button>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-[#64748B] font-semibold mr-1">Quick Presets:</span>
            {[
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'week', label: 'Last 7 Days' },
              { id: 'month', label: 'Last 30 Days' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodType(p.id as ExportPeriodOption)}
                className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border transition-all cursor-pointer ${
                  periodType === p.id
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mandatory Vendor Filter */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-[#0F172A]">
              Pick Vendor <span className="text-[#C53B49]">*</span>
            </label>
            <span className="text-[11px] text-[#64748B] font-medium">
              {vendorFilter === 'ALL'
                ? 'All vendors separated into individual Excel sheets'
                : `Exporting ${vendorFilter} data only`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'ALL', label: 'All Vendor' },
              { id: 'KINETIX', label: 'Kinetix' },
              { id: 'VERTEX', label: 'Vertex' },
              { id: 'APEX', label: 'ApexLift' }
            ].map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setVendorFilter(v.id as any)}
                className={`py-2 px-3 text-xs font-bold rounded-[10px] border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  vendorFilter === v.id
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                    : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                }`}
              >
                <span>{v.label}</span>
                {vendorFilter === v.id && <Check className="w-3 h-3 stroke-[3]" />}
              </button>
            ))}
          </div>
        </div>

        {/* Date Inputs When Custom Period Selected */}
        {periodType === 'custom' && (
          <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[14px] space-y-2.5">
            <div className="flex items-center gap-1.5 font-bold text-[#0F172A] text-xs">
              <Calendar className="w-4 h-4 text-[#0F766E]" />
              <span>Select Date Range</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  Start Date <span className="text-[#C53B49]">*</span>
                </label>
                <input
                  type="date"
                  required={periodType === 'custom'}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#1E293B] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  End Date <span className="text-[#C53B49]">*</span>
                </label>
                <input
                  type="date"
                  required={periodType === 'custom'}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#1E293B] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                />
              </div>
            </div>
          </div>
        )}

        {/* Optional Status Filter */}
        <div>
          <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
            Ticket Status Filter (Optional)
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'all', label: 'All Status' },
              { id: 'OPEN', label: 'Only OPEN' },
              { id: 'CLOSE', label: 'Only CLOSE' }
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id as any)}
                className={`py-2 px-3 text-xs font-semibold rounded-[10px] border transition-all cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                    : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 font-semibold text-[#334155] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-[10px] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-5 py-2 font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] transition-all shadow-xs cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Preparing Excel File...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Excel File</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
