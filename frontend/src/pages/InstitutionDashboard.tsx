import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import { apiRequest, downloadFile } from '../api';
import { AppShell } from '../components/AppShell';
import { ErrorBanner, TableSkeletonRows } from '../components/PageFeedback';
import { StatusBadge } from '../components/StatusBadge';
import { FDRRecord } from '../types';

interface DashboardSummary {
  kpis: {
    total_fdrs: number;
    total_deposited_short: string;
    total_deposited_full: string;
    verified_fdrs: number;
    pending_scrutiny: number;
    upcoming_maturities: number;
    open_discrepancies: number;
  };
  status_distribution: Array<{ label: string; count: number; pct: number; color: string }>;
  maturity_timeline: Array<{ label: string; count: number; color: string }>;
  deposit_series: Array<{ year: string; amount: number; label: string }>;
  recent_fdrs: FDRRecord[];
  pagination: { page: number; page_size: number; total: number; total_pages: number };
}

export const InstitutionDashboard: React.FC = () => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async (q = search, st = statusFilter, p = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (st !== 'All Statuses') params.set('status', st);
      params.set('page', String(p));
      params.set('page_size', '6');
      const res = await apiRequest<DashboardSummary>(`/dashboard/summary/?${params.toString()}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load dashboard summary.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [page, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      loadDashboard(search, statusFilter, 1);
    }, 220);
    return () => clearTimeout(t);
  }, [search]);

  const maxMaturity = Math.max(...(data?.maturity_timeline.map((m) => m.count) || [1]), 1);
  const maxDeposit = Math.max(...(data?.deposit_series.map((d) => d.amount) || [1]), 1);

  const getRowAction = (fdr: FDRRecord) => {
    if (fdr.verification_status === 'DISCREPANCY_FLAGGED') {
      return { to: '/discrepancies', label: 'Resolve' };
    }
    if (fdr.admin_status === 'RENEWAL_DUE') {
      return { to: '/maturity', label: 'Renew' };
    }
    if (
      fdr.verification_status === 'REQUIRES_VERIFICATION' ||
      fdr.verification_status === 'MACHINE_EXTRACTED'
    ) {
      return { to: `/ocr-verification?fdr=${fdr.id}`, label: 'OCR Review' };
    }
    return { to: `/fdr-repository?fdr=${fdr.id}`, label: 'Inspect' };
  };

  return (
    <AppShell sectionLabel="Overview" pageLabel="Institution Dashboard">
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-xl">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Institution Overview
              </h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE WORKSPACE
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Monitor your submitted FDRs, verification status and upcoming obligations.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <Link
              to="/submit-fdr"
              className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Submit New FDR</span>
            </Link>
          </div>
        </div>

        {/* 6 Summary Metrics */}
        {error && <ErrorBanner message={error} onRetry={() => loadDashboard()} />}

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-gutter-md" aria-label="Summary metrics">
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Total FDRs</span>
            <span className="font-headline text-headline-lg tabular-nums">{data?.kpis.total_fdrs ?? '—'}</span>
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Active portfolio</span>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Total Deposited</span>
            <span className="font-headline text-headline-lg tabular-nums">{data?.kpis.total_deposited_short ?? '—'}</span>
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {data ? `${data.kpis.total_deposited_full} INR` : ''}
            </span>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Verified FDRs</span>
            <span className="font-headline text-headline-lg text-success tabular-nums">{data?.kpis.verified_fdrs ?? '—'}</span>
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Officer reviewed</span>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Pending Scrutiny</span>
            <span className="font-headline text-headline-lg text-light-on-warning-container dark:text-dark-on-warning-container tabular-nums">
              {data?.kpis.pending_scrutiny ?? '—'}
            </span>
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">In AICTE queue</span>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Upcoming Maturities</span>
            <span className="font-headline text-headline-lg text-light-on-warning-container dark:text-dark-on-warning-container tabular-nums">
              {data?.kpis.upcoming_maturities ?? '—'}
            </span>
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Within 60 days</span>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Open Discrepancies</span>
            <span className="font-headline text-headline-lg text-error dark:text-dark-on-error-container tabular-nums">
              {data?.kpis.open_discrepancies ?? '—'}
            </span>
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Action required</span>
          </article>
        </section>

        {/* 3 Visualizations */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
          {/* FDR Status Distribution */}
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md">FDR Status Distribution</h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                n = {data?.kpis.total_fdrs ?? 0}
              </span>
            </div>
            <div className="flex flex-col gap-gutter-md pt-gutter-xs">
              {(data?.status_distribution || []).map((row) => (
                <div key={row.label} className="group cursor-default">
                  <div className="flex justify-between text-body-sm mb-1">
                    <span>{row.label}</span>
                    <span className="font-mono tabular-nums">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-200 ${
                        row.color === 'success'
                          ? 'bg-success'
                          : row.color === 'warm-yellow'
                          ? 'bg-warm-yellow'
                          : 'bg-error'
                      }`}
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          {/* Maturity Timeline */}
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md">Maturity Timeline</h2>
              <Link to="/maturity" className="text-label-md text-light-secondary dark:text-dark-secondary hover:underline">
                View Schedule
              </Link>
            </div>
            <div className="grid grid-cols-4 gap-gutter-sm items-end h-32 pt-gutter-md">
              {(data?.maturity_timeline || []).map((m) => {
                const pct = Math.max(Math.round((m.count / maxMaturity) * 100), m.count > 0 ? 18 : 6);
                const barCls =
                  m.color === 'error'
                    ? 'bg-error'
                    : m.color === 'warm-yellow'
                    ? 'bg-warm-yellow'
                    : m.color === 'coral-red'
                    ? 'bg-coral-red'
                    : 'bg-light-primary dark:bg-dark-primary';
                return (
                  <div key={m.label} className="flex flex-col items-center gap-gutter-xs h-full justify-end">
                    <span className="font-mono text-mono-sm tabular-nums">{m.count}</span>
                    <div
                      className={`w-full ${barCls} rounded-t transition-[height] duration-200`}
                      style={{ height: `${pct}%` }}
                      title={`${m.label}: ${m.count} FDRs`}
                    />
                    <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {m.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Deposit Amount Over Time */}
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md">Deposit Amount Over Time</h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                FY 2023–26
              </span>
            </div>
            <div className="grid grid-cols-4 gap-gutter-sm items-end h-32 pt-gutter-md">
              {(data?.deposit_series || []).map((d, idx, arr) => {
                const pct = Math.max(Math.round((d.amount / maxDeposit) * 100), 12);
                const isLatest = idx === arr.length - 1;
                return (
                  <div key={d.year} className="flex flex-col items-center gap-gutter-xs h-full justify-end">
                    <span className="font-mono text-mono-sm tabular-nums">{d.label}</span>
                    <div
                      className={`w-full rounded-t transition-[height] duration-200 ${
                        isLatest
                          ? 'bg-light-primary dark:bg-dark-primary'
                          : idx === arr.length - 2
                          ? 'bg-light-secondary/30 border border-light-secondary/50'
                          : 'bg-light-primary-container dark:bg-dark-primary-container border border-light-primary/30'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                    <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {d.year}
                    </span>
                  </div>
                );
              })}
            </div>
          </article>
        </section>

        {/* Recent FDR Submissions Table */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
          <div className="p-gutter-lg border-b border-light-outline dark:border-dark-outline flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-title text-title-lg">Recent FDR Submissions</h2>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Hover any row to access quick verification or scrutiny actions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by FDR # or bank..."
                className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
              />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
              >
                <option>All Statuses</option>
                <option>Officer Reviewed</option>
                <option>Pending Scrutiny</option>
                <option>Discrepancy Flagged</option>
              </select>
              <button
                type="button"
                onClick={() => downloadFile('/reports/export/?fmt=csv', 'fdr360_portfolio.csv')}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <th className="px-gutter-lg py-gutter-md">FDR Number</th>
                  <th className="px-gutter-lg py-gutter-md">Bank</th>
                  <th className="px-gutter-lg py-gutter-md">Amount</th>
                  <th className="px-gutter-lg py-gutter-md">Issue Date</th>
                  <th className="px-gutter-lg py-gutter-md">Maturity Date</th>
                  <th className="px-gutter-lg py-gutter-md">Verification Status</th>
                  <th className="px-gutter-lg py-gutter-md">Administrative Status</th>
                  <th className="px-gutter-lg py-gutter-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline dark:divide-dark-outline text-body-md">
                {loading && !data ? (
                  <TableSkeletonRows columns={8} rows={4} />
                ) : (
                  (data?.recent_fdrs || []).map((fdr) => {
                    const act = getRowAction(fdr);
                    return (
                      <tr
                        key={fdr.id}
                        className="group hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
                      >
                        <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-light-primary dark:text-dark-primary">
                          {fdr.fdr_number}
                        </td>
                        <td className="px-gutter-lg py-gutter-md">{fdr.bank_name}</td>
                        <td className="px-gutter-lg py-gutter-md font-mono tabular-nums">
                          {fdr.amount_formatted}
                        </td>
                        <td className="px-gutter-lg py-gutter-md font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {fdr.issue_date_display}
                        </td>
                        <td className="px-gutter-lg py-gutter-md font-mono tabular-nums">
                          {fdr.maturity_date_display}
                        </td>
                        <td className="px-gutter-lg py-gutter-md">
                          <StatusBadge
                            label={fdr.verification_status_display}
                            variant={undefined}
                          />
                        </td>
                        <td className="px-gutter-lg py-gutter-md">
                          <span
                            className={`text-body-sm ${
                              fdr.remaining_days !== null && fdr.remaining_days <= 30
                                ? 'text-light-on-warning-container dark:text-dark-on-warning-container font-medium'
                                : ''
                            }`}
                          >
                            {fdr.remaining_days !== null && fdr.remaining_days >= 0 && fdr.remaining_days <= 30
                              ? `Maturing in ${fdr.remaining_days}d`
                              : fdr.admin_status_display}
                          </span>
                        </td>
                        <td className="px-gutter-lg py-gutter-md text-right">
                          <Link
                            to={act.to}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline dark:border-dark-outline text-label-md hover:bg-light-primary-container dark:hover:bg-dark-primary-container"
                          >
                            {act.label}
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
                {!loading && (data?.recent_fdrs || []).length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-gutter-lg py-gutter-xl text-center text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      No FDR submissions match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="px-gutter-lg py-gutter-md border-t border-light-outline dark:border-dark-outline flex items-center justify-between text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>
              Showing {data?.recent_fdrs.length ?? 0} of {data?.pagination.total ?? 0} records
            </span>
            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                className="px-2.5 py-1 rounded border border-light-outline dark:border-dark-outline disabled:opacity-40"
              >
                Previous
              </button>
              {Array.from({ length: data?.pagination.total_pages || 1 }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`px-2.5 py-1 rounded ${
                    p === page
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'border border-light-outline dark:border-dark-outline'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                disabled={!data || page >= data.pagination.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 rounded border border-light-outline dark:border-dark-outline disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </main>
    </AppShell>
  );
};
