import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { FDRRecord } from '../types';

interface ScrutinyResponse {
  kpis: { pending_queue: number; high_priority: number; clarification: number; overdue: number };
  results: FDRRecord[];
}

export const OfficerScrutinyWorkspace: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<ScrutinyResponse | null>(null);
  const [selected, setSelected] = useState<FDRRecord | null>(null);
  const [notes, setNotes] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isOfficer = user?.role === 'OFFICER' || user?.role === 'ADMIN';

  const loadQueue = async () => {
    setErrorMsg('');
    try {
      const res = await apiRequest<ScrutinyResponse>('/scrutiny/queue/');
      setData(res);
      const fdrParam = searchParams.get('fdr');
      const chosen =
        (fdrParam ? res.results.find((r) => String(r.id) === fdrParam) : null) ||
        (selected ? res.results.find((r) => r.id === selected.id) : null) ||
        res.results[0] ||
        null;
      if (chosen) {
        setSelected(chosen);
        setNotes(chosen.officer_notes || '');
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to load scrutiny queue.');
    }
  };

  useEffect(() => {
    loadQueue();
  }, [searchParams.get('fdr')]);

  const executeDecision = async (decision: 'approve' | 'clarification' | 'escalate' | 'reject') => {
    if (!selected) return;
    setFeedback('');
    setErrorMsg('');
    try {
      const updated = await apiRequest<FDRRecord>(`/scrutiny/${selected.id}/decide/`, {
        method: 'POST',
        body: JSON.stringify({ decision, officer_notes: notes }),
      });
      setSelected(updated);
      setFeedback(`Recorded regulatory decision: ${updated.admin_status_display}.`);
      setConfirmOpen(false);
      await loadQueue();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Decision failed.');
      setConfirmOpen(false);
    }
  };

  return (
    <AppShell
      sectionLabel="FDR Management"
      pageLabel="Regulatory Scrutiny"
      sidebarFooterBottom="OFFICER: RK-042"
      showSearch={false}
    >
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">Regulatory Scrutiny</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE WORKSPACE
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              AI findings are advisory only. Approval or rejection requires an authorized AICTE officer.
            </p>
          </div>
          {!isOfficer && (
            <div className="inline-flex items-center gap-2 px-gutter-md py-1.5 rounded bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container text-body-sm">
              <Lock className="w-4 h-4" />
              <span>Read-only Institutional View — Officer credentials required for sign-off</span>
            </div>
          )}
        </div>

        {/* Queue Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <div className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-md">
            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Pending Scrutiny Queue
            </span>
            <p className="font-headline text-headline-md tabular-nums mt-1">
              {data?.kpis.pending_queue ?? '—'}
            </p>
          </div>
          <div className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-md">
            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              High-Priority Cases
            </span>
            <p className="font-headline text-headline-md text-light-on-warning-container dark:text-dark-on-warning-container tabular-nums mt-1">
              {data?.kpis.high_priority ?? '—'}
            </p>
          </div>
          <div className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-md">
            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Requiring Clarification
            </span>
            <p className="font-headline text-headline-md text-light-secondary dark:text-dark-secondary tabular-nums mt-1">
              {data?.kpis.clarification ?? '—'}
            </p>
          </div>
          <div className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-md">
            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Overdue Reviews
            </span>
            <p className="font-headline text-headline-md text-error dark:text-dark-on-error-container tabular-nums mt-1">
              {data?.kpis.overdue ?? '—'}
            </p>
          </div>
        </section>

        {feedback && (
          <div className="p-gutter-md rounded bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container text-body-sm">
            {feedback}
          </div>
        )}
        {errorMsg && (
          <div className="p-gutter-md rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-body-sm">
            {errorMsg}
          </div>
        )}

        {/* Queue + Active Scrutiny Case Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <aside className="lg:col-span-4 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
            <div className="px-gutter-md py-gutter-md border-b border-light-outline dark:border-dark-outline font-title text-title-md">
              Assigned Queue ({data?.results.length ?? 0})
            </div>
            <div className="divide-y divide-light-outline dark:divide-dark-outline text-body-sm max-h-[520px] overflow-y-auto">
              {(data?.results || []).map((item) => {
                const active = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelected(item);
                      setNotes(item.officer_notes || '');
                    }}
                    className={`w-full text-left p-gutter-md flex flex-col gap-1 ${
                      active
                        ? 'bg-light-primary-container/35 dark:bg-dark-primary-container/30'
                        : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-light-primary dark:text-dark-primary">
                        {item.fdr_number}
                      </span>
                      <StatusBadge label={item.priority_display} />
                    </div>
                    <p className="font-medium">{item.institution_name}</p>
                    <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm">
                      <span>{item.amount_formatted}</span>
                      <span>
                        {item.discrepancy_count} Discrepancy | {item.remaining_days ?? '—'}d
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="lg:col-span-8 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            {selected ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-light-outline dark:border-dark-outline pb-gutter-md">
                  <div>
                    <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                      CASE #{selected.case_number || selected.fdr_code} | SUBMITTED{' '}
                      {selected.issue_date_display}
                    </span>
                    <h2 className="font-headline text-headline-md">
                      {selected.fdr_number} — {selected.institution_short}
                    </h2>
                  </div>
                  <Link
                    to={`/ocr-verification?fdr=${selected.id}`}
                    className="inline-flex items-center gap-1 px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
                  >
                    Open Document Viewer
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md text-body-sm">
                  <div className="p-gutter-md rounded border border-light-outline dark:border-dark-outline">
                    <h3 className="font-title text-title-md mb-gutter-xs">Rule-Engine Findings</h3>
                    <ul className="flex flex-col gap-1.5 text-body-sm">
                      {(selected.rule_findings && selected.rule_findings.length > 0
                        ? selected.rule_findings
                        : [
                            { ok: true, text: `Principal ${selected.amount_formatted} recorded` },
                            { ok: true, text: `Verification: ${selected.verification_status_display}` },
                          ]
                      ).map((rf, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          {rf.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-warm-yellow shrink-0 mt-0.5" />
                          )}
                          <span>{rf.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-gutter-md rounded border border-light-secondary/40 bg-light-secondary-container/25 dark:bg-dark-secondary-container/20">
                    <div className="flex items-center justify-between mb-gutter-xs">
                      <h3 className="font-title text-title-md text-light-secondary dark:text-dark-secondary">
                        AI Advisory Explanation
                      </h3>
                      <span className="font-mono text-mono-sm">Ollama RAG</span>
                    </div>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {selected.ai_advisory ||
                        'Per AICTE Approval Process Handbook (Clause 1.6.2, p. 42), security deposit FDRs must have active tenure coverage and verified bank confirmation before formal approval.'}
                    </p>
                  </div>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">Officer Scrutiny Notes</span>
                  <textarea
                    rows={3}
                    disabled={!isOfficer}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-gutter-sm disabled:opacity-60"
                    placeholder="Enter mandatory regulatory remarks before signing decision..."
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-light-outline dark:border-dark-outline">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <button
                      type="button"
                      disabled={!isOfficer}
                      onClick={() => executeDecision('clarification')}
                      className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md disabled:opacity-40"
                    >
                      Request Clarification
                    </button>
                    <button
                      type="button"
                      disabled={!isOfficer}
                      onClick={() => executeDecision('escalate')}
                      className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md disabled:opacity-40"
                    >
                      Escalate
                    </button>
                    <button
                      type="button"
                      disabled={!isOfficer}
                      onClick={() => executeDecision('reject')}
                      className="px-gutter-md py-gutter-sm rounded bg-error text-light-on-primary text-label-md disabled:opacity-40"
                    >
                      Reject
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={!isOfficer}
                    onClick={() => setConfirmOpen(true)}
                    className="px-gutter-xl py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-lg disabled:opacity-40"
                  >
                    Approve (Officer Sign-Off)
                  </button>
                </div>
              </>
            ) : (
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No cases currently in the scrutiny queue.
              </p>
            )}
          </section>
        </div>
      </main>

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Officer Authorization"
        confirmLabel="Confirm Approval"
        description={
          <span>
            You are signing off as Authorized Officer ({user?.title || 'Scrutiny Officer'}) on{' '}
            <strong>{selected?.fdr_number}</strong>. This action is logged immutably.
          </span>
        }
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => executeDecision('approve')}
      />
    </AppShell>
  );
};
