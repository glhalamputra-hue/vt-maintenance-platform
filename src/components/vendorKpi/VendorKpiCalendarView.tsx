import React, { useState } from 'react';
import { Database } from 'lucide-react';
import { Modal } from '../common/Modal';
import {
  AnnualCalendarMonthCell,
  AnnualCalendarRow,
  SCOPE_ORDER,
  SCOPE_SHORT_LABELS,
  VendorScopeCode,
  getCalendarCellClass,
  getKpiStatusLabel,
  getKpiStatusTextClass
} from '../../types/vendorKpi';

interface VendorKpiCalendarViewProps {
  activeScope: VendorScopeCode;
  onSelectScope: (scope: VendorScopeCode) => void;
  selectedYear: number;
  selectedMonth: number;
  annualCalendars: Record<VendorScopeCode, AnnualCalendarRow[]>;
  isAdminOrCoordinator: boolean;
  onJumpToMonth: (month: number) => void;
  onOpenRecordModal?: (scope: VendorScopeCode, kpiCode: string) => void;
}

const MONTH_HEADERS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const VendorKpiCalendarView: React.FC<VendorKpiCalendarViewProps> = ({
  activeScope,
  onSelectScope,
  selectedYear,
  selectedMonth,
  annualCalendars,
  isAdminOrCoordinator,
  onJumpToMonth,
  onOpenRecordModal
}) => {
  const [selectedCell, setSelectedCell] = useState<{
    row: AnnualCalendarRow;
    cell: AnnualCalendarMonthCell;
  } | null>(null);

  const calendarRows = annualCalendars[activeScope] || [];

  return (
    <div className="space-y-4">
      <section className="bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px] overflow-hidden">
        {/* Scope Tabs + Compact Legend */}
        <div className="px-4 pt-3 border-b border-[#E2E8F0] dark:border-[#243B55] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto -mb-px">
            {SCOPE_ORDER.map(sc => {
              const isActive = activeScope === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  onClick={() => onSelectScope(sc)}
                  className={`px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#2563EB] text-[#0F172A] dark:text-[#F0FDFA]'
                      : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F0FDFA]'
                  }`}
                >
                  {SCOPE_SHORT_LABELS[sc]}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pb-2.5 lg:pb-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#16A34A]" /> Patuh
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#F59E0B]" /> Di Batas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#DC2626]" /> Breach
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#E2E8F0] dark:bg-[#1E2E45]" /> Belum
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#132238] text-[#64748B] dark:text-[#94A3B8] font-medium">
                <th className="py-2.5 pl-4 pr-3 text-left min-w-[220px]">KPI ({selectedYear})</th>
                {MONTH_HEADERS.map((m, idx) => (
                  <th
                    key={m}
                    className={`py-2.5 px-1 text-center w-11 ${
                      idx + 1 === selectedMonth
                        ? 'text-[#2563EB] dark:text-[#60A5FA]'
                        : ''
                    }`}
                  >
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#243B55]">
              {calendarRows.map(row => (
                <tr key={row.kpiCode} className="hover:bg-[#F8FAFC]/70 dark:hover:bg-[#132238]/60">
                  <td className="py-2 pl-4 pr-3">
                    <div className="font-medium text-[#0F172A] dark:text-[#F0FDFA]">{row.kpiName}</div>
                    <div className="font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                      {row.kpiCode}
                    </div>
                  </td>
                  {row.months.map(cell => {
                    const shortCode =
                      cell.status === 'Compliant'
                        ? 'OK'
                        : cell.status === 'At Limit'
                        ? 'LIM'
                        : cell.status === 'Breached'
                        ? 'BR'
                        : cell.status === 'In Progress'
                        ? 'IP'
                        : cell.status === 'Unverified'
                        ? '?'
                        : '·';
                    return (
                      <td
                        key={cell.month}
                        className={`p-1 text-center ${
                          cell.month === selectedMonth ? 'bg-[#2563EB]/5' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCell({ row, cell })}
                          title={`${row.kpiName} · ${cell.monthLabel} ${selectedYear}: ${getKpiStatusLabel(cell.status)} (${cell.actualDisplay})`}
                          className={`w-full h-7 rounded-[4px] border text-[10px] font-mono font-semibold transition-all cursor-pointer flex items-center justify-center ${getCalendarCellClass(
                            cell.status
                          )}`}
                        >
                          {shortCode}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        isOpen={Boolean(selectedCell)}
        onClose={() => setSelectedCell(null)}
        title={selectedCell ? selectedCell.row.kpiName : ''}
        subtitle={
          selectedCell
            ? `${SCOPE_SHORT_LABELS[activeScope]} · ${selectedCell.cell.evaluationPeriodLabel}`
            : ''
        }
        maxWidth="md"
      >
        {selectedCell && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-[6px] border border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#132238]">
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Aktual</div>
                <div className="text-base font-bold font-mono text-[#0F172A] dark:text-[#F0FDFA] mt-0.5">
                  {selectedCell.cell.actualDisplay}
                </div>
              </div>
              <div className="p-3 rounded-[6px] border border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#132238]">
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Target</div>
                <div className="text-base font-bold font-mono text-[#0F172A] dark:text-[#F0FDFA] mt-0.5">
                  {selectedCell.cell.targetDisplay}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between py-2 border-y border-[#E2E8F0] dark:border-[#243B55]">
              <span className="text-[#64748B] dark:text-[#94A3B8]">Status</span>
              <span className={`font-semibold ${getKpiStatusTextClass(selectedCell.cell.status)}`}>
                {getKpiStatusLabel(selectedCell.cell.status)}
              </span>
            </div>

            <p className="text-[#475569] dark:text-[#9FB9D3] leading-relaxed">
              {selectedCell.cell.statusReason}
            </p>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#243B55]">
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="px-3 py-1.5 rounded-[5px] border border-[#E2E8F0] dark:border-[#243B55] text-xs font-medium text-[#475569] dark:text-[#9FB9D3] cursor-pointer"
              >
                Tutup
              </button>
              {isAdminOrCoordinator && onOpenRecordModal && (
                <button
                  type="button"
                  onClick={() => {
                    const code = selectedCell.row.kpiCode;
                    onJumpToMonth(selectedCell.cell.month);
                    setSelectedCell(null);
                    onOpenRecordModal(activeScope, code);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] border border-[#E2E8F0] dark:border-[#243B55] text-xs font-medium text-[#0F172A] dark:text-[#F0FDFA] cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5 text-[#2563EB]" />
                  Input Data
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onJumpToMonth(selectedCell.cell.month);
                  setSelectedCell(null);
                }}
                className="px-3 py-1.5 rounded-[5px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer"
              >
                Lihat {selectedCell.cell.monthLabel} {selectedYear}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
