import React, { useState, useRef, useEffect } from 'react';
import { formatDate } from '../../utils/format.js';

export interface PartDailyTrendPoint {
  date: string;
  label: string;
  reports: number;
  pm_reports: number;
  corrective_reports: number;
  total_qty: number;
}

interface PartDailyTrendChartProps {
  trendData: PartDailyTrendPoint[];
  loading?: boolean;
}

function buildTopRoundedBarPath(x: number, y: number, width: number, height: number, radius: number): string {
  if (height <= 0 || width <= 0) return '';
  const r = Math.min(radius, width / 2, height);
  const right = x + width;
  const bottom = y + height;
  return [
    `M ${x} ${bottom}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${right - r} ${y}`,
    `Q ${right} ${y} ${right} ${y + r}`,
    `L ${right} ${bottom}`,
    'Z'
  ].join(' ');
}

export const PartDailyTrendChart: React.FC<PartDailyTrendChartProps> = ({
  trendData,
  loading = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(520);
  const [hoveredPoint, setHoveredPoint] = useState<(PartDailyTrendPoint & { x: number; y: number }) | null>(null);

  const data = trendData && trendData.length > 0 ? trendData : [];

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const paddingLeft = 48;
  const paddingRight = 36;
  const paddingTop = 28;
  const paddingBottom = 42;
  const chartHeight = 232;
  const baselineY = chartHeight - paddingBottom;

  // Keep comfortable horizontal spacing per bar while respecting browser SVG max width (~28,000px)
  const maxSvgWidth = 28000;
  const desiredBarSlot = 56;
  const rawNeededWidth = paddingLeft + paddingRight + Math.max(1, data.length) * desiredBarSlot;
  const contentWidth = Math.max(containerWidth, Math.min(maxSvgWidth, rawNeededWidth));

  // Actual pixel slot width per bar
  const usableWidth = Math.max(1, contentWidth - paddingLeft - paddingRight);
  const slotWidth = data.length > 0 ? usableWidth / data.length : usableWidth;
  const barWidth =
    data.length <= 1
      ? Math.min(44, Math.max(24, slotWidth * 0.3))
      : Math.max(8, Math.min(34, Math.floor(slotWidth * 0.62)));

  // Guarantee X-axis date labels NEVER collide or overlap regardless of total day count
  const minDateLabelGapPx = 76;
  const dateLabelStep = Math.max(1, Math.ceil(minDateLabelGapPx / Math.max(1, slotWidth)));

  // Guarantee numeric value labels above bars never collide on dense datasets
  const minValueLabelGapPx = 24;
  const valueLabelStep = Math.max(1, Math.ceil(minValueLabelGapPx / Math.max(1, slotWidth)));

  // Auto-scroll to end (most recent dates) on mount or data change
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollLeft = containerRef.current.scrollWidth;
    }
  }, [data.length, contentWidth]);

  const maxVal = Math.max(5, ...data.map((d) => d.reports));
  const yTicks = [0, Math.ceil(maxVal / 2), maxVal];

  const getCenterX = (index: number) => {
    if (data.length <= 1) return contentWidth / 2;
    return paddingLeft + slotWidth * index + slotWidth / 2;
  };

  const getY = (val: number) => {
    const usableHeight = chartHeight - paddingTop - paddingBottom;
    const ratio = val / maxVal;
    return baselineY - ratio * usableHeight;
  };

  const totalReportsSum = data.reduce((sum, d) => sum + (Number(d.reports) || 0), 0);
  const firstDateLabel = data.length > 0 ? formatDate(data[0].date) : '';
  const lastDateLabel = data.length > 0 ? formatDate(data[data.length - 1].date) : '';
  const hitWidth = Math.max(12, Math.min(54, slotWidth));

  // Precompute which indices display date labels so the last label never collides with the previous one
  const visibleDateIndices = new Set<number>();
  if (data.length > 0) {
    let lastShownIdx = -Infinity;
    for (let i = 0; i < data.length; i += dateLabelStep) {
      visibleDateIndices.add(i);
      lastShownIdx = i;
    }
    const lastIdx = data.length - 1;
    if (!visibleDateIndices.has(lastIdx)) {
      const distFromPrev = (lastIdx - lastShownIdx) * slotWidth;
      if (distFromPrev < minDateLabelGapPx && lastShownIdx > 0) {
        visibleDateIndices.delete(lastShownIdx);
      }
      visibleDateIndices.add(lastIdx);
    }
  }

  return (
    <div className="relative w-full min-w-0 min-h-[256px] flex flex-col justify-between select-none">
      {/* Scrollable Bar Chart Body */}
      <div
        ref={containerRef}
        className="w-full min-w-0 overflow-x-auto overflow-y-hidden pb-1.5 relative scrollbar-thin focus:outline-none"
        style={{ scrollBehavior: 'smooth' }}
      >
        <svg
          width={contentWidth}
          height={chartHeight}
          style={{ width: `${contentWidth}px`, minWidth: `${contentWidth}px` }}
          className="max-w-none shrink-0 overflow-visible block"
        >
          <defs>
            <linearGradient id="partBarAzure" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0D9488" />
              <stop offset="100%" stopColor="#0F766E" />
            </linearGradient>
            <linearGradient id="partBarAzureHover" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5B9BF0" />
              <stop offset="100%" stopColor="#0F766E" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {yTicks.map((tick, i) => {
            const y = getY(tick);
            const isBase = tick === 0;
            return (
              <g key={i}>
                <line
                  x1={paddingLeft - 8}
                  y1={y}
                  x2={contentWidth - paddingRight + 8}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                  strokeDasharray={isBase ? undefined : '4 4'}
                />
                <text
                  x={paddingLeft - 14}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="currentColor"
                  className="text-[11px] font-mono text-[#64748B] font-semibold"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Azure Blue Bars, Value Labels, and Date Labels */}
          {data.map((d, i) => {
            const cx = getCenterX(i);
            const y = getY(d.reports);
            const barHeight = Math.max(d.reports > 0 ? 3 : 0, baselineY - y);
            const barX = cx - barWidth / 2;
            const barY = baselineY - barHeight;
            const isHovered = hoveredPoint?.date === d.date;
            const showDateLabel = visibleDateIndices.has(i);
            const showValueLabel =
              isHovered || i % valueLabelStep === 0 || i === data.length - 1;

            return (
              <g
                key={d.date}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPoint({ ...d, x: cx, y: barY })}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                {/* Invisible hit area for smooth hovering */}
                <rect
                  x={cx - hitWidth / 2}
                  y={paddingTop}
                  width={hitWidth}
                  height={chartHeight - paddingTop - paddingBottom + 28}
                  fill="transparent"
                />

                {/* Subtle column highlight on hover */}
                {isHovered && (
                  <rect
                    x={barX - 3}
                    y={paddingTop}
                    width={barWidth + 6}
                    height={baselineY - paddingTop}
                    rx="4"
                    fill="#F0FDFA"
                    fillOpacity="0.8"
                  />
                )}

                {/* Azure Blue Bar with rounded top */}
                {barHeight > 0 && (
                  <path
                    d={buildTopRoundedBarPath(barX, barY, barWidth, barHeight, 4)}
                    fill={isHovered ? 'url(#partBarAzureHover)' : 'url(#partBarAzure)'}
                    stroke={isHovered ? '#0F172A' : '#0F766E'}
                    strokeWidth={isHovered ? '1.25' : '0.75'}
                    className="transition-all duration-150"
                  />
                )}

                {/* Value label above bar */}
                {showValueLabel && (
                  <text
                    x={cx}
                    y={barY - 6}
                    textAnchor="middle"
                    fill="currentColor"
                    className={`text-[10px] font-mono font-bold transition-all ${
                      isHovered ? 'text-[#0D9488] font-black' : 'text-[#0F172A]'
                    }`}
                  >
                    {d.reports}
                  </text>
                )}

                {/* X-axis tick & non-overlapping Date label */}
                {showDateLabel && (
                  <>
                    <line
                      x1={cx}
                      y1={baselineY}
                      x2={cx}
                      y2={baselineY + 5}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <text
                      x={cx}
                      y={baselineY + 20}
                      textAnchor="middle"
                      fill="currentColor"
                      className={`text-[10px] font-mono font-semibold transition-colors ${
                        isHovered ? 'text-[#0D9488]' : 'text-[#64748B]'
                      }`}
                    >
                      {d.label}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {hoveredPoint && (
          <div
            className="absolute z-20 pointer-events-none bg-white border border-[#E2E8F0] shadow-md rounded-[10px] px-3 py-1.5 text-xs transform -translate-x-1/2 -translate-y-full -mt-2 transition-all whitespace-nowrap"
            style={{
              left: `${Math.min(Math.max(hoveredPoint.x, 110), contentWidth - 110)}px`,
              top: `${Math.max(hoveredPoint.y, 48)}px`
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold text-[#0F172A] font-mono">
                {formatDate(hoveredPoint.date)}
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] font-mono font-bold">
                {hoveredPoint.total_qty} qty
              </span>
            </div>
            <div className="text-[11px] text-[#64748B] mt-1 flex items-center gap-2 font-mono">
              <span>
                Total: <strong className="text-[#0F172A]">{hoveredPoint.reports}</strong>
              </span>
              <span className="text-[#38B58C]">PM: {hoveredPoint.pm_reports}</span>
              <span className="text-[#F29B38]">Finding/CM: {hoveredPoint.corrective_reports}</span>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && (data.length === 0 || data.every((d) => d.reports === 0)) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-[#64748B] text-xs font-medium pointer-events-none">
            <span>No replacement data available for this period.</span>
          </div>
        )}
      </div>

      {/* Bottom Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] pt-1 px-1">
        <span className="font-mono tabular-nums">
          {data.length > 0
            ? data.length === 1
              ? firstDateLabel
              : `${firstDateLabel} – ${lastDateLabel} (${data.length} days with reports)`
            : ''}
        </span>
        <span className="font-mono tabular-nums">
          Total: <strong className="text-[#0F172A] font-bold">{totalReportsSum.toLocaleString('en-US')}</strong>{' '}
          {totalReportsSum === 1 ? 'report' : 'reports'}
        </span>
      </div>
    </div>
  );
};
