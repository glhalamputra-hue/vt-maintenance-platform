import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Filter,
  CheckCircle2,
  Eye,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { Ticket, Vendor } from '../types/index.js';
import { apiRequest } from '../services/api.js';
import { StatusBadge } from '../components/common/Badge.js';
import { CloseTicketModal } from '../components/tickets/CloseTicketModal.js';
import { formatVendorName, formatDate } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.js';
import { groupTicketsByDate, DateGroupHeaderRow } from '../utils/dateGrouping.js';
import { AnimatedNumber, ElevatorLoader } from '../components/common/PlayfulMotion.js';

interface OpenStatusPageProps {
  onSelectTicket: (ticketId: number) => void;
  onRefreshBadge: () => void;
}

export const OpenStatusPage: React.FC<OpenStatusPageProps> = ({
  onSelectTicket,
  onRefreshBadge
}) => {
  const { user } = useAuth();
  const isVendor = user?.role === 'Vendor';
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Filters
  const [search, setSearch] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Master Data Cache
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [reporters, setReporters] = useState<string[]>([]);

  // Selected ticket for modal
  const [closingTicket, setClosingTicket] = useState<Ticket | null>(null);

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const groupedTickets = useMemo(() => {
    return groupTicketsByDate(tickets);
  }, [tickets]);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      query.append('status', 'OPEN');
      query.append('limit', '1000');
      if (search.trim()) query.append('search', search.trim());
      if (vendorId) query.append('vendor_id', vendorId);
      if (reporterName) query.append('reporter_name', reporterName);
      if (startDate) query.append('start_date', startDate);
      if (endDate) query.append('end_date', endDate);

      const res = await apiRequest<{ success: boolean; data: Ticket[] }>(`/tickets?${query.toString()}`);
      if (res.success && res.data) {
        setTickets(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch open tickets:', err);
    } finally {
      setLoading(false);
      onRefreshBadge();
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
  }, [vendorId, reporterName, startDate, endDate]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTickets();
  };

  const handleResetFilters = () => {
    setSearch('');
    setVendorId('');
    setReporterName('');
    setStartDate('');
    setEndDate('');
    fetchTickets();
  };

  return (
    <div className="space-y-4">
      {/* Header & Filter Card */}
      <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#E2E8F0] shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[12px] bg-[#EDF3FC] text-[#3566B3] flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-[18px] font-bold text-[#0F172A] leading-tight">
                Active Reports (OPEN)
              </h2>
              <p className="text-[12px] text-[#64748B]">
                Currently unresolved issues requiring technical action
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="vt-badge-open text-xs font-mono font-bold px-3 py-1 rounded-full bg-[#EDF3FC] text-[#3566B3] border border-[#C5D8F6] tabular-nums">
              <AnimatedNumber value={tickets.length} /> Active Tickets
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

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-[#E2E8F0]">
          <form onSubmit={handleSearchSubmit} className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket #, unit, reporter, issue..."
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
              title="Reset Filters"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Professional Data Table */}
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#334155] bg-[#F8FAFC] font-semibold">
                <th className="py-3 px-4">Ticket Number</th>
                <th className="py-3 px-3">Date & Time</th>
                <th className="py-3 px-3">Unit</th>
                <th className="py-3 px-4">Problem Finding</th>
                <th className="py-3 px-3 text-center">Status</th>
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
                      colSpan={6}
                      isCollapsed={isCollapsed}
                      onToggle={() => toggleGroup(group)}
                    />
                    {!isCollapsed &&
                      items.map((t) => (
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
                            <div>{formatDate(t.problem_date)}</div>
                            <div className="text-[11px] text-[#64748B]">{t.problem_time || '-'}</div>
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
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => onSelectTicket(t.id)}
                                className="p-1.5 text-[#0F766E] hover:bg-[#F0FDFA] rounded-[8px] transition-colors cursor-pointer"
                                title="View Ticket Details"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {!isVendor && (
                                <button
                                  onClick={() => setClosingTicket(t)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#21834A] hover:bg-[#1B6D3D] rounded-[8px] transition-colors shadow-2xs cursor-pointer"
                                  title="Input Resolution & Close Ticket"
                                >
                                  Close
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </React.Fragment>
                );
              })}
              {loading && tickets.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <ElevatorLoader label="Loading active reports..." />
                  </td>
                </tr>
              )}
              {tickets.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#64748B]">
                    No active OPEN reports found matching current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {closingTicket && (
        <CloseTicketModal
          ticket={closingTicket}
          onClose={() => setClosingTicket(null)}
          onSuccess={() => {
            setClosingTicket(null);
            fetchTickets();
          }}
        />
      )}
    </div>
  );
};
