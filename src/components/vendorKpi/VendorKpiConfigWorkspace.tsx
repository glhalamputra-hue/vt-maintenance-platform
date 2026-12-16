import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Save,
  Settings,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import {
  ContractScopeMaster,
  ContractValidationWarning,
  KpiRuleMaster,
  SCOPE_ORDER,
  SCOPE_SHORT_LABELS,
  SupplementalRecordItem,
  VendorScopeCode
} from '../../types/vendorKpi';
import { ConfigWorkspaceTab } from '../../context/VendorKpiContext';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface VendorKpiConfigWorkspaceProps {
  activeTab: ConfigWorkspaceTab;
  onChangeTab: (tab: ConfigWorkspaceTab) => void;
  focusKpiCode: string | null;
  activeScope: VendorScopeCode;
  selectedYear: number;
  selectedMonth: number;
  scopes: ContractScopeMaster[];
  rules: KpiRuleMaster[];
  unitsByScope: Record<VendorScopeCode, string[]>;
  activeUnitCounts: Record<VendorScopeCode, number>;
  validationWarnings: ContractValidationWarning[];
  onSaved: () => Promise<void>;
}

export const VendorKpiConfigWorkspace: React.FC<VendorKpiConfigWorkspaceProps> = ({
  activeTab,
  onChangeTab,
  focusKpiCode,
  activeScope,
  selectedYear,
  selectedMonth,
  scopes,
  rules,
  unitsByScope,
  activeUnitCounts,
  validationWarnings,
  onSaved
}) => {
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  // =========================================================================
  // TAB 1 STATE — SUPPLEMENTAL KPI DATA ENTRY
  // =========================================================================
  const [recScope, setRecScope] = useState<VendorScopeCode>(activeScope);
  const recScopeRules = useMemo(() => rules.filter(r => r.scope_code === recScope), [rules, recScope]);
  const [recKpiCode, setRecKpiCode] = useState<string>('');
  const [recMonth, setRecMonth] = useState<number>(selectedMonth);
  const [unitCode, setUnitCode] = useState<string>('');
  const [actualValue, setActualValue] = useState<string>('');
  const [plannedDate, setPlannedDate] = useState<string>('');
  const [actualDate, setActualDate] = useState<string>('');
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [applicationDate, setApplicationDate] = useState<string>('');
  const [workingSegment, setWorkingSegment] = useState<string>('working');
  const [hasHardCopy, setHasHardCopy] = useState<boolean>(true);
  const [hasSoftCopy, setHasSoftCopy] = useState<boolean>(true);
  const [isExcluded, setIsExcluded] = useState<boolean>(false);
  const [exclusionReason, setExclusionReason] = useState<string>('');
  const [statusOverride, setStatusOverride] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [existingRecords, setExistingRecords] = useState<SupplementalRecordItem[]>([]);
  const [loadingRecs, setLoadingRecs] = useState<boolean>(false);

  // =========================================================================
  // TAB 2 STATE — CONTRACT SCOPES & RATES
  // =========================================================================
  const [editScopeCode, setEditScopeCode] = useState<VendorScopeCode>(activeScope);
  const [scopeForm, setScopeForm] = useState<any>({});

  // =========================================================================
  // TAB 3 STATE — KPI RULES & GOVERNANCE WARNINGS
  // =========================================================================
  const [editKpiCode, setEditKpiCode] = useState<string>('');
  const [onlyUnverified, setOnlyUnverified] = useState<boolean>(false);
  const [ruleForm, setRuleForm] = useState<any>({});
  const [showRecRuleDesc, setShowRecRuleDesc] = useState<boolean>(false);
  const [expandedWarningId, setExpandedWarningId] = useState<number | null>(null);

  // Sync defaults on scope/focus changes
  useEffect(() => {
    setRecMonth(selectedMonth);
  }, [selectedMonth]);

  useEffect(() => {
    if (focusKpiCode) {
      const target = rules.find(r => r.kpi_code === focusKpiCode);
      if (target) {
        setEditKpiCode(target.kpi_code);
        setRecScope(target.scope_code);
        setRecKpiCode(target.kpi_code);
        setEditScopeCode(target.scope_code);
      }
    }
  }, [focusKpiCode, rules]);

  useEffect(() => {
    if (!recScopeRules.some(r => r.kpi_code === recKpiCode) && recScopeRules.length > 0) {
      setRecKpiCode(recScopeRules[0].kpi_code);
    }
  }, [recScope, recScopeRules, recKpiCode]);

  useEffect(() => {
    if (!editKpiCode && rules.length > 0) {
      setEditKpiCode(rules[0].kpi_code);
    }
  }, [rules, editKpiCode]);

  const loadExistingRecords = async (sc: string, kc: string) => {
    if (!kc) return;
    setLoadingRecs(true);
    try {
      const res = await apiRequest<{ data: SupplementalRecordItem[] }>(
        `/vendor-kpi/records?year=${selectedYear}&scope=${encodeURIComponent(sc)}&kpi_code=${encodeURIComponent(kc)}`
      );
      setExistingRecords(res.data || []);
    } catch {
      setExistingRecords([]);
    } finally {
      setLoadingRecs(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'input' && recKpiCode) {
      loadExistingRecords(recScope, recKpiCode);
    }
  }, [activeTab, recScope, recKpiCode, selectedYear]);

  useEffect(() => {
    const sc = scopes.find(s => s.scope_code === editScopeCode);
    if (sc) {
      setScopeForm({
        contract_unit_count: sc.contract_unit_count,
        contract_start_date: sc.contract_start_date,
        contract_end_date: sc.contract_end_date,
        monthly_unit_rate: sc.monthly_unit_rate || '',
        avg_monthly_unit_rate: sc.avg_monthly_unit_rate || '',
        total_contract_value: sc.total_contract_value || '',
        operating_hours_per_day: sc.operating_hours_per_day || '',
        operating_hours_verified: sc.operating_hours_verified === 1,
        contract_version: sc.contract_version || 'v1.0',
        effective_date: sc.effective_date || '2026-01-01',
        notes: sc.notes || ''
      });
    }
  }, [editScopeCode, scopes]);

  useEffect(() => {
    const r = rules.find(x => x.kpi_code === editKpiCode);
    if (r) {
      setRuleForm({
        evaluation_frequency: r.evaluation_frequency,
        penalty_evaluation_frequency: r.penalty_evaluation_frequency,
        target_value: r.target_value ?? '',
        target_display: r.target_display,
        tolerance_days: r.tolerance_days ?? '',
        tolerance_text: r.tolerance_text || '',
        penalty_rule_type: r.penalty_rule_type,
        penalty_multiplier: r.penalty_multiplier ?? '',
        penalty_formula_text: r.penalty_formula_text,
        contractual_exclusions: r.contractual_exclusions || '',
        verification_status: r.verification_status,
        verification_note: r.verification_note || '',
        effective_date: r.effective_date || '2026-01-01'
      });
    }
  }, [editKpiCode, rules]);

  const activeRecRule = recScopeRules.find(r => r.kpi_code === recKpiCode);
  const isScheduleKpi = ['APX-01', 'VTX-01', 'KNX-L01', 'KNX-E01'].includes(recKpiCode);
  const isResponseKpi = ['APX-02', 'VTX-02', 'KNX-E02'].includes(recKpiCode);
  const isReportSubmissionKpi = false;
  const is48hReportKpi = false;
  const isPjk3Kpi = false;
  const isCoverageKpi = false;

  const filteredRules = useMemo(() => {
    return onlyUnverified ? rules.filter(r => r.verification_status === 'unverified') : rules;
  }, [rules, onlyUnverified]);

  const openWarningsCount = validationWarnings.filter(w => !w.resolved).length;

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const recordType = isPjk3Kpi
        ? 'certificate'
        : isScheduleKpi
        ? 'schedule'
        : isReportSubmissionKpi || is48hReportKpi
        ? 'submission'
        : isCoverageKpi
        ? 'audit'
        : 'metric';

      await apiRequest('/vendor-kpi/records', {
        method: 'POST',
        body: JSON.stringify({
          scope_code: recScope,
          kpi_code: recKpiCode,
          period_year: selectedYear,
          period_month: recMonth,
          unit_code: unitCode || null,
          record_type: recordType,
          actual_value: actualValue !== '' ? actualValue : null,
          planned_date: plannedDate || null,
          actual_date: actualDate || null,
          expiry_date: expiryDate || null,
          application_date: applicationDate || null,
          working_hours_segment: isResponseKpi ? workingSegment : null,
          has_hard_copy: null,
          has_soft_copy: null,
          is_excluded: isExcluded,
          exclusion_reason: isExcluded ? exclusionReason : null,
          status_override: statusOverride || null,
          notes: notes || null
        })
      });

      setUnitCode('');
      setActualValue('');
      setPlannedDate('');
      setActualDate('');
      setExpiryDate('');
      setApplicationDate('');
      setIsExcluded(false);
      setExclusionReason('');
      setStatusOverride('');
      setNotes('');
      setFeedback({ type: 'ok', msg: `Supplemental KPI record saved for ${recKpiCode}.` });
      await loadExistingRecords(recScope, recKpiCode);
      await onSaved();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal menyimpan data KPI tambahan.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (id: number) => {
    setFeedback(null);
    try {
      await apiRequest(`/vendor-kpi/records/${id}`, { method: 'DELETE' });
      await loadExistingRecords(recScope, recKpiCode);
      await onSaved();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal menghapus catatan KPI.' });
    }
  };

  const handleSaveScope = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest(`/vendor-kpi/scopes/${editScopeCode}`, {
        method: 'PATCH',
        body: JSON.stringify(scopeForm)
      });
      setFeedback({ type: 'ok', msg: `Contract configuration saved for ${SCOPE_SHORT_LABELS[editScopeCode]}.` });
      await onSaved();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal memperbarui konfigurasi kontrak.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editKpiCode) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest(`/vendor-kpi/rules/${editKpiCode}`, {
        method: 'PATCH',
        body: JSON.stringify(ruleForm)
      });
      setFeedback({ type: 'ok', msg: `KPI rule ${editKpiCode} updated successfully.` });
      await onSaved();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Gagal memperbarui aturan KPI.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Workspace Tab Header */}
      <div className="bg-white dark:bg-[#0F1B2D] border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px] overflow-hidden">
        <div className="px-4 pt-2 pb-0 border-b border-[#E2E8F0] dark:border-[#243B55]">
          <div className="flex items-center gap-1 overflow-x-auto -mb-px text-xs">
            <button
              type="button"
              onClick={() => {
                onChangeTab('input');
                setFeedback(null);
              }}
              className={`px-3.5 py-2.5 font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'input'
                  ? 'border-[#2563EB] text-[#0F172A] dark:text-[#F0FDFA]'
                  : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F0FDFA]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Input Data
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeTab('scopes');
                setFeedback(null);
              }}
              className={`px-3.5 py-2.5 font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'scopes'
                  ? 'border-[#2563EB] text-[#0F172A] dark:text-[#F0FDFA]'
                  : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F0FDFA]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Tarif Kontrak
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeTab('rules');
                setFeedback(null);
              }}
              className={`px-3.5 py-2.5 font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'rules'
                  ? 'border-[#2563EB] text-[#0F172A] dark:text-[#F0FDFA]'
                  : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F0FDFA]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Aturan KPI
              {openWarningsCount > 0 && (
                <span className="font-mono text-[11px] font-semibold text-[#B45309] dark:text-[#FBBF24]">
                  ({openWarningsCount})
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="p-4 text-xs space-y-4">
          {feedback && (
            <div
              className={`p-2.5 rounded-[6px] border flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#15803D] dark:text-[#4ADE80]'
                  : 'bg-[#DC2626]/10 border-[#DC2626]/30 text-[#B91C1C] dark:text-[#F87171]'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.msg}</span>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 1 — INPUT SUPPLEMENTAL KPI DATA                             */}
          {/* =============================================================== */}
          {activeTab === 'input' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <form onSubmit={handleSaveRecord} className="xl:col-span-7 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Contract Scope
                    </label>
                    <select
                      value={recScope}
                      onChange={e => setRecScope(e.target.value as VendorScopeCode)}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    >
                      {SCOPE_ORDER.map(sc => (
                        <option key={sc} value={sc}>{SCOPE_SHORT_LABELS[sc]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Target KPI
                    </label>
                    <select
                      value={recKpiCode}
                      onChange={e => setRecKpiCode(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    >
                      {recScopeRules.map(r => (
                        <option key={r.kpi_code} value={r.kpi_code}>
                          {r.kpi_code} — {r.kpi_name} ({r.evaluation_frequency})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {activeRecRule && (
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        Target: <strong className="text-[#0F172A] dark:text-[#F0FDFA]">{activeRecRule.target_display}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRecRuleDesc(prev => !prev)}
                        className="text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer shrink-0"
                      >
                        {showRecRuleDesc ? 'Sembunyikan' : 'Detail aturan'}
                      </button>
                    </div>
                    {showRecRuleDesc && (
                      <p className="p-2.5 rounded-[5px] bg-[#F8FAFC] dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#243B55] text-[#475569] dark:text-[#9FB9D3] leading-relaxed">
                        {activeRecRule.contractual_description}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Reporting Month ({selectedYear})
                    </label>
                    <select
                      value={recMonth}
                      onChange={e => setRecMonth(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    >
                      {MONTH_NAMES.map((m, idx) => (
                        <option key={m} value={idx + 1}>{m} {selectedYear}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Unit Code (Optional)
                    </label>
                    <input
                      list="workspace-kpi-units"
                      value={unitCode}
                      onChange={e => setUnitCode(e.target.value)}
                      placeholder="e.g. EL-NW-01 or ES-NW-01"
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    />
                    <datalist id="workspace-kpi-units">
                      {(unitsByScope[recScope] || []).map(u => (
                        <option key={u} value={u} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Status Override
                    </label>
                    <select
                      value={statusOverride}
                      onChange={e => setStatusOverride(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    >
                      <option value="">Auto-Evaluate</option>
                      <option value="Compliant">Compliant</option>
                      <option value="Breached">Breached</option>
                      <option value="In Progress">In Progress</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {isScheduleKpi && (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Planned Schedule / Due Date
                        </label>
                        <input
                          type="date"
                          value={plannedDate}
                          onChange={e => setPlannedDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Actual Completion Date
                        </label>
                        <input
                          type="date"
                          value={actualDate}
                          onChange={e => setActualDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                    </>
                  )}

                  {isResponseKpi && (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Callout Time Segment
                        </label>
                        <select
                          value={workingSegment}
                          onChange={e => setWorkingSegment(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        >
                          <option value="working">Working Hours</option>
                          <option value="non_working">Outside Working Hours</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Actual Response Time (Minutes)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={actualValue}
                          onChange={e => setActualValue(e.target.value)}
                          placeholder="e.g. 18"
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                        />
                      </div>
                    </>
                  )}

                  {isReportSubmissionKpi && (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Contractual Due Date (Optional)
                        </label>
                        <input
                          type="date"
                          value={plannedDate}
                          onChange={e => setPlannedDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Actual Submission Date
                        </label>
                        <input
                          type="date"
                          value={actualDate}
                          onChange={e => setActualDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                      {false && (
                        <div className="sm:col-span-2 flex items-center gap-4">
                          <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F172A] dark:text-[#F0FDFA]">
                            <input
                              type="checkbox"
                              checked={hasHardCopy}
                              onChange={e => setHasHardCopy(e.target.checked)}
                            />
                            Hard Copy Submitted
                          </label>
                          <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F172A] dark:text-[#F0FDFA]">
                            <input
                              type="checkbox"
                              checked={hasSoftCopy}
                              onChange={e => setHasSoftCopy(e.target.checked)}
                            />
                            Soft Copy Submitted
                          </label>
                        </div>
                      )}
                    </>
                  )}

                  {is48hReportKpi && (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Submission Turnaround (Hours)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={actualValue}
                          onChange={e => setActualValue(e.target.value)}
                          placeholder="e.g. 24 (limit 48h)"
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Submission Date
                        </label>
                        <input
                          type="date"
                          value={actualDate}
                          onChange={e => setActualDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                    </>
                  )}

                  {isPjk3Kpi && (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Certificate Expiry Date
                        </label>
                        <input
                          type="date"
                          value={expiryDate}
                          onChange={e => setExpiryDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Renewal Application Date (≥3m prior)
                        </label>
                        <input
                          type="date"
                          value={applicationDate}
                          onChange={e => setApplicationDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                    </>
                  )}

                  {isCoverageKpi && (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Completed Units Count
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={actualValue}
                          onChange={e => setActualValue(e.target.value)}
                          placeholder="e.g. 147"
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Audit / Cleaning Date
                        </label>
                        <input
                          type="date"
                          value={actualDate}
                          onChange={e => setActualDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                    </>
                  )}

                  {!isScheduleKpi && !isResponseKpi && !isReportSubmissionKpi && !is48hReportKpi && !isPjk3Kpi && !isCoverageKpi && (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Measured Value / Noncompliance Count
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={actualValue}
                          onChange={e => setActualValue(e.target.value)}
                          placeholder="0 = compliant, >0 = breach"
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                          Event / Log Date
                        </label>
                        <input
                          type="date"
                          value={actualDate}
                          onChange={e => setActualDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F172A] dark:text-[#F0FDFA]">
                    <input
                      type="checkbox"
                      checked={isExcluded}
                      onChange={e => setIsExcluded(e.target.checked)}
                    />
                    Mark as Contractually Excluded
                  </label>
                  {isExcluded && (
                    <input
                      type="text"
                      value={exclusionReason}
                      onChange={e => setExclusionReason(e.target.value)}
                      placeholder="Exclusion reason (e.g., first-party requested reschedule)"
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    />
                  )}
                  <input
                    type="text"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Reference notes (Audit Ref #, BA #, Ticket #)"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Supplemental Record'}
                  </button>
                </div>
              </form>

              {/* Right Column: Logged Records for Selected KPI */}
              <div className="xl:col-span-5 border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px] overflow-hidden">
                <div className="px-3.5 py-2.5 bg-[#F8FAFC] dark:bg-[#132238] border-b border-[#E2E8F0] dark:border-[#243B55] flex items-center justify-between">
                  <span className="font-semibold text-[#0F172A] dark:text-[#F0FDFA]">
                    Logged Records — {recKpiCode} ({selectedYear})
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {existingRecords.length} item{existingRecords.length === 1 ? '' : 's'}
                  </span>
                </div>
                {loadingRecs ? (
                  <div className="p-6 text-center text-[#64748B]">Loading records...</div>
                ) : existingRecords.length === 0 ? (
                  <div className="p-6 text-center text-[#64748B] dark:text-[#94A3B8]">
                    No supplemental records logged yet for {recKpiCode} in {selectedYear}.
                  </div>
                ) : (
                  <div className="max-h-[380px] overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#243B55]">
                    {existingRecords.map(rec => (
                      <div key={rec.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] text-[#0F172A] dark:text-[#F0FDFA]">
                            {rec.period_month ? MONTH_NAMES[rec.period_month - 1] : 'Annual'} {rec.period_year}
                            {rec.unit_code ? ` · ${rec.unit_code}` : ''}
                            {rec.actual_value !== null ? ` · Val: ${rec.actual_value}` : ''}
                            {rec.planned_date ? ` · Plan: ${rec.planned_date}` : ''}
                            {rec.actual_date ? ` · Act: ${rec.actual_date}` : ''}
                            {rec.expiry_date ? ` · Exp: ${rec.expiry_date}` : ''}
                            {rec.is_excluded === 1 ? ' · [EXCLUDED]' : ''}
                          </div>
                          {rec.notes && (
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                              {rec.notes}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(rec.id)}
                          className="p-1.5 rounded-[4px] text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer shrink-0"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2 — CONTRACT SCOPES & RATES                                 */}
          {/* =============================================================== */}
          {activeTab === 'scopes' && (
            <form onSubmit={handleSaveScope} className="space-y-4 max-w-4xl">
              <div className="flex flex-wrap gap-2">
                {SCOPE_ORDER.map(sc => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => {
                      setEditScopeCode(sc);
                      setFeedback(null);
                    }}
                    className={`px-3.5 py-2 rounded-[4px] border text-xs font-medium cursor-pointer ${
                      editScopeCode === sc
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white dark:bg-[#132238] border-[#E2E8F0] dark:border-[#243B55] text-[#475569] dark:text-[#9FB9D3]'
                    }`}
                  >
                    {SCOPE_SHORT_LABELS[sc]}
                  </button>
                ))}
              </div>

              <div className="p-3 rounded-[6px] bg-[#F8FAFC] dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#243B55] flex items-center justify-between">
                <span className="text-[#475569] dark:text-[#9FB9D3]">
                  Verified Active Units in Asset Master ({SCOPE_SHORT_LABELS[editScopeCode]}):
                </span>
                <span className="font-mono font-bold text-[#0F172A] dark:text-[#F0FDFA]">
                  {activeUnitCounts[editScopeCode] || 0} units
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Contractual Unit Count
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={scopeForm.contract_unit_count ?? ''}
                    onChange={e => setScopeForm({ ...scopeForm, contract_unit_count: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Contract Start Date
                  </label>
                  <input
                    type="date"
                    value={scopeForm.contract_start_date || ''}
                    onChange={e => setScopeForm({ ...scopeForm, contract_start_date: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Contract End Date
                  </label>
                  <input
                    type="date"
                    value={scopeForm.contract_end_date || ''}
                    onChange={e => setScopeForm({ ...scopeForm, contract_end_date: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Monthly Unit Rate (IDR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={scopeForm.monthly_unit_rate ?? ''}
                    onChange={e => setScopeForm({ ...scopeForm, monthly_unit_rate: e.target.value })}
                    placeholder="e.g. 4500000"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Avg Monthly Unit Rate (IDR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={scopeForm.avg_monthly_unit_rate ?? ''}
                    onChange={e => setScopeForm({ ...scopeForm, avg_monthly_unit_rate: e.target.value })}
                    placeholder="e.g. 5200000"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Total Contract Value (IDR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={scopeForm.total_contract_value ?? ''}
                    onChange={e => setScopeForm({ ...scopeForm, total_contract_value: e.target.value })}
                    placeholder="e.g. 1200000000"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Operating Hours / Day (1–24)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    step="0.5"
                    value={scopeForm.operating_hours_per_day ?? ''}
                    onChange={e => setScopeForm({ ...scopeForm, operating_hours_per_day: e.target.value })}
                    placeholder="e.g. 14 or 24"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Contract Version
                  </label>
                  <input
                    type="text"
                    value={scopeForm.contract_version || ''}
                    onChange={e => setScopeForm({ ...scopeForm, contract_version: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  />
                </div>
                <label className="inline-flex items-center gap-2 py-2 cursor-pointer text-[#0F172A] dark:text-[#F0FDFA]">
                  <input
                    type="checkbox"
                    checked={Boolean(scopeForm.operating_hours_verified)}
                    onChange={e => setScopeForm({ ...scopeForm, operating_hours_verified: e.target.checked })}
                  />
                  Verify Operating Hours
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                  Contract Governance Notes
                </label>
                <textarea
                  rows={2}
                  value={scopeForm.notes || ''}
                  onChange={e => setScopeForm({ ...scopeForm, notes: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Contract Scope Configuration'}
              </button>
            </form>
          )}

          {/* =============================================================== */}
          {/* TAB 3 — KPI RULES & 10 GOVERNANCE WARNINGS                      */}
          {/* =============================================================== */}
          {activeTab === 'rules' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left: Rule Editor */}
              <form onSubmit={handleSaveRule} className="xl:col-span-7 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <select
                    value={editKpiCode}
                    onChange={e => {
                      setEditKpiCode(e.target.value);
                      setFeedback(null);
                    }}
                    className="flex-1 px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  >
                    {filteredRules.map(r => (
                      <option key={r.kpi_code} value={r.kpi_code}>
                        {r.kpi_code} · [{SCOPE_SHORT_LABELS[r.scope_code]}] {r.kpi_name}
                        {r.verification_status === 'unverified' ? ' (UNVERIFIED)' : ''}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer text-[#0F172A] dark:text-[#F0FDFA]">
                    <input
                      type="checkbox"
                      checked={onlyUnverified}
                      onChange={e => setOnlyUnverified(e.target.checked)}
                    />
                    Unverified Only
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Verification Status
                    </label>
                    <select
                      value={ruleForm.verification_status || 'verified'}
                      onChange={e => setRuleForm({ ...ruleForm, verification_status: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    >
                      <option value="verified">Verified</option>
                      <option value="unverified">Unverified (Hold Breach/Penalty)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Evaluation Period
                    </label>
                    <select
                      value={ruleForm.evaluation_frequency || 'Monthly'}
                      onChange={e => setRuleForm({ ...ruleForm, evaluation_frequency: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    >
                      {['Monthly', 'Quarterly', 'Semiannual', 'Yearly', 'Unverified'].map(f => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Penalty Evaluation Basis
                    </label>
                    <select
                      value={ruleForm.penalty_evaluation_frequency || 'Monthly'}
                      onChange={e => setRuleForm({ ...ruleForm, penalty_evaluation_frequency: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    >
                      {['Monthly', 'Quarterly', 'Semiannual', 'Yearly', 'Unverified'].map(f => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Numeric Target Value
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={ruleForm.target_value ?? ''}
                      onChange={e => setRuleForm({ ...ruleForm, target_value: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Target Display Label
                    </label>
                    <input
                      type="text"
                      value={ruleForm.target_display || ''}
                      onChange={e => setRuleForm({ ...ruleForm, target_display: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Tolerance Days
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={ruleForm.tolerance_days ?? ''}
                      onChange={e => setRuleForm({ ...ruleForm, tolerance_days: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Penalty Calculation Rule
                    </label>
                    <select
                      value={ruleForm.penalty_rule_type || 'unverified_formula'}
                      onChange={e => setRuleForm({ ...ruleForm, penalty_rule_type: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                    >
                      <option value="unverified_formula">Unverified / Pending Formula</option>
                      <option value="excess_x_avg_unit_rate_pct">Excess × Avg Unit Rate × Multiplier</option>
                      <option value="excess_x_monthly_unit_rate_pct">Excess × Monthly Unit Rate × Multiplier</option>
                      <option value="count_x_monthly_unit_rate_pct">Applicable Count × Monthly Unit Rate × Multiplier</option>
                      <option value="unique_units_x_monthly_unit_rate_pct">Unique Units × Monthly Unit Rate × Multiplier</option>
                      <option value="fixed_per_incident">Fixed IDR per Incident</option>
                      <option value="fixed_per_late_item">Fixed IDR per Late Item</option>
                      <option value="availability_shortfall">Availability Deficit × Op. Hours × IDR</option>
                      <option value="late_days_x_contract_value_pct">Late Days × Multiplier × Contract Value</option>
                      <option value="count_x_contract_value_pct">Cases × Multiplier × Contract Value</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                      Multiplier (e.g. 0.25, 0.002, or 1000000)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={ruleForm.penalty_multiplier ?? ''}
                      onChange={e => setRuleForm({ ...ruleForm, penalty_multiplier: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Penalty Formula Description
                  </label>
                  <input
                    type="text"
                    value={ruleForm.penalty_formula_text || ''}
                    onChange={e => setRuleForm({ ...ruleForm, penalty_formula_text: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Verification Note
                  </label>
                  <input
                    type="text"
                    value={ruleForm.verification_note || ''}
                    onChange={e => setRuleForm({ ...ruleForm, verification_note: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : `Save KPI Rule (${editKpiCode})`}
                </button>
              </form>

              {/* Right: Compact Collapsible Contract Validation Checks */}
              <div className="xl:col-span-5 border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px] overflow-hidden">
                <div className="px-3.5 py-2.5 bg-[#F8FAFC] dark:bg-[#132238] border-b border-[#E2E8F0] dark:border-[#243B55] flex items-center justify-between">
                  <span className="font-semibold text-[#0F172A] dark:text-[#F0FDFA]">
                    Item Perlu Verifikasi
                  </span>
                  <span className="font-mono text-[11px] text-[#B45309] dark:text-[#FBBF24]">
                    {openWarningsCount}/{validationWarnings.length}
                  </span>
                </div>
                <div className="max-h-[430px] overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#243B55]">
                  {validationWarnings.map(w => {
                    const isOpen = expandedWarningId === w.id;
                    return (
                      <div key={w.id} className="px-3.5 py-2.5 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedWarningId(isOpen ? null : w.id)}
                            className="flex items-start gap-2 min-w-0 text-left cursor-pointer"
                          >
                            {w.resolved ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                            )}
                            <span className="font-medium text-[#0F172A] dark:text-[#F0FDFA]">
                              {w.title}
                            </span>
                          </button>
                          {!w.resolved && (
                            <button
                              type="button"
                              onClick={() => {
                                if (w.kpiCode) {
                                  setEditKpiCode(w.kpiCode);
                                } else {
                                  setEditScopeCode(w.scopeCode);
                                  onChangeTab('scopes');
                                }
                              }}
                              className="text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline shrink-0 cursor-pointer"
                            >
                              Atur
                            </button>
                          )}
                        </div>
                        {isOpen && (
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] pl-5 leading-snug">
                            {w.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
