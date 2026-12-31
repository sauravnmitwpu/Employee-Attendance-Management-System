import { GoogleGenAI } from '@google/genai';
import { User, Attendance, Leave } from '../models/index.ts';
import { getBusinessToday } from '../utils/date.ts';

export const GEMINI_MODEL = 'gemini-helium';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable AI features.');
    (err as any).status = 503;
    throw err;
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export function formatGeminiError(error: any): { status: number; message: string } {
  const raw = String(error?.message || error || 'AI service request failed');
  const statusCode = error?.status || error?.statusCode;

  if (statusCode === 403 || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      message: 'Please verify your Gemini API key in Settings > Secrets.',
    };
  }
  if (statusCode === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI rate limit or quota reached. Please retry shortly or check your API plan in Settings > Secrets.',
    };
  }
  if (statusCode === 503) {
    return { status: 503, message: raw };
  }
  return { status: 502, message: raw };
}

export interface WorkforceSnapshot {
  generatedAt: string;
  today: string;
  totalActiveEmployees: number;
  checkedInToday: number;
  lateToday: number;
  completedToday: number;
  attendanceRateToday: number;
  pendingLeavesCount: number;
  pendingRegularizationsCount: number;
  last14Days: {
    totalRecords: number;
    lateArrivalsCount: number;
    totalOvertimeHours: number;
    averageShiftHours: number;
  };
  departmentStats: Array<{
    department: string;
    headcount: number;
    recordsLast14Days: number;
    lateCount: number;
    overtimeHours: number;
    avgWorkingHours: number;
  }>;
  employeeHighlights: Array<{
    name: string;
    department: string;
    recordsLast14Days: number;
    lateCount: number;
    overtimeHours: number;
    missedCheckoutCount: number;
  }>;
  pendingLeaves: Array<{
    employeeName: string;
    department: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    daysCount: number;
    reason: string;
  }>;
}

export async function getWorkforceSnapshot(
  startDateFilter?: string,
  endDateFilter?: string,
  departmentFilter?: string
): Promise<WorkforceSnapshot> {
  const today = getBusinessToday();
  const fourteenDaysAgoDate = new Date();
  fourteenDaysAgoDate.setUTCDate(fourteenDaysAgoDate.getUTCDate() - 14);
  const startKey = startDateFilter || fourteenDaysAgoDate.toISOString().slice(0, 10);
  const endKey = endDateFilter || today;

  const userQuery: Record<string, any> = { active: true, role: 'employee' };
  if (departmentFilter && departmentFilter !== 'all') {
    userQuery.department = departmentFilter;
  }

  const employees = await User.find(userQuery).select('name department email').lean();
  const employeeIds = new Set(employees.map((e) => String(e._id)));

  const [allWindowAttendance, todayAttendance, pendingLeavesDocs] = await Promise.all([
    Attendance.find({ date: { $gte: startKey, $lte: endKey } })
      .populate('employee', 'name department')
      .lean(),
    Attendance.find({ date: today }).populate('employee', 'name department').lean(),
    Leave.find({ status: 'pending' }).populate('employee', 'name department').lean(),
  ]);

  const scopedAttendance = allWindowAttendance.filter((r: any) => {
    const empId = String(r.employee?._id || r.employee);
    return employeeIds.has(empId);
  });

  const scopedToday = todayAttendance.filter((r: any) => {
    const empId = String(r.employee?._id || r.employee);
    return employeeIds.has(empId);
  });

  const deptMap = new Map<
    string,
    { headcount: number; records: number; late: number; overtime: number; hoursSum: number; completedCount: number }
  >();

  const empMap = new Map<
    string,
    { name: string; department: string; records: number; late: number; overtime: number; missedCheckout: number }
  >();

  for (const emp of employees) {
    const id = String(emp._id);
    empMap.set(id, {
      name: emp.name,
      department: emp.department,
      records: 0,
      late: 0,
      overtime: 0,
      missedCheckout: 0,
    });
    const d = deptMap.get(emp.department) || {
      headcount: 0,
      records: 0,
      late: 0,
      overtime: 0,
      hoursSum: 0,
      completedCount: 0,
    };
    d.headcount += 1;
    deptMap.set(emp.department, d);
  }

  let totalOvertime = 0;
  let totalHoursSum = 0;
  let completedHoursCount = 0;
  let lateArrivalsCount = 0;
  let pendingRegularizationsCount = 0;

  for (const r of scopedAttendance as any[]) {
    const empId = String(r.employee?._id || r.employee);
    const empEntry = empMap.get(empId);
    const deptName = r.employee?.department || empEntry?.department || 'General';
    const d = deptMap.get(deptName) || {
      headcount: 0,
      records: 0,
      late: 0,
      overtime: 0,
      hoursSum: 0,
      completedCount: 0,
    };

    d.records += 1;
    if (r.isLate) {
      d.late += 1;
      lateArrivalsCount += 1;
    }
    if (r.overtimeHours) {
      d.overtime += r.overtimeHours;
      totalOvertime += r.overtimeHours;
    }
    if (r.checkOut && r.workingHours) {
      d.hoursSum += r.workingHours;
      d.completedCount += 1;
      totalHoursSum += r.workingHours;
      completedHoursCount += 1;
    }
    if (r.regularization?.status === 'pending') {
      pendingRegularizationsCount += 1;
    }

    deptMap.set(deptName, d);

    if (empEntry) {
      empEntry.records += 1;
      if (r.isLate) empEntry.late += 1;
      empEntry.overtime += r.overtimeHours || 0;
      if (!r.checkOut && r.date < today) empEntry.missedCheckout += 1;
    }
  }

  const departmentStats = Array.from(deptMap.entries()).map(([department, d]) => ({
    department,
    headcount: d.headcount,
    recordsLast14Days: d.records,
    lateCount: d.late,
    overtimeHours: Number(d.overtime.toFixed(1)),
    avgWorkingHours: d.completedCount > 0 ? Number((d.hoursSum / d.completedCount).toFixed(2)) : 0,
  }));

  const employeeHighlights = Array.from(empMap.values()).map((e) => ({
    name: e.name,
    department: e.department,
    recordsLast14Days: e.records,
    lateCount: e.late,
    overtimeHours: Number(e.overtime.toFixed(1)),
    missedCheckoutCount: e.missedCheckout,
  }));

  const pendingLeaves = (pendingLeavesDocs as any[])
    .filter((l) => employeeIds.has(String(l.employee?._id || l.employee)))
    .map((l) => ({
      employeeName: l.employee?.name || 'Employee',
      department: l.employee?.department || 'General',
      leaveType: l.leaveType,
      startDate: l.startDate,
      endDate: l.endDate,
      daysCount: l.daysCount,
      reason: l.reason,
    }));

  const checkedInToday = scopedToday.length;
  const completedToday = scopedToday.filter((r: any) => r.checkOut !== null).length;
  const lateToday = scopedToday.filter((r: any) => r.isLate).length;

  return {
    generatedAt: new Date().toISOString(),
    today,
    totalActiveEmployees: employees.length,
    checkedInToday,
    lateToday,
    completedToday,
    attendanceRateToday: employees.length > 0 ? Math.round((checkedInToday / employees.length) * 100) : 0,
    pendingLeavesCount: pendingLeaves.length,
    pendingRegularizationsCount,
    last14Days: {
      totalRecords: scopedAttendance.length,
      lateArrivalsCount,
      totalOvertimeHours: Number(totalOvertime.toFixed(1)),
      averageShiftHours:
        completedHoursCount > 0 ? Number((totalHoursSum / completedHoursCount).toFixed(2)) : 0,
    },
    departmentStats,
    employeeHighlights,
    pendingLeaves,
  };
}
