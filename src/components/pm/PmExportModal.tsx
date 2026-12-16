import React, { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { downloadPmExportExcel } from '../../services/api.js';

interface PmExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PmExportModal: React.FC<PmExportModalProps> = ({ isOpen, onClose }) => {
  const [unitType, setUnitType] = useState<'ALL' | 'Eskalator' | 'Elevator'>('ALL');
  const [vendorGroup, setVendorGroup] = useState<'all' | 'bsl' | 'mjee' | 'fujitec'>('all');
  const [approvalStatus, setApprovalStatus] = useState('');
  const [findingStatus, setFindingStatus] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const handleExport = () => {
    downloadPmExportExcel({
      unit_type: unitType !== 'ALL' ? unitType : undefined,
      vendor_group: vendorGroup !== 'all' ? vendorGroup : undefined,
      approval_status: approvalStatus || undefined,
      finding_status: findingStatus !== 'all' ? findingStatus : undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined
    });
    onClose();
  };

  const selectClass =
    'h-10 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] font-mono text-xs text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Export Preventive Maintenance"
      subtitle="Download PM reports as a multi-sheet Excel workbook (Summary, PM Log, Findings & Part Replacements)."
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
              Unit Type
            </span>
            <select
              value={unitType}
              onChange={(e) => setUnitType(e.target.value as 'ALL' | 'Eskalator' | 'Elevator')}
              className={selectClass}
            >
              <option value="ALL">All Units (Escalator &amp; Elevator)</option>
              <option value="Eskalator">Escalator Only</option>
              <option value="Elevator">Elevator Only</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
              Vendor
            </span>
            <select
              value={vendorGroup}
              onChange={(e) =>
                setVendorGroup(e.target.value as 'all' | 'bsl' | 'mjee' | 'fujitec')
              }
              className={selectClass}
            >
              <option value="all">All Vendors</option>
              <option value="kinetix">Kinetix</option>
              <option value="vertex">Vertex</option>
              <option value="fujitec">FUJITEC</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
              Approval Status
            </span>
            <select
              value={approvalStatus}
              onChange={(e) => setApprovalStatus(e.target.value)}
              className={selectClass}
            >
              <option value="">All Approval Status</option>
              <option value="Approved">Approved Only</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Rejected">Rejected</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
              Finding Status
            </span>
            <select
              value={findingStatus}
              onChange={(e) => setFindingStatus(e.target.value)}
              className={selectClass}
            >
              <option value="all">All Findings</option>
              <option value="yes">Has Findings</option>
              <option value="none">No Findings</option>
              <option value="unknown">Not Yet Known</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
              From PM Date
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={selectClass}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
              To PM Date
            </span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={selectClass}
            />
          </label>
        </div>

        <div className="bg-[#F5F5F0] dark:bg-[#1C1C24] border-l-4 border-[#D8FF00] p-3 flex items-start gap-2.5 text-xs text-[#0E0E11] dark:text-[#F4F4F6]">
          <FileSpreadsheet className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
          <span>
            Workbook contains 3 sheets: <b className="font-mono">PM Summary</b>,{' '}
            <b className="font-mono">PM Reports Log</b>, and{' '}
            <b className="font-mono">Findings &amp; Parts</b>.
          </span>
        </div>

        <div className="pt-3 border-t-2 border-[#D4D4CC] dark:border-[#2F2F3D] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#1E1E26] text-xs font-display font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#F4F4F6] cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="zzz-chamfer-sm zzz-tactical-press inline-flex items-center gap-1.5 px-5 py-2 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] zzz-ink-on-volt border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] text-xs font-display font-black uppercase tracking-wider cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download Excel (.xlsx)
          </button>
        </div>
      </div>
    </Modal>
  );
};
