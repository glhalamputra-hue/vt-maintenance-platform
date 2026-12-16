import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import {
  KpiStatus,
  SCOPE_SHORT_LABELS,
  VendorKpiPeriodMode,
  VendorScopeCode,
  getKpiStatusLabel,
  getKpiStatusTextClass
} from '../../types/vendorKpi';

interface VendorKpiChartsProps {
  scopeCode: VendorScopeCode;
  chartData: any;
  selectedMonth: number;
  selectedYear: number;
  periodMode?: VendorKpiPeriodMode;
  onSelectTicket?: (ticketId: number) => void;
}

const ChartCard: React.FC<{
  title: string;
  meta?: string;
  status?: KpiStatus;
  children: React.ReactNode;
}> = ({ title, meta, status, children }) => (
  <div className="bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[12px] p-4 vt-card-lift flex flex-col justify-between">
    <div className="flex items-baseline justify-between gap-2 mb-3">
      <div className="min-w-0">
        <h4 className="text-sm font-semibold text-[#0F172A] dark:text-[#F0FDFA] truncate">{title}</h4>
        {meta && (
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 font-mono">{meta}</p>
        )}
      </div>
      {status && (
        <span className={`text-xs font-semibold shrink-0 ${getKpiStatusTextClass(status)}`}>
          {getKpiStatusLabel(status)}
        </span>
      )}
    </div>
    <div className="flex-1">{children}</div>
  </div>
);

const MonthlyBarThresholdChart: React.FC<{
  series: Array<{ month: number; label: string; actual: number | null; limit: number; status: KpiStatus }>;
  limit: number;
  selectedMonth: number;
  highlightSelectedMonth: boolean;
}> = ({ series, limit, selectedMonth, highlightSelectedMonth }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    limit + 2,
    ...series.map(s => (s.actual !== null ? s.actual : 0)),
    4
  );
  const svgW = 420;
  const svgH = 160;
  const padL = 28;
  const padR = 10;
  const padT = 16;
  const padB = 24;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const slotW = plotW / 12;
  const barW = Math.max(10, slotW - 10);

  const yOf = (v: number) => padT + plotH - (v / maxVal) * plotH;
  const limitY = yOf(limit);
  const hovered = hoveredIdx !== null ? series[hoveredIdx] : null;
  const hoveredCenterX =
    hoveredIdx !== null ? ((padL + hoveredIdx * slotW + slotW / 2) / svgW) * 100 : 0;

  return (
    <div className="w-full relative">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-44 overflow-visible"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {[0, Math.round(maxVal / 2), maxVal].map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padL}
              x2={svgW - padR}
              y1={yOf(tick)}
              y2={yOf(tick)}
              className="stroke-[#E2E8F0] dark:stroke-[#243B55]"
              strokeWidth="1"
            />
            <text
              x={padL - 6}
              y={yOf(tick) + 3}
              textAnchor="end"
              className="fill-[#64748B] dark:fill-[#94A3B8] text-[10px] font-mono"
            >
              {tick}
            </text>
          </g>
        ))}

        {limit > 0 && (
          <>
            <line
              x1={padL}
              x2={svgW - padR}
              y1={limitY}
              y2={limitY}
              stroke="#DC2626"
              strokeWidth="1.25"
              strokeDasharray="4 3"
            />
            <text
              x={svgW - padR}
              y={Math.max(11, limitY - 4)}
              textAnchor="end"
              className="fill-[#DC2626] dark:fill-[#F87171] text-[10px] font-mono font-semibold"
            >
              Batas {limit}
            </text>
          </>
        )}

        {series.map((d, i) => {
          const x = padL + i * slotW + (slotW - barW) / 2;
          const isSelected = highlightSelectedMonth && d.month === selectedMonth;
          const isHovered = hoveredIdx === i;
          const isDimmed = hoveredIdx !== null && hoveredIdx !== i;
          if (d.actual === null) {
            return (
              <g key={d.month} style={{ opacity: isDimmed ? 0.5 : 1 }} className="transition-opacity duration-150">
                <rect
                  x={x}
                  y={yOf(0) - 2}
                  width={barW}
                  height={2}
                  className="fill-[#E2E8F0] dark:fill-[#243B55]"
                />
                <text
                  x={x + barW / 2}
                  y={svgH - 6}
                  textAnchor="middle"
                  className="fill-[#94A3B8] text-[10px]"
                >
                  {d.label}
                </text>
              </g>
            );
          }

          const barH = Math.max(2, yOf(0) - yOf(d.actual));
          const fill =
            d.actual > d.limit
              ? '#DC2626'
              : d.actual === d.limit && d.limit > 0
              ? '#F59E0B'
              : '#16A34A';

          return (
            <g
              key={d.month}
              className="cursor-pointer transition-opacity duration-150"
              style={{ opacity: isDimmed ? 0.5 : 1 }}
              onMouseEnter={() => setHoveredIdx(i)}
            >
              <rect
                x={padL + i * slotW}
                y={padT}
                width={slotW}
                height={plotH + padB}
                fill="transparent"
              />
              {(isSelected || isHovered) && (
                <rect
                  x={x - 3}
                  y={padT - 2}
                  width={barW + 6}
                  height={plotH + 4}
                  rx={3}
                  className="fill-[#2563EB]/10 dark:fill-[#2563EB]/20"
                />
              )}
              <rect
                x={x}
                y={yOf(d.actual)}
                width={barW}
                height={barH}
                rx={2.5}
                fill={fill}
                className="vt-bar-rise"
                style={{
                  transformBox: 'fill-box',
                  transformOrigin: 'center bottom',
                  animationDelay: `${i * 35}ms`
                }}
              />
              {d.actual > 0 && (
                <text
                  x={x + barW / 2}
                  y={yOf(d.actual) - 4}
                  textAnchor="middle"
                  className="fill-[#0F172A] dark:fill-[#F0FDFA] text-[10px] font-mono font-semibold"
                >
                  {d.actual}
                </text>
              )}
              <text
                x={x + barW / 2}
                y={svgH - 6}
                textAnchor="middle"
                className={`text-[10px] ${
                  isSelected || isHovered
                    ? 'fill-[#2563EB] dark:fill-[#60A5FA] font-bold'
                    : 'fill-[#64748B] dark:fill-[#94A3B8]'
                }`}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && hovered.actual !== null && (
        <div
          className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 bg-[#0F172A] text-white text-[10.5px] font-mono rounded-lg px-2.5 py-1.5 shadow-md border border-white/10 whitespace-nowrap vt-tooltip-pop-plain"
          style={{ left: `${Math.min(Math.max(hoveredCenterX, 16), 84)}%` }}
        >
          <span className="font-bold text-[#93C5FD]">{hovered.label}</span>
          {' · '}
          <span className="font-bold">{hovered.actual}</span>
          {hovered.limit > 0 ? ` / batas ${hovered.limit}` : ''}
        </div>
      )}
    </div>
  );
};

export const VendorKpiCharts: React.FC<VendorKpiChartsProps> = ({
  scopeCode,
  chartData,
  selectedMonth,
  selectedYear,
  periodMode = 'monthly',
  onSelectTicket
}) => {
  if (!chartData) return null;
  const highlightSelectedMonth = periodMode === 'monthly';

  // 1. APEXLIFT & VERTEX ELEVATOR
  if (chartData.type === 'standard-elevator') {
    const ent = chartData.entrapmentTrend;
    return (
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F0FDFA]">
          Grafik {SCOPE_SHORT_LABELS[scopeCode]} ({selectedYear})
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard
            title="Breakdown per Bulan"
            meta={`Batas ≤ ${chartData.monthlyBreakdown.limit} / bulan`}
          >
            <MonthlyBarThresholdChart
              series={chartData.monthlyBreakdown.series}
              limit={chartData.monthlyBreakdown.limit}
              selectedMonth={selectedMonth}
              highlightSelectedMonth={highlightSelectedMonth}
            />
          </ChartCard>

          <ChartCard
            title="Passenger Entrapment per Bulan"
            meta={`Batas ≤ ${ent.limit} / bulan`}
          >
            <MonthlyBarThresholdChart
              series={ent.series.map((s: any) => ({
                month: s.month,
                label: s.label,
                actual: s.count,
                limit: ent.limit,
                status: s.status
              }))}
              limit={ent.limit}
              selectedMonth={selectedMonth}
              highlightSelectedMonth={highlightSelectedMonth}
            />
          </ChartCard>
        </div>
      </section>
    );
  }

  // 2. KINETIX — ELEVATOR
  if (chartData.type === 'kinetix-elevator') {
    const allowances = chartData.annualAllowances || [];
    const rep = chartData.repeatedBreakdownTrend;

    return (
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F0FDFA]">
          Grafik Kinetix Lift — Elevator ({selectedYear})
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title="KPI Operasional Central Atrium" meta="Ringkasan ketersediaan & stabilitas">
            <div className="space-y-4 pt-1">
              {allowances.map((a: any) => {
                const ratio = a.limit > 0 ? Math.min(100, (a.used / a.limit) * 100) : 0;
                const barColor =
                  a.status === 'Breached'
                    ? '#DC2626'
                    : a.status === 'At Limit'
                    ? '#F59E0B'
                    : '#16A34A';
                return (
                  <div key={a.kpiCode} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-[#0F172A] dark:text-[#F0FDFA] truncate">
                        {a.label}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F0FDFA] shrink-0">
                        {a.used} / {a.limit}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#E2E8F0] dark:bg-[#1E2E45] rounded-[3px] overflow-hidden">
                      <div
                        className="h-full vt-bar-slide vt-bar-sheen"
                        style={{ width: `${ratio}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </ChartCard>

          <ChartCard title="Breakdown Berulang (≤14 Hari)" meta="Target 0 / bulan">
            <MonthlyBarThresholdChart
              series={rep.series.map((s: any) => ({
                month: s.month,
                label: s.label,
                actual: s.count,
                limit: 0,
                status: s.status
              }))}
              limit={0}
              selectedMonth={selectedMonth}
              highlightSelectedMonth={highlightSelectedMonth}
            />
          </ChartCard>
        </div>
      </section>
    );
  }

  // 3. KINETIX — ESCALATOR
  const postPm = chartData.postPmBreakdown;
  const dt = chartData.downtimePerformance;

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F0FDFA]">
        Grafik Kinetix Esc — Escalator ({selectedYear})
      </h3>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Monthly Breakdown vs Limit */}
        <ChartCard
          title="Breakdown per Bulan"
          meta={`Batas ≤ ${chartData.monthlyBreakdown.limit} / bulan`}
        >
          <MonthlyBarThresholdChart
            series={chartData.monthlyBreakdown.series}
            limit={chartData.monthlyBreakdown.limit}
            selectedMonth={selectedMonth}
            highlightSelectedMonth={highlightSelectedMonth}
          />
        </ChartCard>

        {/* 2. Post-Maintenance Breakdown (0–10 Days) */}
        <ChartCard
          title="Breakdown 0–10 Hari Pasca PM"
          meta={`${postPm.incidentCount} kejadian · ${postPm.uniqueUnitCount} unit`}
          status={postPm.status}
        >
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
              <span>Hari 0 (PM)</span>
              <span>Hari 5</span>
              <span>Hari 10</span>
            </div>
            <div className="relative h-9 bg-[#F8FAFC] dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#243B55] rounded-[4px] flex items-center">
              <div className="absolute inset-x-0 top-1/2 h-px bg-[#E2E8F0] dark:bg-[#243B55]" />
              {postPm.points.length === 0 ? (
                <span className="w-full text-center text-xs text-[#16A34A] font-medium">
                  0 kejadian
                </span>
              ) : (
                postPm.points.map((pt: any, idx: number) => {
                  const leftPct = Math.min(96, Math.max(4, (pt.daysAfterPm / 10) * 100));
                  return (
                    <button
                      key={`${pt.ticketId}-${idx}`}
                      type="button"
                      onClick={() => onSelectTicket?.(pt.ticketId)}
                      title={`${pt.unitName} · #${pt.ticketNumber} · +${pt.daysAfterPm}h (${pt.problemDate})`}
                      className="absolute -translate-x-1/2 w-3 h-3 rounded-full bg-[#DC2626] border-2 border-white dark:border-[#0F1B2D] cursor-pointer hover:scale-125 transition-transform"
                      style={{ left: `${leftPct}%` }}
                    />
                  );
                })
              )}
            </div>
            {postPm.points.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {postPm.points.slice(0, 6).map((pt: any) => (
                  <button
                    key={pt.ticketId}
                    type="button"
                    onClick={() => onSelectTicket?.(pt.ticketId)}
                    className="text-[11px] font-mono text-[#DC2626] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    {pt.unitName} (+{pt.daysAfterPm}h)
                  </button>
                ))}
              </div>
            )}
          </div>
        </ChartCard>

        {/* 3. Top Unit Downtime */}
        <ChartCard
          title="Top Downtime per Unit"
          meta={
            dt.byUnit.length > 0
              ? `Total ${dt.totalDowntimeHours}j · Terlama ${dt.maxIncidentHours}j`
              : periodMode === 'yearly'
              ? `Tahun ${selectedYear}`
              : 'Bulan terpilih'
          }
        >
          {dt.byUnit.length === 0 ? (
            <div className="h-36 flex flex-col items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8]">
              <Clock className="w-4 h-4 mb-1 opacity-60" />
              Tidak ada downtime
            </div>
          ) : (
            <div className="space-y-2.5">
              {dt.byUnit.slice(0, 5).map((u: any) => {
                const maxH = Math.max(...dt.byUnit.map((x: any) => x.totalHours), 1);
                const wPct = Math.max(4, (u.totalHours / maxH) * 100);
                return (
                  <div key={u.unitName} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-medium text-[#0F172A] dark:text-[#F0FDFA] truncate">
                        {u.unitName}
                      </span>
                      <span className="font-mono tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                        {u.totalHours}j ({u.incidents}x)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#E2E8F0] dark:bg-[#1E2E45] rounded-[2px] overflow-hidden">
                      <div
                        className="h-full rounded-[2px] bg-[#2563EB] vt-bar-slide vt-bar-sheen"
                        style={{ width: `${wPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ChartCard>
      </div>
    </section>
  );
};
