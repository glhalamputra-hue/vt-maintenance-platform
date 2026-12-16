import React, { useState, useEffect, useCallback } from 'react';
import {
  Wrench,
  Package,
  Building2,
  PlusCircle,
  Calendar,
  ExternalLink
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { PartDashboardSummary, PartReplacement } from '../types/index.js';
import { Modal } from '../components/common/Modal.js';
import { PartMonthlyTrendChart } from '../components/parts/PartMonthlyTrendChart.js';
import { PartDistributionCard } from '../components/parts/PartDistributionCard.js';
import { TopComponentsCard } from '../components/parts/TopComponentsCard.js';
import { TopUnitProfilesCard } from '../components/parts/TopUnitProfilesCard.js';
import { formatDate, formatVendorName } from '../utils/format.js';
import { AnimatePresence, motion } from 'motion/react';
import {
  AnimatedNumber,
  ElevatorLoader,
  SlidingTabGroup,
  SPRING_BOUNCY,
  SPRING_SNAPPY
} from '../components/common/PlayfulMotion.js';
import {
  ZzzFolderPanel,
  ZzzTacticalCard,
  ZzzEnergyBar
} from '../components/common/ZzzChrome.js';

interface PartDashboardPageProps {
  onNavigateToCreate: () => void;
  onNavigateToAll: () => void;
  onSelectReport: (id: number) => void;
  onOpenCallCenterTicket: (ticketId: number) => void;
}

const formatUnitTypeLabel = (type?: string | null) =>
  type === 'Eskalator' ? 'Escalator' : type || '';

const formatSourceLabel = (source?: string | null) =>
  source === 'Temuan' || source === 'Finding' || source === 'Breakdown'
    ? 'Finding/Corrective Maintenance'
    : source || '';

export const PartDashboardPage: React.FC<PartDashboardPageProps> = ({
  onNavigateToCreate,
  onNavigateToAll,
  onSelectReport,
  onOpenCallCenterTicket
}) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<PartDashboardSummary | null>(null);
  const [period, setPeriod] = useState<'all' | 'today' | 'week' | 'month' | 'this_month' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [unitTypeFilter, setUnitTypeFilter] = useState<'Eskalator' | 'Elevator'>('Eskalator');
  const [vendorFilter, setVendorFilter] = useState<'ALL' | 'VERTEX' | 'APEX' | 'KINETIX'>('ALL');

  // Drill-down modal state
  const [drillModal, setDrillModal] = useState<{
    title: string;
    subtitle: string;
    loading: boolean;
    reports: PartReplacement[];
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      q.set('period', period);
      if (period === 'custom') {
        if (startDate) q.set('start_date', startDate);
        if (endDate) q.set('end_date', endDate);
      }
      q.set('unit_type', unitTypeFilter);
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);

      const res = await apiRequest<{ success: boolean; data: PartDashboardSummary }>(
        `/part-replacements/dashboard?${q.toString()}`
      );
      if (res.success && res.data) {
        setSummary(res.data);
      }
    } catch (err) {
      console.error('Failed to load part dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate, unitTypeFilter, vendorFilter]);

  useEffect(() => {
    if (period === 'custom' && (!startDate || !endDate)) return;
    loadDashboard();
  }, [loadDashboard, period, startDate, endDate]);

  const openComponentDrilldown = async (componentName: string) => {
    setDrillModal({
      title: `Replacement History: ${componentName}`,
      subtitle: 'Part replacement reports that include this component',
      loading: true,
      reports: []
    });
    try {
      const q = new URLSearchParams({
        component_name: componentName,
        limit: '100'
      });
      q.set('unit_type', unitTypeFilter);
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);
      const res = await apiRequest<{ success: boolean; data: PartReplacement[] }>(
        `/part-replacements?${q.toString()}`
      );
      setDrillModal((prev) =>
        prev ? { ...prev, loading: false, reports: res.data || [] } : null
      );
    } catch {
      setDrillModal((prev) => (prev ? { ...prev, loading: false } : null));
    }
  };

  const openUnitDrilldown = async (unitId: number, unitName: string, vendorName: string) => {
    setDrillModal({
      title: `Unit Replacement History: ${unitName}`,
      subtitle: `Vendor ${vendorName} — Part replacement reports`,
      loading: true,
      reports: []
    });
    try {
      const q = new URLSearchParams({
        unit_id: String(unitId),
        limit: '100'
      });
      const res = await apiRequest<{ success: boolean; data: PartReplacement[] }>(
        `/part-replacements?${q.toString()}`
      );
      setDrillModal((prev) =>
        prev ? { ...prev, loading: false, reports: res.data || [] } : null
      );
    } catch {
      setDrillModal((prev) => (prev ? { ...prev, loading: false } : null));
    }
  };

  const kpis = summary?.kpis;
  const activeTopComponents = summary ? summary.topComponents[unitTypeFilter] || [] : [];
  const totalSourceReports = Math.max(
    1,
    (summary?.sourceDistribution || []).reduce((acc, s) => acc + s.reports, 0)
  );

  const sourceColors: Record<string, string> = {
    'Call Center': 'bg-[#0D9488]',
    'Preventive Maintenance': 'bg-[#38B58C]',
    'Finding/Corrective Maintenance': 'bg-[#F29B38]',
    Breakdown: 'bg-[#F29B38]',
    Finding: 'bg-[#F29B38]',
    Temuan: 'bg-[#F29B38]'
  };

  return (
    <div className="space-y-5">
      {/* Unified Top Filter Toolbar — ZZZ Chamfered Control Deck */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-card pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/85"
        />
        <div className="relative z-10 zzz-chamfer-card p-[2px] bg-[#1C1C22] dark:bg-[#2F2F3D]">
          <div className="zzz-chamfer-card-inner relative bg-white dark:bg-[#16161B] p-4 space-y-3 overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute top-0 right-0 w-32 h-16 zzz-halftone-corner opacity-55" />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-black text-[#64748B] dark:text-[#D8FF00] uppercase tracking-wider mr-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Period:</span>
                </span>
                <SlidingTabGroup
                  layoutId="vt-part-period-pill"
                  value={period}
                  onChange={(v) => setPeriod(v)}
                  options={[
                    { id: 'all', label: 'All Time' },
                    { id: 'today', label: 'Today' },
                    { id: 'week', label: '7 Days' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'custom', label: 'Custom' }
                  ]}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SlidingTabGroup
                  layoutId="vt-part-unittype-pill"
                  variant="segmented"
                  value={unitTypeFilter}
                  onChange={(v) => setUnitTypeFilter(v)}
                  options={[
                    { id: 'Eskalator', label: 'Escalator' },
                    { id: 'Elevator', label: 'Elevator' }
                  ]}
                />

                <select
                  value={vendorFilter}
                  onChange={(e) => setVendorFilter(e.target.value as any)}
                  className="zzz-chamfer-sm h-8 text-xs font-semibold px-3 bg-white dark:bg-[#1F1F28] border border-[#E2E8F0] dark:border-[#323240] text-[#0F172A] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00] cursor-pointer"
                >
                  <option value="ALL">All Vendors</option>
                  <option value="VERTEX">Vertex</option>
                  <option value="APEX">ApexLift</option>
                  <option value="KINETIX">Kinetix</option>
                </select>

                {user?.role !== 'Vendor' && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_BOUNCY}
                    onClick={onNavigateToCreate}
                    className="zzz-arcade-btn zzz-ink-on-volt inline-flex items-center gap-1.5 h-8 px-3.5 font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] bg-[#D8FF00] hover:bg-[#E5FF4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add Part Replacement</span>
                  </motion.button>
                )}
              </div>
            </div>

        <AnimatePresence>
          {period === 'custom' && (
            <motion.div
              key="vt-part-custom-range"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={SPRING_SNAPPY}
              className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#E2E8F0] overflow-hidden"
            >
              <span className="text-xs font-semibold text-[#64748B]">Range:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 text-xs font-mono px-2.5 border border-[#E2E8F0] rounded-[10px] bg-white text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
              />
              <span className="text-xs text-[#64748B]">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-8 text-xs font-mono px-2.5 border border-[#E2E8F0] rounded-[10px] bg-white text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
              />
            </motion.div>
          )}
        </AnimatePresence>
          </div>
        </div>
      </div>

      {loading && !summary ? (
        <div className="bg-white rounded-[20px] border border-[#E2E8F0] p-6">
          <ElevatorLoader label="Loading part replacement analytics" />
        </div>
      ) : (
        <>
          {/* 3 Layered Chamfered ZZZ KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <ZzzTacticalCard
              variant="volt"
              layered
              halftone
              brackets
              diagonalCorner
              interactive
              role="button"
              tabIndex={0}
              onClick={onNavigateToAll}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateToAll();
                }
              }}
              innerClassName="p-4 sm:p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="font-display text-xs font-black uppercase tracking-wider text-[#0E0E11]">
                  Total Reports
                </span>
                <div className="zzz-chamfer-sm zzz-volt-on-ink w-8 h-8 bg-[#0E0E11] text-[#D8FF00] flex items-center justify-center transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110">
                  <Wrench className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-[#0E0E11] font-mono tabular-nums">
                <AnimatedNumber value={kpis?.totalReports ?? 0} />
              </div>
              <div className="text-[11px] text-[#0E0E11]/80 mt-1.5 tabular-nums font-medium">
                Call Center: <strong className="text-[#0E0E11]"><AnimatedNumber value={kpis?.callCenterReports ?? 0} /></strong> · Manual:{' '}
                <strong className="text-[#0E0E11]"><AnimatedNumber value={kpis?.manualReports ?? 0} /></strong>
              </div>
            </ZzzTacticalCard>

            <ZzzTacticalCard
              variant="orange"
              layered
              halftone
              brackets
              diagonalCorner
              innerClassName="p-4 sm:p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="font-display text-xs font-black uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                  Total Parts Replaced
                </span>
                <div className="zzz-chamfer-sm w-8 h-8 bg-[#FF5A1F]/15 text-[#FF5A1F] flex items-center justify-center transition-transform duration-200 group-hover:rotate-12 group-hover:scale-110">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F4F4F6] font-mono tabular-nums">
                <AnimatedNumber value={kpis?.totalQuantity ?? 0} />
              </div>
              <div className="text-[11px] text-[#64748B] dark:text-[#9A9AA8] mt-1.5 tabular-nums">
                <strong className="text-[#EA4A12] dark:text-[#D8FF00]"><AnimatedNumber value={kpis?.totalPcs ?? 0} /> PCS</strong> ·{' '}
                <strong className="text-[#0F172A] dark:text-[#F4F4F6]"><AnimatedNumber value={kpis?.totalSet ?? 0} /> SET</strong>
              </div>
            </ZzzTacticalCard>

            <ZzzTacticalCard
              variant="mint"
              layered
              halftone
              brackets
              diagonalCorner
              innerClassName="p-4 sm:p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="font-display text-xs font-black uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA8]">
                  Units Serviced
                </span>
                <div className="zzz-chamfer-sm w-8 h-8 bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110">
                  <Building2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F4F4F6] font-mono tabular-nums">
                <AnimatedNumber value={kpis?.uniqueUnits ?? 0} />
              </div>
              <div className="text-[11px] text-[#64748B] dark:text-[#9A9AA8] mt-1.5 tabular-nums">
                Distinct units in selected period
              </div>
            </ZzzTacticalCard>
          </div>

          {/* Row 2: Monthly Part Replacement Distribution + Part Replacement Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Monthly Part Replacement Distribution */}
            <ZzzFolderPanel
              tabLabel="PART TREND"
              tabAccent="volt"
              barcode="GI-PRT"
              scanlines
              brackets
              sticker={{
                label: formatUnitTypeLabel(unitTypeFilter).toUpperCase(),
                tone: unitTypeFilter === 'Eskalator' ? 'orange' : 'dark'
              }}
              className="lg:col-span-7 min-w-0"
              bodyClassName="p-5 flex flex-col justify-between space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#262632]">
                <div>
                  <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0F172A] dark:text-[#F4F4F6]">
                    Monthly Part Replacement Distribution
                  </h3>
                </div>
              </div>

              {/* Monthly Bar Chart */}
              <PartMonthlyTrendChart
                trendData={summary?.monthlyTrend || []}
                loading={loading}
              />

              {/* Source Distribution Grid with Slanted Segmented Energy Bars */}
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#262632] grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(summary?.sourceDistribution || []).map((s) => {
                  const pct = Math.round((s.reports / totalSourceReports) * 100);
                  const displaySource = formatSourceLabel(s.source_category);
                  const barBg = sourceColors[displaySource] || sourceColors[s.source_category] || 'bg-[#D8FF00]';
                  const barTone: 'volt' | 'mint' | 'orange' =
                    displaySource === 'Call Center'
                      ? 'volt'
                      : displaySource === 'Preventive Maintenance'
                      ? 'mint'
                      : 'orange';
                  return (
                    <div
                      key={s.source_category}
                      className="zzz-chamfer-sm p-3 bg-[#F8FAFC] dark:bg-[#1B1B23] border border-[#E2E8F0] dark:border-[#2C2C38] space-y-2 group"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 -skew-x-12 shrink-0 ${barBg}`} />
                        <span className="text-[11px] font-bold text-[#0F172A] dark:text-[#F4F4F6] truncate">
                          {displaySource}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between tabular-nums">
                        <span className="text-base font-extrabold font-mono text-[#0F172A] dark:text-[#F4F4F6]">
                          <AnimatedNumber value={s.reports} />
                        </span>
                        <span className="text-[10px] font-semibold font-mono text-[#64748B] dark:text-[#9A9AA8]">
                          <AnimatedNumber value={pct} suffix="%" />
                        </span>
                      </div>
                      <ZzzEnergyBar
                        value={s.reports}
                        maxValue={totalSourceReports}
                        tone={barTone}
                        segments={12}
                        heightClass="h-2"
                      />
                    </div>
                  );
                })}
              </div>
            </ZzzFolderPanel>

            {/* Right: Part Replacement Distribution (PIE Doughnut + Equipment/Vendor Table) */}
            <div className="lg:col-span-5">
              <PartDistributionCard
                distribution={summary?.overallDistribution}
                selectedUnitType={unitTypeFilter}
              />
            </div>
          </div>

          {/* Row 3: Top 5 Components + Top 5 Unit Profiles */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Panel 1: Top 5 Components */}
            <div className="lg:col-span-6">
              <TopComponentsCard
                components={activeTopComponents}
                totalQuantity={kpis?.totalQuantity ?? 0}
                onSelectComponent={openComponentDrilldown}
              />
            </div>

            {/* Panel 2: Top 5 Unit Profiles */}
            <div className="lg:col-span-6">
              <TopUnitProfilesCard
                topUnits={summary?.topUnits || []}
                onSelectUnit={openUnitDrilldown}
              />
            </div>
          </div>

          {/* Row 4: Recent Part Replacements Table */}
          <ZzzFolderPanel
            tabLabel="RECENT PARTS"
            tabAccent="orange"
            barcode="GI-LOG"
            brackets
            bodyClassName="p-0"
            rightSlot={
              <button
                type="button"
                onClick={onNavigateToAll}
                className="zzz-arcade-btn px-2.5 py-1 text-[11px] bg-[#1C1C24] text-[#D8FF00] font-display font-black uppercase tracking-wider cursor-pointer"
              >
                View All →
              </button>
            }
          >
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262632] flex items-center justify-between">
              <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0F172A] dark:text-[#F4F4F6]">
                Recent Part Replacement Reports
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[760px]">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Unit / Vendor</th>
                    <th className="py-3 px-4">Components &amp; Qty</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Technician</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/60">
                  {(summary?.recentReplacements || []).length > 0 ? (
                    summary!.recentReplacements.map((rep) => (
                      <tr
                        key={rep.id}
                        onClick={() => onSelectReport(rep.id)}
                        className="table-row-hover transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono text-[#1E293B] whitespace-nowrap tabular-nums">
                          {formatDate(rep.replacement_date)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-[#0F172A]">{rep.unit_name}</div>
                          <div className="text-[11px] text-[#64748B]">
                            {formatVendorName(rep.vendor_name)} · {formatUnitTypeLabel(rep.unit_type)}
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-[260px]">
                          <div className="space-y-0.5">
                            {(rep.items || []).slice(0, 2).map((it, i) => (
                              <div key={i} className="text-xs text-[#1E293B] truncate tabular-nums">
                                <span className="font-semibold text-[#0F172A]">{it.component_name}</span>{' '}
                                <span className="font-mono text-[#0F766E] font-bold">
                                  ({it.quantity} {it.unit})
                                </span>
                              </div>
                            ))}
                            {(rep.items || []).length > 2 && (
                              <div className="text-[10px] text-[#64748B]">
                                +{rep.items.length - 2} more component(s)
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="text-[11px] font-semibold text-[#0F172A]">
                            {formatSourceLabel(rep.source_category)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#1E293B] whitespace-nowrap">
                          {rep.technician_name}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#64748B]">
                        No part replacement reports recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </ZzzFolderPanel>
        </>
      )}

      {/* Drill-down Modal */}
      {drillModal && (
        <Modal
          isOpen={!!drillModal}
          onClose={() => setDrillModal(null)}
          title={drillModal.title}
          subtitle={drillModal.subtitle}
          maxWidth="2xl"
        >
          {drillModal.loading ? (
            <ElevatorLoader compact label="Loading reports" />
          ) : drillModal.reports.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              No reports found matching this filter.
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto divide-y divide-[#E2E8F0]/70">
              {drillModal.reports.map((rep) => (
                <div
                  key={rep.id}
                  className="py-3 px-2 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F0FDFA] rounded-[8px] transition-colors"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-bold text-[#0F766E] tabular-nums">
                        {formatDate(rep.replacement_date)}
                      </span>
                      <span className="text-[11px] font-bold text-[#0F172A]">
                        {rep.unit_name} ({formatVendorName(rep.vendor_name)})
                      </span>
                      <span className="text-[11px] text-[#64748B]">· {formatSourceLabel(rep.source_category)}</span>
                    </div>
                    <div className="text-xs text-[#1E293B] tabular-nums">
                      {(rep.items || [])
                        .map((it) => `${it.component_name} (${it.quantity} ${it.unit})`)
                        .join(', ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {rep.source_ticket_id && (
                      <button
                        type="button"
                        onClick={() => {
                          setDrillModal(null);
                          onOpenCallCenterTicket(rep.source_ticket_id!);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#3566B3] bg-[#EDF3FC] hover:bg-[#F0FDFA] border border-[#C5D8F6] rounded-[8px] cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Call Center</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDrillModal(null);
                        onSelectReport(rep.id);
                      }}
                      className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[8px] cursor-pointer"
                    >
                      Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
};
