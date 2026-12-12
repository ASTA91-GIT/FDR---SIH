import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Plus, X } from 'lucide-react';
import { apiRequest, downloadFile } from '../api';
import { AppShell } from '../components/AppShell';
import { ErrorBanner, TableSkeletonRows } from '../components/PageFeedback';
import { StatusBadge } from '../components/StatusBadge';
import { FDRRecord, Institution } from '../types';

export const FDRRepository: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [records, setRecords] = useState<FDRRecord[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [selected, setSelected] = useState<FDRRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [institution, setInstitution] = useState('All Institutions');
  const [bank, setBank] = useState('All Banks');
  const [maturity, setMaturity] = useState('Maturity: All');
  const [verification, setVerification] = useState('Verification: All');
  const [adminStatus, setAdminStatus] = useState('Admin Status: All');
  const [issueDate, setIssueDate] = useState('');
  const [amountBand, setAmountBand] = useState('Amount: Any');

  const fetchRecords = async () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (institution !== 'All Institutions') params.set('institution', institution);
    if (bank !== 'All Banks') params.set('bank', bank);
    if (maturity !== 'Maturity: All') params.set('maturity', maturity);
    if (verification !== 'Verification: All') params.set('verification', verification);
    if (adminStatus !== 'Admin Status: All') params.set('admin_status', adminStatus);
    if (issueDate) params.set('issue_date', issueDate);
    if (amountBand !== 'Amount: Any') params.set('amount_band', amountBand);

    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ results: FDRRecord[] }>(`/fdrs/?${params.toString()}`);
      setRecords(res.results);

      const fdrParam = searchParams.get('fdr');
      if (fdrParam) {
        const match = res.results.find((r) => String(r.id) === fdrParam);
        if (match) setSelected(match);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load FDR records.');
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
    const urlQ = searchParams.get('q');
    if (urlQ !== null) setQ(urlQ);
  }, [searchParams]);

  useEffect(() => {
    const t = setTimeout(fetchRecords, 180);
    return () => clearTimeout(t);
  }, [q, institution, bank, maturity, verification, adminStatus, issueDate, amountBand]);

  return (
    <AppShell sectionLabel="FDR Management" pageLabel="FDR Repository">
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">FDR Repository</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE WORKSPACE
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Complete registry of submitted Fixed Deposit Receipts. Click any record to inspect details.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => downloadFile('/reports/export/?fmt=csv', 'fdr360_repository.csv')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-label-md"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export Repository</span>
            </button>
            <Link
              to="/submit-fdr"
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-lg"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Submit New FDR</span>
            </Link>
          </div>
        </div>

        {/* Dense 8-Control Filter Bar */}
        {error && <ErrorBanner message={error} onRetry={() => fetchRecords()} />}

        <section
          className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md"
          aria-label="Repository filters"
        >
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by FDR Number..."
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm font-mono"
          />
          <select
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
          >
            <option>All Institutions</option>
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.name}>
                {inst.name}
              </option>
            ))}
          </select>
          <select
            value={bank}
            onChange={(e) => setBank(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
          >
            <option>All Banks</option>
            <option>State Bank of India</option>
            <option>Bank of Baroda</option>
            <option>Punjab National Bank</option>
            <option>Canara Bank</option>
            <option>HDFC Bank</option>
            <option>Indian Overseas Bank</option>
          </select>
          <select
            value={maturity}
            onChange={(e) => setMaturity(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
          >
            <option>Maturity: All</option>
            <option>Expired</option>
            <option>Maturing ≤ 30 Days</option>
            <option>Maturing ≤ 90 Days</option>
          </select>
          <select
            value={verification}
            onChange={(e) => setVerification(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
          >
            <option>Verification: All</option>
            <option>Machine Extracted</option>
            <option>Institution Confirmed</option>
            <option>Officer Reviewed</option>
            <option>Bank Confirmed</option>
            <option>Discrepancy Flagged</option>
          </select>
          <select
            value={adminStatus}
            onChange={(e) => setAdminStatus(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
          >
            <option>Admin Status: All</option>
            <option>Active</option>
            <option>Pending Scrutiny</option>
            <option>Clarification Requested</option>
            <option>Renewal Due</option>
            <option>Release Requested</option>
          </select>
          <input
            type="text"
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            placeholder="Issue Date >= (DD/MM/YYYY)"
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm font-mono"
          />
          <select
            value={amountBand}
            onChange={(e) => setAmountBand(e.target.value)}
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
          >
            <option>Amount: Any</option>
            <option>₹10L – ₹25L</option>
            <option>₹25L – ₹50L</option>
            <option>&gt; ₹50L</option>
          </select>
        </section>

        {/* Dense Financial Data Table */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                  <th className="px-gutter-md py-gutter-md">FDR ID</th>
                  <th className="px-gutter-md py-gutter-md">FDR Number</th>
                  <th className="px-gutter-md py-gutter-md">Institution</th>
                  <th className="px-gutter-md py-gutter-md">Bank</th>
                  <th className="px-gutter-md py-gutter-md">Amount</th>
                  <th className="px-gutter-md py-gutter-md">Issue Date</th>
                  <th className="px-gutter-md py-gutter-md">Maturity Date</th>
                  <th className="px-gutter-md py-gutter-md">Rem. Days</th>
                  <th className="px-gutter-md py-gutter-md">Verification</th>
                  <th className="px-gutter-md py-gutter-md">Status</th>
                  <th className="px-gutter-md py-gutter-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline dark:divide-dark-outline text-body-sm">
                {loading && records.length === 0 ? (
                  <TableSkeletonRows columns={11} rows={5} />
                ) : (
                  records.map((rec) => (
                    <tr
                      key={rec.id}
                      onClick={() => setSelected(rec)}
                      className="cursor-pointer group hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
                    >
                      <td className="px-gutter-md py-2.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {rec.fdr_code}
                      </td>
                      <td className="px-gutter-md py-2.5 font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                        {rec.fdr_number}
                      </td>
                      <td className="px-gutter-md py-2.5">{rec.institution_short}</td>
                      <td className="px-gutter-md py-2.5">{rec.bank_name}</td>
                      <td className="px-gutter-md py-2.5 font-mono tabular-nums font-medium">
                        {rec.amount_formatted}
                      </td>
                      <td className="px-gutter-md py-2.5 font-mono tabular-nums">{rec.issue_date_display}</td>
                      <td className="px-gutter-md py-2.5 font-mono tabular-nums">{rec.maturity_date_display}</td>
                      <td
                        className={`px-gutter-md py-2.5 font-mono tabular-nums ${
                          rec.remaining_days !== null && rec.remaining_days < 0
                            ? 'text-error font-semibold'
                            : rec.remaining_days !== null && rec.remaining_days <= 45
                            ? 'text-light-on-warning-container dark:text-dark-on-warning-container font-semibold'
                            : ''
                        }`}
                      >
                        {rec.remaining_days !== null ? `${rec.remaining_days}d` : '—'}
                      </td>
                      <td className="px-gutter-md py-2.5">
                        <StatusBadge label={rec.verification_status_display} />
                      </td>
                      <td className="px-gutter-md py-2.5">{rec.admin_status_display}</td>
                      <td
                        className="px-gutter-md py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          to={`/ocr-verification?fdr=${rec.id}`}
                          className="text-light-secondary dark:text-dark-secondary hover:underline font-medium"
                        >
                          Verify
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
                {!loading && records.length === 0 && (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-gutter-lg py-gutter-xl text-center text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      No FDR records match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Record Detail Slide-Over Drawer */}
      {selected && (
        <aside
          className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-light-surface-container dark:bg-dark-surface-container border-l border-light-outline dark:border-dark-outline p-gutter-xl flex flex-col justify-between overflow-y-auto"
          style={{ boxShadow: '0 4px 16px rgba(33, 27, 43, 0.12)' }}
        >
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex items-center justify-between border-b border-light-outline dark:border-dark-outline pb-gutter-md">
              <div>
                <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                  {selected.fdr_code}
                </span>
                <h2 className="font-headline text-headline-md">{selected.fdr_number}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close detail drawer"
                className="p-1.5 rounded border border-light-outline dark:border-dark-outline"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-gutter-md text-body-sm">
              <div>
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Institution</dt>
                <dd className="font-medium mt-0.5">{selected.institution_name}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">AICTE ID</dt>
                <dd className="font-mono mt-0.5">{selected.institution_aicte_id}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Issuing Bank</dt>
                <dd className="font-medium mt-0.5">
                  {selected.bank_name} {selected.branch ? `(${selected.branch})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Deposit Amount</dt>
                <dd className="font-mono font-semibold mt-0.5">{selected.amount_formatted}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Issue Date</dt>
                <dd className="font-mono mt-0.5">{selected.issue_date_display}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Maturity Date</dt>
                <dd className="font-mono mt-0.5">{selected.maturity_date_display}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Interest Rate</dt>
                <dd className="font-mono mt-0.5">{selected.interest_rate}% p.a.</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Verification</dt>
                <dd className="mt-0.5">
                  <StatusBadge label={selected.verification_status_display} />
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Account Holder / Pledge</dt>
                <dd className="font-medium mt-0.5">{selected.account_holder}</dd>
              </div>
            </dl>
          </div>
          <div className="flex items-center gap-gutter-sm pt-gutter-lg border-t border-light-outline dark:border-dark-outline">
            <Link
              to={`/ocr-verification?fdr=${selected.id}`}
              className="flex-1 text-center px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-lg"
            >
              Open OCR Verification
            </Link>
            <Link
              to={`/scrutiny?fdr=${selected.id}`}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
            >
              Scrutiny
            </Link>
          </div>
        </aside>
      )}
    </AppShell>
  );
};
