/**
 * Returns current Date in WIB (Asia/Jakarta, UTC+7) as YYYY-MM-DD
 */
export const getWIBDate = (date: Date = new Date()): string => {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date);
};

/**
 * Returns current Time in WIB (Asia/Jakarta, UTC+7) as HH:mm
 */
export const getWIBTime = (date: Date = new Date()): string => {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
};

const MONTHS_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

/**
  * Formats date into DD MMM YYYY or DD MMM (e.g. 14 Oct 2026) in WIB timezone
  */
export const formatDate = (dateStr?: string | null): string => {
  if (!dateStr) return '-';
  const clean = dateStr.trim();
  if (!clean || clean === '-') return '-';

  // If string contains ISO indicators (T, Z, +), convert from UTC to Asia/Jakarta (WIB)
  if (clean.includes('T') || clean.endsWith('Z') || clean.includes('+')) {
    const dObj = new Date(clean);
    if (!isNaN(dObj.getTime())) {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(dObj);
    }
  }

  // Check if string matches YYYY-MM-DD
  const match = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const y = match[1];
    const m = parseInt(match[2], 10);
    const d = match[3].padStart(2, '0');
    const monthName = MONTHS_EN[m - 1] || match[2].padStart(2, '0');
    return `${d} ${monthName} ${y}`;
  }

  // Check if string matches DD-MM-YYYY or DD/MM/YYYY
  const altMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (altMatch) {
    const d = altMatch[1].padStart(2, '0');
    const m = parseInt(altMatch[2], 10);
    const y = altMatch[3];
    const monthName = MONTHS_EN[m - 1] || altMatch[2];
    return `${d} ${monthName} ${y}`;
  }

  // Fallback Date parse with Asia/Jakarta timezone
  const dObj = new Date(clean);
  if (!isNaN(dObj.getTime())) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(dObj);
  }

  return clean;
};

/**
 * Formats date and time into dd-mmm-yyyy HH:mm in Indonesian time (WIB / Asia/Jakarta)
 */
export const formatDateTime = (dateStr?: string | null, timeStr?: string | null): string => {
  if (!dateStr) return '-';
  const clean = dateStr.trim();
  if (!clean || clean === '-') return '-';

  // If time string is provided separately (e.g. problem_date "2026-11-06" and problem_time "08:15")
  if (timeStr && timeStr.trim()) {
    const formattedDate = formatDate(clean);
    const t = timeStr.trim().substring(0, 5);
    return `${formattedDate} ${t}`;
  }

  // If dateStr is an ISO timestamp (e.g. "2026-11-06T00:36:02.109Z"), convert UTC -> Asia/Jakarta (WIB)
  if (clean.includes('T') || clean.endsWith('Z') || clean.includes('+')) {
    const dObj = new Date(clean);
    if (!isNaN(dObj.getTime())) {
      const datePart = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(dObj);

      const timePart = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(dObj);

      return `${datePart} ${timePart}`;
    }
  }

  // Check if string matches legacy "YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DD HH:mm" (already local WIB)
  const legacyMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ ](\d{1,2}):(\d{2})/);
  if (legacyMatch) {
    const y = legacyMatch[1];
    const m = parseInt(legacyMatch[2], 10);
    const d = legacyMatch[3].padStart(2, '0');
    const h = legacyMatch[4].padStart(2, '0');
    const min = legacyMatch[5];
    const monthName = MONTHS_EN[m - 1] || legacyMatch[2];
    return `${d} ${monthName} ${y} ${h}:${min}`;
  }

  return formatDate(clean);
};

/**
 * Formats date into DD MMM (e.g. 15 Oct)
 */
export const formatDateShort = (dateStr?: string | null): string => {
  if (!dateStr) return '-';
  const clean = dateStr.trim();
  const match = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const m = parseInt(match[2], 10);
    const d = match[3].padStart(2, '0');
    const monthName = MONTHS_EN[m - 1] || match[2];
    return `${d} ${monthName}`;
  }
  const altMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (altMatch) {
    const d = altMatch[1].padStart(2, '0');
    const m = parseInt(altMatch[2], 10);
    const monthName = MONTHS_EN[m - 1] || altMatch[2];
    return `${d} ${monthName}`;
  }
  return formatDate(dateStr);
};

export const formatVendorName = (name?: string | null, normalizeKinetix = true): string => {
  if (!name) return '';
  const trimmed = name.trim();
  const up = trimmed.toUpperCase();
  if (up.includes('APEX')) {
    return 'ApexLift';
  }
  if (up.includes('VERTEX')) {
    return 'Vertex';
  }
  if (normalizeKinetix && up.includes('KINETIX')) {
    return 'Kinetix';
  }
  return trimmed;
};
