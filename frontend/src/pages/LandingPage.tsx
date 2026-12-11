import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  BookOpenCheck,
  Building2,
  CalendarClock,
  Check,
  Database,
  FileCheck2,
  FileSearch,
  Landmark,
  Lock,
  Moon,
  ScanText,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export const LandingPage: React.FC = () => {
  const { isDark, toggleTheme } = useTheme();
  const heroRef = useRef<HTMLElement>(null);
  const [spotlight, setSpotlight] = useState({
    x: '50%',
    y: '50%',
    cardX: '50%',
    cardY: '50%',
    rx: '0deg',
    ry: '0deg',
    tx: '0px',
    ty: '0px',
    opacity: 0,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (
      typeof window !== 'undefined' &&
      (!window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return;
    }
    const rect = heroRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const nx = (relX / rect.width - 0.5) * 2;
    const ny = (relY / rect.height - 0.5) * 2;

    setSpotlight({
      x: `${relX}px`,
      y: `${relY}px`,
      cardX: `${Math.min(Math.max((relX / rect.width) * 100, 0), 100)}%`,
      cardY: `${Math.min(Math.max((relY / rect.height) * 100, 0), 100)}%`,
      rx: `${(-ny * 5.5).toFixed(2)}deg`,
      ry: `${(nx * 6.5).toFixed(2)}deg`,
      tx: `${(-nx * 14).toFixed(1)}px`,
      ty: `${(-ny * 10).toFixed(1)}px`,
      opacity: 1,
    });
  };

  const handleMouseLeave = () => {
    setSpotlight((prev) => ({
      ...prev,
      rx: '0deg',
      ry: '0deg',
      tx: '0px',
      ty: '0px',
      opacity: 0,
    }));
  };

  return (
    <div className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body min-h-screen flex flex-col">
      {/* Top Institutional Bar */}
      <header className="sticky top-0 z-30 bg-light-surface-container dark:bg-dark-surface-container border-b border-light-outline dark:border-dark-outline">
        <div className="max-w-7xl mx-auto px-gutter-xl h-16 flex items-center justify-between gap-gutter-lg">
          <div className="flex items-center gap-gutter-md">
            <div className="w-9 h-9 rounded bg-light-primary dark:bg-dark-primary flex items-center justify-center text-light-on-primary dark:text-dark-on-primary">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span className="font-headline text-title-lg text-light-primary dark:text-dark-primary tracking-tight">
                FDR360
              </span>
              <span className="hidden sm:inline-block ml-gutter-sm pl-gutter-sm border-l border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Regulatory Deposit Oversight
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-gutter-xl text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <a href="#capabilities" className="hover:text-light-primary dark:hover:text-dark-primary transition-colors">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-light-primary dark:hover:text-dark-primary transition-colors">
              Verification Workflow
            </a>
            <a href="#oversight" className="hover:text-light-primary dark:hover:text-dark-primary transition-colors">
              Institutional Oversight
            </a>
            <a href="#audit" className="hover:text-light-primary dark:hover:text-dark-primary transition-colors">
              Security &amp; Audit
            </a>
          </nav>

          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              {isDark ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
            </button>
            <Link
              to="/login"
              className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              <span>Access Portal</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section with Subtle Cursor-Reveal Layer */}
      <main className="flex-1">
        <section
          ref={heroRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={
            {
              '--mx': spotlight.x,
              '--my': spotlight.y,
              '--card-mx': spotlight.cardX,
              '--card-my': spotlight.cardY,
              '--rx': spotlight.rx,
              '--ry': spotlight.ry,
              '--tx': spotlight.tx,
              '--ty': spotlight.ty,
              '--spotlight-opacity': spotlight.opacity,
            } as React.CSSProperties
          }
          className="hero-3d-stage relative overflow-hidden border-b border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container"
        >
          {/* Subtle 3D Cursor-Reveal Secondary Layer: FDR Document & Verification Schematic */}
          <div
            className="hero-reveal-layer pointer-events-none absolute inset-0 z-0"
            aria-hidden="true"
          >
            <div
              className="w-full h-full opacity-90"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, rgba(140, 13, 206, 0.14) 1px, transparent 0)',
                backgroundSize: '24px 24px',
              }}
            />
            <div className="hero-3d-schematic hidden lg:block absolute right-12 top-10 w-[520px] h-[380px] border border-light-secondary/30 dark:border-dark-secondary/30 rounded-md p-6 bg-light-primary-container/20 dark:bg-dark-primary-container/20">
              <div className="flex items-center justify-between border-b border-light-secondary/20 pb-3 mb-4">
                <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                  FDR-SCHEMATIC // OCR-REGION-MAP
                </span>
                <span className="font-mono text-mono-sm text-warm-yellow">3-ENGINE-CONSENSUS</span>
              </div>
              <div className="hero-3d-depth grid grid-cols-2 gap-4 font-mono text-mono-sm text-light-primary/70 dark:text-dark-primary/70">
                <div className="border border-dashed border-light-secondary/40 p-2 rounded">
                  ROI_01: SBI/FDR/2026/084921
                </div>
                <div className="border border-dashed border-warm-yellow/50 p-2 rounded">
                  ROI_02: INR 35,00,000.00
                </div>
                <div className="border border-dashed border-light-secondary/40 p-2 rounded">
                  ROI_03: MATURITY 12/08/2028
                </div>
                <div className="border border-dashed border-success/50 p-2 rounded">
                  ROI_04: AICTE-ID 1-4829104821
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-gutter-xl py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
              <div className="inline-flex items-center gap-gutter-sm self-start px-gutter-md py-gutter-xs rounded border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-light-primary dark:text-dark-primary">
                <Landmark className="w-3.5 h-3.5 text-warm-yellow" aria-hidden="true" />
                <span className="font-label text-label-sm uppercase tracking-wider">
                  AICTE Security Deposit &amp; FDR Oversight
                </span>
              </div>

              <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                Complete Visibility Into Every Security Deposit.
              </h1>

              <p className="text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
                A centralized platform for secure FDR submission, intelligent document verification, regulatory scrutiny and maturity management.
              </p>

              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant italic">
                &ldquo;Intelligent Oversight. Secure Deposits. Complete Transparency.&rdquo;
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-gutter-sm px-gutter-xl py-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
                >
                  <span>Access Portal</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#workflow"
                  className="inline-flex items-center gap-gutter-sm px-gutter-xl py-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <span>Explore Platform</span>
                </a>
              </div>
            </div>

            {/* Abstract FDR Management Workflow Visual with 3D Depth */}
            <div className="lg:col-span-6">
              <div className="hero-3d-card relative overflow-hidden bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <div className="hero-3d-sheen pointer-events-none absolute inset-0" aria-hidden="true" />
                <div className="relative z-10 flex items-center justify-between border-b border-light-outline dark:border-dark-outline pb-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <FileCheck2 className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Regulatory Verification Pipeline
                    </span>
                  </div>
                  <span className="px-gutter-sm py-gutter-xs rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-mono-sm">
                    DEMO WORKFLOW
                  </span>
                </div>

                <div className="hero-3d-depth relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="p-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        01 · INSTITUTION RECORD
                      </span>
                      <Building2 className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                    </div>
                    <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                      AICTE ID: 1-4829104821
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      FDR Certificate &amp; Bank Letter
                    </p>
                  </div>

                  <div className="p-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        02 · MULTI-ENGINE OCR
                      </span>
                      <ScanText className="w-4 h-4 text-light-secondary dark:text-dark-secondary" aria-hidden="true" />
                    </div>
                    <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                      PaddleOCR · Tesseract · EasyOCR
                    </p>
                    <p className="text-body-sm text-light-on-warning-container dark:text-dark-on-warning-container">
                      1 field flagged for officer review
                    </p>
                  </div>

                  <div className="p-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        03 · OFFICER SCRUTINY
                      </span>
                      <UserCheck className="w-4 h-4 text-success" aria-hidden="true" />
                    </div>
                    <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                      Human-in-the-Loop Sign-Off
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Immutable audit trail logged
                    </p>
                  </div>

                  <div className="p-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        04 · MATURITY TIMELINE
                      </span>
                      <CalendarClock className="w-4 h-4 text-coral-red" aria-hidden="true" />
                    </div>
                    <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                      30 / 60 / 90-Day Alerts
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Renewal &amp; release tracking
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Capabilities */}
        <section id="capabilities" className="max-w-7xl mx-auto px-gutter-xl py-16 border-b border-light-outline dark:border-dark-outline">
          <div className="max-w-2xl mb-gutter-xl">
            <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface mb-gutter-xs">
              Platform Capabilities
            </h2>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Purpose-built for institutional deposit compliance, multi-engine extraction, and regulatory scrutiny.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
            <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
              <Database className="w-5 h-5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Centralized FDR Repository
              </h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Track every institutional deposit across issuing banks, maturity dates, and verification states.
              </p>
            </article>
            <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
              <FileSearch className="w-5 h-5 text-light-secondary dark:text-dark-secondary" aria-hidden="true" />
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                3-Engine OCR Scrutiny
              </h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Cross-compare PaddleOCR, Tesseract, and EasyOCR side-by-side against the original scanned certificate.
              </p>
            </article>
            <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
              <BellRing className="w-5 h-5 text-warm-yellow" aria-hidden="true" />
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Maturity &amp; Renewal Oversight
              </h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Automated 30, 60, and 90-day maturity monitoring with linked old-to-new instrument replacement history.
              </p>
            </article>
            <article className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
              <BookOpenCheck className="w-5 h-5 text-success" aria-hidden="true" />
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Local RAG Regulatory AI
              </h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Advisory guidance via locally hosted Ollama models grounded in indexed AICTE regulatory clauses.
              </p>
            </article>
          </div>
        </section>

        {/* Document Verification Workflow & Institutional Oversight */}
        <section id="workflow" className="max-w-7xl mx-auto px-gutter-xl py-16 border-b border-light-outline dark:border-dark-outline">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl items-start">
            <div className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Document Verification Workflow
              </h2>
              <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Machine extraction accelerates review without replacing human accountability. FDR360 separates machine-extracted values from institution confirmation, officer review, and bank confirmation.
              </p>
              <ul className="flex flex-col gap-gutter-md pt-gutter-sm">
                <li className="flex items-start gap-gutter-md p-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container">
                  <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container">
                    STEP 1
                  </span>
                  <div>
                    <h3 className="font-title text-title-md">Institution Submission</h3>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Authorized representative uploads the FDR certificate and supporting bank letter.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-gutter-md p-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container">
                  <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container">
                    STEP 2
                  </span>
                  <div>
                    <h3 className="font-title text-title-md">Multi-Engine Consensus &amp; Flagging</h3>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Disagreements across OCR engines are automatically routed to the discrepancy queue.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-gutter-md p-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container">
                  <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container">
                    STEP 3
                  </span>
                  <div>
                    <h3 className="font-title text-title-md">Authorized Officer Decision</h3>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      AICTE officers review evidence, record remarks, and execute formal approval or clarification.
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <div id="oversight" className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Security &amp; Auditability
              </h2>
              <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Every field edit, status transition, release clearance, and AI query is recorded with timestamp, user role, and state diff.
              </p>
              <div id="audit" className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
                  <span className="font-title text-title-md">Governance Controls</span>
                  <Lock className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md text-body-sm">
                  <div className="flex items-start gap-gutter-sm">
                    <Check className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Role-based access for Institutions, Officers, and Admins</span>
                  </div>
                  <div className="flex items-start gap-gutter-sm">
                    <Check className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                    <span>On-premise Ollama LLM inference with zero external data leakage</span>
                  </div>
                  <div className="flex items-start gap-gutter-sm">
                    <Check className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Immutable previous-to-new state audit logs</span>
                  </div>
                  <div className="flex items-start gap-gutter-sm">
                    <Check className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Strict human-only authorization for financial releases</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-light-surface-container dark:bg-dark-surface-container border-t border-light-outline dark:border-dark-outline">
        <div className="max-w-7xl mx-auto px-gutter-xl py-gutter-xl flex flex-col sm:flex-row items-center justify-between gap-gutter-md text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-title text-title-md text-light-primary dark:text-dark-primary">FDR360</span>
            <span>·</span>
            <span>Institutional Security Deposit &amp; Regulatory Oversight Platform</span>
          </div>
          <div>Demonstration Interface · Synthetic Regulatory Records Only</div>
        </div>
      </footer>
    </div>
  );
};
