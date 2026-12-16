/**
 * Official Indonesian National Public Holidays (Hari Libur Nasional - SKB 3 Menteri).
 * Strictly excludes Cuti Bersama (Joint Leave) per operational reporting rules.
 */

const OFFICIAL_HOLIDAYS_BY_YEAR: Record<number, Record<string, string>> = {
  2024: {
    '2024-01-01': 'Tahun Baru 2024 Masehi',
    '2024-02-08': 'Isra Mikraj Nabi Muhammad SAW',
    '2024-02-10': 'Tahun Baru Imlek 2575 Kongzili',
    '2024-03-11': 'Hari Suci Nyepi Tahun Baru Saka 1946',
    '2024-03-29': 'Wafat Yesus Kristus',
    '2024-03-31': 'Kebangkitan Yesus Kristus (Paskah)',
    '2024-04-10': 'Hari Raya Idul Fitri 1445 H',
    '2024-04-11': 'Hari Raya Idul Fitri 1445 H',
    '2024-05-01': 'Hari Buruh Internasional',
    '2024-05-09': 'Kenaikan Yesus Kristus',
    '2024-05-23': 'Hari Raya Waisak 2568 BE',
    '2024-06-01': 'Hari Lahir Pancasila',
    '2024-06-17': 'Hari Raya Idul Adha 1445 H',
    '2024-07-07': '1 Muharram Tahun Baru Islam 1446 H',
    '2024-08-17': 'Hari Kemerdekaan Republik Indonesia',
    '2024-09-16': 'Maulid Nabi Muhammad SAW',
    '2024-12-25': 'Hari Raya Natal'
  },
  2025: {
    '2025-01-01': 'Tahun Baru 2025 Masehi',
    '2025-01-27': 'Isra Mikraj Nabi Muhammad SAW',
    '2025-01-29': 'Tahun Baru Imlek 2576 Kongzili',
    '2025-03-29': 'Hari Suci Nyepi Tahun Baru Saka 1947',
    '2025-03-31': 'Hari Raya Idul Fitri 1446 H',
    '2025-04-01': 'Hari Raya Idul Fitri 1446 H',
    '2025-04-18': 'Wafat Yesus Kristus',
    '2025-04-20': 'Kebangkitan Yesus Kristus (Paskah)',
    '2025-05-01': 'Hari Buruh Internasional',
    '2025-05-12': 'Hari Raya Waisak 2569 BE',
    '2025-05-29': 'Kenaikan Yesus Kristus',
    '2025-06-01': 'Hari Lahir Pancasila',
    '2025-06-06': 'Hari Raya Idul Adha 1446 H',
    '2025-06-27': '1 Muharram Tahun Baru Islam 1447 H',
    '2025-08-17': 'Hari Kemerdekaan Republik Indonesia',
    '2025-09-05': 'Maulid Nabi Muhammad SAW',
    '2025-12-25': 'Hari Raya Natal'
  },
  2026: {
    '2026-01-01': 'Tahun Baru 2026 Masehi',
    '2026-01-16': 'Isra Mikraj Nabi Muhammad SAW',
    '2026-02-17': 'Tahun Baru Imlek 2577 Kongzili',
    '2026-03-19': 'Hari Suci Nyepi Tahun Baru Saka 1948',
    '2026-03-21': 'Hari Raya Idul Fitri 1447 H',
    '2026-03-22': 'Hari Raya Idul Fitri 1447 H',
    '2026-04-03': 'Wafat Yesus Kristus',
    '2026-04-05': 'Kebangkitan Yesus Kristus (Paskah)',
    '2026-05-01': 'Hari Buruh Internasional',
    '2026-05-14': 'Kenaikan Yesus Kristus',
    '2026-05-27': 'Hari Raya Idul Adha 1447 H',
    '2026-05-31': 'Hari Raya Waisak 2570 BE',
    '2026-06-01': 'Hari Lahir Pancasila',
    '2026-06-16': '1 Muharram Tahun Baru Islam 1448 H',
    '2026-08-17': 'Hari Kemerdekaan Republik Indonesia',
    '2026-08-25': 'Maulid Nabi Muhammad SAW',
    '2026-12-25': 'Hari Raya Natal'
  },
  2027: {
    '2027-01-01': 'Tahun Baru 2027 Masehi',
    '2027-01-05': 'Isra Mikraj Nabi Muhammad SAW',
    '2027-02-06': 'Tahun Baru Imlek 2578 Kongzili',
    '2027-03-09': 'Hari Suci Nyepi Tahun Baru Saka 1949',
    '2027-03-10': 'Hari Raya Idul Fitri 1448 H',
    '2027-03-11': 'Hari Raya Idul Fitri 1448 H',
    '2027-03-26': 'Wafat Yesus Kristus',
    '2027-03-28': 'Kebangkitan Yesus Kristus (Paskah)',
    '2027-05-01': 'Hari Buruh Internasional',
    '2027-05-06': 'Kenaikan Yesus Kristus',
    '2027-05-17': 'Hari Raya Idul Adha 1448 H',
    '2027-05-20': 'Hari Raya Waisak 2571 BE',
    '2027-06-01': 'Hari Lahir Pancasila',
    '2027-06-06': '1 Muharram Tahun Baru Islam 1449 H',
    '2027-08-15': 'Maulid Nabi Muhammad SAW',
    '2027-08-17': 'Hari Kemerdekaan Republik Indonesia',
    '2027-12-25': 'Hari Raya Natal'
  }
};

function getFixedHolidaysForYear(year: number): Record<string, string> {
  return {
    [`${year}-01-01`]: `Tahun Baru ${year} Masehi`,
    [`${year}-05-01`]: 'Hari Buruh Internasional',
    [`${year}-06-01`]: 'Hari Lahir Pancasila',
    [`${year}-08-17`]: 'Hari Kemerdekaan Republik Indonesia',
    [`${year}-12-25`]: 'Hari Raya Natal'
  };
}

/**
 * Returns a map of YYYY-MM-DD -> Official Indonesian National Holiday Name for a given year.
 * Excludes Cuti Bersama.
 */
export function getIndonesiaPublicHolidaysForYear(year: number): Record<string, string> {
  if (OFFICIAL_HOLIDAYS_BY_YEAR[year]) {
    return { ...OFFICIAL_HOLIDAYS_BY_YEAR[year] };
  }
  return getFixedHolidaysForYear(year);
}

/**
 * Returns the Indonesian National Public Holiday name for a YYYY-MM-DD date, or null if not a holiday.
 */
export function getIndonesiaPublicHolidayName(dateStr: string): string | null {
  const clean = (dateStr || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const year = parseInt(clean.slice(0, 4), 10);
  const yearMap = OFFICIAL_HOLIDAYS_BY_YEAR[year] || getFixedHolidaysForYear(year);
  return yearMap[clean] || null;
}

export interface IndonesiaDayClassification {
  dayType: 'weekday' | 'weekend' | 'holiday';
  isWeekend: boolean;
  isPublicHoliday: boolean;
  isWeekendOrHoliday: boolean;
  holidayName: string | null;
}

/**
 * Classifies a YYYY-MM-DD date using Indonesia's official national public holiday rules (no Cuti Bersama).
 */
export function classifyIndonesiaDay(dateStr: string): IndonesiaDayClassification {
  const clean = (dateStr || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return {
      dayType: 'weekday',
      isWeekend: false,
      isPublicHoliday: false,
      isWeekendOrHoliday: false,
      holidayName: null
    };
  }

  const [yy, mm, dd] = clean.split('-').map(Number);
  const dow = new Date(Date.UTC(yy, mm - 1, dd, 12, 0, 0)).getUTCDay();
  const isWeekend = dow === 0 || dow === 6;
  const holidayName = getIndonesiaPublicHolidayName(clean);
  const isPublicHoliday = holidayName !== null;

  const dayType: 'weekday' | 'weekend' | 'holiday' = isPublicHoliday
    ? 'holiday'
    : isWeekend
    ? 'weekend'
    : 'weekday';

  return {
    dayType,
    isWeekend,
    isPublicHoliday,
    isWeekendOrHoliday: isWeekend || isPublicHoliday,
    holidayName
  };
}
