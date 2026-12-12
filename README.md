<p align="center">
  <img src="docs/fdr360-logo.svg" alt="FDR360 Logo" width="72" height="72" />
</p>

# FDR360 — Fixed Deposit Receipt Management & Regulatory Intelligence Platform

![FDR360 Animated Regulatory Banner](docs/fdr360-banner.svg)

FDR360 is a full-stack regulatory deposit oversight application for managing institutional Fixed Deposit Receipts (FDRs), multi-engine OCR verification, discrepancy resolution, officer scrutiny, maturity & renewal workflows, release clearances, and local RAG-assisted regulatory guidance.

---

## Animated Verification Pipeline

![FDR360 Animated Verification Pipeline](docs/fdr360-workflow.svg)

```mermaid
flowchart LR
  A["Institution Submission<br/>(Certificate + Bank Letter)"] --> B["3-Engine OCR Extraction<br/>(PyMuPDF / Tesseract / Consensus)"]
  B -->|Field Conflict| C["Discrepancy Queue<br/>(Clarify / Escalate / Resolve)"]
  B -->|Verified Fields| D["Officer Scrutiny<br/>(Rule Engine + Ollama RAG Advisory)"]
  C --> D
  D -->|Approved| E["Active Portfolio &<br/>Maturity Monitoring (30/60/90d)"]
  E --> F["Renewal / Replacement<br/>(Old-to-New Lineage)"]
  E --> G["5-Stage Release / Refund<br/>(Officer-Only Sign-Off)"]
```

---

## Animations, Motion & Micro-Interactions

FDR360 implements restrained, functional UI motion defined in `frontend/tailwind.config.js` and `frontend/src/index.css`:

| Interaction | Implementation | Timing & Accessibility |
| :--- | :--- | :--- |
| **3D Hero Cursor-Reveal (Custody Chronometer & Curved Bond)** | `Hero3DReveal.tsx` renders a bespoke 5-layer 3D **Treasury Custody Chronometer & Curved Security Bond Ribbon** (octagonal bolted vault housing, 32-flute extruded mechanical dial with 10-year lock-in arc, curved 3D cylindrical bond ribbon wrapping across the front, raised 12-tooth brass custody seal, and 3 optical OCR scrutiny calipers) inside a spring-lerped multi-blob cursor aperture on HTML5 `<canvas>` | Smooth `requestAnimationFrame` spring-lerp + capture-phase pointer tracking |
| **Motion Design Tokens** | `duration-state-change` (`120ms`, `ease-out`), `duration-surface-enter` (`200ms`, `cubic-bezier(0.2, 0, 0, 1)`), `duration-surface-exit` (`150ms`, `cubic-bezier(0.3, 0, 1, 1)`) | Consistent across buttons, filters, and drawers |
| **Collapsible Sidebar & Mobile Drawer** | Smooth width transition (`w-60` ↔ `w-16`) in `AppShell.tsx` with responsive slide-over drawer below `lg` | `transition-[width] duration-surface-enter` |
| **Dashboard Metric Bars** | Smooth bar width & height fills in `InstitutionDashboard.tsx` for Status Distribution, Maturity Timeline, and Deposit Over Time | `transition-[width] duration-200`, `transition-[height] duration-200` |
| **OCR Document Transform Controls** | Live CSS `scale()` zoom (`70%–140%`) and `rotate()` (`90°` increments) in `OCRVerificationWorkspace.tsx` | `transition-transform duration-150` |

---

## Design System & Visual Identity

The UI follows the Google Stitch design specification and the engineering rules documented in [`DESIGN.md`](DESIGN.md):

- **Brand Logo & Identity:** Custom geometric **FDR360** emblem ([`docs/fdr360-logo.svg`](docs/fdr360-logo.svg), [`BrandLogo.tsx`](frontend/src/components/BrandLogo.tsx), and [`favicon.svg`](frontend/public/favicon.svg)) built with a `#330072` vault plate, `#8C0DCE` border, `#F3B33E` 360-degree oversight arc, `#EC5F0A` discrepancy beacon, and white custody ledger-check monogram.
- **Brand Color Palette:**
  - Deep Purple: `#330072` (primary navigation anchors, headings, primary buttons)
  - Purple: `#8C0DCE` (secondary actions, focus rings, AI indicators)
  - Warm Orange / Amber: `#EC5F0A` (pending actions, maturity alerts, warnings)
  - Gold / Coral Accent: `#F3B33E` (secondary highlights, portal branding accents)
  - Semantic Status: `#27845B` (verified / approved) and `#C43C4E` (discrepancy / error / rejection)
- **Typography & Craft:** `Inter` (UI, headings, dense financial tables) and `Source Code Pro` (FDR numbers, AICTE Permanent IDs, OCR comparisons, `tabular-nums` INR currency amounts). Explicit CSS property transitions only, consistent loading skeleton rows, recoverable error banners (`PageFeedback.tsx`), and role-based operator labels.
- **Themes & Interaction:** Full Light Mode (`#F8F7FA` / `#FFFFFF`) and Dark Mode (`#120E1A` / `#1B1626`) support, collapsible 240px/64px sidebar, mobile navigation drawer, and pointer-following hero spotlight layer (`.hero-reveal-layer`) with reduced-motion and touch-device fallbacks.

---

## Tech Stack

### Frontend (`frontend/`)
- **React** `^18.3.1` + **TypeScript** `~5.6.2`
- **Vite** `^5.4.11` (with `/api` and `/media` dev proxy to Django)
- **React Router** (`react-router-dom` `^6.28.0`)
- **Tailwind CSS** `^3.4.16` + `@tailwindcss/forms` `^0.5.9`
- **Lucide React** (`lucide-react` `^0.469.0`)

### Backend (`backend/`)
- **Python** `3.14.7`
- **Django** `6.1.4` + **Django REST Framework** `3.18.3` + `django-cors-headers` `4.9.0`
- **SQLite** (`backend/db.sqlite3`)
- **Authentication & RBAC:** DRF `TokenAuthentication` with custom `User` roles (`INSTITUTION`, `OFFICER`, `ADMIN`)

### OCR, Document Processing, Exports & Local AI
- **OCR & Extraction:** `pymupdf` (`fitz`), `pillow`, and `pytesseract` (wired to local Tesseract binary when installed), with runtime availability checks for `easyocr` and `paddleocr`.
- **Exports:** `reportlab` for formatted PDF regulatory reports and Python `csv` for CSV exports.
- **Regulatory AI (Conversational RAG):** Multi-turn local **Ollama `/api/chat`** integration (`http://127.0.0.1:11434`, IPv4-normalized, `num_ctx: 2048`, `keep_alive: 30m`) with automatic background startup and GPU/RAM model pre-warming (`FdrApiConfig.ready()` in `backend/fdr_api/apps.py`) plus automatic indexed SQLite clause retrieval fallback over `RegulatoryClause` records when Ollama is unavailable.

---

## Project Structure

```text
FDR/
├── backend/
│   ├── config/              # Django project settings & root URL routing
│   ├── fdr_api/             # Models, serializers, permissions, OCR/RAG services, views, tests
│   │   ├── apps.py          # Auto-starts & pre-warms local Ollama on backend boot
│   │   └── management/commands/seed_fdr360.py
│   └── manage.py
├── docs/
│   ├── fdr360-banner.svg    # Animated regulatory hero & palette SVG
│   ├── fdr360-logo.svg      # Official FDR360 geometric SVG emblem
│   └── fdr360-workflow.svg  # Animated 4-stage verification pipeline SVG
├── frontend/
│   ├── public/favicon.svg   # Browser tab emblem
│   ├── src/
│   │   ├── components/      # AppShell, BrandLogo, Hero3DReveal, PageFeedback, StatusBadge, ConfirmModal
│   │   ├── context/         # AuthContext, ThemeContext
│   │   ├── pages/           # All 15 Stitch screens converted to React + TypeScript
│   │   ├── api.ts           # Fetch & file download client
│   │   ├── types.ts         # Shared TypeScript interfaces
│   │   └── App.tsx          # Application router & protected routes
│   ├── tailwind.config.js   # Stitch color, typography, spacing & motion tokens
│   └── vite.config.ts
├── scripts/lint-tells.sh    # Anti-slop UI linter rules
├── DESIGN.md                # Design system & UI craft specification
├── start.ps1                # One-command launcher (Ollama + Django + Vite)
└── README.md
```

---

## Implemented Screens & Routes

| Route | Screen | Key Capabilities |
| :--- | :--- | :--- |
| `/` | Landing Page | Hero cursor-reveal FDR schematic, capabilities, 3-step workflow, governance controls |
| `/login` | Sign In | Split auth layout, password visibility toggle, quick demo role selector, forgot-password modal |
| `/dashboard` | Institution Dashboard | 6 live KPI cards, 3 portfolio charts, searchable/filterable table, CSV export, pagination |
| `/fdr-repository` | FDR Repository | 8-control dense filter bar, 11-column table, slide-over record detail drawer, CSV export |
| `/submit-fdr` | Submit New FDR | Multi-section form, multipart certificate/bank-letter upload, automatic OCR extraction |
| `/ocr-verification` | OCR Verification Workspace | Zoom/rotate/page document viewer, 3-engine OCR comparison, 10 editable fields, flag/re-upload modals |
| `/discrepancies` | Discrepancy Management | 4 KPIs, type filter, side comparison panel, resolution notes, audit history, resolve/escalate |
| `/scrutiny` | Officer Scrutiny Workspace | Priority queue, rule-engine findings, AI advisory panel, mandatory notes, officer sign-off modal |
| `/maturity` | Maturity Monitoring | Clickable 5-bucket summary, interactive monthly calendar, institution-filtered obligations |
| `/renewals` | Renewal & Replacement | Old-to-new FDR lineage card, replacement submission modal, approval workflow, history table |
| `/releases` | Release / Refund Requests | AI governance banner, 5-stage workflow stepper, toggleable clearances, manual release sign-off |
| `/assistant` | Regulatory AI Assistant | Advisory banner, suggested prompts, RAG chat with clause citations, searchable corpus modal |
| `/reports` | Reports & Analytics | Date/institution filters, 8 live report modules, bank breakdown, CSV & PDF exports |
| `/audit-logs` | Audit Logs | Searchable/date-filterable immutable ledger, previous-to-new state diffs, CSV export |
| `/administration` | System Administration | Live Ollama/OCR/system health telemetry, institution registration, RBAC user roles, rule settings |

---

## Local Setup & Running

### First-Time Database & Dependency Setup

Run once from the project root (`FDR/`):

```powershell
.\.venv\Scripts\python.exe backend\manage.py migrate
.\.venv\Scripts\python.exe backend\manage.py seed_fdr360
cd frontend
npm install
cd ..
```

### Option A: One-Command Full Stack (Recommended on Windows)

From the project root (`FDR/`):

```powershell
.\start.ps1
```

This launches local **Ollama** (if installed), the **Django API** (`http://127.0.0.1:8000`), and the **Vite dev server** (`http://127.0.0.1:5173`).

### Option B: Run Backend & Frontend in Separate Terminals

#### 1. Backend + Auto-Started Local LLM (Terminal 1, from `FDR/`)

```powershell
.\.venv\Scripts\python.exe backend\manage.py runserver 127.0.0.1:8000
```

> Running `runserver` automatically detects local `ollama.exe`, starts `ollama serve` in the background if stopped, and pre-warms `llama3.2:3b` on your GPU (`num_ctx: 2048`, `keep_alive: 30m`). Set `FDR360_AUTO_START_OLLAMA=0` to disable auto-start.

#### 2. Frontend (Terminal 2, from `FDR/frontend/`)

```powershell
cd frontend
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173
```

> Invoke Vite directly via `node` rather than `npm run dev` on Windows if the repository path contains `&` (such as `WORK & CODING`), since `.cmd` wrapper scripts split on `&`.

### Open the App

Visit **`http://127.0.0.1:5173/`** and sign in at `/login` (or use the quick-fill role cards on the login page).

---

## Demo Accounts & Role Permissions

The `seed_fdr360` command provisions three accounts across the RBAC tiers:

| Role | Email / Login ID | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Scrutiny Officer** (`OFFICER`) | `officer@aicte-india.org` | `FDR360Officer@2026` | View all institutions, verify OCR fields, resolve discrepancies, approve/reject scrutiny, renewals, and releases |
| **Institution Nodal Officer** (`INSTITUTION`) | `institution@niet-pune.edu.in` | `FDR360Demo@2026` | Scoped to NIET Pune; submit FDRs, confirm institution fields, submit clarifications, request renewals/releases |
| **Platform Administrator** (`ADMIN`) | `admin@aicte-india.org` | `FDR360Admin@2026` | Full access including institution registration, user role assignments, and regulatory rule settings |

---

## Verification & Tests

Run the Django API, RBAC, auto-start & RAG test suite (8 tests):

```powershell
.\.venv\Scripts\python.exe backend\manage.py test fdr_api
```

Run the TypeScript compiler check, Vite production build, and anti-slop UI check:

```powershell
Push-Location frontend
node node_modules/typescript/bin/tsc -b
node node_modules/vite/bin/vite.js build
Pop-Location
bash scripts/lint-tells.sh frontend/src
```
