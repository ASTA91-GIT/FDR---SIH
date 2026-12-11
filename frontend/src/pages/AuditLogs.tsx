import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest, downloadFile } from '../api';
import { AppShell } from '../components/AppShell';
import { ErrorBanner, TableSkeletonRows } from '../components/PageFeedback';
import { AuditLogEntry } from '../types';

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [q, setQ] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (dateFilter) params.set('date', dateFilter);
      const res = await apiRequest<{ results: AuditLogEntry[] }>(`/audit-logs/?${params.toString()}`);
      setLogs(res.results);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadLogs, 180);
    return () => clearTimeout(t);
  }, [q, dateFilter]);

  return (
    <AppShell
      sectionLabel="Administration"
      pageLabel="Audit Logs"
      sidebarFooterTop="Compliance Ledger"
      sidebarFooterBottom="IMMUTABLE TRAIL"
      showSearch={false}
    >
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">Audit Logs</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                IMMUTABLE LEDGER
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Tamper-evident record of every verification, state transition, and administrative action.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadFile('/audit-logs/?export=csv', 'fdr360_audit_logs.csv')}
            className="inline-flex items-center gap-1 px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md self-start"
          >
            <Download className="w-4 h-4" />
            <span>Export Compliance Log</span>
          </button>
        </div>

        {error && <ErrorBanner message={error} onRetry={() => loadLogs()} />}

        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
          <div className="p-gutter-md border-b border-light-outline dark:border-dark-outline flex flex-wrap gap-gutter-sm">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search Record ID, User, Action..."
              className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
            />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm font-mono"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="px-2.5 py-1 rounded border border-light-outline text-body-sm"
              >
                Clear Date
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead>
                <tr className="border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                  <th className="px-gutter-md py-gutter-md">Timestamp</th>
                  <th className="px-gutter-md py-gutter-md">User</th>
                  <th className="px-gutter-md py-gutter-md">Role</th>
                  <th className="px-gutter-md py-gutter-md">Institution</th>
                  <th className="px-gutter-md py-gutter-md">Action</th>
                  <th className="px-gutter-md py-gutter-md">Record ID</th>
                  <th className="px-gutter-md py-gutter-md">Previous State</th>
                  <th className="px-gutter-md py-gutter-md">New State</th>
                  <th className="px-gutter-md py-gutter-md">Session Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline dark:divide-dark-outline font-mono text-mono-sm">
                {loading && logs.length === 0 ? (
                  <TableSkeletonRows columns={9} rows={5} />
                ) : (
                  logs.map((row) => (
                    <tr key={row.id}>
                      <td className="px-gutter-md py-2.5 whitespace-nowrap">{row.timestamp_display}</td>
                      <td className="px-gutter-md py-2.5 font-body">{row.user_name}</td>
                      <td className="px-gutter-md py-2.5 font-body">{row.user_role}</td>
                      <td className="px-gutter-md py-2.5 font-body">{row.institution_name}</td>
                      <td className="px-gutter-md py-2.5 font-body">{row.action}</td>
                      <td className="px-gutter-md py-2.5 text-light-primary dark:text-dark-primary">
                        {row.record_id}
                      </td>
                      <td className="px-gutter-md py-2.5">{row.previous_state}</td>
                      <td className="px-gutter-md py-2.5 text-success">{row.new_state}</td>
                      <td className="px-gutter-md py-2.5">{row.session_ref}</td>
                    </tr>
                  ))
                )}
                {!loading && logs.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      No audit events match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </AppShell>
  );
};
