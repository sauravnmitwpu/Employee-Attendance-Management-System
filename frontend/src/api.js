const TOKEN_KEY = 'employee_mgmt_token';
const USER_KEY = 'employee_mgmt_user';

export const authStorage = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },
  setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
  },
  getUser() {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  setUser(user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
};

async function apiRequest(endpoint, options = {}) {
  const token = authStorage.getToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  if (response.status === 401) {
    authStorage.clear();
    window.dispatchEvent(new Event('auth:unauthorized'));
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }
  return data;
}

export const api = {
  async login(email, password) {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    authStorage.setToken(data.token);
    authStorage.setUser(data.user);
    return data;
  },

  async logout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    } finally {
      authStorage.clear();
    }
  },

  async getMe() {
    const data = await apiRequest('/api/auth/me');
    authStorage.setUser(data.user);
    return data.user;
  },

  async getTodayStatus() {
    return apiRequest('/api/attendance/status');
  },

  async checkIn() {
    return apiRequest('/api/attendance/check-in', { method: 'POST' });
  },

  async checkOut() {
    return apiRequest('/api/attendance/check-out', { method: 'POST' });
  },

  async getAttendanceHistory(params) {
    const query = new URLSearchParams();
    if (params?.employeeId) query.set('employeeId', params.employeeId);
    if (params?.date) query.set('date', params.date);
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    return apiRequest(`/api/attendance/history?${query.toString()}`);
  },

  async getEmployees(params) {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.department) query.set('department', params.department);
    if (params?.active !== undefined) query.set('active', String(params.active));
    return apiRequest(`/api/employees?${query.toString()}`);
  },

  async createEmployee(payload) {
    return apiRequest('/api/employees', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateEmployee(id, payload) {
    return apiRequest(`/api/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async toggleEmployeeStatus(id, active) {
    return apiRequest(`/api/employees/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active })
    });
  },

  async submitLeave(payload) {
    return apiRequest('/api/leaves', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async getMyLeaves() {
    return apiRequest('/api/leaves/my-leaves');
  },

  async getAllLeaves(params) {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.employeeId) query.set('employeeId', params.employeeId);
    return apiRequest(`/api/leaves?${query.toString()}`);
  },

  async updateLeaveStatus(id, status, reviewerComment) {
    return apiRequest(`/api/leaves/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reviewerComment })
    });
  },

  async getDashboardStats() {
    return apiRequest('/api/reports/dashboard-stats');
  },

  async getEmployeeDashboardStats() {
    return apiRequest('/api/reports/employee-dashboard');
  },

  async downloadAttendanceCsv(params) {
    const query = new URLSearchParams();
    query.set('format', 'csv');
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.department) query.set('department', params.department);
    if (params?.employeeId) query.set('employeeId', params.employeeId);

    const token = authStorage.getToken();
    const res = await fetch(`/api/reports/attendance?${query.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });

    if (!res.ok) throw new Error('Failed to download CSV');

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-report-${params?.startDate || 'all'}-to-${params?.endDate || 'all'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }
};
