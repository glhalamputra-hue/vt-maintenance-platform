import React, { useMemo, useState, useRef, useEffect } from 'react';
import { formatDate } from '../../utils/format.js';

export interface CategoryTrendPoint {
  date: string;
  total: number;
  breakdown: number;
  elevator_breakdown?: number;
  escalator_breakdown?: number;
  inconvenience: number;
  eksternal: number;
}

interface CategoryDailyTrendChartProps {
  trendData: CategoryTrendPoint[];
  mode: 'breakdown' | 'unit-split' | 'all';
  loading?: boolean;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : points.length - 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(m) || isNaN(d) || m < 1 || m > 12) return dateStr;
  return `${d} ${months[m - 1]}`;
}

export const CategoryDailyTrendChart: React.FC<CategoryDailyTrendChartProps> = ({
  trendData,
  mode,
  loading = false
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollContainerRef.current && trendData.length > 0) {
      scrollContainerRef.current.scrollLeft = scrollContainerRef.current.scrollWidth;
    }
  }, [trendData]);

  const chartHeight = 232;
  const padTop = 24;
  const padBottom = 34;
  const padLeft = 36;
  const padRight = 24;
  const plotHeight = chartHeight - padTop - padBottom;

  const { svgWidth, maxVal, yTicks, breakdownPts, elevPts, escPts, inconvPts, eksternalPts } = useMemo(() => {
    const count = trendData.length;
    const step = count > 14 ? 54 : Math.max(60, Math.floor(540 / Math.max(1, count)));
    const width = Math.max(520, padLeft + padRight + Math.max(0, count - 1) * step);

    let peak = 1;
    for (const pt of trendData) {
      if (mode === 'breakdown') {
        if (pt.breakdown > peak) peak = pt.breakdown;
      } else if (mode === 'unit-split') {
        peak = Math.max(peak, pt.elevator_breakdown ?? 0, pt.escalator_breakdown ?? 0);
      } else {
        peak = Math.max(peak, pt.breakdown, pt.inconvenience, pt.eksternal);
      }
    }
    const niceMax = peak <= 4 ? 4 : Math.ceil(peak / 2) * 2;
    const ticks = [0, Math.round(niceMax / 2), niceMax];

    const getX = (i: number) =>
      count === 1 ? padLeft + (width - padLeft - padRight) / 2 : padLeft + i * step;
    const getY = (val: number) => padTop + plotHeight - (val / niceMax) * plotHeight;

    return {
      svgWidth: width,
      maxVal: niceMax,
      yTicks: ticks,
      breakdownPts: trendData.map((d, i) => ({ x: getX(i), y: getY(d.breakdown) })),
      elevPts: trendData.map((d, i) => ({ x: getX(i), y: getY(d.elevator_breakdown ?? 0) })),
      escPts: trendData.map((d, i) => ({ x: getX(i), y: getY(d.escalator_breakdown ?? 0) })),
      inconvPts: trendData.map((d, i) => ({ x: getX(i), y: getY(d.inconvenience) })),
      eksternalPts: trendData.map((d, i) => ({ x: getX(i), y: getY(d.eksternal) }))
    };
  }, [trendData, mode, plotHeight]);

  if (loading) {
    return (
      <div className="h-[236px] flex items-center justify-center text-xs text-[#64748B]">
        Loading trend chart...
      </div>
    );
  }

  if (!trendData || trendData.length === 0) {
    return (
      <div className="h-[236px] flex flex-col items-center justify-center text-center px-4">
        <p className="text-xs font-semibold text-[#0F172A]">No categorized report trend yet</p>
        <p className="text-[11px] text-[#64748B] mt-1">
          Trend curves appear once approved tickets are categorized by Coordinator.
        </p>
      </div>
    );
  }

  const breakdownLine = buildSmoothPath(breakdownPts);
  const breakdownArea =
    breakdownPts.length > 0
      ? `${breakdownLine} L ${breakdownPts[breakdownPts.length - 1].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} L ${breakdownPts[0].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} Z`
      : '';
  const elevLine = buildSmoothPath(elevPts);
  const escLine = buildSmoothPath(escPts);
  const inconvLine = buildSmoothPath(inconvPts);
  const eksternalLine = buildSmoothPath(eksternalPts);

  const hoveredItem = hoveredIdx !== null ? trendData[hoveredIdx] : null;
  const hoveredPt = hoveredIdx !== null ? breakdownPts[hoveredIdx] : null;

  return (
    <div className="w-full space-y-2">
      {/* Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          {mode === 'unit-split' ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488]" />
                Breakdown Elevator (Lift)
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#28B5CD]" />
                Breakdown Escalator
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EB6979]" />
                Breakdown
              </span>
              {mode === 'all' && (
                <>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F29B38]" />
                    Inconvenience
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28B5CD]" />
                    External
                  </span>
                </>
              )}
            </>
          )}
        </div>
        <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
          {trendData.length} {trendData.length === 1 ? 'day' : 'days'} recorded
        </span>
      </div>

      {/* Scrollable Chart Viewport */}
      <div ref={scrollContainerRef} className="w-full overflow-x-auto pb-1">
        <div className="relative" style={{ width: `${svgWidth}px`, minWidth: '100%' }}>
          <svg
            viewBox={`0 0 ${svgWidth} ${chartHeight}`}
            width={svgWidth}
            height={chartHeight}
            className="w-full h-auto block overflow-visible"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="catBreakdownArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EB6979" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#EB6979" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines & Y-axis labels */}
            {yTicks.map((tick) => {
              const y = padTop + plotHeight - (tick / maxVal) * plotHeight;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-[#64748B] text-[10px] font-mono tabular-nums"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {mode === 'unit-split' ? (
              <>
                {elevLine && (
                  <path
                    d={elevLine}
                    fill="none"
                    stroke="#0D9488"
                    strokeWidth={2.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {escLine && (
                  <path
                    d={escLine}
                    fill="none"
                    stroke="#28B5CD"
                    strokeWidth={2.4}
                    strokeDasharray="6 3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </>
            ) : (
              <>
                {breakdownArea && <path d={breakdownArea} fill="url(#catBreakdownArea)" />}
                {mode === 'all' && inconvLine && (
                  <path
                    d={inconvLine}
                    fill="none"
                    stroke="#F29B38"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.95}
                  />
                )}
                {mode === 'all' && eksternalLine && (
                  <path
                    d={eksternalLine}
                    fill="none"
                    stroke="#28B5CD"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={0.95}
                  />
                )}
                {breakdownLine && (
                  <path
                    d={breakdownLine}
                    fill="none"
                    stroke="#EB6979"
                    strokeWidth={2.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </>
            )}

            {/* Hover vertical guide */}
            {hoveredPt && (
              <line
                x1={hoveredPt.x}
                y1={padTop}
                x2={hoveredPt.x}
                y2={padTop + plotHeight}
                stroke="#0F766E"
                strokeWidth={1}
                strokeDasharray="3 3"
                strokeOpacity={0.55}
              />
            )}

            {/* Data Points & X-axis labels */}
            {trendData.map((d, i) => {
              const bp = breakdownPts[i];
              const elp = elevPts[i];
              const esp = escPts[i];
              const ip = inconvPts[i];
              const ep = eksternalPts[i];
              const isHovered = hoveredIdx === i;
              const showLabel = trendData.length <= 12 || i % 2 === 0 || i === trendData.length - 1;

              return (
                <g key={d.date}>
                  <rect
                    x={bp.x - 22}
                    y={padTop}
                    width={44}
                    height={plotHeight + padBottom}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(i)}
                  />

                  {mode === 'unit-split' ? (
                    <>
                      <circle
                        cx={elp.x}
                        cy={elp.y}
                        r={isHovered ? 5 : 3.2}
                        fill={isHovered ? '#0D9488' : '#FFFFFF'}
                        stroke="#0D9488"
                        strokeWidth={2.2}
                      />
                      <circle
                        cx={esp.x}
                        cy={esp.y}
                        r={isHovered ? 5 : 3.2}
                        fill={isHovered ? '#28B5CD' : '#FFFFFF'}
                        stroke="#28B5CD"
                        strokeWidth={2.2}
                      />
                    </>
                  ) : (
                    <>
                      {mode === 'all' && (
                        <>
                          <circle
                            cx={ip.x}
                            cy={ip.y}
                            r={isHovered ? 4.5 : 2.8}
                            fill="#FFFFFF"
                            stroke="#F29B38"
                            strokeWidth={2}
                          />
                          <circle
                            cx={ep.x}
                            cy={ep.y}
                            r={isHovered ? 4.5 : 2.8}
                            fill="#FFFFFF"
                            stroke="#28B5CD"
                            strokeWidth={2}
                          />
                        </>
                      )}

                      <circle
                        cx={bp.x}
                        cy={bp.y}
                        r={isHovered ? 5.5 : 3.5}
                        fill={isHovered ? '#EB6979' : '#FFFFFF'}
                        stroke="#EB6979"
                        strokeWidth={2.2}
                      />

                      {d.breakdown > 0 && mode === 'breakdown' && (
                        <text
                          x={bp.x}
                          y={bp.y - 9}
                          textAnchor="middle"
                          className="fill-[#EB6979] text-[10px] font-mono font-bold tabular-nums"
                        >
                          {d.breakdown}
                        </text>
                      )}
                    </>
                  )}

                  {showLabel && (
                    <text
                      x={bp.x}
                      y={chartHeight - 10}
                      textAnchor="middle"
                      className="fill-[#64748B] text-[10px] font-mono"
                    >
                      {formatShortDate(d.date)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Floating Hover Tooltip */}
          {hoveredItem && hoveredPt && (
            <div
              className="pointer-events-none absolute top-2 z-20 bg-[#0F172A]/95 text-white text-[11px] rounded-[12px] px-3 py-2 shadow-lg border border-[#243242] min-w-[180px]"
              style={{
                left: `${Math.min(Math.max(hoveredPt.x - 90, 8), Math.max(8, svgWidth - 190))}px`
              }}
            >
              <div className="font-mono font-bold text-[#F0FDFA] border-b border-[#243242] pb-1 mb-1.5">
                {formatDate(hoveredItem.date)}
              </div>
              <div className="space-y-1 tabular-nums">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-[#EB6979] font-semibold">
                    <span className="w-2 h-2 rounded-full bg-[#EB6979]" />
                    Breakdown Total
                  </span>
                  <span className="font-mono font-bold text-white">{hoveredItem.breakdown}</span>
                </div>
                <div className="pl-3.5 text-[10px] text-[#C4D7EA] flex items-center justify-between gap-2">
                  <span>Lift: <strong className="text-[#91BDF2] font-mono">{hoveredItem.elevator_breakdown ?? 0}</strong></span>
                  <span>Escalator: <strong className="text-[#5CC6D9] font-mono">{hoveredItem.escalator_breakdown ?? 0}</strong></span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <span className="flex items-center gap-1.5 text-[#F29B38]">
                    <span className="w-2 h-2 rounded-full bg-[#F29B38]" />
                    Inconvenience
                  </span>
                  <span className="font-mono font-bold text-white">{hoveredItem.inconvenience}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-[#28B5CD]">
                    <span className="w-2 h-2 rounded-full bg-[#28B5CD]" />
                    External
                  </span>
                  <span className="font-mono font-bold text-white">{hoveredItem.eksternal}</span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#243242] text-[#C4D7EA]">
                  <span>Total Categorized</span>
                  <span className="font-mono font-bold text-white">{hoveredItem.total}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
