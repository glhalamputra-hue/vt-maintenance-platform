import React, { useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Cpu,
  PieChart
} from 'lucide-react';
import { CategoryDashboardSummary } from '../../types/index.js';
import { AnimatedNumber } from '../common/PlayfulMotion.js';
import { ZzzFolderPanel } from '../common/ZzzChrome.js';

interface BreakdownPdfAnalyticsSectionProps {
  summary: CategoryDashboardSummary;
}

interface MonthlyBarChartProps {
  chartId: string;
  items: Array<{
    key: string;
    label: string;
    fullLabel: string;
    value: number;
    highlightValue?: number;
  }>;
  color: string;
  hoverColor: string;
  highlightColor?: string;
  highlightHoverColor?: string;
  highlightLabel?: string;
  baseLabel?: string;
  emptyText: string;
  unitLabel: string;
}

const CompactMonthlyBarChart: React.FC<MonthlyBarChartProps> = ({
  chartId,
  items,
  color,
  hoverColor,
  highlightColor,
  highlightHoverColor,
  highlightLabel,
  baseLabel,
  emptyText,
  unitLabel
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  if (!items || items.length === 0 || items.every((i) => i.value === 0)) {
    return (
      <div className="h-[210px] flex flex-col items-center justify-center text-center px-4">
        <p className="font-display text-xs font-black uppercase text-[#0E0E11] dark:text-[#F4F4F6]">
          No monthly data recorded
        </p>
        <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-1">{emptyText}</p>
      </div>
    );
  }

  const chartHeight = 205;
  const padTop = 26;
  const padBottom = 30;
  const padLeft = 32;
  const padRight = 14;
  const plotHeight = chartHeight - padTop - padBottom;
  const count = items.length;
  const slotWidth = Math.max(46, Math.floor(420 / Math.max(1, count)));
  const svgWidth = Math.max(420, padLeft + padRight + count * slotWidth);

  const rawMax = Math.max(1, ...items.map((i) => i.value));
  const niceMax = rawMax <= 4 ? 4 : Math.ceil(rawMax / 4) * 4;
  const yTicks = [0, Math.round(niceMax / 2), niceMax];
  const barWidth = Math.min(32, Math.max(18, Math.floor(slotWidth * 0.5)));

  const activeIdx = hoveredIdx !== null ? hoveredIdx : pinnedIdx;
  const activeItem = activeIdx !== null ? items[activeIdx] : null;
  const activeCenterX =
    activeIdx !== null ? padLeft + activeIdx * slotWidth + slotWidth / 2 : 0;
  const hasStackedSegment = Boolean(highlightColor && highlightLabel);
  const dataKey = items.map((i) => `${i.key}:${i.value}:${i.highlightValue ?? 0}`).join('|');

  return (
    <div className="w-full overflow-x-auto">
      <div className="relative" style={{ width: `${svgWidth}px`, minWidth: '100%' }}>
        <svg
          key={dataKey}
          viewBox={`0 0 ${svgWidth} ${chartHeight}`}
          className="w-full h-[210px] block overflow-visible"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {hasStackedSegment && (
            <defs>
              {items.map((item, idx) => {
                const centerX = padLeft + idx * slotWidth + slotWidth / 2;
                const barH = item.value > 0 ? Math.max(4, (item.value / niceMax) * plotHeight) : 0;
                const barY = padTop + plotHeight - barH;
                if (barH <= 0) return null;
                return (
                  <clipPath key={item.key} id={`${chartId}-clip-${idx}`}>
                    <rect
                      x={centerX - barWidth / 2}
                      y={barY}
                      width={barWidth}
                      height={barH}
                    />
                  </clipPath>
                );
              })}
            </defs>
          )}

          {yTicks.map((tick) => {
            const y = padTop + plotHeight - (tick / niceMax) * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  className="stroke-[#D4D4CC] dark:stroke-[#2F2F3D]"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#52525E] dark:fill-[#9A9AA8] text-[10px] font-mono tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {items.map((item, idx) => {
            const centerX = padLeft + idx * slotWidth + slotWidth / 2;
            const barX = centerX - barWidth / 2;
            const barH = item.value > 0 ? Math.max(4, (item.value / niceMax) * plotHeight) : 0;
            const barY = padTop + plotHeight - barH;
            const isActive = activeIdx === idx;
            const isDimmed = activeIdx !== null && activeIdx !== idx;

            const hlVal = hasStackedSegment
              ? Math.min(item.value, Math.max(0, item.highlightValue ?? 0))
              : 0;
            let hlH = 0;
            if (hlVal > 0 && item.value > 0 && barH > 0) {
              if (hlVal >= item.value) {
                hlH = barH;
              } else {
                hlH = Math.min(barH - 2, Math.max(4, (hlVal / item.value) * barH));
              }
            }
            const hlY = barY + barH - hlH;

            return (
              <g
                key={item.key}
                className="cursor-pointer transition-opacity duration-200"
                style={{ opacity: isDimmed ? 0.48 : 1 }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setPinnedIdx((prev) => (prev === idx ? null : idx))}
              >
                <rect
                  x={centerX - slotWidth / 2}
                  y={padTop}
                  width={slotWidth}
                  height={plotHeight + padBottom}
                  fill="transparent"
                />
                {isActive && (
                  <rect
                    x={centerX - slotWidth / 2 + 4}
                    y={padTop}
                    width={slotWidth - 8}
                    height={plotHeight}
                    className="fill-[#FF5A1F]/12 dark:fill-[#D8FF00]/10"
                  />
                )}
                {barH > 0 &&
                  (hasStackedSegment ? (
                    <g
                      className="vt-bar-rise"
                      style={{
                        transformBox: 'fill-box',
                        transformOrigin: 'center bottom',
                        animationDelay: `${idx * 45}ms`
                      }}
                    >
                      <g clipPath={`url(#${chartId}-clip-${idx})`}>
                        {/* Base segment: total breakdown rect */}
                        <rect
                          x={barX}
                          y={barY}
                          width={barWidth}
                          height={barH}
                          fill={isActive ? hoverColor : color}
                          className="transition-colors duration-150"
                        />
                        {/* Highlight segment: < 10 Day Post-PM stacked at bottom of same bar */}
                        {hlH > 0 && (
                          <rect
                            x={barX}
                            y={hlY}
                            width={barWidth}
                            height={hlH}
                            fill={isActive ? highlightHoverColor || highlightColor : highlightColor}
                            className="transition-colors duration-150"
                          />
                        )}
                        {hlH > 0 && hlH < barH && (
                          <line
                            x1={barX}
                            y1={hlY}
                            x2={barX + barWidth}
                            y2={hlY}
                            stroke="#0E0E11"
                            strokeWidth={1.5}
                          />
                        )}
                      </g>
                    </g>
                  ) : (
                    <rect
                      x={barX}
                      y={barY}
                      width={barWidth}
                      height={barH}
                      fill={isActive ? hoverColor : color}
                      className="transition-colors duration-150 vt-bar-rise"
                      style={{
                        transformBox: 'fill-box',
                        transformOrigin: 'center bottom',
                        animationDelay: `${idx * 45}ms`
                      }}
                    />
                  ))}
                {hlVal > 0 && hlH >= 15 && (
                  <text
                    x={centerX}
                    y={hlY + hlH / 2 + 3.5}
                    textAnchor="middle"
                    className="fill-[#0E0E11] text-[9px] font-mono font-black tabular-nums pointer-events-none"
                  >
                    {hlVal}
                  </text>
                )}
                {item.value > 0 && (
                  <text
                    x={centerX}
                    y={barY - 6}
                    textAnchor="middle"
                    className="fill-[#0E0E11] dark:fill-[#F4F4F6] text-[10px] font-mono font-black tabular-nums"
                  >
                    {item.value}
                  </text>
                )}
                <text
                  x={centerX}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  className={`text-[10px] font-mono transition-colors ${
                    isActive
                      ? 'fill-[#0E0E11] dark:fill-[#D8FF00] font-black'
                      : 'fill-[#52525E] dark:fill-[#9A9AA8]'
                  }`}
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>

        {activeItem && (
          <div
            className="zzz-chamfer-sm pointer-events-none absolute top-1 z-20 bg-[#121216]/95 text-[#F4F4F6] text-[11px] px-3 py-2 shadow-[3px_3px_0px_#000000] border-2 border-[#FF5A1F] whitespace-nowrap min-w-[160px] vt-tooltip-pop"
            style={{
              left: `${Math.min(Math.max(activeCenterX - 78, 6), Math.max(6, svgWidth - 172))}px`
            }}
          >
            <div className="font-mono font-black text-[#D8FF00] border-b border-[#2F2F3D] pb-1 mb-1 flex items-center justify-between gap-2">
              <span>{activeItem.fullLabel}</span>
              {pinnedIdx === activeIdx && (
                <span className="text-[9px] px-1.5 py-0.5 bg-[#D8FF00] text-[#0E0E11] font-black uppercase">
                  Pinned
                </span>
              )}
            </div>
            {hasStackedSegment ? (
              <div className="space-y-0.5 font-mono tabular-nums">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#9A9AA8]">Total</span>
                  <span className="font-black text-white">{activeItem.value}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#FF5A1F]">
                    <span className="w-2 h-2 bg-[#FF5A1F]" />
                    {baseLabel || 'Other'}
                  </span>
                  <span className="font-black text-white">
                    {Math.max(0, activeItem.value - Math.min(activeItem.value, activeItem.highlightValue ?? 0))}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#D8FF00]">
                    <span className="w-2 h-2 bg-[#D8FF00]" />
                    {highlightLabel}
                  </span>
                  <span className="font-black text-white">
                    {Math.min(activeItem.value, activeItem.highlightValue ?? 0)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-[#9A9AA8] font-mono tabular-nums mt-0.5">
                {activeItem.value} {unitLabel}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface GroupedMonthlyBarChartProps {
  items: Array<{
    key: string;
    label: string;
    fullLabel: string;
    primaryValue: number;
    secondaryValue: number;
  }>;
  primaryLabel: string;
  primaryColor: string;
  primaryHoverColor: string;
  primaryTooltipColor: string;
  secondaryLabel: string;
  secondaryColor: string;
  secondaryHoverColor: string;
  secondaryTooltipColor: string;
  emptyTitle: string;
  emptyText: string;
}

const CompactGroupedMonthlyBarChart: React.FC<GroupedMonthlyBarChartProps> = ({
  items,
  primaryLabel,
  primaryColor,
  primaryHoverColor,
  primaryTooltipColor,
  secondaryLabel,
  secondaryColor,
  secondaryHoverColor,
  secondaryTooltipColor,
  emptyTitle,
  emptyText
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  if (!items || items.length === 0 || items.every((i) => i.primaryValue === 0 && i.secondaryValue === 0)) {
    return (
      <div className="h-[210px] flex flex-col items-center justify-center text-center px-4">
        <p className="font-display text-xs font-black uppercase text-[#0E0E11] dark:text-[#F4F4F6]">
          {emptyTitle}
        </p>
        <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-1">{emptyText}</p>
      </div>
    );
  }

  const chartHeight = 205;
  const padTop = 26;
  const padBottom = 30;
  const padLeft = 32;
  const padRight = 14;
  const plotHeight = chartHeight - padTop - padBottom;
  const count = items.length;
  const slotWidth = Math.max(58, Math.floor(420 / Math.max(1, count)));
  const svgWidth = Math.max(420, padLeft + padRight + count * slotWidth);

  const rawMax = Math.max(1, ...items.map((i) => Math.max(i.primaryValue, i.secondaryValue)));
  const niceMax = rawMax <= 4 ? 4 : Math.ceil(rawMax / 4) * 4;
  const yTicks = [0, Math.round(niceMax / 2), niceMax];
  const barW = Math.min(22, Math.max(12, Math.floor(slotWidth * 0.28)));
  const gap = 4;

  const activeIdx = hoveredIdx !== null ? hoveredIdx : pinnedIdx;
  const activeItem = activeIdx !== null ? items[activeIdx] : null;
  const activeCenterX =
    activeIdx !== null ? padLeft + activeIdx * slotWidth + slotWidth / 2 : 0;
  const dataKey = items.map((i) => `${i.key}:${i.primaryValue}:${i.secondaryValue}`).join('|');

  return (
    <div className="w-full overflow-x-auto">
      <div className="relative" style={{ width: `${svgWidth}px`, minWidth: '100%' }}>
        <svg
          key={dataKey}
          viewBox={`0 0 ${svgWidth} ${chartHeight}`}
          className="w-full h-[210px] block overflow-visible"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {yTicks.map((tick) => {
            const y = padTop + plotHeight - (tick / niceMax) * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  className="stroke-[#D4D4CC] dark:stroke-[#2F2F3D]"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#52525E] dark:fill-[#9A9AA8] text-[10px] font-mono tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {items.map((item, idx) => {
            const centerX = padLeft + idx * slotWidth + slotWidth / 2;
            const pH = item.primaryValue > 0 ? Math.max(4, (item.primaryValue / niceMax) * plotHeight) : 0;
            const sH = item.secondaryValue > 0 ? Math.max(4, (item.secondaryValue / niceMax) * plotHeight) : 0;
            const pY = padTop + plotHeight - pH;
            const sY = padTop + plotHeight - sH;
            const isActive = activeIdx === idx;
            const isDimmed = activeIdx !== null && activeIdx !== idx;

            return (
              <g
                key={item.key}
                className="cursor-pointer transition-opacity duration-200"
                style={{ opacity: isDimmed ? 0.48 : 1 }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setPinnedIdx((prev) => (prev === idx ? null : idx))}
              >
                <rect
                  x={centerX - slotWidth / 2}
                  y={padTop}
                  width={slotWidth}
                  height={plotHeight + padBottom}
                  fill="transparent"
                />
                {isActive && (
                  <rect
                    x={centerX - slotWidth / 2 + 4}
                    y={padTop}
                    width={slotWidth - 8}
                    height={plotHeight}
                    className="fill-[#FF5A1F]/12 dark:fill-[#D8FF00]/10"
                  />
                )}
                {pH > 0 && (
                  <rect
                    x={centerX - barW - gap / 2}
                    y={pY}
                    width={barW}
                    height={pH}
                    fill={isActive ? primaryHoverColor : primaryColor}
                    className="transition-colors duration-150 vt-bar-rise"
                    style={{
                      transformBox: 'fill-box',
                      transformOrigin: 'center bottom',
                      animationDelay: `${idx * 45}ms`
                    }}
                  />
                )}
                {item.primaryValue > 0 && (
                  <text
                    x={centerX - barW / 2 - gap / 2}
                    y={pY - 6}
                    textAnchor="middle"
                    className="fill-[#0E0E11] dark:fill-[#F4F4F6] text-[10px] font-mono font-black tabular-nums"
                  >
                    {item.primaryValue}
                  </text>
                )}
                {sH > 0 && (
                  <rect
                    x={centerX + gap / 2}
                    y={sY}
                    width={barW}
                    height={sH}
                    fill={isActive ? secondaryHoverColor : secondaryColor}
                    className="transition-colors duration-150 vt-bar-rise"
                    style={{
                      transformBox: 'fill-box',
                      transformOrigin: 'center bottom',
                      animationDelay: `${idx * 45 + 60}ms`
                    }}
                  />
                )}
                {item.secondaryValue > 0 && (
                  <text
                    x={centerX + barW / 2 + gap / 2}
                    y={sY - 6}
                    textAnchor="middle"
                    className="fill-[#0E0E11] dark:fill-[#F4F4F6] text-[10px] font-mono font-black tabular-nums"
                  >
                    {item.secondaryValue}
                  </text>
                )}
                <text
                  x={centerX}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  className={`text-[10px] font-mono transition-colors ${
                    isActive
                      ? 'fill-[#0E0E11] dark:fill-[#D8FF00] font-black'
                      : 'fill-[#52525E] dark:fill-[#9A9AA8]'
                  }`}
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>

        {activeItem && (
          <div
            className="zzz-chamfer-sm pointer-events-none absolute top-1 z-20 bg-[#121216]/95 text-[#F4F4F6] text-[11px] px-3 py-2 shadow-[3px_3px_0px_#000000] border-2 border-[#D8FF00] whitespace-nowrap min-w-[160px] vt-tooltip-pop"
            style={{
              left: `${Math.min(Math.max(activeCenterX - 78, 6), Math.max(6, svgWidth - 172))}px`
            }}
          >
            <div className="font-mono font-black text-[#D8FF00] border-b border-[#2F2F3D] pb-1 mb-1 flex items-center justify-between gap-2">
              <span>{activeItem.fullLabel}</span>
              {pinnedIdx === activeIdx && (
                <span className="text-[9px] px-1.5 py-0.5 bg-[#D8FF00] text-[#0E0E11] font-black uppercase">
                  Pinned
                </span>
              )}
            </div>
            <div className="space-y-0.5 font-mono tabular-nums">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5" style={{ color: primaryTooltipColor }}>
                  <span className="w-2 h-2" style={{ backgroundColor: primaryColor }} />
                  {primaryLabel}
                </span>
                <span className="font-black text-white">{activeItem.primaryValue}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5" style={{ color: secondaryTooltipColor }}>
                  <span className="w-2 h-2" style={{ backgroundColor: secondaryColor }} />
                  {secondaryLabel}
                </span>
                <span className="font-black text-white">{activeItem.secondaryValue}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface DonutSlice {
  key: string;
  label: string;
  count: number;
  pct: number;
  color: string;
}

const CompactDonutChart: React.FC<{
  slices: DonutSlice[];
  centerLabel: string;
  emptyText: string;
  layout?: 'side' | 'stacked';
}> = ({ slices, centerLabel, emptyText, layout = 'side' }) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.count, 0);

  if (total === 0) {
    return (
      <div className="h-[220px] flex flex-col items-center justify-center text-center px-4">
        <p className="font-display text-xs font-black uppercase text-[#0E0E11] dark:text-[#F4F4F6]">
          No data available
        </p>
        <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-1">{emptyText}</p>
      </div>
    );
  }

  const radius = 58;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const nonZero = slices.filter((s) => s.count > 0);
  const activeKey = hoveredKey ?? pinnedKey;
  const activeSlice = activeKey ? slices.find((s) => s.key === activeKey) || null : null;

  const isStacked = layout === 'stacked';

  return (
    <div
      className={
        isStacked
          ? 'flex flex-col items-center justify-between gap-3 flex-1 min-h-[220px]'
          : 'flex flex-col sm:flex-row items-center justify-between gap-4 flex-1 min-h-[220px]'
      }
    >
      {/* Donut Ring */}
      <div
        className={`relative shrink-0 flex items-center justify-center ${
          isStacked ? 'w-[126px] h-[126px]' : 'w-[156px] h-[156px]'
        }`}
      >
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            className="stroke-[#E5E5DC] dark:stroke-[#252530]"
            strokeWidth={strokeWidth}
          />
          {nonZero.map((slice) => {
            const ratio = slice.count / total;
            const dashLength = ratio * circumference;
            const dashOffset = -cumulative * circumference;
            cumulative += ratio;
            const isActive = activeKey === slice.key;
            const isDimmed = activeKey !== null && activeKey !== slice.key;
            return (
              <circle
                key={slice.key}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={isActive ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${Math.max(0, dashLength - 1.5)} ${circumference}`}
                strokeDashoffset={dashOffset}
                style={{ opacity: isDimmed ? 0.38 : 1 }}
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setHoveredKey(slice.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => setPinnedKey((prev) => (prev === slice.key ? null : slice.key))}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span
            className={`font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums leading-none ${
              isStacked ? 'text-xl' : 'text-2xl'
            }`}
          >
            <AnimatedNumber value={activeSlice ? activeSlice.count : total} />
          </span>
          <span className="text-[10px] font-mono font-bold uppercase text-[#52525E] dark:text-[#9A9AA8] mt-1 leading-tight truncate max-w-[88px]">
            {activeSlice ? `${activeSlice.pct}%` : centerLabel}
          </span>
        </div>
      </div>

      {/* Sharp ZZZ Legend List */}
      <div className={`w-full ${isStacked ? 'space-y-1.5' : 'flex-1 space-y-2'}`}>
        {slices.map((slice) => {
          const isActive = activeKey === slice.key;
          return (
            <button
              key={slice.key}
              type="button"
              onMouseEnter={() => setHoveredKey(slice.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onClick={() => setPinnedKey((prev) => (prev === slice.key ? null : slice.key))}
              className={`w-full flex items-center justify-between gap-2 px-2.5 ${
                isStacked ? 'py-1.5' : 'py-2'
              } border-2 cursor-pointer text-left transition-colors ${
                isActive
                  ? 'bg-[#FF5A1F]/12 dark:bg-[#D8FF00]/12 border-[#FF5A1F] dark:border-[#D8FF00]'
                  : 'bg-[#F5F5F0] dark:bg-[#1C1C24] border-[#D4D4CC] dark:border-[#2F2F3D] hover:border-[#FF5A1F]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2.5 h-2.5 shrink-0 border border-[#0E0E11] transition-transform duration-200 ${
                    isActive ? 'scale-125' : ''
                  }`}
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-xs font-bold text-[#0E0E11] dark:text-[#F4F4F6] truncate" title={slice.label}>
                  {slice.label}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-xs">
                <span className="font-black text-[#0E0E11] dark:text-[#F4F4F6]">
                  <AnimatedNumber value={slice.count} />
                </span>
                <span className="text-[11px] font-bold text-[#52525E] dark:text-[#9A9AA8] w-9 text-right">
                  {slice.pct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const BreakdownPdfAnalyticsSection: React.FC<BreakdownPdfAnalyticsSectionProps> = ({
  summary
}) => {
  const [hoveredErrIdx, setHoveredErrIdx] = useState<number | null>(null);
  const [pinnedErrIdx, setPinnedErrIdx] = useState<number | null>(null);

  const monthly = summary.monthlySummary || [];
  const dayTotals = summary.dayTypeTotals || { weekday: 0, weekend: 0 };
  const totalDayBreakdowns = dayTotals.weekday + dayTotals.weekend;
  const weekdayPct =
    totalDayBreakdowns > 0 ? Math.round((dayTotals.weekday / totalDayBreakdowns) * 100) : 0;
  const weekendPct = totalDayBreakdowns > 0 ? 100 - weekdayPct : 0;

  const statusSlices: DonutSlice[] = (summary.unitBreakdownStatus || []).map((s) => {
    const colorMap: Record<string, string> = {
      operational: '#22C55E',
      shutdown: '#FF5A1F',
      entrapment: '#F43F5E',
      open: '#D8FF00'
    };
    return {
      ...s,
      color: colorMap[s.key] || '#38BDF8'
    };
  });

  const breakdownTypeSlices: DonutSlice[] = (summary.breakdownTypes || []).map((b) => {
    const colorMap: Record<string, string> = {
      Elektrikal: '#FF5A1F',
      Elektronik: '#D8FF00',
      Mekanikal: '#38BDF8'
    };
    return {
      key: b.name,
      label: b.name,
      count: b.count,
      pct: b.pct,
      color: colorMap[b.name] || '#22C55E'
    };
  });

  const topErrorCodes = summary.topErrorCodes || [];
  const activeErrIdx = hoveredErrIdx !== null ? hoveredErrIdx : pinnedErrIdx;

  // Error Code Bar Chart dimensions
  const errChartHeight = 175;
  const errPadTop = 24;
  const errPadBottom = 26;
  const errPadLeft = 30;
  const errPadRight = 12;
  const errPlotH = errChartHeight - errPadTop - errPadBottom;
  const errSlotW = Math.max(46, Math.floor(380 / Math.max(1, topErrorCodes.length)));
  const errSvgW = Math.max(340, errPadLeft + errPadRight + topErrorCodes.length * errSlotW);
  const errRawMax = Math.max(1, ...topErrorCodes.map((e) => e.count));
  const errNiceMax = errRawMax <= 4 ? 4 : Math.ceil(errRawMax / 4) * 4;
  const errYTicks = [0, Math.round(errNiceMax / 2), errNiceMax];
  const errDataKey = topErrorCodes.map((e) => `${e.code}:${e.count}`).join('|');

  const totalMonthlyBreakdowns = monthly.reduce((s, m) => s + m.breakdown, 0);
  const totalMonthlyPostPm = monthly.reduce((s, m) => s + m.postMaintenance10d, 0);
  const totalMonthlyInconv = monthly.reduce((s, m) => s + m.inconvenience, 0);
  const totalMonthlyExt = monthly.reduce((s, m) => s + m.eksternal, 0);

  return (
    <div className="space-y-5">
      {/* Row B: 2 Equal Monthly Summary Folder Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Card 3: Monthly Breakdown & < 10 Day Post-PM */}
        <ZzzFolderPanel
          tabLabel="MONTHLY BREAKDOWN & <10D PM"
          tabAccent="orange"
          barcode="GI-BD-MTH"
          halftone
          className="h-full"
          rightSlot={
            <div className="w-7 h-7 bg-[#FF5A1F]/15 border border-[#FF5A1F] text-[#C2410C] dark:text-[#FF5A1F] flex items-center justify-center shrink-0">
              <BarChart3 className="w-3.5 h-3.5" />
            </div>
          }
          bodyClassName="p-4 sm:p-5 flex flex-col justify-between space-y-3"
        >
          <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
            Total monthly breakdowns with &lt; 10 day post-maintenance highlight
          </p>

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
              <span className="w-2.5 h-2.5 bg-[#FF5A1F] border border-[#0E0E11]" />
              Breakdown (<AnimatedNumber value={totalMonthlyBreakdowns} />)
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
              <span className="w-2.5 h-2.5 bg-[#D8FF00] border border-[#0E0E11]" />
              &lt; 10 Day Post-PM (<AnimatedNumber value={totalMonthlyPostPm} />)
            </span>
          </div>

          <div className="flex-1 flex items-center">
            <CompactMonthlyBarChart
              chartId="monthly-breakdown-stacked"
              items={monthly.map((m) => ({
                key: m.month,
                label: m.label,
                fullLabel: m.fullLabel,
                value: m.breakdown,
                highlightValue: m.postMaintenance10d
              }))}
              color="#FF5A1F"
              hoverColor="#EA580C"
              highlightColor="#D8FF00"
              highlightHoverColor="#E5FF4D"
              baseLabel="Breakdown (>10d)"
              highlightLabel="< 10 Day Post-PM"
              emptyText="Monthly breakdown bars appear once breakdown reports exist in this period."
              unitLabel="breakdowns"
            />
          </div>
        </ZzzFolderPanel>

        {/* Card 4: Monthly Inconvenience & External Summary */}
        <ZzzFolderPanel
          tabLabel="INCONVENIENCE VS EXTERNAL"
          tabAccent="dark"
          barcode="GI-BD-INC"
          halftone
          className="h-full"
          rightSlot={
            <div className="w-7 h-7 bg-[#F59E0B]/15 border border-[#F59E0B] text-[#B45309] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
              <BarChart3 className="w-3.5 h-3.5" />
            </div>
          }
          bodyClassName="p-4 sm:p-5 flex flex-col justify-between space-y-3"
        >
          <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
            Side-by-side comparison of Inconvenience vs External reports per month
          </p>

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
              <span className="w-2.5 h-2.5 bg-[#F59E0B] border border-[#0E0E11]" />
              Inconvenience (<AnimatedNumber value={totalMonthlyInconv} />)
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
              <span className="w-2.5 h-2.5 bg-[#38BDF8] border border-[#0E0E11]" />
              External (<AnimatedNumber value={totalMonthlyExt} />)
            </span>
          </div>

          <div className="flex-1 flex items-center">
            <CompactGroupedMonthlyBarChart
              items={monthly.map((m) => ({
                key: m.month,
                label: m.label,
                fullLabel: m.fullLabel,
                primaryValue: m.inconvenience,
                secondaryValue: m.eksternal
              }))}
              primaryLabel="Inconvenience"
              primaryColor="#F59E0B"
              primaryHoverColor="#D97706"
              primaryTooltipColor="#FBBF24"
              secondaryLabel="External"
              secondaryColor="#38BDF8"
              secondaryHoverColor="#0284C7"
              secondaryTooltipColor="#38BDF8"
              emptyTitle="No monthly data recorded"
              emptyText="Monthly Inconvenience & External bars appear once reports exist in this period."
            />
          </div>
        </ZzzFolderPanel>
      </div>

      {/* Row C: Unit Breakdown Status + Most Frequent Error Code */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Card 6: Unit Breakdown Status */}
        <ZzzFolderPanel
          tabLabel="UNIT BREAKDOWN STATUS"
          tabAccent="orange"
          barcode="GI-BD-STS"
          halftone
          className="h-full"
          rightSlot={
            <div className="w-7 h-7 bg-[#22C55E]/15 border border-[#22C55E] text-[#15803D] dark:text-[#22C55E] flex items-center justify-center shrink-0">
              <PieChart className="w-3.5 h-3.5" />
            </div>
          }
          bodyClassName="p-4 sm:p-5 flex flex-col justify-between space-y-3"
        >
          <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
            Operational condition split across breakdown &amp; live open incidents
          </p>

          <CompactDonutChart
            slices={statusSlices}
            centerLabel="Incidents"
            emptyText="No breakdown operational status records in the selected filter."
          />
        </ZzzFolderPanel>

        {/* Card 7: Most Frequent Error Code & Error Code Mean */}
        <ZzzFolderPanel
          tabLabel="MOST FREQUENT ERROR CODE"
          tabAccent="volt"
          barcode="GI-BD-ERR"
          halftone
          className="h-full"
          rightSlot={
            <div className="w-7 h-7 bg-[#1C1C24] border border-[#D8FF00] text-[#D8FF00] flex items-center justify-center shrink-0">
              <Cpu className="w-3.5 h-3.5" />
            </div>
          }
          bodyClassName="p-4 sm:p-5 flex flex-col justify-between space-y-3"
        >
          <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
            Panel fault indicators &amp; error code reference meanings
          </p>

          {topErrorCodes.length > 0 ? (
            <div className="flex-1 flex flex-col justify-between gap-3">
              {/* Error Code Bar Chart */}
              <div className="w-full overflow-x-auto">
                <div className="relative" style={{ width: `${errSvgW}px`, minWidth: '100%' }}>
                  <svg
                    key={errDataKey}
                    viewBox={`0 0 ${errSvgW} ${errChartHeight}`}
                    className="w-full h-[168px] block overflow-visible"
                    onMouseLeave={() => setHoveredErrIdx(null)}
                  >
                    {errYTicks.map((tick) => {
                      const y = errPadTop + errPlotH - (tick / errNiceMax) * errPlotH;
                      return (
                        <g key={tick}>
                          <line
                            x1={errPadLeft}
                            y1={y}
                            x2={errSvgW - errPadRight}
                            y2={y}
                            className="stroke-[#D4D4CC] dark:stroke-[#2F2F3D]"
                            strokeDasharray={tick === 0 ? undefined : '3 3'}
                            strokeWidth={1}
                          />
                          <text
                            x={errPadLeft - 6}
                            y={y + 3.5}
                            textAnchor="end"
                            className="fill-[#52525E] dark:fill-[#9A9AA8] text-[10px] font-mono tabular-nums"
                          >
                            {tick}
                          </text>
                        </g>
                      );
                    })}

                    {topErrorCodes.map((ec, idx) => {
                      const centerX = errPadLeft + idx * errSlotW + errSlotW / 2;
                      const barW = Math.min(28, Math.max(16, Math.floor(errSlotW * 0.54)));
                      const barH = Math.max(4, (ec.count / errNiceMax) * errPlotH);
                      const barY = errPadTop + errPlotH - barH;
                      const isActive = activeErrIdx === idx;
                      const isDimmed = activeErrIdx !== null && activeErrIdx !== idx;
                      return (
                        <g
                          key={ec.code}
                          className="cursor-pointer transition-opacity duration-200"
                          style={{ opacity: isDimmed ? 0.45 : 1 }}
                          onMouseEnter={() => setHoveredErrIdx(idx)}
                          onClick={() => setPinnedErrIdx((prev) => (prev === idx ? null : idx))}
                        >
                          <rect
                            x={centerX - errSlotW / 2}
                            y={errPadTop}
                            width={errSlotW}
                            height={errPlotH + errPadBottom}
                            fill="transparent"
                          />
                          {isActive && (
                            <rect
                              x={centerX - errSlotW / 2 + 4}
                              y={errPadTop}
                              width={errSlotW - 8}
                              height={errPlotH}
                              className="fill-[#FF5A1F]/12 dark:fill-[#D8FF00]/10"
                            />
                          )}
                          <rect
                            x={centerX - barW / 2}
                            y={barY}
                            width={barW}
                            height={barH}
                            fill={
                              idx === 0
                                ? isActive
                                  ? '#EA580C'
                                  : '#FF5A1F'
                                : isActive
                                ? '#E5FF4D'
                                : '#D8FF00'
                            }
                            className="transition-colors duration-150 vt-bar-rise"
                            style={{
                              transformBox: 'fill-box',
                              transformOrigin: 'center bottom',
                              animationDelay: `${idx * 45}ms`
                            }}
                          />
                          <text
                            x={centerX}
                            y={barY - 6}
                            textAnchor="middle"
                            className="fill-[#0E0E11] dark:fill-[#F4F4F6] text-[10px] font-mono font-black tabular-nums"
                          >
                            {ec.count}
                          </text>
                          <text
                            x={centerX}
                            y={errChartHeight - 8}
                            textAnchor="middle"
                            className={`text-[10px] font-mono font-black transition-colors ${
                              isActive
                                ? 'fill-[#FF5A1F] dark:fill-[#D8FF00]'
                                : 'fill-[#52525E] dark:fill-[#9A9AA8]'
                            }`}
                          >
                            {ec.code}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              {/* Error Code Mean Reference Box */}
              <div className="p-3 bg-[#F5F5F0] dark:bg-[#1C1C24] border-2 border-[#D4D4CC] dark:border-[#2F2F3D] space-y-1.5">
                <div className="font-display text-[10px] font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#D8FF00]">
                  Error Code Reference
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 max-h-[88px] overflow-y-auto pr-1">
                  {topErrorCodes.slice(0, 6).map((ec, idx) => {
                    const isActive = activeErrIdx === idx;
                    return (
                      <button
                        key={ec.code}
                        type="button"
                        onMouseEnter={() => setHoveredErrIdx(idx)}
                        onMouseLeave={() => setHoveredErrIdx(null)}
                        onClick={() => setPinnedErrIdx((prev) => (prev === idx ? null : idx))}
                        className={`text-left text-[11px] leading-snug truncate px-1.5 py-0.5 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#FF5A1F]/15 dark:bg-[#D8FF00]/15 text-[#0E0E11] dark:text-[#F4F4F6] font-bold'
                            : 'text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#FF5A1F]/10'
                        }`}
                        title={`${ec.code}: ${ec.description}`}
                      >
                        <span className="font-mono font-black text-[#C2410C] dark:text-[#FF5A1F]">{ec.code}</span>
                        <span className="text-[#52525E] dark:text-[#9A9AA8]">: {ec.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4">
              <p className="font-display text-xs font-black uppercase text-[#0E0E11] dark:text-[#F4F4F6]">
                No panel error codes recorded
              </p>
              <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-1">
                Error code distribution and reference definitions appear once breakdown tickets include error codes.
              </p>
            </div>
          )}
        </ZzzFolderPanel>
      </div>

      {/* Row D: Breakdown Occurrence by Day Type + Breakdown Types */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Card 8: Weekday vs Weekend Breakdown Occurrence */}
        <ZzzFolderPanel
          tabLabel="OCCURRENCE BY DAY TYPE"
          tabAccent="dark"
          barcode="GI-BD-DAY"
          halftone
          className="h-full"
          rightSlot={
            <div className="w-7 h-7 bg-[#38BDF8]/15 border border-[#38BDF8] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
              <CalendarDays className="w-3.5 h-3.5" />
            </div>
          }
          bodyClassName="p-4 sm:p-5 flex flex-col justify-between space-y-3"
        >
          <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
            Working days (Weekday) vs Sat–Sun &amp; ID National Holidays
          </p>

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
              <span className="w-2.5 h-2.5 bg-[#38BDF8] border border-[#0E0E11]" />
              Weekday:{' '}
              <strong className="font-mono text-[#0284C7] dark:text-[#38BDF8]">
                <AnimatedNumber value={dayTotals.weekday} /> ({weekdayPct}%)
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
              <span className="w-2.5 h-2.5 bg-[#FF5A1F] border border-[#0E0E11]" />
              Weekend / Holiday:{' '}
              <strong className="font-mono text-[#C2410C] dark:text-[#FF5A1F]">
                <AnimatedNumber value={dayTotals.weekend} /> ({weekendPct}%)
              </strong>
            </span>
          </div>

          <div className="flex-1 flex items-center">
            <CompactGroupedMonthlyBarChart
              items={monthly.map((m) => ({
                key: m.month,
                label: m.label,
                fullLabel: m.fullLabel,
                primaryValue: m.weekday,
                secondaryValue: m.weekend
              }))}
              primaryLabel="Weekday"
              primaryColor="#38BDF8"
              primaryHoverColor="#0284C7"
              primaryTooltipColor="#38BDF8"
              secondaryLabel="Weekend / Holiday"
              secondaryColor="#FF5A1F"
              secondaryHoverColor="#EA580C"
              secondaryTooltipColor="#FF5A1F"
              emptyTitle="No breakdown occurrence data"
              emptyText="Weekday vs Weekend / Holiday bars populate once breakdown reports are recorded in the selected period."
            />
          </div>
        </ZzzFolderPanel>

        {/* Card 9: Breakdown Types Donut */}
        <ZzzFolderPanel
          tabLabel="BREAKDOWN TYPES"
          tabAccent="orange"
          barcode="GI-BD-TYP"
          halftone
          className="h-full"
          rightSlot={
            <div className="w-7 h-7 bg-[#FF5A1F]/15 border border-[#FF5A1F] text-[#C2410C] dark:text-[#FF5A1F] flex items-center justify-center shrink-0">
              <PieChart className="w-3.5 h-3.5" />
            </div>
          }
          bodyClassName="p-4 sm:p-5 flex flex-col justify-between space-y-3"
        >
          <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
            Category split: Elektrikal, Elektronik &amp; Mekanikal
          </p>

          <CompactDonutChart
            slices={breakdownTypeSlices}
            centerLabel="Breakdowns"
            emptyText="Breakdown category distribution appears once breakdown reports exist."
            layout="side"
          />
        </ZzzFolderPanel>
      </div>
    </div>
  );
};
