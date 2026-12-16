import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Clock,
  Calendar,
  Layers,
  ArrowRight,
  CheckSquare,
  Wrench,
  Search,
  Users,
  Check,
  Building,
  HelpCircle,
  X,
  Plus,
  Power
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { Vendor, Unit, ErrorCode, ComponentItem, UnitFinding } from '../types/index.js';
import { formatVendorName, formatDate, getWIBDate, getWIBTime } from '../utils/format.js';
import { MultiComponentDropdown, HandledComponentItem } from '../components/common/MultiComponentDropdown.js';
import { MultiErrorCodeDropdown } from '../components/common/MultiErrorCodeDropdown.js';

interface CreateTicketPageProps {
  onSuccess: (newTicketId: number) => void;
  onCancel: () => void;
}

// Master Findings per Specification (CRITICAL: Preserved in Bahasa Indonesia)
export const ELEVATOR_FINDINGS = [
  'Noise pada elevator',
  'Elevator Stuck / Berhenti Mendadak',
  'Gangguan Pintu (Door Malfunction)',
  'Gangguan Tombol (Button Malfunction)',
  'Gangguan Indikator / Display',
  'Lampu Berkedip (Flickering)',
  'Kesalahan Pengguna (Human Error)',
  'Kebocoran Air (Water Leakage)',
  'Kipas Ventilasi Off',
  'Gangguan Pencahayaan',
  'Lainnya (Others)'
] as const;

export const ESKALATOR_FINDINGS = [
  'Noise Motor',
  'Noise Step Chain',
  'Step Bergesekan dengan Comb Plate / Step Turun',
  'Eskalator Berulang Kali OFF (Recurrent Off)',
  'Noise Handrail System (Chain / Roller / Belt)',
  'Handrail Tersendat / Berhenti / Marking / Bergesekan',
  'Listrik Statis pada Handrail',
  'Kerusakan Step / Yellow Step / Comb Plate',
  'Suara Abnormal / Getaran Berlebih',
  'Key Switch / Emergency Stop Tidak Berfungsi',
  'Keluhan Operasional / HSE / Management',
  'Lainnya (Others)'
] as const;

export const ENTRAPMENT_TRIGGER_FINDINGS = [
  'Elevator Stuck / Berhenti Mendadak',
  'Gangguan Pintu (Door Malfunction)',
  'Kesalahan Pengguna (Human Error)'
];

export const isEscalatorShutdownTrigger = (finding: string): boolean => {
  const norm = (finding || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!norm) return false;
  return (
    norm.includes('keluhan operasional') ||
    norm.includes('keluhan oprasional') ||
    norm.includes('lainnya') ||
    norm.includes('lainya') ||
    norm === 'noise motor' ||
    norm.includes('handrail tersendat') ||
    norm.includes('off 1x')
  );
};

const cleanName = (name: string): string => {
  if (!name) return '';
  return name.replace(/\s*\([^)]*\)/g, '').trim();
};

export const CreateTicketPage: React.FC<CreateTicketPageProps> = ({ onSuccess, onCancel }) => {
  const { user } = useAuth();

  // Workflow Step 1: Report Information
  const [ticketNumber, setTicketNumber] = useState('');
  const [problemDate, setProblemDate] = useState('');
  const [problemTime, setProblemTime] = useState('');
  const [reporterName, setReporterName] = useState('');

  // Workflow Step 2: Location & Unit
  const [unitType, setUnitType] = useState<'Elevator' | 'Eskalator'>('Elevator');
  const [vendorId, setVendorId] = useState<string>('');
  const [mallArea, setMallArea] = useState<'All' | 'North Wing' | 'South Wing' | 'Central Atrium'>('All');
  const [unitSearch, setUnitSearch] = useState('');
  const [unitId, setUnitId] = useState<string>('');

  // Workflow Step 3: Last Preventive Maintenance (Required)
  const [lastPmDate, setLastPmDate] = useState('');

  // Workflow Step 4: Unit Findings (Indonesian options)
  const [findingCategories, setFindingCategories] = useState<string[]>([]);
  const [customFindingText, setCustomFindingText] = useState('');
  const [statusEntrapment, setStatusEntrapment] = useState<'No' | 'Yes'>('No');
  const [passengerCount, setPassengerCount] = useState<string>('');
  const [entrapmentDuration, setEntrapmentDuration] = useState<string>('');
  const [escalatorShutdownStatus, setEscalatorShutdownStatus] = useState<'' | 'Yes' | 'No'>('');

  // Workflow Step 4: Additional Information
  const [keteranganTemuan, setKeteranganTemuan] = useState('');
  const [isDirectClose, setIsDirectClose] = useState<boolean>(false);
  const [progress, setProgress] = useState('');
  const [selectedErrorCodes, setSelectedErrorCodes] = useState<string[]>([]);
  // Multiple Handled Components with Quantity & Unit (PCS / SET)
  const [handledComponents, setHandledComponents] = useState<
    { id: string; name: string; quantity: number | string; unit: 'PCS' | 'SET' }[]
  >([]);
  const [isNoComponentReplacement, setIsNoComponentReplacement] = useState(true);
  const [selectedComponentInput, setSelectedComponentInput] = useState('');
  const [customComponentName, setCustomComponentName] = useState('');
  const [componentQtyInput, setComponentQtyInput] = useState('1');
  const [componentUnitInput, setComponentUnitInput] = useState<'PCS' | 'SET'>('PCS');

  const [elevatorErrorCode, setElevatorErrorCode] = useState('');
  const [closedBy, setClosedBy] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [closeTime, setCloseTime] = useState('');

  // Validation state
  const [isDuplicateTicket, setIsDuplicateTicket] = useState(false);
  const [checkingTicket, setCheckingTicket] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Master Data Cache
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [reporters, setReporters] = useState<string[]>([]);
  const [errorCodes, setErrorCodes] = useState<ErrorCode[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [unitFindings, setUnitFindings] = useState<UnitFinding[]>([]);

  // Initialize dates and default user with WIB (Asia/Jakarta, UTC+7)
  useEffect(() => {
    const currentDate = getWIBDate();
    const currentTime = getWIBTime();

    setProblemDate(currentDate);
    setProblemTime(currentTime);
    setCloseDate(currentDate);
    setCloseTime(currentTime);

    // Ticket number starts empty as requested by user
    setTicketNumber('');

    // Fetch master data
    apiRequest<{ success: boolean; data: any }>('/master/all')
      .then((res) => {
        if (res.success && res.data) {
          setVendors(res.data.vendors || []);
          setUnits(res.data.units || []);
          const cleanReporters = (res.data.reporters || []).map((r: string) => cleanName(r));
          setReporters(cleanReporters);
          setErrorCodes(res.data.errorCodes || []);
          setComponents(res.data.components || []);
          setUnitFindings(res.data.problemDetails || []);

          if (user?.name && user.role?.toLowerCase() !== 'vendor') {
            const currentClean = cleanName(user.name);
            setReporterName(currentClean);
            setClosedBy(currentClean);
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load form master data:', err);
      })
      .finally(() => {
        setInitLoading(false);
      });
  }, [user]);

  // When unitType changes, auto-select vendor if only 1 exists (e.g. Kinetix for Eskalator)
  useEffect(() => {
    setFindingCategories([]);
    setCustomFindingText('');
    setUnitId('');
    setUnitSearch('');

    if (unitType === 'Eskalator') {
      const bercaEskalator = vendors.find((v) => v.unit_type === 'Eskalator');
      if (bercaEskalator) {
        setVendorId(bercaEskalator.id.toString());
      }
    } else {
      const currentVendor = vendors.find((v) => v.id.toString() === vendorId);
      if (!currentVendor || currentVendor.unit_type !== 'Elevator') {
        const firstElevatorVendor = vendors.find((v) => v.unit_type === 'Elevator');
        if (firstElevatorVendor) {
          setVendorId(firstElevatorVendor.id.toString());
        }
      }
    }
  }, [unitType, vendors]);

  // Reset unit when vendor changes
  useEffect(() => {
    setUnitId('');
    setUnitSearch('');
  }, [vendorId]);

  // When findingCategories changes, check if entrapment inputs are relevant
  const showEntrapmentSection = useMemo(() => {
    return unitType === 'Elevator' && findingCategories.some((cat) => ENTRAPMENT_TRIGGER_FINDINGS.includes(cat));
  }, [unitType, findingCategories]);

  useEffect(() => {
    if (!showEntrapmentSection) {
      setStatusEntrapment('No');
      setPassengerCount('');
      setEntrapmentDuration('');
    }
  }, [showEntrapmentSection]);

  // Show Escalator Shutdown question when specific Escalator findings are selected
  const showEscalatorShutdownSection = useMemo(() => {
    return unitType === 'Eskalator' && findingCategories.some((cat) => isEscalatorShutdownTrigger(cat));
  }, [unitType, findingCategories]);

  useEffect(() => {
    if (!showEscalatorShutdownSection) {
      setEscalatorShutdownStatus('');
    }
  }, [showEscalatorShutdownSection]);

  const toggleFinding = (item: string) => {
    setFindingCategories((prev) => {
      if (prev.includes(item)) {
        return prev.filter((f) => f !== item);
      } else {
        return [...prev, item];
      }
    });
  };

  const checkDuplicateNumber = async (num: string) => {
    const trimmed = num.trim();
    if (!trimmed) {
      setIsDuplicateTicket(false);
      return;
    }
    setCheckingTicket(true);
    try {
      const res = await apiRequest<{ exists: boolean }>(`/tickets/check-number?number=${encodeURIComponent(trimmed)}`);
      setIsDuplicateTicket(!!res.exists);
      if (res.exists) {
        setErrorMsg('Ticket number already registered. Please provide a different ticket number.');
      } else if (errorMsg.includes('Ticket number already registered')) {
        setErrorMsg('');
      }
    } catch {
      // ignore
    } finally {
      setCheckingTicket(false);
    }
  };

  const handleAddComponent = () => {
    let nameToAdd = selectedComponentInput.trim();
    if (nameToAdd === 'CUSTOM') {
      nameToAdd = customComponentName.trim();
    }
    if (!nameToAdd) return;
    const qty = Math.max(1, parseInt(componentQtyInput, 10) || 1);
    setHandledComponents((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        name: nameToAdd,
        quantity: qty,
        unit: componentUnitInput
      }
    ]);
    setIsNoComponentReplacement(false);
    setSelectedComponentInput('');
    setCustomComponentName('');
    setComponentQtyInput('1');
    setComponentUnitInput('PCS');
  };

  const handleRemoveComponent = (id: string) => {
    setHandledComponents((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) {
        setIsNoComponentReplacement(true);
      }
      return next;
    });
  };

  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      if (u.vendor_id.toString() !== vendorId) return false;
      if (unitType === 'Eskalator' && mallArea !== 'All') {
        const uArea = (u.area || '').toLowerCase();
        const targetArea = mallArea.toLowerCase();
        if (targetArea === 'skybridge') {
          if (!uArea.includes('skybridge') && !u.name.toUpperCase().startsWith('CE')) return false;
        } else if (!uArea.includes(targetArea)) {
          return false;
        }
      }
      if (unitSearch.trim()) {
        const q = unitSearch.trim().toLowerCase();
        return u.name.toLowerCase().includes(q) || (u.area && u.area.toLowerCase().includes(q));
      }
      return true;
    });
  }, [units, vendorId, unitType, mallArea, unitSearch]);



  const handleFormSubmit = async (e: React.FormEvent, directCloseOverride?: boolean) => {
    e.preventDefault();
    setErrorMsg('');

    const willCloseDirectly = directCloseOverride !== undefined ? directCloseOverride : isDirectClose;

    if (!ticketNumber.trim()) {
      setErrorMsg('Ticket Number is required.');
      return;
    }
    if (isDuplicateTicket) {
      setErrorMsg('Ticket number is already registered. Please provide a different ticket number.');
      return;
    }
    if (!vendorId || !unitId) {
      setErrorMsg('Vendor and Unit selection are required.');
      return;
    }
    if (!lastPmDate || !lastPmDate.trim()) {
      setErrorMsg('Last Preventive Maintenance (Last PM) date is required.');
      return;
    }
    if (findingCategories.length === 0) {
      setErrorMsg('Please select at least 1 Unit Finding.');
      return;
    }
    if (findingCategories.includes('Lainnya (Others)') && !customFindingText.trim()) {
      setErrorMsg('Please specify details for other findings.');
      return;
    }
    if (showEscalatorShutdownSection && !escalatorShutdownStatus) {
      setErrorMsg('Please select Yes or No for "Is the escalator turned off during operating hours?".');
      return;
    }
    if (!reporterName.trim()) {
      setErrorMsg('Reporter Name is required.');
      return;
    }
    if (willCloseDirectly && (!progress || !progress.trim())) {
      setErrorMsg('Work resolution progress description is required to directly CLOSE the ticket.');
      return;
    }

    const compiledFindings = findingCategories.map((cat) => {
      if (cat === 'Lainnya (Others)') {
        return customFindingText.trim() ? `Lainnya: ${customFindingText.trim()}` : 'Lainnya';
      }
      return cat;
    });
    const finalFinding = compiledFindings.join(', ');

    let finalErrorCodesList: string[] = [];
    if (unitType === 'Elevator') {
      if (elevatorErrorCode.trim()) {
        finalErrorCodesList = elevatorErrorCode
          .split(/[,/]+/)
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean);
      }
    } else {
      finalErrorCodesList = [...selectedErrorCodes];
    }

    // Compute final handled components list
    let componentsToSubmit = [...handledComponents];
    if (!isNoComponentReplacement && selectedComponentInput) {
      const unaddedName = selectedComponentInput === 'CUSTOM' ? customComponentName.trim() : selectedComponentInput.trim();
      if (unaddedName && !componentsToSubmit.some((c) => c.name.toLowerCase() === unaddedName.toLowerCase())) {
        componentsToSubmit.push({
          id: 'unadded',
          name: unaddedName,
          quantity: Math.max(1, parseInt(componentQtyInput, 10) || 1),
          unit: componentUnitInput
        });
      }
    }
    const finalComponent = isNoComponentReplacement || componentsToSubmit.length === 0
      ? 'N/A'
      : componentsToSubmit.map((c) => `${c.name.trim()} (${c.quantity} ${c.unit})`).join(', ');

    setLoading(true);
    try {
      const payload: any = {
        ticket_number: ticketNumber.trim(),
        problem_date: problemDate,
        problem_time: problemTime,
        unit_type: unitType,
        vendor_id: parseInt(vendorId, 10),
        unit_id: parseInt(unitId, 10),
        finding_category: finalFinding,
        problem_detail_text: finalFinding,
        problem_details: compiledFindings,
        last_pm_date: lastPmDate.trim(),
        additional_finding: keteranganTemuan.trim() || null,
        reporter_name: cleanName(reporterName),
        status: willCloseDirectly ? 'CLOSE' : 'OPEN',
        auto_close: willCloseDirectly,
        is_entrapment: showEntrapmentSection && statusEntrapment === 'Yes' ? 1 : 0,
        entrapment_passenger_count:
          showEntrapmentSection && statusEntrapment === 'Yes' && passengerCount ? parseInt(passengerCount, 10) : null,
        entrapment_duration:
          showEntrapmentSection && statusEntrapment === 'Yes' ? entrapmentDuration.trim() : null,
        is_escalator_shutdown: showEscalatorShutdownSection
          ? (escalatorShutdownStatus === 'Yes' ? 1 : 0)
          : null
      };

      if (willCloseDirectly) {
        payload.progress = progress.trim();
        payload.error_code = finalErrorCodesList;
        payload.component = finalComponent || 'N/A';
        payload.closed_by = cleanName(closedBy) || cleanName(user?.name || reporterName);
        payload.close_date = closeDate || problemDate;
        payload.close_time = closeTime || problemTime;
      }

      const res = await apiRequest<{ success: boolean; message: string; ticket_id: number }>('/tickets', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      if (res.success && res.ticket_id) {
        onSuccess(res.ticket_id);
      }
    } catch (err: any) {
      if (err.message && (err.message.includes('terdaftar') || err.message.includes('already') || err.status === 409)) {
        setIsDuplicateTicket(true);
        setErrorMsg('Ticket number already registered. Please provide a different ticket number.');
      } else {
        setErrorMsg(err.message || 'Failed to submit report. Please check server connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Reset findings selection when unitType changes
  useEffect(() => {
    setFindingCategories([]);
    setCustomFindingText('');
  }, [unitType]);

  // Derive findings dynamically from Master Data & Assets
  const currentFindingList = useMemo(() => {
    const listFromMaster = unitFindings
      .filter((pd) => pd.is_active && (pd.unit_type === unitType || !pd.unit_type))
      .map((pd) => pd.name);

    if (listFromMaster.length > 0) {
      const hasLainnya = listFromMaster.some((f) => f.toLowerCase().includes('lainnya'));
      if (!hasLainnya) {
        return [...listFromMaster, 'Lainnya (Others)'];
      }
      return listFromMaster;
    }

    return unitType === 'Elevator' ? ELEVATOR_FINDINGS : ESKALATOR_FINDINGS;
  }, [unitFindings, unitType]);

  if (initLoading) {
    return (
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] p-12 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0F766E] mx-auto mb-2" />
        <p className="text-xs text-[#64748B]">Loading report form configuration...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Page Header Ribbon */}
      <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#E2E8F0] shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold text-[#0F172A] leading-tight">
            Create Maintenance Report
          </h2>
          <p className="text-[12px] font-medium text-[#64748B] mt-0.5">
            Log, track, and dispatch vertical transportation problem tickets
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-mono font-bold px-3 py-1 rounded-[10px] border ${
              isDirectClose
                ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                : 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] border-[#C5D8F6]'
            }`}
          >
            Status: {isDirectClose ? 'CLOSE (Immediate Resolution)' : 'OPEN (Active)'}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[14px] flex items-start gap-2.5 text-xs text-[#C53B49]">
          <AlertTriangle className="w-4 h-4 text-[#C53B49] shrink-0 mt-0.5" />
          <div className="flex-1 font-semibold">{errorMsg}</div>
          <button onClick={() => setErrorMsg('')} className="text-[#C53B49]/70 hover:text-[#C53B49]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Form Formatted into 5 Workflow Steps */}
      <form onSubmit={(e) => handleFormSubmit(e)} className="space-y-4">
        {/* Step 1: Report Information */}
        <div className="bg-white p-5 sm:p-6 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h3 className="text-[15px] font-bold text-[#0F172A]">Report Information</h3>
            </div>
            <span className="text-[11px] font-medium text-[#64748B]">* Mandatory fields</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Ticket Number <span className="text-[#C53B49]">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={ticketNumber}
                  onChange={(e) => {
                    setTicketNumber(e.target.value);
                    if (isDuplicateTicket) setIsDuplicateTicket(false);
                  }}
                  onBlur={(e) => checkDuplicateNumber(e.target.value)}
                  placeholder="e.g. 83307580 atau TK-2610-001"
                  className={`w-full text-xs font-mono font-bold uppercase px-3.5 py-2.5 min-h-[42px] border rounded-[14px] focus:outline-none focus:ring-2 transition-all ${
                    isDuplicateTicket
                      ? 'border-[#C53B49] bg-[#FDF0F1] text-[#C53B49] focus:ring-[#C53B49]/30'
                      : 'border-[#E2E8F0] bg-white text-[#0F172A] focus:border-[#0D9488] focus:ring-[#0D9488]/20'
                  }`}
                />
                {checkingTicket && (
                  <div className="absolute right-3 top-3">
                    <Loader2 className="w-4 h-4 animate-spin text-[#64748B]" />
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Incident Date <span className="text-[#C53B49]">*</span>
              </label>
              <input
                type="date"
                required
                value={problemDate}
                onChange={(e) => setProblemDate(e.target.value)}
                className="w-full text-xs font-mono px-3.5 py-2.5 min-h-[42px] border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 bg-white text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Incident Time <span className="text-[#C53B49]">*</span>
              </label>
              <input
                type="time"
                required
                value={problemTime}
                onChange={(e) => setProblemTime(e.target.value)}
                className="w-full text-xs font-mono px-3.5 py-2.5 min-h-[42px] border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 bg-white text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Reporter Name <span className="text-[#C53B49]">*</span>
              </label>
              <select
                required
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                className="w-full text-xs font-semibold px-3 py-2.5 min-h-[42px] bg-white border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 text-[#0F172A]"
              >
                <option value="">-- Select Reporter --</option>
                {reporters.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Step 2: Location & Unit */}
        <div className="bg-white p-5 sm:p-6 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="text-[15px] font-bold text-[#0F172A]">Location & Unit</h3>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Unit Type Selection */}
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Unit Type <span className="text-[#C53B49]">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(['Elevator', 'Eskalator'] as const).map((type) => {
                  const isSelected = unitType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setUnitType(type)}
                      className={`py-2.5 px-4 min-h-[42px] text-xs font-bold rounded-[14px] border text-center transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#EDF3FC] text-[#3566B3] border-[#0D9488] ring-2 ring-[#0D9488]/25 shadow-2xs'
                          : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Vendor Selection */}
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Vendor <span className="text-[#C53B49]">*</span>
              </label>
              {unitType === 'Eskalator' ? (
                <div className="w-full text-xs px-3.5 py-2.5 min-h-[42px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-[14px] font-bold text-[#0F172A] flex items-center justify-between">
                  <span>{formatVendorName(vendors.find((v) => v.unit_type === 'Eskalator')?.name || 'Kinetix')}</span>
                  <span className="text-[11px] text-[#64748B] font-normal">Dedicated Escalator Vendor</span>
                </div>
              ) : (
                <select
                  required
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="w-full text-xs font-medium px-3.5 py-2.5 min-h-[42px] bg-white border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 text-[#0F172A]"
                >
                  <option value="">-- Select Elevator Vendor --</option>
                  {vendors
                    .filter((v) => v.unit_type === 'Elevator')
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {formatVendorName(v.name)}
                      </option>
                    ))}
                </select>
              )}
            </div>
          </div>

          {/* Eskalator Area Filter */}
          {unitType === 'Eskalator' && (
            <div className="p-3 bg-[#F8FAFC] rounded-[18px] border border-[#E2E8F0]">
              <label className="block text-xs font-semibold text-[#0F172A] mb-2">
                Escalator Zone Filter:
              </label>
              <div className="flex flex-wrap gap-2">
                {(['All', 'North Wing', 'South Wing', 'Central Atrium'] as const).map((area) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setMallArea(area)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-[10px] transition-all cursor-pointer ${
                      mallArea === area
                        ? 'bg-[#0F766E] text-white shadow-2xs'
                        : 'bg-white text-[#0F172A] border border-[#E2E8F0] hover:bg-[#F0FDFA]'
                    }`}
                  >
                    {area === 'All' ? 'All Zones' : area}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Unit Selection with Search */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-[#0F172A]">
                Unit Name <span className="text-[#C53B49]">*</span>
              </label>
              <span className="text-[11px] text-[#64748B] font-mono">
                {filteredUnits.length} units available
              </span>
            </div>

            <div className="relative mb-2">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder="Search unit by name (e.g. AP 1, CE 1, AE 3)..."
                className="w-full text-xs pl-10 pr-3.5 py-2.5 border border-[#E2E8F0] bg-[#F8FAFC] rounded-[14px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 text-[#0F172A]"
              />
            </div>

            <select
              required
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full text-xs font-mono font-bold px-3.5 py-2.5 min-h-[42px] bg-white border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 text-[#0F172A]"
            >
              <option value="">-- Choose Unit ({filteredUnits.length} units) --</option>
              {filteredUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Step 3: Last Preventive Maintenance */}
        <div className="bg-white p-5 sm:p-6 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h3 className="text-[15px] font-bold text-[#0F172A]">Last Preventive Maintenance</h3>
            </div>
          </div>

          <div>
            <input
              type="date"
              required
              aria-label="Last Preventive Maintenance"
              value={lastPmDate}
              onChange={(e) => setLastPmDate(e.target.value)}
              className="w-full sm:max-w-xs text-xs font-mono px-3.5 py-2.5 min-h-[42px] border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 bg-white text-[#0F172A]"
            />
          </div>
        </div>

        {/* Step 4: Unit Findings (CRITICAL: Options in Bahasa Indonesia) */}
        <div className="bg-white p-5 sm:p-6 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
                4
              </span>
              <h3 className="text-[15px] font-bold text-[#0F172A]">
                Unit Findings ({unitType === 'Elevator' ? 'Elevator' : 'Escalator'})
              </h3>
            </div>
            {findingCategories.length > 0 && (
              <span className="text-[11px] font-bold text-[#3566B3] bg-[#EDF3FC] px-2.5 py-0.5 rounded-full border border-[#C5D8F6]">
                {findingCategories.length} selected
              </span>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-[#0F172A]">
                Select {unitType === 'Elevator' ? 'Elevator' : 'Escalator'} Findings (Multiple choice allowed) <span className="text-[#C53B49]">*</span>
              </label>
              {findingCategories.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFindingCategories([])}
                  className="text-[11px] text-[#64748B] hover:text-[#0F766E] underline cursor-pointer"
                >
                  Clear Selection
                </button>
              )}
            </div>

            {/* Finding Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {currentFindingList.map((item) => {
                const isSelected = findingCategories.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleFinding(item)}
                    className={`p-3 text-left rounded-[14px] border text-xs font-semibold transition-all flex items-center gap-2.5 cursor-pointer min-h-[46px] ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#EDF3FC] text-[#0F172A] ring-2 ring-[#0D9488]/25 shadow-2xs'
                        : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F0FDFA] hover:border-[#0D9488]/40'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-[6px] border shrink-0 flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'border-[#0F766E] bg-[#0F766E] text-white'
                          : 'border-[#E2E8F0] bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span className="leading-snug">{item}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Finding Text if "Lainnya (Others)" selected */}
            {findingCategories.includes('Lainnya (Others)') && (
              <div className="mt-3 p-3.5 bg-[#EDF3FC] border border-[#C5D8F6] rounded-[14px] space-y-1.5">
                <label className="block text-xs font-bold text-[#3566B3]">
                  Specify Other Finding Details <span className="text-[#C53B49]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customFindingText}
                  onChange={(e) => setCustomFindingText(e.target.value)}
                  placeholder="Type finding description..."
                  className="w-full text-xs px-3.5 py-2.5 border border-[#C5D8F6] bg-white rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[#0D9488] text-[#0F172A]"
                />
              </div>
            )}
          </div>

          {/* Conditional Entrapment Section (Active only for specific Elevator issues) */}
          {showEntrapmentSection && (
            <div className="bg-[#EDF3FC] p-4 rounded-[18px] border border-[#C5D8F6] space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0F766E]" />
                <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wide">
                  Passenger Entrapment Information (Optional)
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Entrapment Status
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['No', 'Yes'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setStatusEntrapment(opt)}
                        className={`py-2 px-3 text-xs font-bold rounded-[10px] border text-center transition-all cursor-pointer ${
                          statusEntrapment === opt
                            ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                            : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Trapped Passengers
                  </label>
                  <input
                    type="number"
                    min="0"
                    disabled={statusEntrapment !== 'Yes'}
                    value={passengerCount}
                    onChange={(e) => setPassengerCount(e.target.value)}
                    placeholder="e.g. 3 persons"
                    className="w-full text-xs px-3.5 py-2 min-h-[38px] border border-[#E2E8F0] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[#0D9488] bg-white disabled:bg-[#F8FAFC] disabled:opacity-50 text-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Entrapment Duration
                  </label>
                  <input
                    type="text"
                    disabled={statusEntrapment !== 'Yes'}
                    value={entrapmentDuration}
                    onChange={(e) => setEntrapmentDuration(e.target.value)}
                    placeholder="e.g. 15 minutes"
                    className="w-full text-xs px-3.5 py-2 min-h-[38px] border border-[#E2E8F0] rounded-[10px] focus:outline-none focus:ring-2 focus:ring-[#0D9488] bg-white disabled:bg-[#F8FAFC] disabled:opacity-50 text-[#0F172A]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Conditional Escalator Shutdown Status (Active for specific Escalator findings) */}
          {showEscalatorShutdownSection && (
            <div className="bg-[#EDF3FC] p-4 rounded-[18px] border border-[#C5D8F6] space-y-3">
              <div className="flex items-center gap-2">
                <Power className="w-4 h-4 text-[#0F766E]" />
                <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wide">
                  Escalator Operational Status
                </h4>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Is the escalator turned off during operating hours? <span className="text-[#C53B49]">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2 max-w-xs">
                  {(['Yes', 'No'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setEscalatorShutdownStatus(opt)}
                      className={`py-2 px-3 text-xs font-bold rounded-[10px] border text-center transition-all cursor-pointer ${
                        escalatorShutdownStatus === opt
                          ? opt === 'Yes'
                            ? 'bg-[#C53B49] text-white border-[#C53B49] shadow-2xs'
                            : 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                          : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Step 5: Additional Information & Direct Close Option */}
        <div className="bg-white p-5 sm:p-6 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center">
                5
              </span>
              <h3 className="text-[15px] font-bold text-[#0F172A]">Additional Information</h3>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Finding Remarks / Field Observations <span className="text-[#64748B] font-normal">(Optional)</span>
            </label>
            <textarea
              rows={2}
              value={keteranganTemuan}
              onChange={(e) => setKeteranganTemuan(e.target.value)}
              placeholder="Additional remarks or contextual details observed on site..."
              className="w-full text-xs px-3.5 py-2.5 border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 text-[#0F172A]"
            />
          </div>

          {/* Direct Close Toggle Box */}
          <div className="p-4 bg-[#F8FAFC] rounded-[18px] border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[10px] bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                  <Wrench className="w-4 h-4 stroke-[2]" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#0F172A]">
                    Issue Already Resolved on Site?
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Toggle this to input work progress and mark ticket directly as CLOSED.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsDirectClose(!isDirectClose)}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-[10px] transition-all flex items-center gap-1.5 cursor-pointer ${
                  isDirectClose
                    ? 'bg-[#0F766E] text-white shadow-2xs'
                    : 'bg-white text-[#0F172A] border border-[#E2E8F0] hover:bg-[#F0FDFA]'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>{isDirectClose ? 'Immediate Close Active' : 'Enable Immediate Close'}</span>
              </button>
            </div>

            {isDirectClose && (
              <div className="pt-3 border-t border-[#E2E8F0] space-y-3 animate-in fade-in">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Work Progress / Resolution Summary <span className="text-[#C53B49]">*</span>
                  </label>
                  <textarea
                    required={isDirectClose}
                    rows={2}
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    placeholder="e.g. Cleaned contact sensor, tested door safety loop, unit tested and back in normal operation."
                    className="w-full text-xs px-3.5 py-2.5 border border-[#E2E8F0] rounded-[12px] bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488] text-[#0F172A]"
                  />
                </div>

                {/* Handled Component Section */}
                <div className="mb-2">
                  <MultiComponentDropdown
                    components={components.filter(
                      (c) => (c.unit_type || 'Eskalator') === unitType
                    )}
                    value={handledComponents}
                    onChange={setHandledComponents}
                    isNoReplacement={isNoComponentReplacement}
                    onToggleNoReplacement={setIsNoComponentReplacement}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Closed By (Technician) <span className="text-[#C53B49]">*</span>
                    </label>
                    <select
                      required={isDirectClose}
                      value={closedBy}
                      onChange={(e) => setClosedBy(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-[#E2E8F0] rounded-[10px] bg-white font-semibold text-[#0F172A]"
                    >
                      <option value="">-- Select Technician --</option>
                      {reporters.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Resolution Date
                    </label>
                    <input
                      type="date"
                      required={isDirectClose}
                      value={closeDate}
                      onChange={(e) => setCloseDate(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-[#E2E8F0] rounded-[10px] bg-white text-[#0F172A] font-mono"
                    />
                  </div>
                </div>

                {/* Error Codes */}
                <div>
                  {unitType === 'Elevator' ? (
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        Error Code
                      </label>
                      <input
                        type="text"
                        value={elevatorErrorCode}
                        onChange={(e) => setElevatorErrorCode(e.target.value)}
                        placeholder="Type error code(s) (e.g. E52, E101)..."
                        className="w-full text-xs px-3.5 py-2.5 border border-[#E2E8F0] rounded-[10px] bg-white font-mono uppercase text-[#0F172A] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                      />
                    </div>
                  ) : (
                    <MultiErrorCodeDropdown
                      errorCodes={errorCodes}
                      value={selectedErrorCodes}
                      onChange={setSelectedErrorCodes}
                      label="Error Codes (Multi-select)"
                      placeholder="-- Select Error Code(s) --"
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Step 5: Submit Report */}
        <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#E2E8F0] shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-5 py-2.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[12px] transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-3">
            {isDirectClose ? (
              <>
                <button
                  type="button"
                  onClick={(e) => handleFormSubmit(e, false)}
                  disabled={loading}
                  className="px-4 py-2.5 text-xs font-semibold text-[#3566B3] bg-[#EDF3FC] hover:bg-[#F0FDFA] border border-[#C5D8F6] rounded-[12px] transition-colors cursor-pointer"
                >
                  Save as OPEN Only
                </button>
                <button
                  type="submit"
                  disabled={loading || isDuplicateTicket}
                  className="flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[12px] shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Saving & Closing...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save & Complete Ticket</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <button
                type="submit"
                disabled={loading || isDuplicateTicket}
                className="flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[12px] shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Submitting Report...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Report</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
