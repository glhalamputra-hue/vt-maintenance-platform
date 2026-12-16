import React, { useState, useRef, useEffect } from 'react';
import { AnimatedNumber } from '../common/PlayfulMotion.js';

export interface PartMonthlyTrendPoint {
  month: string;
  label: string;
  fullLabel: string;
  reports: number;
  pm_reports: number;
  corrective_reports: number;
  total_qty: number;
}

interface PartMonthlyTrendChartProps {
  trendData: PartMonthlyTrendPoint[];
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

export const PartMonthlyTrendChart: React.FC<PartMonthlyTrendChartProps> = ({
  trendData,
  loading = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(520);
  const [hoveredPoint, setHoveredPoint] = useState<(PartMonthlyTrendPoint & { x: number; y: number }) | null>(null);
  const [pinnedMonth, setPinnedMonth] = useState<string | null>(null);

  const data = trendData && trendData.length > 0 ? trendData : [];
  const animKey = `${data.length}-${data[0]?.month || ''}-${data[data.length - 1]?.month || ''}-${data.reduce((s, d) => s + d.reports, 0)}`;

  useEffect(() => {
    setPinnedMonth(null);
  }, [animKey]);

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

  const maxSvgWidth = 28000;
  const desiredBarSlot = 78;
  const rawNeededWidth = paddingLeft + paddingRight + Math.max(1, data.length) * desiredBarSlot;
  const contentWidth = Math.max(containerWidth, Math.min(maxSvgWidth, rawNeededWidth));

  const usableWidth = Math.max(1, contentWidth - paddingLeft - paddingRight);
  const slotWidth = data.length > 0 ? usableWidth / data.length : usableWidth;
  const barWidth =
    data.length <= 1
      ? Math.min(54, Math.max(32, slotWidth * 0.28))
      : Math.max(18, Math.min(44, Math.floor(slotWidth * 0.56)));

  const minMonthLabelGapPx = 68;
  const monthLabelStep = Math.max(1, Math.ceil(minMonthLabelGapPx / Math.max(1, slotWidth)));

  // Auto-scroll to end (most recent months) on mount or data change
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
  const firstMonthLabel = data.length > 0 ? data[0].label : '';
  const lastMonthLabel = data.length > 0 ? data[data.length - 1].label : '';
  const hitWidth = Math.max(24, Math.min(72, slotWidth));

  // Precompute visible X-axis month labels without collisions
  const visibleMonthIndices = new Set<number>();
  if (data.length > 0) {
    let lastShownIdx = -Infinity;
    for (let i = 0; i < data.length; i += monthLabelStep) {
      visibleMonthIndices.add(i);
      lastShownIdx = i;
    }
    const lastIdx = data.length - 1;
    if (!visibleMonthIndices.has(lastIdx)) {
      const distFromPrev = (lastIdx - lastShownIdx) * slotWidth;
      if (distFromPrev < minMonthLabelGapPx && lastShownIdx > 0) {
        visibleMonthIndices.delete(lastShownIdx);
      }
      visibleMonthIndices.add(lastIdx);
    }
  }

  return (
    <div className="relative w-full min-w-0 min-h-[256px] flex flex-col justify-between select-none">
      {/* Scrollable Monthly Bar Chart Body */}
      <div
        ref={containerRef}
        className="w-full min-w-0 overflow-x-auto overflow-y-hidden pb-1.5 relative scrollbar-thin focus:outline-none"
        style={{ scrollBehavior: 'smooth' }}
      >
        <svg
          key={animKey}
          width={contentWidth}
          height={chartHeight}
          style={{ width: `${contentWidth}px`, minWidth: `${contentWidth}px` }}
          className="max-w-none shrink-0 overflow-visible block"
        >
          <defs>
            <linearGradient id="partMonthlyBarAzure" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0D9488" />
              <stop offset="100%" stopColor="#0F766E" />
            </linearGradient>
            <linearGradient id="partMonthlyBarAzureHover" x1="0" y1="0" x2="0" y2="1">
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

          {/* Monthly Bars, Value Labels, and Month Labels */}
          {data.map((d, i) => {
            const cx = getCenterX(i);
            const y = getY(d.reports);
            const barHeight = Math.max(d.reports > 0 ? 4 : 0, baselineY - y);
            const barX = cx - barWidth / 2;
            const barY = baselineY - barHeight;
            const isHovered = hoveredPoint?.month === d.month;
            const isPinned = pinnedMonth === d.month;
            const isActive = isHovered || isPinned;
            const showMonthLabel = visibleMonthIndices.has(i);

            return (
              <g
                key={d.month}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPoint({ ...d, x: cx, y: barY })}
                onMouseLeave={() => setHoveredPoint(null)}
                onClick={() => setPinnedMonth((prev) => (prev === d.month ? null : d.month))}
              >
                {/* Invisible hit area for smooth hovering */}
                <rect
                  x={cx - hitWidth / 2}
                  y={paddingTop}
                  width={hitWidth}
                  height={chartHeight - paddingTop - paddingBottom + 28}
                  fill="transparent"
                />

                {/* Subtle column highlight on hover or pin */}
                {isActive && (
                  <rect
                    x={barX - 4}
                    y={paddingTop}
                    width={barWidth + 8}
                    height={baselineY - paddingTop}
                    rx="6"
                    fill="#F0FDFA"
                    fillOpacity="0.85"
                  />
                )}

                {/* Azure Blue Bar with staggered rise animation */}
                {barHeight > 0 && (
                  <path
                    d={buildTopRoundedBarPath(barX, barY, barWidth, barHeight, 5)}
                    fill={isActive ? 'url(#partMonthlyBarAzureHover)' : 'url(#partMonthlyBarAzure)'}
                    stroke={isActive ? '#0F172A' : '#0F766E'}
                    strokeWidth={isActive ? '1.35' : '0.75'}
                    style={{ animationDelay: `${Math.min(i * 32, 380)}ms` }}
                    className="vt-bar-rise transition-all duration-150"
                  />
                )}

                {/* Value label above bar */}
                <text
                  x={cx}
                  y={barY - 6}
                  textAnchor="middle"
                  fill="currentColor"
                  className={`text-[10px] font-mono font-bold transition-all ${
                    isHovered
                      ? 'text-[#0D9488] font-black'
                      : d.reports === 0
                      ? 'text-[#8AA6C2]'
                      : 'text-[#0F172A]'
                  }`}
                >
                  {d.reports}
                </text>

                {/* X-axis tick & non-overlapping Month label */}
                {showMonthLabel && (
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

        {/* Floating Spring Tooltip */}
        {(() => {
          const pinnedObj = pinnedMonth
            ? (() => {
                const idx = data.findIndex((d) => d.month === pinnedMonth);
                if (idx === -1) return null;
                const d = data[idx];
                const barH = Math.max(d.reports > 0 ? 4 : 0, baselineY - getY(d.reports));
                return { ...d, x: getCenterX(idx), y: baselineY - barH };
              })()
            : null;
          const activeTip = hoveredPoint || pinnedObj;
          if (!activeTip) return null;
          return (
            <div
              key={activeTip.month}
              className="vt-tooltip-pop absolute z-20 pointer-events-none bg-white border border-[#0D9488]/40 shadow-lg rounded-[12px] px-3 py-1.5 text-xs -mt-2 whitespace-nowrap"
              style={{
                left: `${Math.min(Math.max(activeTip.x, 120), contentWidth - 120)}px`,
                top: `${Math.max(activeTip.y, 48)}px`,
                transform: 'translate(-50%, -100%)'
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-[#0F172A]">
                  {activeTip.fullLabel || activeTip.label}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] font-mono font-bold">
                  {activeTip.total_qty} qty
                </span>
              </div>
              <div className="text-[11px] text-[#64748B] mt-1 flex items-center gap-2 font-mono">
                <span>
                  Total: <strong className="text-[#0F172A]">{activeTip.reports}</strong>
                </span>
                <span className="text-[#38B58C]">PM: {activeTip.pm_reports}</span>
                <span className="text-[#F29B38]">Finding/CM: {activeTip.corrective_reports}</span>
              </div>
            </div>
          );
        })()}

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
              ? data[0].fullLabel || firstMonthLabel
              : `${firstMonthLabel} – ${lastMonthLabel} (${data.length} months)`
            : ''}
        </span>
        <span className="font-mono tabular-nums">
          Total: <strong className="text-[#0F172A] font-bold"><AnimatedNumber value={totalReportsSum} /></strong>{' '}
          {totalReportsSum === 1 ? 'report' : 'reports'}
        </span>
      </div>
    </div>
  );
};
