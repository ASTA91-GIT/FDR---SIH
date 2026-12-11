# FDR360 Design System (Stitch + Anti-Slop Standard)

## Direction
FDR360 is an institutional Fixed Deposit Receipt (FDR) regulatory oversight and document scrutiny platform aligned to the Google Stitch visual system and exact Color Hunt institutional palette. High-craft financial compliance workspace designed for AICTE scrutiny officers, institutional nodal officers, and administrators.

## Palette (Color Hunt Institutional System)
*Never invent competing hues or replace these tokens.*

- **Primary Deep Violet:** `#330072` (institutional anchor, structural authority)
- **Accent Vivid Violet:** `#8C0DCE` (active states, interactive highlights, dark-mode primary CTA `#A855F7` / `#8C0DCE`)
- **Warning / Discrepancy Orange:** `#EC5F0A` (flagging, 30-day alerts, OCR field discrepancies)
- **Gold Custody Accent:** `#F3B33E` (maturity highlights, verified custody seals, 60-day indicators)
- **Compliance Emerald:** `#10B981` (verified consensus, 90-day safe maturity, approval state)
- **Light Surfaces:** Canvas `#F8F7FA`, Elevated Card `#FFFFFF`, Border `#E2DEE9`, Primary Ink `#1A1025`, Secondary Ink `#5B4D6B`
- **Dark Surfaces:** Canvas `#120E1A`, Elevated Card `#1B1626`, Border `#2D2540`, Primary Ink `#F3EFF7`, Secondary Ink `#A89BB8`

## Typography
- **Primary Sans:** `Inter` (`font-sans`) for workspace labels, table cells, navigation, and headings.
- **Technical Monospace:** `Source Code Pro` / `JetBrains Mono` (`font-mono`) with `tabular-nums` for AICTE IDs, FDR numbers, IFSC codes, INR principal amounts, timestamps, and audit hashes.
- **Scale & Discipline:** Tight tracking on hero display headings; uppercase compact micro-labels (`text-[10px]` / `text-[11px] font-semibold tracking-wider uppercase`) only for field keys and table headers—never decorative spaced eyebrows.

## Grid & Spacing
- Strict 4px / 8px spatial rhythm (`p-4`, `p-6`, `gap-3`, `gap-4`, `gap-6`).
- Zero arbitrary magic pixel widths/margins (`mt-[37px]`, `p-[19px]`, etc.).
- Consistent card radius (`rounded-xl`, `rounded-lg`), sharp 1px borders (`border-[var(--border)]`), flat surface elevation without blurry glow halos.

## Icons & Visual Assets
- **Iconography:** Lucide React (`16px` / `20px`, `strokeWidth={1.5}`–`1.75`). Zero emojis in headings, labels, alerts, or badges.
- **Hero Interactive Surface:** Bespoke Canvas 2D 3D Treasury Custody Chronometer & Curved Security Bond (`Hero3DReveal.tsx`) revealed under an interactive cursor spotlight with zero idle cutout.

## Motion & Restraint
- Explicit property transitions only (`transition-colors`, `transition-[width]`, `transition-[height]`, `transition-opacity`, `transition-transform`).
- `transition-all` is banned across all components and pages.
- `animate-pulse` is permitted strictly on explicit skeleton loader elements (`Skeleton` / loading placeholders), never on resting status icons or CTAs.
- Standard UI easing: `cubic-bezier(0.2, 0, 0, 1)` (`duration-200`, `duration-surface-enter`).
- Zero `hover:scale` / `hover:scale-105` card bounce.

## Copy & Identity Standards
- Concise, factual regulatory copy. Zero marketing hype ("seamless", "revolutionize", "unlock", "effortlessly", "supercharge").
- Zero exclamation marks in system alerts, headers, or confirmation banners.
- Role-based institutional identities (`Scrutiny Officer`, `Institutional Nodal Officer`, `Platform Administrator`)—never fabricated personal names.
- Never use inline mid-dot separators (` · `) to fake lists; use flex gaps, structured metadata pills, or clean vertical dividers (`|`).

## Verification & Linting
Run the anti-slop check script (`scripts/lint-tells.sh`) and verify TypeScript (`tsc -b`), Vite build (`vite.js build`), and Django API tests (`backend/manage.py test fdr_api`).
