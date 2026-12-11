import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ConfirmModal } from '../components/ConfirmModal';

const DEMO_ROLES = [
  {
    label: 'Scrutiny Officer',
    email: 'officer@aicte-india.org',
    pass: 'FDR360Officer@2026',
  },
  {
    label: 'Institution Nodal Officer',
    email: 'institution@niet-pune.edu.in',
    pass: 'FDR360Demo@2026',
  },
  {
    label: 'Platform Admin',
    email: 'admin@aicte-india.org',
    pass: 'FDR360Admin@2026',
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('officer@aicte-india.org');
  const [password, setPassword] = useState('FDR360Officer@2026');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) {
      setError('Please enter both a valid Email / User ID and password.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await login(identifier.trim(), password, remember);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body min-h-screen grid grid-cols-1 lg:grid-cols-12">
      {/* Left Branding Panel */}
      <aside className="lg:col-span-5 bg-deep-purple text-light-on-primary p-gutter-xl lg:p-12 flex flex-col justify-between min-h-[280px] lg:min-h-screen">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-gutter-md">
            <div className="w-9 h-9 rounded bg-light-surface-container/15 border border-light-surface-container/25 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-coral-red" aria-hidden="true" />
            </div>
            <span className="font-headline text-headline-md tracking-tight">FDR360</span>
          </Link>
          <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded border border-light-surface-container/25 text-primary-90">
            PORTAL v2.4
          </span>
        </div>

        <div className="my-auto py-gutter-xl flex flex-col gap-gutter-lg max-w-md">
          <h1 className="font-headline text-headline-lg lg:text-display-lg-mobile text-balance">
            Fixed Deposit Receipt Management &amp; Regulatory Intelligence
          </h1>
          <p className="text-body-md text-primary-90 text-pretty">
            Centralized portal for AICTE-affiliated institutions, scrutiny officers, and compliance administrators to submit, verify, and monitor institutional security deposits.
          </p>
          <div className="grid grid-cols-2 gap-gutter-md pt-gutter-md border-t border-light-surface-container/15">
            <div>
              <p className="font-label text-label-sm text-coral-red uppercase">Verification</p>
              <p className="text-body-sm text-primary-90 mt-gutter-xs">
                Multi-Engine OCR &amp; Officer Review
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-coral-red uppercase">Compliance</p>
              <p className="text-body-sm text-primary-90 mt-gutter-xs">
                Full Audit Trail &amp; Maturity Alerts
              </p>
            </div>
          </div>
        </div>

        <div className="text-body-sm text-primary-80 flex items-center gap-gutter-sm">
          <Lock className="w-4 h-4 text-coral-red shrink-0" aria-hidden="true" />
          <span>Authorized Regulatory &amp; Institutional Access Only</span>
        </div>
      </aside>

      {/* Right Authentication Panel */}
      <main className="lg:col-span-7 flex flex-col justify-center items-center p-gutter-xl">
        <div className="w-full max-w-md flex flex-col gap-gutter-xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Sign in to FDR360
              </h2>
              <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
                Enter your institutional or regulatory credentials.
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              {isDark ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-xl flex flex-col gap-gutter-lg"
            noValidate
          >
            {error && (
              <div
                role="alert"
                className="p-gutter-md rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container flex items-start gap-gutter-sm text-body-sm"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Email / User ID
              </span>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="absolute left-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                >
                  <UserIcon className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="officer@aicte-india.org or AICTE User ID"
                  className="w-full pl-9 pr-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface text-body-md focus:outline-none focus:border-light-secondary dark:focus:border-dark-secondary focus:ring-1 focus:ring-light-secondary dark:focus:ring-dark-secondary"
                />
              </div>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Password
              </span>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="absolute left-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                >
                  <KeyRound className="w-4 h-4" />
                </span>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full pl-9 pr-10 py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface text-body-md focus:outline-none focus:border-light-secondary dark:focus:border-dark-secondary focus:ring-1 focus:ring-light-secondary dark:focus:ring-dark-secondary"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <div className="flex items-center justify-between gap-gutter-md">
              <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded border-light-outline-variant dark:border-dark-outline-variant text-light-primary focus:ring-light-secondary"
                />
                <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Remember this workstation
                </span>
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="text-label-md text-light-secondary dark:text-dark-secondary hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <span>{submitting ? 'Authenticating...' : 'Sign In to Portal'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Quick Role Switcher for Demo Evaluation */}
            <div className="pt-gutter-sm border-t border-light-outline dark:border-dark-outline">
              <p className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase mb-gutter-xs">
                Demo Role Credentials
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_ROLES.map((d) => (
                  <button
                    key={d.email}
                    type="button"
                    onClick={() => {
                      setIdentifier(d.email);
                      setPassword(d.pass);
                      setError('');
                    }}
                    className={`px-2 py-1 rounded border text-body-sm ${
                      identifier === d.email
                        ? 'border-light-secondary bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                        : 'border-light-outline dark:border-dark-outline hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          <div className="p-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-start gap-gutter-sm text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <ShieldAlert className="w-4 h-4 text-warm-yellow shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Security Notice: All sign-in attempts, IP addresses, and session actions are logged for regulatory compliance. Never share your institutional credentials.
            </span>
          </div>
        </div>
      </main>

      <ConfirmModal
        open={forgotOpen}
        title="Credential Recovery Protocol"
        description="Institutional Nodal Officers and AICTE Scrutiny Officers must request password resets through the Regional Regulatory Helpdesk or Platform Administrator."
        confirmLabel="Understood"
        cancelLabel="Close"
        onCancel={() => setForgotOpen(false)}
        onConfirm={() => setForgotOpen(false)}
      />
    </div>
  );
};
