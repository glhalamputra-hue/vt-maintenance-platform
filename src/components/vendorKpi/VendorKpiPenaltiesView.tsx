import React, { useMemo, useState } from 'react';
import { Edit3, ExternalLink, Plus, Trash2 } from 'lucide-react';
import {
  CorrectiveActionItem,
  PenaltyItemRow,
  formatEquipmentDisplay,
  formatIdr
} from '../../types/vendorKpi';

interface VendorKpiPenaltiesViewProps {
  periodLabel?: string;
  penaltiesSummary: {
    estimatedExposure: number;
    verifiedPenalty: number;
    appliedPenalty: number;
    pendingCalculationCount: number;
  };
  penaltyItems: PenaltyItemRow[];
  correctiveActions: CorrectiveActionItem[];
  isAdminOrCoordinator: boolean;
  onSelectTicket?: (ticketId: number) => void;
  onOpenPenaltyVerifyModal: (item: PenaltyItemRow) => void;
  onOpenCreateActionModal: () => void;
  onOpenEditActionModal: (action: CorrectiveActionItem) => void;
  onDeleteAction: (id: number) => void;
}

function getPenaltyStatusMeta(status: PenaltyItemRow['status']): { label: string; cls: string } {
  switch (status) {
    case 'applied':
      return { label: 'Applied', cls: 'text-[#B91C1C] dark:text-[#F87171]' };
    case 'verified':
      return { label: 'Verified', cls: 'text-[#1D4ED8] dark:text-[#60A5FA]' };
    case 'estimated':
      return { label: 'Estimasi', cls: 'text-[#B45309] dark:text-[#FBBF24]' };
    case 'waived':
      return { label: 'Dibebaskan', cls: 'text-[#15803D] dark:text-[#4ADE80]' };
    default:
      return { label: 'Pending', cls: 'text-[#B45309] dark:text-[#FBBF24]' };
  }
}

function getActionStatusTextClass(status: CorrectiveActionItem['status']): string {
  switch (status) {
    case 'Closed':
      return 'text-[#15803D] dark:text-[#4ADE80]';
    case 'Overdue':
      return 'text-[#B91C1C] dark:text-[#F87171]';
    case 'In Progress':
      return 'text-[#1D4ED8] dark:text-[#60A5FA]';
    default:
      return 'text-[#B45309] dark:text-[#FBBF24]';
  }
}

export const VendorKpiPenaltiesView: React.FC<VendorKpiPenaltiesViewProps> = ({
  periodLabel,
  penaltiesSummary,
  penaltyItems,
  correctiveActions,
  isAdminOrCoordinator,
  onSelectTicket,
  onOpenPenaltyVerifyModal,
  onOpenCreateActionModal,
  onOpenEditActionModal,
  onDeleteAction
}) => {
  const [actionStatusFilter, setActionStatusFilter] = useState<'ALL' | CorrectiveActionItem['status']>('ALL');

  const filteredActions = useMemo(() => {
    if (actionStatusFilter === 'ALL') return correctiveActions;
    return correctiveActions.filter(a => a.status === actionStatusFilter);
  }, [correctiveActions, actionStatusFilter]);

  return (
    <div className="space-y-6">
      {/* 4 Clean Summary Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0] dark:divide-[#243B55]">
        {[
          {
            label: 'Estimasi Penalti',
            value: formatIdr(penaltiesSummary.estimatedExposure),
            accent: 'text-[#B45309] dark:text-[#FBBF24]'
          },
          {
            label: 'Terverifikasi',
            value: formatIdr(penaltiesSummary.verifiedPenalty),
            accent: 'text-[#1D4ED8] dark:text-[#60A5FA]'
          },
          {
            label: 'Diterapkan',
            value: formatIdr(penaltiesSummary.appliedPenalty),
            accent: 'text-[#B91C1C] dark:text-[#F87171]'
          },
          {
            label: 'Menunggu Tarif',
            value: String(penaltiesSummary.pendingCalculationCount),
            accent: 'text-[#0F172A] dark:text-[#F0FDFA]'
          }
        ].map((stat, i) => (
          <div key={i} className="p-4">
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">{stat.label}</div>
            <div className={`text-xl font-bold font-mono tabular-nums mt-1 ${stat.accent}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </section>

      {/* Penalty Breakdown Table */}
      <section className="bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#243B55] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F0FDFA]">
            Daftar Penalti {periodLabel ? `(${periodLabel})` : ''}
          </h3>
          <span className="text-xs font-mono text-[#64748B] dark:text-[#94A3B8]">
            {penaltyItems.length} item
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#132238] text-[#64748B] dark:text-[#94A3B8] font-medium">
                <th className="py-2.5 pl-4 pr-3">Vendor</th>
                <th className="py-2.5 px-3">KPI</th>
                <th className="py-2.5 px-3">Periode</th>
                <th className="py-2.5 px-3 text-right">Nominal</th>
                <th className="py-2.5 px-3 text-right">Status</th>
                {isAdminOrCoordinator && <th className="py-2.5 pl-3 pr-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#243B55]">
              {penaltyItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdminOrCoordinator ? 6 : 5}
                    className="py-8 text-center text-[#64748B] dark:text-[#94A3B8]"
                  >
                    Tidak ada penalti pada periode ini.
                  </td>
                </tr>
              ) : (
                penaltyItems.map(p => {
                  const statusMeta = getPenaltyStatusMeta(p.status);
                  const displayAmount =
                    p.status === 'applied'
                      ? p.appliedAmount
                      : p.status === 'verified'
                      ? p.verifiedAmount
                      : p.status === 'estimated'
                      ? p.estimatedAmount
                      : null;
                  return (
                    <tr
                      key={`${p.scopeCode}-${p.kpiCode}-${p.evaluationPeriodKey}`}
                      className="hover:bg-[#F8FAFC]/70 dark:hover:bg-[#132238]/60"
                    >
                      <td className="py-2.5 pl-4 pr-3 whitespace-nowrap">
                        <div className="font-medium text-[#0F172A] dark:text-[#F0FDFA]">{p.vendorName}</div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {formatEquipmentDisplay(p.equipmentType)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-[#0F172A] dark:text-[#F0FDFA]">{p.kpiName}</div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate max-w-xs" title={p.pendingReason || p.basisSummary}>
                          {p.basisSummary}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                        {p.evaluationPeriodLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F0FDFA] whitespace-nowrap">
                        {p.status === 'waived'
                          ? 'Rp0'
                          : displayAmount !== null
                          ? formatIdr(displayAmount)
                          : 'Pending'}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <span className={`font-semibold ${statusMeta.cls}`}>{statusMeta.label}</span>
                      </td>
                      {isAdminOrCoordinator && (
                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenPenaltyVerifyModal(p)}
                            className="text-[#2563EB] dark:text-[#60A5FA] hover:underline font-medium cursor-pointer"
                          >
                            Verifikasi
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Corrective Action Register */}
      <section className="bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#243B55] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F0FDFA]">
            Tindakan Korektif ({filteredActions.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-[5px] border border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#0B1524] text-[11px]">
              {(['ALL', 'Open', 'In Progress', 'Overdue', 'Closed'] as const).map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setActionStatusFilter(st)}
                  className={`px-2 py-1 rounded-[4px] font-medium cursor-pointer transition-colors ${
                    actionStatusFilter === st
                      ? 'bg-white dark:bg-[#1B2B41] text-[#0F172A] dark:text-[#F0FDFA]'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {st === 'ALL' ? 'Semua' : st}
                </button>
              ))}
            </div>
            {isAdminOrCoordinator && (
              <button
                type="button"
                onClick={onOpenCreateActionModal}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#132238] text-[#64748B] dark:text-[#94A3B8] font-medium">
                <th className="py-2.5 pl-4 pr-3">Vendor &amp; KPI</th>
                <th className="py-2.5 px-3">Unit</th>
                <th className="py-2.5 px-3 min-w-[200px]">Tindakan</th>
                <th className="py-2.5 px-3">PIC</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Tenggat</th>
                <th className="py-2.5 px-3 text-right">Status</th>
                {isAdminOrCoordinator && <th className="py-2.5 pl-3 pr-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#243B55]">
              {filteredActions.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdminOrCoordinator ? 7 : 6}
                    className="py-8 text-center text-[#64748B] dark:text-[#94A3B8]"
                  >
                    Belum ada tindakan korektif.
                  </td>
                </tr>
              ) : (
                filteredActions.map(act => (
                  <tr key={act.id} className="hover:bg-[#F8FAFC]/70 dark:hover:bg-[#132238]/60">
                    <td className="py-2.5 pl-4 pr-3">
                      <div className="font-medium text-[#0F172A] dark:text-[#F0FDFA]">{act.vendor_name}</div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {act.kpi_name}
                        {act.source_ticket_id && act.source_ticket_number && (
                          <button
                            type="button"
                            onClick={() => onSelectTicket?.(act.source_ticket_id!)}
                            className="ml-1.5 inline-flex items-center gap-0.5 font-mono text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                          >
                            #{act.source_ticket_number}
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#0F172A] dark:text-[#F0FDFA] whitespace-nowrap">
                      {act.unit_code || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-[#0F172A] dark:text-[#F0FDFA]">{act.corrective_action}</div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate max-w-xs">
                        {act.root_cause}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-[#0F172A] dark:text-[#F0FDFA]">
                      {act.pic}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                      {act.due_date}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span className={`font-semibold ${getActionStatusTextClass(act.status)}`}>
                        {act.status}
                      </span>
                    </td>
                    {isAdminOrCoordinator && (
                      <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenEditActionModal(act)}
                            className="p-1 rounded-[4px] text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F0FDFA] cursor-pointer"
                            title="Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAction(act.id)}
                            className="p-1 rounded-[4px] text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
