import React, { useMemo } from 'react';
import {
  Activity,
  Calendar,
  Clock,
  TrendingDown,
  TrendingUp,
  X
} from 'lucide-react';
import { UnitSummaryPartReplacementEvent } from '../../types/index.js';
import { formatDate } from '../../utils/format.js';

interface ReplacementTimelinePanelProps {
  title: string;
  subtitle: string;
  events: UnitSummaryPartReplacementEvent[];
  totalQty: number;
  pcsQty: number;
  setQty: number;
  firstReplacement: string | null;
  latestReplacement: string | null;
  visible: boolean;
  onClose: () => void;
}

function parseIsoUtc(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const m = String(dateStr).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return new Date(Date.UTC(y, mo - 1, d));
}

function getTodayIsoWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

function computeCalendarInterval(startStr: string, endStr: string): {
  totalDays: number;
  label: string;
  shortLabel: string;
} {
  const d1 = parseIsoUtc(startStr);
  const d2 = parseIsoUtc(endStr);
  if (!d1 || !d2) {
    return { totalDays: 0, label: '-', shortLabel: '-' };
  }
  const totalDays = Math.max(0, Math.round((d2.getTime() - d1.getTime()) / 86400000));
  if (totalDays === 0) {
    return { totalDays: 0, label: 'Same day', shortLabel: '0d' };
  }

  let years = d2.getUTCFullYear() - d1.getUTCFullYear();
  let months = d2.getUTCMonth() - d1.getUTCMonth();
  let days = d2.getUTCDate() - d1.getUTCDate();

  if (days < 0) {
    const prevMonthLastDay = new Date(Date.UTC(d2.getUTCFullYear(), d2.getUTCMonth(), 0)).getUTCDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  if (years < 0) {
    years = 0;
    months = 0;
    days = totalDays;
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mo' : 'mos'}`);
  if (days > 0 || parts.length === 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);

  return {
    totalDays,
    label: parts.join(' '),
    shortLabel: `${totalDays}d`
  };
}

function formatAverageDaysSummary(avgDays: number): { main: string; sub: string } {
  const rounded = Math.round(avgDays);
  if (rounded === 0) return { main: '0 days', sub: 'Same-day cycle' };
  if (rounded < 30) {
    return {
      main: `${rounded} ${rounded === 1 ? 'day' : 'days'}`,
      sub: `~${(rounded / 7).toFixed(1)} wks`
    };
  }
  if (rounded < 365) {
    return { main: `${rounded} days`, sub: `~${(rounded / 30.44).toFixed(1)} mos` };
  }
  return { main: `${rounded} days`, sub: `~${(rounded / 365.25).toFixed(1)} yrs` };
}

function formatQtyText(pcs: number, set: number, total?: number): string {
  const pieces: string[] = [];
  if (pcs > 0) pieces.push(`${pcs} PCS`);
  if (set > 0) pieces.push(`${set} SET`);
  if (pieces.length > 0) return pieces.join(', ');
  return total !== undefined ? `${total}` : '-';
}

export const ReplacementTimelinePanel: React.FC<ReplacementTimelinePanelProps> = ({
  title,
  subtitle,
  events,
  totalQty,
  pcsQty,
  setQty,
  firstReplacement,
  latestReplacement,
  visible,
  onClose
}) => {
  const analysis = useMemo(() => {
    const rawEvents: UnitSummaryPartReplacementEvent[] =
      events && events.length > 0
        ? [...events].sort((a, b) => a.date.localeCompare(b.date) || a.report_id - b.report_id)
        : (() => {
            const fallback: UnitSummaryPartReplacementEvent[] = [];
            if (firstReplacement) {
              fallback.push({
                report_id: 1,
                report_number: '',
                date: firstReplacement,
                source_category: '',
                total_qty: totalQty,
                pcs_qty: pcsQty,
                set_qty: setQty
              });
            }
            if (latestReplacement && latestReplacement !== firstReplacement) {
              fallback.push({
                report_id: 2,
                report_number: '',
                date: latestReplacement,
                source_category: '',
                total_qty: 0,
                pcs_qty: 0,
                set_qty: 0
              });
            }
            return fallback;
          })();

    const intervals: Array<{
      fromIndex: number;
      toIndex: number;
      fromDate: string;
      toDate: string;
      totalDays: number;
      label: string;
      shortLabel: string;
    }> = [];

    for (let i = 0; i < rawEvents.length - 1; i++) {
      const iv = computeCalendarInterval(rawEvents[i].date, rawEvents[i + 1].date);
      intervals.push({
        fromIndex: i + 1,
        toIndex: i + 2,
        fromDate: rawEvents[i].date,
        toDate: rawEvents[i + 1].date,
        ...iv
      });
    }

    const todayIso = getTodayIsoWib();
    const latestDate = rawEvents.length > 0 ? rawEvents[rawEvents.length - 1].date : null;
    const firstDate = rawEvents.length > 0 ? rawEvents[0].date : null;

    const sinceLatest = latestDate ? computeCalendarInterval(latestDate, todayIso) : null;
    const totalSpan =
      firstDate && latestDate && rawEvents.length > 1
        ? computeCalendarInterval(firstDate, latestDate)
        : null;

    const avgDays =
      intervals.length > 0
        ? intervals.reduce((sum, iv) => sum + iv.totalDays, 0) / intervals.length
        : null;

    let shortestGap = intervals.length > 0 ? intervals[0] : null;
    let longestGap = intervals.length > 0 ? intervals[0] : null;
    for (const iv of intervals) {
      if (shortestGap && iv.totalDays < shortestGap.totalDays) shortestGap = iv;
      if (longestGap && iv.totalDays > longestGap.totalDays) longestGap = iv;
    }

    let trend: 'shortening' | 'extending' | 'stable' | null = null;
    let trendDeltaDays: number | null = null;
    if (intervals.length >= 2) {
      const prevGap = intervals[intervals.length - 2].totalDays;
      const lastGap = intervals[intervals.length - 1].totalDays;
      trendDeltaDays = lastGap - prevGap;
      if (trendDeltaDays <= -7) trend = 'shortening';
      else if (trendDeltaDays >= 7) trend = 'extending';
      else trend = 'stable';
    }

    return {
      events: rawEvents,
      intervals,
      avgDays,
      shortestGap,
      longestGap,
      totalSpan,
      sinceLatest,
      todayIso,
      trend,
      trendDeltaDays
    };
  }, [events, firstReplacement, latestReplacement, pcsQty, setQty, totalQty]);

  return (
    <div
      className={`bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-[#E2E8F0] max-h-[92vh] flex flex-col overflow-hidden w-full lg:w-[47%] shrink-0 transition-all duration-300 ease-out ${
        visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-4'
      }`}
      role="dialog"
      aria-label={`${title} Replacement Timeline`}
    >
      {/* Header */}
      <div className="flex items-start justify-between p-5 border-b shrink-0 border-[#E2E8F0] bg-gradient-to-r from-[#F0FDFA] via-[#F8FAFC] to-white">
        <div className="min-w-0 pr-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>Replacement Timeline &amp; Interval Analysis</span>
          </div>
          <h3 className="text-base font-bold leading-tight text-[#0F172A] mt-0.5 truncate">
            {title}
          </h3>
          <p className="text-xs mt-0.5 text-[#64748B]">
            {subtitle} · {analysis.events.length} replacement
            {analysis.events.length === 1 ? '' : 's'} recorded
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer text-[#64748B] hover:text-[#0F172A] hover:bg-[#F0FDFA] shrink-0"
          aria-label="Close timeline panel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Body */}
      <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
        {/* Top Interval KPI Cards */}
        <div className="grid grid-cols-3 gap-2.5 tabular-nums">
          <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10px] font-semibold text-[#64748B] uppercase">Average Gap</div>
            {analysis.avgDays !== null ? (
              <>
                <div className="text-sm font-bold font-mono text-[#0F766E] mt-0.5">
                  {formatAverageDaysSummary(analysis.avgDays).main}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {formatAverageDaysSummary(analysis.avgDays).sub}
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-bold font-mono text-[#0F172A] mt-0.5">-</div>
                <div className="text-[10px] text-[#64748B]">1st replacement</div>
              </>
            )}
          </div>

          <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10px] font-semibold text-[#64748B] uppercase">
              {analysis.intervals.length >= 2
                ? 'Shortest / Longest'
                : analysis.intervals.length === 1
                ? 'Interval (#1 → #2)'
                : 'Total Qty'}
            </div>
            {analysis.intervals.length >= 2 && analysis.shortestGap && analysis.longestGap ? (
              <>
                <div className="text-sm font-bold font-mono text-[#0F172A] mt-0.5">
                  {analysis.shortestGap.totalDays}d / {analysis.longestGap.totalDays}d
                </div>
                <div className="text-[10px] text-[#64748B]">
                  Min #{analysis.shortestGap.fromIndex}→#{analysis.shortestGap.toIndex} · Max #
                  {analysis.longestGap.fromIndex}→#{analysis.longestGap.toIndex}
                </div>
              </>
            ) : analysis.intervals.length === 1 ? (
              <>
                <div className="text-sm font-bold font-mono text-[#0F172A] mt-0.5">
                  {analysis.intervals[0].totalDays} days
                </div>
                <div className="text-[10px] text-[#64748B]">{analysis.intervals[0].label}</div>
              </>
            ) : (
              <>
                <div className="text-sm font-bold font-mono text-[#0F172A] mt-0.5">
                  {formatQtyText(pcsQty, setQty, totalQty)}
                </div>
                <div className="text-[10px] text-[#64748B]">Single event</div>
              </>
            )}
          </div>

          <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[10px] font-semibold text-[#64748B] uppercase">Since Latest</div>
            {analysis.sinceLatest ? (
              <>
                <div className="text-sm font-bold font-mono text-[#21834A] mt-0.5">
                  {analysis.sinceLatest.totalDays}d ago
                </div>
                <div className="text-[10px] text-[#64748B] truncate">
                  {analysis.sinceLatest.label}
                </div>
              </>
            ) : (
              <div className="text-sm font-bold font-mono text-[#64748B] mt-0.5">-</div>
            )}
          </div>
        </div>

        {/* Straight-Line Replacement Timeline with Horizontal Side Branches */}
        <div className="rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
              <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Chronological Replacement Line</span>
            </div>
            <span className="text-[10px] font-mono text-[#64748B]">
              Oldest (#1) → Latest (#{analysis.events.length})
            </span>
          </div>

          {analysis.events.length === 0 ? (
            <div className="py-6 text-center text-[#64748B]">
              No dated replacement records available.
            </div>
          ) : (
            <div className="relative pl-1">
              {analysis.events.map((ev, idx) => {
                const isFirst = idx === 0;
                const isLatest = idx === analysis.events.length - 1;
                const nextInterval =
                  idx < analysis.intervals.length ? analysis.intervals[idx] : null;

                const intervalBadgeStyle =
                  nextInterval && nextInterval.totalDays < 30
                    ? 'bg-[#FDF0F1] text-[#C53B49] border-[#F4C5CA] vt-badge-rejected'
                    : nextInterval && nextInterval.totalDays < 90
                    ? 'bg-[#FDF6E9] text-[#B87514] border-[#F3D8A8] vt-badge-pending'
                    : 'bg-[#F0FDFA] text-[#0F766E] border-[#E2E8F0]';

                return (
                  <div key={`${ev.report_id}-${idx}`}>
                    {/* Timeline Point Row: Vertical Spine + Node + Horizontal Side Line + Date Card */}
                    <div className="flex items-stretch">
                      {/* Vertical Straight Spine Column */}
                      <div className="w-7 shrink-0 flex flex-col items-center relative">
                        <div
                          className={`w-[2.5px] flex-1 ${
                            isFirst ? 'bg-transparent' : 'bg-[#0F766E]'
                          }`}
                        />
                        <div
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] font-mono font-bold z-10 shrink-0 shadow-2xs ${
                            isLatest && analysis.events.length > 1
                              ? 'bg-[#087F8C] border-[#087F8C] text-white'
                              : 'bg-[#0F766E] border-[#0F766E] text-white'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div
                          className={`w-[2.5px] flex-1 ${
                            isLatest
                              ? 'border-l-[2.5px] border-dashed border-[#0F766E]/45 w-0'
                              : 'bg-[#0F766E]'
                          }`}
                        />
                      </div>

                      {/* Horizontal Side Line at Date Point */}
                      <div className="w-7 sm:w-8 shrink-0 flex items-center">
                        <div className="w-full h-[2px] bg-[#0F766E] relative">
                          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#0F766E]" />
                        </div>
                      </div>

                      {/* Date & Replacement Details Card */}
                      <div className="flex-1 min-w-0 py-1">
                        <div
                          className={`p-2.5 rounded-[11px] border bg-white shadow-2xs transition-colors ${
                            isLatest && analysis.events.length > 1
                              ? 'border-[#B5E1E6]'
                              : 'border-[#E2E8F0]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-extrabold text-[13px] text-[#0F172A] whitespace-nowrap">
                                {formatDate(ev.date)}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                                  isFirst && isLatest
                                    ? 'bg-[#F0FDFA] text-[#0F766E]'
                                    : isFirst
                                    ? 'bg-[#F0FDFA] text-[#0F766E]'
                                    : isLatest
                                    ? 'bg-[#E8F6F8] text-[#087F8C] vt-badge-approved'
                                    : 'bg-[#F8FAFC] text-[#334155]'
                                }`}
                              >
                                {isFirst && isLatest
                                  ? 'Replacement #1'
                                  : isFirst
                                  ? '#1 · First'
                                  : isLatest
                                  ? `#${idx + 1} · Latest`
                                  : `Replacement #${idx + 1}`}
                              </span>
                            </div>

                            <span className="font-mono font-bold text-[11px] text-[#0F766E] whitespace-nowrap">
                              {formatQtyText(ev.pcs_qty, ev.set_qty, ev.total_qty)}
                            </span>
                          </div>

                          {ev.source_category && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[10px] text-[#64748B]">
                              <span>{ev.source_category}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Consecutive Interval Gap Segment Along the Vertical Line */}
                    {nextInterval && (
                      <div className="flex items-stretch">
                        <div className="w-7 shrink-0 flex justify-center">
                          <div className="w-[2.5px] bg-[#0F766E] min-h-[38px]" />
                        </div>
                        <div className="flex-1 pl-4 py-1.5 flex items-center">
                          <div
                            className={`inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-[9px] border text-[11px] font-semibold tabular-nums ${intervalBadgeStyle}`}
                          >
                            <Clock className="w-3 h-3 shrink-0" />
                            <span className="font-mono text-[10px] opacity-80">
                              #{nextInterval.fromIndex} → #{nextInterval.toIndex}:
                            </span>
                            <span className="font-bold">{nextInterval.label}</span>
                            <span className="font-mono text-[10px] opacity-80">
                              ({nextInterval.totalDays}{' '}
                              {nextInterval.totalDays === 1 ? 'day' : 'days'})
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Continuation Line to Today */}
              {analysis.sinceLatest && (
                <div className="flex items-stretch">
                  <div className="w-7 shrink-0 flex flex-col items-center">
                    <div className="border-l-[2.5px] border-dashed border-[#0F766E]/45 h-3" />
                    <div className="w-3 h-3 rounded-full border-2 border-[#0F766E]/70 bg-white shrink-0" />
                  </div>
                  <div className="w-7 sm:w-8 shrink-0 flex items-center pt-1.5">
                    <div className="w-full border-t-[2px] border-dashed border-[#0F766E]/45" />
                  </div>
                  <div className="flex-1 pl-0 pt-1.5">
                    <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                      <span className="font-bold text-[#0F172A]">Today</span>
                      <span className="font-mono">({formatDate(analysis.todayIso)})</span>
                      <span>·</span>
                      <span className="font-semibold text-[#21834A]">
                        In service {analysis.sinceLatest.label} ({analysis.sinceLatest.totalDays}d)
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Interval Analysis Summary */}
        <div className="rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
              Interval Analysis Summary
            </span>
            {analysis.trend === 'shortening' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDF0F1] text-[#C53B49] border border-[#F4C5CA] vt-badge-rejected">
                <TrendingDown className="w-3 h-3" />
                Shortening Cycle
              </span>
            )}
            {analysis.trend === 'extending' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECF7F0] text-[#21834A] border border-[#BDE4CC] vt-badge-closed">
                <TrendingUp className="w-3 h-3" />
                Extending Cycle
              </span>
            )}
            {analysis.trend === 'stable' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F0FDFA] text-[#0F766E] border border-[#E2E8F0]">
                <Activity className="w-3 h-3" />
                Consistent Cycle
              </span>
            )}
          </div>

          {analysis.intervals.length === 0 ? (
            <p className="text-xs text-[#1E293B] leading-relaxed">
              This part has only been replaced once on this unit on{' '}
              <strong className="font-mono text-[#0F172A]">{formatDate(analysis.events[0]?.date)}</strong>. No
              repeat replacement interval exists yet
              {analysis.sinceLatest
                ? ` — currently in service for ${analysis.sinceLatest.label} (${analysis.sinceLatest.totalDays} days).`
                : '.'}
            </p>
          ) : (
            <div className="space-y-1.5 text-xs text-[#1E293B] leading-relaxed">
              <p>
                Across <strong className="text-[#0F172A]">{analysis.events.length} replacements</strong>
                {analysis.totalSpan
                  ? ` spanning ${analysis.totalSpan.label} (${analysis.totalSpan.totalDays} days)`
                  : ''}
                , the average gap between replacements is{' '}
                <strong className="text-[#0F766E]">
                  {analysis.avgDays !== null
                    ? `${formatAverageDaysSummary(analysis.avgDays).main} (${formatAverageDaysSummary(analysis.avgDays).sub})`
                    : '-'}
                </strong>
                .
              </p>

              {analysis.intervals.length >= 2 && analysis.shortestGap && analysis.longestGap && (
                <p className="text-[11px] text-[#64748B]">
                  Shortest interval:{' '}
                  <strong className="text-[#0F172A]">
                    #{analysis.shortestGap.fromIndex} → #{analysis.shortestGap.toIndex} (
                    {analysis.shortestGap.label}, {analysis.shortestGap.totalDays}d)
                  </strong>
                  {' · '}Longest interval:{' '}
                  <strong className="text-[#0F172A]">
                    #{analysis.longestGap.fromIndex} → #{analysis.longestGap.toIndex} (
                    {analysis.longestGap.label}, {analysis.longestGap.totalDays}d)
                  </strong>
                  .
                </p>
              )}

              {analysis.trend === 'shortening' && analysis.trendDeltaDays !== null && (
                <p className="text-[11px] text-[#C53B49] font-semibold">
                  Latest replacement occurred {Math.abs(analysis.trendDeltaDays)} days sooner than
                  the previous cycle — inspect for recurring wear or root-cause issues.
                </p>
              )}
              {analysis.trend === 'extending' && analysis.trendDeltaDays !== null && (
                <p className="text-[11px] text-[#21834A] font-semibold">
                  Latest replacement interval lasted {analysis.trendDeltaDays} days longer than the
                  previous cycle, indicating improved component longevity.
                </p>
              )}
              {analysis.trend === 'stable' && (
                <p className="text-[11px] text-[#0F766E] font-semibold">
                  Replacement intervals are consistent within ±7 days across the last two cycles.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
