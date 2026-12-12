import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { ErrorBanner, TableSkeletonRows } from '../components/PageFeedback';
import { StatusBadge } from '../components/StatusBadge';
import { FDRRecord, Institution } from '../types';

interface CalendarEvent {
  date: string;
  day: number;
  month: number;
  year: number;
  fdr_number: string;
  institution: string;
  expired: boolean;
}

interface MaturityResponse {
  buckets: {
    expired: number;
    within_30: number;
    within_60: number;
    within_90: number;
    longer_term: number;
  };
  obligations: FDRRecord[];
  calendar_events: CalendarEvent[];
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const MaturityMonitoring: React.FC = () => {
  const [data, setData] = useState<MaturityResponse | null>(null);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [institution, setInstitution] = useState('All Institutions');
  const [bucket, setBucket] = useState('');
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11); // 0-indexed: 11 = December 2026
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (institution !== 'All Institutions') params.set('institution', institution);
      if (bucket) params.set('bucket', bucket);
      const res = await apiRequest<MaturityResponse>(`/maturity/summary/?${params.toString()}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load maturity schedule.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiRequest<{ institutions: Institution[] }>('/admin/overview/')
      .then((res) => setInstitutions(res.institutions || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadData();
  }, [institution, bucket]);

  const firstDayWeekday = (new Date(calYear, calMonth, 1).getDay() + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  const monthEvents = (data?.calendar_events || []).filter(
    (ev) => ev.year === calYear && ev.month === calMonth + 1
  );

  const shiftMonth = (delta: number) => {
    setSelectedDay(null);
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const displayedObligations = selectedDay
    ? (data?.obligations || []).filter((o) => {
        const parts = o.issue_date_display ? o.maturity_date.split('-') : [];
        return (
          Number(parts[0]) === calYear &&
          Number(parts[1]) === calMonth + 1 &&
          Number(parts[2]) === selectedDay
        );
      })
    : data?.obligations || [];

  return (
    <AppShell sectionLabel="Operations" pageLabel="Maturity Monitoring" showSearch={false}>
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">Maturity Monitoring</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE WORKSPACE
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Track expired FDRs and upcoming 30, 60, and 90-day renewal obligations across institutions.
            </p>
          </div>
          {bucket && (
            <button
              type="button"
              onClick={() => setBucket('')}
              className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md self-start"
            >
              Clear Bucket Filter
            </button>
          )}
        </div>

        {/* 5 Maturity Buckets */}
        {error && <ErrorBanner message={error} onRetry={() => loadData()} />}

        <section className="grid grid-cols-2 md:grid-cols-5 gap-gutter-md">
          {[
            { key: 'expired', label: 'Expired FDRs', val: data?.buckets.expired ?? 0, border: 'border-error/50', text: 'text-error dark:text-dark-on-error-container' },
            { key: 'within_30', label: 'Within 30 Days', val: data?.buckets.within_30 ?? 0, border: 'border-warm-yellow/50', text: 'text-light-on-warning-container dark:text-dark-on-warning-container' },
            { key: 'within_60', label: 'Within 60 Days', val: data?.buckets.within_60 ?? 0, border: 'border-light-outline dark:border-dark-outline', text: '' },
            { key: 'within_90', label: 'Within 90 Days', val: data?.buckets.within_90 ?? 0, border: 'border-light-outline dark:border-dark-outline', text: '' },
            { key: 'longer_term', label: 'Longer-Term (>90d)', val: data?.buckets.longer_term ?? 0, border: 'border-light-outline dark:border-dark-outline', text: '' },
          ].map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => setBucket((prev) => (prev === b.key ? '' : b.key))}
              className={`text-left bg-light-surface-container dark:bg-dark-surface-container border rounded-md p-gutter-md transition-colors ${
                bucket === b.key ? 'ring-2 ring-light-secondary border-light-secondary' : b.border
              }`}
            >
              <span className={`text-label-sm ${b.text || 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>
                {b.label}
              </span>
              <p className={`font-headline text-headline-lg tabular-nums mt-1 ${b.text}`}>{b.val}</p>
            </button>
          ))}
        </section>

        {/* Calendar View + Obligations Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-4 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <div className="flex items-center justify-between mb-gutter-md">
              <h2 className="font-title text-title-md">
                {MONTH_NAMES[calMonth]} {calYear}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="p-1 rounded border border-light-outline dark:border-dark-outline"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="p-1 rounded border border-light-outline dark:border-dark-outline"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-body-sm font-mono">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
                <span key={idx} className="text-light-on-surface-variant py-1">
                  {d}
                </span>
              ))}
              {Array.from({ length: firstDayWeekday }).map((_, i) => (
                <span key={`empty-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                const dayEvents = monthEvents.filter((ev) => ev.day === day);
                const hasExpired = dayEvents.some((ev) => ev.expired);
                const isTodayDemo = calYear === 2026 && calMonth === 11 && day === 11;
                const isSel = selectedDay === day;

                let cls = 'py-1 rounded cursor-pointer hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high';
                if (isSel) {
                  cls = 'py-1 rounded cursor-pointer bg-light-secondary text-light-on-secondary font-semibold';
                } else if (dayEvents.length > 0 && hasExpired) {
                  cls = 'py-1 rounded cursor-pointer bg-light-error-container text-light-on-error-container font-semibold';
                } else if (dayEvents.length > 0) {
                  cls = 'py-1 rounded cursor-pointer bg-light-warning-container text-light-on-warning-container font-semibold';
                } else if (isTodayDemo) {
                  cls = 'py-1 rounded cursor-pointer bg-light-primary text-light-on-primary';
                }

                return (
                  <button
                    key={day}
                    type="button"
                    title={dayEvents.map((e) => `${e.fdr_number} (${e.institution})`).join(', ')}
                    onClick={() => setSelectedDay((prev) => (prev === day ? null : day))}
                    className={cls}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            {monthEvents.length > 0 && (
              <div className="mt-gutter-md pt-gutter-sm border-t border-light-outline dark:border-dark-outline text-body-sm flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                  Events This Month
                </span>
                {monthEvents.map((ev, i) => (
                  <p key={i} className="font-mono text-mono-sm">
                    {String(ev.day).padStart(2, '0')}/{String(ev.month).padStart(2, '0')} — {ev.fdr_number}
                  </p>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-8 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
            <div className="p-gutter-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md">
                Upcoming Obligations {selectedDay ? `(${selectedDay}/${calMonth + 1}/${calYear})` : ''}
              </h2>
              <select
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="px-gutter-md py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
              >
                <option>All Institutions</option>
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.short_name}>
                    {inst.short_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-body-sm">
                <thead>
                  <tr className="border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    <th className="px-gutter-md py-gutter-md">FDR Number</th>
                    <th className="px-gutter-md py-gutter-md">Institution</th>
                    <th className="px-gutter-md py-gutter-md">Amount</th>
                    <th className="px-gutter-md py-gutter-md">Maturity</th>
                    <th className="px-gutter-md py-gutter-md">Escalation Status</th>
                    <th className="px-gutter-md py-gutter-md text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline dark:divide-dark-outline">
                  {loading && !data ? (
                    <TableSkeletonRows columns={6} rows={4} />
                  ) : (
                    displayedObligations.map((ob) => {
                      const expired = ob.remaining_days !== null && ob.remaining_days < 0;
                      return (
                        <tr key={ob.id}>
                          <td className="px-gutter-md py-2.5 font-mono text-light-primary dark:text-dark-primary">
                            {ob.fdr_number}
                          </td>
                          <td className="px-gutter-md py-2.5">{ob.institution_short}</td>
                          <td className="px-gutter-md py-2.5 font-mono tabular-nums">{ob.amount_formatted}</td>
                          <td
                            className={`px-gutter-md py-2.5 font-mono ${
                              expired
                                ? 'text-error dark:text-dark-on-error-container'
                                : 'text-light-on-warning-container dark:text-dark-on-warning-container'
                            }`}
                          >
                            {ob.maturity_date_display} (
                            {expired ? 'Expired' : `${ob.remaining_days}d`})
                          </td>
                          <td className="px-gutter-md py-2.5">
                            <StatusBadge
                              label={expired ? 'Escalated to RO' : 'Notice Sent'}
                              variant={expired ? 'error' : 'warning'}
                            />
                          </td>
                          <td className="px-gutter-md py-2.5 text-right">
                            <Link
                              to="/renewals"
                              className="text-light-secondary dark:text-dark-secondary hover:underline"
                            >
                              {expired ? 'Replace FDR' : 'Initiate Renewal'}
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                  {!loading && displayedObligations.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-gutter-lg py-gutter-xl text-center text-light-on-surface-variant">
                        No obligations match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </AppShell>
  );
};
