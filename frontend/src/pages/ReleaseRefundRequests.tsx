import React, { useEffect, useState } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { FDRRecord, ReleaseRequest } from '../types';

const STAGES = [
  'Institution Request',
  'Document Review',
  'Required Clearances',
  'Officer Decision',
  'Final Release Status',
];

export const ReleaseRefundRequests: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<ReleaseRequest[]>([]);
  const [selected, setSelected] = useState<ReleaseRequest | null>(null);
  const [fdrs, setFdrs] = useState<FDRRecord[]>([]);
  const [remarks, setRemarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const [err, setErr] = useState('');

  const [newOpen, setNewOpen] = useState(false);
  const [newFdrId, setNewFdrId] = useState('');
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);

  const isOfficer = user?.role === 'OFFICER' || user?.role === 'ADMIN';

  const loadData = async () => {
    setErr('');
    try {
      const [relRes, fdrRes] = await Promise.all([
        apiRequest<{ results: ReleaseRequest[] }>('/releases/'),
        apiRequest<{ results: FDRRecord[] }>('/fdrs/'),
      ]);
      setItems(relRes.results);
      setFdrs(fdrRes.results);
      const chosen = (selected && relRes.results.find((r) => r.id === selected.id)) || relRes.results[0] || null;
      if (chosen) {
        setSelected(chosen);
        setRemarks(chosen.officer_remarks || '');
      }
      if (!newFdrId && fdrRes.results.length > 0) {
        setNewFdrId(String(fdrRes.results[0].id));
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load release requests.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAction = async (
    action: 'review' | 'clarification' | 'escalate' | 'reject' | 'approve'
  ) => {
    if (!selected) return;
    setFeedback('');
    setErr('');
    try {
      const updated = await apiRequest<ReleaseRequest>(`/releases/${selected.id}/action/`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          officer_remarks: remarks,
          clearances: selected.clearances,
        }),
      });
      setSelected(updated);
      setApproveConfirmOpen(false);
      setFeedback(`Updated release request ${updated.request_number}: ${updated.stage_label}.`);
      await loadData();
    } catch (e) {
      setApproveConfirmOpen(false);
      setErr(e instanceof Error ? e.message : 'Action failed.');
    }
  };

  const handleInitiate = async () => {
    setErr('');
    try {
      const created = await apiRequest<ReleaseRequest>('/releases/', {
        method: 'POST',
        body: JSON.stringify({ fdr: Number(newFdrId), officer_remarks: 'Submitted via portal.' }),
      });
      setNewOpen(false);
      setSelected(created);
      setFeedback(`Initiated release request ${created.request_number}.`);
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to initiate release request.');
    }
  };

  return (
    <AppShell sectionLabel="Operations" pageLabel="Release / Refund Requests" showSearch={false}>
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">Release / Refund Requests</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE WORKSPACE
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Formal administrative clearance for FDR release upon tenure completion or closure.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md self-start"
          >
            <Plus className="w-4 h-4" />
            <span>New Release Request</span>
          </button>
        </div>

        {/* Mandatory AI Restriction Notice */}
        <div className="p-gutter-md rounded border border-warm-yellow bg-light-warning-container/40 dark:bg-dark-warning-container/30 flex items-center gap-gutter-sm text-body-sm">
          <ShieldAlert className="w-4 h-4 text-warm-yellow shrink-0" aria-hidden="true" />
          <span>
            <strong>Governance Policy:</strong> AI cannot authorize financial release. Every release or refund requires documented clearances and manual sign-off by an authorized AICTE officer.
          </span>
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

        {items.length > 1 && (
          <div className="flex flex-wrap gap-gutter-sm">
            {items.map((req) => (
              <button
                key={req.id}
                type="button"
                onClick={() => {
                  setSelected(req);
                  setRemarks(req.officer_remarks || '');
                }}
                className={`px-gutter-md py-1.5 rounded border font-mono text-mono-sm ${
                  selected?.id === req.id
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent'
                    : 'bg-light-surface-container dark:bg-dark-surface-container border-light-outline dark:border-dark-outline'
                }`}
              >
                {req.request_number} — {req.fdr_number}
              </button>
            ))}
          </div>
        )}

        {/* Active Release Case Workflow */}
        {selected && (
          <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-light-outline dark:border-dark-outline pb-gutter-md">
              <div>
                <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                  {selected.request_number} | SUBMITTED {selected.submitted_date_display}
                </span>
                <h2 className="font-headline text-headline-md">
                  {selected.institution_name} — {selected.fdr_number} ({selected.amount_formatted})
                </h2>
              </div>
              <span className="px-gutter-md py-1 rounded bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container text-label-md">
                {selected.stage_label}
              </span>
            </div>

            {/* 5-Stage Workflow Stepper */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-gutter-sm text-body-sm">
              {STAGES.map((stageTitle, idx) => {
                const stepNum = idx + 1;
                const isComplete = stepNum < selected.current_stage || selected.status === 'APPROVED';
                const isCurrent = stepNum === selected.current_stage && selected.status !== 'APPROVED';
                return (
                  <div
                    key={stageTitle}
                    className={`p-gutter-sm rounded border ${
                      isComplete
                        ? 'border-success/40 bg-light-success-container/25 dark:bg-dark-success-container/20'
                        : isCurrent
                        ? 'border-warm-yellow bg-light-warning-container/35 dark:bg-dark-warning-container/25'
                        : 'border-light-outline dark:border-dark-outline'
                    }`}
                  >
                    <span
                      className={`font-mono text-mono-sm ${
                        isComplete
                          ? 'text-light-on-success-container dark:text-dark-on-success-container'
                          : isCurrent
                          ? 'text-light-on-warning-container dark:text-dark-on-warning-container'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      Stage {stepNum}: {isComplete ? 'COMPLETE' : isCurrent ? 'IN PROGRESS' : 'PENDING'}
                    </span>
                    <p className="font-medium mt-0.5">{stageTitle}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg text-body-sm">
              <div className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-md">Supporting Documentation &amp; Clearances</h3>
                <ul className="flex flex-col gap-gutter-xs">
                  {(selected.clearances || []).map((cl) => (
                    <li
                      key={cl.id}
                      className="flex items-center justify-between p-2 rounded border border-light-outline dark:border-dark-outline"
                    >
                      <span>{cl.label}</span>
                      <button
                        type="button"
                        disabled={!isOfficer}
                        onClick={() => {
                          if (!isOfficer) return;
                          const next = selected.clearances.map((item) =>
                            item.id === cl.id
                              ? {
                                  ...item,
                                  status:
                                    item.status === 'Verified' || item.status === 'Cleared'
                                      ? 'Pending'
                                      : 'Verified',
                                }
                              : item
                          );
                          setSelected({ ...selected, clearances: next });
                        }}
                        className={`font-medium ${
                          cl.status === 'Verified' || cl.status === 'Cleared'
                            ? 'text-success'
                            : 'text-light-on-warning-container dark:text-dark-on-warning-container'
                        }`}
                      >
                        {cl.status}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-md">Officer Remarks &amp; Approval History</h3>
                <textarea
                  rows={3}
                  disabled={!isOfficer}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-gutter-sm disabled:opacity-60"
                  placeholder="Record clearance verification and release authorization remarks..."
                />
                <div className="flex flex-col gap-1">
                  {(selected.history || []).map((h, i) => (
                    <p
                      key={i}
                      className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      {h}
                    </p>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-light-outline dark:border-dark-outline">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  disabled={!isOfficer}
                  onClick={() => handleAction('review')}
                  className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md disabled:opacity-40"
                >
                  Review
                </button>
                <button
                  type="button"
                  disabled={!isOfficer}
                  onClick={() => handleAction('clarification')}
                  className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md disabled:opacity-40"
                >
                  Request Clarification
                </button>
                <button
                  type="button"
                  disabled={!isOfficer}
                  onClick={() => handleAction('escalate')}
                  className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md disabled:opacity-40"
                >
                  Escalate
                </button>
                <button
                  type="button"
                  disabled={!isOfficer}
                  onClick={() => handleAction('reject')}
                  className="px-gutter-md py-gutter-sm rounded bg-error text-light-on-primary text-label-md disabled:opacity-40"
                >
                  Reject
                </button>
              </div>
              <button
                type="button"
                disabled={!isOfficer || selected.status === 'APPROVED'}
                onClick={() => setApproveConfirmOpen(true)}
                className="px-gutter-xl py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-lg disabled:opacity-40"
              >
                {selected.status === 'APPROVED' ? 'Release Approved' : 'Approve Release'}
              </button>
            </div>
          </section>
        )}
      </main>

      <ConfirmModal
        open={approveConfirmOpen}
        title="Confirm Financial Release Authorization"
        confirmLabel="Authorize Release"
        description={
          <span>
            You are manually authorizing financial release for <strong>{selected?.fdr_number}</strong> (
            {selected?.amount_formatted}) as {user?.title || 'Scrutiny Officer'}. This action cannot be performed by AI and will be logged immutably.
          </span>
        }
        onCancel={() => setApproveConfirmOpen(false)}
        onConfirm={() => handleAction('approve')}
      />

      <ConfirmModal
        open={newOpen}
        title="Initiate FDR Release / Refund Request"
        confirmLabel="Submit Request"
        description={
          <label className="flex flex-col gap-1">
            <span className="text-label-sm">Select Matured / Eligible FDR</span>
            <select
              value={newFdrId}
              onChange={(e) => setNewFdrId(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-2"
            >
              {fdrs.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.fdr_number} — {f.institution_short} ({f.amount_formatted})
                </option>
              ))}
            </select>
          </label>
        }
        onCancel={() => setNewOpen(false)}
        onConfirm={handleInitiate}
      />
    </AppShell>
  );
};
