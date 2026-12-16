import React, { useState, useEffect } from 'react';
import { PieChart } from 'lucide-react';
import { PartDashboardSummary } from '../../types/index.js';
import { AnimatedNumber } from '../common/PlayfulMotion.js';
import { ZzzFolderPanel } from '../common/ZzzChrome.js';

interface PartDistributionCardProps {
  distribution?: PartDashboardSummary['overallDistribution'];
  selectedUnitType: 'Eskalator' | 'Elevator';
}

const VENDOR_PALETTE: Record<string, { stroke: string; hover: string; dot: string }> = {
  KINETIX: {
    stroke: '#0D9488',
    hover: '#0F766E',
    dot: 'bg-[#0D9488]'
  },
  VERTEX: {
    stroke: '#6366F1',
    hover: '#4F46E5',
    dot: 'bg-[#6366F1]'
  },
  APEX: {
    stroke: '#D97706',
    hover: '#B45309',
    dot: 'bg-[#D97706]'
  }
};

const FALLBACK_PALETTE = [
  { stroke: '#0D9488', hover: '#0F766E', dot: 'bg-[#0D9488]' },
  { stroke: '#6366F1', hover: '#4F46E5', dot: 'bg-[#6366F1]' },
  { stroke: '#D97706', hover: '#B45309', dot: 'bg-[#D97706]' },
  { stroke: '#0284C7', hover: '#0369A1', dot: 'bg-[#0284C7]' }
];

function getVendorColors(vendor: string, index: number) {
  return VENDOR_PALETTE[vendor.toUpperCase()] || FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];
}

export const PartDistributionCard: React.FC<PartDistributionCardProps> = ({
  distribution,
  selectedUnitType
}) => {
  const [hoveredVendor, setHoveredVendor] = useState<string | null>(null);
  const [lockedVendor, setLockedVendor] = useState<string | null>(null);

  useEffect(() => {
    setHoveredVendor(null);
    setLockedVendor(null);
  }, [selectedUnitType]);

  const selectedLabel: 'Escalator' | 'Elevator' =
    selectedUnitType === 'Eskalator' ? 'Escalator' : 'Elevator';

  const activeStats =
    selectedUnitType === 'Eskalator'
      ? distribution?.Eskalator ?? { reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0, pct: 0 }
      : distribution?.Elevator ?? { reports: 0, total_qty: 0, pcs_qty: 0, set_qty: 0, pct: 0 };

  const filteredRows = (distribution?.rows ?? []).filter((r) => r.equipment === selectedLabel);

  const totalReports =
    filteredRows.length > 0
      ? filteredRows.reduce((sum, r) => sum + r.reports, 0)
      : activeStats.reports;
  const totalPcs =
    filteredRows.length > 0
      ? filteredRows.reduce((sum, r) => sum + r.pcs_qty, 0)
      : activeStats.pcs_qty;
  const totalSet =
    filteredRows.length > 0
      ? filteredRows.reduce((sum, r) => sum + r.set_qty, 0)
      : activeStats.set_qty;

  // SVG Doughnut math
  const size = 148;
  const center = size / 2;
  const radius = 54;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const slices = filteredRows.reduce<
    Array<{
      vendor: string;
      reports: number;
      pcs_qty: number;
      set_qty: number;
      pct: number;
      dash: number;
      offset: number;
      colors: { stroke: string; hover: string; dot: string };
    }>
  >((acc, row, idx) => {
    const fraction = totalReports > 0 ? row.reports / totalReports : 0;
    const dash = fraction * circumference;
    const prevDashSum = acc.reduce((s, item) => s + item.dash, 0);
    const pct = totalReports > 0 ? Math.round((row.reports / totalReports) * 1000) / 10 : 0;
    acc.push({
      vendor: row.vendor,
      reports: row.reports,
      pcs_qty: row.pcs_qty,
      set_qty: row.set_qty,
      pct,
      dash,
      offset: -prevDashSum,
      colors: getVendorColors(row.vendor, idx)
    });
    return acc;
  }, []);

  const activeVendor = hoveredVendor || lockedVendor;
  const hoveredSlice = activeVendor
    ? slices.find((s) => s.vendor === activeVendor) ?? null
    : null;

  const centerValue = hoveredSlice ? hoveredSlice.reports : totalReports;
  const centerLabel = hoveredSlice
    ? `${hoveredSlice.vendor} (${hoveredSlice.pct}%)`
    : `${selectedLabel} Reports`;

  return (
    <ZzzFolderPanel
      tabLabel="UNIT MIX"
      tabAccent="orange"
      barcode="GI-MIX"
      brackets
      sticker={{ label: selectedLabel.toUpperCase(), tone: 'dark' }}
      className="h-full"
      bodyClassName="p-5 flex flex-col justify-between space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#262632]">
        <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0F172A] dark:text-[#F4F4F6]">
          Part Replacement Distribution
        </h3>
        <PieChart className="w-4 h-4 text-[#FF5A1F] dark:text-[#D8FF00] shrink-0" />
      </div>

      {/* PIE Doughnut + Selected Equipment Stats */}
      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* SVG Doughnut Chart */}
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="block -rotate-90"
          >
            {/* Track background */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#F0FDFA"
              strokeWidth={strokeWidth}
            />

            {/* Vendor Slices for Selected Equipment Type */}
            {slices.map(
              (slice) =>
                slice.reports > 0 && (
                  <circle
                    key={slice.vendor}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    stroke={activeVendor === slice.vendor ? slice.colors.hover : slice.colors.stroke}
                    strokeWidth={activeVendor === slice.vendor ? strokeWidth + 4 : strokeWidth}
                    strokeOpacity={activeVendor && activeVendor !== slice.vendor ? 0.45 : 1}
                    strokeDasharray={`${slice.dash} ${circumference}`}
                    strokeDashoffset={slice.offset}
                    className="transition-all duration-300 cursor-pointer"
                    onMouseEnter={() => setHoveredVendor(slice.vendor)}
                    onMouseLeave={() => setHoveredVendor(null)}
                    onClick={() => setLockedVendor((prev) => (prev === slice.vendor ? null : slice.vendor))}
                  />
                )
            )}
          </svg>

          {/* Center Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-3">
            <span className="text-xl font-extrabold font-mono text-[#0F172A] leading-none tabular-nums">
              <AnimatedNumber value={centerValue} duration={360} />
            </span>
            <span className="text-[10px] font-semibold text-[#64748B] mt-1 leading-tight">
              {centerLabel}
            </span>
          </div>
        </div>

        {/* Side Summary & Vendor Legend for Selected Equipment Type */}
        <div className="flex-1 w-full space-y-2 tabular-nums">
          <div className="p-2.5 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0F172A]">{selectedLabel} Total</span>
              <span className="text-[11px] font-mono font-extrabold text-[#0F766E] bg-[#F0FDFA] border border-[#E2E8F0] px-1.5 py-0.5 rounded-[6px]">
                <AnimatedNumber value={activeStats.pct} format={(v) => `${Math.round(v)}%`} /> of all
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2 text-[11px]">
              <span className="font-bold text-[#0F172A]">
                <AnimatedNumber value={totalReports} /> reports
              </span>
              <span className="font-mono text-[#64748B]">
                <strong className="text-[#0F172A]"><AnimatedNumber value={totalPcs} /></strong> PCS ·{' '}
                <strong className="text-[#0F172A]"><AnimatedNumber value={totalSet} /></strong> SET
              </span>
            </div>
          </div>

          {slices.length > 0 && (
            <div className="space-y-1.5">
              {slices.map((slice) => (
                <div
                  key={slice.vendor}
                  onMouseEnter={() => setHoveredVendor(slice.vendor)}
                  onMouseLeave={() => setHoveredVendor(null)}
                  onClick={() => setLockedVendor((prev) => (prev === slice.vendor ? null : slice.vendor))}
                  className={`vt-row-interactive flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] border text-[11px] cursor-pointer ${
                    activeVendor === slice.vendor
                      ? 'bg-[#F0FDFA] border-[#0D9488] shadow-2xs'
                      : 'bg-white border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 transition-transform ${activeVendor === slice.vendor ? 'scale-125' : ''} ${slice.colors.dot}`} />
                    <span className="font-bold text-[#0F172A] truncate">{slice.vendor}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono">
                    <span className="font-bold text-[#0F766E]">
                      <AnimatedNumber value={slice.reports} />
                    </span>
                    <span className="text-[10px] font-semibold text-[#64748B] w-[38px] text-right">
                      {slice.pct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Equipment & Vendor Breakdown Table (Filtered to Selected Type) */}
      <div className="overflow-x-auto rounded-[12px] border border-[#E2E8F0]">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
            <tr>
              <th className="py-2 px-3">Equipment</th>
              <th className="py-2 px-3">Vendor</th>
              <th className="py-2 px-3 text-right">Reports</th>
              <th className="py-2 px-3 text-right">PCS</th>
              <th className="py-2 px-3 text-right">SET</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]/70">
            {filteredRows.length > 0 ? (
              filteredRows.map((r, idx) => {
                const colors = getVendorColors(r.vendor, idx);
                return (
                  <tr
                    key={`${r.equipment}-${r.vendor}`}
                    onMouseEnter={() => setHoveredVendor(r.vendor)}
                    onMouseLeave={() => setHoveredVendor(null)}
                    className={`transition-colors ${
                      hoveredVendor === r.vendor ? 'bg-[#F0FDFA]/80' : 'hover:bg-[#F0FDFA]/50'
                    }`}
                  >
                    <td className="py-2 px-3 font-semibold text-[#0F172A] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${colors.dot}`} />
                        {r.equipment}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-bold text-[#0F172A] whitespace-nowrap">
                      {r.vendor}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-extrabold text-[#0F766E]">
                      {r.reports.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[#1E293B]">
                      {r.pcs_qty.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[#1E293B]">
                      {r.set_qty.toLocaleString('en-US')}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="py-5 text-center text-[#64748B]">
                  No {selectedLabel.toLowerCase()} replacement data available.
                </td>
              </tr>
            )}
          </tbody>
          {filteredRows.length > 0 && (
            <tfoot className="bg-[#F8FAFC] border-t border-[#E2E8F0] font-bold text-[#0F172A]">
              <tr>
                <td colSpan={2} className="py-2 px-3 text-[11px] uppercase tracking-wider text-[#64748B]">
                  Total
                </td>
                <td className="py-2 px-3 text-right font-mono font-extrabold text-[#0F766E]">
                  {totalReports.toLocaleString('en-US')}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {totalPcs.toLocaleString('en-US')}
                </td>
                <td className="py-2 px-3 text-right font-mono">
                  {totalSet.toLocaleString('en-US')}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </ZzzFolderPanel>
  );
};
