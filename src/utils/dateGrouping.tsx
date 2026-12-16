import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export type DateGroupKey =
  | 'Today'
  | 'Yesterday'
  | 'Earlier this week'
  | 'Last week'
  | 'Earlier this month'
  | 'Last month'
  | 'Older';

export const DATE_GROUP_ORDER: DateGroupKey[] = [
  'Today',
  'Yesterday',
  'Earlier this week',
  'Last week',
  'Earlier this month',
  'Last month',
  'Older'
];

/**
 * Categorizes a date string (YYYY-MM-DD) into standard Windows Explorer-like buckets:
 * Today, Yesterday, Earlier this week, Last week, Earlier this month, Last month, Older.
 */
export function getDateGroup(dateStr?: string | null): DateGroupKey {
  if (!dateStr) return 'Older';
  const clean = dateStr.trim();
  let targetClean = clean;
  if (clean.includes('T') || clean.endsWith('Z') || clean.includes('+')) {
    const dObj = new Date(clean);
    if (!isNaN(dObj.getTime())) {
      targetClean = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(dObj);
    }
  }

  const match = targetClean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return 'Older';

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);

  const nowWIB = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const [nowY, nowM, nowD] = nowWIB.split('-').map(Number);
  const today = new Date(nowY, nowM - 1, nowD);
  const target = new Date(year, month, day);

  const diffTime = today.getTime() - target.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return 'Today';
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }

  // Days from Monday (Monday = 0 ... Sunday = 6)
  const currentDayOfWeek = (today.getDay() + 6) % 7;
  if (diffDays <= currentDayOfWeek) {
    return 'Earlier this week';
  }
  if (diffDays <= currentDayOfWeek + 7) {
    return 'Last week';
  }

  if (target.getFullYear() === today.getFullYear() && target.getMonth() === today.getMonth()) {
    return 'Earlier this month';
  }

  const isLastMonth =
    (today.getMonth() === 0 && target.getMonth() === 11 && target.getFullYear() === today.getFullYear() - 1) ||
    (target.getFullYear() === today.getFullYear() && target.getMonth() === today.getMonth() - 1);
  if (isLastMonth) {
    return 'Last month';
  }

  return 'Older';
}

/**
 * Groups an array of items by their date into ordered buckets.
 */
export function groupTicketsByDate<T extends { problem_date?: string | null; created_at?: string | null }>(
  tickets: T[]
): { group: DateGroupKey; items: T[] }[] {
  const map = new Map<DateGroupKey, T[]>();
  for (const key of DATE_GROUP_ORDER) {
    map.set(key, []);
  }

  for (const t of tickets) {
    const rawDate = t.problem_date || (t.created_at ? t.created_at.split(' ')[0] : null);
    const groupKey = getDateGroup(rawDate);
    const list = map.get(groupKey);
    if (list) {
      list.push(t);
    } else {
      map.set(groupKey, [t]);
    }
  }

  const result: { group: DateGroupKey; items: T[] }[] = [];
  for (const key of DATE_GROUP_ORDER) {
    const items = map.get(key) || [];
    if (items.length > 0) {
      result.push({ group: key, items });
    }
  }
  return result;
}

interface DateGroupHeaderRowProps {
  group: string;
  count: number;
  colSpan: number;
  isCollapsed: boolean;
  onToggle: () => void;
}

export const DateGroupHeaderRow: React.FC<DateGroupHeaderRowProps> = ({
  group,
  count,
  colSpan,
  isCollapsed,
  onToggle
}) => {
  return (
    <tr
      onClick={onToggle}
      className="bg-[#F5F9FE] dark:bg-[#122336] hover:bg-[#EAF2FA] dark:hover:bg-[#182E46] border-y border-[#E0E8F0] dark:border-[#254361] cursor-pointer select-none transition-colors group"
    >
      <td colSpan={colSpan} className="py-2.5 px-4 transition-colors">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="text-[#4D6985] dark:text-[#8AA6C2] group-hover:text-[#49759E] dark:group-hover:text-[#5B9BF0] transition-colors p-0.5 cursor-pointer"
            tabIndex={-1}
            aria-label={isCollapsed ? `Expand ${group}` : `Collapse ${group}`}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            ) : (
              <ChevronDown className="w-4 h-4 stroke-[2.5]" />
            )}
          </button>
          <span className="text-xs font-bold text-[#163653] dark:text-[#EAF2FA] tracking-tight">
            {group}
          </span>
          <span className="text-[11px] font-semibold text-[#4D6985] dark:text-[#C4D7EA] bg-white dark:bg-[#182E46] px-2 py-0.5 rounded-full border border-[#E0E8F0] dark:border-[#254361] shadow-2xs font-mono">
            {count}
          </span>
        </div>
      </td>
    </tr>
  );
};
