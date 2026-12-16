import React, { useState, useEffect } from 'react';
import {
  Database,
  Plus,
  Edit2,
  CheckCircle,
  XCircle,
  RefreshCw,
  Search,
  AlertTriangle,
  Building2,
  Wrench,
  AlertOctagon
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Modal } from '../components/common/Modal.js';
import { Vendor, Unit, ErrorCode, ComponentItem, ProblemDetail, ProblemType, BreakdownType } from '../types/index.js';
import { formatVendorName } from '../utils/format.js';

export const MasterDataPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'vendors' | 'units' | 'details' | 'errors' | 'components'>('vendors');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Data states
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [problemTypes, setProblemTypes] = useState<ProblemType[]>([]);
  const [breakdownTypes, setBreakdownTypes] = useState<BreakdownType[]>([]);
  const [errorCodes, setErrorCodes] = useState<ErrorCode[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [problemDetails, setProblemDetails] = useState<ProblemDetail[]>([]);

  // Modal State
  const [modalType, setModalType] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [formName, setFormName] = useState('');
  const [formUnitType, setFormUnitType] = useState<'Elevator' | 'Eskalator'>('Elevator');
  const [formVendorId, setFormVendorId] = useState('');
  const [formArea, setFormArea] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formOrder, setFormOrder] = useState('50');
  const [formApplicableVendor, setFormApplicableVendor] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'units' | 'details' | 'components'; id: number; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Search & sub-filter
  const [search, setSearch] = useState('');
  const [findingUnitFilter, setFindingUnitFilter] = useState<'All' | 'Elevator' | 'Eskalator'>('All');
  const [componentUnitFilter, setComponentUnitFilter] = useState<'All' | 'Elevator' | 'Eskalator'>('All');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data: any }>('/master/all?all=true');
      if (res.success && res.data) {
        setVendors(res.data.vendors || []);
        setUnits(res.data.units || []);
        setProblemTypes(res.data.problemTypes || []);
        setBreakdownTypes(res.data.breakdownTypes || []);
        setErrorCodes(res.data.errorCodes || []);
        setComponents(res.data.components || []);
        setProblemDetails(res.data.problemDetails || []);
      }
    } catch {
      setErrorMsg('Failed to load master data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAddModal = () => {
    setEditingItem(null);
    setFormName('');
    if (activeTab === 'components') {
      setFormUnitType(componentUnitFilter === 'Elevator' ? 'Elevator' : 'Eskalator');
    } else {
      setFormUnitType(findingUnitFilter === 'Eskalator' ? 'Eskalator' : 'Elevator');
    }
    setFormVendorId(vendors[0]?.id?.toString() || '');
    setFormArea('');
    setFormCode('');
    setFormDesc('');
    setFormOrder('50');
    setFormApplicableVendor('');
    setModalType(activeTab);
  };

  const openEditModal = (item: any) => {
    setEditingItem(item);
    setFormName(item.name || '');
    setFormUnitType(item.unit_type || 'Elevator');
    setFormVendorId(item.vendor_id ? item.vendor_id.toString() : '');
    setFormArea(item.area || '');
    setFormCode(item.code || '');
    setFormDesc(item.description || '');
    setFormOrder(item.sort_order ? item.sort_order.toString() : '50');
    
    // For problem details, match vendor by vendor_id or applicable_vendor name
    const matchedVendor = vendors.find(
      (v) => (item.vendor_id && v.id === item.vendor_id) ||
             (item.applicable_vendor && v.name.toLowerCase() === item.applicable_vendor.toLowerCase())
    );
    setFormApplicableVendor(matchedVendor ? matchedVendor.id.toString() : (item.applicable_vendor || ''));
    setModalType(activeTab);
  };

  const handleToggleActive = async (type: string, id: number, currentStatus: number) => {
    const newStatus = currentStatus === 1 ? 0 : 1;
    try {
      if (type === 'vendors') {
        await apiRequest(`/master/vendors/${id}`, { method: 'PATCH', body: JSON.stringify({ is_active: newStatus }) });
      } else if (type === 'units') {
        await apiRequest(`/master/units/${id}`, { method: 'PATCH', body: JSON.stringify({ is_active: newStatus }) });
      } else if (type === 'errors') {
        await apiRequest(`/master/error-codes/${id}`, { method: 'PATCH', body: JSON.stringify({ is_active: newStatus }) });
      } else if (type === 'components') {
        await apiRequest(`/master/components/${id}`, { method: 'PATCH', body: JSON.stringify({ is_active: newStatus }) });
      } else if (type === 'details') {
        await apiRequest(`/master/problem-details/${id}`, { method: 'PATCH', body: JSON.stringify({ is_active: newStatus }) });
      }
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update item status');
    }
  };

  const handleDeleteItem = (type: 'units' | 'details' | 'components', id: number, name: string) => {
    setErrorMsg('');
    setDeleteTarget({ type, id, name });
  };

  const confirmDeleteItem = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg('');
    try {
      if (deleteTarget.type === 'units') {
        await apiRequest(`/master/units/${deleteTarget.id}`, { method: 'DELETE' });
      } else if (deleteTarget.type === 'details') {
        await apiRequest(`/master/problem-details/${deleteTarget.id}`, { method: 'DELETE' });
      } else if (deleteTarget.type === 'components') {
        await apiRequest(`/master/components/${deleteTarget.id}`, { method: 'DELETE' });
      }
      setDeleteTarget(null);
      loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete item');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (modalType === 'vendors') {
        if (editingItem) {
          await apiRequest(`/master/vendors/${editingItem.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ name: formName, unit_type: formUnitType })
          });
        } else {
          await apiRequest('/master/vendors', {
            method: 'POST',
            body: JSON.stringify({ name: formName, unit_type: formUnitType })
          });
        }
      } else if (modalType === 'units') {
        if (editingItem) {
          await apiRequest(`/master/units/${editingItem.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ name: formName, vendor_id: formVendorId, unit_type: formUnitType, area: formArea || null })
          });
        } else {
          await apiRequest('/master/units', {
            method: 'POST',
            body: JSON.stringify({ name: formName, vendor_id: formVendorId, unit_type: formUnitType, area: formArea || null })
          });
        }
      } else if (modalType === 'errors') {
        if (editingItem) {
          await apiRequest(`/master/error-codes/${editingItem.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ code: formCode, description: formDesc })
          });
        } else {
          await apiRequest('/master/error-codes', {
            method: 'POST',
            body: JSON.stringify({ code: formCode, description: formDesc })
          });
        }
      } else if (modalType === 'components') {
        if (editingItem) {
          await apiRequest(`/master/components/${editingItem.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ name: formName, unit_type: formUnitType, sort_order: parseInt(formOrder, 10) })
          });
        } else {
          await apiRequest('/master/components', {
            method: 'POST',
            body: JSON.stringify({ name: formName, unit_type: formUnitType, sort_order: parseInt(formOrder, 10) })
          });
        }
      } else if (modalType === 'details') {
        const selectedVendor = vendors.find(
          (v) => v.id.toString() === formApplicableVendor || v.name.toLowerCase() === formApplicableVendor.toLowerCase()
        );
        const payload = {
          name: formName.trim(),
          unit_type: formUnitType,
          problem_type_id: editingItem?.problem_type_id || (problemTypes[0]?.id || 1),
          breakdown_type_id: null,
          vendor_id: selectedVendor ? selectedVendor.id : null,
          applicable_vendor: selectedVendor ? selectedVendor.name : null
        };
        if (editingItem) {
          await apiRequest(`/master/problem-details/${editingItem.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload)
          });
        } else {
          await apiRequest('/master/problem-details', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
        }
      }
      setModalType(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to save changes');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#E2E8F0] shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[12px] bg-[#EDF3FC] text-[#0F766E] flex items-center justify-center">
            <Database className="w-4 h-4 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-[18px] font-bold text-[#0F172A] leading-tight">Master Data Management</h2>
            <p className="text-[12px] text-[#64748B]">
              Maintain vendors, elevator & escalator units, error codes, and technical components
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[12px] shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Entry</span>
          </button>
          <button
            onClick={loadData}
            disabled={loading}
            className="p-2 text-[#64748B] hover:text-[#0F766E] hover:bg-[#EDF3FC] rounded-[12px] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-[#FDF0F1] border border-[#F4C5CA] text-[#C53B49] px-4 py-3 rounded-[16px] text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-[#C53B49] hover:text-[#A62F3B] cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="bg-white p-1.5 rounded-[18px] border border-[#E2E8F0] shadow-2xs flex flex-wrap items-center gap-1">
        {[
          { id: 'vendors', label: `Vendors (${vendors.length})` },
          { id: 'units', label: `Units (${units.length})` },
          { id: 'details', label: `Unit Finding (${problemDetails.length})` },
          { id: 'errors', label: `Error Codes (${errorCodes.length})` },
          { id: 'components', label: `Components (${components.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id as any);
              setSearch('');
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-[12px] transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#0F766E] text-white shadow-2xs'
                : 'text-[#0F172A] hover:text-[#0F766E] hover:bg-[#EDF3FC]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search Input and Unit Filter (for Unit Finding tab) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={activeTab === 'details' ? 'Search unit findings...' : 'Filter within active tab...'}
            className="w-full text-xs pl-10 pr-3.5 py-2.5 border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] bg-white text-[#0F172A]"
          />
        </div>

        {activeTab === 'details' && (
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-[14px] border border-[#E2E8F0] text-xs font-semibold">
            <span className="text-[#64748B] px-2 text-[11px]">Filter Unit:</span>
            {(['All', 'Elevator', 'Eskalator'] as const).map((filter) => {
              const count =
                filter === 'All'
                  ? problemDetails.length
                  : problemDetails.filter((p) => (p.unit_type || 'Elevator') === filter).length;
              const isSelected = findingUnitFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setFindingUnitFilter(filter)}
                  className={`px-3 py-1 rounded-[10px] transition-all cursor-pointer ${
                    isSelected
                      ? filter === 'Eskalator'
                        ? 'bg-[#28B5CD] text-white shadow-2xs'
                        : filter === 'Elevator'
                        ? 'bg-[#0D9488] text-white shadow-2xs'
                        : 'bg-[#0F766E] text-white shadow-2xs'
                      : 'text-[#0F172A] hover:bg-[#F0FDFA]'
                  }`}
                >
                  {filter} ({count})
                </button>
              );
            })}
          </div>
        )}
        {activeTab === 'components' && (
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-[14px] border border-[#E2E8F0] text-xs font-semibold">
            <span className="text-[#64748B] px-2 text-[11px]">Filter Unit:</span>
            {(['All', 'Elevator', 'Eskalator'] as const).map((filter) => {
              const count =
                filter === 'All'
                  ? components.length
                  : components.filter((c) => (c.unit_type || 'Eskalator') === filter).length;
              const isSelected = componentUnitFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setComponentUnitFilter(filter)}
                  className={`px-3 py-1 rounded-[10px] transition-all cursor-pointer ${
                    isSelected
                      ? filter === 'Eskalator'
                        ? 'bg-[#28B5CD] text-white shadow-2xs'
                        : filter === 'Elevator'
                        ? 'bg-[#0D9488] text-white shadow-2xs'
                        : 'bg-[#0F766E] text-white shadow-2xs'
                      : 'text-[#0F172A] hover:bg-[#F0FDFA]'
                  }`}
                >
                  {filter} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Content Tables */}
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto w-full">
          {activeTab === 'vendors' && (
            <table className="w-full text-left text-xs min-w-[500px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
                <tr>
                  <th className="py-3 px-4">Vendor Name</th>
                  <th className="py-3 px-4">Unit Type</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {vendors
                  .filter((v) => v.name.toLowerCase().includes(search.toLowerCase()))
                  .map((v) => (
                    <tr key={v.id} className="table-row-hover transition-colors">
                      <td className="py-3 px-4 font-bold text-[#0F172A]">{formatVendorName(v.name)}</td>
                      <td className="py-3 px-4 text-[#64748B]">{v.unit_type}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            v.is_active
                              ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                              : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
                          }`}
                        >
                          {v.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        <button
                          onClick={() => openEditModal(v)}
                          className="px-2.5 py-1 text-[#0F172A] hover:text-[#0F766E] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[8px] border border-[#E2E8F0] font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleActive('vendors', v.id, v.is_active)}
                          className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border cursor-pointer ${
                            v.is_active
                              ? 'text-[#C53B49] bg-[#FDF0F1] hover:bg-[#F9DDE0] border-[#F4C5CA]'
                              : 'text-[#21834A] bg-[#ECF7F0] hover:bg-[#D9EFE2] border-[#BDE4CC]'
                          }`}
                        >
                          {v.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeTab === 'units' && (
            <table className="w-full text-left text-xs min-w-[550px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
                <tr>
                  <th className="py-3 px-4">Unit Name</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Unit Type</th>
                  <th className="py-3 px-4">Area</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {units
                  .filter(
                    (u) =>
                      u.name.toLowerCase().includes(search.toLowerCase()) ||
                      (u.area && u.area.toLowerCase().includes(search.toLowerCase()))
                  )
                  .map((u) => (
                    <tr key={u.id} className="table-row-hover transition-colors">
                      <td className="py-3 px-4 font-bold font-mono text-[#0F172A]">{u.name}</td>
                      <td className="py-3 px-4 text-[#1E293B] font-semibold">
                        {formatVendorName(u.vendor_name)}
                      </td>
                      <td className="py-3 px-4 text-[#64748B]">{u.unit_type}</td>
                      <td className="py-3 px-4 text-[#64748B]">{u.area || '-'}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            u.is_active
                              ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                              : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => openEditModal(u)}
                          className="px-2.5 py-1 text-[#0F172A] hover:text-[#0F766E] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[8px] border border-[#E2E8F0] font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleActive('units', u.id, u.is_active)}
                          className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border cursor-pointer ${
                            u.is_active
                              ? 'text-[#C53B49] bg-[#FDF0F1] hover:bg-[#F9DDE0] border-[#F4C5CA]'
                              : 'text-[#21834A] bg-[#ECF7F0] hover:bg-[#D9EFE2] border-[#BDE4CC]'
                          }`}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={() => handleDeleteItem('units', u.id, u.name)}
                          className="px-2.5 py-1 rounded-[8px] text-[11px] font-semibold text-[#C53B49] bg-white hover:bg-[#FDF0F1] border border-[#F4C5CA] cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeTab === 'details' && (
            <table className="w-full text-left text-xs min-w-[600px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
                <tr>
                  <th className="py-3 px-4">Finding Name (Unit Finding)</th>
                  <th className="py-3 px-4">Unit Type</th>
                  <th className="py-3 px-4">Applicable Vendor</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {problemDetails
                  .filter((pd) => {
                    const matchesSearch =
                      pd.name.toLowerCase().includes(search.toLowerCase()) ||
                      (pd.applicable_vendor && pd.applicable_vendor.toLowerCase().includes(search.toLowerCase()));
                    if (!matchesSearch) return false;
                    if (findingUnitFilter === 'All') return true;
                    return (pd.unit_type || 'Elevator') === findingUnitFilter;
                  })
                  .map((pd) => {
                    const isEscalator = pd.unit_type === 'Eskalator';
                    return (
                      <tr key={pd.id} className="table-row-hover transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#0F172A]">
                          {pd.name}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              isEscalator
                                ? 'bg-[#E8F6F8] text-[#087F8C] border-[#B5E1E6]'
                                : 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] border-[#C5D8F6]'
                            }`}
                          >
                            {isEscalator ? 'Eskalator' : 'Elevator'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#0F172A]">
                          {pd.applicable_vendor ? (
                            <span className="vt-badge-open inline-flex items-center gap-1.5 font-medium px-2 py-0.5 rounded-full bg-[#EDF3FC] text-[#3566B3] border border-[#C5D8F6] text-[11px]">
                              {formatVendorName(pd.applicable_vendor)}
                            </span>
                          ) : (
                            <span className="text-[#64748B] italic text-[11px]">All Vendors (Semua)</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              pd.is_active
                                ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                                : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
                            }`}
                          >
                            {pd.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => openEditModal(pd)}
                            className="px-2.5 py-1 text-[#0F172A] hover:text-[#0F766E] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[8px] border border-[#E2E8F0] font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleToggleActive('details', pd.id, pd.is_active)}
                            className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border cursor-pointer ${
                              pd.is_active
                                ? 'text-[#C53B49] bg-[#FDF0F1] hover:bg-[#F9DDE0] border-[#F4C5CA]'
                                : 'text-[#21834A] bg-[#ECF7F0] hover:bg-[#D9EFE2] border-[#BDE4CC]'
                            }`}
                          >
                            {pd.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            onClick={() => handleDeleteItem('details', pd.id, pd.name)}
                            className="px-2.5 py-1 rounded-[8px] text-[11px] font-semibold text-[#C53B49] bg-white hover:bg-[#FDF0F1] border border-[#F4C5CA] cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}

          {activeTab === 'errors' && (
            <table className="w-full text-left text-xs min-w-[500px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
                <tr>
                  <th className="py-3 px-4">Error Code</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {errorCodes
                  .filter(
                    (ec) =>
                      ec.code.toLowerCase().includes(search.toLowerCase()) ||
                      (ec.description && ec.description.toLowerCase().includes(search.toLowerCase()))
                  )
                  .map((ec) => (
                    <tr key={ec.id} className="table-row-hover transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#0D9488]">{ec.code}</td>
                      <td className="py-3 px-4 text-[#1E293B]">{ec.description || '-'}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            ec.is_active
                              ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                              : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
                          }`}
                        >
                          {ec.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        <button
                          onClick={() => openEditModal(ec)}
                          className="px-2.5 py-1 text-[#0F172A] hover:text-[#0F766E] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[8px] border border-[#E2E8F0] font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleActive('errors', ec.id, ec.is_active)}
                          className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border cursor-pointer ${
                            ec.is_active
                              ? 'text-[#C53B49] bg-[#FDF0F1] hover:bg-[#F9DDE0] border-[#F4C5CA]'
                              : 'text-[#21834A] bg-[#ECF7F0] hover:bg-[#D9EFE2] border-[#BDE4CC]'
                          }`}
                        >
                          {ec.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeTab === 'components' && (
            <table className="w-full text-left text-xs min-w-[560px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
                <tr>
                  <th className="py-3 px-4">Component Name</th>
                  <th className="py-3 px-4">Unit Type</th>
                  <th className="py-3 px-4">Sort Order</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {components
                  .filter((c) => {
                    const matchSearch = c.name.toLowerCase().includes(search.toLowerCase());
                    if (!matchSearch) return false;
                    if (componentUnitFilter === 'All') return true;
                    return (c.unit_type || 'Eskalator') === componentUnitFilter;
                  })
                  .map((c) => {
                    const isElevator = (c.unit_type || 'Eskalator') === 'Elevator';
                    return (
                      <tr key={c.id} className="table-row-hover transition-colors">
                        <td className="py-3 px-4 font-bold text-[#0F172A]">{c.name}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              isElevator
                                ? 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] border-[#C5D8F6]'
                                : 'bg-[#E8F6F8] text-[#087F8C] border-[#B5E1E6]'
                            }`}
                          >
                            {isElevator ? 'Elevator' : 'Eskalator'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#64748B]">{c.sort_order}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              c.is_active
                                ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                                : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
                            }`}
                          >
                            {c.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => openEditModal({ ...c, unit_type: c.unit_type || 'Eskalator' })}
                            className="px-2.5 py-1 text-[#0F172A] hover:text-[#0F766E] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[8px] border border-[#E2E8F0] font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleToggleActive('components', c.id, c.is_active)}
                            className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border cursor-pointer ${
                              c.is_active
                                ? 'text-[#C53B49] bg-[#FDF0F1] hover:bg-[#F9DDE0] border-[#F4C5CA]'
                                : 'text-[#21834A] bg-[#ECF7F0] hover:bg-[#D9EFE2] border-[#BDE4CC]'
                            }`}
                          >
                            {c.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            onClick={() => handleDeleteItem('components', c.id, c.name)}
                            className="px-2.5 py-1 rounded-[8px] text-[11px] font-semibold text-[#C53B49] bg-white hover:bg-[#FDF0F1] border border-[#F4C5CA] cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalType && (
        <Modal
          isOpen={!!modalType}
          onClose={() => setModalType(null)}
          title={editingItem ? 'Edit Master Record' : 'Add New Master Record'}
          subtitle={`Managing ${modalType}`}
        >
          <form onSubmit={handleSaveItem} className="space-y-4 text-xs">
            {modalType === 'vendors' && (
              <>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Vendor Name</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Vertex"
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Unit Type</label>
                  <select
                    value={formUnitType}
                    onChange={(e) => setFormUnitType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] bg-white text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  >
                    <option value="Elevator">Elevator</option>
                    <option value="Eskalator">Eskalator</option>
                  </select>
                </div>
              </>
            )}

            {modalType === 'units' && (
              <>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Unit Name</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. AP 1 01 or CE 1"
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] font-mono text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Vendor</label>
                  <select
                    required
                    value={formVendorId}
                    onChange={(e) => setFormVendorId(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] bg-white text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  >
                    <option value="">-- Select Vendor --</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {formatVendorName(v.name)} ({v.unit_type})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Unit Type</label>
                  <select
                    value={formUnitType}
                    onChange={(e) => setFormUnitType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] bg-white text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  >
                    <option value="Elevator">Elevator</option>
                    <option value="Eskalator">Eskalator</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Mall Zone / Area</label>
                  <input
                    type="text"
                    value={formArea}
                    onChange={(e) => setFormArea(e.target.value)}
                    placeholder="e.g. North Wing, South Wing, Central Atrium"
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
              </>
            )}

            {modalType === 'details' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    Unit Type (Jenis Unit) <span className="text-[#C53B49]">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormUnitType('Elevator')}
                      className={`py-2 px-3 text-xs font-bold rounded-[12px] border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        formUnitType === 'Elevator'
                          ? 'bg-[#0D9488] text-white border-[#0D9488] shadow-2xs'
                          : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      <span>Elevator (Lift)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormUnitType('Eskalator')}
                      className={`py-2 px-3 text-xs font-bold rounded-[12px] border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        formUnitType === 'Eskalator'
                          ? 'bg-[#28B5CD] text-white border-[#28B5CD] shadow-2xs'
                          : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      <span>Escalator</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-1">
                    This finding will appear in the Unit Finding options when technicians select unit type{' '}
                    <strong className="text-[#0F172A]">{formUnitType === 'Eskalator' ? 'Escalator' : formUnitType}</strong> in Create Report.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-[#0F172A]">
                      Finding Name <span className="text-[#C53B49]">*</span>
                    </label>
                    <span className="text-[11px] text-[#64748B]">Technical finding description</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder={
                      formUnitType === 'Elevator'
                        ? 'e.g. Elevator noise, Door jammed, Indicator error'
                        : 'e.g. Handrail system noise, Step friction, Recurrent off'
                    }
                    className="w-full px-3.5 py-2.5 text-xs border border-[#E2E8F0] rounded-[12px] bg-white text-[#0F172A] placeholder:text-[#64748B]/60 focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent transition-all shadow-2xs font-medium"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-[#0F172A]">
                      Applicable Vendor
                    </label>
                    <span className="vt-badge-open inline-flex items-center gap-1 text-[11px] font-semibold text-[#3566B3] bg-[#EDF3FC] px-2.5 py-0.5 rounded-full border border-[#C5D8F6]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]"></span>
                      Integrated Master
                    </span>
                  </div>
                  <select
                    value={formApplicableVendor}
                    onChange={(e) => setFormApplicableVendor(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs border border-[#E2E8F0] rounded-[12px] bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent transition-all shadow-2xs cursor-pointer font-medium"
                  >
                    <option value="">All Vendors</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id.toString()}>
                        {formatVendorName(v.name)} ({v.unit_type === 'Eskalator' ? 'Escalator' : v.unit_type})
                      </option>
                    ))}
                  </select>
                  <div className="mt-2.5 p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[12px] flex items-start gap-2.5">
                    <span className="w-2 h-2 rounded-full bg-[#21834A] mt-1 shrink-0"></span>
                    <p className="text-[11px] text-[#64748B] leading-relaxed">
                      Unit Findings are integrated directly with the <strong className="text-[#0F172A] font-semibold">Create Maintenance Report</strong> form. Any renamed or newly added finding takes effect immediately when creating reports.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {modalType === 'errors' && (
              <>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Error Code</label>
                  <input
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="e.g. E01"
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] font-mono uppercase text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Description</label>
                  <input
                    type="text"
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="Description of the error code..."
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
              </>
            )}

            {modalType === 'components' && (
              <>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1.5">
                    Unit Type <span className="text-[#C53B49]">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormUnitType('Elevator')}
                      className={`py-2 px-3 text-xs font-bold rounded-[10px] border transition-all cursor-pointer ${
                        formUnitType === 'Elevator'
                          ? 'bg-[#0D9488] text-white border-[#0D9488] shadow-2xs'
                          : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      Elevator (Lift)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormUnitType('Eskalator')}
                      className={`py-2 px-3 text-xs font-bold rounded-[10px] border transition-all cursor-pointer ${
                        formUnitType === 'Eskalator'
                          ? 'bg-[#28B5CD] text-white border-[#28B5CD] shadow-2xs'
                          : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:bg-[#F0FDFA]'
                      }`}
                    >
                      Escalator
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Component Name</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder={
                      formUnitType === 'Elevator'
                        ? 'e.g. Door Sensor, Hoist Rope, Brake Pad'
                        : 'e.g. Handrail, Step Chain, Comb Plate'
                    }
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Sort Order</label>
                  <input
                    type="number"
                    value={formOrder}
                    onChange={(e) => setFormOrder(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="px-4 py-2 font-semibold text-[#64748B] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[10px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Save Record'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <Modal
          isOpen={!!deleteTarget}
          onClose={() => !deleting && setDeleteTarget(null)}
          title={deleteTarget.type === 'units' ? 'Delete Unit' : 'Delete Master Data'}
          subtitle="This action cannot be undone"
        >
          <div className="space-y-4 text-xs">
            <p className="text-[#1E293B] leading-relaxed">
              Are you sure you want to delete {deleteTarget.type === 'units' ? 'unit ' : ''}
              <strong className="font-bold text-[#C53B49]">"{deleteTarget.name}"</strong> from master data?
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 font-semibold text-[#64748B] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[10px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDeleteItem}
                className="px-4 py-2 font-bold text-white bg-[#C53B49] hover:bg-[#A62F3B] rounded-[10px] cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
