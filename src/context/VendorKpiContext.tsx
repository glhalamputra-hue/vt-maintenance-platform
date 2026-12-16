import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';
import {
  VendorKpiDashboardPayload,
  VendorKpiPeriodMode,
  VendorScopeCode
} from '../types/vendorKpi';

export type VendorKpiSubView =
  | 'vendor-kpi-overview'
  | 'vendor-kpi-scorecard'
  | 'vendor-kpi-calendar'
  | 'vendor-kpi-penalties'
  | 'vendor-kpi-config';

export type ConfigWorkspaceTab = 'input' | 'scopes' | 'rules';

interface VendorKpiContextValue {
  data: VendorKpiDashboardPayload | null;
  loading: boolean;
  error: string | null;
  periodMode: VendorKpiPeriodMode;
  year: number | undefined;
  month: number | undefined;
  vendorFilter: string;
  equipmentFilter: string;
  scopeFilter: string;
  activeScope: VendorScopeCode;
  categoryFilter: string;
  configTab: ConfigWorkspaceTab;
  configFocusKpi: string | null;
  setPeriodMode: (mode: VendorKpiPeriodMode) => void;
  setYear: (yr: number | undefined) => void;
  setMonth: (mo: number | undefined) => void;
  setVendorFilter: (v: string) => void;
  setEquipmentFilter: (eq: string) => void;
  setScopeFilter: (sc: string) => void;
  setActiveScope: (sc: VendorScopeCode) => void;
  setCategoryFilter: (cat: string) => void;
  setConfigTarget: (tab: ConfigWorkspaceTab, focusKpi?: string | null) => void;
  resetFilters: () => void;
  refreshDashboard: () => Promise<void>;
}

const VendorKpiContext = createContext<VendorKpiContextValue | null>(null);

export const VendorKpiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<VendorKpiDashboardPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const hasRequestedOnceRef = React.useRef<boolean>(false);
  const lastFetchedFilterKeyRef = React.useRef<string>('');

  const [periodMode, setPeriodMode] = useState<VendorKpiPeriodMode>('monthly');
  const [year, setYear] = useState<number | undefined>(undefined);
  const [month, setMonth] = useState<number | undefined>(undefined);
  const [vendorFilter, setVendorFilter] = useState<string>('all');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilterState] = useState<string>('all');
  const [activeScope, setActiveScope] = useState<VendorScopeCode>('kinetix-escalator');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [configTab, setConfigTab] = useState<ConfigWorkspaceTab>('input');
  const [configFocusKpi, setConfigFocusKpi] = useState<string | null>(null);

  const filterKey = `${periodMode}|${year ?? 'auto'}|${month ?? 'auto'}|${vendorFilter}|${equipmentFilter}|${scopeFilter}`;

  const setScopeFilter = useCallback((sc: string) => {
    setScopeFilterState(sc);
    if (sc !== 'all') {
      setActiveScope(sc as VendorScopeCode);
    }
  }, []);

  const setConfigTarget = useCallback((tab: ConfigWorkspaceTab, focusKpi: string | null = null) => {
    setConfigTab(tab);
    setConfigFocusKpi(focusKpi);
  }, []);

  const refreshDashboard = useCallback(async () => {
    hasRequestedOnceRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set('period_mode', periodMode);
      if (year !== undefined) qs.set('year', String(year));
      if (month !== undefined) qs.set('month', String(month));
      if (vendorFilter !== 'all') qs.set('vendor', vendorFilter);
      if (equipmentFilter !== 'all') qs.set('equipment_type', equipmentFilter);
      if (scopeFilter !== 'all') qs.set('scope', scopeFilter);

      const res = await apiRequest<{ success: boolean; data: VendorKpiDashboardPayload }>(
        `/vendor-kpi/dashboard?${qs.toString()}`
      );
      setData(res.data);

      const resolvedYear = year ?? res.data.period.year;
      const resolvedMonth = month ?? res.data.period.month;
      lastFetchedFilterKeyRef.current = `${periodMode}|${resolvedYear}|${resolvedMonth}|${vendorFilter}|${equipmentFilter}|${scopeFilter}`;

      if (year === undefined) setYear(res.data.period.year);
      if (month === undefined) setMonth(res.data.period.month);
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat data Vendor KPI & Performance.');
    } finally {
      setLoading(false);
    }
  }, [periodMode, year, month, vendorFilter, equipmentFilter, scopeFilter]);

  useEffect(() => {
    if (hasRequestedOnceRef.current && filterKey !== lastFetchedFilterKeyRef.current) {
      refreshDashboard();
    }
  }, [filterKey, refreshDashboard]);

  const resetFilters = useCallback(() => {
    setVendorFilter('all');
    setEquipmentFilter('all');
    setScopeFilterState('all');
    setCategoryFilter('all');
    setYear(undefined);
    setMonth(undefined);
  }, []);

  return (
    <VendorKpiContext.Provider
      value={{
        data,
        loading,
        error,
        periodMode,
        year,
        month,
        vendorFilter,
        equipmentFilter,
        scopeFilter,
        activeScope,
        categoryFilter,
        configTab,
        configFocusKpi,
        setPeriodMode,
        setYear,
        setMonth,
        setVendorFilter,
        setEquipmentFilter,
        setScopeFilter,
        setActiveScope,
        setCategoryFilter,
        setConfigTarget,
        resetFilters,
        refreshDashboard
      }}
    >
      {children}
    </VendorKpiContext.Provider>
  );
};

export function useVendorKpi(): VendorKpiContextValue {
  const ctx = useContext(VendorKpiContext);
  if (!ctx) {
    throw new Error('useVendorKpi must be used inside VendorKpiProvider');
  }
  return ctx;
}
