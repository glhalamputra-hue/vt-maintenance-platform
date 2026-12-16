import React, { useState, useEffect } from 'react';
import {
  ScrollText,
  Search,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { AuditLog } from '../types/index.js';
import { formatDateTime } from '../utils/format.js';

export const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 30, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');

  const fetchLogs = async (page = pagination.page) => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      query.append('page', page.toString());
      query.append('limit', pagination.limit.toString());
      if (search.trim()) query.append('search', search.trim());
      if (action) query.append('action', action);
      if (entityType) query.append('entity_type', entityType);

      const res = await apiRequest<{ success: boolean; data: AuditLog[]; pagination: any }>(`/audit-logs?${query.toString()}`);
      if (res.success && res.data) {
        setLogs(res.data);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      }
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, [action, entityType]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#E2E8F0] shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[12px] bg-[#EDF3FC] text-[#0F766E] flex items-center justify-center shrink-0">
            <ScrollText className="w-4 h-4 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-[18px] font-bold text-[#0F172A] leading-tight">
              System Audit Trail & Activity Logs
            </h2>
            <p className="text-[12px] text-[#64748B]">
              Historical tracking of ticket workflow changes, authentication, and administrative operations
            </p>
          </div>
        </div>

        <button
          onClick={() => fetchLogs(pagination.page)}
          disabled={loading}
          className="p-2 text-[#64748B] hover:text-[#0F766E] hover:bg-[#EDF3FC] rounded-[12px] transition-colors cursor-pointer"
          title="Refresh logs"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-3 sm:p-4 rounded-[20px] border border-[#E2E8F0] shadow-2xs flex flex-wrap items-center gap-2.5">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, action, details..."
            className="w-full text-xs pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] text-[#0F172A] bg-white"
          />
        </form>

        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="text-xs px-3 py-2 bg-white border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] text-[#0F172A]"
        >
          <option value="">All Actions</option>
          <option value="LOGIN">LOGIN</option>
          <option value="LOGOUT">LOGOUT</option>
          <option value="TICKET_CREATE">TICKET_CREATE</option>
          <option value="TICKET_CLOSE">TICKET_CLOSE</option>
          <option value="TICKET_APPROVE">TICKET_APPROVE</option>
          <option value="TICKET_REJECT">TICKET_REJECT</option>
          <option value="TICKET_CATEGORIZE">TICKET_CATEGORIZE</option>
          <option value="TICKET_REOPEN">TICKET_REOPEN</option>
          <option value="TICKET_EDIT">TICKET_EDIT</option>
          <option value="TICKET_DELETE">TICKET_DELETE</option>
          <option value="USER_CREATE">USER_CREATE</option>
          <option value="USER_UPDATE">USER_UPDATE</option>
          <option value="EXPORT">EXPORT</option>
        </select>

        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="text-xs px-3 py-2 bg-white border border-[#E2E8F0] rounded-[12px] focus:outline-none focus:border-[#0D9488] text-[#0F172A]"
        >
          <option value="">All Entities</option>
          <option value="AUTH">AUTH</option>
          <option value="TICKET">TICKET</option>
          <option value="USER">USER</option>
          <option value="MASTER">MASTER</option>
          <option value="EXPORT">EXPORT</option>
        </select>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs min-w-[750px]">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-3">User</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Action</th>
                <th className="py-3 px-3">Entity</th>
                <th className="py-3 px-4 min-w-[220px]">Activity Details</th>
                <th className="py-3 px-4 text-right">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.map((log) => (
                <tr key={log.id} className="table-row-hover transition-colors">
                  <td className="py-3 px-4 font-mono text-[#64748B] text-[11px] whitespace-nowrap">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="py-3 px-3 font-bold text-[#0F172A] whitespace-nowrap">{log.user_name}</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider border ${
                        log.user_role === 'Admin'
                          ? 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] border-[#C5D8F6]'
                          : log.user_role === 'Coordinator'
                          ? 'bg-[#E8F6F8] text-[#087F8C] border-[#B5E1E6]'
                          : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]'
                      }`}
                    >
                      {log.user_role}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono font-bold whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-[8px] text-[11px] border ${
                        log.action.includes('CLOSE') || log.action.includes('APPROVE')
                          ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                          : log.action.includes('CATEGORIZE')
                          ? 'bg-[#E8F6F8] text-[#087F8C] border-[#B5E1E6]'
                          : log.action.includes('REOPEN')
                          ? 'vt-badge-pending bg-[#FDF6E9] text-[#B87514] border-[#F3D8A8]'
                          : log.action.includes('DELETE') || log.action.includes('REJECT')
                          ? 'vt-badge-rejected bg-[#FDF0F1] text-[#C53B49] border-[#F4C5CA]'
                          : log.action.includes('CREATE')
                          ? 'vt-badge-open bg-[#EDF3FC] text-[#3566B3] border-[#C5D8F6]'
                          : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]'
                      }`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[#64748B] text-[11px]">{log.entity_type}</td>
                  <td className="py-3 px-4 text-[#1E293B] leading-relaxed">{log.details}</td>
                  <td className="py-3 px-4 font-mono text-[#64748B] text-right text-[11px]">
                    {log.ip_address || '-'}
                  </td>
                </tr>
              ))}

              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#64748B]">
                    No audit log records match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
          <div>
            Showing page <strong className="text-[#0F172A]">{pagination.page}</strong> of{' '}
            <strong className="text-[#0F172A]">{pagination.totalPages || 1}</strong> ({pagination.total} total rows)
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => fetchLogs(pagination.page - 1)}
              disabled={pagination.page <= 1 || loading}
              className="p-1.5 rounded-[8px] border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F0FDFA] hover:text-[#0F172A] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => fetchLogs(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages || loading}
              className="p-1.5 rounded-[8px] border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F0FDFA] hover:text-[#0F172A] disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
