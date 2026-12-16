/**
 * Grand Indonesia — Zenless Zone Zero (ZZZ) Signature Dark Color System
 * Balanced Neo-Brutalist Urban Street-Tech Palette:
 * Asphalt Charcoal (#0E0E11) · Graphite (#16161B) · Volt Lime (#D8FF00) · Safety Orange (#FF5A1F)
 */

export const FOUNDATION_COLORS = {
  deepNavy: '#F4F4F6',
  bodyNavy: '#D4D4DC',
  secondaryNavy: '#9A9AA8',
  supportingNavy: '#71717E',
  softBorder: '#2D2D38',
  iceBlue: '#0E0E11',
  pureWhite: '#16161B',
  actionBlue: '#D8FF00',
  actionBlueHover: '#E6FF4D',
  actionBlueActive: '#C2E600',
} as const;

export const SHARED_ACCENTS = {
  azureBlue: '#D8FF00',
  azureHover: '#FF5A1F',
  azureSoftBg: '#232614',
  skyBlue: '#38BDF8',
  slateMuted: '#8E8E9E',
} as const;

export const SEMANTIC_STATUS = {
  open: {
    hex: '#FF5A1F',
    bg: 'rgba(255, 90, 31, 0.16)',
    border: 'rgba(255, 90, 31, 0.45)',
  },
  pendingApproval: {
    hex: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.45)',
  },
  closed: {
    hex: '#22C55E',
    bg: 'rgba(34, 197, 94, 0.16)',
    border: 'rgba(34, 197, 94, 0.45)',
  },
  approved: {
    hex: '#D8FF00',
    bg: 'rgba(216, 255, 0, 0.14)',
    border: 'rgba(216, 255, 0, 0.45)',
  },
  rejected: {
    hex: '#F43F5E',
    bg: 'rgba(244, 63, 94, 0.16)',
    border: 'rgba(244, 63, 94, 0.45)',
  },
  notYetPm: {
    hex: '#9A9AA8',
    bg: 'rgba(154, 154, 168, 0.14)',
    border: 'rgba(154, 154, 168, 0.35)',
  },
} as const;

export const UNIT_CONDITION = {
  healthy: '#22C55E',
  watchlist: '#F59E0B',
  sick: '#F43F5E',
  unknown: '#8E8E9E',
} as const;

export const ANALYTICAL_COLORS = {
  failureClassification: {
    mechanical: '#D8FF00',
    electrical: '#FF5A1F',
    electronics: '#38BDF8',
  },
  equipmentType: {
    elevator: '#D8FF00',
    escalator: '#FF5A1F',
  },
  vendor: {
    kinetix: '#D8FF00',
    vertex: '#38BDF8',
    apex: '#FF5A1F',
  },
  mallArea: {
    northWing: '#D8FF00',
    southWing: '#38BDF8',
    centralAtrium: '#FF5A1F',
  },
  reportCategory: {
    breakdown: '#F43F5E',
    inconvenience: '#FF5A1F',
    external: '#38BDF8',
    needCategory: '#9A9AA8',
  },
  partSource: {
    callCenter: '#FF5A1F',
    preventiveMaintenance: '#22C55E',
    correctiveMaintenance: '#D8FF00',
  },
} as const;

export function getVendorColor(vendorName?: string | null): string {
  const n = (vendorName || '').toLowerCase();
  if (n.includes('kinetix')) return ANALYTICAL_COLORS.vendor.kinetix;
  if (n.includes('vertex')) return ANALYTICAL_COLORS.vendor.vertex;
  if (n.includes('apex')) return ANALYTICAL_COLORS.vendor.apex;
  return SHARED_ACCENTS.slateMuted;
}

export function getEquipmentTypeColor(unitType?: string | null): string {
  const n = (unitType || '').toLowerCase();
  if (n.includes('eskalator') || n.includes('escalator') || n === 'esc') {
    return ANALYTICAL_COLORS.equipmentType.escalator;
  }
  return ANALYTICAL_COLORS.equipmentType.elevator;
}

export function getPartSourceColor(source?: string | null): string {
  const n = (source || '').toLowerCase();
  if (n.includes('call')) return ANALYTICAL_COLORS.partSource.callCenter;
  if (n.includes('preventive') || n === 'pm') return ANALYTICAL_COLORS.partSource.preventiveMaintenance;
  return ANALYTICAL_COLORS.partSource.correctiveMaintenance;
}
