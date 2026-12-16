import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  ExternalLink,
  FileText,
  Plus,
  ShieldCheck,
  X
} from 'lucide-react';
import { motion } from 'motion/react';
import { SPRING_BOUNCY, SPRING_SNAPPY } from '../common/PlayfulMotion';
import {
  EvaluatedKpiItem,
  KpiStatus,
  SCOPE_ORDER,
  SCOPE_SHORT_LABELS,
  VendorKpiPeriodMode,
  VendorScopeCode,
  formatIdr,
  getKpiStatusLabel,
  getKpiStatusTextClass
} from '../../types/vendorKpi';

interface VendorKpiScorecardProps {
  periodMode: VendorKpiPeriodMode;
  periodLabel: string;
  activeScope: VendorScopeCode;
  onSelectScope: (scope: VendorScopeCode) => void;
  scorecardsByScope: Record<VendorScopeCode, EvaluatedKpiItem[]>;
  categoryFilter: string;
  onCategoryFilterChange: (cat: string) => void;
  isAdminOrCoordinator: boolean;
  onSelectTicket?: (ticketId: number) => void;
  onSelectMonth?: (month: number) => void;
  onOpenRecordModal: (scopeCode: VendorScopeCode, kpiCode: string) => void;
  onOpenVerifyRuleModal: (kpiCode: string) => void;
  onOpenCreateActionModal: (item: EvaluatedKpiItem) => void;
}

type SimpleStatusFilter = 'all' | 'issues' | 'compliant' | 'nodata';

const FREQ_ID: Record<string, string> = {
  Monthly: 'Bulanan',
  Quarterly: 'Triwulan',
  Semiannual: 'Semester',
  Yearly: 'Tahunan',
  Unverified: 'Unverified'
};

const CATEGORY_SHORT: Record<string, string> = {
  'Maintenance & Service Compliance': 'Maintenance & PM',
  Responsiveness: 'Response Time',
  'Reliability & Availability': 'Breakdown & Availability',
  'Safety & User Impact': 'Safety & Insiden',
  'Reporting & Governance': 'Pelaporan & Audit'
};

function getMiniBarColor(status: KpiStatus): string {
  switch (status) {
    case 'Compliant':
      return 'bg-[#16A34A]';
    case 'At Limit':
      return 'bg-[#F59E0B]';
    case 'Breached':
      return 'bg-[#DC2626]';
    case 'In Progress':
      return 'bg-[#2563EB]';
    case 'Unverified':
      return 'bg-[#F59E0B]/45';
    default:
      return 'bg-[#E2E8F0] dark:bg-[#1E2E45]';
  }
}

export const VendorKpiScorecard: React.FC<VendorKpiScorecardProps> = ({
  periodMode,
  periodLabel,
  activeScope,
  onSelectScope,
  scorecardsByScope,
  categoryFilter,
  onCategoryFilterChange,
  isAdminOrCoordinator,
  onSelectTicket,
  onSelectMonth,
  onOpenRecordModal,
  onOpenVerifyRuleModal,
  onOpenCreateActionModal
}) => {
  const [statusFilter, setStatusFilter] = useState<SimpleStatusFilter>('all');
  const [expandedKpi, setExpandedKpi] = useState<string | null>(null);
  const [showContractRulesFor, setShowContractRulesFor] = useState<Record<string, boolean>>({});

  const items = scorecardsByScope[activeScope] || [];
  const isYearly = periodMode === 'yearly';

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      if (categoryFilter !== 'all' && item.kpiCategory !== categoryFilter) return false;
      if (statusFilter === 'issues') {
        return item.status === 'Breached' || item.status === 'At Limit' || item.status === 'Unverified';
      }
      if (statusFilter === 'compliant') {
        return item.status === 'Compliant';
      }
      if (statusFilter === 'nodata') {
        return item.status === 'No Data' || item.status === 'Not Due' || item.status === 'In Progress';
      }
      return true;
    });
  }, [items, categoryFilter, statusFilter]);

  const toggleExpand = (code: string) => {
    setExpandedKpi(prev => (prev === code ? null : code));
  };

  const colCount = isYearly ? 5 : 4;

  return (
    <section className="bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px] overflow-hidden">
      {/* Scope Tabs + Simple Segmented Status Filter */}
      <div className="px-4 pt-3 border-b border-[#E2E8F0] dark:border-[#243B55] flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto -mb-px">
          {SCOPE_ORDER.map(sc => {
            const scItems = scorecardsByScope[sc] || [];
            const breaches = scItems.filter(k => k.status === 'Breached').length;
            const isActive = sc === activeScope;
            return (
              <button
                key={sc}
                type="button"
                onClick={() => {
                  onSelectScope(sc);
                  setExpandedKpi(null);
                }}
                className={`relative px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'text-[#0F172A] dark:text-[#F0FDFA]'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F0FDFA]'
                }`}
              >
                <span>{SCOPE_SHORT_LABELS[sc]}</span>
                {breaches > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                    ({breaches})
                  </span>
                )}
                {isActive && (
                  <motion.span
                    layoutId="vt-scorecard-scope-underline"
                    transition={SPRING_BOUNCY}
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#2563EB] rounded-full pointer-events-none"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-2.5 md:pb-1">
          {categoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onCategoryFilterChange('all')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#F1F5F9] dark:bg-[#1B2B41] text-[11px] text-[#0F172A] dark:text-[#F0FDFA] cursor-pointer"
            >
              {CATEGORY_SHORT[categoryFilter] || categoryFilter}
              <X className="w-3 h-3 text-[#64748B]" />
            </button>
          )}

          <div className="inline-flex items-center p-0.5 rounded-[6px] border border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#0B1524] text-[11px]">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'issues', label: 'Bermasalah' },
                { id: 'compliant', label: 'Patuh' },
                { id: 'nodata', label: 'Belum Ada Data' }
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`relative px-2.5 py-1 rounded-[5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === opt.id
                    ? 'text-[#0F172A] dark:text-[#F0FDFA]'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F0FDFA]'
                }`}
              >
                {statusFilter === opt.id && (
                  <motion.span
                    layoutId="vt-scorecard-status-pill"
                    transition={SPRING_BOUNCY}
                    className="absolute inset-0 rounded-[5px] bg-white dark:bg-[#1B2B41] shadow-2xs pointer-events-none"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Clean, Airy Scorecard Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#132238] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              <th className="py-2.5 pl-4 pr-3 min-w-[240px]">KPI ({periodLabel})</th>
              {isYearly && <th className="py-2.5 px-3 whitespace-nowrap">Jan – Des</th>}
              <th className="py-2.5 px-3 text-right whitespace-nowrap">Aktual</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">Target</th>
              <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#243B55] text-xs">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={colCount} className="py-8 text-center text-[#64748B] dark:text-[#94A3B8]">
                  Tidak ada KPI untuk filter ini.
                </td>
              </tr>
            ) : (
              filteredItems.map(item => {
                const isExpanded = expandedKpi === item.kpiCode;
                const rulesOpen = Boolean(showContractRulesFor[item.kpiCode]);
                const penaltyAmt =
                  item.penalty.appliedAmount ??
                  item.penalty.verifiedAmount ??
                  item.penalty.estimatedAmount;

                return (
                  <React.Fragment key={item.kpiCode}>
                    <tr
                      onClick={() => toggleExpand(item.kpiCode)}
                      className={`cursor-pointer transition-colors ${
                        isExpanded
                          ? 'bg-[#F8FAFC] dark:bg-[#132238]'
                          : 'hover:bg-[#F8FAFC]/80 dark:hover:bg-[#132238]/60'
                      }`}
                    >
                      <td className="py-3 pl-4 pr-3">
                        <div className="flex items-center gap-2">
                          <motion.span
                            animate={{ rotate: isExpanded ? 90 : 0 }}
                            transition={SPRING_BOUNCY}
                            className="inline-flex shrink-0"
                          >
                            <ChevronRight
                              className={`w-3.5 h-3.5 ${
                                isExpanded ? 'text-[#2563EB]' : 'text-[#94A3B8]'
                              }`}
                            />
                          </motion.span>
                          <div className="min-w-0">
                            <div className="font-medium text-[#0F172A] dark:text-[#F0FDFA] flex items-center gap-1.5">
                              <span>{item.kpiName}</span>
                              {item.verificationStatus === 'unverified' && (
                                <span title={item.verificationNote || 'Aturan belum diverifikasi'}>
                                  <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-mono">
                              {item.kpiCode} · {FREQ_ID[item.evaluationFrequency] || item.evaluationFrequency}
                            </div>
                          </div>
                        </div>
                      </td>

                      {isYearly && (
                        <td
                          className="py-3 px-3 whitespace-nowrap"
                          onClick={e => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-0.5">
                            {(item.monthlyStatuses || []).map(ms => (
                              <motion.button
                                key={ms.month}
                                type="button"
                                whileHover={{ scaleY: 1.35, scaleX: 1.2 }}
                                whileTap={{ scale: 0.9 }}
                                transition={SPRING_BOUNCY}
                                onClick={() => onSelectMonth?.(ms.month)}
                                title={`${ms.label}: ${getKpiStatusLabel(ms.status)} (${ms.actualDisplay})`}
                                className={`w-2.5 h-4 rounded-[2px] cursor-pointer ${getMiniBarColor(
                                  ms.status
                                )}`}
                              />
                            ))}
                          </div>
                        </td>
                      )}

                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F0FDFA] whitespace-nowrap">
                        {item.actualDisplay}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                        {item.targetDisplay}
                      </td>

                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        <span className={`font-semibold ${getKpiStatusTextClass(item.status)}`}>
                          {getKpiStatusLabel(item.status)}
                        </span>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-[#F8FAFC] dark:bg-[#0B1524]">
                        <td
                          colSpan={colCount}
                          className="px-5 py-4 border-t border-[#E2E8F0] dark:border-[#243B55]"
                        >
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={SPRING_SNAPPY}
                            className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs"
                          >
                            {/* Left: Summary + Supporting Tickets */}
                            <div className="space-y-3">
                              <div className="text-[#475569] dark:text-[#9FB9D3] leading-relaxed">
                                {item.statusReason}
                              </div>

                              {item.supportingTickets.length > 0 && (
                                <div className="space-y-1.5">
                                  <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                                    Tiket Terkait ({item.supportingTickets.length})
                                  </div>
                                  <div className="max-h-40 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#243B55] bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px]">
                                    {item.supportingTickets.slice(0, 12).map(tk => (
                                      <button
                                        key={tk.id}
                                        type="button"
                                        onClick={e => {
                                          e.stopPropagation();
                                          onSelectTicket?.(tk.id);
                                        }}
                                        className="w-full px-3 py-2 text-left hover:bg-[#F8FAFC] dark:hover:bg-[#132238] flex items-center justify-between gap-2 cursor-pointer"
                                      >
                                        <div className="min-w-0">
                                          <div className="font-mono text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA] flex items-center gap-1.5">
                                            <span>#{tk.ticketNumber}</span>
                                            <span className="text-[#0F172A] dark:text-[#F0FDFA]">{tk.unitName}</span>
                                            {tk.daysSinceMaintenance !== null && (
                                              <span className="text-[10px] text-[#DC2626]">
                                                +{tk.daysSinceMaintenance}h pasca PM
                                              </span>
                                            )}
                                          </div>
                                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                                            {tk.problemDate} · {tk.problemDetailText}
                                          </div>
                                        </div>
                                        <ExternalLink className="w-3 h-3 text-[#64748B] shrink-0" />
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Right: Penalty + Actions + Collapsible Contract Rule */}
                            <div className="space-y-3">
                              <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0] dark:border-[#243B55]">
                                <span className="text-[#64748B] dark:text-[#94A3B8]">Penalti</span>
                                <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F0FDFA]">
                                  {item.penalty.status === 'pending_calculation'
                                    ? 'Menunggu Tarif / Verifikasi'
                                    : item.penalty.status === 'none'
                                    ? 'Rp0'
                                    : formatIdr(penaltyAmt)}
                                </span>
                              </div>

                              {isAdminOrCoordinator && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      onOpenRecordModal(item.scopeCode, item.kpiCode);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#0F1B2D] text-[#0F172A] dark:text-[#F0FDFA] hover:bg-[#F1F5F9] dark:hover:bg-[#1B2B41] text-xs font-medium cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5 text-[#2563EB]" />
                                    Input Data
                                  </button>
                                  {item.verificationStatus === 'unverified' && (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        onOpenVerifyRuleModal(item.kpiCode);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] border border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#B45309] dark:text-[#FBBF24] text-xs font-medium cursor-pointer"
                                    >
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      Verifikasi Aturan
                                    </button>
                                  )}
                                  {item.status === 'Breached' && (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        onOpenCreateActionModal(item);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] border border-[#DC2626]/40 bg-[#DC2626]/10 text-[#B91C1C] dark:text-[#F87171] text-xs font-medium cursor-pointer"
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      Tambah Tindakan
                                    </button>
                                  )}
                                </div>
                              )}

                              <div>
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    setShowContractRulesFor(prev => ({
                                      ...prev,
                                      [item.kpiCode]: !prev[item.kpiCode]
                                    }));
                                  }}
                                  className="text-xs text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                                >
                                  {rulesOpen ? 'Sembunyikan aturan kontrak' : 'Lihat detail aturan kontrak'}
                                </button>

                                {rulesOpen && (
                                  <div className="mt-2 pt-2 border-t border-[#E2E8F0] dark:border-[#243B55] space-y-1.5 text-[11px] text-[#475569] dark:text-[#9FB9D3] leading-relaxed">
                                    <div>
                                      <strong className="text-[#0F172A] dark:text-[#F0FDFA]">Definisi: </strong>
                                      {item.contractualDescription}
                                    </div>
                                    <div>
                                      <strong className="text-[#0F172A] dark:text-[#F0FDFA]">Formula: </strong>
                                      {item.calculationMethod}
                                    </div>
                                    <div>
                                      <strong className="text-[#0F172A] dark:text-[#F0FDFA]">Aturan Penalti: </strong>
                                      {item.penalty.formulaText}
                                    </div>
                                    {item.contractualExclusions && (
                                      <div>
                                        <strong className="text-[#0F172A] dark:text-[#F0FDFA]">Pengecualian: </strong>
                                        {item.contractualExclusions}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
