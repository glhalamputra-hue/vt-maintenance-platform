import React, { useEffect, useMemo, useState } from 'react';
import { Trash2, CheckCircle2, AlertTriangle, Save } from 'lucide-react';
import { Modal } from '../common/Modal';
import { apiRequest } from '../../services/api';
import {
  ContractScopeMaster,
  CorrectiveActionItem,
  EvaluatedKpiItem,
  KpiRuleMaster,
  PenaltyItemRow,
  SCOPE_ORDER,
  SCOPE_SHORT_LABELS,
  SupplementalRecordItem,
  VendorScopeCode,
  formatIdr
} from '../../types/vendorKpi';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ============================================================================
// 1. SUPPLEMENTAL KPI RECORD MODAL (CPSI, PJK3, Cleaning, PM Schedules, etc.)
// ============================================================================
interface SupplementalRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialScope: VendorScopeCode;
  initialKpiCode?: string | null;
  selectedYear: number;
  selectedMonth: number;
  rules: KpiRuleMaster[];
  unitsByScope: Record<VendorScopeCode, string[]>;
  onSaved: () => void;
}

export const SupplementalRecordModal: React.FC<SupplementalRecordModalProps> = ({
  isOpen,
  onClose,
  initialScope,
  initialKpiCode,
  selectedYear,
  selectedMonth,
  rules,
  unitsByScope,
  onSaved
}) => {
  const [scopeCode, setScopeCode] = useState<VendorScopeCode>(initialScope);
  const scopeRules = useMemo(() => rules.filter(r => r.scope_code === scopeCode), [rules, scopeCode]);
  const [kpiCode, setKpiCode] = useState<string>(initialKpiCode || '');
  const [periodMonth, setPeriodMonth] = useState<number>(selectedMonth);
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
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setScopeCode(initialScope);
    setPeriodMonth(selectedMonth);
    const matching = rules.filter(r => r.scope_code === initialScope);
    if (initialKpiCode && matching.some(r => r.kpi_code === initialKpiCode)) {
      setKpiCode(initialKpiCode);
    } else if (matching.length > 0) {
      setKpiCode(matching[0].kpi_code);
    }
    setError(null);
  }, [isOpen, initialScope, initialKpiCode, selectedMonth, rules]);

  useEffect(() => {
    if (!isOpen) return;
    if (!scopeRules.some(r => r.kpi_code === kpiCode) && scopeRules.length > 0) {
      setKpiCode(scopeRules[0].kpi_code);
    }
  }, [scopeCode, scopeRules, kpiCode, isOpen]);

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
    if (isOpen && kpiCode) {
      loadExistingRecords(scopeCode, kpiCode);
    }
  }, [isOpen, scopeCode, kpiCode, selectedYear]);

  const activeRule = scopeRules.find(r => r.kpi_code === kpiCode);
  const isScheduleKpi = ['APX-01', 'VTX-01', 'KNX-L01', 'KNX-E01'].includes(kpiCode);
  const isResponseKpi = ['APX-02', 'VTX-02', 'KNX-E02'].includes(kpiCode);
  const isReportSubmissionKpi = false;
  const is48hReportKpi = false;
  const isPjk3Kpi = false;
  const isCoverageKpi = false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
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
          scope_code: scopeCode,
          kpi_code: kpiCode,
          period_year: selectedYear,
          period_month: periodMonth,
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

      await loadExistingRecords(scopeCode, kpiCode);
      onSaved();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan catatan KPI.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (id: number) => {
    try {
      await apiRequest(`/vendor-kpi/records/${id}`, { method: 'DELETE' });
      await loadExistingRecords(scopeCode, kpiCode);
      onSaved();
    } catch (err: any) {
      setError(err?.message || 'Gagal menghapus catatan.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Input Supplemental KPI Data"
      subtitle={`Log planned PM schedules, response times, audits, PJK3 certificates, cleaning, or reports (${selectedYear})`}
      maxWidth="xl"
    >
      <div className="space-y-4 text-xs">
        {error && (
          <div className="p-2.5 rounded-[6px] bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#B91C1C] dark:text-[#F87171]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                Contract Scope
              </label>
              <select
                value={scopeCode}
                onChange={e => setScopeCode(e.target.value as VendorScopeCode)}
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
                value={kpiCode}
                onChange={e => setKpiCode(e.target.value)}
                className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
              >
                {scopeRules.map(r => (
                  <option key={r.kpi_code} value={r.kpi_code}>
                    {r.kpi_code} — {r.kpi_name} ({r.evaluation_frequency})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeRule && (
            <div className="p-2.5 rounded-[6px] bg-[#F8FAFC] dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#243B55] text-[11px] text-[#475569] dark:text-[#9FB9D3]">
              <strong className="text-[#0F172A] dark:text-[#F0FDFA]">Target:</strong> {activeRule.target_display} ·{' '}
              {activeRule.contractual_description}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                Reporting Month ({selectedYear})
              </label>
              <select
                value={periodMonth}
                onChange={e => setPeriodMonth(Number(e.target.value))}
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
                list="vendor-kpi-unit-options"
                value={unitCode}
                onChange={e => setUnitCode(e.target.value)}
                placeholder="e.g. EL-NW-01 or ES-NW-01"
                className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
              />
              <datalist id="vendor-kpi-unit-options">
                {(unitsByScope[scopeCode] || []).map(u => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                Status Override (Optional)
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

          {/* Adaptive fields by KPI type */}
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
                    Actual Response Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={actualValue}
                    onChange={e => setActualValue(e.target.value)}
                    placeholder="e.g. 18"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  />
                </div>
              </>
            )}

            {isReportSubmissionKpi && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Contractual Due Date (Optional override)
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
                    Actual Report Submission Date
                  </label>
                  <input
                    type="date"
                    value={actualDate}
                    onChange={e => setActualDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                  />
                </div>
                {false && (
                  <div className="sm:col-span-2 flex items-center gap-4 pt-1">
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
                    Submission Turnaround (Hours After Incident)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={actualValue}
                    onChange={e => setActualValue(e.target.value)}
                    placeholder="e.g. 24 (limit 48h)"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                    Renewal Application Date (Must be ≥3m prior)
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
                    step="1"
                    value={actualValue}
                    onChange={e => setActualValue(e.target.value)}
                    placeholder="e.g. 45"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                    step="1"
                    value={actualValue}
                    onChange={e => setActualValue(e.target.value)}
                    placeholder="0 for compliant, >0 for breach"
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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

          {/* Contractual exclusion toggle & notes */}
          <div className="space-y-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#0F172A] dark:text-[#F0FDFA]">
              <input
                type="checkbox"
                checked={isExcluded}
                onChange={e => setIsExcluded(e.target.checked)}
              />
              Mark as Contractually Excluded (e.g., first-party requested reschedule or external cause)
            </label>
            {isExcluded && (
              <input
                type="text"
                value={exclusionReason}
                onChange={e => setExclusionReason(e.target.value)}
                placeholder="Reason for contractual exclusion..."
                className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
              />
            )}
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Optional reference notes (e.g., Audit Ref #, BA #, Ticket #)"
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] text-[#475569] dark:text-[#9FB9D3] font-medium cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[4px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save KPI Record'}
            </button>
          </div>
        </form>

        {/* Logged Records for selected KPI */}
        <div className="border-t border-[#E2E8F0] dark:border-[#243B55] pt-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8] mb-2">
            Logged Records for {kpiCode} ({selectedYear}) — {existingRecords.length}
          </div>
          {loadingRecs ? (
            <div className="text-[#64748B] py-3">Loading records...</div>
          ) : existingRecords.length === 0 ? (
            <div className="text-[#64748B] dark:text-[#94A3B8] py-3 border border-dashed border-[#CBD5E1] dark:border-[#334155] rounded-[6px] text-center">
              No supplemental records logged yet for {kpiCode} in {selectedYear}.
            </div>
          ) : (
            <div className="max-h-44 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#243B55] border border-[#E2E8F0] dark:border-[#243B55] rounded-[6px]">
              {existingRecords.map(rec => (
                <div key={rec.id} className="px-3 py-2 flex items-center justify-between gap-2">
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
                      <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        {rec.notes}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecord(rec.id)}
                    className="p-1 rounded-[4px] text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer shrink-0"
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
    </Modal>
  );
};

// ============================================================================
// 2. CONTRACT CONFIGURATION & KPI RULE VERIFICATION MODAL
// ============================================================================
interface ContractConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'scopes' | 'rules';
  focusKpiCode?: string | null;
  scopes: ContractScopeMaster[];
  rules: KpiRuleMaster[];
  activeUnitCounts: Record<VendorScopeCode, number>;
  onSaved: () => void;
}

export const ContractConfigModal: React.FC<ContractConfigModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'scopes',
  focusKpiCode,
  scopes,
  rules,
  activeUnitCounts,
  onSaved
}) => {
  const [tab, setTab] = useState<'scopes' | 'rules'>(initialTab);
  const [selectedScopeCode, setSelectedScopeCode] = useState<VendorScopeCode>('apex-elevator');
  const [selectedKpiCode, setSelectedKpiCode] = useState<string>('');
  const [onlyUnverified, setOnlyUnverified] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Scope form state
  const [scopeForm, setScopeForm] = useState<any>({});
  // Rule form state
  const [ruleForm, setRuleForm] = useState<any>({});

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setFeedback(null);
    if (focusKpiCode) {
      const targetRule = rules.find(r => r.kpi_code === focusKpiCode);
      if (targetRule) {
        setSelectedKpiCode(targetRule.kpi_code);
        setTab('rules');
      }
    } else if (!selectedKpiCode && rules.length > 0) {
      setSelectedKpiCode(rules[0].kpi_code);
    }
  }, [isOpen, initialTab, focusKpiCode, rules]);

  useEffect(() => {
    const sc = scopes.find(s => s.scope_code === selectedScopeCode);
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
  }, [selectedScopeCode, scopes, isOpen]);

  useEffect(() => {
    const r = rules.find(x => x.kpi_code === selectedKpiCode);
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
  }, [selectedKpiCode, rules, isOpen]);

  const filteredRules = useMemo(() => {
    return onlyUnverified ? rules.filter(r => r.verification_status === 'unverified') : rules;
  }, [rules, onlyUnverified]);

  const saveScope = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest(`/vendor-kpi/scopes/${selectedScopeCode}`, {
        method: 'PATCH',
        body: JSON.stringify(scopeForm)
      });
      setFeedback({ type: 'ok', msg: 'Contract scope configuration saved.' });
      onSaved();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Failed to update contract scope.' });
    } finally {
      setSaving(false);
    }
  };

  const saveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKpiCode) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest(`/vendor-kpi/rules/${selectedKpiCode}`, {
        method: 'PATCH',
        body: JSON.stringify(ruleForm)
      });
      setFeedback({ type: 'ok', msg: `Rule ${selectedKpiCode} updated.` });
      onSaved();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'Failed to update KPI rule.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Contract Configuration & KPI Rules Governance"
      subtitle="Configure contract rates, verified operating hours, contract dates, and verify ambiguous contractual KPI rules"
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] dark:border-[#243B55] -mt-1">
          <button
            type="button"
            onClick={() => {
              setTab('scopes');
              setFeedback(null);
            }}
            className={`px-3 py-2 font-medium border-b-2 cursor-pointer ${
              tab === 'scopes'
                ? 'border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA]'
                : 'border-transparent text-[#475569] dark:text-[#9FB9D3]'
            }`}
          >
            Contract Scopes & Rates (4)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('rules');
              setFeedback(null);
            }}
            className={`px-3 py-2 font-medium border-b-2 cursor-pointer ${
              tab === 'rules'
                ? 'border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA]'
                : 'border-transparent text-[#475569] dark:text-[#9FB9D3]'
            }`}
          >
            KPI Rules & Verification ({rules.length})
          </button>
        </div>

        {feedback && (
          <div
            className={`p-2.5 rounded-[6px] border flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#15803D] dark:text-[#4ADE80]'
                : 'bg-[#DC2626]/10 border-[#DC2626]/30 text-[#B91C1C] dark:text-[#F87171]'
            }`}
          >
            {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{feedback.msg}</span>
          </div>
        )}

        {tab === 'scopes' ? (
          <form onSubmit={saveScope} className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {SCOPE_ORDER.map(sc => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    setSelectedScopeCode(sc);
                    setFeedback(null);
                  }}
                  className={`px-3 py-1.5 rounded-[4px] border text-xs font-medium cursor-pointer ${
                    selectedScopeCode === sc
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white dark:bg-[#132238] border-[#E2E8F0] dark:border-[#243B55] text-[#475569] dark:text-[#9FB9D3]'
                  }`}
                >
                  {SCOPE_SHORT_LABELS[sc]}
                </button>
              ))}
            </div>

            <div className="p-2.5 rounded-[6px] bg-[#F8FAFC] dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#243B55] flex items-center justify-between">
              <span className="text-[#475569] dark:text-[#9FB9D3]">
                Verified Active Units in Asset Master:
              </span>
              <span className="font-mono font-bold text-[#0F172A] dark:text-[#F0FDFA]">
                {activeUnitCounts[selectedScopeCode] || 0} units
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                  Contractual Unit Count
                </label>
                <input
                  type="number"
                  min="1"
                  value={scopeForm.contract_unit_count ?? ''}
                  onChange={e => setScopeForm({ ...scopeForm, contract_unit_count: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] text-[#475569] dark:text-[#9FB9D3] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[4px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Contract Scope'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={saveRule} className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <select
                value={selectedKpiCode}
                onChange={e => {
                  setSelectedKpiCode(e.target.value);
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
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
                  className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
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
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                Verification Note (cleared when verified if resolved)
              </label>
              <input
                type="text"
                value={ruleForm.verification_note || ''}
                onChange={e => setRuleForm({ ...ruleForm, verification_note: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] text-[#475569] dark:text-[#9FB9D3] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[4px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save KPI Rule'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};

// ============================================================================
// 3. PENALTY VERIFICATION MODAL
// ============================================================================
interface PenaltyVerifyModalProps {
  item: PenaltyItemRow | null;
  onClose: () => void;
  onSaved: () => void;
}

export const PenaltyVerifyModal: React.FC<PenaltyVerifyModalProps> = ({ item, onClose, onSaved }) => {
  const [status, setStatus] = useState<string>('verified');
  const [verifiedAmount, setVerifiedAmount] = useState<string>('');
  const [appliedAmount, setAppliedAmount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setStatus(item.status === 'pending_calculation' ? 'verified' : item.status);
    setVerifiedAmount(String(item.verifiedAmount ?? item.estimatedAmount ?? ''));
    setAppliedAmount(String(item.appliedAmount ?? item.verifiedAmount ?? item.estimatedAmount ?? ''));
    setNotes(item.notes || '');
    setError(null);
  }, [item]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/vendor-kpi/penalties/verify', {
        method: 'POST',
        body: JSON.stringify({
          scope_code: item.scopeCode,
          kpi_code: item.kpiCode,
          evaluation_period_key: item.evaluationPeriodKey,
          status,
          estimated_amount: item.estimatedAmount,
          verified_amount: status === 'waived' ? 0 : verifiedAmount !== '' ? verifiedAmount : null,
          applied_amount: status === 'applied' ? appliedAmount : status === 'waived' ? 0 : null,
          notes
        })
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save penalty verification.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(item)}
      onClose={onClose}
      title={item ? `Verify Penalty — ${item.kpiCode}` : ''}
      subtitle={item ? `${item.vendorName} · ${item.kpiName} (${item.evaluationPeriodLabel})` : ''}
      maxWidth="md"
    >
      {item && (
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <div className="p-2.5 rounded-[6px] bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="p-3 rounded-[6px] bg-[#F8FAFC] dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#243B55] space-y-1">
            <div><strong>Basis:</strong> {item.basisSummary}</div>
            <div className="text-[#475569] dark:text-[#9FB9D3]">{item.formulaText}</div>
            <div className="font-mono font-semibold text-[#0F172A] dark:text-[#F0FDFA] pt-1">
              System Estimated: {item.estimatedAmount !== null ? formatIdr(item.estimatedAmount) : 'Pending Calculation'}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              Penalty Verification Status
            </label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value)}
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            >
              <option value="estimated">Estimated</option>
              <option value="verified">Verified</option>
              <option value="applied">Applied (Invoice Deduction)</option>
              <option value="waived">Waived (Rp0)</option>
            </select>
          </div>

          {status !== 'waived' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                  Verified Amount (IDR)
                </label>
                <input
                  type="number"
                  min="0"
                  value={verifiedAmount}
                  onChange={e => setVerifiedAmount(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                />
              </div>
              {status === 'applied' && (
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
                    Applied Deduction (IDR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={appliedAmount}
                    onChange={e => setAppliedAmount(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              Verification / Waiver Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="BA reference, approval memo, or waiver justification..."
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] text-[#475569] dark:text-[#9FB9D3] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-1.5 rounded-[4px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Verification'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

// ============================================================================
// 4. CORRECTIVE ACTION CREATE / EDIT MODAL
// ============================================================================
interface CorrectiveActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAction: CorrectiveActionItem | null;
  prefillKpi?: EvaluatedKpiItem | null;
  defaultScope: VendorScopeCode;
  rules: KpiRuleMaster[];
  unitsByScope: Record<VendorScopeCode, string[]>;
  onSaved: () => void;
}

export const CorrectiveActionModal: React.FC<CorrectiveActionModalProps> = ({
  isOpen,
  onClose,
  editingAction,
  prefillKpi,
  defaultScope,
  rules,
  unitsByScope,
  onSaved
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [scopeCode, setScopeCode] = useState<VendorScopeCode>(defaultScope);
  const [kpiCode, setKpiCode] = useState<string>('');
  const [unitCode, setUnitCode] = useState<string>('');
  const [incidentDate, setIncidentDate] = useState<string>(todayIso);
  const [ticketNumber, setTicketNumber] = useState<string>('');
  const [rootCause, setRootCause] = useState<string>('');
  const [correctiveAction, setCorrectiveAction] = useState<string>('');
  const [pic, setPic] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>(todayIso);
  const [status, setStatus] = useState<string>('Open');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scopeRules = useMemo(() => rules.filter(r => r.scope_code === scopeCode), [rules, scopeCode]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingAction) {
      setScopeCode(editingAction.scope_code);
      setKpiCode(editingAction.kpi_code);
      setUnitCode(editingAction.unit_code || '');
      setIncidentDate(editingAction.incident_date);
      setTicketNumber(editingAction.source_ticket_number || '');
      setRootCause(editingAction.root_cause);
      setCorrectiveAction(editingAction.corrective_action);
      setPic(editingAction.pic);
      setDueDate(editingAction.due_date);
      setStatus(editingAction.status);
    } else if (prefillKpi) {
      setScopeCode(prefillKpi.scopeCode);
      setKpiCode(prefillKpi.kpiCode);
      setUnitCode(prefillKpi.affectedUnits[0] || '');
      setIncidentDate(prefillKpi.supportingTickets[0]?.problemDate || todayIso);
      setTicketNumber(prefillKpi.supportingTickets[0]?.ticketNumber || '');
      setRootCause('');
      setCorrectiveAction('');
      setPic('');
      setDueDate(todayIso);
      setStatus('Open');
    } else {
      setScopeCode(defaultScope);
      const matching = rules.filter(r => r.scope_code === defaultScope);
      setKpiCode(matching[0]?.kpi_code || '');
      setUnitCode('');
      setIncidentDate(todayIso);
      setTicketNumber('');
      setRootCause('');
      setCorrectiveAction('');
      setPic('');
      setDueDate(todayIso);
      setStatus('Open');
    }
  }, [isOpen, editingAction, prefillKpi, defaultScope, rules]);

  useEffect(() => {
    if (!editingAction && scopeRules.length > 0 && !scopeRules.some(r => r.kpi_code === kpiCode)) {
      setKpiCode(scopeRules[0].kpi_code);
    }
  }, [scopeCode, scopeRules, kpiCode, editingAction]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingAction) {
        await apiRequest(`/vendor-kpi/corrective-actions/${editingAction.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            unit_code: unitCode || null,
            incident_date: incidentDate,
            root_cause: rootCause,
            corrective_action: correctiveAction,
            pic,
            due_date: dueDate,
            status
          })
        });
      } else {
        await apiRequest('/vendor-kpi/corrective-actions', {
          method: 'POST',
          body: JSON.stringify({
            scope_code: scopeCode,
            kpi_code: kpiCode,
            unit_code: unitCode || null,
            incident_date: incidentDate,
            source_ticket_number: ticketNumber || null,
            root_cause: rootCause,
            corrective_action: correctiveAction,
            pic,
            due_date: dueDate,
            status
          })
        });
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan tindakan korektif.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingAction ? 'Edit Corrective Action' : 'Add Corrective Action'}
      subtitle="Track root cause, corrective action plan, vendor PIC, and closure deadline for breached KPIs"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        {error && (
          <div className="p-2.5 rounded-[6px] bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              Vendor Contract Scope
            </label>
            <select
              value={scopeCode}
              disabled={Boolean(editingAction)}
              onChange={e => setScopeCode(e.target.value as VendorScopeCode)}
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] disabled:opacity-60"
            >
              {SCOPE_ORDER.map(sc => (
                <option key={sc} value={sc}>{SCOPE_SHORT_LABELS[sc]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              KPI Breached
            </label>
            <select
              value={kpiCode}
              disabled={Boolean(editingAction)}
              onChange={e => setKpiCode(e.target.value)}
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] disabled:opacity-60"
            >
              {scopeRules.map(r => (
                <option key={r.kpi_code} value={r.kpi_code}>
                  {r.kpi_code} — {r.kpi_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              Unit Code
            </label>
            <input
              list="action-unit-options"
              value={unitCode}
              onChange={e => setUnitCode(e.target.value)}
              placeholder="e.g. AE 1 01"
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            />
            <datalist id="action-unit-options">
              {(unitsByScope[scopeCode] || []).map(u => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              Incident Date *
            </label>
            <input
              type="date"
              required
              value={incidentDate}
              onChange={e => setIncidentDate(e.target.value)}
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              Ticket # (Optional)
            </label>
            <input
              type="text"
              disabled={Boolean(editingAction)}
              value={ticketNumber}
              onChange={e => setTicketNumber(e.target.value)}
              placeholder="e.g. 77332914"
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA] font-mono disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
            Root Cause *
          </label>
          <textarea
            rows={2}
            required
            value={rootCause}
            onChange={e => setRootCause(e.target.value)}
            placeholder="Describe verified technical or operational root cause..."
            className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
            Corrective Action Plan *
          </label>
          <textarea
            rows={2}
            required
            value={correctiveAction}
            onChange={e => setCorrectiveAction(e.target.value)}
            placeholder="Specify concrete vendor remediation steps..."
            className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              PIC (Person in Charge) *
            </label>
            <input
              type="text"
              required
              value={pic}
              onChange={e => setPic(e.target.value)}
              placeholder="Vendor / GI PIC name"
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              Due Date *
            </label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#475569] dark:text-[#9FB9D3] mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value)}
              className="w-full px-2.5 py-2 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] bg-white dark:bg-[#132238] text-[#0F172A] dark:text-[#F0FDFA]"
            >
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Overdue">Overdue</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-[4px] border border-[#E2E8F0] dark:border-[#243B55] text-[#475569] dark:text-[#9FB9D3] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-3.5 py-1.5 rounded-[4px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : editingAction ? 'Update Action' : 'Create Action'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
