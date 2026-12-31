export interface User {
  _id: string;
  name: string;
  email: string;
  department: string;
  jobTitle?: string;
  role: 'admin' | 'employee';
  active: boolean;
  phone?: string;
  avatarUrl?: string;
  leaveQuotas?: {
    annual: number;
    sick: number;
    personal: number;
  };
  createdAt?: string;
}

export interface AttendanceRecord {
  _id: string;
  employee: string;
  date: string;
  checkIn: string;
  checkOut: string | null;
  workingHours?: number;
  overtimeHours?: number;
  isLate?: boolean;
  lateMinutes?: number;
  status: 'present' | 'completed';
  regularization?: {
    requested: boolean;
    reason: string;
    requestedCheckIn?: string | null;
    requestedCheckOut?: string | null;
    status: 'pending' | 'approved' | 'rejected';
    requestedAt: string;
    reviewedComment?: string;
  };
  employeeDetails?: {
    _id: string;
    name: string;
    email: string;
    department: string;
    avatarUrl?: string;
  };
}

export interface LeaveRecord {
  _id: string;
  employee: string;
  startDate: string;
  endDate: string;
  leaveType: 'annual' | 'sick' | 'personal' | 'unpaid';
  reason: string;
  daysCount?: number;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string | null;
  reviewerName?: string;
  reviewedAt?: string | null;
  reviewerComment?: string;
  createdAt: string;
  employeeDetails?: {
    _id: string;
    name: string;
    email: string;
    department: string;
    avatarUrl?: string;
  };
}

export interface LeaveBalances {
  annual: { total: number; used: number; remaining: number };
  sick: { total: number; used: number; remaining: number };
  personal: { total: number; used: number; remaining: number };
  unpaid?: { used: number };
}

export interface Announcement {
  _id: string;
  title: string;
  message: string;
  priority: 'normal' | 'important' | 'urgent';
  author: string;
  createdAt: string;
}

export interface DashboardMetrics {
  totalActiveEmployees: number;
  checkedInToday: number;
  currentlyWorking: number;
  completedToday: number;
  lateToday?: number;
  pendingLeavesCount: number;
  pendingRegularizationsCount?: number;
  attendanceRate: number;
}

export interface WeeklyTrendPoint {
  date: string;
  label: string;
  present: number;
  late: number;
}

export interface EmployeePersonalStats {
  daysPresentThisMonth: number;
  totalHoursThisMonth: number;
  totalOvertimeThisMonth?: number;
  pendingLeaves: number;
  approvedLeaves: number;
}

export interface AiFinding {
  title: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  department: string;
}

export interface AiInsight {
  _id: string;
  dateKey: string;
  headline: string;
  summary: string;
  findings: AiFinding[];
  recommendedActions: string[];
  metricsSnapshot: {
    attendanceRate: number;
    lateArrivalsCount: number;
    overtimeHoursTotal: number;
    pendingLeavesCount: number;
  };
  createdAt: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  snapshotLabel?: string;
}

export interface AiChatSession {
  _id: string;
  title: string;
  messages: AiChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AiExecutiveReport {
  title: string;
  executiveSummary: string;
  highlights: string[];
  risks: string[];
  recommendations: string[];
  period: string;
  department: string;
  generatedAt: string;
  metrics: {
    totalRecords: number;
    avgShiftHours: number;
    lateArrivals: number;
    totalOvertime: number;
  };
}

export interface HealthStatus {
  status: string;
  service: string;
  database: {
    connected: boolean;
    mode: string;
    engine: string;
    mongooseVersion: string;
    dbName: string;
  };
  aiConfigured: boolean;
}

const TOKEN_KEY = 'chronicle_attendance_token';
const USER_KEY = 'chronicle_attendance_user';

export const authStorage = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },
  setToken(token: string) {
    localStorage.setItem(TOKEN_KEY, token);
  },
  getUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  setUser(user: User) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = authStorage.getToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(endpoint, { ...options, headers });

  if (response.status === 401 && !endpoint.includes('/api/auth/login')) {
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
  // System health
  async getHealth(): Promise<HealthStatus> {
    return apiRequest('/api/health');
  },

  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    const data = await apiRequest<{ success: boolean; token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    authStorage.setToken(data.token);
    authStorage.setUser(data.user);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    } finally {
      authStorage.clear();
    }
  },

  async getMe(): Promise<User> {
    const data = await apiRequest<{ success: boolean; user: User }>('/api/auth/me');
    authStorage.setUser(data.user);
    return data.user;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    return apiRequest('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async updateProfile(payload: { name?: string; phone?: string }): Promise<{ success: boolean; message: string; user: User }> {
    return apiRequest('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // Attendance
  async getTodayStatus(): Promise<{
    businessDate: string;
    status: 'not_checked_in' | 'checked_in' | 'completed';
    record: AttendanceRecord | null;
  }> {
    return apiRequest('/api/attendance/status');
  },

  async checkIn(): Promise<{ success: boolean; message: string; attendance: AttendanceRecord }> {
    return apiRequest('/api/attendance/check-in', { method: 'POST' });
  },

  async checkOut(): Promise<{ success: boolean; message: string; attendance: AttendanceRecord }> {
    return apiRequest('/api/attendance/check-out', { method: 'POST' });
  },

  async regularizeAttendance(payload: {
    date: string;
    checkInTime: string;
    checkOutTime: string;
    reason: string;
  }): Promise<{ success: boolean; message: string; attendance: AttendanceRecord }> {
    return apiRequest('/api/attendance/regularize', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async reviewRegularization(
    id: string,
    status: 'approved' | 'rejected',
    comment = ''
  ): Promise<{ success: boolean; message: string; attendance: AttendanceRecord }> {
    return apiRequest(`/api/attendance/${id}/regularize`, {
      method: 'PATCH',
      body: JSON.stringify({ status, comment }),
    });
  },

  async getAttendanceHistory(params?: {
    employeeId?: string;
    date?: string;
    startDate?: string;
    endDate?: string;
    regularization?: string;
  }): Promise<{ count: number; history: AttendanceRecord[] }> {
    const query = new URLSearchParams();
    if (params?.employeeId) query.set('employeeId', params.employeeId);
    if (params?.date) query.set('date', params.date);
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.regularization) query.set('regularization', params.regularization);
    return apiRequest(`/api/attendance/history?${query.toString()}`);
  },

  // Employees (Admin)
  async getEmployees(params?: { search?: string; department?: string; active?: boolean }): Promise<{ employees: User[] }> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.department) query.set('department', params.department);
    if (params?.active !== undefined) query.set('active', String(params.active));
    return apiRequest(`/api/employees?${query.toString()}`);
  },

  async createEmployee(payload: {
    name: string;
    email: string;
    password: string;
    department: string;
    jobTitle?: string;
    phone?: string;
    role: 'admin' | 'employee';
    active?: boolean;
  }): Promise<{ employee: User }> {
    return apiRequest('/api/employees', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateEmployee(id: string, payload: Partial<User> & { password?: string }): Promise<{ employee: User }> {
    return apiRequest(`/api/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async toggleEmployeeStatus(id: string, active: boolean): Promise<{ employee: User }> {
    return apiRequest(`/api/employees/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    });
  },

  // Leaves
  async submitLeave(payload: {
    startDate: string;
    endDate: string;
    leaveType: string;
    reason: string;
  }): Promise<{ leave: LeaveRecord; message?: string }> {
    return apiRequest('/api/leaves', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getMyLeaves(): Promise<{ leaves: LeaveRecord[] }> {
    return apiRequest('/api/leaves/my-leaves');
  },

  async getAllLeaves(params?: { status?: string; employeeId?: string }): Promise<{ leaves: LeaveRecord[] }> {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.employeeId) query.set('employeeId', params.employeeId);
    return apiRequest(`/api/leaves?${query.toString()}`);
  },

  async updateLeaveStatus(id: string, status: 'approved' | 'rejected', reviewerComment?: string): Promise<{ leave: LeaveRecord }> {
    return apiRequest(`/api/leaves/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reviewerComment }),
    });
  },

  async getLeaveBalances(): Promise<{ success: boolean; balances: LeaveBalances }> {
    return apiRequest('/api/leaves/balances');
  },

  // Announcements
  async getAnnouncements(): Promise<{ announcements: Announcement[] }> {
    return apiRequest('/api/announcements');
  },

  async createAnnouncement(payload: {
    title: string;
    message: string;
    priority: 'normal' | 'important' | 'urgent';
  }): Promise<{ announcement: Announcement }> {
    return apiRequest('/api/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteAnnouncement(id: string): Promise<void> {
    await apiRequest(`/api/announcements/${id}`, { method: 'DELETE' });
  },

  // Reports
  async getDashboardStats(): Promise<{
    today: string;
    metrics: DashboardMetrics;
    departmentBreakdown: Record<string, { total: number; present: number }>;
    weeklyTrend: WeeklyTrendPoint[];
    recentActivity: Array<{
      id: string;
      type: string;
      title: string;
      timestamp: string;
      department: string;
      status: string;
    }>;
  }> {
    return apiRequest('/api/reports/dashboard-stats');
  },

  async getEmployeeDashboardStats(): Promise<{
    today: string;
    metrics: EmployeePersonalStats;
    todayRecord: AttendanceRecord | null;
    recentAttendance: AttendanceRecord[];
    recentLeaves: LeaveRecord[];
  }> {
    return apiRequest('/api/reports/employee-dashboard');
  },

  async getReportRecords(params?: {
    startDate?: string;
    endDate?: string;
    department?: string;
    employeeId?: string;
  }): Promise<{ count: number; records: AttendanceRecord[] }> {
    const query = new URLSearchParams();
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.department) query.set('department', params.department);
    if (params?.employeeId) query.set('employeeId', params.employeeId);
    return apiRequest(`/api/reports/attendance?${query.toString()}`);
  },

  async downloadAttendanceCsv(params?: {
    startDate?: string;
    endDate?: string;
    department?: string;
    employeeId?: string;
  }): Promise<void> {
    const query = new URLSearchParams();
    query.set('format', 'csv');
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.department) query.set('department', params.department);
    if (params?.employeeId) query.set('employeeId', params.employeeId);

    const token = authStorage.getToken();
    const res = await fetch(`/api/reports/attendance?${query.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to download CSV');
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chronicle_attendance_${params?.startDate || 'all'}_${params?.endDate || 'all'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  },

  // Gemini AI endpoints
  async getLatestAiInsight(): Promise<{ insight: AiInsight | null }> {
    return apiRequest('/api/ai/insights/latest');
  },

  async generateAiInsight(): Promise<{ insight: AiInsight }> {
    return apiRequest('/api/ai/insights/generate', { method: 'POST' });
  },

  async draftLeaveMessage(payload: {
    mode: 'employee_request' | 'admin_review';
    leaveType: string;
    startDate: string;
    endDate: string;
    notes: string;
    decision?: 'approved' | 'rejected';
    employeeName?: string;
  }): Promise<{ draft: string; policyNote: string }> {
    return apiRequest('/api/ai/leave-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async draftPolicyAnnouncement(payload: {
    notes: string;
    audience?: string;
  }): Promise<{ title: string; message: string; priority: 'normal' | 'important' | 'urgent' }> {
    return apiRequest('/api/ai/policy-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getAiChatSessions(): Promise<{ sessions: AiChatSession[] }> {
    return apiRequest('/api/ai/chat/sessions');
  },

  async createAiChatSession(title?: string): Promise<{ session: AiChatSession }> {
    return apiRequest('/api/ai/chat/sessions', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },

  async deleteAiChatSession(id: string): Promise<void> {
    await apiRequest(`/api/ai/chat/sessions/${id}`, { method: 'DELETE' });
  },

  async sendAiChatMessage(payload: {
    sessionId?: string;
    message: string;
  }): Promise<{ session: AiChatSession; reply: string; snapshotLabel: string }> {
    return apiRequest('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async generateExecutiveReport(payload: {
    startDate?: string;
    endDate?: string;
    department?: string;
  }): Promise<{ report: AiExecutiveReport }> {
    return apiRequest('/api/ai/executive-report', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
