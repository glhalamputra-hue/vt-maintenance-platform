import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  KeyRound,
  Shield,
  CheckCircle,
  XCircle,
  RefreshCw,
  Search,
  AlertTriangle,
  Pencil,
  Check
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Modal } from '../components/common/Modal.js';
import { User, UserRole } from '../types/index.js';
import { useAuth } from '../context/AuthContext.js';
import { formatDateTime } from '../utils/format.js';

export const UserManagementPage: React.FC = () => {
  const { user: currentUser, refreshUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [resettingUser, setResettingUser] = useState<User | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Form states
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Vendor');
  const [newPassword, setNewPassword] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('Vendor');
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data: User[] }>('/users');
      if (res.success && res.data) {
        setUsers(res.data);
      }
    } catch {
      setErrorMsg('Failed to fetch user list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim(),
          role: newRole,
          password: newPassword
        })
      });
      setShowAddModal(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      showToast('success', `New user "${newName.trim()}" created successfully.`);
      fetchUsers();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to create user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser) return;
    setSubmitting(true);
    try {
      await apiRequest(`/users/${resettingUser.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ new_password: resetPassword })
      });
      showToast('success', `Password for "${resettingUser.name}" reset successfully.`);
      setResettingUser(null);
      setResetPassword('');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: User) => {
    const newStatus = user.is_active === 1 ? 0 : 1;
    try {
      await apiRequest(`/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: newStatus })
      });
      showToast('success', `User account "${user.name}" ${newStatus === 1 ? 'activated' : 'deactivated'}.`);
      fetchUsers();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to update user status.');
    }
  };

  const handleChangeRole = async (user: User, newRole: UserRole) => {
    try {
      await apiRequest(`/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: newRole })
      });
      showToast('success', `Role for "${user.name}" changed to ${newRole}.`);
      fetchUsers();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to change role.');
    }
  };

  const handleOpenEditModal = (user: User) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditRole(user.role as UserRole);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editName.trim()) {
      showToast('error', 'User name cannot be empty.');
      return;
    }
    if (!editEmail.trim() || !editEmail.includes('@')) {
      showToast('error', 'Valid email address is required.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest(`/users/${editingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          email: editEmail.trim(),
          role: editRole
        })
      });
      showToast('success', `User updated to "${editName.trim()}" (${editEmail.trim()}).`);
      setEditingUser(null);
      await fetchUsers();
      if (currentUser && currentUser.id === editingUser.id) {
        await refreshUser();
      }
    } catch (err: any) {
      showToast('error', err.message || 'Failed to update user.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.role.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`p-3.5 rounded-[14px] border text-xs flex items-center justify-between gap-2 shadow-xs transition-all ${
            toast.type === 'success'
              ? 'bg-[#ECF7F0] border-[#BDE4CC] text-[#21834A]'
              : 'bg-[#FDF0F1] border-[#F4C5CA] text-[#C53B49]'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <Check className="w-4 h-4 text-[#21834A] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#C53B49] shrink-0" />
            )}
            <span className="font-semibold">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#64748B] hover:text-[#0F172A] text-base font-bold px-1.5 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Header */}
      <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#E2E8F0] shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[12px] bg-[#EDF3FC] text-[#0F766E] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-[18px] font-bold text-[#0F172A] leading-tight">
              User Management & Access Control
            </h2>
            <p className="text-[12px] text-[#64748B]">
              Manage engineer accounts, administrative privileges, and credential resets
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[12px] shadow-sm transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add User</span>
          </button>
          <button
            onClick={fetchUsers}
            disabled={loading}
            className="p-2 text-[#64748B] hover:text-[#0F766E] hover:bg-[#EDF3FC] rounded-[12px] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#64748B]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or role..."
          className="w-full text-xs pl-10 pr-3.5 py-2.5 border border-[#E2E8F0] rounded-[14px] focus:outline-none focus:border-[#0D9488] text-[#0F172A] bg-white"
        />
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs min-w-[650px]">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#334155] font-semibold">
              <tr>
                <th className="py-3 px-4">User Name</th>
                <th className="py-3 px-3">Email Address</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Account Status</th>
                <th className="py-3 px-3">Created Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="table-row-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-[#0F172A]">
                    <span className="truncate">{u.name}</span>
                  </td>
                  <td className="py-3 px-3 text-[#64748B] font-mono">{u.email}</td>
                  <td className="py-3 px-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleChangeRole(u, e.target.value as any)}
                      className="text-xs font-semibold px-2 py-1 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0] focus:outline-none focus:border-[#0D9488] text-[#0F172A]"
                    >
                      <option value="Vendor">Vendor (Monitoring Only)</option>
                      <option value="Teknisi">Technician</option>
                      <option value="Coordinator">Coordinator</option>
                      <option value="Admin">Administrator</option>
                    </select>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        u.is_active
                          ? 'vt-badge-closed bg-[#ECF7F0] text-[#21834A] border-[#BDE4CC]'
                          : 'vt-badge-rejected bg-[#FDF0F1] text-[#C53B49] border-[#F4C5CA]'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#64748B] font-mono text-[11px]">
                    {formatDateTime(u.created_at)}
                  </td>
                  <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      onClick={() => handleOpenEditModal(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[#3566B3] hover:bg-[#EDF3FC] rounded-[8px] font-semibold border border-[#C5D8F6] transition-colors cursor-pointer"
                      title="Edit User Name"
                    >
                      <Pencil className="w-3 h-3 text-[#3566B3]" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => setResettingUser(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[#64748B] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[8px] font-medium border border-[#E2E8F0] cursor-pointer"
                      title="Reset Password"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Reset PW</span>
                    </button>
                    <button
                      onClick={() => handleToggleStatus(u)}
                      className={`px-2.5 py-1 rounded-[8px] font-semibold border cursor-pointer ${
                        u.is_active
                          ? 'text-[#C53B49] bg-[#FDF0F1] hover:bg-[#F9DDE0] border-[#F4C5CA]'
                          : 'text-[#21834A] bg-[#ECF7F0] hover:bg-[#D9EFE2] border-[#BDE4CC]'
                      }`}
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New User Account"
        subtitle="Create an engineer or administrator account"
      >
        <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Danu Prasetyo"
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="name@grandindonesia.demo"
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Role</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as any)}
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[12px] bg-white text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            >
              <option value="Vendor">Vendor (Monitoring Only - Cannot Create/Close Tickets)</option>
              <option value="Teknisi">Technician (Create &amp; Close Tickets)</option>
              <option value="Coordinator">Coordinator (Full Access & Report Categorization)</option>
              <option value="Admin">Administrator (Full Access & Approval)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Initial Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 font-semibold text-[#64748B] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[10px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        title="Edit User Profile"
        subtitle={`Update details for ${editingUser?.email}`}
      >
        <form onSubmit={handleUpdateUser} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="e.g. user@example.com"
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Role</label>
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as any)}
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[12px] bg-white text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            >
              <option value="Vendor">Vendor (Monitoring Only)</option>
              <option value="Teknisi">Technician</option>
              <option value="Coordinator">Coordinator</option>
              <option value="Admin">Administrator</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="px-4 py-2 font-semibold text-[#64748B] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[10px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        isOpen={!!resettingUser}
        onClose={() => setResettingUser(null)}
        title="Reset Account Password"
        subtitle={`Set a new password for ${resettingUser?.name}`}
      >
        <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setResettingUser(null)}
              className="px-4 py-2 font-semibold text-[#64748B] bg-[#F8FAFC] hover:bg-[#F0FDFA] rounded-[10px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-[10px] cursor-pointer"
            >
              {submitting ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
