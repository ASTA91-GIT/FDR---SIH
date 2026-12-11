import React, { useEffect, useState } from 'react';
import { Lock, Plus } from 'lucide-react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { Institution, RegulatorySettings, User } from '../types';

interface AdminOverview {
  health: {
    ollama_connected: boolean;
    ollama_url: string;
    ollama_model: string;
    inference_mode: string;
    rag_clause_count: number;
    ocr_engines: {
      tesseract: { available: boolean; path: string };
      easyocr: { available: boolean };
      paddleocr: { available: boolean };
      pymupdf: { available: boolean };
    };
    ocr_ready_count: number;
    system_healthy: boolean;
  };
  settings: RegulatorySettings;
  institutions: Institution[];
  users: User[];
}

export const Administration: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [ruleProfile, setRuleProfile] = useState('AICTE-STD-2026');
  const [consensus, setConsensus] = useState('3/3 Engines');
  const [alertDays, setAlertDays] = useState('30d / 60d / 90d');
  const [feedback, setFeedback] = useState('');
  const [err, setErr] = useState('');

  const [addInstOpen, setAddInstOpen] = useState(false);
  const [instName, setInstName] = useState('');
  const [instShort, setInstShort] = useState('');
  const [instAicte, setInstAicte] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  const loadOverview = async () => {
    setErr('');
    try {
      const res = await apiRequest<AdminOverview>('/admin/overview/');
      setData(res);
      setRuleProfile(res.settings.rule_profile_code);
      setConsensus(res.settings.ocr_consensus_threshold);
      setAlertDays(res.settings.maturity_alert_days);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load administration settings.');
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const saveSettings = async () => {
    setFeedback('');
    setErr('');
    try {
      await apiRequest('/admin/overview/', {
        method: 'PUT',
        body: JSON.stringify({
          rule_profile_code: ruleProfile,
          ocr_consensus_threshold: consensus,
          maturity_alert_days: alertDays,
        }),
      });
      setFeedback('Regulatory rule & notification settings saved.');
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save settings.');
    }
  };

  const toggleUserRole = async (target: User, role: string) => {
    setFeedback('');
    setErr('');
    try {
      await apiRequest(`/admin/users/${target.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setFeedback(`Updated role for ${target.title} (${target.email}) to ${role}.`);
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Role update failed.');
    }
  };

  const handleAddInstitution = async () => {
    setErr('');
    try {
      await apiRequest('/admin/institutions/', {
        method: 'POST',
        body: JSON.stringify({
          name: instName,
          short_name: instShort || instName,
          aicte_id: instAicte,
        }),
      });
      setAddInstOpen(false);
      setInstName('');
      setInstShort('');
      setInstAicte('');
      setFeedback('Registered new AICTE institution.');
      await loadOverview();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to register institution.');
    }
  };

  return (
    <AppShell
      sectionLabel="Administration"
      pageLabel="System Administration"
      sidebarFooterTop="System Admin"
      sidebarFooterBottom={isAdmin ? 'FULL ADMIN ACCESS' : 'READ-ONLY'}
      showSearch={false}
    >
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg">System Administration</h1>
              <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
                LIVE TELEMETRY
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Manage institutions, role permissions, regulatory rules, OCR engines, and local Ollama AI status.
            </p>
          </div>
          {!isAdmin && (
            <div className="inline-flex items-center gap-2 px-gutter-md py-1.5 rounded bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container text-body-sm">
              <Lock className="w-4 h-4" />
              <span>Platform Admin credentials required to edit system rules or permissions</span>
            </div>
          )}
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

        {/* System Health, Local AI & OCR Engine Status */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ollama Connection
            </span>
            <p
              className={`font-title text-title-md mt-1 ${
                data?.health.ollama_connected ? 'text-success' : 'text-warm-yellow'
              }`}
            >
              {data?.health.ollama_connected ? 'Connected (Localhost)' : 'Standby (Indexed Fallback)'}
            </p>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Target Model: {data?.health.ollama_model || 'llama3.1:8b-instruct'}
            </p>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Inference Availability
            </span>
            <p className="font-title text-title-md text-success mt-1">
              {data?.health.inference_mode || 'Operational'}
            </p>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              RAG Index: {data?.health.rag_clause_count ?? 0} AICTE clauses
            </p>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              OCR Engine Availability
            </span>
            <p className="font-title text-title-md text-success mt-1">
              {data ? `${data.health.ocr_ready_count} / 3 Engines Installed` : 'Checking...'}
            </p>
            <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 flex flex-wrap gap-x-2">
              <span>Tesseract ({data?.health.ocr_engines.tesseract.available ? 'Ready' : 'Missing'})</span>
              <span>|</span>
              <span>EasyOCR ({data?.health.ocr_engines.easyocr.available ? 'Ready' : 'Missing'})</span>
              <span>|</span>
              <span>PyMuPDF</span>
            </p>
          </article>
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg">
            <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              System Health
            </span>
            <p className="font-title text-title-md text-success mt-1">All Services Healthy</p>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Document Store &amp; Audit Ledger Online
            </p>
          </article>
        </section>

        {/* Admin Configuration Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
              <h2 className="font-title text-title-md">Institution &amp; User Management</h2>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAddInstOpen(true)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Institution</span>
                </button>
              )}
            </div>
            <div className="flex justify-between text-body-sm">
              <span>Registered AICTE Institutions</span>
              <span className="font-mono">{data?.institutions.length ?? 0} Active</span>
            </div>
            <div className="flex justify-between text-body-sm">
              <span>Registered Platform Users</span>
              <span className="font-mono">{data?.users.length ?? 0} Active</span>
            </div>
            <div className="flex justify-between text-body-sm">
              <span>Role-Based Access Control (RBAC)</span>
              <span className="text-success font-medium">Enforced</span>
            </div>
          </article>

          <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
              Regulatory Rule &amp; Notification Settings
            </h2>
            <label className="flex items-center justify-between gap-4 text-body-sm">
              <span>Active Rule Profile</span>
              <input
                type="text"
                disabled={!isAdmin}
                value={ruleProfile}
                onChange={(e) => setRuleProfile(e.target.value)}
                className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-mono-sm w-44 text-right disabled:opacity-60"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-body-sm">
              <span>OCR Consensus Threshold</span>
              <input
                type="text"
                disabled={!isAdmin}
                value={consensus}
                onChange={(e) => setConsensus(e.target.value)}
                className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-mono-sm w-44 text-right disabled:opacity-60"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-body-sm">
              <span>Maturity Escalation Alerts</span>
              <input
                type="text"
                disabled={!isAdmin}
                value={alertDays}
                onChange={(e) => setAlertDays(e.target.value)}
                className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-mono-sm w-44 text-right disabled:opacity-60"
              />
            </label>
            {isAdmin && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={saveSettings}
                  className="px-gutter-md py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md"
                >
                  Save Rule Settings
                </button>
              </div>
            )}
          </article>
        </section>

        {/* User Role & Access Matrix */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline font-title text-title-md">
            User Permissions &amp; Role Assignments
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead>
                <tr className="border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                  <th className="px-gutter-md py-gutter-md">User</th>
                  <th className="px-gutter-md py-gutter-md">Email</th>
                  <th className="px-gutter-md py-gutter-md">Institution / Region</th>
                  <th className="px-gutter-md py-gutter-md">Role Permission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline dark:divide-dark-outline">
                {(data?.users || []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-gutter-md py-2.5 font-medium">{u.title}</td>
                    <td className="px-gutter-md py-2.5 font-mono text-mono-sm">{u.email}</td>
                    <td className="px-gutter-md py-2.5">{u.institution_short || u.region}</td>
                    <td className="px-gutter-md py-2.5">
                      <select
                        disabled={!isAdmin || u.id === user?.id}
                        value={u.role}
                        onChange={(e) => toggleUserRole(u, e.target.value)}
                        className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-mono-sm disabled:opacity-60"
                      >
                        <option value="INSTITUTION">INSTITUTION</option>
                        <option value="OFFICER">OFFICER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <ConfirmModal
        open={addInstOpen}
        title="Register AICTE Institution"
        confirmLabel="Register Institution"
        description={
          <div className="flex flex-col gap-gutter-sm">
            <input
              type="text"
              value={instName}
              onChange={(e) => setInstName(e.target.value)}
              placeholder="Full Institution Name"
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-2"
            />
            <input
              type="text"
              value={instShort}
              onChange={(e) => setInstShort(e.target.value)}
              placeholder="Short Name (e.g. COEP Pune)"
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-2"
            />
            <input
              type="text"
              value={instAicte}
              onChange={(e) => setInstAicte(e.target.value)}
              placeholder="AICTE Permanent ID (e.g. 1-5190283741)"
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-body-sm p-2"
            />
          </div>
        }
        onCancel={() => setAddInstOpen(false)}
        onConfirm={handleAddInstitution}
      />
    </AppShell>
  );
};
