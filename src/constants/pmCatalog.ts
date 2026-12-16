import { PmActivityRecord, PmFindingRecord, PmFindingStatus } from '../types/index.js';

export interface PmComponentConfig {
  activities: string[];
  locations: string[];
  uom: 'pcs' | 'set' | 'liter';
}

export const ESCALATOR_PM_TYPES = ['A', 'B (CPSI)', 'C', 'I'] as const;
export const ELEVATOR_PM_TYPES = ['Monthly', 'Quarterly', 'Semi-Annual', 'Annual'] as const;

export const ESCALATOR_CHECKLIST = [
  'Video before and after PM',
  'Operation test before PM',
  'Operation test after PM'
];

export const ELEVATOR_CHECKLIST = [
  'Video before and after PM',
  'Door & sensor function test',
  'Leveling & ride comfort test',
  'Interlock & safety device test'
];

export const STANDARD_PM_ACTIONS = [
  'Inspection',
  'Cleaning',
  'Lubrication',
  'Adjustment',
  'Repair',
  'Replacement',
  'Function Test',
  'Measurement',
  'Top-up'
];

export function isReplacementAction(act: string): boolean {
  return act === 'Replacement' || act === 'Penggantian';
}

export const PM_ISSUES = [
  'Noise',
  'Jerking',
  'Worn',
  'Cracked / Broken',
  'Loose',
  'Not Functioning',
  'Missing',
  'Marking',
  'Friction',
  'Dead / Off',
  'Other'
];

export const VENDOR_TECH_PRESETS = [
  'Andika',
  'Bagas',
  'Candra',
  'Darma',
  'Erlangga',
  'Fajar',
  'Gilang',
  'Hendra',
  'Ilham',
  'Joko',
  'Kurniawan',
  'Lutfi',
  'Mahendra',
  'Nugroho',
  'Prasetyo',
  'Rizky'
];

export const ESCALATOR_COMPONENT_MASTER: Record<string, PmComponentConfig> = {
  'Joint Track': { activities: ['Adjustment', 'Cleaning', 'Inspection'], locations: ['Upper', 'Middle', 'Lower'], uom: 'pcs' },
  Tangential: { activities: ['Adjustment', 'Replacement', 'Inspection'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  'Step Chain': { activities: ['Lubrication', 'Cleaning'], locations: [], uom: 'pcs' },
  'Drive Chain': { activities: ['Lubrication', 'Adjustment', 'Cleaning'], locations: [], uom: 'pcs' },
  'Handrail Chain': { activities: ['Lubrication', 'Adjustment', 'Replacement', 'Cleaning'], locations: [], uom: 'pcs' },
  Handrail: { activities: ['Inspection', 'Lubrication', 'Adjustment', 'Replacement', 'Cleaning'], locations: ['Right', 'Left'], uom: 'pcs' },
  Skirting: { activities: ['Inspection', 'Lubrication', 'Cleaning', 'Repair'], locations: ['Right', 'Left'], uom: 'pcs' },
  'Comb Plate': { activities: ['Inspection', 'Adjustment', 'Replacement'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  Step: { activities: ['Cleaning', 'Inspection', 'Adjustment', 'Replacement'], locations: [], uom: 'pcs' },
  'Yellow Step': { activities: ['Inspection', 'Replacement'], locations: [], uom: 'pcs' },
  'Hanging Roller': { activities: ['Replacement', 'Cleaning', 'Lubrication'], locations: ['Upper Right', 'Upper Left', 'Lower Right', 'Lower Left'], uom: 'pcs' },
  'Reversing Roller': { activities: ['Replacement', 'Cleaning', 'Inspection'], locations: ['Upper Right', 'Upper Left', 'Lower Right', 'Lower Left'], uom: 'pcs' },
  'Handrail Support Roller': { activities: ['Replacement'], locations: [], uom: 'pcs' },
  'V-Belt': { activities: ['Inspection', 'Adjustment', 'Replacement'], locations: [], uom: 'pcs' },
  'Friction Wheel': { activities: ['Inspection', 'Replacement'], locations: [], uom: 'pcs' },
  'Ribbed Belt': { activities: ['Replacement'], locations: [], uom: 'pcs' },
  'Gearbox Oil': { activities: ['Replacement'], locations: [], uom: 'liter' },
  'Entry Brush': { activities: ['Inspection', 'Adjustment', 'Repair', 'Replacement'], locations: ['Upper Right', 'Upper Left', 'Lower Right', 'Lower Left'], uom: 'pcs' },
  'Key Switch': { activities: ['Function Test', 'Inspection', 'Repair', 'Replacement'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  'Landing Plate': { activities: ['Adjustment', 'Inspection'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  'Floor Cover': { activities: ['Adjustment', 'Repair'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  'Skirting Light': { activities: ['Repair', 'Replacement'], locations: [], uom: 'pcs' },
  Pit: { activities: ['Cleaning'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  Track: { activities: ['Cleaning'], locations: [], uom: 'pcs' },
  Balustrade: { activities: ['Cleaning', 'Inspection'], locations: [], uom: 'pcs' },
  Antistatic: { activities: ['Cleaning'], locations: [], uom: 'pcs' },
  'Antistatic Handrail': { activities: ['Inspection'], locations: [], uom: 'pcs' },
  'Entry Box': { activities: ['Inspection'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  'End Cap': { activities: ['Inspection', 'Replacement'], locations: [], uom: 'pcs' },
  'Skirt Brush': { activities: ['Inspection', 'Replacement'], locations: [], uom: 'pcs' },
  Motor: { activities: ['Inspection', 'Replacement'], locations: [], uom: 'pcs' },
  'Handrail Pulley': { activities: ['Inspection'], locations: [], uom: 'pcs' },
  'Cover Socket': { activities: ['Inspection'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  Recall: { activities: ['Inspection', 'Function Test'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  'Panel Termination': { activities: ['Inspection'], locations: [], uom: 'pcs' },
  'Panel Socket': { activities: ['Inspection'], locations: [], uom: 'pcs' },
  Grounding: { activities: ['Measurement'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  'Safety Landing Plate': { activities: ['Function Test', 'Adjustment', 'Top-up'], locations: [], uom: 'pcs' },
  'Emergency Stop': { activities: ['Function Test'], locations: ['Upper', 'Lower'], uom: 'pcs' },
  'Entry Box Switch': { activities: ['Function Test'], locations: [], uom: 'pcs' },
  'Comb Switch': { activities: ['Function Test'], locations: [], uom: 'pcs' },
  'Skirting Switch': { activities: ['Function Test'], locations: [], uom: 'pcs' },
  'Step Chain Tension Switch': { activities: ['Function Test'], locations: [], uom: 'pcs' },
  'Drive Chain Switch': { activities: ['Function Test'], locations: [], uom: 'pcs' },
  'Missing Step Sensor': { activities: ['Function Test'], locations: [], uom: 'pcs' },
  'Broken Step Switch': { activities: ['Function Test'], locations: [], uom: 'pcs' },
  'Safety Switch': { activities: ['Replacement'], locations: [], uom: 'pcs' },
  'Safety Device (CPSI)': { activities: ['Function Test'], locations: [], uom: 'pcs' },
  Other: {
    activities: ['Inspection', 'Cleaning', 'Lubrication', 'Adjustment', 'Repair', 'Replacement', 'Function Test', 'Measurement', 'Top-up'],
    locations: ['Upper', 'Middle', 'Lower', 'Right', 'Left', 'Upper Right', 'Upper Left', 'Lower Right', 'Lower Left'],
    uom: 'pcs'
  }
};

export const ELEVATOR_COMPONENT_MASTER: Record<string, PmComponentConfig> = {
  'Door Operator & Belt': { activities: ['Inspection', 'Cleaning', 'Adjustment', 'Replacement'], locations: ['Car Top', 'Cabin'], uom: 'pcs' },
  'Door Sensor / Light Curtain': { activities: ['Inspection', 'Cleaning', 'Function Test', 'Replacement'], locations: ['Cabin'], uom: 'set' },
  'Door Roller / Hanger Roller': { activities: ['Inspection', 'Cleaning', 'Lubrication', 'Adjustment', 'Replacement'], locations: ['Car Top', 'Landing / Hoistway'], uom: 'pcs' },
  'Door Contact / Interlock': { activities: ['Inspection', 'Cleaning', 'Adjustment', 'Function Test', 'Replacement'], locations: ['Car Top', 'Landing / Hoistway'], uom: 'pcs' },
  'Door Sill & Track': { activities: ['Cleaning', 'Inspection', 'Adjustment'], locations: ['Cabin', 'Landing / Hoistway'], uom: 'pcs' },
  'Hoist Rope / Wire Rope': { activities: ['Inspection', 'Lubrication', 'Adjustment', 'Replacement'], locations: ['Machine Room', 'Landing / Hoistway'], uom: 'set' },
  'Traction Sheave & Motor': { activities: ['Inspection', 'Cleaning', 'Measurement'], locations: ['Machine Room'], uom: 'pcs' },
  'Brake Pad / Brake Coil': { activities: ['Inspection', 'Adjustment', 'Measurement', 'Function Test', 'Replacement'], locations: ['Machine Room'], uom: 'set' },
  'Inverter / VVVF Drive': { activities: ['Inspection', 'Cleaning', 'Measurement', 'Repair', 'Replacement'], locations: ['Machine Room'], uom: 'pcs' },
  'Main PCB / Controller': { activities: ['Inspection', 'Cleaning', 'Repair', 'Replacement'], locations: ['Machine Room'], uom: 'pcs' },
  'COP / LOP Button & Indicator': { activities: ['Inspection', 'Function Test', 'Repair', 'Replacement'], locations: ['Cabin', 'Landing / Hoistway'], uom: 'pcs' },
  'Rotary Encoder': { activities: ['Inspection', 'Adjustment', 'Replacement'], locations: ['Machine Room'], uom: 'pcs' },
  'Leveling Sensor / Limit Switch': { activities: ['Inspection', 'Adjustment', 'Function Test', 'Replacement'], locations: ['Car Top', 'Landing / Hoistway', 'Pit'], uom: 'pcs' },
  'Car Fan / Blower': { activities: ['Inspection', 'Cleaning', 'Repair', 'Replacement'], locations: ['Car Top', 'Cabin'], uom: 'pcs' },
  'Cabin Lighting': { activities: ['Inspection', 'Repair', 'Replacement'], locations: ['Cabin'], uom: 'pcs' },
  'Guide Shoe / Roller Guide': { activities: ['Inspection', 'Cleaning', 'Lubrication', 'Adjustment', 'Replacement'], locations: ['Car Top', 'Pit'], uom: 'set' },
  'Guide Rail': { activities: ['Inspection', 'Cleaning', 'Lubrication'], locations: ['Landing / Hoistway'], uom: 'pcs' },
  Counterweight: { activities: ['Inspection', 'Adjustment'], locations: ['Landing / Hoistway'], uom: 'pcs' },
  'Governor & Safety Gear': { activities: ['Inspection', 'Function Test', 'Lubrication'], locations: ['Machine Room', 'Car Top', 'Pit'], uom: 'set' },
  'Buffer & Pit Switch': { activities: ['Inspection', 'Cleaning', 'Function Test'], locations: ['Pit'], uom: 'pcs' },
  'Gearbox / Buffer Oil': { activities: ['Inspection', 'Top-up', 'Replacement'], locations: ['Machine Room', 'Pit'], uom: 'liter' },
  'Traveling Cable': { activities: ['Inspection', 'Repair'], locations: ['Landing / Hoistway', 'Pit'], uom: 'pcs' },
  'Emergency Battery / ARD / Intercom': { activities: ['Inspection', 'Function Test', 'Measurement', 'Replacement'], locations: ['Machine Room', 'Car Top', 'Cabin'], uom: 'pcs' },
  'Machine Room': { activities: ['Cleaning', 'Inspection'], locations: ['Machine Room'], uom: 'pcs' },
  'Car Top': { activities: ['Cleaning', 'Inspection'], locations: ['Car Top'], uom: 'pcs' },
  Pit: { activities: ['Cleaning', 'Inspection'], locations: ['Pit'], uom: 'pcs' },
  Other: {
    activities: ['Inspection', 'Cleaning', 'Lubrication', 'Adjustment', 'Repair', 'Replacement', 'Function Test', 'Measurement', 'Top-up'],
    locations: ['Machine Room', 'Car Top', 'Cabin', 'Landing / Hoistway', 'Pit'],
    uom: 'pcs'
  }
};

export function getComponentMaster(unitType: 'Eskalator' | 'Elevator'): Record<string, PmComponentConfig> {
  return unitType === 'Elevator' ? ELEVATOR_COMPONENT_MASTER : ESCALATOR_COMPONENT_MASTER;
}

export function getPmTypes(unitType: 'Eskalator' | 'Elevator'): readonly string[] {
  return unitType === 'Elevator' ? ELEVATOR_PM_TYPES : ESCALATOR_PM_TYPES;
}

export function getPmChecklist(unitType: 'Eskalator' | 'Elevator'): string[] {
  return unitType === 'Elevator' ? ELEVATOR_CHECKLIST : ESCALATOR_CHECKLIST;
}

export function getVendorShortLabel(vendorName?: string | null): string {
  if (!vendorName) return 'Vendor';
  const up = vendorName.trim().toUpperCase();
  if (up.includes('KINETIX')) return 'Kinetix';
  if (up.includes('VERTEX')) return 'Vertex';
  if (up.includes('APEX')) return 'ApexLift';
  return vendorName.trim();
}

export function derivePmArea(unitName?: string | null, masterArea?: string | null): string {
  if (masterArea && masterArea.trim()) return masterArea.trim();
  const prefix = (unitName || '').trim().toUpperCase().slice(0, 2);
  if (prefix === 'NW' || prefix === 'NL' || prefix === 'NE') return 'North Wing';
  if (prefix === 'SW' || prefix === 'SL' || prefix === 'SE') return 'South Wing';
  if (prefix === 'CA' || prefix === 'CL' || prefix === 'CE') return 'Central Atrium';
  return '-';
}

export function computePmDuration(startTime: string, endTime: string): { minutes: number | null; isOvernight: boolean } {
  if (!startTime || !endTime) return { minutes: null, isOvernight: false };
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((v) => !Number.isFinite(v))) return { minutes: null, isOvernight: false };
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  const minutes = (endTotal - startTotal + 1440) % 1440;
  return { minutes, isOvernight: endTotal < startTotal };
}

export function formatEnglishDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(new Date(`${dateStr}T00:00:00Z`));
  } catch {
    return dateStr;
  }
}

export function buildPmWhatsappText(params: {
  pm_date: string;
  unit_type: 'Eskalator' | 'Elevator';
  unit_name: string;
  vendor_name?: string | null;
  area?: string | null;
  pm_type: string;
  start_time: string;
  end_time: string;
  pic_gi_1: string;
  pic_gi_2?: string | null;
  vendor_technicians: string[];
  checklist_items: string[];
  activities: PmActivityRecord[];
  finding_status: PmFindingStatus | '';
  findings: PmFindingRecord[];
  outstanding?: string | null;
  note?: string | null;
}): string {
  const bullet = (xs: string[], empty = 'Not yet filled') =>
    (xs.length > 0 ? xs : [empty]).map((x) => `• ${x}`).join('\n');
  const section = (title: string, xs: string[], empty?: string) =>
    `*${title}:*\n${bullet(xs, empty)}`;
  const splitLines = (s?: string | null) =>
    (s || '')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);

  const unitPrefix = params.unit_type === 'Elevator' ? 'ELV' : 'ESC';
  const vendorShort = getVendorShortLabel(params.vendor_name);
  const areaText = derivePmArea(params.unit_name, params.area);
  const { minutes, isOvernight } = computePmDuration(params.start_time, params.end_time);

  const nonReplacementLines = params.activities.flatMap((r) =>
    r.activities
      .filter((a) => !isReplacementAction(a))
      .map(
        (a) =>
          `${a} - ${r.component_name}${
            r.locations.length ? ` (${r.locations.join(' & ')})` : ''
          }`
      )
  );
  const activityLines = [...params.checklist_items, ...nonReplacementLines];

  const partLines = params.activities
    .filter((r) => r.is_replacement || r.activities.some(isReplacementAction))
    .map((r) =>
      [
        r.component_name,
        r.locations.join(' & '),
        r.quantity ? `${r.quantity} ${r.uom || 'pcs'}` : ''
      ]
        .filter(Boolean)
        .join(' - ')
    );

  const findingLines =
    params.finding_status === 'yes'
      ? params.findings
          .filter((f) => f.component_name || f.issue_condition)
          .map((f) =>
            [
              f.issue_condition,
              f.component_name,
              f.location && f.location !== 'Unspecified' && f.location !== 'Tidak spesifik'
                ? f.location
                : ''
            ]
              .filter(Boolean)
              .join(' ')
          )
      : [];

  const findingEmpty =
    params.finding_status === 'none'
      ? 'N/A'
      : params.finding_status === 'unknown'
      ? 'Not yet known'
      : 'Not yet filled';

  const giList = Array.from(
    new Set([params.pic_gi_1, params.pic_gi_2].map((s) => (s || '').trim()).filter(Boolean))
  );

  const durationText =
    minutes === null
      ? '-'
      : `${params.start_time}-${params.end_time} WIB (${minutes} min${
          isOvernight ? ', overnight' : ''
        })`;

  return [
    formatEnglishDate(params.pm_date),
    `*Preventive Maintenance ${unitPrefix}: ${params.unit_name || '-'}*`,
    `Type: ${params.pm_type || '-'}`,
    `Area: ${areaText}`,
    '',
    section('PM Activities', activityLines),
    '',
    section('Daily Checklist / PM Findings', findingLines, findingEmpty),
    '',
    section('Part Replacements', partLines, 'N/A'),
    '',
    section('Outstanding', splitLines(params.outstanding), '-'),
    '',
    section(`${vendorShort} Technicians`, params.vendor_technicians),
    '',
    section('Grand Indonesia Technicians', giList),
    '',
    `*Work Duration:*\n${durationText}`,
    '',
    section('Note', splitLines(params.note), '-')
  ].join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
