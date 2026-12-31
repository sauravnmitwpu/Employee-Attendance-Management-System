import React, { useEffect, useState } from 'react';
import { Sparkles, Loader2, ArrowRight, RefreshCw } from 'lucide-react';
import {
  User,
  DashboardMetrics,
  WeeklyTrendPoint,
  EmployeePersonalStats,
  AttendanceRecord,
  LeaveBalances,
  AiInsight,
  api,
} from '../api.ts';
import { DashboardCard } from '../components/DashboardCard.tsx';
import { CheckInOutWidget } from '../components/CheckInOutWidget.tsx';
import { AnnouncementsBar } from '../components/AnnouncementsBar.tsx';
import { NavTab } from '../components/Sidebar.tsx';
import { sound } from '../utils/audio.ts';

interface DashboardProps {
  user: User;
  onNavigate: (tab: NavTab) => void;
  onOpenProjectShowcase: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, onNavigate }) => {
  const isAdmin = user.role === 'admin';
  const [loading, setLoading] = useState(true);
  const [punchLoading, setPunchLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Admin state
  const [adminMetrics, setAdminMetrics] = useState<DashboardMetrics | null>(null);
  const [deptBreakdown, setDeptBreakdown] = useState<Record<string, { total: number; present: number }>>({});
  const [weeklyTrend, setWeeklyTrend] = useState<WeeklyTrendPoint[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [insight, setInsight] = useState<AiInsight | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState('');

  // Employee state
  const [empStats, setEmpStats] = useState<EmployeePersonalStats | null>(null);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [todayStatus, setTodayStatus] = useState<'not_checked_in' | 'checked_in' | 'completed'>('not_checked_in');
  const [balances, setBalances] = useState<LeaveBalances | null>(null);
  const [recentPersonalAtt, setRecentPersonalAtt] = useState<AttendanceRecord[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const [dash, latestAi] = await Promise.all([
          api.getDashboardStats(),
          api.getLatestAiInsight().catch(() => ({ insight: null })),
        ]);
        setAdminMetrics(dash.metrics);
        setDeptBreakdown(dash.departmentBreakdown || {});
        setWeeklyTrend(dash.weeklyTrend || []);
        setRecentActivity(dash.recentActivity || []);
        setInsight(latestAi.insight);
      } else {
        const [empDash, statusRes, balRes] = await Promise.all([
          api.getEmployeeDashboardStats(),
          api.getTodayStatus(),
          api.getLeaveBalances(),
        ]);
        setEmpStats(empDash.metrics);
        setRecentPersonalAtt(empDash.recentAttendance || []);
        setTodayRecord(statusRes.record);
        setTodayStatus(statusRes.status);
        setBalances(balRes.balances);
      }
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Failed to load dashboard data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user._id, user.role]);

  const handleCheckIn = async () => {
    setPunchLoading(true);
    setToast(null);
    try {
      const res = await api.checkIn();
      sound.playCheckInChime();
      setToast({ type: 'ok', text: res.message });
      await loadData();
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Check-in failed.' });
    } finally {
      setPunchLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setPunchLoading(true);
    setToast(null);
    try {
      const res = await api.checkOut();
      sound.playCheckOutChime();
      setToast({ type: 'ok', text: res.message });
      await loadData();
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Check-out failed.' });
    } finally {
      setPunchLoading(false);
    }
  };

  const handleGenerateInsights = async () => {
    setInsightLoading(true);
    setInsightError('');
    try {
      const res = await api.generateAiInsight();
      setInsight(res.insight);
    } catch (err: any) {
      setInsightError(err.message || 'Could not generate AI briefing.');
    } finally {
      setInsightLoading(false);
    }
  };

  const firstName = user.name.replace(/^Dr\.\s+/i, '').split(' ')[0];

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-[#EFECE6] rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg" />
          ))}
        </div>
        <div className="h-56 bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg" />
      </div>
    );
  }

  const maxTrend = Math.max(1, ...weeklyTrend.map((d) => d.present));

  return (
    <div className="space-y-7">
      {/* Editorial Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-[#5E646E]">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
            {' · '}
            {user.department}
          </p>
          <h1 className="mt-1 font-serif-display text-3xl font-semibold text-[#1C1F24]">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {firstName}
          </h1>
        </div>
        {isAdmin && (
          <button
            onClick={() => onNavigate('copilot')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open AI Copilot</span>
          </button>
        )}
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between px-4 py-3 text-xs rounded-md border ${
            toast.type === 'ok'
              ? 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]'
              : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="font-semibold ml-4">
            Dismiss
          </button>
        </div>
      )}

      {isAdmin && adminMetrics ? (
        <>
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard
              title="Active employees"
              value={adminMetrics.totalActiveEmployees}
              subtitle="Across active departments"
              onClick={() => onNavigate('employees')}
            />
            <DashboardCard
              title="Checked in today"
              value={adminMetrics.checkedInToday}
              subtitle={`${adminMetrics.attendanceRate}% daily attendance rate`}
              tone="primary"
              onClick={() => onNavigate('attendance')}
            />
            <DashboardCard
              title="Completed shifts"
              value={adminMetrics.completedToday}
              subtitle={`${adminMetrics.currentlyWorking} currently working`}
              tone="success"
              onClick={() => onNavigate('attendance')}
            />
            <DashboardCard
              title="Pending approvals"
              value={adminMetrics.pendingLeavesCount + (adminMetrics.pendingRegularizationsCount || 0)}
              subtitle={`${adminMetrics.pendingLeavesCount} leaves · ${adminMetrics.pendingRegularizationsCount || 0} adjustments`}
              tone={adminMetrics.pendingLeavesCount > 0 ? 'warning' : 'default'}
              onClick={() => onNavigate('leaves')}
            />
          </div>

          {/* AI Attendance Anomaly & Insights Briefing */}
          <section className="editorial-card p-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-[#E2DDD4]">
              <div>
                <p className="text-xs font-medium text-[#9A5B2F] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Attendance Briefing</span>
                  {insight && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#5E646E] font-mono">
                        {new Date(insight.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </>
                  )}
                </p>
                <h2 className="mt-1 font-serif-display text-xl font-semibold text-[#1C1F24]">
                  {insight ? insight.headline : 'Generate your 14-day anomaly briefing'}
                </h2>
              </div>

              <button
                onClick={handleGenerateInsights}
                disabled={insightLoading}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1F3A52] border border-[#E2DDD4] bg-[#F7F6F3] hover:bg-[#EFECE6] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {insightLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{insight ? 'Refresh Briefing' : 'Generate Briefing'}</span>
              </button>
            </div>

            {insightError && (
              <p className="mt-4 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3.5 py-2.5">
                {insightError}
              </p>
            )}

            {insightLoading ? (
              <div className="mt-5 space-y-3 animate-pulse">
                <div className="h-4 w-3/4 bg-[#EFECE6] rounded" />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div className="h-24 bg-[#F7F6F3] rounded-md" />
                  <div className="h-24 bg-[#F7F6F3] rounded-md" />
                  <div className="h-24 bg-[#F7F6F3] rounded-md" />
                </div>
              </div>
            ) : insight ? (
              <div className="mt-4 space-y-5">
                <p className="text-sm text-[#32373F] leading-relaxed max-w-3xl">{insight.summary}</p>

                {insight.findings.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {insight.findings.slice(0, 3).map((f, idx) => {
                      const sevColor =
                        f.severity === 'critical'
                          ? 'text-[#991B1B]'
                          : f.severity === 'warning'
                          ? 'text-[#B45309]'
                          : 'text-[#1F3A52]';
                      return (
                        <div key={idx} className="bg-[#F7F6F3] border border-[#E2DDD4] rounded-md p-4">
                          <div className="flex items-center gap-1.5 text-xs text-[#5E646E]">
                            <span className={`font-semibold capitalize ${sevColor}`}>{f.severity}</span>
                            <span aria-hidden="true">·</span>
                            <span>{f.department}</span>
                          </div>
                          <p className="mt-1.5 text-sm font-semibold text-[#1C1F24]">{f.title}</p>
                          <p className="mt-1 text-xs text-[#4B515A] leading-relaxed">{f.detail}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {insight.recommendedActions.length > 0 && (
                  <div className="pt-4 border-t border-[#E2DDD4]">
                    <p className="text-xs font-medium text-[#5E646E] mb-2">Recommended follow-ups</p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-[#32373F]">
                      {insight.recommendedActions.map((act, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono text-[#9A5B2F]">{idx + 1}.</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[#5E646E]">
                Click <strong>Generate Briefing</strong> to scan the last 14 days of MongoDB attendance records for late check-in clusters, sustained overtime, missed check-outs, and pending leave bottlenecks.
              </p>
            )}
          </section>

          {/* 2-Column Editorial Chart & Department Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-7 editorial-card p-6 flex flex-col">
              <div className="flex items-center justify-between pb-4 border-b border-[#E2DDD4]">
                <div>
                  <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
                    7-Day Attendance Rhythm
                  </h3>
                  <p className="text-xs text-[#5E646E] mt-0.5">Daily check-ins vs. late arrivals</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#5E646E]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#1F3A52]" /> On time
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#9A5B2F]" /> Late
                  </span>
                </div>
              </div>

              <div className="flex-1 flex items-end justify-between gap-3 pt-8 min-h-[190px]">
                {weeklyTrend.map((day) => {
                  const onTime = Math.max(0, day.present - day.late);
                  const totalPct = Math.round((day.present / maxTrend) * 100);
                  const latePct = day.present > 0 ? Math.round((day.late / day.present) * 100) : 0;
                  return (
                    <div key={day.date} className="flex-1 flex flex-col items-center gap-2">
                      <span className="font-mono text-xs text-[#1C1F24] tabular-nums">{day.present}</span>
                      <div className="w-full max-w-[44px] h-32 bg-[#F7F6F3] rounded-sm flex flex-col justify-end overflow-hidden border border-[#E2DDD4]">
                        {day.present > 0 && (
                          <div className="w-full flex flex-col justify-end" style={{ height: `${totalPct}%` }}>
                            {day.late > 0 && (
                              <div
                                className="w-full bg-[#9A5B2F]"
                                style={{ height: `${latePct}%` }}
                                title={`${day.late} late`}
                              />
                            )}
                            {onTime > 0 && (
                              <div
                                className="w-full bg-[#1F3A52] flex-1"
                                title={`${onTime} on time`}
                              />
                            )}
                          </div>
                        )}
                      </div>
                      <span className="text-xs text-[#5E646E]">{day.label}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 editorial-card p-6 flex flex-col">
              <div className="flex items-center justify-between pb-4 border-b border-[#E2DDD4]">
                <div>
                  <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
                    Department Presence
                  </h3>
                  <p className="text-xs text-[#5E646E] mt-0.5">Today’s checked-in staff ratio</p>
                </div>
                <button
                  onClick={() => onNavigate('reports')}
                  className="text-xs font-medium text-[#1F3A52] hover:underline inline-flex items-center gap-1"
                >
                  <span>Reports</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="mt-4 space-y-4 flex-1">
                {Object.entries(deptBreakdown).map(([dept, stats]) => {
                  const pct = stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0;
                  return (
                    <div key={dept}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-[#1C1F24]">{dept}</span>
                        <span className="font-mono text-[#5E646E] tabular-nums">
                          {stats.present}/{stats.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1F3A52] rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 pt-4 border-t border-[#E2DDD4]">
                <p className="text-xs font-medium text-[#5E646E] mb-2">Recent activity</p>
                <div className="space-y-2">
                  {recentActivity.slice(0, 4).map((act) => (
                    <div key={act.id + act.type} className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-[#32373F] truncate">{act.title}</span>
                      <span className="font-mono text-[#8A8F98] whitespace-nowrap shrink-0">
                        {new Date(act.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </>
      ) : (
        /* Employee Overview */
        <>
          <CheckInOutWidget
            status={todayStatus}
            record={todayRecord}
            loading={punchLoading}
            onCheckIn={handleCheckIn}
            onCheckOut={handleCheckOut}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard
              title="Days present (month)"
              value={empStats?.daysPresentThisMonth ?? 0}
              subtitle="Recorded check-ins this month"
              tone="primary"
              onClick={() => onNavigate('attendance')}
            />
            <DashboardCard
              title="Hours logged (month)"
              value={(empStats?.totalHoursThisMonth ?? 0).toFixed(1)}
              subtitle={`${empStats?.totalOvertimeThisMonth ?? 0} hrs overtime`}
            />
            <DashboardCard
              title="Annual leave left"
              value={balances?.annual.remaining ?? 0}
              subtitle={`of ${balances?.annual.total ?? 18} days allocated`}
              tone="success"
              onClick={() => onNavigate('leaves')}
            />
            <DashboardCard
              title="Pending requests"
              value={empStats?.pendingLeaves ?? 0}
              subtitle={`${empStats?.approvedLeaves ?? 0} approved this cycle`}
              tone={(empStats?.pendingLeaves ?? 0) > 0 ? 'warning' : 'default'}
              onClick={() => onNavigate('leaves')}
            />
          </div>

          <section className="editorial-card p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2DDD4]">
              <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
                Recent Shifts
              </h3>
              <button
                onClick={() => onNavigate('attendance')}
                className="text-xs font-medium text-[#1F3A52] hover:underline inline-flex items-center gap-1"
              >
                <span>Full ledger</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="divide-y divide-[#E2DDD4]">
              {recentPersonalAtt.length === 0 ? (
                <p className="py-6 text-sm text-[#5E646E] text-center">No recent attendance records yet.</p>
              ) : (
                recentPersonalAtt.map((rec) => (
                  <div key={rec._id} className="py-3 flex items-center justify-between text-xs gap-4">
                    <span className="font-mono text-[#1C1F24] tabular-nums">{rec.date}</span>
                    <span className="font-mono text-[#5E646E] tabular-nums">
                      {new Date(rec.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {' — '}
                      {rec.checkOut
                        ? new Date(rec.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : 'Active'}
                    </span>
                    <span className="font-mono text-[#1C1F24] font-medium tabular-nums">
                      {rec.workingHours ? `${rec.workingHours.toFixed(2)} hrs` : '—'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      )}

      {/* Notices & Smart Policy Drafter */}
      <AnnouncementsBar currentUser={user} />
    </div>
  );
};
