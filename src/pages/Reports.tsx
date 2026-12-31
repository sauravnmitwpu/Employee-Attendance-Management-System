import React, { useEffect, useState } from 'react';
import { Download, Sparkles, Loader2 } from 'lucide-react';
import { AiExecutiveReport, AttendanceRecord, User, api } from '../api.ts';
import { AttendanceTable } from '../components/AttendanceTable.tsx';

interface ReportsProps {
  currentUser: User;
}

export const Reports: React.FC<ReportsProps> = () => {
  const defaultEnd = new Date().toISOString().slice(0, 10);
  const defaultStart = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [department, setDepartment] = useState('all');
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  // AI Executive Report state
  const [execReport, setExecReport] = useState<AiExecutiveReport | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadReport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getReportRecords({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        department: department !== 'all' ? department : undefined,
      });
      setRecords(res.records);
    } catch (err: any) {
      setError(err.message || 'Failed to load attendance report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [startDate, endDate, department]);

  const handleDownloadCsv = async () => {
    setDownloading(true);
    setError('');
    try {
      await api.downloadAttendanceCsv({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        department: department !== 'all' ? department : undefined,
      });
    } catch (err: any) {
      setError(err.message || 'CSV export failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handleGenerateExecutiveSummary = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await api.generateExecutiveReport({ startDate, endDate, department });
      setExecReport(res.report);
    } catch (err: any) {
      setError(err.message || 'Failed to generate AI executive summary.');
    } finally {
      setGenerating(false);
    }
  };

  const totalHours = records.reduce((s, r) => s + (r.workingHours || 0), 0);
  const totalOvertime = records.reduce((s, r) => s + (r.overtimeHours || 0), 0);
  const lateCount = records.filter((r) => r.isLate).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#1C1F24]">
            Reports &amp; Briefings
          </h1>
          <p className="mt-1 text-sm text-[#5E646E]">
            Filter MongoDB attendance records, synthesize AI executive summaries, and export formula-safe CSV sheets.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleGenerateExecutiveSummary}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1F3A52] bg-[#FFFFFF] border border-[#E2DDD4] hover:bg-[#EFECE6] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>AI Executive Summary</span>
          </button>

          <button
            onClick={handleDownloadCsv}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
          >
            {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {error}
        </div>
      )}

      {/* Filter Row */}
      <div className="editorial-card p-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <label className="text-xs text-[#5E646E]">From</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-1.5 text-xs font-mono bg-[#F7F6F3] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-[#5E646E]">To</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-1.5 text-xs font-mono bg-[#F7F6F3] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
          />
        </div>
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="px-3 py-1.5 text-xs bg-[#F7F6F3] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
        >
          <option value="all">All departments</option>
          <option value="Engineering">Engineering</option>
          <option value="Design">Design</option>
          <option value="Analytics">Analytics</option>
          <option value="Operations">Operations</option>
          <option value="Finance">Finance</option>
        </select>

        <div className="ml-auto flex items-center gap-4 text-xs text-[#5E646E] font-mono tabular-nums">
          <span>{records.length} rows</span>
          <span aria-hidden="true">·</span>
          <span>{totalHours.toFixed(1)} hrs</span>
          <span aria-hidden="true">·</span>
          <span>{totalOvertime.toFixed(1)} OT</span>
          <span aria-hidden="true">·</span>
          <span>{lateCount} late</span>
        </div>
      </div>

      {/* AI Executive Briefing Document */}
      {execReport && (
        <section className="editorial-card p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E2DDD4]">
            <div>
              <p className="text-xs font-medium text-[#9A5B2F]">AI Executive Briefing</p>
              <h2 className="mt-1 font-serif-display text-2xl font-semibold text-[#1C1F24]">
                {execReport.title}
              </h2>
            </div>
            <p className="text-xs font-mono text-[#5E646E]">
              {execReport.period} · {execReport.department === 'all' ? 'All departments' : execReport.department}
            </p>
          </div>

          <p className="text-sm text-[#32373F] leading-relaxed max-w-3xl">{execReport.executiveSummary}</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-[#E2DDD4]">
            <div>
              <h4 className="text-xs font-semibold text-[#166534] mb-2">Key highlights</h4>
              <ul className="space-y-1.5 text-xs text-[#32373F] list-disc pl-4">
                {execReport.highlights.map((h, idx) => (
                  <li key={idx}>{h}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#B45309] mb-2">Risks &amp; anomalies</h4>
              <ul className="space-y-1.5 text-xs text-[#32373F] list-disc pl-4">
                {execReport.risks.map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#1F3A52] mb-2">Recommendations</h4>
              <ul className="space-y-1.5 text-xs text-[#32373F] list-disc pl-4">
                {execReport.recommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Report Data Table */}
      <section className="editorial-card px-5 py-2">
        {loading ? (
          <div className="py-12 flex items-center justify-center text-[#5E646E] gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Querying attendance report...</span>
          </div>
        ) : (
          <AttendanceTable records={records} showEmployee />
        )}
      </section>
    </div>
  );
};
