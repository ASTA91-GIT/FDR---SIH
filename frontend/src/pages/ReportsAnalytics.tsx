import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { apiRequest, downloadFile } from '../api';
import { AppShell } from '../components/AppShell';
import { ErrorBanner } from '../components/PageFeedback';
import { FDRRecord, Institution } from '../types';

interface ReportModule {
  key: string;
  title: string;
  value: string;
  subtitle: string;
}

interface ReportsResponse {
  modules: ReportModule[];
  bank_breakdown: Array<{ bank_name: string; count: number; total_formatted: string }>;
  records: FDRRecord[];
}

export const ReportsAnalytics: React.FC = () => {
  const [startDate, setStartDate] = useState('2021-01-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [institution, setInstitution] = useState('All Institutions');
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ institutions: Institution[] }>('/admin/overview/')
      .then((res) => setInstitutions(res.institutions || []))
      .catch(() => {});
  }, []);

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('start_date', startDate);
      if (endDate) params.set('end_date', endDate);
      if (institution !== 'All Institutions') params.set('institution', institution);
      const res = await apiRequest<ReportsResponse>(`/reports/summary/?${params.toString()}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load regulatory reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [startDate, endDate, institution]);

  const exportUrl = (fmt: 'csv' | 'pdf') => {
    const params = new URLSearchParams({ fmt });
    if (institution !== 'All Institutions') params.set('institution', institution);
    return `/reports/export/?${params.toString()}`;
  };

  return (
    <AppShell sectionLabel="Intelligence" pageLabel="Reports & Analytics" showSearch={false}>
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">Reports &amp; Analytics</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE WORKSPACE
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Database-backed regulatory reporting across institutions, banks, maturities, and verification performance.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => downloadFile(exportUrl('csv'), 'fdr360_regulatory_report.csv')}
              className="inline-flex items-center gap-1 px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => downloadFile(exportUrl('pdf'), 'fdr360_regulatory_report.pdf')}
              className="inline-flex items-center gap-1 px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md"
            >
              <FileText className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Report Filters */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-md flex flex-wrap items-center gap-gutter-md">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm font-mono"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm font-mono"
          />
          <select
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
          >
            <option>All Institutions</option>
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.short_name}>
                {inst.short_name}
              </option>
            ))}
          </select>
        </section>

        {/* 8 Report Modules */}
        {error && <ErrorBanner message={error} onRetry={() => loadReports()} />}

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {loading && !data
            ? Array.from({ length: 4 }).map((_, idx) => (
                <article
                  key={idx}
                  className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg space-y-2"
                >
                  <div className="h-4 w-28 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high skeleton animate-pulse" />
                  <div className="h-7 w-20 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high skeleton animate-pulse" />
                  <div className="h-3 w-36 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high skeleton animate-pulse" />
                </article>
              ))
            : (data?.modules || []).map((mod) => {
            const colorCls =
              mod.key === 'ocr'
                ? 'text-success'
                : mod.key === 'maturity'
                ? 'text-light-on-warning-container dark:text-dark-on-warning-container'
                : mod.key === 'discrepancy'
                ? 'text-error dark:text-dark-on-error-container'
                : '';
            return (
              <article
                key={mod.key}
                className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg"
              >
                <h2 className="font-title text-title-md">{mod.title}</h2>
                <p className={`font-mono text-headline-md mt-2 ${colorCls}`}>{mod.value}</p>
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {mod.subtitle}
                </p>
              </article>
            );
          })}
        </section>

        {/* Bank-wise Exposure Breakdown */}
        {data && data.bank_breakdown.length > 0 && (
          <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline font-title text-title-md">
              Bank-wise Deposit Exposure Breakdown
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-body-sm">
                <thead>
                  <tr className="border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    <th className="px-gutter-md py-gutter-md">Issuing Bank</th>
                    <th className="px-gutter-md py-gutter-md">FDR Count</th>
                    <th className="px-gutter-md py-gutter-md text-right">Total Corpus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline dark:divide-dark-outline">
                  {data.bank_breakdown.map((b) => (
                    <tr key={b.bank_name}>
                      <td className="px-gutter-md py-2.5 font-medium">{b.bank_name}</td>
                      <td className="px-gutter-md py-2.5 font-mono tabular-nums">{b.count}</td>
                      <td className="px-gutter-md py-2.5 font-mono tabular-nums text-right">
                        {b.total_formatted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </AppShell>
  );
};
