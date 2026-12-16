import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Filter,
  Eye,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ShieldCheck,
  Clock,
  FileSpreadsheet
} from 'lucide-react';
import { Ticket, Vendor } from '../types/index.js';
import { apiRequest } from '../services/api.js';
import { StatusBadge, ApprovalBadge, CoordinatorCategoryBadge } from '../components/common/Badge.js';
import { formatVendorName, formatDate } from '../utils/format.js';
import { groupTicketsByDate, DateGroupHeaderRow } from '../utils/dateGrouping.js';
import { AnimatedNumber, ElevatorLoader } from '../components/common/PlayfulMotion.js';

interface AllReportsPageProps {
  onSelectTicket: (ticketId: number) => void;
}

export const AllReportsPage: React.FC<AllReportsPageProps> = ({ onSelectTicket }) => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const groupedTickets = useMemo(() => {
    return groupTicketsByDate(tickets);
  }, [tickets]);

  // Filters
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('id');
  const [sortDir, setSortDir] = useState<'ASC' | 'DESC'>('DESC');

  // Master Cache
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [reporters, setReporters] = useState<string[]>([]);

  const fetchTickets = async (page = pagination.page) => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      query.append('page', page.toString());
      query.append('limit', pagination.limit.toString());
      query.append('sort_by', sortBy);
      query.append('sort_dir', sortDir);

      if (status) query.append('status', status);
      if (categoryFilter) query.append('coordinator_category', categoryFilter);
      if (search.trim()) query.append('search', search.trim());
      if (vendorId) query.append('vendor_id', vendorId);
      if (reporterName) query.append('reporter_name', reporterName);
      if (startDate) query.append('start_date', startDate);
      if (endDate) query.append('end_date', endDate);

      const res = await apiRequest<{ success: boolean; data: Ticket[]; pagination: any }>(`/tickets?${query.toString()}`);
      if (res.success && res.data) {
        setTickets(res.data);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      }
    } catch (err) {
      console.error('Failed to fetch all reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiRequest<{ success: boolean; data: any }>('/master/all')
      .then((res) => {
        if (res.success && res.data) {
          setVendors(res.data.vendors || []);
          setReporters((res.data.reporters || []).map((r: string) => r.replace(/\s*\([^)]*\)/g, '').trim()));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchTickets(1);
  }, [status, categoryFilter, vendorId, reporterName, startDate, endDate, sortBy, sortDir]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTickets(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatus('');
    setCategoryFilter('');
    setVendorId('');
    setReporterName('');
    setStartDate('');
    setEndDate('');
    fetchTickets(1);
  };

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir(sortDir === 'ASC' ? 'DESC' : 'ASC');
    } else {
      setSortBy(col);
      setSortDir('DESC');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Filter Card */}
      <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[12px] bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-[18px] font-bold text-[#0F172A] leading-tight">
                All Recorded Reports
              </h2>
              <p className="text-[12px] text-[#64748B]">
                Comprehensive master archive of all vertical transportation tickets
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0] tabular-nums">
              <AnimatedNumber value={pagination.total} /> Total Reports
            </span>
            <button
              onClick={() => fetchTickets(pagination.page)}
              disabled={loading}
              className="p-2 text-[#64748B] hover:text-[#0F766E] hover:bg-[#F0FDFA] rounded-[12px] transition-colors cursor-pointer"
              title="Refresh tickets"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 pt-2 border-t border-[#E2E8F0]">
          <form onSubmit={handleSearchSubmit} className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket #, unit, vendor, issue..."
              className="w-full text-xs pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] text-[#0F172A] bg-white"
            />
          </form>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="text-xs px-3 py-2 border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] text-[#0F172A] bg-white"
          >
            <option value="">All Statuses</option>
            <option value="OPEN">OPEN Only</option>
            <option value="CLOSE">CLOSE Only</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs px-3 py-2 border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] text-[#0F172A] bg-white"
          >
            <option value="">All Categories</option>
            <option value="uncategorized">Need Category</option>
            <option value="Inconvenience">Inconvenience</option>
            <option value="Breakdown">Breakdown</option>
            <option value="Eksternal">External</option>
          </select>

          <select
            value={vendorId}
            onChange={(e) => setVendorId(e.target.value)}
            className="text-xs px-3 py-2 border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] text-[#0F172A] bg-white"
          >
            <option value="">All Vendors</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {formatVendorName(v.name)} ({v.unit_type})
              </option>
            ))}
          </select>

          <select
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            className="text-xs px-3 py-2 border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] text-[#0F172A] bg-white"
          >
            <option value="">All Reporters</option>
            {reporters.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full text-xs px-2 py-2 border border-[#E2E8F0] rounded-[12px] font-mono text-[#0F172A] bg-white focus:outline-none focus:border-[#0D9488]"
              title="Start Date"
            />
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-2 text-xs font-semibold text-[#334155] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-[12px] transition-colors shrink-0 cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Professional Data Table */}
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs min-w-[850px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#334155] bg-[#F8FAFC] font-semibold">
                <th className="py-3 px-4 cursor-pointer" onClick={() => toggleSort('ticket_number')}>
                  <div className="flex items-center gap-1">
                    <span>Ticket #</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3 cursor-pointer" onClick={() => toggleSort('problem_date')}>
                  <div className="flex items-center gap-1">
                    <span>Date</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3">Unit</th>
                <th className="py-3 px-4">Problem Finding</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-center">Approval</th>
                <th className="py-3 px-3 text-center">Category</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/70">
              {groupedTickets.map(({ group, items }) => {
                const isCollapsed = !!collapsedGroups[group];
                return (
                  <React.Fragment key={group}>
                    <DateGroupHeaderRow
                      group={group}
                      count={items.length}
                      colSpan={8}
                      isCollapsed={isCollapsed}
                      onToggle={() => toggleGroup(group)}
                    />
                    {!isCollapsed &&
                      items.map((t) => {
                        return (
                          <tr key={t.id} className="table-row-hover transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-[#0F766E]">
                              <button
                                onClick={() => onSelectTicket(t.id)}
                                className="hover:underline text-left cursor-pointer"
                              >
                                {t.ticket_number}
                              </button>
                            </td>
                            <td className="py-3 px-3 text-[#1E293B] font-mono whitespace-nowrap">
                              {formatDate(t.problem_date)}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="font-mono font-bold text-[#0F172A]">{t.unit_name}</div>
                              <div className="text-[11px] font-semibold text-[#64748B]">{formatVendorName(t.vendor_name)}</div>
                            </td>
                            <td className="py-3 px-4 text-[#1E293B]">
                              <div className="max-w-xs truncate font-medium" title={t.problem_detail_text}>
                                {t.problem_detail_text}
                              </div>
                              <div className="text-[11px] text-[#64748B] font-normal mt-0.5">
                                Reported by {t.reporter_name}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <StatusBadge status={t.status} />
                            </td>
                            <td className="py-3 px-3 text-center">
                              {t.status === 'CLOSE' ? (
                                <ApprovalBadge status={t.approval_status} />
                              ) : (
                                <span className="text-[#64748B] font-mono">-</span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {t.status === 'CLOSE' ? (
                                <CoordinatorCategoryBadge
                                  category={t.coordinator_category}
                                  showPending={t.approval_status === 'Approved'}
                                />
                              ) : (
                                <span className="text-[#64748B] font-mono">-</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => onSelectTicket(t.id)}
                                className="p-1.5 text-[#0F766E] hover:bg-[#F0FDFA] rounded-[8px] transition-colors cursor-pointer"
                                title="View Details"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </React.Fragment>
                );
              })}
              {loading && tickets.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <ElevatorLoader label="Loading all recorded reports..." />
                  </td>
                </tr>
              )}
              {tickets.length === 0 && !loading && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#64748B]">
                    No reports match your selected criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="p-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
            <div>
              Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} entries
            </div>
            <div className="flex items-center gap-1">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchTickets(pagination.page - 1)}
                className="p-1.5 rounded-[8px] border border-[#E2E8F0] bg-white disabled:opacity-40 hover:bg-[#F0FDFA] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 font-mono font-bold text-[#0F172A]">
                {pagination.page} / {pagination.totalPages}
              </span>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchTickets(pagination.page + 1)}
                className="p-1.5 rounded-[8px] border border-[#E2E8F0] bg-white disabled:opacity-40 hover:bg-[#F0FDFA] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
