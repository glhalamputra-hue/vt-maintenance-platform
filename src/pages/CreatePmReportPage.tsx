import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Copy,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Wrench
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import {
  PmActivityRecord,
  PmFindingRecord,
  PmFindingStatus,
  PmReport,
  PmUnitMonthCheckItem,
  Unit
} from '../types/index.js';
import { formatDate } from '../utils/format.js';
import {
  VENDOR_TECH_PRESETS,
  PM_ISSUES,
  STANDARD_PM_ACTIONS,
  buildPmWhatsappText,
  computePmDuration,
  copyTextToClipboard,
  derivePmArea,
  getComponentMaster,
  getPmChecklist,
  getPmTypes,
  getVendorShortLabel,
  isReplacementAction
} from '../constants/pmCatalog.js';
import {
  ZzzEnergyBar,
  ZzzFolderPanel,
  ZzzHazardBar,
  ZzzSticker
} from '../components/common/ZzzChrome.js';

interface CreatePmReportPageProps {
  editingId?: number | null;
  prefillUnit?: { unitId: number; unitType: 'Eskalator' | 'Elevator' } | null;
  onOpenExistingReport?: (reportId: number) => void;
  onSuccess: (reportId: number) => void;
  onCancel: () => void;
}

interface MasterDataResponse {
  success: boolean;
  data: {
    vendors: Array<{ id: number; name: string; unit_type: string }>;
    units: Unit[];
    reporters: string[];
  };
}

interface FindingDraft {
  uid: string;
  comp: string;
  otherComp: string;
  issue: string;
  otherIssue: string;
  loc: string;
}

interface ActivityEntry extends PmActivityRecord {
  signature: string;
}

function getTodayWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

export const CreatePmReportPage: React.FC<CreatePmReportPageProps> = ({
  editingId,
  prefillUnit,
  onOpenExistingReport,
  onSuccess,
  onCancel
}) => {
  const { user } = useAuth();
  const isEditMode = !!editingId;

  // Master Data
  const [units, setUnits] = useState<Unit[]>([]);
  const [reporters, setReporters] = useState<string[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(true);
  const [loadingEdit, setLoadingEdit] = useState(false);

  // Section 1: Informasi PM
  const [unitType, setUnitType] = useState<'Eskalator' | 'Elevator'>(
    prefillUnit?.unitType || 'Eskalator'
  );
  const [pmDate, setPmDate] = useState<string>(getTodayWib());
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(
    prefillUnit?.unitId || null
  );
  const [sameMonthExisting, setSameMonthExisting] = useState<PmUnitMonthCheckItem[]>([]);
  const [plannedSchedule, setPlannedSchedule] = useState<{
    planned_date: string;
    pm_type: string | null;
    is_excluded: boolean;
    exclusion_reason: string | null;
    tolerance_days: number;
    tolerance_mode: 'symmetric' | 'late_only';
    tolerance_label: string;
  } | null>(null);
  const [unitSearch, setUnitSearch] = useState<string>('');
  const [unitDropdownOpen, setUnitDropdownOpen] = useState(false);
  const [pmType, setPmType] = useState<string>('');
  const [startTime, setStartTime] = useState<string>('');
  const [endTime, setEndTime] = useState<string>('');
  const [teamOpen, setTeamOpen] = useState<boolean>(true);
  const [picGi1, setPicGi1] = useState<string>('');
  const [picGi2, setPicGi2] = useState<string>('');
  const [selectedVendorTechs, setSelectedVendorTechs] = useState<string[]>([]);
  const [vendorTechOther, setVendorTechOther] = useState<string>('');
  const [vendorTechDropdownOpen, setVendorTechDropdownOpen] = useState<boolean>(false);
  const [vendorTechSearch, setVendorTechSearch] = useState<string>('');

  // Section 2: Aktivitas PM
  const [checklistOpen, setChecklistOpen] = useState<boolean>(false);
  const [checkedChecklist, setCheckedChecklist] = useState<string[]>([]);
  const [activityRecords, setActivityRecords] = useState<ActivityEntry[]>([]);

  // Component-first Activity Builder Draft
  const [draftComp, setDraftComp] = useState<string>('');
  const [draftOtherComp, setDraftOtherComp] = useState<string>('');
  const [draftLocations, setDraftLocations] = useState<string[]>([]);
  const [draftActions, setDraftActions] = useState<string[]>([]);
  const [draftCustomAction, setDraftCustomAction] = useState<string>('');
  const [draftQty, setDraftQty] = useState<string>('');
  const [draftUom, setDraftUom] = useState<'pcs' | 'set' | 'liter'>('pcs');
  const [activityError, setActivityError] = useState<string>('');

  // Section 3: Temuan PM
  const [findingStatus, setFindingStatus] = useState<PmFindingStatus | ''>('');
  const [findings, setFindings] = useState<FindingDraft[]>([]);

  // Section 4: Outstanding & Note
  const [outstanding, setOutstanding] = useState<string>('');
  const [note, setNote] = useState<string>('');

  // Form submission & UX state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [attentionSection, setAttentionSection] = useState<number | null>(null);
  const [copyStatus, setCopyStatus] = useState<string>('');
  const [savedBanner, setSavedBanner] = useState<{
    id: number;
    reportNumber: string;
    approvalStatus: string;
    syncedPartId: number | null;
  } | null>(null);

  const section1Ref = useRef<HTMLElement>(null);
  const section2Ref = useRef<HTMLElement>(null);
  const section3Ref = useRef<HTMLElement>(null);
  const unitPickerRef = useRef<HTMLDivElement>(null);

  // Close unit dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (unitPickerRef.current && !unitPickerRef.current.contains(e.target as Node)) {
        setUnitDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Load Master Data
  useEffect(() => {
    let active = true;
    const loadMaster = async () => {
      setLoadingMaster(true);
      try {
        const res = await apiRequest<MasterDataResponse>('/master/all');
        if (active && res.success && res.data) {
          const activeUnits = (res.data.units || []).filter((u) => u.is_active !== 0);
          setUnits(activeUnits);
          if (!isEditMode && prefillUnit?.unitId) {
            const matched = activeUnits.find((u) => u.id === prefillUnit.unitId);
            if (matched) {
              setUnitType(matched.unit_type === 'Elevator' ? 'Elevator' : 'Eskalator');
              setSelectedUnitId(matched.id);
              setUnitSearch(matched.name);
            }
          }
          const list = Array.isArray(res.data.reporters) ? res.data.reporters : [];
          setReporters(list);
          if (!isEditMode && user?.name && list.includes(user.name)) {
            setPicGi1((prev) => prev || user.name);
          }
        }
      } catch (err) {
        console.error('Failed to load master data for PM form:', err);
      } finally {
        if (active) setLoadingMaster(false);
      }
    };
    loadMaster();
    return () => {
      active = false;
    };
  }, [isEditMode, prefillUnit?.unitId, user?.name]);

  // Check if selected unit already has a non-rejected PM report in the same calendar month
  useEffect(() => {
    const ym = (pmDate || '').slice(0, 7);
    if (!selectedUnitId || !/^\d{4}-\d{2}$/.test(ym)) {
      setSameMonthExisting([]);
      setPlannedSchedule(null);
      return;
    }
    let active = true;
    const checkExisting = async () => {
      try {
        const params = new URLSearchParams({
          unit_id: String(selectedUnitId),
          month: ym
        });
        if (editingId) params.set('exclude_id', String(editingId));
        const res = await apiRequest<{
          success: boolean;
          data: PmUnitMonthCheckItem[];
          schedule?: {
            planned_date: string;
            pm_type: string | null;
            is_excluded: boolean;
            exclusion_reason: string | null;
            tolerance_days: number;
            tolerance_mode: 'symmetric' | 'late_only';
            tolerance_label: string;
          } | null;
        }>(`/pm/unit-month-check?${params.toString()}`);
        if (active && res.success) {
          setSameMonthExisting(res.data || []);
          setPlannedSchedule(res.schedule || null);
        }
      } catch {
        if (active) {
          setSameMonthExisting([]);
          setPlannedSchedule(null);
        }
      }
    };
    checkExisting();
    return () => {
      active = false;
    };
  }, [selectedUnitId, pmDate, editingId]);

  // Load existing PM report in Edit mode
  useEffect(() => {
    if (!editingId) return;
    let active = true;
    const loadEdit = async () => {
      setLoadingEdit(true);
      try {
        const res = await apiRequest<{ success: boolean; data: PmReport }>(`/pm/${editingId}`);
        if (!active || !res.success || !res.data) return;
        const r = res.data;
        setUnitType(r.unit_type);
        setPmDate(r.pm_date);
        setSelectedUnitId(r.unit_id);
        setUnitSearch(r.unit_name);
        setPmType(r.pm_type);
        setStartTime(r.start_time);
        setEndTime(r.end_time);
        setPicGi1(r.pic_gi_1 || '');
        setPicGi2(r.pic_gi_2 || '');

        const vendorShort = getVendorShortLabel(r.vendor_name);
        const presets = vendorShort === 'Kinetix' ? VENDOR_TECH_PRESETS : [];
        const known = r.vendor_technicians.filter((n) => presets.includes(n));
        const custom = r.vendor_technicians.filter((n) => !presets.includes(n));
        setSelectedVendorTechs(known);
        setVendorTechOther(custom.join(', '));

        setCheckedChecklist(r.checklist_items || []);
        setActivityRecords(
          (r.activities || []).map((a) => ({
            ...a,
            signature: JSON.stringify([
              a.component_name,
              [...a.locations].sort(),
              [...a.activities].sort(),
              a.is_replacement ? Number(a.quantity || 0) : null,
              a.uom || 'pcs'
            ])
          }))
        );
        setFindingStatus(r.finding_status || 'none');
        const master = getComponentMaster(r.unit_type);
        setFindings(
          (r.findings || []).map((f, idx) => {
            const knownComp = Object.prototype.hasOwnProperty.call(master, f.component_name);
            const knownIssue = PM_ISSUES.includes(f.issue_condition);
            return {
              uid: `f-${idx}-${Date.now()}`,
              comp: knownComp ? f.component_name : 'Other',
              otherComp: knownComp ? '' : f.component_name,
              issue: knownIssue ? f.issue_condition : 'Other',
              otherIssue: knownIssue ? '' : f.issue_condition,
              loc: f.location || ''
            };
          })
        );
        setOutstanding(r.outstanding || '');
        setNote(r.note || '');
      } catch (err: any) {
        setSubmitError(err?.message || 'Failed to load PM report data for editing.');
      } finally {
        if (active) setLoadingEdit(false);
      }
    };
    loadEdit();
    return () => {
      active = false;
    };
  }, [editingId]);

  const filteredUnitsByType = useMemo(() => {
    return units.filter((u) => u.unit_type === unitType);
  }, [units, unitType]);

  const matchingUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return filteredUnitsByType.slice(0, 60);
    return filteredUnitsByType
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          (u.area || '').toLowerCase().includes(q) ||
          (u.vendor_name || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [filteredUnitsByType, unitSearch]);

  const selectedUnit = useMemo(() => {
    if (!selectedUnitId) return null;
    return units.find((u) => u.id === selectedUnitId) || null;
  }, [units, selectedUnitId]);

  const areaLabel = useMemo(() => {
    return derivePmArea(selectedUnit?.name || unitSearch, selectedUnit?.area);
  }, [selectedUnit, unitSearch]);

  const vendorShort = useMemo(() => {
    if (selectedUnit?.vendor_name) return getVendorShortLabel(selectedUnit.vendor_name);
    return unitType === 'Eskalator' ? 'Kinetix' : 'Vendor';
  }, [selectedUnit, unitType]);

  const vendorTechPresets = useMemo(() => {
    return vendorShort === 'Kinetix' ? VENDOR_TECH_PRESETS : [];
  }, [vendorShort]);

  const allVendorTechs = useMemo(() => {
    const extras = vendorTechOther
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return Array.from(new Set([...selectedVendorTechs, ...extras]));
  }, [selectedVendorTechs, vendorTechOther]);

  const componentMaster = useMemo(() => getComponentMaster(unitType), [unitType]);
  const componentKeys = useMemo(() => Object.keys(componentMaster), [componentMaster]);
  const pmTypeOptions = useMemo(() => getPmTypes(unitType), [unitType]);
  const checklistOptions = useMemo(() => getPmChecklist(unitType), [unitType]);

  const giNames = useMemo(() => {
    return Array.from(new Set([picGi1, picGi2].filter(Boolean)));
  }, [picGi1, picGi2]);

  const reporterOptions = useMemo(() => {
    const set = new Set(reporters);
    if (picGi1) set.add(picGi1);
    if (picGi2) set.add(picGi2);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [reporters, picGi1, picGi2]);

  const { minutes: durationMinutes, isOvernight } = useMemo(
    () => computePmDuration(startTime, endTime),
    [startTime, endTime]
  );

  // Switch Unit Type cleanly
  const handleSwitchUnitType = (nextType: 'Eskalator' | 'Elevator') => {
    if (nextType === unitType) return;
    setUnitType(nextType);
    setSelectedUnitId(null);
    setUnitSearch('');
    setPmType('');
    setSelectedVendorTechs([]);
    setVendorTechOther('');
    setCheckedChecklist([]);
    setActivityRecords([]);
    resetDraftBuilder();
    setFindings([]);
    if (findingStatus === 'yes') setFindingStatus('');
    setAttentionSection(null);
    setSubmitError('');
  };

  // Activity Builder helpers
  const resetDraftBuilder = () => {
    setDraftComp('');
    setDraftOtherComp('');
    setDraftLocations([]);
    setDraftActions([]);
    setDraftCustomAction('');
    setDraftQty('');
    setDraftUom('pcs');
    setActivityError('');
  };

  const handleSelectDraftComponent = (compKey: string) => {
    setDraftComp(compKey);
    setDraftOtherComp('');
    setDraftLocations([]);
    setDraftActions([]);
    setDraftCustomAction('');
    setDraftQty('');
    const cfg = componentMaster[compKey];
    setDraftUom(cfg?.uom || 'pcs');
    setActivityError('');
  };

  const draftCfg = draftComp ? componentMaster[draftComp] : undefined;
  const draftCustomSelected = draftActions.includes('Other');
  const draftNormalizedActions = useMemo(() => {
    const cleanCustom = draftCustomSelected ? draftCustomAction.trim().replace(/[\r\n]+/g, ' ') : '';
    const matchedStd = cleanCustom
      ? STANDARD_PM_ACTIONS.find((a) => a.toLowerCase() === cleanCustom.toLowerCase())
      : undefined;
    return Array.from(
      new Set([
        ...draftActions.filter((a) => a !== 'Other'),
        ...(cleanCustom ? [matchedStd || cleanCustom] : [])
      ])
    );
  }, [draftActions, draftCustomSelected, draftCustomAction]);

  const draftHasReplacement = draftNormalizedActions.some(isReplacementAction);
  const draftComponentResolved = draftComp === 'Other' ? draftOtherComp.trim() : draftComp;

  const isDraftQuantityValid = useMemo(() => {
    if (!draftHasReplacement) return true;
    const num = Number(draftQty);
    if (!Number.isFinite(num) || num <= 0) return false;
    return draftUom === 'liter' ? true : Number.isInteger(num);
  }, [draftHasReplacement, draftQty, draftUom]);

  const isDraftValid =
    !!draftComp &&
    !!draftComponentResolved &&
    draftNormalizedActions.length > 0 &&
    (!draftCustomSelected || !!draftCustomAction.trim()) &&
    isDraftQuantityValid;

  const isDraftPending = !!draftComp;

  const handleAddActivity = () => {
    if (!isDraftValid) return;
    const sig = JSON.stringify([
      draftComponentResolved,
      [...draftLocations].sort(),
      [...draftNormalizedActions].sort(),
      draftHasReplacement ? Number(draftQty) : null,
      draftUom
    ]);
    if (activityRecords.some((r) => r.signature === sig)) {
      setActivityError('This exact activity has already been recorded.');
      return;
    }
    setActivityRecords((prev) => [
      ...prev,
      {
        component_name: draftComponentResolved,
        locations: draftLocations,
        activities: draftNormalizedActions,
        is_replacement: draftHasReplacement,
        quantity: draftHasReplacement ? draftQty.trim() : null,
        uom: draftUom,
        signature: sig
      }
    ]);
    resetDraftBuilder();
  };

  // Findings helpers
  const addFindingRow = () => {
    setFindings((prev) => [
      ...prev,
      { uid: `f-${Date.now()}-${Math.random()}`, comp: '', otherComp: '', issue: '', otherIssue: '', loc: '' }
    ]);
  };

  const handleFindingStatusChange = (next: PmFindingStatus | '') => {
    setFindingStatus(next);
    if (next === 'yes' && findings.length === 0) {
      addFindingRow();
    }
  };

  const updateFindingRow = (uid: string, patch: Partial<FindingDraft>) => {
    setFindings((prev) =>
      prev.map((row) => {
        if (row.uid !== uid) return row;
        const updated = { ...row, ...patch };
        if (patch.comp !== undefined && patch.comp !== row.comp) {
          const allowedLocs = componentMaster[patch.comp]?.locations || [];
          if (!allowedLocs.includes(updated.loc)) {
            updated.loc = '';
          }
        }
        return updated;
      })
    );
  };

  const resolvedFindings: PmFindingRecord[] = useMemo(() => {
    if (findingStatus !== 'yes') return [];
    return findings.map((f) => ({
      component_name: f.comp === 'Other' ? f.otherComp.trim() : f.comp,
      issue_condition: f.issue === 'Other' ? f.otherIssue.trim() : f.issue,
      location: f.loc || ''
    }));
  }, [findingStatus, findings]);

  // Section completeness & validation
  const sec1Complete =
    !!pmDate &&
    !!selectedUnit &&
    !!pmType &&
    durationMinutes !== null &&
    durationMinutes > 0 &&
    !!picGi1 &&
    picGi1 !== picGi2 &&
    allVendorTechs.length > 0;

  const totalRecordedActivitiesCount = useMemo(() => {
    const nonRepl = activityRecords.reduce(
      (sum, r) => sum + r.activities.filter((a) => !isReplacementAction(a)).length,
      0
    );
    const repl = activityRecords.filter((r) => r.is_replacement).length;
    return checkedChecklist.length + nonRepl + repl;
  }, [checkedChecklist, activityRecords]);

  const replacementPartsCount = useMemo(
    () => activityRecords.filter((r) => r.is_replacement).length,
    [activityRecords]
  );

  const sec2Complete = totalRecordedActivitiesCount > 0 && !isDraftPending;

  const findingsInvalid =
    findingStatus === 'yes' &&
    (findings.length === 0 ||
      findings.some(
        (f) =>
          !f.comp ||
          !f.issue ||
          (f.comp === 'Other' && !f.otherComp.trim()) ||
          (f.issue === 'Other' && !f.otherIssue.trim())
      ));

  const sec3Complete = !!findingStatus && !findingsInvalid;
  const completedSectionsCount = [sec1Complete, sec2Complete, sec3Complete].filter(Boolean).length;

  const durationWarnings = useMemo(() => {
    const warns: string[] = [];
    if (durationMinutes !== null && durationMinutes > 480) {
      warns.push('Duration exceeds 8 hours; please double-check.');
    }
    if (unitType === 'Eskalator' && pmType === 'I' && durationMinutes !== null && durationMinutes < 120) {
      warns.push('Type I duration is below the 120-minute reference; please double-check.');
    }
    return warns;
  }, [durationMinutes, unitType, pmType]);

  // Live WhatsApp text
  const whatsappPreviewText = useMemo(() => {
    return buildPmWhatsappText({
      pm_date: pmDate,
      unit_type: unitType,
      unit_name: selectedUnit?.name || unitSearch.trim().toUpperCase(),
      vendor_name: selectedUnit?.vendor_name || (unitType === 'Eskalator' ? 'Kinetix' : 'Vendor'),
      area: areaLabel,
      pm_type: pmType,
      start_time: startTime,
      end_time: endTime,
      pic_gi_1: picGi1,
      pic_gi_2: picGi2,
      vendor_technicians: allVendorTechs,
      checklist_items: checkedChecklist,
      activities: activityRecords,
      finding_status: findingStatus,
      findings: resolvedFindings,
      outstanding,
      note
    });
  }, [
    pmDate,
    unitType,
    selectedUnit,
    unitSearch,
    areaLabel,
    pmType,
    startTime,
    endTime,
    picGi1,
    picGi2,
    allVendorTechs,
    checkedChecklist,
    activityRecords,
    findingStatus,
    resolvedFindings,
    outstanding,
    note
  ]);

  const validateAndFocusIncomplete = (): boolean => {
    if (!sec1Complete) {
      setAttentionSection(1);
      setTeamOpen(true);
      section1Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setSubmitError('Please complete all required (*) fields in Section 1 (PM Information & Technicians).');
      return false;
    }
    if (!sec2Complete) {
      setAttentionSection(2);
      section2Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setSubmitError(
        isDraftPending
          ? 'Please click "Add Activity" for the component currently being filled before saving.'
          : 'Select at least one checklist item or add a component activity in Section 2.'
      );
      return false;
    }
    if (!sec3Complete) {
      setAttentionSection(3);
      section3Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setSubmitError('Please complete the PM Findings status and details in Section 3.');
      return false;
    }
    setAttentionSection(null);
    setSubmitError('');
    return true;
  };

  const handleCopyWhatsapp = async () => {
    if (!validateAndFocusIncomplete()) return;
    const ok = await copyTextToClipboard(whatsappPreviewText);
    setCopyStatus(ok ? 'Report copied to clipboard!' : 'Automatic copy failed. Please copy manually.');
    setTimeout(() => setCopyStatus(''), 3200);
  };

  const handleSubmit = async () => {
    if (!validateAndFocusIncomplete() || !selectedUnit) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const payload = {
        pm_date: pmDate,
        unit_type: unitType,
        unit_id: selectedUnit.id,
        pm_type: pmType,
        start_time: startTime,
        end_time: endTime,
        pic_gi_1: picGi1,
        pic_gi_2: picGi2 || null,
        vendor_technicians: allVendorTechs,
        checklist_items: checkedChecklist,
        activities: activityRecords.map(({ signature: _sig, ...rest }) => rest),
        finding_status: findingStatus || 'none',
        findings: resolvedFindings,
        outstanding: outstanding.trim() || null,
        note: note.trim() || null,
        whatsapp_text: whatsappPreviewText
      };

      if (isEditMode && editingId) {
        const res = await apiRequest<{ success: boolean; id: number; message?: string }>(`/pm/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        if (res.success) {
          onSuccess(editingId);
        } else {
          setSubmitError(res.message || 'Failed to update PM report.');
        }
      } else {
        const res = await apiRequest<{
          success: boolean;
          id: number;
          report_number: string;
          approval_status: string;
          synced_part_replacement_id?: number | null;
          message?: string;
        }>('/pm', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        if (res.success) {
          setSavedBanner({
            id: res.id,
            reportNumber: res.report_number,
            approvalStatus: res.approval_status,
            syncedPartId: res.synced_part_replacement_id || null
          });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          setSubmitError(res.message || 'Failed to save PM report.');
        }
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'An error occurred while saving the PM report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForNewUnit = () => {
    setSavedBanner(null);
    setSelectedUnitId(null);
    setUnitSearch('');
    setPmType('');
    setStartTime('');
    setEndTime('');
    setCheckedChecklist([]);
    setActivityRecords([]);
    resetDraftBuilder();
    setFindingStatus('');
    setFindings([]);
    setOutstanding('');
    setNote('');
    setSubmitError('');
    setAttentionSection(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const unitTypeLabel = unitType === 'Eskalator' ? 'Escalator' : 'Elevator';

  const sharpInputClass =
    'w-full h-11 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-sm font-mono text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none focus:bg-white dark:focus:bg-[#14141A] focus:border-[#D8FF00]';
  const sharpSmInputClass =
    'w-full h-10 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] text-xs font-mono text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none focus:border-[#D8FF00]';

  if (loadingMaster || loadingEdit) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#D8FF00] animate-spin" />
        <p className="text-xs font-mono text-[#52525E] dark:text-[#9A9AA8]">
          {loadingEdit ? 'Loading PM report data...' : 'Preparing Preventive Maintenance form...'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* ==================== TOP HEADER STRIP (ZZZ COMMAND DECK) ==================== */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-black/90"
        />
        <div className="relative z-10 zzz-chamfer-panel p-[2px] bg-[#1C1C22] dark:bg-[#2F2F3D]">
          <div className="zzz-chamfer-panel-inner bg-white dark:bg-[#16161B] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="p-2 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] hover:bg-[#D8FF00] hover:text-[#0E0E11] text-[#0E0E11] dark:text-[#F4F4F6] transition-colors cursor-pointer"
                title="Back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <ZzzHazardBar tone="volt" className="w-8 h-2.5 hidden sm:inline-block" />
                  <p className="font-display text-[10px] font-black uppercase tracking-[0.16em] text-[#52525E] dark:text-[#D8FF00]">
                    Engineering &amp; Maintenance Division
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <h1 className="font-display text-lg sm:text-xl font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                    {isEditMode
                      ? 'Edit Preventive Maintenance Report'
                      : `${unitTypeLabel} PM Report`}
                  </h1>
                  <ZzzSticker
                    label={isEditMode ? 'EDIT MODE' : 'NEW LOG'}
                    tone={isEditMode ? 'orange' : 'volt'}
                    tilt="left"
                  />
                </div>
              </div>
            </div>

            {/* Unit Type Switcher */}
            <div
              className="inline-flex border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1C1C24] p-1 gap-1 shadow-[3px_3px_0px_#000000]"
              role="group"
              aria-label="Select PM unit type"
            >
              {(['Eskalator', 'Elevator'] as const).map((t) => {
                const active = unitType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={isEditMode}
                    onClick={() => handleSwitchUnitType(t)}
                    className={`zzz-chamfer-sm px-3.5 py-1.5 text-xs font-display font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt border border-[#0E0E11]'
                        : 'text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#F4F4F6]'
                    } ${isEditMode ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    {t === 'Eskalator' ? 'Escalator' : 'Elevator'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ==================== SAVED SUCCESS BANNER ==================== */}
      {savedBanner && (
        <div className="bg-[#22C55E]/15 dark:bg-[#14231B] border-2 border-[#22C55E] shadow-[4px_4px_0px_#000000] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-[#22C55E] text-[#0E0E11] border-2 border-[#0E0E11] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
                  Report {savedBanner.reportNumber} Saved Successfully
                </h3>
                <span className="zzz-chamfer-sm text-[10px] font-display font-black uppercase px-2 py-0.5 bg-[#22C55E] text-[#0E0E11] border border-[#0E0E11]">
                  {savedBanner.approvalStatus}
                </span>
              </div>
              <p className="text-xs text-[#0E0E11]/85 dark:text-[#D4D4D8]">
                {savedBanner.syncedPartId
                  ? 'Component replacements have been automatically synced to the Part Report module.'
                  : savedBanner.approvalStatus === 'Pending Approval'
                  ? 'Report is awaiting Admin/Coordinator approval. Part replacements will sync automatically once approved.'
                  : 'Report saved to the database and ready to copy for your WhatsApp group.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyWhatsapp}
              className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3 py-2 text-xs font-display font-black uppercase border-2 border-[#1C1C22] dark:border-[#38BDF8] bg-white dark:bg-[#16161B] text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#0E0E11] cursor-pointer transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy WA
            </button>
            <button
              type="button"
              onClick={handleResetForNewUnit}
              className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3 py-2 text-xs font-display font-black uppercase border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#16161B] text-[#0E0E11] dark:text-[#F4F4F6] hover:border-[#D8FF00] cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Add Another Unit
            </button>
            <button
              type="button"
              onClick={() => onSuccess(savedBanner.id)}
              className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-black uppercase bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] border-2 border-[#0E0E11] shadow-[3px_3px_0px_#000000] cursor-pointer transition-colors"
            >
              View Details
            </button>
          </div>
        </div>
      )}

      {/* ==================== MAIN TWO-COLUMN LAYOUT ==================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: 4 Stacked Folder-Tab Panels */}
        <div className="xl:col-span-7 space-y-6">
          {/* ==================== PANEL 1: PM INFORMATION ==================== */}
          <section ref={section1Ref}>
            <ZzzFolderPanel
              tabLabel="01. PM INFORMATION"
              tabAccent={
                attentionSection === 1 && !sec1Complete
                  ? 'orange'
                  : sec1Complete
                  ? 'mint'
                  : 'volt'
              }
              barcode="PM-SEC-01"
              sticker={
                sec1Complete
                  ? { label: 'READY', tone: 'mint' }
                  : attentionSection === 1
                  ? { label: 'REQUIRED', tone: 'crimson' }
                  : undefined
              }
              rightSlot={
                <span className="text-[11px] font-mono font-bold text-[#52525E] dark:text-[#D8FF00] hidden sm:inline">
                  Area: {areaLabel}
                  {selectedUnit?.vendor_name ? ` · ${vendorShort}` : ''}
                </span>
              }
              bodyClassName="p-4 sm:p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* PM Date */}
                <label className="flex flex-col gap-1.5">
                  <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                    PM Date <span className="text-[#F43F5E]">*</span>
                  </span>
                  <input
                    type="date"
                    value={pmDate}
                    onChange={(e) => setPmDate(e.target.value)}
                    className={sharpInputClass}
                  />
                </label>

                {/* Unit Picker (Synced from Master Data) */}
                <div className="flex flex-col gap-1.5 relative" ref={unitPickerRef}>
                  <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                    {unitTypeLabel} Unit <span className="text-[#F43F5E]">*</span>
                  </span>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#52525E] dark:text-[#9A9AA8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={unitSearch}
                      onFocus={() => setUnitDropdownOpen(true)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUnitSearch(val);
                        setUnitDropdownOpen(true);
                        const exact = filteredUnitsByType.find(
                          (u) => u.name.toLowerCase() === val.trim().toLowerCase()
                        );
                        setSelectedUnitId(exact ? exact.id : null);
                      }}
                      placeholder={`Search ${unitTypeLabel.toLowerCase()} unit code...`}
                      className="w-full h-11 pl-9 pr-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-sm font-mono text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none focus:bg-white dark:focus:bg-[#14141A] focus:border-[#D8FF00]"
                    />
                  </div>
                  {unitDropdownOpen && (
                    <div className="absolute left-0 right-0 top-[70px] z-30 max-h-52 overflow-y-auto border-2 border-[#1C1C22] dark:border-[#D8FF00] bg-white dark:bg-[#16161B] shadow-[4px_4px_0px_#000000] divide-y divide-[#D4D4CC]/70 dark:divide-[#2F2F3D]">
                      {matchingUnits.length === 0 ? (
                        <div className="p-3 text-xs font-mono text-[#52525E] dark:text-[#9A9AA8] text-center">
                          No {unitTypeLabel} unit found in Master Data.
                        </div>
                      ) : (
                        matchingUnits.map((u) => {
                          const isSelected = u.id === selectedUnitId;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                setSelectedUnitId(u.id);
                                setUnitSearch(u.name);
                                setUnitDropdownOpen(false);
                                const nextVendor = getVendorShortLabel(u.vendor_name);
                                if (nextVendor !== 'Kinetix') {
                                  setSelectedVendorTechs([]);
                                }
                              }}
                              className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#D8FF00] font-black text-[#0E0E11]'
                                  : 'text-[#0E0E11] dark:text-[#F4F4F6] hover:bg-[#F5F5F0] dark:hover:bg-[#1E1E26]'
                              }`}
                            >
                              <span className="font-mono font-bold">{u.name}</span>
                              <span
                                className={`text-[11px] font-mono truncate ${
                                  isSelected
                                    ? 'text-[#0E0E11]/80'
                                    : 'text-[#52525E] dark:text-[#9A9AA8]'
                                }`}
                              >
                                {derivePmArea(u.name, u.area)} · {getVendorShortLabel(u.vendor_name)}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Planned PM Schedule Hint (Auto-Synced to Vendor KPI) */}
                {plannedSchedule && (() => {
                  const t1 = Date.parse(`${plannedSchedule.planned_date}T00:00:00Z`);
                  const t2 = Date.parse(`${(pmDate || '').slice(0, 10)}T00:00:00Z`);
                  const delta = !isNaN(t1) && !isNaN(t2) ? Math.round((t2 - t1) / 86400000) : null;
                  const within =
                    delta === null
                      ? true
                      : plannedSchedule.tolerance_mode === 'symmetric'
                      ? Math.abs(delta) <= plannedSchedule.tolerance_days
                      : delta <= plannedSchedule.tolerance_days;
                  const deltaLabel =
                    delta === null
                      ? ''
                      : delta === 0
                      ? 'On planned date'
                      : delta > 0
                      ? `+${delta}d from plan`
                      : `${delta}d from plan`;

                  return (
                    <div
                      className={`sm:col-span-2 border-l-4 border-y border-r p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
                        plannedSchedule.is_excluded
                          ? 'border-[#F59E0B] bg-[#F59E0B]/10 text-[#B45309] dark:text-[#FBBF24]'
                          : within
                          ? 'border-[#22C55E] bg-[#22C55E]/10 text-[#15803D] dark:text-[#4ADE80]'
                          : 'border-[#F43F5E] bg-[#F43F5E]/10 text-[#BE123C] dark:text-[#FB7185]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="font-semibold">
                          Planned PM Schedule:{' '}
                          <b className="font-mono">{formatDate(plannedSchedule.planned_date)}</b>{' '}
                          (Tol <span className="font-mono">{plannedSchedule.tolerance_label}</span>)
                          {plannedSchedule.is_excluded ? ' · Contractual Exclusion' : ''}
                        </span>
                      </div>
                      {deltaLabel && !plannedSchedule.is_excluded && (
                        <span className="font-mono font-black tabular-nums">
                          {deltaLabel} · {within ? 'Within SLA' : 'Outside SLA'}
                        </span>
                      )}
                    </div>
                  );
                })()}

                {/* Same-Month Duplicate PM Non-Blocking Warning */}
                {sameMonthExisting.length > 0 && (
                  <div className="sm:col-span-2 border-2 border-[#FF5A1F] bg-[#FF5A1F]/10 p-3.5 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-[#FF5A1F] shrink-0 mt-0.5" />
                      <div className="text-xs space-y-1 flex-1 min-w-0">
                        <p className="font-bold text-[#C2410C] dark:text-[#FF7849]">
                          Warning: Unit {selectedUnit?.name} already has {sameMonthExisting.length}x PM recorded this month.
                        </p>
                        <p className="text-[#52525E] dark:text-[#D4D4D8]">
                          You can still proceed if this is a follow-up inspection or additional PM.
                        </p>
                        <div className="pt-1 space-y-1">
                          {sameMonthExisting.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#14141A] border border-[#FF5A1F]/50 px-2.5 py-1.5 text-[11px]"
                            >
                              <span className="font-mono text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums">
                                <b>{ex.report_number}</b> · {formatDate(ex.pm_date)} · Type {ex.pm_type} ·{' '}
                                {ex.approval_status}
                              </span>
                              {onOpenExistingReport && (
                                <button
                                  type="button"
                                  onClick={() => onOpenExistingReport(ex.id)}
                                  className="font-display font-black uppercase text-[#0284C7] dark:text-[#D8FF00] hover:underline cursor-pointer"
                                >
                                  View Report
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* PM Type */}
                <div className="sm:col-span-2 space-y-1.5">
                  <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] block">
                    PM Type <span className="text-[#F43F5E]">*</span>
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {pmTypeOptions.map((t) => {
                      const active = pmType === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setPmType(t)}
                          aria-pressed={active}
                          className={`zzz-chamfer-sm h-10 px-2 border-2 text-xs font-display font-black uppercase tracking-wider transition-all cursor-pointer ${
                            active
                              ? 'border-[#0E0E11] bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt shadow-[2px_2px_0px_#000000]'
                              : 'border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-[#52525E] dark:text-[#9A9AA8] hover:border-[#D8FF00] hover:text-[#0E0E11] dark:hover:text-[#F4F4F6]'
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time & Duration Row */}
                <div className="sm:col-span-2 grid grid-cols-3 gap-2.5 sm:gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                      Start Time <span className="text-[#F43F5E]">*</span>
                    </span>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className={sharpInputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                      End Time <span className="text-[#F43F5E]">*</span>
                    </span>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className={sharpInputClass}
                    />
                  </label>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                      Duration
                    </span>
                    <div className="h-11 px-2 border-2 border-[#1C1C22] dark:border-[#D8FF00]/60 bg-[#1C1C24] flex items-center justify-center">
                      <span className="text-sm font-mono font-black text-[#D8FF00] tabular-nums">
                        {durationMinutes === null ? '- min' : `${durationMinutes} min`}
                      </span>
                    </div>
                  </div>
                </div>

                {isOvernight && durationMinutes !== null && (
                  <p className="sm:col-span-2 text-xs font-mono text-[#52525E] dark:text-[#9A9AA8] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#FF5A1F] dark:text-[#D8FF00]" />
                    Overnight duration detected automatically.
                  </p>
                )}
              </div>

              {/* Collapsible Team Section */}
              <div className="border-2 border-[#1C1C22] dark:border-[#2F2F3D] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setTeamOpen((o) => !o)}
                  className="w-full px-4 py-3 bg-[#EFEFE8] dark:bg-[#1C1C24] hover:bg-[#D8FF00]/15 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <span className="font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6]">
                    GI &amp; {vendorShort} Technicians
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-mono font-bold text-[#52525E] dark:text-[#D8FF00]">
                    <span className="tabular-nums">
                      {giNames.length} GI · {allVendorTechs.length} {vendorShort}
                    </span>
                    {teamOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {teamOpen && (
                  <div className="p-4 border-t-2 border-[#1C1C22] dark:border-[#2F2F3D] space-y-3.5 bg-white dark:bg-[#14141A]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                          PIC GI 1 <span className="text-[#F43F5E]">*</span>
                        </span>
                        <select
                          value={picGi1}
                          onChange={(e) => setPicGi1(e.target.value)}
                          className={sharpInputClass}
                        >
                          <option value="">Select PIC 1</option>
                          {reporterOptions.map((name) => (
                            <option key={name} value={name} disabled={name === picGi2}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                          PIC GI 2{' '}
                          <span className="font-mono font-normal lowercase">(optional)</span>
                        </span>
                        <select
                          value={picGi2}
                          onChange={(e) => setPicGi2(e.target.value)}
                          className={sharpInputClass}
                        >
                          <option value="">Select PIC 2</option>
                          {reporterOptions.map((name) => (
                            <option key={name} value={name} disabled={name === picGi1}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Vendor Technicians Multi-Select */}
                    <div className="space-y-1.5">
                      <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8] block">
                        {vendorShort} Technicians <span className="text-[#F43F5E]">*</span>
                      </span>

                      {vendorTechPresets.length > 0 ? (
                        <div className="border-2 border-[#1C1C22] dark:border-[#2F2F3D] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setVendorTechDropdownOpen((o) => !o)}
                            className="w-full min-h-[44px] px-3 py-2 bg-[#F5F5F0] dark:bg-[#1E1E26] hover:bg-[#EFEFE8] dark:hover:bg-[#252530] flex items-center justify-between gap-2 text-left text-sm font-mono cursor-pointer transition-colors"
                          >
                            <span
                              className={
                                allVendorTechs.length
                                  ? 'text-[#0E0E11] dark:text-[#F4F4F6] font-bold'
                                  : 'text-[#71717A]'
                              }
                            >
                              {allVendorTechs.length
                                ? allVendorTechs.join(', ')
                                : `Select ${vendorShort} technicians`}
                            </span>
                            {vendorTechDropdownOpen ? (
                              <ChevronUp className="w-4 h-4 text-[#52525E] dark:text-[#D8FF00] shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#52525E] dark:text-[#D8FF00] shrink-0" />
                            )}
                          </button>

                          {vendorTechDropdownOpen && (
                            <div className="p-3 border-t-2 border-[#1C1C22] dark:border-[#2F2F3D] space-y-2.5 bg-white dark:bg-[#14141A]">
                              <input
                                type="search"
                                value={vendorTechSearch}
                                onChange={(e) => setVendorTechSearch(e.target.value)}
                                placeholder="Search technician..."
                                className={sharpSmInputClass}
                              />
                              <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                                {vendorTechPresets
                                  .filter((n) =>
                                    n.toLowerCase().includes(vendorTechSearch.trim().toLowerCase())
                                  )
                                  .map((name) => {
                                    const checked = selectedVendorTechs.includes(name);
                                    return (
                                      <label
                                        key={name}
                                        className={`flex items-center gap-2 px-2.5 py-2 border-2 text-xs cursor-pointer transition-colors ${
                                          checked
                                            ? 'border-[#0E0E11] dark:border-[#D8FF00] bg-[#D8FF00]/20 text-[#0E0E11] dark:text-[#D8FF00] font-bold'
                                            : 'border-[#D4D4CC] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-[#0E0E11] dark:text-[#F4F4F6]'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() =>
                                            setSelectedVendorTechs((prev) =>
                                              prev.includes(name)
                                                ? prev.filter((x) => x !== name)
                                                : [...prev, name]
                                            )
                                          }
                                          className="w-4 h-4 accent-[#D8FF00]"
                                        />
                                        <span className="truncate">{name}</span>
                                      </label>
                                    );
                                  })}
                              </div>
                              <label className="flex flex-col gap-1">
                                <span className="text-[11px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
                                  Other names (optional, comma-separated)
                                </span>
                                <input
                                  type="text"
                                  value={vendorTechOther}
                                  onChange={(e) => setVendorTechOther(e.target.value)}
                                  placeholder="e.g. Hendra, Agus"
                                  className={sharpSmInputClass}
                                />
                              </label>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => setVendorTechDropdownOpen(false)}
                                  className="zzz-chamfer-sm px-3 py-1.5 text-xs font-display font-black uppercase bg-[#D8FF00] text-[#0E0E11] border border-[#0E0E11] cursor-pointer"
                                >
                                  Done
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={vendorTechOther}
                          onChange={(e) => setVendorTechOther(e.target.value)}
                          placeholder={`Enter ${vendorShort} technician names (comma-separated if more than one)`}
                          className={sharpInputClass}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            </ZzzFolderPanel>
          </section>

          {/* ==================== PANEL 2: PM ACTIVITIES ==================== */}
          <section ref={section2Ref}>
            <ZzzFolderPanel
              tabLabel="02. PM ACTIVITIES"
              tabAccent={
                attentionSection === 2 && !sec2Complete
                  ? 'orange'
                  : sec2Complete
                  ? 'mint'
                  : 'volt'
              }
              barcode="PM-SEC-02"
              sticker={
                sec2Complete
                  ? { label: `${totalRecordedActivitiesCount} LOGGED`, tone: 'mint' }
                  : attentionSection === 2
                  ? { label: 'REQUIRED', tone: 'crimson' }
                  : undefined
              }
              bodyClassName="p-4 sm:p-5 space-y-4"
            >
              {/* Collapsible Documentation & Operational Test Checklist */}
              <div className="border-2 border-[#1C1C22] dark:border-[#2F2F3D] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setChecklistOpen((o) => !o)}
                  className="w-full px-4 py-3 bg-[#EFEFE8] dark:bg-[#1C1C24] hover:bg-[#D8FF00]/15 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <span className="font-display text-xs font-black uppercase tracking-wider text-[#0E0E11] dark:text-[#F4F4F6]">
                    Documentation &amp; Operational Test
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-mono font-bold text-[#52525E] dark:text-[#D8FF00]">
                    <span className="tabular-nums">
                      {checkedChecklist.length}/{checklistOptions.length}
                    </span>
                    {checklistOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {checklistOpen && (
                  <div className="p-3.5 border-t-2 border-[#1C1C22] dark:border-[#2F2F3D] space-y-2.5 bg-white dark:bg-[#14141A]">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setCheckedChecklist([...checklistOptions])}
                        className="zzz-chamfer-sm px-2.5 py-1 text-[11px] font-display font-black uppercase border border-[#1C1C22] dark:border-[#D8FF00] text-[#0E0E11] dark:text-[#D8FF00] hover:bg-[#D8FF00] hover:text-[#0E0E11] cursor-pointer transition-colors"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={() => setCheckedChecklist([])}
                        className="px-2.5 py-1 text-[11px] font-display font-bold uppercase border border-[#D4D4CC] dark:border-[#2F2F3D] text-[#52525E] dark:text-[#9A9AA8] hover:text-[#FF5A1F] cursor-pointer transition-colors"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {checklistOptions.map((item) => {
                        const checked = checkedChecklist.includes(item);
                        return (
                          <label
                            key={item}
                            className={`flex items-center gap-2.5 px-3 py-2.5 border-2 text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#0E0E11] dark:border-[#D8FF00] bg-[#D8FF00]/20 text-[#0E0E11] dark:text-[#D8FF00] font-bold'
                                : 'border-[#D4D4CC] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-[#0E0E11] dark:text-[#F4F4F6]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setCheckedChecklist((prev) =>
                                  prev.includes(item)
                                    ? prev.filter((x) => x !== item)
                                    : [...prev, item]
                                )
                              }
                              className="w-4 h-4 accent-[#D8FF00] shrink-0"
                            />
                            <span>{item}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Component-First Activity Builder */}
              <div className="border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1C1C24] p-4 space-y-3.5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                    Component <span className="text-[#F43F5E]">*</span>
                  </span>
                  <select
                    value={draftComp}
                    onChange={(e) => handleSelectDraftComponent(e.target.value)}
                    className="w-full h-11 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] text-sm font-mono text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
                  >
                    <option value="">Select {unitTypeLabel.toLowerCase()} component</option>
                    {componentKeys.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>

                {draftComp === 'Other' && (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                      Component Name <span className="text-[#F43F5E]">*</span>
                    </span>
                    <input
                      type="text"
                      value={draftOtherComp}
                      onChange={(e) => setDraftOtherComp(e.target.value)}
                      placeholder="Enter other component name"
                      className="w-full h-11 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] text-sm text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
                    />
                  </label>
                )}

                {draftCfg && draftCfg.locations.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                        Location
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftLocations((prev) =>
                            prev.length === draftCfg.locations.length ? [] : [...draftCfg.locations]
                          )
                        }
                        className="text-xs font-display font-black uppercase text-[#0284C7] dark:text-[#D8FF00] hover:underline cursor-pointer"
                      >
                        {draftLocations.length === draftCfg.locations.length
                          ? 'Clear'
                          : 'Select all'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {draftCfg.locations.map((loc) => {
                        const checked = draftLocations.includes(loc);
                        return (
                          <label
                            key={loc}
                            className={`flex items-center gap-2 px-3 py-2 border-2 text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#0E0E11] dark:border-[#D8FF00] bg-[#D8FF00]/20 text-[#0E0E11] dark:text-[#D8FF00] font-bold'
                                : 'border-[#D4D4CC] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setDraftLocations((prev) =>
                                  prev.includes(loc)
                                    ? prev.filter((x) => x !== loc)
                                    : [...prev, loc]
                                )
                              }
                              className="w-4 h-4 accent-[#D8FF00]"
                            />
                            <span>{loc}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {draftCfg && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                        Action <span className="text-[#F43F5E]">*</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const std = draftCfg.activities;
                          const allChecked = std.every((a) => draftActions.includes(a));
                          if (allChecked) {
                            setDraftActions([]);
                            setDraftCustomAction('');
                          } else {
                            setDraftActions([...std]);
                          }
                        }}
                        className="text-xs font-display font-black uppercase text-[#0284C7] dark:text-[#D8FF00] hover:underline cursor-pointer"
                      >
                        {draftCfg.activities.every((a) => draftActions.includes(a))
                          ? 'Clear'
                          : 'Select all'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {Array.from(new Set([...draftCfg.activities, 'Other'])).map((act) => {
                        const checked = draftActions.includes(act);
                        return (
                          <label
                            key={act}
                            className={`flex items-center gap-2 px-3 py-2 border-2 text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#0E0E11] dark:border-[#D8FF00] bg-[#D8FF00]/20 text-[#0E0E11] dark:text-[#D8FF00] font-bold'
                                : 'border-[#D4D4CC] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] text-[#0E0E11] dark:text-[#F4F4F6]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setDraftActions((prev) =>
                                  prev.includes(act)
                                    ? prev.filter((x) => x !== act)
                                    : [...prev, act]
                                )
                              }
                              className="w-4 h-4 accent-[#D8FF00]"
                            />
                            <span>{act}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {draftCustomSelected && (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                      Other Action <span className="text-[#F43F5E]">*</span>
                    </span>
                    <input
                      type="text"
                      maxLength={200}
                      value={draftCustomAction}
                      onChange={(e) => setDraftCustomAction(e.target.value)}
                      placeholder="Enter other action"
                      className="w-full h-11 px-3 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] text-sm text-[#0E0E11] dark:text-[#F4F4F6] focus:outline-none focus:border-[#D8FF00]"
                    />
                  </label>
                )}

                {draftHasReplacement && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-[#38BDF8]/10 border-2 border-[#38BDF8]">
                    <label className="sm:col-span-2 flex flex-col gap-1">
                      <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#0369A1] dark:text-[#38BDF8]">
                        Spare Part Quantity ({draftUom}) <span className="text-[#F43F5E]">*</span>
                      </span>
                      <input
                        type="number"
                        min={draftUom === 'liter' ? '0.01' : '1'}
                        step={draftUom === 'liter' ? 'any' : '1'}
                        value={draftQty}
                        onChange={(e) => setDraftQty(e.target.value)}
                        placeholder="Quantity"
                        className={sharpSmInputClass}
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#0369A1] dark:text-[#38BDF8]">
                        Unit
                      </span>
                      <select
                        value={draftUom}
                        onChange={(e) => setDraftUom(e.target.value as 'pcs' | 'set' | 'liter')}
                        className={sharpSmInputClass}
                      >
                        <option value="pcs">pcs</option>
                        <option value="set">set</option>
                        <option value="liter">liter</option>
                      </select>
                    </label>
                    <p className="sm:col-span-3 text-[11px] font-mono text-[#0369A1] dark:text-[#38BDF8] flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                      Replacement activities automatically sync to the Part Report module once the PM report is Approved.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!isDraftValid}
                  onClick={handleAddActivity}
                  className="zzz-chamfer-sm w-full h-10 border-2 border-[#0E0E11] dark:border-[#D8FF00] bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] zzz-ink-on-volt font-display font-black uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-[2px_2px_0px_#000000]"
                >
                  <Plus className="w-4 h-4" />
                  Add Activity
                </button>

                {activityError && (
                  <p className="text-xs font-mono font-bold text-[#F43F5E]">{activityError}</p>
                )}
              </div>

              {/* Recorded Component Activities */}
              {activityRecords.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
                    <span>Recorded Activities ({activityRecords.length})</span>
                    {replacementPartsCount > 0 && (
                      <span className="text-[#15803D] dark:text-[#22C55E]">
                        {replacementPartsCount} part replacement{replacementPartsCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  {activityRecords.map((rec, idx) => (
                    <div
                      key={rec.signature}
                      className="border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-white dark:bg-[#14141A] px-4 py-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#0E0E11] dark:text-[#F4F4F6]">
                            {rec.component_name}
                          </span>
                          {rec.is_replacement && (
                            <span className="zzz-chamfer-sm text-[10px] font-display font-black uppercase tracking-wider text-[#0369A1] dark:text-[#38BDF8] bg-[#38BDF8]/15 border border-[#38BDF8] px-1.5 py-0.5">
                              Part Replacement
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                          {rec.locations.length ? rec.locations.join(' · ') : 'Unspecified location'}
                        </p>
                        <p className="text-xs text-[#0E0E11] dark:text-[#D4D4D8]">
                          {rec.activities
                            .map((a) =>
                              isReplacementAction(a)
                                ? `${a} (${rec.quantity} ${rec.uom || 'pcs'})`
                                : a
                            )
                            .join(' · ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setActivityRecords((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="px-2.5 py-1.5 text-[11px] font-display font-black uppercase border-2 border-[#F43F5E]/60 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#F43F5E] hover:text-white transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </ZzzFolderPanel>
          </section>

          {/* ==================== PANEL 3: PM FINDINGS ==================== */}
          <section ref={section3Ref}>
            <ZzzFolderPanel
              tabLabel="03. PM FINDINGS"
              tabAccent={
                attentionSection === 3 && !sec3Complete
                  ? 'orange'
                  : sec3Complete
                  ? 'mint'
                  : 'volt'
              }
              barcode="PM-SEC-03"
              sticker={
                findingStatus === 'yes'
                  ? { label: `${findings.length} FINDINGS`, tone: 'orange' }
                  : sec3Complete
                  ? { label: 'DONE', tone: 'mint' }
                  : undefined
              }
              bodyClassName="p-4 sm:p-5 space-y-4"
            >
              <label className="flex flex-col gap-1.5">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  PM / Daily Checklist Findings <span className="text-[#F43F5E]">*</span>
                </span>
                <select
                  value={findingStatus}
                  onChange={(e) =>
                    handleFindingStatusChange(e.target.value as PmFindingStatus | '')
                  }
                  className={sharpInputClass}
                >
                  <option value="">Select status</option>
                  <option value="none">No Findings</option>
                  <option value="yes">Has Findings</option>
                  <option value="unknown">Not Yet Known</option>
                </select>
              </label>

              {findingStatus === 'yes' && (
                <div className="space-y-3">
                  {findings.map((f, idx) => {
                    const locOptions =
                      f.comp === 'Other'
                        ? componentMaster['Other']?.locations || []
                        : componentMaster[f.comp]?.locations || [];
                    return (
                      <div
                        key={f.uid}
                        className="border-2 border-[#FF5A1F]/70 bg-[#F5F5F0] dark:bg-[#1C1C24] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-xs font-black uppercase tracking-wider text-[#FF5A1F]">
                            Finding #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFindings((prev) => prev.filter((x) => x.uid !== f.uid))
                            }
                            className="px-2.5 py-1 text-[11px] font-display font-black uppercase border border-[#F43F5E] text-[#BE123C] dark:text-[#FB7185] hover:bg-[#F43F5E] hover:text-white cursor-pointer transition-colors"
                          >
                            Remove
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="flex flex-col gap-1">
                            <span className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                              Component <span className="text-[#F43F5E]">*</span>
                            </span>
                            <select
                              value={f.comp}
                              onChange={(e) => updateFindingRow(f.uid, { comp: e.target.value })}
                              className={sharpSmInputClass}
                            >
                              <option value="">Select component</option>
                              {componentKeys.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="flex flex-col gap-1">
                            <span className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                              Condition <span className="text-[#F43F5E]">*</span>
                            </span>
                            <select
                              value={f.issue}
                              onChange={(e) => updateFindingRow(f.uid, { issue: e.target.value })}
                              className={sharpSmInputClass}
                            >
                              <option value="">Select condition</option>
                              {PM_ISSUES.map((iss) => (
                                <option key={iss} value={iss}>
                                  {iss}
                                </option>
                              ))}
                            </select>
                          </label>

                          {f.comp === 'Other' && (
                            <label className="sm:col-span-2 flex flex-col gap-1">
                              <span className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                                Other Component <span className="text-[#F43F5E]">*</span>
                              </span>
                              <input
                                type="text"
                                value={f.otherComp}
                                onChange={(e) =>
                                  updateFindingRow(f.uid, { otherComp: e.target.value })
                                }
                                placeholder="Component name"
                                className={sharpSmInputClass}
                              />
                            </label>
                          )}

                          {f.issue === 'Other' && (
                            <label className="sm:col-span-2 flex flex-col gap-1">
                              <span className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                                Other Condition <span className="text-[#F43F5E]">*</span>
                              </span>
                              <input
                                type="text"
                                value={f.otherIssue}
                                onChange={(e) =>
                                  updateFindingRow(f.uid, { otherIssue: e.target.value })
                                }
                                placeholder="Observed condition"
                                className={sharpSmInputClass}
                              />
                            </label>
                          )}

                          {locOptions.length > 0 && (
                            <label className="sm:col-span-2 flex flex-col gap-1">
                              <span className="font-display text-[10px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                                Location <span className="font-mono font-normal lowercase">(optional)</span>
                              </span>
                              <select
                                value={f.loc}
                                onChange={(e) => updateFindingRow(f.uid, { loc: e.target.value })}
                                className={sharpSmInputClass}
                              >
                                <option value="">Select location (optional)</option>
                                {locOptions.map((l) => (
                                  <option key={l} value={l}>
                                    {l}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={addFindingRow}
                    className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-black uppercase tracking-wider border-2 border-[#FF5A1F] text-[#C2410C] dark:text-[#FF5A1F] bg-[#FF5A1F]/10 hover:bg-[#FF5A1F] hover:text-[#0E0E11] cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Finding
                  </button>
                </div>
              )}
            </ZzzFolderPanel>
          </section>

          {/* ==================== PANEL 4: OUTSTANDING & NOTE + SUBMIT ==================== */}
          <ZzzFolderPanel
            tabLabel="04. OUTSTANDING & NOTE"
            tabAccent="dark"
            barcode="PM-SEC-04"
            bodyClassName="p-0"
          >
            <div className="p-4 sm:p-5 space-y-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Outstanding
                </span>
                <textarea
                  rows={2}
                  value={outstanding}
                  onChange={(e) => setOutstanding(e.target.value)}
                  placeholder="Pending follow-up work (if any)"
                  className="w-full px-3 py-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-sm text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none focus:bg-white dark:focus:bg-[#14141A] focus:border-[#D8FF00]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-display text-[11px] font-black uppercase tracking-wider text-[#52525E] dark:text-[#9A9AA8]">
                  Note
                </span>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Additional notes (if any)"
                  className="w-full px-3 py-2.5 border-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#F5F5F0] dark:bg-[#1E1E26] text-sm text-[#0E0E11] dark:text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none focus:bg-white dark:focus:bg-[#14141A] focus:border-[#D8FF00]"
                />
              </label>
            </div>

            {/* Footer Progress & Save CTA */}
            <div className="px-4 sm:px-5 py-4 border-t-2 border-[#1C1C22] dark:border-[#2F2F3D] bg-[#EFEFE8] dark:bg-[#1C1C24] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="w-full sm:w-64 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
                  <span>
                    <span className="text-[#F43F5E] font-bold">*</span> Required
                  </span>
                  <span className="font-black text-[#0E0E11] dark:text-[#D8FF00] tabular-nums">
                    {completedSectionsCount}/3 sections ready
                  </span>
                </div>
                <ZzzEnergyBar
                  value={completedSectionsCount}
                  maxValue={3}
                  segments={12}
                  tone={completedSectionsCount === 3 ? 'mint' : 'volt'}
                  heightClass="h-2.5"
                />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="zzz-chamfer-sm zzz-tactical-press h-11 px-6 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] zzz-ink-on-volt border-2 border-[#0E0E11] shadow-[4px_4px_0px_#000000] font-display text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer shrink-0"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ClipboardCheck className="w-4 h-4" />
                )}
                {isEditMode ? 'Save Changes' : 'Save Report'}
              </button>
            </div>

            {submitError && (
              <div className="px-5 py-3 bg-[#F43F5E]/15 border-t-2 border-[#F43F5E] flex items-center gap-2 text-xs font-mono font-bold text-[#BE123C] dark:text-[#FB7185]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}
          </ZzzFolderPanel>
        </div>

        {/* ==================== RIGHT COLUMN: STICKY LIVE WHATSAPP TERMINAL ==================== */}
        <aside className="xl:col-span-5 xl:sticky xl:top-20 space-y-3">
          <ZzzFolderPanel
            tabLabel="WHATSAPP TERMINAL"
            tabAccent="dark"
            barcode="WA-SYNC"
            scanlines
            rightSlot={
              <button
                type="button"
                onClick={handleCopyWhatsapp}
                className="zzz-chamfer-sm inline-flex items-center gap-1.5 px-3 py-1 bg-[#D8FF00] hover:bg-[#E5FF4D] text-[#0E0E11] border-2 border-[#0E0E11] text-[11px] font-display font-black uppercase tracking-wider transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
            }
            bodyClassName="p-4 sm:p-5 space-y-3"
          >
            <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8]">
              Live ready-to-send WhatsApp report preview
            </p>
            <pre className="font-sans whitespace-pre-wrap break-words text-[13px] leading-relaxed bg-[#F5F5F0] dark:bg-[#121217] border-2 border-[#1C1C22] dark:border-[#2F2F3D] p-4 max-h-[60vh] overflow-y-auto text-[#0E0E11] dark:text-[#F4F4F6]">
              {whatsappPreviewText}
            </pre>

            {copyStatus && (
              <div className="text-xs font-mono font-bold text-[#15803D] dark:text-[#4ADE80] bg-[#22C55E]/15 border-2 border-[#22C55E] px-3 py-2 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{copyStatus}</span>
              </div>
            )}

            {durationWarnings.length > 0 && (
              <div className="text-xs font-mono font-bold text-[#C2410C] dark:text-[#FF7849] bg-[#FF5A1F]/15 border-2 border-[#FF5A1F] px-3 py-2 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#FF5A1F] shrink-0 mt-0.5" />
                <span>{durationWarnings.join(' ')}</span>
              </div>
            )}

            <p className="text-[11px] font-mono text-[#52525E] dark:text-[#9A9AA8] text-center pt-1">
              {user?.role === 'Admin' || user?.role === 'Coordinator'
                ? 'Reports submitted by Admin/Coordinator are automatically Approved.'
                : 'Technician reports enter the Pending Approval queue before syncing to Part Report.'}
            </p>
          </ZzzFolderPanel>
        </aside>
      </div>
    </div>
  );
};
