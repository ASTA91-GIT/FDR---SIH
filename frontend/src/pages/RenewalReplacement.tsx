import React, { useEffect, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { FDRRecord, RenewalReplacement as RenewalRecord } from '../types';

export const RenewalReplacement: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<RenewalRecord[]>([]);
  const [fdrs, setFdrs] = useState<FDRRecord[]>([]);
  const [feedback, setFeedback] = useState('');
  const [err, setErr] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [prevFdrId, setPrevFdrId] = useState('');
  const [newNumber, setNewNumber] = useState('');
  const [newMaturity, setNewMaturity] = useState('2029-12-31');

  const isOfficer = user?.role === 'OFFICER' || user?.role === 'ADMIN';

  const loadData = async () => {
    setErr('');
    try {
      const [renRes, fdrRes] = await Promise.all([
        apiRequest<{ results: RenewalRecord[] }>('/renewals/'),
        apiRequest<{ results: FDRRecord[] }>('/fdrs/'),
      ]);
      setItems(renRes.results);
      setFdrs(fdrRes.results);
      if (!prevFdrId && fdrRes.results.length > 0) {
        setPrevFdrId(String(fdrRes.results[0].id));
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load renewal records.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeRenewal = items.find((i) => i.status !== 'APPROVED') || items[0] || null;
  const historyItems = items.filter((i) => i.id !== activeRenewal?.id);

  const handleAction = async (id: number, action: 'approve' | 'clarification') => {
    setFeedback('');
    setErr('');
    try {
      const updated = await apiRequest<RenewalRecord>(`/renewals/${id}/action/`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setFeedback(`Replacement record updated: ${updated.status_display}.`);
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed.');
    }
  };

  const handleCreate = async () => {
    setErr('');
    try {
      await apiRequest('/renewals/', {
        method: 'POST',
        body: JSON.stringify({
          previous_fdr: Number(prevFdrId),
          new_fdr_number: newNumber,
          new_maturity_date: newMaturity,
        }),
      });
      setCreateOpen(false);
      setNewNumber('');
      setFeedback('Submitted new FDR renewal linkage for officer verification.');
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create renewal.');
    }
  };

  return (
    <AppShell sectionLabel="Operations" pageLabel="Renewals & Replacements" showSearch={false}>
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">Renewal &amp; Replacement</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE WORKSPACE
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Manage instrument continuity, old-to-new FDR lineage, and officer replacement approvals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Submit Replacement FDR</span>
          </button>
        </div>

        {feedback && (
          <div className="p-gutter-md rounded bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container text-body-sm">
            {feedback}
          </div>
        )}
        {err && (
          <div className="p-gutter-md rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-body-sm">
            {err}
          </div>
        )}

        {/* Old-to-New FDR Relationship Visualization */}
        {activeRenewal && (
          <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-gutter-lg">
              <h2 className="font-title text-title-md">
                Instrument Lineage: {activeRenewal.previous_fdr_number} → {activeRenewal.new_fdr_number}
              </h2>
              <StatusBadge label={activeRenewal.status_display} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-11 gap-gutter-md items-center">
              <div className="md:col-span-5 p-gutter-lg rounded border border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low">
                <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                  Current / Maturing FDR
                </span>
                <p className="font-mono text-title-md text-light-primary dark:text-dark-primary mt-1">
                  {activeRenewal.previous_fdr_number}
                </p>
                <p className="text-body-sm mt-1">
                  {activeRenewal.previous_bank} | {activeRenewal.previous_amount} | Maturity:{' '}
                  {activeRenewal.previous_maturity}
                </p>
              </div>
              <div className="md:col-span-1 flex justify-center">
                <ArrowRight className="w-6 h-6 text-light-secondary dark:text-dark-secondary" aria-hidden="true" />
              </div>
              <div className="md:col-span-5 p-gutter-lg rounded border border-light-secondary dark:border-dark-secondary bg-light-secondary-container/25 dark:bg-dark-secondary-container/20">
                <span className="text-label-sm text-light-secondary dark:text-dark-secondary uppercase">
                  Replacement FDR (Submitted {activeRenewal.submitted_date_display})
                </span>
                <p className="font-mono text-title-md text-light-primary dark:text-dark-primary mt-1">
                  {activeRenewal.new_fdr_number}
                </p>
                <p className="text-body-sm mt-1">
                  {activeRenewal.new_bank} | {activeRenewal.new_amount} | Maturity:{' '}
                  {activeRenewal.new_maturity}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-gutter-md mt-gutter-lg pt-gutter-md border-t border-light-outline dark:border-dark-outline text-body-sm">
              <span>
                Supporting Docs: <strong>{activeRenewal.supporting_docs_summary}</strong> | Verification:{' '}
                <span className="text-success font-medium">{activeRenewal.verification_label}</span>
              </span>
              {isOfficer && activeRenewal.status !== 'APPROVED' && (
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => handleAction(activeRenewal.id, 'clarification')}
                    className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
                  >
                    Request Clarification
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(activeRenewal.id, 'approve')}
                    className="px-gutter-lg py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md"
                  >
                    Approve Replacement
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Replaced Instruments History */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline font-title text-title-md">
            Replaced Instrument History
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead>
                <tr className="border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                  <th className="px-gutter-md py-gutter-md">Previous FDR</th>
                  <th className="px-gutter-md py-gutter-md">New Replacement FDR</th>
                  <th className="px-gutter-md py-gutter-md">Amount</th>
                  <th className="px-gutter-md py-gutter-md">Submitted</th>
                  <th className="px-gutter-md py-gutter-md">Officer Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline dark:divide-dark-outline">
                {(historyItems.length > 0 ? historyItems : items).map((row) => (
                  <tr key={row.id}>
                    <td className="px-gutter-md py-2.5 font-mono">{row.previous_fdr_number}</td>
                    <td className="px-gutter-md py-2.5 font-mono text-light-primary dark:text-dark-primary">
                      {row.new_fdr_number}
                    </td>
                    <td className="px-gutter-md py-2.5 font-mono tabular-nums">{row.new_amount}</td>
                    <td className="px-gutter-md py-2.5 font-mono">{row.submitted_date_display}</td>
                    <td className="px-gutter-md py-2.5">
                      <StatusBadge
                        label={
                          row.decided_date_display
                            ? `${row.status_display} (${row.decided_date_display})`
                            : row.status_display
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <ConfirmModal
        open={createOpen}
        title="Link Replacement FDR"
        confirmLabel="Submit Renewal"
        description={
          <div className="flex flex-col gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">Expiring / Previous FDR</span>
              <select
                value={prevFdrId}
                onChange={(e) => setPrevFdrId(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-2"
              >
                {fdrs.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fdr_number} ({f.institution_short})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">New Replacement FDR Number</span>
              <input
                type="text"
                value={newNumber}
                onChange={(e) => setNewNumber(e.target.value)}
                placeholder="e.g. CNB/FDR/2026/992104"
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-body-sm p-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">New Maturity Date</span>
              <input
                type="date"
                value={newMaturity}
                onChange={(e) => setNewMaturity(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-body-sm p-2"
              />
            </label>
          </div>
        }
        onCancel={() => setCreateOpen(false)}
        onConfirm={handleCreate}
      />
    </AppShell>
  );
};
