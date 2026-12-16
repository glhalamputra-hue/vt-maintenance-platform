import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  CheckCircle2,
  Eye,
  RefreshCw,
  ShieldCheck,
  Clock,
  Tag
} from 'lucide-react';
import { Ticket, Vendor } from '../types/index.js';
import { apiRequest } from '../services/api.js';
import { StatusBadge, ApprovalBadge, CoordinatorCategoryBadge } from '../components/common/Badge.js';
import { useAuth } from '../context/AuthContext.js';
import { formatVendorName, formatDate } from '../utils/format.js';
import { groupTicketsByDate, DateGroupHeaderRow } from '../utils/dateGrouping.js';
import {
  AnimatedNumber,
  ElevatorLoader,
  SlidingTabGroup
} from '../components/common/PlayfulMotion.js';

interface CloseStatusPageProps {
  onSelectTicket: (ticketId: number) => void;
  onRefreshBadge: () => void;
}

export const CloseStatusPage: React.FC<CloseStatusPageProps> = ({
  onSelectTicket,
  onRefreshBadge
}) => {
  const { user } = useAuth();
  const isAdmin = user?.role?.toLowerCase() === 'admin' || user?.role?.toLowerCase() === 'coordinator';

  const [allClosedTickets, setAllClosedTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  // Filters
  const [search, setSearch] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [closedBy, setClosedBy] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [approvalStatusFilter, setApprovalStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Master Cache
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [reporters, setReporters] = useState<string[]>([]);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      query.append('status', 'CLOSE');
      query.append('limit', '1000');
      if (search.trim()) query.append('search', search.trim());
      if (vendorId) query.append('vendor_id', vendorId);
      if (reporterName) query.append('reporter_name', reporterName);
      if (closedBy) query.append('closed_by', closedBy);
      if (startDate) query.append('start_date', startDate);
      if (endDate) query.append('end_date', endDate);

      const res = await apiRequest<{ success: boolean; data: Ticket[] }>(`/tickets?${query.toString()}`);
      if (res.success && res.data) {
        setAllClosedTickets(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch closed tickets:', err);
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
    fetchTickets();
  }, [vendorId, reporterName, closedBy, startDate, endDate]);

  const pendingCount = allClosedTickets.filter(
    (t) => (t.approval_status || 'Pending Approval') === 'Pending Approval'
  ).length;
  const approvedCount = allClosedTickets.filter((t) => t.approval_status === 'Approved').length;
  const needCategoryCount = allClosedTickets.filter(
    (t) => t.approval_status === 'Approved' && !t.coordinator_category
  ).length;

  const displayedTickets = useMemo(() => {
    let list = allClosedTickets;
    if (approvalStatusFilter === 'Need Category') {
      list = list.filter((t) => t.approval_status === 'Approved' && !t.coordinator_category);
    } else if (approvalStatusFilter) {
      list = list.filter((t) => (t.approval_status || 'Pending Approval') === approvalStatusFilter);
    }
    if (categoryFilter === 'uncategorized') {
      list = list.filter((t) => t.approval_status === 'Approved' && !t.coordinator_category);
    } else if (categoryFilter) {
      list = list.filter((t) => t.coordinator_category === categoryFilter);
    }
    return list;
  }, [allClosedTickets, approvalStatusFilter, categoryFilter]);

  const groupedTickets = useMemo(() => {
    return groupTicketsByDate(displayedTickets);
  }, [displayedTickets]);

  const handleResetFilters = () => {
    setSearch('');
    setVendorId('');
    setReporterName('');
    setClosedBy('');
    setStartDate('');
    setEndDate('');
    setApprovalStatusFilter('');
    setCategoryFilter('');
    fetchTickets();
  };

  return (
    <div className="space-y-4">
      {/* Header & Filter Card */}
      <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[12px] bg-[#ECF7F0] text-[#21834A] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-[18px] font-bold text-[#0F172A] leading-tight">
                Completed Reports (CLOSE)
              </h2>
              <p className="text-[12px] text-[#64748B]">
                Technical resolutions completed and verified by Admin / Coordinator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="vt-badge-closed text-xs font-mono font-bold px-3 py-1 rounded-full bg-[#ECF7F0] text-[#21834A] border border-[#BDE4CC] tabular-nums">
              <AnimatedNumber value={allClosedTickets.length} /> Completed Tickets
            </span>
            <button
              onClick={fetchTickets}
              disabled={loading}
              className="p-2 text-[#64748B] hover:text-[#0F766E] hover:bg-[#F0FDFA] rounded-[12px] transition-colors cursor-pointer"
              title="Refresh tickets"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Approval & Categorization Segmented Tabs */}
        <div className="pt-1">
          <SlidingTabGroup<string>
            layoutId="close-approval-tabs"
            value={approvalStatusFilter}
            onChange={(v) => setApprovalStatusFilter(v)}
            options={[
              {
                id: '',
                label: (
                  <span className="tabular-nums">
                    All (<AnimatedNumber value={allClosedTickets.length} />)
                  </span>
                ),
                activeBgClass: 'bg-[#0F766E]'
              },
              {
                id: 'Pending Approval',
                label: (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      Pending Approval (<AnimatedNumber value={pendingCount} />)
                    </span>
                  </span>
                ),
                activeBgClass: 'bg-[#B87514]'
              },
              {
                id: 'Approved',
                label: (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      Approved (<AnimatedNumber value={approvedCount} />)
                    </span>
                  </span>
                ),
                activeBgClass: 'bg-[#087F8C]'
              },
              {
                id: 'Need Category',
                label: (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Tag className="w-3.5 h-3.5" />
                    <span>
                      Need Category (<AnimatedNumber value={needCategoryCount} />)
                    </span>
                  </span>
                ),
                activeBgClass: 'bg-[#0D9488]'
              }
            ]}
          />
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-[#E2E8F0]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchTickets();
            }}
            className="relative lg:col-span-2"
          >
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket #, unit, reporter, progress..."
              className="w-full text-xs pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] text-[#0F172A] bg-white"
            />
          </form>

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

      {toastMsg && (
        <div className="p-3 bg-[#ECF7F0] border border-[#BDE4CC] rounded-[14px] text-xs text-[#21834A] font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#21834A]" />
            <span>{toastMsg}</span>
          </div>
          <button onClick={() => setToastMsg('')} className="text-[#21834A] hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Professional Data Table */}
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs min-w-[800px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#334155] bg-[#F8FAFC] font-semibold">
                <th className="py-3 px-4">Ticket Number</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Unit</th>
                <th className="py-3 px-4">Resolution Progress</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-center">Approval</th>
                <th className="py-3 px-3 text-center">Category</th>
                <th className="py-3 px-4 text-center">Actions</th>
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
                              <div className="max-w-xs truncate font-medium" title={t.progress || '-'}>
                                {t.progress || '-'}
                              </div>
                              {t.closed_by && (
                                <div className="text-[11px] text-[#64748B] font-normal mt-0.5">
                                  Closed by {t.closed_by}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <StatusBadge status={t.status} />
                            </td>
                            <td className="py-3 px-3 text-center">
                              <ApprovalBadge status={t.approval_status} />
                            </td>
                            <td className="py-3 px-3 text-center">
                              <CoordinatorCategoryBadge
                                category={t.coordinator_category}
                                showPending={t.approval_status === 'Approved'}
                              />
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => onSelectTicket(t.id)}
                                className="p-1.5 text-[#0F766E] hover:bg-[#F0FDFA] rounded-[8px] transition-colors cursor-pointer"
                                title="View Ticket Details"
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
              {loading && allClosedTickets.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <ElevatorLoader label="Loading completed reports..." />
                  </td>
                </tr>
              )}
              {displayedTickets.length === 0 && !loading && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#64748B]">
                    No completed reports found matching current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
