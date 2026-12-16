import React, { useState, useEffect } from 'react';
import { Calendar, Check, Download, Loader2, ClipboardList, TableProperties, Layers } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import {
  downloadPartExportExcel,
  downloadPartSummaryExcel,
  downloadUnitSummaryExcel
} from '../../services/api.js';
import { getWIBDate } from '../../utils/format.js';

export type PartExportType = 'reports' | 'part-summary' | 'unit-summary';

interface PartExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultExportType?: PartExportType;
}

type ExportPeriodOption = 'all' | 'today' | 'yesterday' | 'week' | 'month' | 'this_month' | 'custom';

export const PartExportModal: React.FC<PartExportModalProps> = ({
  isOpen,
  onClose,
  defaultExportType = 'reports'
}) => {
  const [exportType, setExportType] = useState<PartExportType>(defaultExportType);
  const [periodType, setPeriodType] = useState<ExportPeriodOption>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [vendorFilter, setVendorFilter] = useState<'ALL' | 'KINETIX' | 'VERTEX' | 'APEX'>('ALL');
  const [unitTypeFilter, setUnitTypeFilter] = useState<'ALL' | 'Elevator' | 'Eskalator'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setExportType(defaultExportType);
      setErrorMsg('');
    }
  }, [isOpen, defaultExportType]);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    setLoading(true);
    try {
      if (exportType === 'part-summary') {
        await downloadPartSummaryExcel(
          vendorFilter !== 'ALL' ? { vendor_group: vendorFilter } : {}
        );
        onClose();
        return;
      }

      if (exportType === 'unit-summary') {
        await downloadUnitSummaryExcel(
          vendorFilter !== 'ALL' ? { vendor_group: vendorFilter } : {}
        );
        onClose();
        return;
      }

      const params: Record<string, any> = {
        vendor: vendorFilter
      };

      if (unitTypeFilter !== 'ALL') params.unit_type = unitTypeFilter;
      if (sourceFilter !== 'ALL') params.source_category = sourceFilter;

      if (periodType === 'today') {
        const today = getWIBDate();
        params.start_date = today;
        params.end_date = today;
      } else if (periodType === 'yesterday') {
        const now = new Date();
        const y = new Date(now);
        y.setDate(now.getDate() - 1);
        const yStr = getWIBDate(y);
        params.start_date = yStr;
        params.end_date = yStr;
      } else if (periodType === 'week') {
        const now = new Date();
        const today = getWIBDate(now);
        const weekAgo = new Date(now);
        weekAgo.setDate(now.getDate() - 7);
        params.start_date = getWIBDate(weekAgo);
        params.end_date = today;
      } else if (periodType === 'month') {
        const now = new Date();
        const today = getWIBDate(now);
        const monthAgo = new Date(now);
        monthAgo.setDate(now.getDate() - 30);
        params.start_date = getWIBDate(monthAgo);
        params.end_date = today;
      } else if (periodType === 'this_month') {
        const today = getWIBDate();
        params.start_date = `${today.slice(0, 7)}-01`;
        params.end_date = today;
      } else if (periodType === 'custom') {
        if (!startDate || !endDate) {
          setErrorMsg('Please select both Start Date and End Date.');
          setLoading(false);
          return;
        }
        if (startDate > endDate) {
          setErrorMsg('Start Date cannot be later than End Date.');
          setLoading(false);
          return;
        }
        params.start_date = startDate;
        params.end_date = endDate;
      }

      await downloadPartExportExcel(params);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to export Excel report.');
    } finally {
      setLoading(false);
    }
  };

  const exportTypeOptions: Array<{
    id: PartExportType;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'reports',
      label: 'All Part Reports',
      desc: 'Detailed logs & qty',
      icon: ClipboardList
    },
    {
      id: 'part-summary',
      label: 'Part Summary',
      desc: 'Escalator & Elevator',
      icon: TableProperties
    },
    {
      id: 'unit-summary',
      label: 'Unit Summary',
      desc: 'Rank & repeat by unit',
      icon: Layers
    }
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Export Part Replacement (.xlsx)"
      subtitle="Export detailed reports, Part Summary, or Unit Summary to Excel"
      maxWidth="lg"
    >
      <form onSubmit={handleExport} className="space-y-4 text-xs">
        {errorMsg && (
          <div className="p-3 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[12px] text-xs text-[#C53B49] font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Export Type Selector */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#0F172A]">Export Format</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {exportTypeOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = exportType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExportType(opt.id)}
                  className={`p-2.5 rounded-[12px] border text-left transition-all cursor-pointer flex items-start gap-2 ${
                    isSelected
                      ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                      : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      isSelected ? 'text-white' : 'text-[#0F766E]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-xs leading-tight">{opt.label}</div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        isSelected ? 'text-white/85' : 'text-[#64748B]'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary Sheet Notice */}
        {exportType !== 'reports' && (
          <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[12px] text-[11px] text-[#64748B] leading-relaxed">
            {exportType === 'part-summary' ? (
              <span>
                Generates an Excel workbook with separate <strong className="text-[#0F172A]">Escalator Part Summary</strong> and{' '}
                <strong className="text-[#0F172A]">Elevator Part Summary</strong> sheets (all parts, unit coverage, repeat replacements, first/latest date, and last 12 months).
              </span>
            ) : (
              <span>
                Generates an Excel workbook with separate <strong className="text-[#0F172A]">Escalator Unit Summary</strong> and{' '}
                <strong className="text-[#0F172A]">Elevator Unit Summary</strong> sheets (all units, total &amp; repeat replacements, part types, latest date, last 12 months, and rank).
              </span>
            )}
          </div>
        )}

        {/* Period */}
        {exportType === 'reports' && (
          <>
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#0F172A]">Report Period</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'all', label: 'All Time' },
                  { id: 'this_month', label: 'This Month' },
                  { id: 'month', label: 'Last 30 Days' },
                  { id: 'custom', label: 'Custom Range' }
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriodType(p.id as ExportPeriodOption)}
                    className={`py-2 px-3 rounded-[10px] border text-xs font-bold transition-all cursor-pointer ${
                      periodType === p.id
                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                        : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] text-[#64748B] font-semibold mr-1">Quick:</span>
                {[
                  { id: 'today', label: 'Today' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: 'week', label: 'Last 7 Days' }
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

            {periodType === 'custom' && (
              <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[12px] space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-[#0F172A] text-xs">
                  <Calendar className="w-4 h-4 text-[#0F766E]" />
                  <span>Date Range</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#64748B] mb-1">Start Date</label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full text-xs font-mono px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#1E293B] focus:outline-none focus:border-[#0D9488]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#64748B] mb-1">End Date</label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full text-xs font-mono px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#1E293B] focus:outline-none focus:border-[#0D9488]"
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Vendor Filter */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#0F172A]">Vendor</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['ALL', 'KINETIX', 'VERTEX', 'APEX'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVendorFilter(v)}
                className={`py-2 px-3 text-xs font-bold rounded-[10px] border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  vendorFilter === v
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                    : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                }`}
              >
                <span>{v === 'ALL' ? 'All Vendors' : v}</span>
                {vendorFilter === v && <Check className="w-3 h-3 stroke-[3]" />}
              </button>
            ))}
          </div>
        </div>

        {/* Unit Type & Source */}
        {exportType === 'reports' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">Unit Type</label>
              <select
                value={unitTypeFilter}
                onChange={(e) => setUnitTypeFilter(e.target.value as any)}
                className="w-full text-xs px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] font-semibold text-[#1E293B] focus:outline-none focus:border-[#0D9488]"
              >
                <option value="ALL">All Unit Types</option>
                <option value="Elevator">Elevator</option>
                <option value="Eskalator">Escalator</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">Report Source</label>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] font-semibold text-[#1E293B] focus:outline-none focus:border-[#0D9488]"
              >
                <option value="ALL">All Sources</option>
                <option value="Call Center">Call Center</option>
                <option value="Preventive Maintenance">Preventive Maintenance</option>
                <option value="Finding/Corrective Maintenance">Finding/Corrective Maintenance</option>
              </select>
            </div>
          </div>
        )}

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
                <span>Preparing Excel...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Excel (.xlsx)</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
