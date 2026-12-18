import React, { useState, useRef, useEffect } from 'react';
import { formatDateShort } from '../../utils/format.js';
import { AnimatedNumber } from '../common/PlayfulMotion.js';
import { useTheme } from '../../context/ThemeContext.js';

interface DailyReportsChartProps {
  trendData: Array<{
    date: string;
    total: number;
    open_count?: number;
    close_count?: number;
  }>;
  loading?: boolean;
  vendorLabel?: string;
}

export const DailyReportsChart: React.FC<DailyReportsChartProps> = ({
  trendData,
  loading = false,
  vendorLabel
}) => {
  const { isProfessional, isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredPoint, setHoveredPoint] = useState<{
    date: string;
    total: number;
    open_count?: number;
    close_count?: number;
    x: number;
    y: number;
  } | null>(null);
  const [pinnedDate, setPinnedDate] = useState<string | null>(null);

  const data = trendData && trendData.length > 0 ? trendData : [];
  const animKey = `${vendorLabel || 'all'}-${data.length}-${data[0]?.date || ''}-${data[data.length - 1]?.date || ''}`;

  useEffect(() => {
    setPinnedDate(null);
  }, [animKey]);

  const minPointSpacing = 68;
  const paddingLeft = 46;
  const paddingRight = 36;
  const paddingTop = 32;
  const paddingBottom = 42;
  const chartHeight = 270;

  const contentWidth = Math.max(500, paddingLeft + paddingRight + (data.length - 1) * minPointSpacing);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollLeft = containerRef.current.scrollWidth;
    }
  }, [data.length]);

  const maxVal = Math.max(5, ...data.map((d) => d.total));
  const yTicks = [0, Math.ceil(maxVal / 2), maxVal];

  const getX = (index: number) => {
    if (data.length <= 1) return contentWidth / 2;
    const availableWidth = contentWidth - paddingLeft - paddingRight;
    return paddingLeft + (index / (data.length - 1)) * availableWidth;
  };

  const getY = (val: number) => {
    const usableHeight = chartHeight - paddingTop - paddingBottom;
    const ratio = val / maxVal;
    return chartHeight - paddingBottom - ratio * usableHeight;
  };

  let pathD = '';
  let fillD = '';

  if (data.length === 1) {
    const x = getX(0);
    const y = getY(data[0].total);
    pathD = `M ${x - 20} ${y} L ${x + 20} ${y}`;
    fillD = `M ${x - 20} ${chartHeight - paddingBottom} L ${x - 20} ${y} L ${x + 20} ${y} L ${x + 20} ${chartHeight - paddingBottom} Z`;
  } else if (data.length > 1) {
    const points = data.map((d, i) => ({ x: getX(i), y: getY(d.total) }));

    pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx1 = p0.x + (p1.x - p0.x) * 0.45;
      const cy1 = p0.y;
      const cx2 = p0.x + (p1.x - p0.x) * 0.55;
      const cy2 = p1.y;
      pathD += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p1.x} ${p1.y}`;
    }

    const firstX = points[0].x;
    const lastX = points[points.length - 1].x;
    const bottomY = chartHeight - paddingBottom;
    fillD = `${pathD} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  }

  const pinnedPoint = pinnedDate
    ? (() => {
        const idx = data.findIndex((d) => d.date === pinnedDate);
        if (idx === -1) return null;
        const d = data[idx];
        return { ...d, x: getX(idx), y: getY(d.total) };
      })()
    : null;

  const activeTooltip = hoveredPoint || pinnedPoint;
  const totalReportsCount = data.reduce((sum, d) => sum + (Number(d.total) || 0), 0);

  const gradientId = isProfessional ? 'proChartGradient' : 'zzzChartGradient';
  const gradientColor = isProfessional
    ? isDark
      ? '#14B8A6'
      : '#0F766E'
    : '#D8FF00';
  const activeAccentHex = isProfessional ? '#0D9488' : '#FF5A1F';

  return (
    <div className="relative w-full h-full min-h-[280px] flex flex-col justify-between select-none">
      <div
        ref={containerRef}
        className="w-full h-full overflow-x-auto overflow-y-hidden relative scrollbar-thin focus:outline-none"
        style={{ scrollBehavior: 'smooth' }}
      >
        <svg
          key={animKey}
          width={contentWidth}
          height={chartHeight}
          className="overflow-visible block"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={gradientColor} stopOpacity={isProfessional ? '0.22' : '0.26'} />
              <stop offset="65%" stopColor={gradientColor} stopOpacity="0.05" />
              <stop offset="100%" stopColor={gradientColor} stopOpacity="0.00" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid lines */}
          {yTicks.map((tick, i) => {
            const y = getY(tick);
            return (
              <g key={i}>
                <line
                  x1={paddingLeft - 10}
                  y1={y}
                  x2={contentWidth - paddingRight + 10}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text
                  x={paddingLeft - 16}
                  y={y + 3.5}
                  textAnchor="end"
                  className="text-[11px] font-mono fill-[#64748B] font-semibold"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {fillD && <path d={fillD} fill={`url(#${gradientId})`} className="vt-area-fade" />}

          {pathD && (
            <path
              d={pathD}
              pathLength={1}
              fill="none"
              strokeWidth={isProfessional ? '2.5' : '3'}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`vt-line-draw ${
                isProfessional
                  ? 'stroke-[#0F766E] dark:stroke-[#14B8A6]'
                  : 'stroke-[#0E0E11] dark:stroke-[#D8FF00]'
              }`}
            />
          )}

          {data.map((d, i) => {
            const x = getX(i);
            const y = getY(d.total);
            const isHovered = hoveredPoint?.date === d.date;
            const isPinned = pinnedDate === d.date;
            const isActive = isHovered || isPinned;

            return (
              <g
                key={d.date}
                className="cursor-pointer group"
                onMouseEnter={() =>
                  setHoveredPoint({
                    date: d.date,
                    total: d.total,
                    open_count: d.open_count,
                    close_count: d.close_count,
                    x,
                    y
                  })
                }
                onMouseLeave={() => setHoveredPoint(null)}
                onClick={() => setPinnedDate((prev) => (prev === d.date ? null : d.date))}
              >
                <rect
                  x={x - minPointSpacing / 2}
                  y={paddingTop}
                  width={minPointSpacing}
                  height={chartHeight - paddingTop - paddingBottom + 24}
                  fill="transparent"
                />

                {isActive && (
                  <line
                    x1={x}
                    y1={paddingTop}
                    x2={x}
                    y2={chartHeight - paddingBottom}
                    stroke={activeAccentHex}
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                    opacity="0.85"
                  />
                )}

                <text
                  x={x}
                  y={y - (isActive ? 13 : 10)}
                  textAnchor="middle"
                  className={`text-[11px] font-mono font-bold transition-all duration-150 ${
                    isActive
                      ? isProfessional
                        ? 'fill-[#0F766E] dark:fill-[#2DD4BF] font-extrabold'
                        : 'fill-[#FF5A1F] font-black'
                      : 'fill-[#0F172A]'
                  }`}
                >
                  {d.total}
                </text>

                {isActive && (
                  <circle
                    cx={x}
                    cy={y}
                    r="8"
                    fill={activeAccentHex}
                    fillOpacity="0.2"
                    className="vt-ripple-pulse"
                  />
                )}

                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? '5.5' : '4'}
                  strokeWidth="2.5"
                  style={{ animationDelay: `${Math.min(i * 25, 360)}ms` }}
                  className={`vt-dot-pop transition-all duration-150 ${
                    isProfessional
                      ? isPinned
                        ? 'fill-[#0F766E] dark:fill-[#14B8A6] stroke-white dark:stroke-[#0F172A]'
                        : isActive
                        ? 'fill-white dark:fill-[#0F172A] stroke-[#0F766E] dark:stroke-[#2DD4BF]'
                        : 'fill-white dark:fill-[#0F172A] stroke-[#0F766E] dark:stroke-[#14B8A6]'
                      : isPinned
                      ? 'fill-[#FF5A1F] stroke-[#0E0E11] dark:stroke-[#FF5A1F]'
                      : isActive
                      ? 'fill-[#D8FF00] dark:fill-[#16161B] stroke-[#FF5A1F]'
                      : 'fill-[#D8FF00] dark:fill-[#16161B] stroke-[#0E0E11] dark:stroke-[#D8FF00]'
                  }`}
                />

                <text
                  x={x}
                  y={chartHeight - paddingBottom + 18}
                  textAnchor="middle"
                  className={`text-[11px] font-mono font-semibold transition-colors ${
                    isActive
                      ? isProfessional
                        ? 'fill-[#0F766E] dark:fill-[#2DD4BF] font-bold'
                        : 'fill-[#EA4A12] dark:fill-[#D8FF00] font-bold'
                      : 'fill-[#64748B] dark:fill-[#94A3B8]'
                  }`}
                >
                  {formatDateShort(d.date)}
                </text>
              </g>
            );
          })}
        </svg>

        {activeTooltip && (
          <div
            key={activeTooltip.date}
            className={`vt-tooltip-pop absolute z-20 pointer-events-none px-3 py-2 text-xs -mt-2.5 whitespace-nowrap ${
              isProfessional
                ? 'bg-[#0F172A] border border-slate-700 shadow-lg rounded-lg'
                : 'bg-[#16161B] border-2 border-[#D8FF00] shadow-[3px_3px_0px_#000000] rounded-[8px]'
            }`}
            style={{
              left: `${Math.min(Math.max(activeTooltip.x, 90), contentWidth - 90)}px`,
              top: `${Math.max(activeTooltip.y, 44)}px`,
              transform: 'translate(-50%, -100%)'
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold text-[#F8FAFC] font-mono">
                {formatDateShort(activeTooltip.date)}
              </span>
              {vendorLabel ? (
                <span
                  className={`text-[10px] font-mono font-bold ${
                    isProfessional ? 'text-[#2DD4BF]' : 'text-[#D8FF00]'
                  }`}
                >
                  {vendorLabel}
                </span>
              ) : pinnedDate === activeTooltip.date ? (
                <span
                  className={`text-[10px] font-mono font-bold ${
                    isProfessional ? 'text-amber-400' : 'text-[#FF5A1F]'
                  }`}
                >
                  Pinned
                </span>
              ) : null}
            </div>
            <div className="text-[11px] text-slate-300 mt-1 flex items-center gap-2 font-mono">
              <span>
                Total: <strong className="text-white">{activeTooltip.total}</strong>
              </span>
              {activeTooltip.open_count !== undefined && (
                <span className={isProfessional ? 'text-amber-400' : 'text-[#FF5A1F]'}>
                  OPEN: {activeTooltip.open_count}
                </span>
              )}
              {activeTooltip.close_count !== undefined && (
                <span className="text-emerald-400">CLOSE: {activeTooltip.close_count}</span>
              )}
            </div>
          </div>
        )}

        {!loading && (data.length === 0 || data.every((d) => d.total === 0)) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 text-xs font-mono pointer-events-none">
            <span>No reports for this period {vendorLabel ? `(${vendorLabel})` : ''}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 px-1">
        <span className="text-[10px] font-mono opacity-80">
          {pinnedDate ? 'Click active point again to unpin' : 'Hover or click any point to inspect'}
        </span>
        <span className="font-mono">
          Total:{' '}
          <strong
            className={`font-bold ${
              isProfessional
                ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                : 'text-[#0E0E11] dark:text-[#D8FF00]'
            }`}
          >
            <AnimatedNumber value={totalReportsCount} />
          </strong>{' '}
          reports {vendorLabel ? `(${vendorLabel})` : ''}
        </span>
      </div>
    </div>
  );
};
