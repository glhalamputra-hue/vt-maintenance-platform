import { notifySaveSuccess, SuccessSoundKind } from '../utils/soundEffects.js';
import { getFirebaseIdToken } from '../lib/firebase.js';

async function resolveActiveAuthToken(): Promise<string | null> {
  const firebaseToken = await getFirebaseIdToken();
  if (firebaseToken) {
    return firebaseToken;
  }
  return localStorage.getItem('auth_token');
}

const API_BASE = '/api';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function resolveMutationNotification(
  endpoint: string,
  method: string
): { message: string; kind: SuccessSoundKind } | null {
  const normalizedMethod = method.toUpperCase();
  if (!MUTATION_METHODS.has(normalizedMethod)) return null;

  const cleanPath = endpoint.split('?')[0].toLowerCase();
  // Skip authentication requests (login / logout)
  if (cleanPath.startsWith('/auth/')) return null;

  const kind: SuccessSoundKind =
    normalizedMethod === 'DELETE'
      ? 'delete'
      : normalizedMethod === 'PATCH' || normalizedMethod === 'PUT'
      ? 'edit'
      : 'save';

  if (cleanPath.endsWith('/approve')) {
    return { message: 'Laporan berhasil disetujui', kind: 'save' };
  }
  if (cleanPath.endsWith('/reject')) {
    return { message: 'Status penolakan berhasil disimpan', kind: 'edit' };
  }
  if (cleanPath.endsWith('/close')) {
    return { message: 'Tiket berhasil diselesaikan', kind: 'save' };
  }
  if (cleanPath.endsWith('/reopen')) {
    return { message: 'Tiket berhasil dibuka kembali', kind: 'edit' };
  }
  if (cleanPath.includes('/categor')) {
    return { message: 'Kategori laporan berhasil disimpan', kind: 'edit' };
  }
  if (cleanPath.includes('/pm/schedules/copy-previous')) {
    return { message: 'Jadwal PM bulan lalu berhasil disalin', kind: 'save' };
  }
  if (cleanPath.startsWith('/pm/schedules')) {
    return {
      message: kind === 'delete' ? 'Jadwal PM berhasil dihapus' : 'Jadwal PM berhasil disimpan',
      kind
    };
  }
  if (cleanPath.includes('/vendor-kpi/penalties/verify')) {
    return { message: 'Verifikasi penalti KPI berhasil disimpan', kind: 'save' };
  }
  if (cleanPath.startsWith('/vendor-kpi/')) {
    return {
      message:
        kind === 'delete'
          ? 'Data Vendor KPI berhasil dihapus'
          : kind === 'edit'
          ? 'Perubahan Vendor KPI berhasil disimpan'
          : 'Data Vendor KPI berhasil disimpan',
      kind
    };
  }
  if (cleanPath.startsWith('/settings/logo')) {
    return {
      message: kind === 'delete' ? 'Logo dikembalikan ke default' : 'Logo berhasil diperbarui',
      kind
    };
  }
  if (cleanPath.startsWith('/users')) {
    return {
      message:
        kind === 'delete'
          ? 'User berhasil dihapus'
          : kind === 'edit'
          ? 'Data user berhasil diperbarui'
          : 'User baru berhasil disimpan',
      kind
    };
  }
  if (cleanPath.startsWith('/master/')) {
    return {
      message:
        kind === 'delete'
          ? 'Master data berhasil dihapus'
          : kind === 'edit'
          ? 'Perubahan master data berhasil disimpan'
          : 'Master data baru berhasil disimpan',
      kind
    };
  }
  if (cleanPath.startsWith('/part-replacements')) {
    return {
      message:
        kind === 'delete'
          ? 'Laporan part berhasil dihapus'
          : kind === 'edit'
          ? 'Perubahan laporan part berhasil disimpan'
          : 'Laporan part berhasil disimpan',
      kind
    };
  }
  if (cleanPath.startsWith('/pm')) {
    return {
      message:
        kind === 'delete'
          ? 'Laporan PM berhasil dihapus'
          : kind === 'edit'
          ? 'Perubahan laporan PM berhasil disimpan'
          : 'Laporan PM berhasil disimpan',
      kind
    };
  }
  if (cleanPath.startsWith('/tickets')) {
    return {
      message:
        kind === 'delete'
          ? 'Tiket berhasil dihapus'
          : kind === 'edit'
          ? 'Perubahan tiket berhasil disimpan'
          : 'Laporan baru berhasil disimpan',
      kind
    };
  }

  return {
    message:
      kind === 'delete'
        ? 'Data berhasil dihapus'
        : kind === 'edit'
        ? 'Perubahan berhasil disimpan'
        : 'Data berhasil disimpan',
    kind
  };
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (!headers.has('Authorization')) {
    const token = await resolveActiveAuthToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const method = (options.method || 'GET').toUpperCase();

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include'
  });

  if (response.status === 204) {
    const notice = resolveMutationNotification(endpoint, method);
    if (notice) {
      notifySaveSuccess(notice.message, notice.kind);
    }
    return {} as T;
  }

  let data: any;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const errorMsg = data?.message || (typeof data === 'string' ? data : 'Terjadi kesalahan sistem.');
    throw new ApiError(errorMsg, response.status, data);
  }

  if (data?.success !== false) {
    const notice = resolveMutationNotification(endpoint, method);
    if (notice) {
      notifySaveSuccess(notice.message, notice.kind);
    }
  }

  return data;
}

export function getExportUrl(params: Record<string, any> = {}): string {
  const token = localStorage.getItem('auth_token');
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, value.toString());
    }
  }
  if (token) {
    query.append('token', token);
  }
  return `${API_BASE}/export/tickets.xlsx?${query.toString()}`;
}

export async function downloadExportExcel(params: Record<string, any> = {}): Promise<void> {
  const token = await resolveActiveAuthToken();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, value.toString());
    }
  }
  if (token) {
    query.append('token', token);
  }

  const headers: HeadersInit = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}/export/tickets.xlsx?${query.toString()}`, {
    method: 'GET',
    headers,
    credentials: 'include'
  });

  if (!response.ok) {
    let errorMsg = 'Failed to export data to Excel. Please try again.';
    try {
      const data = await response.json();
      if (data && data.message) errorMsg = data.message;
    } catch {
      // ignore
    }
    throw new ApiError(errorMsg, response.status);
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  const dateStr = new Date().toISOString().split('T')[0];
  a.download = `Vertical_Transportation_Report_${dateStr}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
}

export async function downloadPartExportExcel(params: Record<string, any> = {}): Promise<void> {
  const token = await resolveActiveAuthToken();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, value.toString());
    }
  }
  if (token) {
    query.append('token', token);
  }

  const headers: HeadersInit = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}/part-replacements/export.xlsx?${query.toString()}`, {
    method: 'GET',
    headers,
    credentials: 'include'
  });

  if (!response.ok) {
    let errorMsg = 'Failed to export part replacement data to Excel.';
    try {
      const data = await response.json();
      if (data && data.message) errorMsg = data.message;
    } catch {
      // ignore
    }
    throw new ApiError(errorMsg, response.status);
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  const dateStr = new Date().toISOString().split('T')[0];
  a.download = `Part_Replacement_Report_${dateStr}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
}

export async function downloadPartSummaryExcel(params: Record<string, any> = {}): Promise<void> {
  const token = await resolveActiveAuthToken();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, value.toString());
    }
  }
  if (token) {
    query.append('token', token);
  }

  const headers: HeadersInit = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}/part-replacements/summary/export.xlsx?${query.toString()}`, {
    method: 'GET',
    headers,
    credentials: 'include'
  });

  if (!response.ok) {
    let errorMsg = 'Failed to export part summary to Excel.';
    try {
      const data = await response.json();
      if (data && data.message) errorMsg = data.message;
    } catch {
      // ignore
    }
    throw new ApiError(errorMsg, response.status);
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  const dateStr = new Date().toISOString().split('T')[0];
  a.download = `Part_Summary_${dateStr}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
}

export async function downloadUnitSummaryExcel(params: Record<string, any> = {}): Promise<void> {
  const token = await resolveActiveAuthToken();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, value.toString());
    }
  }
  if (token) {
    query.append('token', token);
  }

  const headers: HeadersInit = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}/part-replacements/units-summary/export.xlsx?${query.toString()}`, {
    method: 'GET',
    headers,
    credentials: 'include'
  });

  if (!response.ok) {
    let errorMsg = 'Failed to export unit summary to Excel.';
    try {
      const data = await response.json();
      if (data && data.message) errorMsg = data.message;
    } catch {
      // ignore
    }
    throw new ApiError(errorMsg, response.status);
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  const dateStr = new Date().toISOString().split('T')[0];
  a.download = `Unit_Summary_${dateStr}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
}

export async function downloadCategoryExportExcel(params: Record<string, any> = {}): Promise<void> {
  const token = await resolveActiveAuthToken();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, value.toString());
    }
  }
  if (token) {
    query.append('token', token);
  }

  const headers: HeadersInit = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}/category-analytics/export.xlsx?${query.toString()}`, {
    method: 'GET',
    headers,
    credentials: 'include'
  });

  if (!response.ok) {
    let errorMsg = 'Failed to export report category data to Excel.';
    try {
      const data = await response.json();
      if (data && data.message) errorMsg = data.message;
    } catch {
      // ignore
    }
    throw new ApiError(errorMsg, response.status);
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  const dateStr = new Date().toISOString().split('T')[0];
  const catSuffix = params.category && params.category !== 'all' ? `_${params.category}` : '_All';
  a.download = `Report_Category${catSuffix}_${dateStr}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
}

export async function downloadPmExportExcel(params: Record<string, any> = {}): Promise<void> {
  const token = await resolveActiveAuthToken();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      query.append(key, value.toString());
    }
  }
  if (token) {
    query.append('token', token);
  }

  const headers: HeadersInit = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}/pm/export.xlsx?${query.toString()}`, {
    method: 'GET',
    headers,
    credentials: 'include'
  });

  if (!response.ok) {
    let errorMsg = 'Failed to export PM reports to Excel.';
    try {
      const data = await response.json();
      if (data && data.message) errorMsg = data.message;
    } catch {
      // ignore
    }
    throw new ApiError(errorMsg, response.status);
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  const dateStr = new Date().toISOString().split('T')[0];
  a.download = `Preventive_Maintenance_Report_${dateStr}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
}
