import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Database,
  RefreshCw,
  Settings
} from 'lucide-react';
import { motion } from 'motion/react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AnimatedNumber, ElevatorLoader, SPRING_BOUNCY, SPRING_SNAPPY } from '../components/common/PlayfulMotion';
import { ZzzFolderPanel, ZzzTacticalCard, ZzzSticker } from '../components/common/ZzzChrome';
import {
  ConfigWorkspaceTab,
  VendorKpiSubView,
  useVendorKpi
} from '../context/VendorKpiContext';
import {
  CorrectiveActionItem,
  EvaluatedKpiItem,
  PenaltyItemRow,
  SCOPE_ORDER,
  SCOPE_SHORT_LABELS,
  VendorScopeCode,
  formatEquipmentDisplay,
  formatIdr,
  getKpiStatusLabel,
  getKpiStatusTextClass
} from '../types/vendorKpi';
import { VendorKpiScorecard } from '../components/vendorKpi/VendorKpiScorecard';
import { VendorKpiCharts } from '../components/vendorKpi/VendorKpiCharts';
import { VendorKpiCalendarView } from '../components/vendorKpi/VendorKpiCalendarView';
import { VendorKpiPenaltiesView } from '../components/vendorKpi/VendorKpiPenaltiesView';
import { VendorKpiConfigWorkspace } from '../components/vendorKpi/VendorKpiConfigWorkspace';
import {
  ContractConfigModal,
  CorrectiveActionModal,
  PenaltyVerifyModal,
  SupplementalRecordModal
} from '../components/vendorKpi/VendorKpiModals';

interface VendorKpiPageProps {
  subView: VendorKpiSubView;
  onNavigateSubView: (view: VendorKpiSubView) => void;
  onSelectTicket?: (ticketId: number) => void;
  refreshTick?: number;
}

const MONTH_OPTIONS = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' }
];

const SUBVIEW_TITLES: Record<VendorKpiSubView, string> = {
  'vendor-kpi-overview': 'Vendor KPI',
  'vendor-kpi-scorecard': 'Scorecard & Grafik',
  'vendor-kpi-calendar': 'Kalender KPI',
  'vendor-kpi-penalties': 'Penalti & Tindakan',
  'vendor-kpi-config': 'Input & Konfigurasi'
};

const CATEGORY_SHORT_LABELS: Record<string, string> = {
  'Maintenance & Service Compliance': 'Maintenance & PM',
  Responsiveness: 'Response Time',
  'Reliability & Availability': 'Breakdown & Availability',
  'Safety & User Impact': 'Safety & Insiden',
  'Reporting & Governance': 'Pelaporan & Audit'
};

export const VendorKpiPage: React.FC<VendorKpiPageProps> = ({
  subView,
  onNavigateSubView,
  onSelectTicket,
  refreshTick = 0
}) => {
  const { user } = useAuth();
  const isAdminOrCoordinator =
    user?.role?.toLowerCase() === 'admin' || user?.role?.toLowerCase() === 'coordinator';

  const {
    data,
    loading,
    error,
    periodMode,
    scopeFilter,
    activeScope,
    categoryFilter,
    configTab,
    configFocusKpi,
    setPeriodMode,
    setYear,
    setMonth,
    setScopeFilter,
    setActiveScope,
    setCategoryFilter,
    setConfigTarget,
    refreshDashboard
  } = useVendorKpi();

  const [actionError, setActionError] = useState<string | null>(null);

  const [recordModal, setRecordModal] = useState<{ open: boolean; scope: VendorScopeCode; kpiCode?: string | null }>({
    open: false,
    scope: 'kinetix-escalator',
    kpiCode: null
  });
  const [configModal, setConfigModal] = useState<{ open: boolean; tab: 'scopes' | 'rules'; focusKpi?: string | null }>({
    open: false,
    tab: 'scopes',
    focusKpi: null
  });
  const [penaltyVerifyItem, setPenaltyVerifyItem] = useState<PenaltyItemRow | null>(null);
  const [actionModal, setActionModal] = useState<{
    open: boolean;
    editing: CorrectiveActionItem | null;
    prefillKpi: EvaluatedKpiItem | null;
  }>({ open: false, editing: null, prefillKpi: null });

  const didAutoRefreshOnMountRef = useRef<boolean>(false);
  useEffect(() => {
    if (!didAutoRefreshOnMountRef.current) {
      didAutoRefreshOnMountRef.current = true;
      refreshDashboard();
    }
  }, [refreshDashboard]);

  const lastRefreshTickRef = useRef<number>(refreshTick);
  useEffect(() => {
    if (refreshTick !== lastRefreshTickRef.current) {
      lastRefreshTickRef.current = refreshTick;
      refreshDashboard();
    }
  }, [refreshTick, refreshDashboard]);

  const effectiveSubView: VendorKpiSubView =
    subView === 'vendor-kpi-config' && !isAdminOrCoordinator ? 'vendor-kpi-overview' : subView;

  const handleOpenConfigWorkspace = (tab: ConfigWorkspaceTab, focusKpi: string | null = null) => {
    if (!isAdminOrCoordinator) return;
    setConfigTarget(tab, focusKpi);
    onNavigateSubView('vendor-kpi-config');
  };

  const handleDeleteCorrectiveAction = async (id: number) => {
    setActionError(null);
    try {
      await apiRequest(`/vendor-kpi/corrective-actions/${id}`, { method: 'DELETE' });
      await refreshDashboard();
    } catch (err: any) {
      setActionError(err?.message || 'Gagal menghapus tindakan korektif.');
    }
  };

  if (loading && !data) {
    return (
      <div className="bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[12px]">
        <ElevatorLoader label="Memuat data Vendor KPI" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-white dark:bg-[#0F1B2D] border border-[#DC2626]/30 rounded-[6px] p-6 text-xs text-[#B91C1C] dark:text-[#F87171] space-y-2">
        <div className="font-semibold flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4" />
          Gagal memuat Vendor KPI
        </div>
        <p>{error}</p>
        <button
          type="button"
          onClick={refreshDashboard}
          className="px-3 py-1.5 rounded-[4px] bg-[#2563EB] text-white font-medium cursor-pointer"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  if (!data) return null;

  const exec = data.executiveSummary;
  const selectedYear = data.period.year;
  const selectedMonth = data.period.month;
  const isYearly = periodMode === 'yearly';
  const periodLabel = isYearly ? `Tahun ${selectedYear}` : `${MONTH_OPTIONS[selectedMonth - 1]?.label || data.period.monthLabel} ${selectedYear}`;
  const openWarningsCount = data.validationWarnings.filter(w => !w.resolved).length;
  const totalBreakdowns =
    exec.totalBreakdowns ??
    data.vendorScopeCards.filter(c => c.isFilteredIn).reduce((sum, c) => sum + c.breakdownActual, 0);

  return (
    <div className="space-y-6 pb-8">
      {/* =================================================================== */}
      {/* CLEAN SINGLE-BAR HEADER & PERIOD SWITCHER (PER BULAN / PER TAHUN)   */}
      {/* =================================================================== */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-[#E2E8F0] dark:border-[#243B55]">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold text-[#0F172A] dark:text-[#F0FDFA] tracking-tight">
            {SUBVIEW_TITLES[effectiveSubView]}
          </h1>

          {/* Per Bulan / Per Tahun Segmented Switch with sliding spring pill */}
          {effectiveSubView !== 'vendor-kpi-calendar' && effectiveSubView !== 'vendor-kpi-config' && (
            <div className="inline-flex items-center p-0.5 rounded-[8px] border border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#0B1524]">
              {(
                [
                  { id: 'monthly', label: 'Per Bulan' },
                  { id: 'yearly', label: 'Per Tahun' }
                ] as const
              ).map(opt => {
                const active = periodMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPeriodMode(opt.id)}
                    className={`relative px-3 py-1 rounded-[6px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'text-[#0F172A] dark:text-[#F0FDFA]'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F0FDFA]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="vt-vkpi-period-mode-pill"
                        transition={SPRING_BOUNCY}
                        className="absolute inset-0 rounded-[6px] bg-white dark:bg-[#1B2B41] shadow-xs pointer-events-none"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Minimal Period & Scope Controls + Primary Actions */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {!isYearly && effectiveSubView !== 'vendor-kpi-calendar' && (
            <select
              value={selectedMonth}
              onChange={e => setMonth(Number(e.target.value))}
              aria-label="Pilih bulan"
              className="px-2.5 py-1.5 rounded-[6px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-medium"
            >
              {MONTH_OPTIONS.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          )}

          <select
            value={selectedYear}
            onChange={e => setYear(Number(e.target.value))}
            aria-label="Pilih tahun"
            className="px-2.5 py-1.5 rounded-[6px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono font-medium"
          >
            {data.period.availableYears.map(yr => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>

          {effectiveSubView === 'vendor-kpi-overview' || effectiveSubView === 'vendor-kpi-penalties' ? (
            <select
              value={scopeFilter}
              onChange={e => setScopeFilter(e.target.value)}
              aria-label="Filter vendor"
              className="px-2.5 py-1.5 rounded-[6px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            >
              <option value="all">Semua Vendor</option>
              <option value="apex-elevator">ApexLift — Elevator</option>
              <option value="vertex-elevator">Vertex — Elevator</option>
              <option value="kinetix-elevator">Kinetix Lift — Elevator</option>
              <option value="kinetix-escalator">Kinetix Esc — Escalator</option>
            </select>
          ) : null}

          {isAdminOrCoordinator && effectiveSubView !== 'vendor-kpi-config' && (
            <>
              <button
                type="button"
                onClick={() => setRecordModal({ open: true, scope: activeScope, kpiCode: null })}
                className="zzz-arcade-btn zzz-ink-on-volt inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] font-display font-black uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
                Input Data
              </button>
              <button
                type="button"
                onClick={() => handleOpenConfigWorkspace('scopes', null)}
                className="zzz-arcade-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#1A1A22] hover:bg-[#F8FAFC] dark:hover:bg-[#23232D] text-[#0F172A] dark:text-[#F4F4F6] font-display font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                title="Konfigurasi kontrak & aturan KPI"
              >
                <Settings className="w-3.5 h-3.5 text-[#FF5A1F] dark:text-[#D8FF00]" />
                Konfigurasi
              </button>
            </>
          )}

          <button
            type="button"
            onClick={refreshDashboard}
            disabled={loading}
            className="zzz-arcade-btn p-1.5 bg-white dark:bg-[#1A1A22] hover:bg-[#F8FAFC] dark:hover:bg-[#23232D] text-[#64748B] dark:text-[#D8FF00] cursor-pointer"
            title="Muat ulang"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {actionError && (
        <div className="px-3.5 py-2.5 rounded-[6px] border border-[#DC2626]/30 bg-[#DC2626]/10 text-xs text-[#B91C1C] dark:text-[#F87171]">
          {actionError}
        </div>
      )}

      {/* Compact 1-line helper only when monthly view has 0 breakdowns while other months have data */}
      {!isYearly && effectiveSubView !== 'vendor-kpi-config' && effectiveSubView !== 'vendor-kpi-calendar' && (() => {
        const otherMonths = (data.period.monthsWithBreakdowns || []).filter(m => m.month !== selectedMonth);
        const totalMonthPending = data.vendorScopeCards.reduce((s, c) => s + (c.pendingApprovalCount || 0), 0);
        const totalMonthUncat = data.vendorScopeCards.reduce((s, c) => s + (c.uncategorizedApprovedCount || 0), 0);
        if (totalBreakdowns > 0 || (otherMonths.length === 0 && totalMonthPending === 0 && totalMonthUncat === 0)) {
          return null;
        }
        return (
          <div className="px-3.5 py-2 rounded-[6px] border border-[#E2E8F0] dark:border-[#243B55] bg-[#F8FAFC] dark:bg-[#132238] text-xs text-[#475569] dark:text-[#9FB9D3] flex flex-wrap items-center justify-between gap-2">
            <span>
              Belum ada breakdown Approved pada <strong className="text-[#0F172A] dark:text-[#F0FDFA]">{periodLabel}</strong>
              {totalMonthPending > 0 ? ` (${totalMonthPending} tiket masih pending)` : ''}
              {totalMonthUncat > 0 ? ` (${totalMonthUncat} tiket belum dipilah)` : ''}.
            </span>
            {otherMonths.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Bulan aktif:</span>
                {otherMonths.slice(0, 4).map(m => (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => setMonth(m.month)}
                    className="px-2 py-0.5 rounded-[4px] border border-[#CBD5E1] dark:border-[#2C425E] bg-white dark:bg-[#0F1B2D] text-[#0F172A] dark:text-[#F0FDFA] hover:border-[#2563EB] font-mono text-[11px] font-medium cursor-pointer"
                  >
                    {m.label} ({m.count})
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* =================================================================== */}
      {/* SUB-PAGE 1: KPI OVERVIEW (ZZZ SCULPTED & MODE-AWARE)                */}
      {/* =================================================================== */}
      {effectiveSubView === 'vendor-kpi-overview' && (
        <div className="space-y-6">
          {/* 4 Clean Headline Metrics in a ZZZ Folder Panel */}
          <ZzzFolderPanel
            tabLabel="KPI EXECUTIVE"
            tabAccent="volt"
            barcode="GI-KPI"
            halftone
            brackets
            sticker={
              exec.activeKpiBreaches > 0
                ? { label: `${exec.activeKpiBreaches} BREACH`, tone: 'crimson' }
                : { label: 'ON TARGET', tone: 'mint' }
            }
            bodyClassName="p-0"
          >
            <section className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0] dark:divide-[#262632]">
              <div className="p-4 sm:p-5">
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                  Kepatuhan KPI
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F4F4F6] mt-1">
                  {exec.overallComplianceRate !== null ? (
                    <AnimatedNumber value={exec.overallComplianceRate} format={n => `${Math.round(n)}%`} />
                  ) : (
                    '—'
                  )}
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#9A9AA8] mt-1 font-mono tabular-nums">
                  {exec.compliantCount}/{exec.evaluatedCount} KPI · {periodLabel}
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                  {isYearly ? `Total Breakdown ${selectedYear}` : 'Breakdown Bulan Ini'}
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F4F4F6] mt-1">
                  <AnimatedNumber value={totalBreakdowns} />
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#9A9AA8] mt-1">
                  Tiket Approved &amp; Breakdown
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateSubView('vendor-kpi-scorecard')}
                className="group text-left p-4 sm:p-5 hover:bg-[#F8FAFC] dark:hover:bg-[#1E1E26] transition-colors cursor-pointer"
              >
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                  KPI Breach
                </div>
                <div
                  className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                    exec.activeKpiBreaches > 0
                      ? 'text-[#DC2626] dark:text-[#FF5A1F]'
                      : 'text-[#16A34A] dark:text-[#22C55E]'
                  }`}
                >
                  <AnimatedNumber value={exec.activeKpiBreaches} />
                </div>
                <div className="text-xs text-[#2563EB] dark:text-[#D8FF00] font-semibold mt-1 inline-flex items-center gap-1">
                  Lihat Scorecard{' '}
                  <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateSubView('vendor-kpi-penalties')}
                className="text-left p-4 sm:p-5 hover:bg-[#F8FAFC] dark:hover:bg-[#1E1E26] transition-colors cursor-pointer"
              >
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                  Estimasi Penalti
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F4F4F6] mt-1.5 truncate">
                  {exec.estimatedPenaltyExposure > 0
                    ? formatIdr(exec.estimatedPenaltyExposure)
                    : exec.pendingCalculationCount > 0
                    ? `Pending (${exec.pendingCalculationCount})`
                    : 'Rp0'}
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#9A9AA8] mt-1">
                  {exec.openCorrectiveActions > 0
                    ? `${exec.openCorrectiveActions} tindakan terbuka`
                    : 'Tidak ada tindakan terbuka'}
                </div>
              </button>
            </section>
          </ZzzFolderPanel>

          {/* 4 Layered Chamfered ZZZ Vendor Scope Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {data.vendorScopeCards.map((card, idx) => {
              const isMonthlyCapRule = (card.breakdownRuleFrequency || card.breakdownPeriod) !== 'Yearly';
              const hasBreach = card.breachCount > 0 || card.cardStatus === 'Breached';
              const isCompliant = card.cardStatus === 'Compliant';
              const stickerTone: 'crimson' | 'mint' | 'dark' = hasBreach
                ? 'crimson'
                : isCompliant
                ? 'mint'
                : 'dark';
              return (
                <motion.div
                  key={card.scopeCode}
                  initial={{ opacity: 0, y: 14, scale: 0.96 }}
                  animate={{ opacity: card.isFilteredIn ? 1 : 0.45, y: 0, scale: 1 }}
                  transition={{ ...SPRING_BOUNCY, delay: idx * 0.045 }}
                  className="h-full"
                >
                  <ZzzTacticalCard
                    variant={hasBreach ? 'orange' : isCompliant ? 'mint' : 'default'}
                    layered
                    halftone
                    brackets
                    diagonalCorner
                    interactive
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveScope(card.scopeCode);
                      setCategoryFilter('all');
                      onNavigateSubView('vendor-kpi-scorecard');
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveScope(card.scopeCode);
                        setCategoryFilter('all');
                        onNavigateSubView('vendor-kpi-scorecard');
                      }
                    }}
                    className="h-full"
                    innerClassName="p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display text-sm font-black uppercase tracking-wide text-[#0F172A] dark:text-[#F4F4F6] truncate flex items-center gap-1">
                          {card.vendorName}
                          <ArrowRight className="w-3.5 h-3.5 text-[#EA4A12] dark:text-[#D8FF00] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-[#9A9AA8] mt-0.5">
                          {formatEquipmentDisplay(card.equipmentType)} · <span className="font-mono tabular-nums">{card.activeUnitCount}</span> unit
                        </div>
                      </div>
                      <ZzzSticker
                        label={getKpiStatusLabel(card.cardStatus)}
                        tone={stickerTone}
                        tilt={idx % 2 === 0 ? 'right' : 'left'}
                        className="shrink-0"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-4 pt-3.5 border-t border-[#E2E8F0] dark:border-[#262632]">
                      <div>
                        <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                          Kepatuhan
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F4F4F6] mt-0.5">
                          {card.complianceRate !== null ? (
                            <AnimatedNumber value={card.complianceRate} format={n => `${Math.round(n)}%`} />
                          ) : (
                            '—'
                          )}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#9A9AA8]">
                          {card.compliantCount}/{card.evaluatedCount} KPI
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                          Breakdown {isYearly ? selectedYear : ''}
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F4F4F6] mt-0.5">
                          <AnimatedNumber value={card.breakdownActual} />
                          {!isYearly && card.breakdownTarget !== null ? (
                            <span className="text-xs font-normal text-[#64748B] dark:text-[#9A9AA8]">
                              {' '}/ {card.breakdownTarget}
                            </span>
                          ) : isYearly && !isMonthlyCapRule && card.breakdownTarget !== null ? (
                            <span className="text-xs font-normal text-[#64748B] dark:text-[#9A9AA8]">
                              {' '}/ {card.breakdownTarget}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#9A9AA8]">
                          {isYearly && isMonthlyCapRule && card.breakdownTarget !== null
                            ? `Batas ≤${card.breakdownTarget}/bln`
                            : card.breachCount > 0
                            ? `${card.breachCount} KPI breach`
                            : 'Aman'}
                        </div>
                      </div>
                    </div>
                  </ZzzTacticalCard>
                </motion.div>
              );
            })}
          </section>

          {/* MODE-AWARE BOTTOM OVERVIEW: Yearly 12-Month Table OR Monthly Category Summary */}
          <motion.div
            key={isYearly ? `yearly-${selectedYear}` : `monthly-${selectedYear}-${selectedMonth}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_SNAPPY}
          >
          {isYearly && data.yearlyMonthlySummary ? (
            <ZzzFolderPanel
              tabLabel={`YEARLY RECAP ${selectedYear}`}
              tabAccent="orange"
              barcode="GI-SLA-YR"
              brackets
              bodyClassName="p-0"
              rightSlot={
                <span className="text-[11px] font-mono text-[#64748B] dark:text-[#9A9AA8] hidden sm:inline">
                  Klik bulan untuk detail bulanan
                </span>
              }
            >
              <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#262632] flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-black uppercase tracking-wide text-[#0F172A] dark:text-[#F4F4F6]">
                  Rekap Breakdown per Bulan ({selectedYear})
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#262632] bg-[#F8FAFC] dark:bg-[#1B1B23] text-[#64748B] dark:text-[#9A9AA8] font-medium">
                      <th className="py-2.5 pl-4 pr-3">Bulan</th>
                      {SCOPE_ORDER.map(sc => (
                        <th key={sc} className="py-2.5 px-3 text-right whitespace-nowrap">
                          {SCOPE_SHORT_LABELS[sc]}
                        </th>
                      ))}
                      <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262632]">
                    {data.yearlyMonthlySummary.map(row => (
                      <tr
                        key={row.month}
                        onClick={() => {
                          if (!row.isFuture) {
                            setMonth(row.month);
                            setPeriodMode('monthly');
                          }
                        }}
                        className={
                          row.isFuture
                            ? 'opacity-45'
                            : 'hover:bg-[#F8FAFC] dark:hover:bg-[#1E1E26] cursor-pointer transition-colors'
                        }
                      >
                        <td className="py-2.5 pl-4 pr-3 font-medium text-[#0F172A] dark:text-[#F4F4F6] whitespace-nowrap">
                          {MONTH_OPTIONS[row.month - 1]?.label || row.label}
                        </td>
                        {SCOPE_ORDER.map(sc => {
                          const cell = row.byScope[sc];
                          const isBreach = cell && cell.breaches > 0;
                          return (
                            <td
                              key={sc}
                              className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                                row.isFuture
                                  ? 'text-[#94A3B8]'
                                  : isBreach
                                  ? 'text-[#DC2626] dark:text-[#FF5A1F] font-semibold'
                                  : 'text-[#0F172A] dark:text-[#F4F4F6]'
                              }`}
                            >
                              {row.isFuture ? '—' : cell?.breakdowns ?? 0}
                            </td>
                          );
                        })}
                        <td className="py-2.5 pl-3 pr-4 text-right font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                          {row.isFuture ? '—' : row.totalBreakdowns}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ZzzFolderPanel>
          ) : (
            <ZzzFolderPanel
              tabLabel="CATEGORY MATRIX"
              tabAccent="orange"
              barcode="GI-SLA"
              brackets
              bodyClassName="p-0"
              rightSlot={
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all');
                    onNavigateSubView('vendor-kpi-scorecard');
                  }}
                  className="zzz-arcade-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-[#1C1C24] text-[#D8FF00] font-display font-black uppercase tracking-wider cursor-pointer"
                >
                  Semua KPI
                  <ArrowRight className="w-3 h-3" />
                </button>
              }
            >
              <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#262632] flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-black uppercase tracking-wide text-[#0F172A] dark:text-[#F4F4F6]">
                  Status per Kategori ({periodLabel})
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#262632] bg-[#F8FAFC] dark:bg-[#1B1B23] text-[#64748B] dark:text-[#9A9AA8] font-medium">
                      <th className="py-2.5 pl-4 pr-3 min-w-[180px]">Kategori</th>
                      {SCOPE_ORDER.map(sc => (
                        <th key={sc} className="py-2.5 px-3 text-center whitespace-nowrap">
                          {SCOPE_SHORT_LABELS[sc]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262632]">
                    {data.categoryMatrix.map(row => (
                      <tr key={row.category} className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E1E26] transition-colors">
                        <td className="py-2.5 pl-4 pr-3 font-medium text-[#0F172A] dark:text-[#F4F4F6]">
                          {CATEGORY_SHORT_LABELS[row.category] || row.category}
                        </td>
                        {SCOPE_ORDER.map(sc => {
                          const cell = row.cells[sc];
                          return (
                            <td key={sc} className="py-2 px-3 text-center">
                              <button
                                type="button"
                                disabled={cell.totalKpis === 0}
                                onClick={() => {
                                  setActiveScope(sc);
                                  setCategoryFilter(row.category);
                                  onNavigateSubView('vendor-kpi-scorecard');
                                }}
                                className={`text-xs font-medium transition-opacity ${
                                  cell.totalKpis === 0
                                    ? 'cursor-default text-[#94A3B8]'
                                    : 'cursor-pointer hover:underline'
                                } ${getKpiStatusTextClass(cell.status)}`}
                              >
                                {cell.summaryText}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ZzzFolderPanel>
          )}
          </motion.div>

          {/* Subtle single-line admin governance link (only when needed) */}
          {isAdminOrCoordinator && openWarningsCount > 0 && (
            <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8] px-1">
              <span>{openWarningsCount} item kontrak belum diverifikasi (tarif / ambang batas).</span>
              <button
                type="button"
                onClick={() => handleOpenConfigWorkspace('rules', null)}
                className="text-[#2563EB] dark:text-[#60A5FA] hover:underline font-medium cursor-pointer"
              >
                Buka Konfigurasi
              </button>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-PAGE 2: SCORECARD & ANALYTICS                                   */}
      {/* =================================================================== */}
      {effectiveSubView === 'vendor-kpi-scorecard' && (
        <div className="space-y-6">
          <VendorKpiScorecard
            periodMode={periodMode}
            periodLabel={periodLabel}
            activeScope={activeScope}
            onSelectScope={setActiveScope}
            scorecardsByScope={data.scorecardsByScope}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            isAdminOrCoordinator={isAdminOrCoordinator}
            onSelectTicket={onSelectTicket}
            onSelectMonth={m => {
              setMonth(m);
              setPeriodMode('monthly');
            }}
            onOpenRecordModal={(sc, kc) => setRecordModal({ open: true, scope: sc, kpiCode: kc })}
            onOpenVerifyRuleModal={kc => setConfigModal({ open: true, tab: 'rules', focusKpi: kc })}
            onOpenCreateActionModal={item =>
              setActionModal({ open: true, editing: null, prefillKpi: item })
            }
          />

          <VendorKpiCharts
            scopeCode={activeScope}
            chartData={data.vendorCharts[activeScope]}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            periodMode={periodMode}
            onSelectTicket={onSelectTicket}
          />
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-PAGE 3: COMPLIANCE CALENDAR                                     */}
      {/* =================================================================== */}
      {effectiveSubView === 'vendor-kpi-calendar' && (
        <VendorKpiCalendarView
          activeScope={activeScope}
          onSelectScope={setActiveScope}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          annualCalendars={data.annualCalendars}
          isAdminOrCoordinator={isAdminOrCoordinator}
          onJumpToMonth={m => {
            setMonth(m);
            setPeriodMode('monthly');
          }}
          onOpenRecordModal={(sc, kc) => setRecordModal({ open: true, scope: sc, kpiCode: kc })}
        />
      )}

      {/* =================================================================== */}
      {/* SUB-PAGE 4: PENALTIES & ACTIONS                                     */}
      {/* =================================================================== */}
      {effectiveSubView === 'vendor-kpi-penalties' && (
        <VendorKpiPenaltiesView
          periodLabel={periodLabel}
          penaltiesSummary={data.penalties.summary}
          penaltyItems={data.penalties.items}
          correctiveActions={data.correctiveActions}
          isAdminOrCoordinator={isAdminOrCoordinator}
          onSelectTicket={onSelectTicket}
          onOpenPenaltyVerifyModal={item => setPenaltyVerifyItem(item)}
          onOpenCreateActionModal={() =>
            setActionModal({ open: true, editing: null, prefillKpi: null })
          }
          onOpenEditActionModal={act =>
            setActionModal({ open: true, editing: act, prefillKpi: null })
          }
          onDeleteAction={handleDeleteCorrectiveAction}
        />
      )}

      {/* =================================================================== */}
      {/* SUB-PAGE 5: FULL-PAGE INPUT & CONTRACT CONFIG (Admin / Coordinator) */}
      {/* =================================================================== */}
      {effectiveSubView === 'vendor-kpi-config' && isAdminOrCoordinator && (
        <VendorKpiConfigWorkspace
          activeTab={configTab}
          onChangeTab={tab => setConfigTarget(tab, null)}
          focusKpiCode={configFocusKpi}
          activeScope={activeScope}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          scopes={data.masterMeta.scopes}
          rules={data.masterMeta.rules}
          unitsByScope={data.masterMeta.unitsByScope}
          activeUnitCounts={data.masterMeta.activeUnitCounts}
          validationWarnings={data.validationWarnings}
          onSaved={refreshDashboard}
        />
      )}

      {/* =================================================================== */}
      {/* QUICK-ACCESS INLINE MODALS (Admin / Coordinator)                    */}
      {/* =================================================================== */}
      {isAdminOrCoordinator && (
        <>
          <SupplementalRecordModal
            isOpen={recordModal.open}
            onClose={() => setRecordModal(prev => ({ ...prev, open: false }))}
            initialScope={recordModal.scope}
            initialKpiCode={recordModal.kpiCode}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            rules={data.masterMeta.rules}
            unitsByScope={data.masterMeta.unitsByScope}
            onSaved={refreshDashboard}
          />

          <ContractConfigModal
            isOpen={configModal.open}
            onClose={() => setConfigModal(prev => ({ ...prev, open: false }))}
            initialTab={configModal.tab}
            focusKpiCode={configModal.focusKpi}
            scopes={data.masterMeta.scopes}
            rules={data.masterMeta.rules}
            activeUnitCounts={data.masterMeta.activeUnitCounts}
            onSaved={refreshDashboard}
          />

          <PenaltyVerifyModal
            item={penaltyVerifyItem}
            onClose={() => setPenaltyVerifyItem(null)}
            onSaved={refreshDashboard}
          />

          <CorrectiveActionModal
            isOpen={actionModal.open}
            onClose={() => setActionModal({ open: false, editing: null, prefillKpi: null })}
            editingAction={actionModal.editing}
            prefillKpi={actionModal.prefillKpi}
            defaultScope={activeScope}
            rules={data.masterMeta.rules}
            unitsByScope={data.masterMeta.unitsByScope}
            onSaved={refreshDashboard}
          />
        </>
      )}
    </div>
  );
};
