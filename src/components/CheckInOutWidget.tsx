import React, { useEffect, useState } from 'react';
import { Clock, LogIn, LogOut, CheckCircle2, Loader2 } from 'lucide-react';
import { AttendanceRecord } from '../api.ts';

interface CheckInOutWidgetProps {
  status: 'not_checked_in' | 'checked_in' | 'completed';
  record: AttendanceRecord | null;
  loading: boolean;
  onCheckIn: () => Promise<void>;
  onCheckOut: () => Promise<void>;
}

export const CheckInOutWidget: React.FC<CheckInOutWidgetProps> = ({
  status,
  record,
  loading,
  onCheckIn,
  onCheckOut,
}) => {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const elapsedHours = (() => {
    if (!record?.checkIn) return 0;
    const start = new Date(record.checkIn).getTime();
    const end = record.checkOut ? new Date(record.checkOut).getTime() : now.getTime();
    return Math.max(0, (end - start) / (1000 * 3600));
  })();

  const progressPct = Math.min(100, Math.round((elapsedHours / 8) * 100));

  const statusText =
    status === 'completed'
      ? 'Shift completed'
      : status === 'checked_in'
      ? 'Currently checked in'
      : 'Not checked in yet';

  const statusColor =
    status === 'completed'
      ? 'text-[#166534]'
      : status === 'checked_in'
      ? 'text-[#1F3A52]'
      : 'text-[#5E646E]';

  return (
    <section className="editorial-card p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-[#5E646E] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Server-Verified Time Clock</span>
            <span aria-hidden="true">·</span>
            <span className={statusColor}>{statusText}</span>
          </p>
          <p className="mt-2 font-mono text-4xl font-semibold tracking-tight text-[#1C1F24] tabular-nums">
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
          <p className="mt-1 text-xs text-[#5E646E]">
            {now.toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
            {record?.checkIn && (
              <>
                {' '}
                · In at{' '}
                <span className="font-mono text-[#1C1F24]">
                  {new Date(record.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            )}
            {record?.checkOut && (
              <>
                {' '}
                · Out at{' '}
                <span className="font-mono text-[#1C1F24]">
                  {new Date(record.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {status === 'not_checked_in' && (
            <button
              onClick={onCheckIn}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>Check In</span>
            </button>
          )}

          {status === 'checked_in' && (
            <button
              onClick={onCheckOut}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#9A5B2F] hover:bg-[#824B24] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
              <span>Check Out</span>
            </button>
          )}

          {status === 'completed' && (
            <div className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4" />
              <span>Day logged ({record?.workingHours?.toFixed(2) || elapsedHours.toFixed(2)} hrs)</span>
            </div>
          )}
        </div>
      </div>

      {/* Shift progress bar */}
      {record && (
        <div className="mt-5 pt-4 border-t border-[#E2DDD4]">
          <div className="flex items-center justify-between text-xs text-[#5E646E] mb-2">
            <span>Standard 8-hour shift progress</span>
            <span className="font-mono text-[#1C1F24] tabular-nums">
              {elapsedHours.toFixed(2)} / 8.00 hrs ({progressPct}%)
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-500 rounded-full"
              style={{
                width: `${progressPct}%`,
                backgroundColor: status === 'completed' ? '#166534' : '#1F3A52',
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
};
