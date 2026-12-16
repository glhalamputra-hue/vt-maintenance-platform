import React, { useState, useEffect, useMemo } from 'react';
import {
  Wrench,
  Save,
  AlertTriangle,
  Loader2,
  Search,
  Check,
  Building2,
  Calendar,
  FileText,
  ArrowLeft
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import {
  Vendor,
  Unit,
  ComponentItem,
  PartReplacement,
  PartSourceCategory
} from '../types/index.js';
import {
  MultiComponentDropdown,
  HandledComponentItem
} from '../components/common/MultiComponentDropdown.js';
import { getWIBDate, formatVendorName } from '../utils/format.js';

interface CreatePartReplacementPageProps {
  editingId?: number | null;
  onSuccess: (reportId: number) => void;
  onCancel: () => void;
}

type ManualSourceOption = 'Preventive Maintenance' | 'Finding/Corrective Maintenance';

const SOURCE_OPTIONS: Array<{ value: ManualSourceOption; label: string; desc: string }> = [
  { value: 'Preventive Maintenance', label: 'Preventive Maintenance', desc: 'Scheduled PM part replacement' },
  { value: 'Finding/Corrective Maintenance', label: 'Finding/Corrective Maintenance', desc: 'Replacement from finding or corrective maintenance' }
];

const formatUnitTypeLabel = (type: 'Elevator' | 'Eskalator') =>
  type === 'Eskalator' ? 'Escalator' : 'Elevator';

export const CreatePartReplacementPage: React.FC<CreatePartReplacementPageProps> = ({
  editingId = null,
  onSuccess,
  onCancel
}) => {
  const { user } = useAuth();
  const [loadingMaster, setLoadingMaster] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Master data
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [reporters, setReporters] = useState<string[]>([]);

  // Form state
  const [replacementDate, setReplacementDate] = useState(getWIBDate());
  const [sourceCategory, setSourceCategory] = useState<ManualSourceOption>('Preventive Maintenance');
  const [technicianName, setTechnicianName] = useState('');
  const [unitType, setUnitType] = useState<'Elevator' | 'Eskalator'>('Elevator');
  const [vendorId, setVendorId] = useState<string>('');
  const [unitId, setUnitId] = useState<string>('');
  const [escalatorZone, setEscalatorZone] = useState<string>('ALL');
  const [unitSearch, setUnitSearch] = useState('');
  const [handledComponents, setHandledComponents] = useState<HandledComponentItem[]>([]);
  const [workNotes, setWorkNotes] = useState('');
  const [editingReportNumber, setEditingReportNumber] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      setLoadingMaster(true);
      try {
        const masterRes = await apiRequest<{ success: boolean; data: any }>('/master/all');
        if (!active) return;

        const mVendors: Vendor[] = masterRes.data?.vendors || [];
        const mUnits: Unit[] = masterRes.data?.units || [];
        const mComponents: ComponentItem[] = masterRes.data?.components || [];
        const mReporters: string[] = masterRes.data?.reporters || [];

        setVendors(mVendors);
        setUnits(mUnits);
        setComponents(mComponents);
        setReporters(mReporters);

        if (editingId) {
          const detailRes = await apiRequest<{ success: boolean; data: PartReplacement }>(
            `/part-replacements/${editingId}`
          );
          if (!active) return;
          if (detailRes.success && detailRes.data) {
            const rep = detailRes.data;
            setEditingReportNumber(rep.report_number);
            setReplacementDate(rep.replacement_date || getWIBDate());
            setUnitType(rep.unit_type);
            setVendorId(String(rep.vendor_id));
            setUnitId(String(rep.unit_id));
            setSourceCategory(
              rep.source_category === 'Preventive Maintenance'
                ? 'Preventive Maintenance'
                : 'Finding/Corrective Maintenance'
            );
            setTechnicianName(rep.technician_name || '');
            setWorkNotes(rep.work_notes || '');
            setHandledComponents(
              (rep.items || []).map((it) => ({
                id: `${it.id || Math.random().toString(36).slice(2)}`,
                name: it.component_name,
                quantity: it.quantity,
                unit: it.unit
              }))
            );
          }
        } else {
          // Default technician for non-vendor user
          if (user && user.role !== 'Vendor') {
            const cleanUser = user.name.replace(/\s*\([^)]*\)\s*$/, '').trim();
            if (mReporters.includes(cleanUser)) {
              setTechnicianName(cleanUser);
            } else if (mReporters.includes(user.name)) {
              setTechnicianName(user.name);
            } else if (mReporters.length > 0) {
              setTechnicianName(mReporters[0]);
            }
          } else if (mReporters.length > 0) {
            setTechnicianName(mReporters[0]);
          }
        }
      } catch (err: any) {
        if (active) setErrorMsg(err.message || 'Failed to load Master Data.');
      } finally {
        if (active) setLoadingMaster(false);
      }
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, [editingId, user]);

  // Vendors filtered strictly by Unit Type (same logic as Call Center)
  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => v.unit_type === unitType);
  }, [vendors, unitType]);

  // Auto-select single vendor (e.g., Eskalator -> Kinetix) when switching unitType
  const handleUnitTypeChange = (nextType: 'Elevator' | 'Eskalator') => {
    if (nextType === unitType) return;
    setUnitType(nextType);
    setUnitId('');
    setUnitSearch('');
    setEscalatorZone('ALL');
    setHandledComponents([]);

    const matchingVendors = vendors.filter((v) => v.unit_type === nextType);
    if (matchingVendors.length === 1) {
      setVendorId(String(matchingVendors[0].id));
    } else {
      setVendorId('');
    }
  };

  // Auto-select Kinetix if Eskalator has only 1 vendor and vendorId is empty
  useEffect(() => {
    if (!editingId && filteredVendors.length === 1 && !vendorId) {
      setVendorId(String(filteredVendors[0].id));
    }
  }, [filteredVendors, vendorId, editingId]);

  // Units strictly filtered by selected vendor (+ optional Escalator zone & search)
  const filteredUnits = useMemo(() => {
    if (!vendorId) return [];
    const vIdNum = parseInt(vendorId, 10);
    return units.filter((u) => {
      if (u.vendor_id !== vIdNum) return false;
      if (unitType === 'Eskalator' && escalatorZone !== 'ALL') {
        const area = (u.area || '').toLowerCase();
        if (!area.includes(escalatorZone.toLowerCase())) return false;
      }
      if (unitSearch.trim()) {
        const q = unitSearch.toLowerCase().trim();
        const matchName = u.name.toLowerCase().includes(q);
        const matchArea = (u.area || '').toLowerCase().includes(q);
        return matchName || matchArea;
      }
      return true;
    });
  }, [units, vendorId, unitType, escalatorZone, unitSearch]);

  // Components strictly filtered by Unit Type (Elevator vs Eskalator)
  const filteredComponents = useMemo(() => {
    return components.filter((c) => (c.unit_type || 'Eskalator') === unitType);
  }, [components, unitType]);

  const selectedUnitObj = useMemo(
    () => units.find((u) => String(u.id) === unitId) || null,
    [units, unitId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!replacementDate) {
      setErrorMsg('Replacement date is required.');
      return;
    }
    if (!vendorId) {
      setErrorMsg('Please select a Vendor.');
      return;
    }
    if (!unitId) {
      setErrorMsg('Please select a Unit.');
      return;
    }
    if (!technicianName.trim()) {
      setErrorMsg('Technician name is required.');
      return;
    }
    if (handledComponents.length === 0) {
      setErrorMsg('Please select or enter at least 1 replaced component.');
      return;
    }

    const payload = {
      replacement_date: replacementDate,
      unit_type: unitType,
      vendor_id: parseInt(vendorId, 10),
      unit_id: parseInt(unitId, 10),
      source_category: sourceCategory,
      technician_name: technicianName.trim(),
      work_notes: workNotes.trim() || null,
      items: handledComponents.map((it) => ({
        component_name: it.name.trim(),
        quantity: Math.max(1, parseInt(String(it.quantity), 10) || 1),
        unit: it.unit
      }))
    };

    setSubmitting(true);
    try {
      if (editingId) {
        await apiRequest(`/part-replacements/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        onSuccess(editingId);
      } else {
        const res = await apiRequest<{ success: boolean; id: number }>('/part-replacements', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        onSuccess(res.id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save part replacement report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingMaster) {
    return (
      <div className="bg-white rounded-[20px] border border-[#E2E8F0] p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#0F766E] animate-spin" />
        <p className="text-xs font-medium text-[#64748B]">Loading master components &amp; units...</p>
      </div>
    );
  }

  const unitTypeDisplay = formatUnitTypeLabel(unitType);

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Header Card */}
      <div className="bg-white p-4 sm:p-5 rounded-[20px] border border-[#E2E8F0] shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-[#EDF3FC] text-[#0F766E] flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-[17px] font-bold text-[#0F172A] leading-tight">
              {editingId
                ? `Edit Part Replacement Report (${editingReportNumber || `#${editingId}`})`
                : 'New Part Replacement Report'}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[10px] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[14px] flex items-start gap-2.5 text-xs text-[#C53B49] font-semibold">
          <AlertTriangle className="w-4 h-4 text-[#C53B49] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Section 1: Date, Source, Technician */}
        <div className="bg-white p-5 rounded-[20px] border border-[#E2E8F0] shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
              1
            </span>
            <h3 className="text-sm font-bold text-[#0F172A]">General Information &amp; Work Source</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Replacement Date <span className="text-[#C53B49]">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#0F766E] absolute left-3 top-3 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={replacementDate}
                  onChange={(e) => setReplacementDate(e.target.value)}
                  className="w-full text-xs font-mono pl-9 pr-3 py-2.5 min-h-[42px] bg-white border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Technician Name <span className="text-[#C53B49]">*</span>
              </label>
              <select
                required
                value={technicianName}
                onChange={(e) => setTechnicianName(e.target.value)}
                className="w-full text-xs font-semibold px-3 py-2.5 min-h-[42px] bg-white border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
              >
                <option value="">-- Select Technician --</option>
                {reporters.map((rep) => (
                  <option key={rep} value={rep}>
                    {rep}
                  </option>
                ))}
                {technicianName && !reporters.includes(technicianName) && (
                  <option value={technicianName}>{technicianName}</option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Source Category <span className="text-[#C53B49]">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SOURCE_OPTIONS.map((opt) => {
                const active = sourceCategory === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSourceCategory(opt.value)}
                    className={`px-3.5 py-2.5 min-h-[42px] rounded-[12px] border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#EDF3FC] border-[#0D9488] ring-1 ring-[#0D9488]'
                        : 'bg-white border-[#E2E8F0] hover:bg-[#F0FDFA]'
                    }`}
                  >
                    <span className={`text-xs font-bold ${active ? 'text-[#3566B3]' : 'text-[#0F172A]'}`}>
                      {opt.label}
                    </span>
                    {active && (
                      <span className="w-4 h-4 rounded-full bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 2: Unit Type -> Vendor -> Unit */}
        <div className="bg-white p-5 rounded-[20px] border border-[#E2E8F0] shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
              2
            </span>
            <h3 className="text-sm font-bold text-[#0F172A]">Unit Type, Vendor &amp; Unit</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Unit Type */}
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Unit Type <span className="text-[#C53B49]">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(['Elevator', 'Eskalator'] as const).map((type) => {
                  const selected = unitType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleUnitTypeChange(type)}
                      className={`py-2.5 px-4 min-h-[42px] text-xs font-bold rounded-[12px] border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                          : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      {formatUnitTypeLabel(type)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Vendor */}
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Vendor <span className="text-[#C53B49]">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {filteredVendors.map((v) => {
                  const active = vendorId === String(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setVendorId(String(v.id));
                        setUnitId('');
                        setUnitSearch('');
                      }}
                      className={`flex-1 min-w-[96px] py-2.5 px-3 min-h-[42px] text-xs font-bold rounded-[12px] border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#EDF3FC] text-[#3566B3] border-[#0D9488] ring-1 ring-[#0D9488]'
                          : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      {formatVendorName(v.name)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Unit Picker */}
          {vendorId && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Select Unit ({filteredUnits.length} available) <span className="text-[#C53B49]">*</span>
                </label>

                {unitType === 'Eskalator' && (
                  <div className="flex flex-wrap items-center gap-1">
                    {['ALL', 'North Wing', 'South Wing', 'Central Atrium'].map((zone) => (
                      <button
                        key={zone}
                        type="button"
                        onClick={() => setEscalatorZone(zone)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-[8px] border transition-colors cursor-pointer ${
                          escalatorZone === zone
                            ? 'bg-[#0F766E] text-white border-[#0F766E]'
                            : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                        }`}
                      >
                        {zone === 'ALL' ? 'All Areas' : zone}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-3" />
                <input
                  type="text"
                  value={unitSearch}
                  onChange={(e) => setUnitSearch(e.target.value)}
                  placeholder="Search unit code or mall area..."
                  className="w-full text-xs pl-9 pr-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                />
              </div>

              {selectedUnitObj && (
                <div className="px-3 py-2 bg-[#EDF3FC] border border-[#C5D8F6] rounded-[10px] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-[#0F766E]" />
                    <span className="font-bold text-[#3566B3]">Selected Unit:</span>
                    <span className="font-mono font-bold text-[#0F172A]">{selectedUnitObj.name}</span>
                    {selectedUnitObj.area && (
                      <span className="text-[#64748B]">({selectedUnitObj.area})</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setUnitId('')}
                    className="text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[210px] overflow-y-auto p-1">
                {filteredUnits.map((u) => {
                  const isSel = String(u.id) === unitId;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setUnitId(String(u.id))}
                      className={`px-3 py-2 rounded-[10px] border text-left transition-all cursor-pointer ${
                        isSel
                          ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                          : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      <div className="font-mono text-xs font-bold truncate">{u.name}</div>
                      {u.area && (
                        <div className={`text-[10px] truncate mt-0.5 ${isSel ? 'text-white/80' : 'text-[#64748B]'}`}>
                          {u.area}
                        </div>
                      )}
                    </button>
                  );
                })}
                {filteredUnits.length === 0 && (
                  <div className="col-span-full py-6 text-center text-xs text-[#64748B]">
                    No units found for this filter.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Section 3: Multi-Component Selection + Work Notes */}
        <div className="bg-white p-5 rounded-[20px] border border-[#E2E8F0] shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
            <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
              3
            </span>
            <h3 className="text-sm font-bold text-[#0F172A]">
              Replaced Components ({unitTypeDisplay}) &amp; Work Notes
            </h3>
          </div>

          <MultiComponentDropdown
            components={filteredComponents}
            value={handledComponents}
            onChange={setHandledComponents}
            allowNoReplacement={false}
            required
            label=""
            placeholder="Select Component"
          />

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Replacement Work Notes</span>
            </label>
            <textarea
              rows={3}
              value={workNotes}
              onChange={(e) => setWorkNotes(e.target.value)}
              placeholder="Example: Replaced worn step roller and lower comb plate; tested unit and confirmed normal operation..."
              className="w-full text-xs px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F0FDFA] rounded-[12px] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[12px] shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{editingId ? 'Save Changes' : 'Submit Part Replacement Report'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
