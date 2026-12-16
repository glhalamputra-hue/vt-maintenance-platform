import React, { useState, useEffect } from 'react';
import { Calendar, Check, Download, Loader2, AlertTriangle } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { downloadCategoryExportExcel } from '../../services/api.js';

interface CategoryExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCategory?: 'all' | 'Breakdown' | 'Inconvenience' | 'Eksternal' | 'uncategorized';
}

export const CategoryExportModal: React.FC<CategoryExportModalProps> = ({
  isOpen,
  onClose,
  defaultCategory = 'all'
}) => {
  const [category, setCategory] = useState<'all' | 'Breakdown' | 'Inconvenience' | 'Eksternal' | 'uncategorized'>(
    defaultCategory
  );
  const [period, setPeriod] = useState<'all' | 'today' | 'week' | 'this_month' | 'month' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [vendorGroup, setVendorGroup] = useState<'ALL' | 'VERTEX' | 'APEX' | 'KINETIX'>('ALL');
  const [unitType, setUnitType] = useState<'ALL' | 'Elevator' | 'Eskalator'>('ALL');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCategory(defaultCategory);
      setErrorMsg('');
    }
  }, [isOpen, defaultCategory]);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (period === 'custom') {
      if (!startDate || !endDate) {
        setErrorMsg('Please select both Start Date and End Date.');
        return;
      }
      if (startDate > endDate) {
        setErrorMsg('Start Date cannot be later than End Date.');
        return;
      }
    }

    const params: Record<string, any> = {
      category,
      period
    };
    if (period === 'custom') {
      params.start_date = startDate;
      params.end_date = endDate;
    }
    if (vendorGroup !== 'ALL') params.vendor_group = vendorGroup;
    if (unitType !== 'ALL') params.unit_type = unitType;

    setLoading(true);
    try {
      await downloadCategoryExportExcel(params);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to export report category Excel.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Export Report Category (.xlsx)"
      subtitle="Exports 2-sheet Excel workbook (Category Summary + Category Reports)"
      maxWidth="md"
    >
      <form onSubmit={handleExport} className="space-y-4 text-xs">
        {errorMsg && (
          <div className="p-3 bg-[#F43F5E]/15 border-2 border-[#F43F5E] text-xs text-[#BE123C] dark:text-[#FB7185] font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Info Strip */}
        <div className="p-2.5 bg-[#F5F5F0] dark:bg-[#1C1C24] border-l-4 border-[#FF5A1F] border-y border-r border-y-[#D4D4CC] border-r-[#D4D4CC] dark:border-y-[#2F2F3D] dark:border-r-[#2F2F3D] text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
          Workbook output includes <strong className="text-[#0E0E11] dark:text-[#F4F4F6]">Category Summary</strong> KPI breakdown &amp; filtered <strong className="text-[#0E0E11] dark:text-[#F4F4F6]">Report Logs</strong>.
        </div>

        {/* Category Filter */}
        <div className="space-y-1.5">
          <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6]">
            Report Category
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { id: 'all', label: 'All Categorized' },
              { id: 'Breakdown', label: 'Breakdown Only' },
              { id: 'Inconvenience', label: 'Inconvenience' },
              { id: 'Eksternal', label: 'External' },
              { id: 'uncategorized', label: 'Need Category' }
            ].map((opt) => {
              const isSelected = category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id as any)}
                  className={`zzz-chamfer-sm py-2 px-2.5 text-[11px] font-display font-black uppercase tracking-wider border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    isSelected
                      ? opt.id === 'Breakdown'
                        ? 'bg-[#FF5A1F] text-[#0E0E11] border-[#0E0E11] shadow-[2px_2px_0px_#000000]'
                        : 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt border-[#0E0E11] shadow-[2px_2px_0px_#000000]'
                      : 'bg-white dark:bg-[#1E1E26] text-[#0E0E11] dark:text-[#F4F4F6] border-[#1C1C22] dark:border-[#2F2F3D] hover:border-[#FF5A1F]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3 h-3 shrink-0 stroke-[3]" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Period Selection */}
        <div className="space-y-1.5">
          <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6]">
            Period
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'Last 7 Days' },
              { id: 'this_month', label: 'This Month' },
              { id: 'month', label: 'Last 30 Days' },
              { id: 'custom', label: 'Custom Range' }
            ].map((p) => {
              const isSelected = period === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id as any)}
                  className={`zzz-chamfer-sm px-3 py-1.5 text-[11px] font-display font-black uppercase tracking-wider border-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#FF5A1F] text-[#0E0E11] border-[#0E0E11] shadow-[2px_2px_0px_#000000]'
                      : 'bg-white dark:bg-[#1E1E26] text-[#0E0E11] dark:text-[#F4F4F6] border-[#1C1C22] dark:border-[#2F2F3D] hover:border-[#FF5A1F]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {period === 'custom' && (
          <div className="p-3 bg-[#F5F5F0] dark:bg-[#1C1C24] border-2 border-[#1C1C22] dark:border-[#2F2F3D] space-y-2">
            <div className="flex items-center gap-1.5 font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6]">
              <Calendar className="w-3.5 h-3.5 text-[#FF5A1F]" />
              <span>Custom Date Range</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8] mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2 bg-white dark:bg-[#121216] border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8] mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2 bg-white dark:bg-[#121216] border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Vendor & Unit Type Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6] mb-1.5">
              Vendor
            </label>
            <select
              value={vendorGroup}
              onChange={(e) => setVendorGroup(e.target.value as any)}
              className="w-full text-xs font-bold px-3 py-2 bg-white dark:bg-[#121216] border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
            >
              <option value="ALL">All Vendors</option>
              <option value="VERTEX">Vertex</option>
              <option value="APEX">ApexLift</option>
              <option value="KINETIX">Kinetix</option>
            </select>
          </div>
          <div>
            <label className="block font-display text-[11px] font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6] mb-1.5">
              Unit Type
            </label>
            <select
              value={unitType}
              onChange={(e) => setUnitType(e.target.value as any)}
              className="w-full text-xs font-bold px-3 py-2 bg-white dark:bg-[#121216] border-2 border-[#1C1C22] dark:border-[#2F2F3D] text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#FF5A1F]"
            >
              <option value="ALL">All Unit Types</option>
              <option value="Elevator">Elevator</option>
              <option value="Eskalator">Escalator</option>
            </select>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t-2 border-[#D4D4CC] dark:border-[#2F2F3D]">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="zzz-chamfer-sm px-4 py-2 font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6] bg-[#F5F5F0] dark:bg-[#1E1E26] hover:border-[#FF5A1F] border-2 border-[#1C1C22] dark:border-[#2F2F3D] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="zzz-chamfer-sm zzz-tactical-press inline-flex items-center gap-1.5 px-5 py-2 font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] bg-[#FF5A1F] hover:bg-[#FF7340] border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Preparing Excel...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Excel</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
