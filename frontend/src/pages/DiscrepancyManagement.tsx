import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { Discrepancy } from '../types';

interface DiscrepancyResponse {
  kpis: { open: number; critical: number; resolved: number; pending_institution: number };
  results: Discrepancy[];
}

export const DiscrepancyManagement: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DiscrepancyResponse | null>(null);
  const [typeFilter, setTypeFilter] = useState('All Discrepancy Types');
  const [selected, setSelected] = useState<Discrepancy | null>(null);
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = async (t = typeFilter) => {
    setErr('');
    try {
      const params = new URLSearchParams();
      if (t !== 'All Discrepancy Types') params.set('type', t);
      const res = await apiRequest<DiscrepancyResponse>(`/discrepancies/?${params.toString()}`);
      setData(res);
      if (res.results.length > 0) {
        const nextSel = (selected && res.results.find((r) => r.id === selected.id)) || res.results[0];
        setSelected(nextSel);
        setNotes(nextSel.resolution_notes || '');
      } else {
        setSelected(null);
        setNotes('');
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load discrepancy queue.');
    }
  };

  useEffect(() => {
    loadData();
  }, [typeFilter]);

  const handleAction = async (action: 'resolve' | 'escalate' | 'submit_clarification') => {
    if (!selected) return;
    setMsg('');
    setErr('');
    try {
      const updated = await apiRequest<Discrepancy>(`/discrepancies/${selected.id}/action/`, {
        method: 'POST',
        body: JSON.stringify({ action, resolution_notes: notes }),
      });
      setSelected(updated);
      setMsg(`Updated discrepancy status to ${updated.status_display}.`);
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed.');
    }
  };

  return (
    <AppShell
      sectionLabel="FDR Management"
      pageLabel="Discrepancy Management"
      sidebarFooterBottom={`DISC-QUEUE: ${data?.kpis.open ?? 0}`}
      showSearch={false}
    >
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">Discrepancy Management</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE WORKSPACE
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Resolve OCR disagreements, amount mismatches, date inconsistencies, and missing supporting documents.
            </p>
          </div>
        </div>

        {/* 4 Discrepancy KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Total Open Discrepancies
            </span>
            <p className="font-headline text-headline-lg tabular-nums mt-1">{data?.kpis.open ?? '—'}</p>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Critical Discrepancies
            </span>
            <p className="font-headline text-headline-lg text-error dark:text-dark-on-error-container tabular-nums mt-1">
              {data?.kpis.critical ?? '—'}
            </p>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Resolved Discrepancies
            </span>
            <p className="font-headline text-headline-lg text-success tabular-nums mt-1">
              {data?.kpis.resolved ?? '—'}
            </p>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Pending Institution Responses
            </span>
            <p className="font-headline text-headline-lg text-warm-yellow tabular-nums mt-1">
              {data?.kpis.pending_institution ?? '—'}
            </p>
          </article>
        </section>

        {msg && (
          <div className="p-gutter-md rounded bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container text-body-sm">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-gutter-md rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-body-sm">
            {err}
          </div>
        )}

        {/* Table + Side Comparison Panel */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
          <section className="xl:col-span-8 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
            <div className="p-gutter-md border-b border-light-outline dark:border-dark-outline flex flex-wrap items-center gap-gutter-sm">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
              >
                <option>All Discrepancy Types</option>
                <option>Amount mismatch</option>
                <option>FDR number mismatch</option>
                <option>Date inconsistency</option>
                <option>Institution name mismatch</option>
                <option>Missing supporting document</option>
                <option>OCR disagreement</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    <th className="px-gutter-md py-gutter-md">FDR Number</th>
                    <th className="px-gutter-md py-gutter-md">Institution</th>
                    <th className="px-gutter-md py-gutter-md">Field</th>
                    <th className="px-gutter-md py-gutter-md">Extracted</th>
                    <th className="px-gutter-md py-gutter-md">Conflicting</th>
                    <th className="px-gutter-md py-gutter-md">Severity</th>
                    <th className="px-gutter-md py-gutter-md">Detected</th>
                    <th className="px-gutter-md py-gutter-md">Officer</th>
                    <th className="px-gutter-md py-gutter-md">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline dark:divide-dark-outline text-body-sm">
                  {(data?.results || []).map((row) => {
                    const isSel = selected?.id === row.id;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => {
                          setSelected(row);
                          setNotes(row.resolution_notes || '');
                        }}
                        className={`cursor-pointer ${
                          isSel
                            ? 'bg-light-primary-container/25 dark:bg-dark-primary-container/20'
                            : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        <td className="px-gutter-md py-2.5 font-mono text-light-primary dark:text-dark-primary">
                          {row.fdr_number}
                        </td>
                        <td className="px-gutter-md py-2.5">{row.institution_short}</td>
                        <td className="px-gutter-md py-2.5">{row.field_name}</td>
                        <td className="px-gutter-md py-2.5 font-mono">{row.extracted_value}</td>
                        <td className="px-gutter-md py-2.5 font-mono text-error dark:text-dark-on-error-container">
                          {row.conflicting_value}
                        </td>
                        <td className="px-gutter-md py-2.5">
                          <StatusBadge label={row.severity_display} />
                        </td>
                        <td className="px-gutter-md py-2.5 font-mono">{row.detected_date_display}</td>
                        <td className="px-gutter-md py-2.5">{row.assigned_officer}</td>
                        <td className="px-gutter-md py-2.5">{row.status_display}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Detailed Comparison Panel */}
          <aside className="xl:col-span-4 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            {selected ? (
              <>
                <div className="border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
                  <span className="font-mono text-mono-sm text-error dark:text-dark-on-error-container uppercase flex items-center gap-2">
                    <span>{selected.severity_display}</span>
                    <span>/</span>
                    <span>{selected.type_display}</span>
                  </span>
                  <h2 className="font-title text-title-lg mt-0.5">{selected.fdr_number}</h2>
                </div>
                <div className="grid grid-cols-2 gap-gutter-sm text-body-sm">
                  <div className="p-gutter-sm rounded border border-light-outline dark:border-dark-outline">
                    <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                      OCR Extracted
                    </span>
                    <span className="font-mono font-semibold">{selected.extracted_value}</span>
                  </div>
                  <div className="p-gutter-sm rounded border border-error bg-light-error-container/30 dark:bg-dark-error-container/30">
                    <span className="text-label-sm text-error dark:text-dark-on-error-container block">
                      Conflicting / Declared
                    </span>
                    <span className="font-mono font-semibold">{selected.conflicting_value}</span>
                  </div>
                </div>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">Resolution Notes</span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-gutter-sm"
                    placeholder="Record officer verification remarks..."
                  />
                </label>
                <div className="text-body-sm border-t border-light-outline dark:border-dark-outline pt-gutter-sm">
                  <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase mb-1">
                    Audit History
                  </p>
                  {(selected.history || []).map((h, i) => (
                    <p
                      key={i}
                      className={`text-body-sm ${
                        i === 0 ? '' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {h}
                    </p>
                  ))}
                </div>
                <div className="flex items-center gap-gutter-sm pt-gutter-sm">
                  {user?.role === 'INSTITUTION' ? (
                    <button
                      type="button"
                      onClick={() => handleAction('submit_clarification')}
                      className="flex-1 px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md"
                    >
                      Submit Clarification
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAction('resolve')}
                      className="flex-1 px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md"
                    >
                      Mark Resolved
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleAction('escalate')}
                    className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
                  >
                    Escalate
                  </button>
                </div>
              </>
            ) : (
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Select a discrepancy record to view comparison details.
              </p>
            )}
          </aside>
        </div>
      </main>
    </AppShell>
  );
};
