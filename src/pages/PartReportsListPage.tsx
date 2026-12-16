import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  PlusCircle,
  Eye,
  AlertTriangle
} from 'lucide-react';
import { motion } from 'motion/react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { PartReplacement } from '../types/index.js';
import { formatDate, formatVendorName } from '../utils/format.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  SPRING_SNAPPY
} from '../components/common/PlayfulMotion.js';

interface PartReportsListPageProps {
  onSelectReport: (id: number) => void;
  onNavigateToCreate: () => void;
  onOpenCallCenterTicket: (ticketId: number) => void;
}

const formatUnitTypeLabel = (type?: string | null) =>
  type === 'Eskalator' ? 'Escalator' : type || '';

const formatSourceLabel = (source?: string | null) =>
  source === 'Temuan' || source === 'Finding' || source === 'Breakdown'
    ? 'Finding/Corrective Maintenance'
    : source || '';

export const PartReportsListPage: React.FC<PartReportsListPageProps> = ({
  onSelectReport,
  onNavigateToCreate
}) => {
  const { user } = useAuth();
  const [reports, setReports] = useState<PartReplacement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [unitTypeFilter, setUnitTypeFilter] = useState<'ALL' | 'Elevator' | 'Eskalator'>('ALL');
  const [vendorFilter, setVendorFilter] = useState<'ALL' | 'VERTEX' | 'APEX' | 'KINETIX'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [totalCount, setTotalCount] = useState(0);
  const [feedbackError, setFeedbackError] = useState('');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setFeedbackError('');
    try {
      const q = new URLSearchParams({ limit: '500' });
      if (unitTypeFilter !== 'ALL') q.set('unit_type', unitTypeFilter);
      if (vendorFilter !== 'ALL') q.set('vendor_group', vendorFilter);
      if (sourceFilter !== 'ALL') q.set('source_category', sourceFilter);
      if (startDate) q.set('start_date', startDate);
      if (endDate) q.set('end_date', endDate);
      if (search.trim()) q.set('search', search.trim());

      const res = await apiRequest<{
        success: boolean;
        data: PartReplacement[];
        pagination: { total: number };
      }>(`/part-replacements?${q.toString()}`);

      if (res.success) {
        setReports(res.data || []);
        setTotalCount(res.pagination?.total ?? (res.data || []).length);
      }
    } catch (err: any) {
      setFeedbackError(err.message || 'Failed to load part replacement reports.');
    } finally {
      setLoading(false);
    }
  }, [unitTypeFilter, vendorFilter, sourceFilter, startDate, endDate, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchReports();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchReports]);

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div className="bg-white p-4 sm:p-5 rounded-[20px] border border-[#E2E8F0] shadow-2xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-[#0F172A]">
              All Part Replacement Reports
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
              Showing <strong className="text-[#0F172A]"><AnimatedNumber value={reports.length} /></strong> of{' '}
              <strong className="text-[#0F172A]"><AnimatedNumber value={totalCount} /></strong> reports (including synced Call Center tickets)
            </p>
          </div>

          <div className="flex items-center gap-2">
            {user?.role !== 'Vendor' && (
              <motion.button
                type="button"
                whileHover={{ y: -1, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={onNavigateToCreate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] shadow-xs transition-colors cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add Part</span>
              </motion.button>
            )}
            <button
              type="button"
              onClick={fetchReports}
              disabled={loading}
              className="p-2 text-[#64748B] hover:text-[#0F766E] hover:bg-[#F0FDFA] rounded-[10px] border border-[#E2E8F0] transition-colors cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search report no., unit, component, technician..."
              className="w-full text-xs pl-9 pr-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value as any)}
            className="text-xs font-semibold px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
          >
            <option value="ALL">All Vendors</option>
            <option value="VERTEX">Vertex</option>
            <option value="APEX">ApexLift</option>
            <option value="KINETIX">Kinetix</option>
          </select>

          <select
            value={unitTypeFilter}
            onChange={(e) => setUnitTypeFilter(e.target.value as any)}
            className="text-xs font-semibold px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
          >
            <option value="ALL">All Unit Types</option>
            <option value="Elevator">Elevator</option>
            <option value="Eskalator">Escalator</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="text-xs font-semibold px-3 py-2 bg-white border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
          >
            <option value="ALL">All Sources</option>
            <option value="Call Center">Call Center</option>
            <option value="Preventive Maintenance">Preventive Maintenance</option>
            <option value="Finding/Corrective Maintenance">Finding/Corrective Maintenance</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-semibold text-[#64748B]">Date:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="text-xs font-mono px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-[8px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
          />
          <span className="text-[#64748B]">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="text-xs font-mono px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-[8px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
          />
          {(startDate || endDate || search || vendorFilter !== 'ALL' || unitTypeFilter !== 'ALL' || sourceFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setVendorFilter('ALL');
                setUnitTypeFilter('ALL');
                setSourceFilter('ALL');
                setStartDate('');
                setEndDate('');
              }}
              className="text-[11px] font-bold text-[#0F766E] hover:underline ml-1 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {feedbackError && (
        <div className="p-3 bg-[#FDF0F1] border border-[#F4C5CA] rounded-[12px] flex items-center gap-2 text-xs text-[#C53B49] font-semibold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{feedbackError}</span>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-[20px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Unit &amp; Vendor</th>
                <th className="py-3 px-4">Replaced Components</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Technician</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <ElevatorLoader label="Loading part replacement reports..." />
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-[#64748B]">
                    No part replacement reports match the current filters.
                  </td>
                </tr>
              ) : (
                reports.map((rep) => {
                  const displaySource = formatSourceLabel(rep.source_category);
                  return (
                    <tr
                      key={rep.id}
                      onClick={() => onSelectReport(rep.id)}
                      className="table-row-hover transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono text-[#1E293B] whitespace-nowrap tabular-nums">
                        {formatDate(rep.replacement_date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-[#0F172A]">{rep.unit_name}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {formatVendorName(rep.vendor_name)} · {formatUnitTypeLabel(rep.unit_type)}
                          {rep.unit_area ? ` · ${rep.unit_area}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-[270px]">
                        <div className="space-y-0.5">
                          {(rep.items || []).slice(0, 3).map((it, idx) => (
                            <div key={idx} className="text-xs text-[#1E293B] truncate tabular-nums">
                              <span className="font-semibold text-[#0F172A]">{it.component_name}</span>{' '}
                              <span className="font-mono font-bold text-[#0F766E]">
                                ({it.quantity} {it.unit})
                              </span>
                            </div>
                          ))}
                          {(rep.items || []).length > 3 && (
                            <div className="text-[10px] text-[#64748B]">
                              +{rep.items.length - 3} more component(s)
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[11px] font-semibold border ${
                            displaySource === 'Call Center'
                              ? 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] border-[#C5D8F6]'
                              : displaySource === 'Preventive Maintenance'
                              ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                              : 'vt-badge-pending bg-[#FDF6E9] text-[#B87514] border-[#F3D8A8]'
                          }`}
                        >
                          {displaySource}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#1E293B] font-medium whitespace-nowrap">
                        {rep.technician_name}
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectReport(rep.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:text-[#0F766E] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-[8px] transition-colors cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
