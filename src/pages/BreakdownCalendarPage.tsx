import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  ArrowUpRight,
  Clock,
  Wrench,
  CalendarDays
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import {
  BreakdownCalendarData,
  BreakdownCalendarDay,
  BreakdownCalendarTicket
} from '../types/index.js';
import { Modal } from '../components/common/Modal.js';
import {
  AnimatedNumber,
  SlidingTabGroup
} from '../components/common/PlayfulMotion.js';
import {
  ZzzCornerBrackets,
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSticker,
  ZzzTacticalCard
} from '../components/common/ZzzChrome.js';
import { formatDate } from '../utils/format.js';

interface BreakdownCalendarPageProps {
  onSelectTicket: (ticketId: number) => void;
}

const MONTH_LABELS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER'
];

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_FULL_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
];

interface TooltipState {
  dateKey: string;
  x: number;
  y: number;
  dayData: BreakdownCalendarDay | null;
  holidayName: string | null;
  isWeekend: boolean;
}

function buildMonthCells(year: number, monthIndex: number): Array<number | null> {
  const firstDow = new Date(Date.UTC(year, monthIndex, 1, 12, 0, 0)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 12, 0, 0)).getUTCDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstDow; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }
  while (cells.length < 42) {
    cells.push(null);
  }
  return cells;
}

function formatFullDateLabel(dateKey: string): string {
  const [yy, mm, dd] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(yy, mm - 1, dd, 12, 0, 0));
  const dayName = DAY_FULL_NAMES[dt.getUTCDay()];
  const monthName = MONTH_SHORT[mm - 1] || '';
  return `${dayName}, ${dd} ${monthName} ${yy}`;
}

function formatDurationCompact(minutes: number | null): string {
  if (minutes === null || minutes < 0) return '-';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export const BreakdownCalendarPage: React.FC<BreakdownCalendarPageProps> = ({
  onSelectTicket
}) => {
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [unitType, setUnitType] = useState<'Eskalator' | 'Elevator'>('Eskalator');
  const [data, setData] = useState<BreakdownCalendarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const fetchCalendar = async (targetYear: number | null, targetUnit: 'Eskalator' | 'Elevator') => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (targetYear !== null) {
        params.set('year', String(targetYear));
      }
      params.set('unit_type', targetUnit);
      const res = await apiRequest<{ success: boolean; data: BreakdownCalendarData; message?: string }>(
        `/category-analytics/calendar?${params.toString()}`
      );
      if (res.success && res.data) {
        setData(res.data);
        if (targetYear === null) {
          setSelectedYear(res.data.year);
        }
      } else {
        setError(res.message || 'Failed to load breakdown calendar data.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load breakdown calendar data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalendar(selectedYear, unitType);
  }, [selectedYear, unitType]);

  const activeYear = data?.year ?? selectedYear ?? 2026;

  const yearOptions = useMemo(() => {
    const base = new Set<number>([2025, 2026, 2027, activeYear]);
    if (data?.availableYears) {
      for (const y of data.availableYears) base.add(y);
    }
    return Array.from(base).sort((a, b) => b - a);
  }, [data?.availableYears, activeYear]);

  const calendarTitle = useMemo(() => {
    const scopeLabel =
      unitType === 'Eskalator'
        ? 'Escalator Breakdown Calendar'
        : 'Elevator Breakdown Calendar';
    return `Grand Indonesia | ${scopeLabel} ${activeYear}`;
  }, [unitType, activeYear]);

  const selectedDayData: BreakdownCalendarDay | null =
    selectedDateKey && data?.days ? data.days[selectedDateKey] || null : null;

  const totals = data?.totals || {
    totalIncidents: 0,
    weekdayIncidents: 0,
    weekendHolidayIncidents: 0,
    postPm10dIncidents: 0,
    activeDays: 0,
    weekdayPct: 0,
    weekendHolidayPct: 0,
    postPm10dPct: 0
  };

  const handleCellEnter = (
    e: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>,
    dateKey: string,
    dayData: BreakdownCalendarDay | null,
    holidayName: string | null,
    isWeekend: boolean
  ) => {
    if (!dayData && !holidayName) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      dateKey,
      x: rect.left + rect.width / 2,
      y: rect.top,
      dayData,
      holidayName,
      isWeekend
    });
  };

  const handleCellLeave = () => {
    setTooltip(null);
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Top Control Bar */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/85"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#FF5A1F]/55">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <ZzzHazardBar tone="orange" className="w-8 h-3" />
                <h2 className="text-[18px] sm:text-[20px] font-display font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6] leading-snug">
                  {calendarTitle}
                </h2>
                <ZzzSticker label="HDD GRID" tone="orange" tilt="right" />
              </div>
              <p className="text-xs text-[#52525E] dark:text-[#9A9AA8] mt-1">
                Approved Breakdown incidents mapped with official Indonesian National Holidays (SKB 3 Menteri, excluding Cuti Bersama)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {/* Unit Type Segmented Filter */}
              <SlidingTabGroup<'Eskalator' | 'Elevator'>
                layoutId="cal-unittype-tabs"
                variant="segmented"
                size="sm"
                value={unitType}
                onChange={setUnitType}
                options={[
                  { id: 'Eskalator', label: 'Escalator' },
                  { id: 'Elevator', label: 'Elevator' }
                ]}
              />

              {/* Year Stepper + Selector */}
              <div className="inline-flex items-center bg-[#F5F5F0] dark:bg-[#1E1E26] border-2 border-[#1C1C22] dark:border-[#2F2F3D] zzz-chamfer-sm p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedYear(activeYear - 1)}
                  aria-label="Previous year"
                  className="p-1.5 text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#FF5A1F] hover:text-[#0E0E11] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  aria-label="Select calendar year"
                  value={activeYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                  className="bg-transparent text-xs font-mono font-black text-[#0E0E11] dark:text-[#D8FF00] px-2 py-1 focus:outline-none cursor-pointer tabular-nums"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y} className="bg-white dark:bg-[#16161B] text-[#0E0E11] dark:text-[#F4F4F6]">
                      {y}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setSelectedYear(activeYear + 1)}
                  aria-label="Next year"
                  className="p-1.5 text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#FF5A1F] hover:text-[#0E0E11] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4-Column Summary Strip (ZZZ Layered Tactical Cartridges) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ZzzTacticalCard variant="orange" layered halftone brackets innerClassName="px-4 py-3.5">
          <div className="text-[11px] font-display font-black uppercase tracking-wider text-[#FF5A1F]">
            Total Breakdowns ({activeYear})
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6]">
              <AnimatedNumber value={totals.totalIncidents} />
            </span>
            <span className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
              across <AnimatedNumber value={totals.activeDays} /> {totals.activeDays === 1 ? 'day' : 'days'}
            </span>
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard variant="default" layered diagonalCorner brackets innerClassName="px-4 py-3.5">
          <div className="flex items-center gap-2 text-[11px] font-display font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
            <span className="w-3 h-3 bg-[#FF5A1F] border border-[#0E0E11] shrink-0" aria-hidden="true" />
            <span>Weekday Incidents</span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-black font-mono text-[#FF5A1F]">
              <AnimatedNumber value={totals.weekdayIncidents} />
            </span>
            <span className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
              <AnimatedNumber value={totals.weekdayPct} suffix="%" />
            </span>
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard variant="orange" layered diagonalCorner brackets innerClassName="px-4 py-3.5">
          <div className="flex items-center gap-2 text-[11px] font-display font-black uppercase tracking-wider text-[#F43F5E]">
            <span className="w-3 h-3 bg-[#F43F5E] border border-[#0E0E11] shrink-0" aria-hidden="true" />
            <span>Weekend / Holiday</span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-black font-mono text-[#F43F5E]">
              <AnimatedNumber value={totals.weekendHolidayIncidents} />
            </span>
            <span className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
              <AnimatedNumber value={totals.weekendHolidayPct} suffix="%" />
            </span>
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard variant="volt" layered halftone brackets innerClassName="px-4 py-3.5">
          <div className="flex items-center gap-2 text-[11px] font-display font-black uppercase tracking-wider text-[#0E0E11]">
            <span
              className="w-3 h-3 rounded-full border-2 border-[#0E0E11] shrink-0"
              aria-hidden="true"
            />
            <span>0–10 Days Post-PM</span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-black font-mono text-[#0E0E11]">
              <AnimatedNumber value={totals.postPm10dIncidents} />
            </span>
            <span className="text-[11px] font-mono font-bold text-[#0E0E11]/75">
              <AnimatedNumber value={totals.postPm10dPct} suffix="%" />
            </span>
          </div>
        </ZzzTacticalCard>
      </div>

      {/* Error State */}
      {error && (
        <div className="zzz-chamfer-sm bg-[#F43F5E]/15 border-2 border-[#F43F5E] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold text-[#F43F5E]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchCalendar(selectedYear, unitType)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 zzz-chamfer-sm text-xs font-display font-black uppercase bg-[#F43F5E] text-white border border-[#0E0E11] hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Main 12-Month HDD Tactical Calendar Deck */}
      <ZzzFolderPanel
        tabLabel="HDD BREAKDOWN CALENDAR"
        tabAccent="orange"
        barcode={`GI-CAL-${activeYear}`}
        sticker={{ label: unitType === 'Eskalator' ? 'ESCALATOR' : 'ELEVATOR', tone: 'dark' }}
        halftone
        scanlines
        bodyClassName="p-4 sm:p-6 space-y-5"
      >
        {/* Empty State Notice */}
        {!loading && !error && totals.totalIncidents === 0 && (
          <div className="bg-[#EFEFE8] dark:bg-[#1C1C24] border-2 border-[#D4D4CC] dark:border-[#2D2D3A] zzz-chamfer-sm px-4 py-3 flex items-center gap-2.5 text-xs text-[#1C1C22] dark:text-[#E2E2EA]">
            <CalendarDays className="w-4 h-4 text-[#FF5A1F] shrink-0" />
            <span>
              No approved Breakdown incidents recorded for{' '}
              <strong className="text-[#0E0E11] dark:text-[#D8FF00]">
                {unitType === 'Eskalator' ? 'Escalator' : 'Elevator'}
              </strong>{' '}
              in <strong className="font-mono text-[#0E0E11] dark:text-[#D8FF00]">{activeYear}</strong>. Hover any official Indonesian National Holiday date to view its holiday name.
            </span>
          </div>
        )}

        {/* 12-Month 4x3 HDD Grid */}
        {loading && !data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className="zzz-chamfer-sm border-2 border-[#D4D4CC] dark:border-[#2D2D3A] overflow-hidden animate-pulse"
              >
                <div className="h-8 bg-[#D4D4CC] dark:bg-[#262632]" />
                <div className="h-6 bg-[#EFEFE8] dark:bg-[#1C1C24] border-b border-[#D4D4CC] dark:border-[#2D2D3A]" />
                <div className="grid grid-cols-7">
                  {Array.from({ length: 42 }).map((__, cIdx) => (
                    <div
                      key={cIdx}
                      className="h-[34px] border-r border-b border-[#E5E5DC] dark:border-[#242430] bg-white dark:bg-[#14141A]"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 transition-opacity duration-150 ${
              loading ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {MONTH_LABELS.map((monthName, monthIndex) => {
              const monthNum = monthIndex + 1;
              const monthKeyPrefix = `${activeYear}-${String(monthNum).padStart(2, '0')}`;
              const cells = buildMonthCells(activeYear, monthIndex);
              const mCount = data?.monthCounts?.[monthNum] || {
                total: 0,
                weekday: 0,
                weekendHoliday: 0,
                postPm10d: 0
              };

              return (
                <div key={monthName} className="flex flex-col">
                  {/* Chamfered HDD Month Cartridge */}
                  <div className="zzz-chamfer-sm p-[1.5px] bg-[#1C1C22] dark:bg-[#2F2F3D] hover:bg-[#FF5A1F] transition-colors">
                    <div className="zzz-chamfer-sm bg-white dark:bg-[#14141A] overflow-hidden">
                      {/* HDD Month Header Bar */}
                      <div className="bg-[#1C1C22] dark:bg-[#1E1E28] border-b-2 border-[#FF5A1F] px-3 py-2 flex items-center justify-between select-none">
                        <span className="font-mono text-[10px] font-black text-[#FF5A1F]">
                          {String(monthNum).padStart(2, '0')}
                        </span>
                        <span className="font-display text-[12px] font-black tracking-[0.1em] uppercase text-[#F4F4F6]">
                          {monthName}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-[#D8FF00] tabular-nums">
                          {mCount.total > 0 ? `${mCount.total}` : '0'}
                        </span>
                      </div>

                      {/* S M T W T F S Header Row */}
                      <div className="grid grid-cols-7 bg-[#EFEFE8] dark:bg-[#1B1B24] border-b border-[#D4D4CC] dark:border-[#2A2A36]">
                        {DAY_INITIALS.map((letter, idx) => (
                          <div
                            key={`${monthName}-dow-${idx}`}
                            className={`py-1.5 text-center text-[10px] font-mono font-black select-none ${
                              idx === 0 || idx === 6
                                ? 'text-[#FF5A1F]'
                                : 'text-[#52525E] dark:text-[#9A9AA8]'
                            }`}
                          >
                            {letter}
                          </div>
                        ))}
                      </div>

                      {/* 6x7 Date Matrix */}
                      <div className="grid grid-cols-7">
                        {cells.map((dayNum, cellIdx) => {
                          const isLastCol = (cellIdx + 1) % 7 === 0;
                          const isLastRow = cellIdx >= 35;
                          const borderClasses = `${isLastCol ? '' : 'border-r'} ${
                            isLastRow ? '' : 'border-b'
                          } border-[#E5E5DC] dark:border-[#23232F]`;

                          if (dayNum === null) {
                            return (
                              <div
                                key={`${monthName}-empty-${cellIdx}`}
                                className={`h-[34px] bg-[#F8F8F4] dark:bg-[#111116] ${borderClasses}`}
                              />
                            );
                          }

                          const dateKey = `${monthKeyPrefix}-${String(dayNum).padStart(2, '0')}`;
                          const dayData = data?.days?.[dateKey] || null;
                          const holidayName = data?.holidays?.[dateKey] || null;
                          const dow = cellIdx % 7;
                          const isWeekend = dow === 0 || dow === 6;

                          if (dayData) {
                            const isRed = dayData.isWeekendOrHoliday;
                            const cellBgClass = isRed
                              ? 'bg-[#F43F5E] text-white'
                              : 'bg-[#FF5A1F] text-[#0E0E11]';
                            const ringClass = dayData.hasPostPm10d
                              ? 'w-[24px] h-[24px] rounded-full border-2 border-[#D8FF00] shadow-[0_0_0_1px_#0E0E11]'
                              : '';

                            return (
                              <button
                                key={dateKey}
                                type="button"
                                onClick={() => {
                                  setTooltip(null);
                                  setSelectedDateKey(dateKey);
                                }}
                                onMouseEnter={(e) =>
                                  handleCellEnter(e, dateKey, dayData, holidayName, isWeekend)
                                }
                                onMouseLeave={handleCellLeave}
                                onFocus={(e) =>
                                  handleCellEnter(e, dateKey, dayData, holidayName, isWeekend)
                                }
                                onBlur={handleCellLeave}
                                aria-label={`${formatFullDateLabel(dateKey)}: ${dayData.count} breakdown incident${
                                  dayData.count > 1 ? 's' : ''
                                }${holidayName ? `, ${holidayName}` : ''}${
                                  dayData.hasPostPm10d ? ', 0-10 days post-PM' : ''
                                }`}
                                className={`relative h-[34px] flex items-center justify-center text-[12px] font-black font-mono tabular-nums cursor-pointer transition-transform duration-150 hover:scale-[1.1] hover:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF00] focus-visible:z-10 ${cellBgClass} ${borderClasses}`}
                              >
                                <span className={`flex items-center justify-center leading-none ${ringClass}`}>
                                  {dayNum}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <div
                              key={dateKey}
                              tabIndex={holidayName ? 0 : undefined}
                              onMouseEnter={
                                holidayName
                                  ? (e) => handleCellEnter(e, dateKey, null, holidayName, isWeekend)
                                  : undefined
                              }
                              onMouseLeave={holidayName ? handleCellLeave : undefined}
                              onFocus={
                                holidayName
                                  ? (e) => handleCellEnter(e, dateKey, null, holidayName, isWeekend)
                                  : undefined
                              }
                              onBlur={holidayName ? handleCellLeave : undefined}
                              aria-label={
                                holidayName
                                  ? `${formatFullDateLabel(dateKey)}: ${holidayName} (Libur Nasional)`
                                  : undefined
                              }
                              className={`h-[34px] flex items-center justify-center text-[11.5px] font-mono tabular-nums select-none ${
                                holidayName
                                  ? 'bg-[#F43F5E]/10 text-[#F43F5E] font-bold cursor-help focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D8FF00]'
                                  : isWeekend
                                  ? 'bg-white dark:bg-[#14141A] text-[#787886] font-medium'
                                  : 'bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#E2E2EA] font-medium'
                              } ${borderClasses}`}
                            >
                              {dayNum}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Quiet Month Summary Line */}
                  <div className="text-center text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] mt-1.5 tabular-nums">
                    {mCount.total > 0 ? (
                      <span>
                        <strong className="text-[#FF5A1F]">{mCount.total}</strong>{' '}
                        {mCount.total === 1 ? 'incident' : 'incidents'}
                        {mCount.postPm10d > 0 ? (
                          <span className="text-[#0E0E11] dark:text-[#D8FF00]">
                            {' '}
                            · {mCount.postPm10d} post-PM
                          </span>
                        ) : (
                          ''
                        )}
                      </span>
                    ) : (
                      <span className="opacity-55">No incidents</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Legend Row */}
        <div className="pt-4 border-t border-[#E5E5DC] dark:border-[#262632] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 text-xs font-display font-bold uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6]">
            <div className="inline-flex items-center gap-2">
              <span
                className="w-4 h-4 bg-[#FF5A1F] border border-[#0E0E11] shrink-0"
                aria-hidden="true"
              />
              <span>Weekday incident</span>
            </div>
            <div className="inline-flex items-center gap-2">
              <span
                className="w-4 h-4 bg-[#F43F5E] border border-[#0E0E11] shrink-0"
                aria-hidden="true"
              />
              <span>Weekend / holiday</span>
            </div>
            <div className="inline-flex items-center gap-2">
              <span
                className="w-4 h-4 rounded-full bg-[#1C1C24] border-2 border-[#D8FF00] shrink-0"
                aria-hidden="true"
              />
              <span>0–10d post-PM</span>
            </div>
          </div>

          <div className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
            Hover holiday dates for national holiday names · Click highlighted dates for ticket list
          </div>
        </div>
      </ZzzFolderPanel>

      {/* Floating ZZZ HUD Hover Tooltip */}
      {tooltip && (
        <div
          role="tooltip"
          style={{
            left: `${Math.min(Math.max(tooltip.x, 140), typeof window !== 'undefined' ? window.innerWidth - 140 : tooltip.x)}px`,
            top: `${Math.max(tooltip.y - 10, 12)}px`
          }}
          className="fixed z-50 -translate-x-1/2 -translate-y-full pointer-events-none w-64 zzz-chamfer-sm bg-[#0E0E11] text-[#F4F4F6] px-3.5 py-3 shadow-[5px_5px_0px_#000000] border-2 border-[#FF5A1F] text-xs space-y-1 vt-tooltip-pop-plain"
        >
          <ZzzCornerBrackets colorClass="border-[#D8FF00]/65" size="sm" />
          <div className="relative z-10 font-bold font-mono text-[11.5px] text-[#D8FF00]">
            {formatFullDateLabel(tooltip.dateKey)}
          </div>

          {tooltip.holidayName ? (
            <div className="relative z-10 text-[11px] text-[#F43F5E] font-bold">
              Libur Nasional: {tooltip.holidayName}
            </div>
          ) : tooltip.isWeekend ? (
            <div className="relative z-10 text-[11px] font-mono text-[#9A9AA8]">Weekend</div>
          ) : (
            <div className="relative z-10 text-[11px] font-mono text-[#9A9AA8]">Weekday</div>
          )}

          {tooltip.dayData && (
            <div className="relative z-10 pt-1.5 border-t border-[#2D2D3A] space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#9A9AA8]">Breakdown incidents</span>
                <span className="font-mono font-black text-[#FF5A1F] tabular-nums">
                  {tooltip.dayData.count}
                </span>
              </div>
              <div className="text-[11px] text-[#F4F4F6] truncate">
                Units:{' '}
                <span className="font-mono font-bold text-[#D8FF00]">
                  {tooltip.dayData.tickets
                    .slice(0, 3)
                    .map((t) => t.unit_name)
                    .join(', ')}
                  {tooltip.dayData.tickets.length > 3
                    ? ` +${tooltip.dayData.tickets.length - 3}`
                    : ''}
                </span>
              </div>
              {tooltip.dayData.hasPostPm10d && (
                <div className="text-[10.5px] text-[#D8FF00] font-bold">
                  Includes {tooltip.dayData.postPm10dCount} incident
                  {tooltip.dayData.postPm10dCount > 1 ? 's' : ''} within 0–10 days post-PM
                </div>
              )}
              <div className="text-[10px] font-mono text-[#9A9AA8] pt-0.5">
                Click date to inspect tickets
              </div>
            </div>
          )}
        </div>
      )}

      {/* Day Incidents Drill-Down Modal */}
      <Modal
        isOpen={Boolean(selectedDateKey && selectedDayData)}
        onClose={() => setSelectedDateKey(null)}
        title={selectedDateKey ? `Breakdown Incidents · ${formatFullDateLabel(selectedDateKey)}` : 'Breakdown Incidents'}
        subtitle={
          selectedDayData
            ? `${selectedDayData.count} approved breakdown ${
                selectedDayData.count === 1 ? 'ticket' : 'tickets'
              } · ${
                selectedDayData.holidayName
                  ? `Public Holiday (${selectedDayData.holidayName})`
                  : selectedDayData.isWeekendOrHoliday
                  ? 'Weekend'
                  : 'Weekday'
              }`
            : undefined
        }
        maxWidth="2xl"
      >
        {selectedDayData && (
          <div className="space-y-3">
            {selectedDayData.tickets.map((t: BreakdownCalendarTicket) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSelectedDateKey(null);
                  onSelectTicket(t.id);
                }}
                className="w-full text-left p-4 zzz-chamfer-sm border-2 border-[#D4D4CC] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1C1C24] hover:border-[#FF5A1F] shadow-[3px_3px_0px_#000000] transition-colors cursor-pointer group"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-black text-[#FF5A1F] dark:text-[#D8FF00] group-hover:underline">
                        {t.ticket_number}
                      </span>
                      <span className="text-[#787886]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                        {t.unit_name}
                      </span>
                      <span className="text-[#787886]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#52525E] dark:text-[#9A9AA8]">
                        {t.unit_type === 'Eskalator' ? 'Escalator' : 'Elevator'} ({t.vendor_name})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono tabular-nums pt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#FF5A1F]" />
                        {t.problem_time || '-'}
                        {t.duration_minutes !== null
                          ? ` · MTTR ${formatDurationCompact(t.duration_minutes)}`
                          : ''}
                      </span>
                      {t.error_code && <span>Error: {t.error_code}</span>}
                      {t.is_post_pm_10d && (
                        <span className="px-1.5 py-0.5 bg-[#FF5A1F] text-[#0E0E11] font-bold">
                          0–10d Post-PM
                          {t.days_since_pm !== null ? ` (${t.days_since_pm}d after ${formatDate(t.last_pm_date)})` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-display font-black uppercase text-[#0E0E11] dark:text-[#D8FF00] group-hover:text-[#FF5A1F] shrink-0 whitespace-nowrap">
                    <span>Open Detail</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div className="mt-2.5 pt-2.5 border-t border-[#D4D4CC] dark:border-[#2A2A36] space-y-1 text-xs">
                  <div className="text-[#0E0E11] dark:text-[#F4F4F6] font-medium leading-snug">
                    {t.problem_detail_text}
                  </div>
                  {t.progress && (
                    <div className="flex items-start gap-1.5 text-[#52525E] dark:text-[#9A9AA8] text-[11.5px] leading-snug">
                      <Wrench className="w-3.5 h-3.5 text-[#22C55E] shrink-0 mt-0.5" />
                      <span>{t.progress}</span>
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
