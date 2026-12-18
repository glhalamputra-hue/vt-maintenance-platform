import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Layers,
  Calendar,
  ArrowUpRight,
  PlusCircle,
  Clock,
  MapPin,
  TrendingUp,
  History,
  FileSpreadsheet,
  Database,
  Search,
  ExternalLink,
  FileText,
  Loader2,
  X,
  Wrench,
  Copy,
  Check
} from 'lucide-react';
import { DashboardSummary, Ticket } from '../types/index.js';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { formatVendorName, formatDate, formatDateTime } from '../utils/format.js';
import { notifySaveSuccess, playUiSound } from '../utils/soundEffects.js';
import { DailyReportsChart } from '../components/dashboard/DailyReportsChart.js';
import { ReportsByVendorPanel, SelectedVendorInfo } from '../components/dashboard/ReportsByVendorPanel.js';
import { StatusBadge } from '../components/common/Badge.js';
import { Modal } from '../components/common/Modal.js';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedNumber, InteractiveSpotlightCard, SPRING_BOUNCY, SPRING_SNAPPY } from '../components/common/PlayfulMotion.js';
import {
  ZzzFolderPanel,
  ZzzTacticalCard,
  ZzzEnergyBar,
  ZzzHazardBar,
  ZzzSticker
} from '../components/common/ZzzChrome.js';

interface DashboardPageProps {
  onNavigateToOpen: () => void;
  onNavigateToClose: () => void;
  onNavigateToAll: () => void;
  onNavigateToCreate: () => void;
  onSelectTicket?: (id: number) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigateToOpen,
  onNavigateToClose,
  onNavigateToAll,
  onNavigateToCreate,
  onSelectTicket
}) => {
  const { user } = useAuth();
  const { isProfessional } = useTheme();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedVendorForChart, setSelectedVendorForChart] = useState<string>('all');
  const [selectedVendorForUnits, setSelectedVendorForUnits] = useState<string>('all');
  const [copiedUnitName, setCopiedUnitName] = useState<string | null>(null);

  const handleQuickCopyUnit = (e: React.MouseEvent, unitName: string) => {
    e.stopPropagation();
    playUiSound('copy');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(unitName).catch(() => {});
    }
    setCopiedUnitName(unitName);
    notifySaveSuccess(`Nama unit "${unitName}" disalin!`, 'edit');
    window.setTimeout(() => {
      setCopiedUnitName((prev) => (prev === unitName ? null : prev));
    }, 1400);
  };

  // Top 10 Unit Click Popup Modal
  const [selectedUnitForModal, setSelectedUnitForModal] = useState<any | null>(null);
  const [unitTickets, setUnitTickets] = useState<Ticket[]>([]);
  const [loadingUnitTickets, setLoadingUnitTickets] = useState(false);
  const [unitModalSearch, setUnitModalSearch] = useState('');
  const [unitModalStatusFilter, setUnitModalStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSE'>('ALL');
  const [unitModalTab, setUnitModalTab] = useState<'table' | 'timeline'>('table');

  // Reports by Vendor Click Popup Modal
  const [selectedVendorForModal, setSelectedVendorForModal] = useState<SelectedVendorInfo | null>(null);
  const [vendorTickets, setVendorTickets] = useState<Ticket[]>([]);
  const [loadingVendorTickets, setLoadingVendorTickets] = useState(false);
  const [vendorModalSearch, setVendorModalSearch] = useState('');
  const [vendorModalStatusFilter, setVendorModalStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSE'>('ALL');
  const [vendorModalUnitTypeFilter, setVendorModalUnitTypeFilter] = useState<'ALL' | 'Elevator' | 'Eskalator'>('ALL');

  // Reports by Area Click Popup Modal
  const [selectedAreaForModal, setSelectedAreaForModal] = useState<string | null>(null);
  const [areaTickets, setAreaTickets] = useState<Ticket[]>([]);
  const [loadingAreaTickets, setLoadingAreaTickets] = useState(false);
  const [areaModalSearch, setAreaModalSearch] = useState('');
  const [areaModalStatusFilter, setAreaModalStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSE'>('ALL');

  // Open Ticket Aging Click Popup Modal
  const [selectedAgingForModal, setSelectedAgingForModal] = useState<'ALL' | 'under24h' | '1to3d' | 'over3d' | null>(null);
  const [agingTickets, setAgingTickets] = useState<Ticket[]>([]);
  const [loadingAgingTickets, setLoadingAgingTickets] = useState(false);
  const [agingModalSearch, setAgingModalSearch] = useState('');
  const [agingModalTierFilter, setAgingModalTierFilter] = useState<'ALL' | 'under24h' | '1to3d' | 'over3d'>('ALL');

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      query.append('period', period);
      if (period === 'custom') {
        if (startDate) query.append('start_date', startDate);
        if (endDate) query.append('end_date', endDate);
      }
      const res = await apiRequest<{ success: boolean; data: DashboardSummary }>(`/dashboard/summary?${query.toString()}`);
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [period]);

  const [isSeeding, setIsSeeding] = useState(false);

  const handleApplyCustomDate = (e: React.FormEvent) => {
    e.preventDefault();
    fetchDashboard();
  };

  const [seedError, setSeedError] = useState<string | null>(null);
  const [seedSuccess, setSeedSuccess] = useState<string | null>(null);

  const handleSeedData = async () => {
    setIsSeeding(true);
    setSeedError(null);
    setSeedSuccess(null);
    try {
      const res = await apiRequest<{ success: boolean; message: string; counts?: any }>('/seed', { method: 'POST' });
      if (res.success) {
        setSeedSuccess(`Success! Loaded ${res.counts?.tickets || 142} tickets and ${res.counts?.units || 180} units.`);
        await fetchDashboard();
      } else {
        setSeedError(res.message || 'Failed to populate data.');
      }
    } catch (err: any) {
      console.error('Seed error:', err);
      setSeedError(err?.message || 'Failed to connect to server.');
    } finally {
      setIsSeeding(false);
    }
  };

  // Vendor options dynamically derived from master data
  const vendorOptions = useMemo(() => {
    if (!data?.vendors || data.vendors.length === 0) {
      if (data?.vendorSummary && data.vendorSummary.length > 0) {
        const sortedSummary = [...data.vendorSummary].sort((a, b) => {
          const getPriority = (vName: string) => {
            const upper = (vName || '').toUpperCase();
            if (upper.includes('VERTEX')) return 1;
            if (upper.includes('APEX')) return 2;
            if (upper.includes('KINETIX')) return 3;
            return 4;
          };
          return getPriority(a.vendor_name) - getPriority(b.vendor_name);
        });
        return sortedSummary.map((vs) => ({
          value: String(vs.vendor_id),
          label: `${formatVendorName(vs.vendor_name)} (${vs.unit_type === 'Eskalator' ? 'Escalator' : vs.unit_type})`
        }));
      }
      return [];
    }

    // Sort vendors so Vertex comes first, followed by ApexLift, then Kinetix
    const sortedVendors = [...data.vendors].sort((a, b) => {
      const getPriority = (vName: string) => {
        const upper = (vName || '').toUpperCase();
        if (upper.includes('VERTEX')) return 1;
        if (upper.includes('APEX')) return 2;
        if (upper.includes('KINETIX')) return 3;
        return 4;
      };
      const pDiff = getPriority(a.name) - getPriority(b.name);
      if (pDiff !== 0) return pDiff;
      return a.id - b.id;
    });

    const nameCounts: Record<string, number> = {};
    data.vendors.forEach((v) => {
      const base = v.name.toUpperCase().includes('KINETIX') ? 'Kinetix' : v.name;
      nameCounts[base] = (nameCounts[base] || 0) + 1;
    });

    const nonKinetixOptions: Array<{ value: string; label: string }> = [];
    const kinetixIndividualOptions: Array<{ value: string; label: string }> = [];

    sortedVendors.forEach((v) => {
      const isKinetix = v.name.toUpperCase().includes('KINETIX');
      const normalizedUnitType = v.unit_type === 'Eskalator' ? 'Escalator' : v.unit_type;
      const opt = {
        value: String(v.id),
        label: `${formatVendorName(v.name)} (${normalizedUnitType})`
      };
      if (isKinetix) {
        kinetixIndividualOptions.push(opt);
      } else {
        nonKinetixOptions.push(opt);
      }
    });

    const kinetixGroupOptions: Array<{ value: string; label: string }> = [];
    Object.keys(nameCounts).forEach((vName) => {
      if (nameCounts[vName] > 1) {
        kinetixGroupOptions.push({
          value: `group:${vName}`,
          label: `${formatVendorName(vName)} (All Unit)`
        });
      }
    });

    return [...nonKinetixOptions, ...kinetixGroupOptions, ...kinetixIndividualOptions];
  }, [data?.vendors, data?.vendorSummary]);

  // Compute 1-line daily trend data based on selection:
  // - "all": combined total across all vendors (1 single line)
  // - specific vendor: daily total for that vendor (1 single line)
  const chartTrendData = useMemo(() => {
    if (!data?.trend || data.trend.length === 0) return [];

    if (selectedVendorForChart === 'all') {
      return data.trend;
    }

    const allDates = data.trend.map((t) => t.date);
    const vendorTrend = data.vendorTrend || [];

    return allDates.map((dateStr) => {
      let matchingRows = [];
      if (selectedVendorForChart.startsWith('group:')) {
        const targetName = selectedVendorForChart.replace('group:', '').toLowerCase();
        matchingRows = vendorTrend.filter(
          (vt) => vt.date === dateStr && (vt.vendor_name || '').toLowerCase() === targetName
        );
      } else {
        const targetVendorId = parseInt(selectedVendorForChart, 10);
        matchingRows = vendorTrend.filter(
          (vt) => vt.date === dateStr && vt.vendor_id === targetVendorId
        );
      }

      const total = matchingRows.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
      const open_count = matchingRows.reduce((sum, r) => sum + (Number(r.open_count) || 0), 0);
      const close_count = matchingRows.reduce((sum, r) => sum + (Number(r.close_count) || 0), 0);

      return {
        date: dateStr,
        total,
        open_count,
        close_count
      };
    });
  }, [data?.trend, data?.vendorTrend, selectedVendorForChart]);

  const selectedVendorLabel = useMemo(() => {
    if (selectedVendorForChart === 'all') return 'All Vendor';
    const found = vendorOptions.find((opt) => opt.value === selectedVendorForChart);
    return found ? found.label : 'Selected Vendor';
  }, [selectedVendorForChart, vendorOptions]);

  const selectedUnitsVendorLabel = useMemo(() => {
    if (selectedVendorForUnits === 'all') return 'All Vendor';
    const found = vendorOptions.find((opt) => opt.value === selectedVendorForUnits);
    return found ? found.label : 'Selected Vendor';
  }, [selectedVendorForUnits, vendorOptions]);

  const top10Units = useMemo(() => {
    if (!data?.unitSummary) return [];

    let filtered = data.unitSummary;
    if (selectedVendorForUnits !== 'all') {
      if (selectedVendorForUnits.startsWith('group:')) {
        const targetGroup = selectedVendorForUnits.replace('group:', '').toLowerCase();
        filtered = filtered.filter(
          (u) => (u.vendor_name || '').toLowerCase() === targetGroup
        );
      } else {
        const targetVendorId = parseInt(selectedVendorForUnits, 10);
        filtered = filtered.filter(
          (u) => u.vendor_id === targetVendorId
        );
      }
    }

    return filtered.slice(0, 10);
  }, [data?.unitSummary, selectedVendorForUnits]);

  useEffect(() => {
    if (!selectedUnitForModal) {
      setUnitTickets([]);
      setUnitModalSearch('');
      setUnitModalStatusFilter('ALL');
      setUnitModalTab('table');
      return;
    }

    setLoadingUnitTickets(true);
    let url = `/tickets?unit_id=${selectedUnitForModal.unit_id}&limit=100`;
    if (period === 'custom') {
      if (startDate) url += `&start_date=${startDate}`;
      if (endDate) url += `&end_date=${endDate}`;
    } else if (period === 'today' || period === 'week' || period === 'this_month' || period === 'month') {
      url += `&period=${period}`;
    }

    apiRequest<{ success: boolean; data: Ticket[] }>(url)
      .then((res) => {
        if (res.success && res.data) {
          setUnitTickets(res.data);
        }
      })
      .catch((err) => {
        console.error('Failed to load tickets for unit:', err);
      })
      .finally(() => {
        setLoadingUnitTickets(false);
      });
  }, [selectedUnitForModal, period, startDate, endDate]);

  const filteredUnitTickets = useMemo(() => {
    return unitTickets.filter((t) => {
      if (unitModalStatusFilter !== 'ALL' && t.status !== unitModalStatusFilter) {
        return false;
      }
      if (unitModalSearch.trim()) {
        const q = unitModalSearch.toLowerCase().trim();
        const num = (t.ticket_number || '').toLowerCase();
        const finding = (t.finding_category || t.problem_detail_text || '').toLowerCase();
        const rep = (t.reporter_name || '').toLowerCase();
        const comp = (t.component || '').toLowerCase();
        const code = (t.error_code || '').toLowerCase();
        if (!num.includes(q) && !finding.includes(q) && !rep.includes(q) && !comp.includes(q) && !code.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [unitTickets, unitModalStatusFilter, unitModalSearch]);

  const unitMaintenanceSummary = useMemo(() => {
    if (!unitTickets || unitTickets.length === 0) return null;
    const total = unitTickets.length;
    const open = unitTickets.filter((t) => t.status === 'OPEN').length;
    const close = unitTickets.filter((t) => t.status === 'CLOSE').length;

    // Find latest recorded Last PM date
    const ticketWithPm = unitTickets.find((t) => t.last_pm_date && t.last_pm_date.trim());
    const lastPmDate = ticketWithPm?.last_pm_date ? formatDate(ticketWithPm.last_pm_date) : 'No PM Data Yet';

    // Top finding
    const findingMap = new Map<string, number>();
    unitTickets.forEach((t) => {
      const name = (t.finding_category || t.problem_detail_text || '').trim();
      if (name) {
        findingMap.set(name, (findingMap.get(name) || 0) + 1);
      }
    });
    let topFinding = '-';
    let topFindingCount = 0;
    findingMap.forEach((count, name) => {
      if (count > topFindingCount) {
        topFinding = name;
        topFindingCount = count;
      }
    });

    // Replaced components
    const componentMap = new Map<string, number>();
    unitTickets.forEach((t) => {
      if (t.component && t.component.trim() && t.component.trim() !== 'N/A') {
        const parts = t.component.split(',').map((p) => p.trim()).filter(Boolean);
        parts.forEach((p) => {
          componentMap.set(p, (componentMap.get(p) || 0) + 1);
        });
      }
    });
    const componentsList = Array.from(componentMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => `${name} (${count}x)`);

    const entrapmentCount = unitTickets.filter((t) => t.is_entrapment === 1).length;

    return {
      total,
      open,
      close,
      lastPmDate,
      topFinding,
      topFindingCount,
      componentsList,
      entrapmentCount
    };
  }, [unitTickets]);

  // Fetch tickets for Selected Vendor in Reports by Vendor Popup Modal
  useEffect(() => {
    if (!selectedVendorForModal) {
      setVendorTickets([]);
      setVendorModalSearch('');
      setVendorModalStatusFilter('ALL');
      setVendorModalUnitTypeFilter('ALL');
      return;
    }

    setLoadingVendorTickets(true);
    let url = `/tickets?vendor_group=${selectedVendorForModal.key}&limit=200`;
    if (selectedVendorForModal.vendorIds && selectedVendorForModal.vendorIds.length > 0) {
      url += `&vendor_id=${selectedVendorForModal.vendorIds.join(',')}`;
    }
    if (period === 'custom') {
      if (startDate) url += `&start_date=${startDate}`;
      if (endDate) url += `&end_date=${endDate}`;
    } else if (period === 'today' || period === 'week' || period === 'this_month' || period === 'month') {
      url += `&period=${period}`;
    }

    apiRequest<{ success: boolean; data: Ticket[] }>(url)
      .then((res) => {
        if (res.success && res.data) {
          setVendorTickets(res.data);
        }
      })
      .catch((err) => {
        console.error('Failed to load tickets for vendor:', err);
      })
      .finally(() => {
        setLoadingVendorTickets(false);
      });
  }, [selectedVendorForModal, period, startDate, endDate]);

  const filteredVendorTickets = useMemo(() => {
    return vendorTickets.filter((t) => {
      if (vendorModalStatusFilter !== 'ALL' && t.status !== vendorModalStatusFilter) {
        return false;
      }
      if (vendorModalUnitTypeFilter !== 'ALL') {
        const uType = (t.unit_type || '').toLowerCase();
        if (vendorModalUnitTypeFilter === 'Elevator' && !uType.includes('elevator')) return false;
        if (vendorModalUnitTypeFilter === 'Eskalator' && !uType.includes('eskalator') && !uType.includes('escalator')) return false;
      }
      if (vendorModalSearch.trim()) {
        const q = vendorModalSearch.toLowerCase().trim();
        const num = (t.ticket_number || '').toLowerCase();
        const unitName = (t.unit_name || '').toLowerCase();
        const area = (t.unit_area || '').toLowerCase();
        const finding = (t.finding_category || t.problem_detail_text || '').toLowerCase();
        const rep = (t.reporter_name || '').toLowerCase();
        const comp = (t.component || '').toLowerCase();
        const code = (t.error_code || '').toLowerCase();
        if (
          !num.includes(q) &&
          !unitName.includes(q) &&
          !area.includes(q) &&
          !finding.includes(q) &&
          !rep.includes(q) &&
          !comp.includes(q) &&
          !code.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [vendorTickets, vendorModalStatusFilter, vendorModalUnitTypeFilter, vendorModalSearch]);

  // Fetch tickets for Selected Area in Reports by Area Popup Modal
  useEffect(() => {
    if (!selectedAreaForModal) {
      setAreaTickets([]);
      setAreaModalSearch('');
      setAreaModalStatusFilter('ALL');
      return;
    }

    setLoadingAreaTickets(true);
    let url = `/tickets?area=${encodeURIComponent(selectedAreaForModal)}&limit=200`;
    if (period === 'custom') {
      if (startDate) url += `&start_date=${startDate}`;
      if (endDate) url += `&end_date=${endDate}`;
    } else if (period === 'today' || period === 'week' || period === 'this_month' || period === 'month') {
      url += `&period=${period}`;
    }

    apiRequest<{ success: boolean; data: Ticket[] }>(url)
      .then((res) => {
        if (res.success && res.data) {
          setAreaTickets(res.data);
        }
      })
      .catch((err) => {
        console.error('Failed to load tickets for area:', err);
      })
      .finally(() => {
        setLoadingAreaTickets(false);
      });
  }, [selectedAreaForModal, period, startDate, endDate]);

  const filteredAreaTickets = useMemo(() => {
    return areaTickets.filter((t) => {
      if (areaModalStatusFilter !== 'ALL' && t.status !== areaModalStatusFilter) {
        return false;
      }
      if (areaModalSearch.trim()) {
        const q = areaModalSearch.toLowerCase().trim();
        const num = (t.ticket_number || '').toLowerCase();
        const unitName = (t.unit_name || '').toLowerCase();
        const vendor = (t.vendor_name || '').toLowerCase();
        const finding = (t.finding_category || t.problem_detail_text || '').toLowerCase();
        const rep = (t.reporter_name || '').toLowerCase();
        const comp = (t.component || '').toLowerCase();
        const code = (t.error_code || '').toLowerCase();
        if (
          !num.includes(q) &&
          !unitName.includes(q) &&
          !vendor.includes(q) &&
          !finding.includes(q) &&
          !rep.includes(q) &&
          !comp.includes(q) &&
          !code.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [areaTickets, areaModalStatusFilter, areaModalSearch]);

  // Fetch tickets for Open Ticket Aging Popup Modal
  useEffect(() => {
    if (!selectedAgingForModal) {
      setAgingTickets([]);
      setAgingModalSearch('');
      setAgingModalTierFilter('ALL');
      return;
    }

    setAgingModalTierFilter(selectedAgingForModal);
    setLoadingAgingTickets(true);
    let url = `/tickets?status=OPEN&limit=200`;
    if (selectedAgingForModal !== 'ALL') {
      url += `&aging=${selectedAgingForModal}`;
    }

    apiRequest<{ success: boolean; data: Ticket[] }>(url)
      .then((res) => {
        if (res.success && res.data) {
          setAgingTickets(res.data);
        }
      })
      .catch((err) => {
        console.error('Failed to load tickets for aging:', err);
      })
      .finally(() => {
        setLoadingAgingTickets(false);
      });
  }, [selectedAgingForModal]);

  const handleAgingTierChange = (tier: 'ALL' | 'under24h' | '1to3d' | 'over3d') => {
    setAgingModalTierFilter(tier);
    setLoadingAgingTickets(true);
    let url = `/tickets?status=OPEN&limit=200`;
    if (tier !== 'ALL') {
      url += `&aging=${tier}`;
    }
    apiRequest<{ success: boolean; data: Ticket[] }>(url)
      .then((res) => {
        if (res.success && res.data) {
          setAgingTickets(res.data);
        }
      })
      .catch((err) => {
        console.error('Failed to load tickets for aging tier:', err);
      })
      .finally(() => {
        setLoadingAgingTickets(false);
      });
  };

  const filteredAgingTickets = useMemo(() => {
    return agingTickets.filter((t) => {
      if (agingModalSearch.trim()) {
        const q = agingModalSearch.toLowerCase().trim();
        const num = (t.ticket_number || '').toLowerCase();
        const unitName = (t.unit_name || '').toLowerCase();
        const vendor = (t.vendor_name || '').toLowerCase();
        const finding = (t.finding_category || t.problem_detail_text || '').toLowerCase();
        const rep = (t.reporter_name || '').toLowerCase();
        const comp = (t.component || '').toLowerCase();
        const code = (t.error_code || '').toLowerCase();
        if (
          !num.includes(q) &&
          !unitName.includes(q) &&
          !vendor.includes(q) &&
          !finding.includes(q) &&
          !rep.includes(q) &&
          !comp.includes(q) &&
          !code.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [agingTickets, agingModalSearch]);

  return (
    <div className="space-y-5">
      {/* Unified Top Filter Toolbar — Dual-Skin */}
      {isProfessional ? (
        <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] shadow-sm p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] mr-1">
                <Calendar className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>Period:</span>
              </span>
              {[
                { id: 'all', label: 'All Time' },
                { id: 'today', label: 'Today' },
                { id: 'week', label: '7 Days' },
                { id: 'this_month', label: 'This Month' },
                { id: 'custom', label: 'Custom' },
              ].map((tab) => (
                <motion.button
                  key={tab.id}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setPeriod(tab.id)}
                  className={`relative h-8 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    period === tab.id
                      ? 'text-white dark:text-[#042F2E]'
                      : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F0] dark:hover:bg-[#334155]'
                  }`}
                >
                  {period === tab.id && (
                    <motion.span
                      layoutId="vt-cc-period-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-[#0F766E] dark:bg-[#14B8A6] shadow-xs pointer-events-none"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </motion.button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {user?.role !== 'Vendor' && (
                <button
                  type="button"
                  onClick={onNavigateToCreate}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg text-white dark:text-[#042F2E] bg-[#0F766E] hover:bg-[#0D9488] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] shadow-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5 stroke-[2.25]" />
                  <span>Create Report</span>
                </button>
              )}
            </div>
          </div>

          <AnimatePresence>
            {period === 'custom' && (
              <motion.form
                key="vt-cc-custom-date-form"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={SPRING_SNAPPY}
                onSubmit={handleApplyCustomDate}
                className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden"
              >
                <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Range:</span>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-8 text-xs px-2.5 border border-[#CBD5E1] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0F766E] dark:focus:border-[#14B8A6] font-mono bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F8FAFC]"
                />
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">to</span>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-8 text-xs px-2.5 border border-[#CBD5E1] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0F766E] dark:focus:border-[#14B8A6] font-mono bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F8FAFC]"
                />
                <button
                  type="submit"
                  className="h-8 px-3.5 text-xs font-semibold rounded-lg text-white dark:text-[#042F2E] bg-[#0F766E] hover:bg-[#0D9488] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] transition-colors cursor-pointer"
                >
                  Apply
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="relative">
          <div
            aria-hidden="true"
            className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/85"
          />
          <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#2F2F3D]">
            <div className="zzz-chamfer-panel-inner relative bg-white dark:bg-[#16161B] p-3.5 sm:p-4 space-y-3 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 w-36 h-full zzz-halftone-corner opacity-40"
              />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ZzzHazardBar tone="volt" className="hidden sm:inline-block w-8 h-2.5 mr-1" />
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] tracking-wide mr-1 uppercase">
                    <Calendar className="w-3.5 h-3.5 text-[#FF5A1F] dark:text-[#D8FF00]" />
                    <span>Period:</span>
                  </span>
                  {[
                    { id: 'all', label: 'All Time' },
                    { id: 'today', label: 'Today' },
                    { id: 'week', label: '7 Days' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'custom', label: 'Custom' },
                  ].map((tab) => (
                    <motion.button
                      key={tab.id}
                      type="button"
                      data-zzz-custom-sound="true"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        if (period !== tab.id) playUiSound('tab');
                        setPeriod(tab.id);
                      }}
                      className={`relative h-8 px-3 text-xs font-display font-extrabold zzz-chamfer-sm transition-colors cursor-pointer ${
                        period === tab.id
                          ? 'text-[#0E0E11] zzz-ink-on-volt'
                          : 'bg-[#EAEAE2] dark:bg-[#1E1E28] text-[#0E0E11] dark:text-[#D4D4DC] hover:bg-[#D8FF00]/20 hover:text-[#0E0E11] dark:hover:text-[#D8FF00]'
                      }`}
                    >
                      {period === tab.id && (
                        <motion.span
                          layoutId="vt-cc-period-pill"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 zzz-arcade-btn bg-[#D8FF00] pointer-events-none"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </motion.button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 zzz-drop-shadow-sm">
                  {user?.role !== 'Vendor' && (
                    <button
                      type="button"
                      onClick={onNavigateToCreate}
                      className="zzz-arcade-btn zzz-ink-on-volt inline-flex items-center gap-1.5 h-9 px-4 text-xs font-display font-black uppercase tracking-wide text-[#0E0E11] bg-[#D8FF00] hover:bg-[#E5FF4D] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Create Report</span>
                    </button>
                  )}
                </div>
              </div>

              <AnimatePresence>
                {period === 'custom' && (
                  <motion.form
                    key="vt-cc-custom-date-form"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={SPRING_SNAPPY}
                    onSubmit={handleApplyCustomDate}
                    className="relative z-10 flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#D4D4CC] dark:border-[#2A2A35] overflow-hidden"
                  >
                    <span className="text-xs font-mono font-semibold text-[#52525E] dark:text-[#9A9AA8]">Range:</span>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="h-8 text-xs px-2.5 border-2 border-[#D4D4CC] dark:border-[#2D2D38] zzz-chamfer-sm focus:outline-none focus:border-[#D8FF00] font-mono bg-white dark:bg-[#0E0E11] text-[#0E0E11] dark:text-[#F4F4F6]"
                    />
                    <span className="text-xs text-[#52525E] dark:text-[#9A9AA8]">to</span>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="h-8 text-xs px-2.5 border-2 border-[#D4D4CC] dark:border-[#2D2D38] zzz-chamfer-sm focus:outline-none focus:border-[#D8FF00] font-mono bg-white dark:bg-[#0E0E11] text-[#0E0E11] dark:text-[#F4F4F6]"
                    />
                    <button
                      type="submit"
                      className="zzz-arcade-btn text-[#0E0E11] zzz-ink-on-volt h-8 px-3.5 text-xs font-display font-black uppercase bg-[#D8FF00] hover:bg-[#E5FF4D] cursor-pointer"
                    >
                      Apply
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}

      {/* Banner if database is newly connected and has 0 tickets */}
      {data && data.overall && data.overall.total_problem === 0 && (
        <div className="bg-[#1A1A22] border-2 border-[#D8FF00]/60 rounded-[10px] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[4px_4px_0px_#000000]">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[8px] bg-[#D8FF00] zzz-ink-on-volt border-2 border-[#0E0E11] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-display font-bold text-[#F4F4F6]">Database Connected (No Data Yet)</div>
              <div className="text-xs text-[#9A9AA8] mt-0.5">
                Click the button to populate 80 sample tickets, 60 elevator/escalator units, and Grand Indonesia demo data.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSeedData}
            disabled={isSeeding}
            className="zzz-press zzz-ink-on-volt w-full sm:w-auto px-5 py-2.5 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] text-xs font-display font-black rounded-[8px] border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] cursor-pointer shrink-0 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSeeding ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-[#0E0E11] border-t-transparent rounded-full animate-spin" />
                <span>Populating 80 Tickets &amp; 60 Units...</span>
              </>
            ) : (
              <>
                <PlusCircle className="w-4 h-4" />
                <span>Auto-Populate Sample Data</span>
              </>
            )}
          </button>
          {seedError && (
            <div className="w-full text-xs text-[#FB7185] bg-[#F43F5E]/15 p-2.5 rounded-[8px] border border-[#F43F5E]/40 mt-2">
              {seedError}
            </div>
          )}
          {seedSuccess && (
            <div className="w-full text-xs text-[#4ADE80] bg-[#22C55E]/15 p-2.5 rounded-[8px] border border-[#22C55E]/40 mt-2 font-medium">
              {seedSuccess}
            </div>
          )}
        </div>
      )}

      {/* 4 KPI Cards in One Row — Layered & Chamfered ZZZ Tactical Frames */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 pr-1 pb-1">
        {/* Card 1: Create Report (Volt Lime Focal Cartridge with Orange Comic Backing) */}
        <ZzzTacticalCard
          variant="volt"
          layered
          halftone
          diagonalCorner
          interactive
          role="button"
          tabIndex={0}
          onClick={onNavigateToCreate}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateToCreate();
            }
          }}
          className="h-[132px]"
          innerClassName="p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <div
              className={
                isProfessional
                  ? 'w-9 h-9 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-white transition-transform duration-150 group-hover:scale-105'
                  : 'zzz-volt-on-ink zzz-chamfer-sm w-8 h-8 bg-[#0E0E11] flex items-center justify-center text-[#D8FF00] transition-transform duration-150 group-hover:rotate-12 group-hover:scale-105'
              }
            >
              <PlusCircle className="w-4 h-4 stroke-[2.4]" />
            </div>
            <div className="flex items-center gap-1.5">
              {isProfessional ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/15 text-white border border-white/20">
                  New
                </span>
              ) : (
                <ZzzSticker label="NEW" tone="dark" tilt="right" className="!border-[#0E0E11] !shadow-none" />
              )}
              <ArrowUpRight
                className={`w-4 h-4 stroke-[2.5] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-150 ${
                  isProfessional ? 'text-white' : 'text-[#0E0E11]'
                }`}
              />
            </div>
          </div>
          <div>
            <div
              className={`font-display text-[19px] sm:text-[21px] tracking-tight leading-tight ${
                isProfessional ? 'font-bold text-white' : 'font-black text-[#0E0E11]'
              }`}
            >
              Create Report
            </div>
            <div
              className={`text-[12px] mt-0.5 ${
                isProfessional ? 'font-medium text-white/80' : 'font-mono font-bold text-[#0E0E11]/75'
              }`}
            >
              Vendor Call Center Ticket
            </div>
          </div>
        </ZzzTacticalCard>

        {/* Card 2: Total Reports */}
        <ZzzTacticalCard
          variant="default"
          layered
          brackets
          diagonalCorner
          interactive
          role="button"
          tabIndex={0}
          onClick={onNavigateToAll}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateToAll();
            }
          }}
          className="h-[132px]"
          innerClassName="p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <span
              className={
                isProfessional
                  ? 'text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]'
                  : 'text-[12px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] tracking-wide uppercase'
              }
            >
              Total Reports
            </span>
            <div
              className={
                isProfessional
                  ? 'w-9 h-9 rounded-lg bg-[#F0FDFA] dark:bg-[#14B8A6]/15 border border-[#CCFBF1] dark:border-[#14B8A6]/30 flex items-center justify-center text-[#0F766E] dark:text-[#2DD4BF] group-hover:bg-[#0F766E] group-hover:text-white transition-colors'
                  : 'w-8 h-8 zzz-chamfer-sm bg-[#F2F2ED] dark:bg-[#1E1E26] border border-[#D4D4CC] dark:border-[#2D2D38] flex items-center justify-center text-[#0E0E11] dark:text-[#D8FF00] group-hover:bg-[#D8FF00] group-hover:text-[#0E0E11] transition-colors'
              }
            >
              <Layers className="w-4 h-4 stroke-[2.2]" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div
              className={`text-[30px] font-display tabular-nums leading-none ${
                isProfessional
                  ? 'font-extrabold text-[#0F172A] dark:text-[#F8FAFC]'
                  : 'font-black text-[#0E0E11] dark:text-[#F4F4F6] font-mono'
              }`}
            >
              {loading ? '-' : <AnimatedNumber value={data?.overall.total_problem ?? 0} />}
            </div>
            <span
              className={
                isProfessional
                  ? 'text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] group-hover:text-[#0F766E] dark:group-hover:text-[#2DD4BF] transition-colors'
                  : 'text-[11px] font-mono text-[#52525E] dark:text-[#8E8E9E] group-hover:text-[#0E0E11] dark:group-hover:text-[#D8FF00] transition-colors'
              }
            >
              All recorded
            </span>
          </div>
        </ZzzTacticalCard>

        {/* Card 3: Active Reports */}
        <ZzzTacticalCard
          variant="orange"
          layered
          brackets
          diagonalCorner
          interactive
          role="button"
          tabIndex={0}
          onClick={onNavigateToOpen}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateToOpen();
            }
          }}
          className="h-[132px]"
          innerClassName="p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <span
              className={
                isProfessional
                  ? 'text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[12px] font-mono font-bold text-[#FF5A1F] tracking-wide uppercase'
              }
            >
              Active Reports
            </span>
            <div
              className={
                isProfessional
                  ? 'w-9 h-9 rounded-lg bg-[#FFFBEB] dark:bg-[#F59E0B]/15 border border-[#FDE68A] dark:border-[#F59E0B]/30 flex items-center justify-center text-[#D97706] dark:text-[#FBBF24] group-hover:bg-[#D97706] group-hover:text-white transition-colors'
                  : 'w-8 h-8 zzz-chamfer-sm bg-[#FF5A1F]/15 border border-[#FF5A1F]/45 flex items-center justify-center text-[#FF5A1F] group-hover:bg-[#FF5A1F] group-hover:text-[#0E0E11] transition-colors'
              }
            >
              <AlertCircle className="w-4 h-4 stroke-[2.2]" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div
              className={`text-[30px] font-display tabular-nums leading-none ${
                isProfessional
                  ? 'font-extrabold text-[#D97706] dark:text-[#FBBF24]'
                  : 'font-black text-[#FF5A1F] font-mono'
              }`}
            >
              {loading ? '-' : <AnimatedNumber value={data?.overall.total_open ?? 0} />}
            </div>
            <span
              className={
                isProfessional
                  ? 'text-[11px] font-semibold text-[#B45309] dark:text-[#FCD34D]'
                  : 'text-[11px] font-mono text-[#FF5A1F]/90 font-semibold'
              }
            >
              Currently OPEN
            </span>
          </div>
        </ZzzTacticalCard>

        {/* Card 4: Completed Reports */}
        <ZzzTacticalCard
          variant="mint"
          layered
          brackets
          diagonalCorner
          interactive
          role="button"
          tabIndex={0}
          onClick={onNavigateToClose}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateToClose();
            }
          }}
          className="h-[132px]"
          innerClassName="p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <span
              className={
                isProfessional
                  ? 'text-xs font-semibold text-[#047857] dark:text-[#34D399]'
                  : 'text-[12px] font-mono font-bold text-[#16A34A] dark:text-[#4ADE80] tracking-wide uppercase'
              }
            >
              Completed Reports
            </span>
            <div
              className={
                isProfessional
                  ? 'w-9 h-9 rounded-lg bg-[#ECFDF5] dark:bg-[#10B981]/15 border border-[#A7F3D0] dark:border-[#10B981]/30 flex items-center justify-center text-[#059669] dark:text-[#34D399] group-hover:bg-[#059669] group-hover:text-white transition-colors'
                  : 'w-8 h-8 zzz-chamfer-sm bg-[#22C55E]/15 border border-[#22C55E]/45 flex items-center justify-center text-[#16A34A] dark:text-[#4ADE80] group-hover:bg-[#22C55E] group-hover:text-[#0E0E11] transition-colors'
              }
            >
              <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div
              className={`text-[30px] font-display tabular-nums leading-none ${
                isProfessional
                  ? 'font-extrabold text-[#059669] dark:text-[#34D399]'
                  : 'font-black text-[#16A34A] dark:text-[#4ADE80] font-mono'
              }`}
            >
              {loading ? '-' : <AnimatedNumber value={data?.overall.total_close ?? 0} />}
            </div>
            <span
              className={
                isProfessional
                  ? 'text-[11px] font-semibold text-[#047857] dark:text-[#6EE7B7]'
                  : 'text-[11px] font-mono text-[#16A34A] dark:text-[#4ADE80]/90 font-semibold'
              }
            >
              Currently CLOSED
            </span>
          </div>
        </ZzzTacticalCard>
      </div>

      {/* Main Visuals Row — Signature ZZZ Notched Folder-Tab Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Daily Call Center Reports Line Chart */}
        <ZzzFolderPanel
          tabLabel="TREND MONITOR"
          tabAccent="volt"
          barcode="GI-TRD"
          scanlines
          halftone
          brackets
          className="min-h-[430px] lg:h-[445px]"
          bodyClassName="p-4 sm:p-5 flex flex-col justify-between"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <div className="min-w-0">
              <h2 className="font-display text-[18px] font-black text-[#0E0E11] dark:text-[#F4F4F6] leading-tight">
                Daily Call Center Reports
              </h2>
              <p className="text-[12px] font-medium text-[#52525E] dark:text-[#9A9AA8] mt-0.5 truncate">
                {selectedVendorForChart === 'all'
                  ? 'Daily report volume across all vendors'
                  : `Daily report volume: ${selectedVendorLabel}`}
              </p>
            </div>

            {/* Dropdown Filter Vendor */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative inline-flex items-center">
                <select
                  id="daily-vendor-select"
                  value={selectedVendorForChart}
                  onChange={(e) => setSelectedVendorForChart(e.target.value)}
                  className={
                    isProfessional
                      ? 'appearance-none pl-3 pr-8 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] hover:border-[#0F766E] dark:hover:border-[#14B8A6] focus:border-[#0F766E] dark:focus:border-[#14B8A6] rounded-lg outline-none cursor-pointer transition-colors max-w-[240px] sm:max-w-[280px] truncate'
                      : 'appearance-none pl-3 pr-8 py-1.5 text-xs font-mono font-bold text-[#0E0E11] dark:text-[#D8FF00] bg-[#F2F2ED] dark:bg-[#0E0E11] border-2 border-[#D4D4CC] dark:border-[#2D2D38] hover:border-[#D8FF00] focus:border-[#D8FF00] zzz-chamfer-sm outline-none cursor-pointer transition-colors max-w-[240px] sm:max-w-[280px] truncate'
                  }
                  title="Filter Daily Trend per vendor"
                >
                  <option value="all">All Vendor</option>
                  {vendorOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div
                  className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 ${
                    isProfessional ? 'text-[#64748B] dark:text-[#94A3B8]' : 'text-[#0E0E11] dark:text-[#D8FF00]'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 w-full min-h-0 pt-1">
            <DailyReportsChart
              trendData={chartTrendData}
              loading={loading}
              vendorLabel={selectedVendorForChart === 'all' ? undefined : selectedVendorLabel}
            />
          </div>
        </ZzzFolderPanel>

        {/* Reports by Vendor Panel */}
        <ZzzFolderPanel
          tabLabel="VENDOR UNITS"
          tabAccent="orange"
          barcode="GI-VND"
          sticker={{ label: '3 GROUPS', tone: 'dark' }}
          brackets
          className="min-h-[430px] lg:h-[445px]"
          bodyClassName="p-4 sm:p-5 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="font-display text-[18px] font-black text-[#0E0E11] dark:text-[#F4F4F6] leading-tight">
                Reports by Vendor
              </h2>
              <p className="text-[12px] font-medium text-[#52525E] dark:text-[#9A9AA8] mt-0.5">
                Report distribution by vendor
              </p>
            </div>
          </div>

          <div className="flex-1 w-full min-h-0 pt-1">
            <ReportsByVendorPanel
              vendorGroups={data?.vendorGroups}
              vendorSummary={data?.vendorSummary}
              onSelectVendor={setSelectedVendorForModal}
            />
          </div>
        </ZzzFolderPanel>
      </div>

      {/* Operational Analytics — ZZZ Folder Panels + Slanted Segmented Energy Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Open Ticket Aging Widget */}
        <ZzzFolderPanel
          tabLabel="AGING QUEUE"
          tabAccent="orange"
          brackets
          bodyClassName="p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-[16px] font-black text-[#0E0E11] dark:text-[#F4F4F6] leading-tight">
                Open Ticket Aging
              </h3>
              <p className="text-[12px] text-[#52525E] dark:text-[#9A9AA8]">Duration of unclosed issues</p>
            </div>
            <Clock className={`w-4 h-4 ${isProfessional ? 'text-[#D97706] dark:text-[#FBBF24]' : 'text-[#FF5A1F]'}`} />
          </div>

          {(() => {
            const u24 = data?.analytics?.aging.under24h ?? 0;
            const d13 = data?.analytics?.aging.oneToThreeDays ?? 0;
            const o3d = data?.analytics?.aging.overThreeDays ?? 0;
            const agingTotal = Math.max(1, u24 + d13 + o3d);
            const rows = [
              {
                key: 'under24h' as const,
                label: '< 24 Hours',
                value: u24,
                textColor: 'text-[#0284C7] dark:text-[#38BDF8]',
                tone: 'cyan' as const,
                title: 'Click to inspect open tickets under 24 hours'
              },
              {
                key: '1to3d' as const,
                label: '1 – 3 Days',
                value: d13,
                textColor: 'text-[#FF5A1F]',
                tone: 'orange' as const,
                title: 'Click to inspect open tickets aged 1–3 days'
              },
              {
                key: 'over3d' as const,
                label: '> 3 Days',
                value: o3d,
                textColor: 'text-[#F43F5E]',
                tone: 'crimson' as const,
                title: 'Click to inspect open tickets over 3 days'
              }
            ];
            return (
              <div className="space-y-2.5 pt-1">
                {rows.map((r) => (
                  <div
                    key={r.key}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedAgingForModal(r.key)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedAgingForModal(r.key);
                      }
                    }}
                    className="vt-row-interactive p-2.5 zzz-chamfer-sm bg-[#F2F2ED] dark:bg-[#0E0E11] border border-[#D4D4CC] dark:border-[#2A2A35] hover:border-[#D8FF00] cursor-pointer group select-none space-y-2"
                    title={r.title}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-display font-bold text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#EA4A12] dark:group-hover:text-[#D8FF00] transition-colors">
                          {r.label}
                        </span>
                        <span className="text-[10px] font-mono text-[#EA4A12] dark:text-[#D8FF00] opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                          · Detail ↗
                        </span>
                      </div>
                      <div className={`font-mono font-black ${r.textColor} tabular-nums`}>
                        <AnimatedNumber value={r.value} />
                      </div>
                    </div>
                    <ZzzEnergyBar value={r.value} maxValue={agingTotal} tone={r.tone} segments={14} heightClass="h-2" />
                  </div>
                ))}
              </div>
            );
          })()}
        </ZzzFolderPanel>

        {/* Reports by Mall Area */}
        <ZzzFolderPanel
          tabLabel="ZONE RADAR"
          tabAccent="volt"
          brackets
          bodyClassName="p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-[16px] font-black text-[#0E0E11] dark:text-[#F4F4F6] leading-tight">
                Reports by Area
              </h3>
              <p className="text-[12px] text-[#52525E] dark:text-[#9A9AA8]">Building zone distribution</p>
            </div>
            <MapPin
              className={`w-4 h-4 ${
                isProfessional ? 'text-[#0F766E] dark:text-[#14B8A6]' : 'text-[#FF5A1F] dark:text-[#D8FF00]'
              }`}
            />
          </div>

          <div className="space-y-2.5 pt-1">
            {(() => {
              const filteredAreas = (data?.analytics?.areaDistribution || []).filter((item) =>
                ['North Wing', 'South Wing', 'Central Atrium'].includes(item.area)
              );
              const maxArea = Math.max(1, ...filteredAreas.map((a) => a.count));
              return filteredAreas.map((item) => {
                const areaTone =
                  item.area === 'North Wing'
                    ? ('volt' as const)
                    : item.area === 'South Wing'
                    ? ('cyan' as const)
                    : ('orange' as const);
                const areaDotColor = isProfessional
                  ? item.area === 'North Wing'
                    ? 'bg-[#0F766E] dark:bg-[#14B8A6]'
                    : item.area === 'South Wing'
                    ? 'bg-[#0284C7] dark:bg-[#38BDF8]'
                    : 'bg-[#D97706] dark:bg-[#F59E0B]'
                  : item.area === 'North Wing'
                  ? 'bg-[#D8FF00]'
                  : item.area === 'South Wing'
                  ? 'bg-[#38BDF8]'
                  : 'bg-[#FF5A1F]';
                return (
                  <div
                    key={item.area}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedAreaForModal(item.area)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedAreaForModal(item.area);
                      }
                    }}
                    className="vt-row-interactive p-2.5 zzz-chamfer-sm bg-[#F2F2ED] dark:bg-[#0E0E11] border border-[#D4D4CC] dark:border-[#2A2A35] hover:border-[#D8FF00] cursor-pointer group select-none space-y-2"
                    title={`Click to inspect reports in ${item.area}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 -skew-x-12 shrink-0 ${areaDotColor}`} />
                        <span className="text-xs font-display font-bold text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#EA4A12] dark:group-hover:text-[#D8FF00] transition-colors">
                          {item.area}
                        </span>
                        <span className="text-[10px] font-mono text-[#EA4A12] dark:text-[#D8FF00] opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                          · Detail ↗
                        </span>
                      </div>
                      <span className="font-mono font-black text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums group-hover:text-[#EA4A12] dark:group-hover:text-[#D8FF00] transition-colors">
                        <AnimatedNumber value={item.count} />
                      </span>
                    </div>
                    <ZzzEnergyBar value={item.count} maxValue={maxArea} tone={areaTone} segments={14} heightClass="h-2" />
                  </div>
                );
              });
            })()}
            {(!data?.analytics?.areaDistribution || data.analytics.areaDistribution.length === 0) && (
              <div className="text-center py-4 text-xs text-[#9A9AA8]">No area records found</div>
            )}
          </div>
        </ZzzFolderPanel>

        {/* Operational Status Ratio */}
        <ZzzFolderPanel
          tabLabel="CLOSURE RATE"
          tabAccent="mint"
          halftone
          brackets
          bodyClassName="p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-[16px] font-black text-[#0E0E11] dark:text-[#F4F4F6] leading-tight">
                Resolution Ratio
              </h3>
              <p className="text-[12px] text-[#52525E] dark:text-[#9A9AA8]">Overall system closure rate</p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#22C55E]" />
          </div>

          {(() => {
            const totalProb = data?.overall.total_problem ?? 0;
            const totalClose = data?.overall.total_close ?? 0;
            const totalOpen = data?.overall.total_open ?? 0;
            const closeRate = totalProb > 0 ? Math.round((totalClose / totalProb) * 100) : 100;
            const openRate = totalProb > 0 ? Math.round((totalOpen / totalProb) * 100) : 0;
            return (
              <div className="space-y-2.5">
                {/* 1. Overall System Closure Rate */}
                <div className="p-3 bg-[#F2F2ED] dark:bg-[#0E0E11] zzz-chamfer-sm border border-[#D4D4CC] dark:border-[#2A2A35] hover:border-[#22C55E] flex flex-col justify-center items-center text-center space-y-2 transition-colors">
                  <div className="text-[28px] font-display font-black font-mono text-[#16A34A] dark:text-[#4ADE80] tabular-nums leading-tight">
                    <AnimatedNumber value={closeRate} suffix="%" />
                  </div>
                  <div className="w-full max-w-[196px]">
                    <ZzzEnergyBar value={closeRate} maxValue={100} tone="mint" segments={12} heightClass="h-2.5" />
                  </div>
                  <div className="text-[11px] font-mono font-semibold text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                    <AnimatedNumber value={totalClose} /> of <AnimatedNumber value={totalProb} /> reports resolved
                  </div>
                </div>

                {/* 2. Overall System Open Rate */}
                <div className="p-3 bg-[#F2F2ED] dark:bg-[#0E0E11] zzz-chamfer-sm border border-[#D4D4CC] dark:border-[#2A2A35] hover:border-[#FF5A1F] flex flex-col justify-center items-center text-center space-y-2 transition-colors">
                  <div className="text-[28px] font-display font-black font-mono text-[#FF5A1F] tabular-nums leading-tight">
                    <AnimatedNumber value={openRate} suffix="%" />
                  </div>
                  <div className="w-full max-w-[196px]">
                    <ZzzEnergyBar value={openRate} maxValue={100} tone="orange" segments={12} heightClass="h-2.5" />
                  </div>
                  <div className="text-[11px] font-mono font-semibold text-[#52525E] dark:text-[#9A9AA8] tabular-nums">
                    <AnimatedNumber value={totalOpen} /> of <AnimatedNumber value={totalProb} /> reports active
                  </div>
                </div>
              </div>
            );
          })()}
        </ZzzFolderPanel>
      </div>

      {/* Top 10 Units Summary Table — ZZZ Folder Panel */}
      <ZzzFolderPanel
        tabLabel="TOP 10 UNITS"
        tabAccent="volt"
        barcode="GI-RNK"
        brackets
        bodyClassName="p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <div className="min-w-0">
            <h3 className="font-display text-[18px] font-black text-[#0E0E11] dark:text-[#F4F4F6] leading-tight">
              Top 10 Most Reported Units
            </h3>
            <p className="text-[12px] font-medium text-[#52525E] dark:text-[#9A9AA8] mt-0.5 truncate">
              {selectedVendorForUnits === 'all'
                ? 'Top 10 units by report volume'
                : `Top 10 units: ${selectedUnitsVendorLabel}`}
            </p>
          </div>

          {/* Dropdown Filter Vendor */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative inline-flex items-center">
              <select
                id="top-units-vendor-select"
                value={selectedVendorForUnits}
                onChange={(e) => setSelectedVendorForUnits(e.target.value)}
                className="appearance-none pl-3 pr-8 py-1.5 text-xs font-mono font-bold text-[#0E0E11] dark:text-[#D8FF00] bg-[#F2F2ED] dark:bg-[#0E0E11] border-2 border-[#D4D4CC] dark:border-[#2D2D38] hover:border-[#D8FF00] focus:border-[#D8FF00] zzz-chamfer-sm outline-none cursor-pointer transition-colors max-w-[240px] sm:max-w-[280px] truncate"
                title="Filter Top 10 Units per vendor"
              >
                <option value="all">All Vendor</option>
                {vendorOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#0E0E11] dark:text-[#D8FF00]">
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead>
              <tr className="border-b-2 border-[#D4D4CC] dark:border-[#2D2D38] text-[#52525E] dark:text-[#9A9AA8] bg-[#F2F2ED] dark:bg-[#1C1C23] font-mono font-bold">
                <th className="py-2.5 px-3.5 w-14 text-center">Rank</th>
                <th className="py-2.5 px-3.5">Unit Name</th>
                <th className="py-2.5 px-3.5">Vendor</th>
                <th className="py-2.5 px-3.5">Area</th>
                <th className="py-2.5 px-2.5 text-center">OPEN</th>
                <th className="py-2.5 px-2.5 text-center">CLOSE</th>
                <th className="py-2.5 px-3.5 text-center">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D4CC]/70 dark:divide-[#262630]">
              {top10Units.map((u, i) => (
                <tr
                  key={i}
                  onClick={() => setSelectedUnitForModal(u)}
                  className="table-row-hover transition-all cursor-pointer group select-none"
                  title={`Click this row to view all reports for unit ${u.unit_name}`}
                >
                  <td className="py-3 px-3.5 text-center">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 zzz-chamfer-sm text-[11px] font-mono font-extrabold tabular-nums ${
                        i === 0
                          ? 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt'
                          : i === 1
                          ? 'bg-[#FF5A1F]/20 text-[#C2410C] dark:bg-[#FF5A1F]/25 dark:text-[#FF8A5B]'
                          : i === 2
                          ? 'bg-[#0284C7]/15 text-[#0369A1] dark:bg-[#38BDF8]/25 dark:text-[#7DD3FC]'
                          : 'bg-[#EAEAE2] text-[#3F3F4A] dark:bg-[#1E1E26] dark:text-[#9A9AA8]'
                      }`}
                    >
                      {i + 1}
                    </span>
                  </td>
                  <td className="py-3 px-3.5 font-bold font-mono text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#0E0E11] dark:group-hover:text-[#D8FF00] transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{u.unit_name}</span>
                      <div className="inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          data-zzz-custom-sound="true"
                          onClick={(e) => handleQuickCopyUnit(e, u.unit_name)}
                          className="zzz-chamfer-sm inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#EAEAE2] dark:bg-[#232330] text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#D8FF00] hover:text-[#0E0E11] border border-[#1C1C22]/25 dark:border-[#3A3A4A] cursor-pointer"
                          title={`Copy ${u.unit_name}`}
                        >
                          {copiedUnitName === u.unit_name ? (
                            <Check className="w-3 h-3 text-[#16A34A] dark:text-[#4ADE80]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedUnitName === u.unit_name ? 'Copied' : 'Copy'}</span>
                        </button>
                        <span className="zzz-chamfer-sm inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-display font-black uppercase bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt border border-[#0E0E11]">
                          Detail ↗
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3.5 text-[#3F3F4A] dark:text-[#D4D4DC] font-semibold">
                    {formatVendorName(u.vendor_name)}
                  </td>
                  <td className="py-3 px-3.5 text-[#52525E] dark:text-[#9A9AA8] font-medium">
                    {u.area || '-'}
                  </td>
                  <td className="py-3 px-2.5 text-center font-mono font-bold tabular-nums text-[#EA4A12] dark:text-[#FF5A1F]">
                    {u.open_count}
                  </td>
                  <td className="py-3 px-2.5 text-center font-mono font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                    {u.close_count}
                  </td>
                  <td className="py-3 px-3.5 text-center font-mono font-black tabular-nums text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#0E0E11] dark:group-hover:text-[#D8FF00]">
                    {u.total}
                  </td>
                </tr>
              ))}
              {top10Units.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#52525E] dark:text-[#9A9AA8]">
                    No units recorded for this vendor filter in the selected period
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </ZzzFolderPanel>

      {/* Pop Up Modal: Report List for Selected Unit */}
      {selectedUnitForModal && (
        <Modal
          isOpen={!!selectedUnitForModal}
          onClose={() => setSelectedUnitForModal(null)}
          title={`Report List: ${selectedUnitForModal.unit_name}`}
          subtitle={`Area: ${selectedUnitForModal.area || 'Mall Area'} · Vendor: ${formatVendorName(selectedUnitForModal.vendor_name)} · Type: ${selectedUnitForModal.unit_type === 'Eskalator' ? 'Escalator' : selectedUnitForModal.unit_type || 'Unit'}`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            {/* View Mode Tabs: Table vs Maintenance History Timeline */}
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2.5">
              <button
                type="button"
                onClick={() => setUnitModalTab('table')}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-[12px] text-xs font-bold transition-all cursor-pointer ${
                  unitModalTab === 'table'
                    ? 'bg-[#0F766E] text-white shadow-2xs'
                    : 'bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F0FDFA]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Report List</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    unitModalTab === 'table' ? 'bg-white/20 text-white' : 'bg-[#E2E8F0] text-[#0F172A]'
                  }`}
                >
                  {filteredUnitTickets.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setUnitModalTab('timeline')}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-[12px] text-xs font-bold transition-all cursor-pointer ${
                  unitModalTab === 'timeline'
                    ? 'bg-[#0F766E] text-white shadow-2xs'
                    : 'bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F0FDFA]'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Maintenance History (Timeline)</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    unitModalTab === 'timeline' ? 'bg-white/20 text-white' : 'bg-[#E2E8F0] text-[#0F172A]'
                  }`}
                >
                  {unitTickets.length}
                </span>
              </button>
            </div>

            {/* If Timeline Tab is Active: Show Unit Executive Maintenance KPI Strip */}
            {unitModalTab === 'timeline' && unitMaintenanceSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#F8FAFC] p-3 rounded-[16px] border border-[#E2E8F0]">
                <div className="bg-white p-2.5 rounded-[12px] border border-[#E2E8F0] space-y-0.5">
                  <span className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide">Total Events</span>
                  <div className="text-sm font-bold text-[#0F172A]">
                    {unitMaintenanceSummary.total} Reports
                  </div>
                  <div className="text-[10px] text-[#21834A] font-medium">
                    {unitMaintenanceSummary.close} Close · {unitMaintenanceSummary.open} Open
                  </div>
                </div>

                <div className="bg-white p-2.5 rounded-[12px] border border-[#E2E8F0] space-y-0.5">
                  <span className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide">Last Preventive Maint.</span>
                  <div className="text-xs font-bold text-[#0D9488] truncate" title={unitMaintenanceSummary.lastPmDate}>
                    {unitMaintenanceSummary.lastPmDate}
                  </div>
                  <div className="text-[10px] text-[#64748B]">Latest PM Schedule</div>
                </div>

                <div className="bg-white p-2.5 rounded-[12px] border border-[#E2E8F0] space-y-0.5">
                  <span className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide">Top Issue</span>
                  <div className="text-xs font-bold text-[#B87514] truncate" title={unitMaintenanceSummary.topFinding}>
                    {unitMaintenanceSummary.topFinding}
                  </div>
                  <div className="text-[10px] text-[#64748B]">
                    {unitMaintenanceSummary.topFindingCount > 0 ? `Reported ${unitMaintenanceSummary.topFindingCount} times` : '-'}
                  </div>
                </div>

                <div className="bg-white p-2.5 rounded-[12px] border border-[#E2E8F0] space-y-0.5">
                  <span className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide">Replaced Components</span>
                  <div className="text-xs font-bold text-[#0F172A] truncate" title={unitMaintenanceSummary.componentsList.join(', ') || 'N/A'}>
                    {unitMaintenanceSummary.componentsList.length > 0 ? unitMaintenanceSummary.componentsList[0] : 'N/A'}
                  </div>
                  <div className="text-[10px] text-[#64748B]">
                    {unitMaintenanceSummary.componentsList.length > 1 ? `+${unitMaintenanceSummary.componentsList.length - 1} other components` : 'Total replaced parts'}
                  </div>
                </div>
              </div>
            )}

            {/* Filter Tabs & Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] p-3 rounded-[16px] border border-[#E2E8F0]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setUnitModalStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    unitModalStatusFilter === 'ALL'
                      ? 'bg-[#0F766E] text-white shadow-2xs'
                      : 'bg-white text-[#0F172A] hover:bg-[#F0FDFA] border border-[#E2E8F0]'
                  }`}
                >
                  All ({unitTickets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUnitModalStatusFilter('OPEN')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    unitModalStatusFilter === 'OPEN'
                      ? 'bg-[#3566B3] text-white shadow-2xs'
                      : 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] hover:bg-[#F0FDFA] border border-[#C5D8F6]'
                  }`}
                >
                  OPEN ({unitTickets.filter((t) => t.status === 'OPEN').length})
                </button>
                <button
                  type="button"
                  onClick={() => setUnitModalStatusFilter('CLOSE')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    unitModalStatusFilter === 'CLOSE'
                      ? 'bg-[#21834A] text-white shadow-2xs'
                      : 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] hover:bg-[#D6EFE0] border border-[#BDE4CC]'
                  }`}
                >
                  CLOSE ({unitTickets.filter((t) => t.status === 'CLOSE').length})
                </button>
              </div>

              {/* Search Inside Modal */}
              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={unitModalSearch}
                  onChange={(e) => setUnitModalSearch(e.target.value)}
                  placeholder="Search ticket, finding, technician..."
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-[#E2E8F0] rounded-[10px] focus:outline-none focus:border-[#0D9488] text-[#0F172A]"
                />
                {unitModalSearch && (
                  <button
                    type="button"
                    onClick={() => setUnitModalSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Content Switcher: Table View vs Visual Timeline */}
            {loadingUnitTickets ? (
              <div className="py-12 text-center space-y-2">
                <Loader2 className="w-6 h-6 text-[#0F766E] animate-spin mx-auto" />
                <p className="text-xs text-[#64748B]">Loading unit history...</p>
              </div>
            ) : unitModalTab === 'table' ? (
              /* TAB 1: Table View */
              filteredUnitTickets.length > 0 ? (
                <div className="overflow-x-auto max-h-[50vh] border border-[#E2E8F0] rounded-[14px]">
                  <table className="w-full text-left text-xs min-w-[640px]">
                    <thead className="bg-[#F8FAFC] text-[#334155] font-semibold sticky top-0 z-10 border-b border-[#E2E8F0]">
                      <tr>
                        <th className="py-2.5 px-3">Ticket No.</th>
                        <th className="py-2.5 px-3">Date &amp; Time</th>
                        <th className="py-2.5 px-2 text-center">Status</th>
                        <th className="py-2.5 px-3">Unit Finding</th>
                        <th className="py-2.5 px-3">Handled Component</th>
                        <th className="py-2.5 px-3">Technician / Closed By</th>
                        <th className="py-2.5 px-2 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]/70 bg-white">
                      {filteredUnitTickets.map((t) => (
                        <tr key={t.id} className="table-row-hover transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-[#0D9488] whitespace-nowrap">
                            {t.ticket_number}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-[#0F172A]">
                            <div>{formatDate(t.problem_date)}</div>
                            <div className="text-[10px] text-[#64748B] font-mono">{t.problem_time}</div>
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            <StatusBadge status={t.status} />
                          </td>
                          <td className="py-2.5 px-3 text-[#0F172A] max-w-[200px]">
                            <div className="font-semibold truncate" title={t.finding_category || t.problem_detail_text}>
                              {t.finding_category || t.problem_detail_text || '-'}
                            </div>
                            {t.additional_finding && (
                              <div className="text-[10px] text-[#64748B] truncate" title={t.additional_finding}>
                                Note: {t.additional_finding}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[#0F172A] max-w-[180px]">
                            <span className="truncate block text-xs" title={t.component || 'N/A'}>
                              {t.component && t.component !== 'N/A' ? t.component : <span className="text-[#64748B]">N/A</span>}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#0F172A] whitespace-nowrap">
                            <div className="font-medium">{t.closed_by || t.reporter_name || '-'}</div>
                            {t.status === 'CLOSE' && t.close_date && (
                              <div className="text-[10px] text-[#21834A] font-mono">
                                Resolved: {formatDate(t.close_date)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            {onSelectTicket ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedUnitForModal(null);
                                  onSelectTicket(t.id);
                                }}
                                className="px-2.5 py-1 bg-[#EDF3FC] hover:bg-[#0F766E] text-[#3566B3] hover:text-white rounded-[8px] font-semibold text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                                title="Open ticket details"
                              >
                                <span>Detail</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            ) : (
                              <span className="text-[#64748B] text-[11px] font-mono">#{t.id}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-10 text-center bg-[#F8FAFC] rounded-[14px] border border-dashed border-[#E2E8F0] space-y-1">
                  <FileText className="w-8 h-8 text-[#64748B] mx-auto opacity-50" />
                  <p className="text-xs font-semibold text-[#0F172A]">No reports found</p>
                  <p className="text-[11px] text-[#64748B]">
                    {unitModalSearch ? `No tickets match "${unitModalSearch}"` : 'No tickets recorded for this unit yet.'}
                  </p>
                </div>
              )
            ) : (
              /* TAB 2: Maintenance History (Visual Timeline) */
              filteredUnitTickets.length > 0 ? (
                <div className="max-h-[50vh] overflow-y-auto pr-1">
                  <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-[#E2E8F0]">
                    {filteredUnitTickets.map((t) => (
                      <div key={t.id} className="relative group">
                        {/* Timeline Node on the line */}
                        <div
                          className={`absolute -left-6 top-2 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-transform group-hover:scale-110 shadow-2xs ${
                            t.status === 'CLOSE'
                              ? 'bg-[#21834A] border-white text-white'
                              : 'bg-[#0D9488] border-white text-white'
                          }`}
                        >
                          {t.status === 'CLOSE' ? (
                            <CheckCircle2 className="w-3 h-3 stroke-[3]" />
                          ) : (
                            <Clock className="w-3 h-3 stroke-[3]" />
                          )}
                        </div>

                        {/* Event Card */}
                        <div className="bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] hover:border-[#0D9488]/60 rounded-[14px] p-3.5 space-y-2 transition-all shadow-2xs">
                          {/* Header: Date, Ticket Number, Status */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0]/80 pb-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#0D9488]">
                                {t.ticket_number}
                              </span>
                              <span className="text-[11px] text-[#64748B]">·</span>
                              <span className="text-xs font-semibold text-[#0F172A]">
                                {formatDate(t.problem_date)}
                              </span>
                              <span className="text-[10px] text-[#64748B] font-mono">
                                {t.problem_time} WIB
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {t.is_entrapment === 1 && (
                                <span className="vt-badge-rejected px-2 py-0.5 rounded-[6px] text-[10px] font-bold bg-[#FDF0F1] text-[#C53B49] border border-[#F4C5CA]">
                                  ⚠️ Entrapment
                                </span>
                              )}
                              <StatusBadge status={t.status} />
                            </div>
                          </div>

                          {/* Finding & Remarks */}
                          <div>
                            <div className="text-xs font-bold text-[#0F172A]">
                              {t.finding_category || t.problem_detail_text || 'Breakdown Report'}
                            </div>
                            {t.additional_finding && (
                              <p className="text-[11px] text-[#64748B] italic mt-0.5">
                                Note: {t.additional_finding}
                              </p>
                            )}
                          </div>

                          {/* Resolution & Parts Replaced */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1 border-t border-[#E2E8F0]/70">
                            <div className="space-y-1">
                              <span className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide block">
                                Handled Component(s):
                              </span>
                              <div className="flex items-center gap-1.5 text-xs text-[#0F172A] font-medium">
                                <Wrench className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                                <span className="truncate" title={t.component || 'N/A'}>
                                  {t.component && t.component !== 'N/A' ? (
                                    <strong className="text-[#0D9488]">{t.component}</strong>
                                  ) : (
                                    <span className="text-[#64748B]">N/A (No Replacement)</span>
                                  )}
                                </span>
                              </div>
                              {t.error_code && (
                                <div className="text-[11px] text-[#64748B]">
                                  Error Code:{' '}
                                  <span className="font-mono font-bold text-[#0F172A] bg-white px-1.5 py-0.5 rounded border border-[#E2E8F0]">
                                    {t.error_code}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="space-y-1">
                              <span className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wide block">
                                Resolution &amp; Technician:
                              </span>
                              <div className="text-xs text-[#0F172A]">
                                <span className="font-semibold">{t.closed_by || t.reporter_name || '-'}</span>
                                {t.status === 'CLOSE' && t.close_date && (
                                  <span className="text-[10px] text-[#21834A] ml-1.5 font-mono">
                                    ({formatDate(t.close_date)})
                                  </span>
                                )}
                              </div>
                              {t.progress && (
                                <p className="text-[11px] text-[#64748B] line-clamp-2" title={t.progress}>
                                  {t.progress}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Action Link to Full Ticket Details */}
                          {onSelectTicket && (
                            <div className="pt-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedUnitForModal(null);
                                  onSelectTicket(t.id);
                                }}
                                className="px-2.5 py-1 bg-white hover:bg-[#0F766E] text-[#0F766E] hover:text-white rounded-[8px] font-semibold text-[11px] border border-[#E2E8F0] hover:border-[#0F766E] transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                title="Open full ticket details"
                              >
                                <span>Ticket Detail</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center bg-[#F8FAFC] rounded-[14px] border border-dashed border-[#E2E8F0] space-y-1">
                  <History className="w-8 h-8 text-[#64748B] mx-auto opacity-50" />
                  <p className="text-xs font-semibold text-[#0F172A]">No maintenance history</p>
                  <p className="text-[11px] text-[#64748B]">
                    {unitModalSearch ? `No tickets match "${unitModalSearch}"` : 'No tickets recorded for this unit yet.'}
                  </p>
                </div>
              )
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
              <span>Showing <strong>{filteredUnitTickets.length}</strong> of <strong>{unitTickets.length}</strong> reports</span>
              <button
                type="button"
                onClick={() => setSelectedUnitForModal(null)}
                className="px-4 py-1.5 bg-[#F8FAFC] hover:bg-[#F0FDFA] text-[#0F172A] font-bold rounded-[10px] border border-[#E2E8F0] cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Pop Up Modal: Report List for Selected Vendor */}
      {selectedVendorForModal && (
        <Modal
          isOpen={!!selectedVendorForModal}
          onClose={() => setSelectedVendorForModal(null)}
          title={`Report List: Vendor ${selectedVendorForModal.name}`}
          subtitle={`Total: ${vendorTickets.length} Reports ${
            period === 'all'
              ? '(All Time)'
              : `(${selectedVendorForModal.open} OPEN, ${selectedVendorForModal.close} CLOSE)`
          }`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            {/* Top Quick Stats Pill & Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] p-3 rounded-[16px] border border-[#E2E8F0]">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setVendorModalStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    vendorModalStatusFilter === 'ALL'
                      ? 'bg-[#0F766E] text-white shadow-2xs'
                      : 'bg-white text-[#0F172A] hover:bg-[#F0FDFA] border border-[#E2E8F0]'
                  }`}
                >
                  All ({vendorTickets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVendorModalStatusFilter('OPEN')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    vendorModalStatusFilter === 'OPEN'
                      ? 'bg-[#3566B3] text-white shadow-2xs'
                      : 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] hover:bg-[#F0FDFA] border border-[#C5D8F6]'
                  }`}
                >
                  OPEN ({vendorTickets.filter((t) => t.status === 'OPEN').length})
                </button>
                <button
                  type="button"
                  onClick={() => setVendorModalStatusFilter('CLOSE')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    vendorModalStatusFilter === 'CLOSE'
                      ? 'bg-[#21834A] text-white shadow-2xs'
                      : 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] hover:bg-[#D6EFE0] border border-[#BDE4CC]'
                  }`}
                >
                  CLOSE ({vendorTickets.filter((t) => t.status === 'CLOSE').length})
                </button>
              </div>

              {/* Search Inside Modal */}
              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={vendorModalSearch}
                  onChange={(e) => setVendorModalSearch(e.target.value)}
                  placeholder="Search ticket, unit, finding, technician..."
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-[#E2E8F0] rounded-[10px] focus:outline-none focus:border-[#0D9488] text-[#0F172A]"
                />
                {vendorModalSearch && (
                  <button
                    type="button"
                    onClick={() => setVendorModalSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* List / Table of Reports */}
            {loadingVendorTickets ? (
              <div className="py-12 text-center space-y-2">
                <Loader2 className="w-6 h-6 text-[#0F766E] animate-spin mx-auto" />
                <p className="text-xs text-[#64748B]">
                  Loading reports for vendor {selectedVendorForModal.name}...
                </p>
              </div>
            ) : filteredVendorTickets.length > 0 ? (
              <div className="overflow-x-auto max-h-[50vh] border border-[#E2E8F0] rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[580px]">
                  <thead className="bg-[#F8FAFC] text-[#334155] font-semibold sticky top-0 z-10 border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3">Unit</th>
                      <th className="py-2.5 px-3">Date &amp; Time</th>
                      <th className="py-2.5 px-2 text-center">Status</th>
                      <th className="py-2.5 px-3">Unit Finding</th>
                      <th className="py-2.5 px-3">Handled Component</th>
                      <th className="py-2.5 px-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/70 bg-white">
                    {filteredVendorTickets.map((t) => (
                      <tr key={t.id} className="table-row-hover transition-colors">
                        <td className="py-2.5 px-3 text-[#0F172A]">
                          <div className="font-semibold">{t.unit_name || `Unit #${t.unit_id}`}</div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[#0F172A]">
                          <div>{formatDate(t.problem_date)}</div>
                          <div className="text-[10px] text-[#64748B] font-mono">{t.problem_time}</div>
                        </td>
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="py-2.5 px-3 text-[#0F172A] max-w-[200px]">
                          <div className="font-semibold truncate" title={t.finding_category || t.problem_detail_text}>
                            {t.finding_category || t.problem_detail_text || '-'}
                          </div>
                          {t.additional_finding && (
                            <div className="text-[10px] text-[#64748B] truncate" title={t.additional_finding}>
                              Note: {t.additional_finding}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[#0F172A] max-w-[180px]">
                          <span className="truncate block text-xs" title={t.component || 'N/A'}>
                            {t.component && t.component !== 'N/A' ? (
                              t.component
                            ) : (
                              <span className="text-[#64748B]">N/A</span>
                            )}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          {onSelectTicket ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedVendorForModal(null);
                                onSelectTicket(t.id);
                              }}
                              className="px-2.5 py-1 bg-[#EDF3FC] hover:bg-[#0F766E] text-[#3566B3] hover:text-white rounded-[8px] font-semibold text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="Open ticket details"
                            >
                              <span>Detail</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          ) : (
                            <span className="text-[#64748B] text-[11px] font-mono">#{t.id}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-10 text-center bg-[#F8FAFC] rounded-[14px] border border-dashed border-[#E2E8F0] space-y-1">
                <FileText className="w-8 h-8 text-[#64748B] mx-auto opacity-50" />
                <p className="text-xs font-semibold text-[#0F172A]">No reports found</p>
                <p className="text-[11px] text-[#64748B]">
                  {vendorModalSearch
                    ? `No tickets match "${vendorModalSearch}"`
                    : 'No tickets recorded for this vendor in the selected period.'}
                </p>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
              <span>
                Showing <strong>{filteredVendorTickets.length}</strong> of{' '}
                <strong>{vendorTickets.length}</strong> reports
              </span>
              <button
                type="button"
                onClick={() => setSelectedVendorForModal(null)}
                className="px-4 py-1.5 bg-[#F8FAFC] hover:bg-[#F0FDFA] text-[#0F172A] font-bold rounded-[10px] border border-[#E2E8F0] cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Pop Up Modal: Report List for Selected Area */}
      {selectedAreaForModal && (
        <Modal
          isOpen={!!selectedAreaForModal}
          onClose={() => setSelectedAreaForModal(null)}
          title={`Report List: Area ${selectedAreaForModal}`}
          subtitle={`Total: ${areaTickets.length} Reports ${
            period === 'all'
              ? '(All Time)'
              : `(${areaTickets.filter((t) => t.status === 'OPEN').length} OPEN, ${
                  areaTickets.filter((t) => t.status === 'CLOSE').length
                } CLOSE)`
          }`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            {/* Top Quick Stats Pill & Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] p-3 rounded-[16px] border border-[#E2E8F0]">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAreaModalStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    areaModalStatusFilter === 'ALL'
                      ? 'bg-[#0F766E] text-white shadow-2xs'
                      : 'bg-white text-[#0F172A] hover:bg-[#F0FDFA] border border-[#E2E8F0]'
                  }`}
                >
                  All ({areaTickets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAreaModalStatusFilter('OPEN')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    areaModalStatusFilter === 'OPEN'
                      ? 'bg-[#3566B3] text-white shadow-2xs'
                      : 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] hover:bg-[#F0FDFA] border border-[#C5D8F6]'
                  }`}
                >
                  OPEN ({areaTickets.filter((t) => t.status === 'OPEN').length})
                </button>
                <button
                  type="button"
                  onClick={() => setAreaModalStatusFilter('CLOSE')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    areaModalStatusFilter === 'CLOSE'
                      ? 'bg-[#21834A] text-white shadow-2xs'
                      : 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] hover:bg-[#D6EFE0] border border-[#BDE4CC]'
                  }`}
                >
                  CLOSE ({areaTickets.filter((t) => t.status === 'CLOSE').length})
                </button>
              </div>

              {/* Search Inside Modal */}
              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={areaModalSearch}
                  onChange={(e) => setAreaModalSearch(e.target.value)}
                  placeholder="Search unit, vendor, finding..."
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-[#E2E8F0] rounded-[10px] focus:outline-none focus:border-[#0D9488] text-[#0F172A]"
                />
                {areaModalSearch && (
                  <button
                    type="button"
                    onClick={() => setAreaModalSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* List / Table of Reports */}
            {loadingAreaTickets ? (
              <div className="py-12 text-center space-y-2">
                <Loader2 className="w-6 h-6 text-[#0F766E] animate-spin mx-auto" />
                <p className="text-xs text-[#64748B]">
                  Loading reports for area {selectedAreaForModal}...
                </p>
              </div>
            ) : filteredAreaTickets.length > 0 ? (
              <div className="overflow-x-auto max-h-[50vh] border border-[#E2E8F0] rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[620px]">
                  <thead className="bg-[#F8FAFC] text-[#334155] font-semibold sticky top-0 z-10 border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3">Unit</th>
                      <th className="py-2.5 px-3">Vendor</th>
                      <th className="py-2.5 px-3">Date &amp; Time</th>
                      <th className="py-2.5 px-2 text-center">Status</th>
                      <th className="py-2.5 px-3">Unit Finding</th>
                      <th className="py-2.5 px-3">Handled Component</th>
                      <th className="py-2.5 px-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/70 bg-white">
                    {filteredAreaTickets.map((t) => (
                      <tr key={t.id} className="table-row-hover transition-colors">
                        <td className="py-2.5 px-3 text-[#0F172A]">
                          <div className="font-semibold">{t.unit_name || `Unit #${t.unit_id}`}</div>
                        </td>
                        <td className="py-2.5 px-3 text-[#0F172A] whitespace-nowrap">
                          <span className="font-medium">{formatVendorName(t.vendor_name)}</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-[#0F172A]">
                          <div>{formatDate(t.problem_date)}</div>
                          <div className="text-[10px] text-[#64748B] font-mono">{t.problem_time}</div>
                        </td>
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="py-2.5 px-3 text-[#0F172A] max-w-[200px]">
                          <div className="font-semibold truncate" title={t.finding_category || t.problem_detail_text}>
                            {t.finding_category || t.problem_detail_text || '-'}
                          </div>
                          {t.additional_finding && (
                            <div className="text-[10px] text-[#64748B] truncate" title={t.additional_finding}>
                              Note: {t.additional_finding}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[#0F172A] max-w-[180px]">
                          <span className="truncate block text-xs" title={t.component || 'N/A'}>
                            {t.component && t.component !== 'N/A' ? (
                              t.component
                            ) : (
                              <span className="text-[#64748B]">N/A</span>
                            )}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          {onSelectTicket ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAreaForModal(null);
                                onSelectTicket(t.id);
                              }}
                              className="px-2.5 py-1 bg-[#EDF3FC] hover:bg-[#0F766E] text-[#3566B3] hover:text-white rounded-[8px] font-semibold text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="Open ticket details"
                            >
                              <span>Detail</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          ) : (
                            <span className="text-[#64748B] text-[11px] font-mono">#{t.id}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-10 text-center bg-[#F8FAFC] rounded-[14px] border border-dashed border-[#E2E8F0] space-y-1">
                <FileText className="w-8 h-8 text-[#64748B] mx-auto opacity-50" />
                <p className="text-xs font-semibold text-[#0F172A]">No reports found</p>
                <p className="text-[11px] text-[#64748B]">
                  {areaModalSearch
                    ? `No tickets match "${areaModalSearch}"`
                    : 'No tickets recorded for this area in the selected period.'}
                </p>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
              <span>
                Showing <strong>{filteredAreaTickets.length}</strong> of{' '}
                <strong>{areaTickets.length}</strong> reports
              </span>
              <button
                type="button"
                onClick={() => setSelectedAreaForModal(null)}
                className="px-4 py-1.5 bg-[#F8FAFC] hover:bg-[#F0FDFA] text-[#0F172A] font-bold rounded-[10px] border border-[#E2E8F0] cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Pop Up Modal: Report List for Open Ticket Aging */}
      {selectedAgingForModal && (
        <Modal
          isOpen={!!selectedAgingForModal}
          onClose={() => setSelectedAgingForModal(null)}
          title="Report List: Open Ticket Aging"
          subtitle={`Category: ${
            selectedAgingForModal === 'under24h'
              ? '< 24 Hours'
              : selectedAgingForModal === '1to3d'
              ? '1 – 3 Days'
              : selectedAgingForModal === 'over3d'
              ? '> 3 Days'
              : 'All Open Tickets'
          } · Total: ${agingTickets.length} Unresolved Reports (OPEN)`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            {/* Top Quick Stats Pill & Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] p-3 rounded-[16px] border border-[#E2E8F0]">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAgingTierChange('ALL')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    agingModalTierFilter === 'ALL'
                      ? 'bg-[#0F766E] text-white shadow-2xs'
                      : 'bg-white text-[#0F172A] hover:bg-[#F0FDFA] border border-[#E2E8F0]'
                  }`}
                >
                  All Open (
                  {(data?.analytics?.aging.under24h ?? 0) +
                    (data?.analytics?.aging.oneToThreeDays ?? 0) +
                    (data?.analytics?.aging.overThreeDays ?? 0)}
                  )
                </button>
                <button
                  type="button"
                  onClick={() => handleAgingTierChange('under24h')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    agingModalTierFilter === 'under24h'
                      ? 'bg-[#3566B3] text-white shadow-2xs'
                      : 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] hover:bg-[#F0FDFA] border border-[#C5D8F6]'
                  }`}
                >
                  &lt; 24 Hours ({data?.analytics?.aging.under24h ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => handleAgingTierChange('1to3d')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    agingModalTierFilter === '1to3d'
                      ? 'bg-[#B87514] text-white shadow-2xs'
                      : 'vt-badge-pending bg-[#FDF6E9] text-[#B87514] hover:bg-[#F7E8C9] border border-[#F3D8A8]'
                  }`}
                >
                  1 – 3 Days ({data?.analytics?.aging.oneToThreeDays ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => handleAgingTierChange('over3d')}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                    agingModalTierFilter === 'over3d'
                      ? 'bg-[#C53B49] text-white shadow-2xs'
                      : 'vt-badge-rejected bg-[#FDF0F1] text-[#C53B49] hover:bg-[#F9DDE0] border border-[#F4C5CA]'
                  }`}
                >
                  &gt; 3 Days ({data?.analytics?.aging.overThreeDays ?? 0})
                </button>
              </div>

              {/* Search Inside Modal */}
              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={agingModalSearch}
                  onChange={(e) => setAgingModalSearch(e.target.value)}
                  placeholder="Search unit, vendor, finding..."
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-[#E2E8F0] rounded-[10px] focus:outline-none focus:border-[#0D9488] text-[#0F172A]"
                />
                {agingModalSearch && (
                  <button
                    type="button"
                    onClick={() => setAgingModalSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* List / Table of Reports */}
            {loadingAgingTickets ? (
              <div className="py-12 text-center space-y-2">
                <Loader2 className="w-6 h-6 text-[#0F766E] animate-spin mx-auto" />
                <p className="text-xs text-[#64748B]">
                  Loading open ticket aging list...
                </p>
              </div>
            ) : filteredAgingTickets.length > 0 ? (
              <div className="overflow-x-auto max-h-[50vh] border border-[#E2E8F0] rounded-[14px]">
                <table className="w-full text-left text-xs min-w-[620px]">
                  <thead className="bg-[#F8FAFC] text-[#334155] font-semibold sticky top-0 z-10 border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3">Unit</th>
                      <th className="py-2.5 px-3">Vendor</th>
                      <th className="py-2.5 px-3">Date &amp; Time</th>
                      <th className="py-2.5 px-3">Open Duration (Aging)</th>
                      <th className="py-2.5 px-3">Unit Finding</th>
                      <th className="py-2.5 px-3">Handled Component</th>
                      <th className="py-2.5 px-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/70 bg-white">
                    {filteredAgingTickets.map((t) => {
                      let diffHours = 0;
                      let days = 0;
                      try {
                        const dt = new Date(`${t.problem_date}T${t.problem_time || '00:00'}:00`);
                        diffHours = (Date.now() - dt.getTime()) / (1000 * 60 * 60);
                        days = Math.floor(diffHours / 24);
                      } catch {
                        // ignore
                      }

                      return (
                        <tr key={t.id} className="table-row-hover transition-colors">
                          <td className="py-2.5 px-3 text-[#0F172A]">
                            <div className="font-semibold">{t.unit_name || `Unit #${t.unit_id}`}</div>
                          </td>
                          <td className="py-2.5 px-3 text-[#0F172A] whitespace-nowrap">
                            <span className="font-medium">{formatVendorName(t.vendor_name)}</span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-[#0F172A]">
                            <div>{formatDate(t.problem_date)}</div>
                            <div className="text-[10px] text-[#64748B] font-mono">{t.problem_time}</div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {diffHours < 24 ? (
                              <span className="vt-badge-open px-2 py-0.5 rounded-[8px] bg-[#EDF3FC] text-[#3566B3] border border-[#C5D8F6] text-[11px] font-semibold">
                                {Math.max(1, Math.floor(diffHours))}h ago
                              </span>
                            ) : days <= 3 ? (
                              <span className="vt-badge-pending px-2 py-0.5 rounded-[8px] bg-[#FDF6E9] text-[#B87514] border border-[#F3D8A8] text-[11px] font-semibold">
                                {days}d ago
                              </span>
                            ) : (
                              <span className="vt-badge-rejected px-2 py-0.5 rounded-[8px] bg-[#FDF0F1] text-[#C53B49] border border-[#F4C5CA] text-[11px] font-bold">
                                {days}d ago
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[#0F172A] max-w-[200px]">
                            <div className="font-semibold truncate" title={t.finding_category || t.problem_detail_text}>
                              {t.finding_category || t.problem_detail_text || '-'}
                            </div>
                            {t.additional_finding && (
                              <div className="text-[10px] text-[#64748B] truncate" title={t.additional_finding}>
                                Note: {t.additional_finding}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[#0F172A] max-w-[180px]">
                            <span className="truncate block text-xs" title={t.component || 'N/A'}>
                              {t.component && t.component !== 'N/A' ? (
                                t.component
                              ) : (
                                <span className="text-[#64748B]">N/A</span>
                              )}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            {onSelectTicket ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAgingForModal(null);
                                  onSelectTicket(t.id);
                                }}
                                className="px-2.5 py-1 bg-[#EDF3FC] hover:bg-[#0F766E] text-[#3566B3] hover:text-white rounded-[8px] font-semibold text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                                title="Open ticket details"
                              >
                                <span>Detail</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            ) : (
                              <span className="text-[#64748B] text-[11px] font-mono">#{t.id}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-10 text-center bg-[#F8FAFC] rounded-[14px] border border-dashed border-[#E2E8F0] space-y-1">
                <FileText className="w-8 h-8 text-[#64748B] mx-auto opacity-50" />
                <p className="text-xs font-semibold text-[#0F172A]">No reports found</p>
                <p className="text-[11px] text-[#64748B]">
                  {agingModalSearch
                    ? `No tickets match "${agingModalSearch}"`
                    : 'No open tickets in this aging category.'}
                </p>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
              <span>
                Showing <strong>{filteredAgingTickets.length}</strong> of{' '}
                <strong>{agingTickets.length}</strong> reports
              </span>
              <button
                type="button"
                onClick={() => setSelectedAgingForModal(null)}
                className="px-4 py-1.5 bg-[#F8FAFC] hover:bg-[#F0FDFA] text-[#0F172A] font-bold rounded-[10px] border border-[#E2E8F0] cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
