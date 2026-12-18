import { AppModule } from '../types/index.js';
import { AppSkin } from './skinTheme.js';

export type CommandCategory = 'Navigasi' | 'Aksi Cepat' | 'Bangboo Squad';

export interface CommandPaletteItem {
  id: string;
  label: string;
  subtitle: string;
  category: CommandCategory;
  keywords: string[];
  shortcut?: string;
  badge?: string;
  targetModule?: AppModule;
  targetView?: string;
  actionId?:
    | 'switch-skin'
    | 'toggle-theme'
    | 'refresh'
    | 'open-inbox'
    | 'open-handover'
    | 'open-export'
    | 'bangboo-rally'
    | 'bangboo-boost'
    | 'bangboo-snack';
}

export function buildCommandItems(
  role: string | undefined,
  isDark: boolean,
  skin: AppSkin = 'professional'
): CommandPaletteItem[] {
  const isAdmin = role === 'Admin';
  const isCoordinator = role === 'Coordinator';
  const isVendor = role === 'Vendor';
  const isPrivileged = isAdmin || isCoordinator;

  const navItems: CommandPaletteItem[] = [
    {
      id: 'nav-cc-dashboard',
      label: 'Call Center Dashboard',
      subtitle: 'Ringkasan laporan, tren harian & aging tiket',
      category: 'Navigasi',
      keywords: ['dashboard', 'call center', 'home', 'beranda', 'ringkasan'],
      badge: 'CC',
      targetModule: 'call-center',
      targetView: 'dashboard'
    },
    {
      id: 'nav-cc-open',
      label: 'Open Status Tickets',
      subtitle: 'Daftar tiket gangguan yang masih OPEN',
      category: 'Navigasi',
      keywords: ['open', 'tiket', 'aktif', 'gangguan', 'call center'],
      badge: 'CC',
      targetModule: 'call-center',
      targetView: 'open-status'
    },
    {
      id: 'nav-cc-close',
      label: 'Close Status Tickets',
      subtitle: 'Laporan tiket yang sudah ditutup & approval',
      category: 'Navigasi',
      keywords: ['close', 'selesai', 'approval', 'call center'],
      badge: 'CC',
      targetModule: 'call-center',
      targetView: 'close-status'
    },
    {
      id: 'nav-cc-all',
      label: 'All Call Center Reports',
      subtitle: 'Seluruh arsip tiket Call Center',
      category: 'Navigasi',
      keywords: ['all', 'semua', 'arsip', 'riwayat', 'tiket'],
      badge: 'CC',
      targetModule: 'call-center',
      targetView: 'all-reports'
    },
    {
      id: 'nav-part-dashboard',
      label: 'Part Replacement Dashboard',
      subtitle: 'Analitik penggantian spare part & top komponen',
      category: 'Navigasi',
      keywords: ['part', 'spare part', 'komponen', 'penggantian'],
      badge: 'PART',
      targetModule: 'part-replacement',
      targetView: 'part-dashboard'
    },
    {
      id: 'nav-part-all',
      label: 'All Part Reports',
      subtitle: 'Daftar lengkap laporan penggantian part',
      category: 'Navigasi',
      keywords: ['part', 'laporan', 'daftar', 'sparepart'],
      badge: 'PART',
      targetModule: 'part-replacement',
      targetView: 'part-all'
    },
    {
      id: 'nav-cat-dashboard',
      label: 'Breakdown & Category Dashboard',
      subtitle: 'Overview kategori masalah & fokus breakdown',
      category: 'Navigasi',
      keywords: ['breakdown', 'kategori', 'category', 'kerusakan'],
      badge: 'BRK',
      targetModule: 'report-category',
      targetView: 'cat-dashboard'
    },
    {
      id: 'nav-cat-breakdown',
      label: 'Breakdown Focus',
      subtitle: 'Daftar prioritas unit breakdown',
      category: 'Navigasi',
      keywords: ['breakdown', 'darurat', 'focus', 'henti'],
      badge: 'BRK',
      targetModule: 'report-category',
      targetView: 'cat-breakdown'
    },
    {
      id: 'nav-cat-calendar',
      label: 'Breakdown Calendar (HDD Grid)',
      subtitle: 'Kalender taktis riwayat breakdown harian',
      category: 'Navigasi',
      keywords: ['kalender', 'calendar', 'breakdown', 'tanggal', 'hdd'],
      badge: 'BRK',
      targetModule: 'report-category',
      targetView: 'cat-calendar'
    },
    {
      id: 'nav-pm-dashboard',
      label: 'Maintenance PM Dashboard',
      subtitle: 'Target bulanan & capaian Preventive Maintenance',
      category: 'Navigasi',
      keywords: ['pm', 'maintenance', 'preventive', 'perawatan', 'target'],
      badge: 'PM',
      targetModule: 'preventive-maintenance',
      targetView: 'pm-dashboard'
    },
    {
      id: 'nav-pm-schedule',
      label: 'PM Schedule & Compliance',
      subtitle: 'Jadwal PM taktis seluruh unit elevator & eskalator',
      category: 'Navigasi',
      keywords: ['jadwal', 'schedule', 'pm', 'maintenance', 'compliance'],
      badge: 'PM',
      targetModule: 'preventive-maintenance',
      targetView: 'pm-schedule'
    },
    {
      id: 'nav-pm-all',
      label: 'All PM Reports',
      subtitle: 'Seluruh laporan Preventive Maintenance',
      category: 'Navigasi',
      keywords: ['pm', 'reports', 'laporan', 'maintenance'],
      badge: 'PM',
      targetModule: 'preventive-maintenance',
      targetView: 'pm-all'
    },
    {
      id: 'nav-kpi-overview',
      label: 'Vendor KPI Overview',
      subtitle: 'Kepatuhan kontrak, scorecard & estimasi penalti',
      category: 'Navigasi',
      keywords: ['kpi', 'vendor', 'sla', 'scorecard', 'penalti'],
      badge: 'KPI',
      targetModule: 'vendor-kpi',
      targetView: 'vendor-kpi-overview'
    }
  ];

  if (!isVendor) {
    navItems.splice(
      1,
      0,
      {
        id: 'nav-cc-create',
        label: 'Buat Laporan Call Center Baru',
        subtitle: 'Input tiket gangguan unit baru',
        category: 'Navigasi',
        keywords: ['create', 'buat', 'baru', 'tiket', 'input', 'laporan'],
        badge: 'NEW',
        targetModule: 'call-center',
        targetView: 'create-ticket'
      }
    );
    navItems.push(
      {
        id: 'nav-part-create',
        label: 'Buat Laporan Part Replacement',
        subtitle: 'Catat penggantian komponen baru',
        category: 'Navigasi',
        keywords: ['create', 'buat', 'part', 'spare part', 'baru'],
        badge: 'NEW',
        targetModule: 'part-replacement',
        targetView: 'part-create'
      },
      {
        id: 'nav-pm-create',
        label: 'Buat Laporan Maintenance PM',
        subtitle: 'Submit laporan Preventive Maintenance baru',
        category: 'Navigasi',
        keywords: ['create', 'buat', 'pm', 'maintenance', 'baru'],
        badge: 'NEW',
        targetModule: 'preventive-maintenance',
        targetView: 'pm-create'
      }
    );
  }

  if (isPrivileged) {
    navItems.push({
      id: 'nav-master-data',
      label: 'Master Data & Assets',
      subtitle: 'Kelola daftar unit, vendor & area gedung',
      category: 'Navigasi',
      keywords: ['master', 'data', 'unit', 'aset', 'vendor', 'admin'],
      badge: 'ADM',
      targetView: 'master-data'
    });
  }

  if (isAdmin) {
    navItems.push(
      {
        id: 'nav-users',
        label: 'User Management & Permissions',
        subtitle: 'Kelola akun pengguna & hak akses role',
        category: 'Navigasi',
        keywords: ['user', 'pengguna', 'role', 'akses', 'admin'],
        badge: 'ADM',
        targetView: 'user-management'
      },
      {
        id: 'nav-audit',
        label: 'Audit Trail & Activity Logs',
        subtitle: 'Pantau riwayat aktivitas sistem',
        category: 'Navigasi',
        keywords: ['audit', 'log', 'riwayat', 'aktivitas'],
        badge: 'ADM',
        targetView: 'audit-logs'
      }
    );
  }

  const isZzz = skin === 'zzz';

  const quickActions: CommandPaletteItem[] = [
    {
      id: 'act-switch-skin',
      label: isZzz ? 'Ganti ke Skin Profesional' : 'Ganti ke Skin ZZZ',
      subtitle: isZzz
        ? 'Kembali ke tampilan Corporate Modern & Bersih (Default)'
        : 'Aktifkan tampilan aksi Zenless Zone Zero + Bangboo Squad',
      category: 'Aksi Cepat',
      keywords: isZzz
        ? ['skin', 'profesional', 'professional', 'corporate', 'bersih', 'tampilan', 'ganti']
        : ['skin', 'zzz', 'tema', 'tampilan', 'ganti', 'arcade', 'animasi', 'bangboo'],
      badge: 'SKIN',
      actionId: 'switch-skin'
    },
    {
      id: 'act-toggle-theme',
      label: isZzz
        ? isDark
          ? 'Ganti ke ZZZ Light Mode'
          : 'Ganti ke ZZZ Dark Mode'
        : isDark
        ? 'Ganti ke Light Mode'
        : 'Ganti ke Dark Mode',
      subtitle: 'Ubah tema terang/gelap secara instan',
      category: 'Aksi Cepat',
      keywords: ['tema', 'theme', 'dark', 'light', 'terang', 'gelap', 'mode'],
      badge: 'UI',
      actionId: 'toggle-theme'
    },
    {
      id: 'act-refresh',
      label: 'Refresh Data Operasional',
      subtitle: 'Muat ulang statistik & daftar laporan terbaru',
      category: 'Aksi Cepat',
      keywords: ['refresh', 'reload', 'muat ulang', 'sync', 'perbarui'],
      badge: 'SYNC',
      actionId: 'refresh'
    },
    {
      id: 'act-inbox',
      label: 'Buka Report Summary Inbox',
      subtitle: 'Lihat ringkasan tiket & antrean approval',
      category: 'Aksi Cepat',
      keywords: ['inbox', 'notifikasi', 'ringkasan', 'approval'],
      badge: 'INBX',
      actionId: 'open-inbox'
    },
    {
      id: 'act-handover',
      label: 'Generate Teks Hand Over',
      subtitle: 'Salin format laporan serah terima shift',
      category: 'Aksi Cepat',
      keywords: ['handover', 'hand over', 'shift', 'salin', 'whatsapp', 'copy'],
      badge: 'COPY',
      actionId: 'open-handover'
    },
    {
      id: 'act-export',
      label: 'Export Data ke Excel',
      subtitle: 'Unduh laporan modul aktif ke format Excel',
      category: 'Aksi Cepat',
      keywords: ['export', 'excel', 'xlsx', 'download', 'unduh'],
      badge: 'XLSX',
      actionId: 'open-export'
    }
  ];

  const bangbooActions: CommandPaletteItem[] = [
    {
      id: 'bb-rally',
      label: 'Bangboo Squad: RALLY!',
      subtitle: 'Panggil Eous, Safety & Amillion melompat serempak + confetti',
      category: 'Bangboo Squad',
      keywords: ['bangboo', 'rally', 'eous', 'safety', 'amillion', 'pesta', 'confetti'],
      badge: 'PLAY',
      actionId: 'bangboo-rally'
    },
    {
      id: 'bb-boost',
      label: 'Bangboo Squad: TURBO BOOST',
      subtitle: 'Aktifkan mode patroli sprint cepat di Bangboo Bay',
      category: 'Bangboo Squad',
      keywords: ['bangboo', 'boost', 'turbo', 'sprint', 'cepat'],
      badge: 'PLAY',
      actionId: 'bangboo-boost'
    },
    {
      id: 'bb-snack',
      label: 'Bangboo Squad: LEMPAR SNACK',
      subtitle: 'Jatuhkan baterai energi untuk dikejar para Bangboo',
      category: 'Bangboo Squad',
      keywords: ['bangboo', 'snack', 'makan', 'baterai', 'main'],
      badge: 'PLAY',
      actionId: 'bangboo-snack'
    }
  ];

  return isZzz ? [...navItems, ...quickActions, ...bangbooActions] : [...navItems, ...quickActions];
}

export function filterCommandItems(
  items: CommandPaletteItem[],
  query: string
): CommandPaletteItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: CommandPaletteItem; score: number }> = [];

  for (const item of items) {
    const labelLow = item.label.toLowerCase();
    const subLow = item.subtitle.toLowerCase();
    const catLow = item.category.toLowerCase();
    const kwJoined = item.keywords.join(' ').toLowerCase();
    const haystack = `${labelLow} ${subLow} ${catLow} ${kwJoined}`;

    if (!tokens.every((t) => haystack.includes(t))) {
      continue;
    }

    let score = 0;
    if (labelLow.startsWith(q)) score += 100;
    else if (labelLow.includes(q)) score += 60;
    if (kwJoined.includes(q)) score += 35;
    if (subLow.includes(q)) score += 20;
    if (catLow.includes(q)) score += 10;

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
}
