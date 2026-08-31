# Xinto (MVP)

Cross-border trade + payment workflow demo for the India → Singapore export
corridor, built to the process flow in
[`docs/NiryatPay_PRD_v1_Jul2026.docx`](docs/NiryatPay_PRD_v1_Jul2026.docx)
(Product Requirements Document, NiryatPay Technologies Pvt Ltd, July 2026).
Branding is Xinto's own; the journey, personas, and feature set follow the
PRD's "Locked MVP Journey" (§1.3): **Tirupur knitwear exporter → Singapore
buyer → escrow-visible SGD payment → delivery confirmation → INR credit +
e-FIRC.**

Mock services only — no real bank, no real payment rail, no real money
movement. Single currency: **SGD**, per the PRD's Phase 1 scope (F6.5 —
multi-currency is explicitly Phase 3).

## Stack

- `/client` — React 18 + TypeScript + Vite + Tailwind CSS, TanStack Query, React Router, `src/api.ts` REST wrapper.
- `/server` — Node.js + Express + TypeScript, in-memory store seeded on boot.
- `/types` — shared domain types (npm workspace, imported by both client and server).

This is the PRD's own "start simple, scale deliberately" principle (§4.1)
taken literally: a modular monolith serving both the API and the built SPA
from one process, with mock services behind interfaces so a real bank
partner integration (Virtual Account API, FX desk, FIRC/EDPMS filing — §4.4)
can swap in later without touching call sites. The PRD's pre-MVP prototype
used Spring Boot + MySQL (§4.2, "foundation only, not deployed"); this build
uses the already-working Node/React stack instead, since it gets a complete,
testable, end-to-end journey working now rather than a partial Java
foundation.

## Setup

```bash
npm install
npm run dev
```

- Server: http://localhost:4000 (health check at `/api/health`)
- Client: http://localhost:5173 (proxies `/api/*` to the server)

Open http://localhost:5173 — it opens the marketing landing page. Click
**Register** or **Login** (cosmetic demo gate — no real password auth in
this MVP; the login form is prefilled with `neelk6789@yahoo.com` /
`hello` and submitting either form just drops you into the exporter
dashboard) to reach the app. From there, switch to **Admin** via the top
bar (same demo credentials, `neelk6789@yahoo.com` / `hello`, prefilled), or
open a buyer's magic link (copy it from an order's detail page, or the
orders list) to see the no-login buyer portal.

## Verifying

```bash
npm run build          # typechecks + builds types, server, client
npm run test -w server # state machine, escrow lifecycle, FX math, full workflow
```

Click-through of the PRD's locked MVP journey:

1. **Exporter → Onboarding** (PRD F1) — business registration, director KYC
   (PAN + a stubbed Aadhaar OTP checkbox), bank account linking. Submitting
   creates a **new** exporter with their own **new, unique** virtual SGD
   account (F2.1) and switches the whole app to reflect them — the seed
   exporter (Mehta Knitwear) arrives already onboarded through this exact
   same `completeOnboarding()` service. See "Multiple exporters" below.
2. **Admin** (`/admin`, F10.1–F10.2) → approve KYC if needed, note the seed
   data (7 active orders, 1 open dispute, 1 AML screening case, 1 unmatched
   virtual-account credit).
3. **Exporter → Orders** (F3) → open a `Created` order → generate the
   proforma invoice (F3.2) → generate all 4 shipping documents in order
   (F3.5) → "Mark payment awaited" (F3.4).
4. Copy the order's **buyer magic link** (F9.1 — no login required) → open
   it → "Simulate payment (demo)" (F2.4, F4.1) → funds move into escrow.
5. Back in the exporter view, "Mark shipped" (only enabled once all shipping
   docs are confirmed).
6. On the buyer link, "Confirm delivery" (F9.3, F5.2) → one action chains
   escrow release (F4.2) → FX settlement + INR credit (F6) → e-FIRC/eBRC/
   EDPMS filed (F7) → order Completed — all visible in **Admin → Audit
   trail** (F4.7, F10.6).
7. Try the dispute path (F5.3/F4.5) on another `InEscrow`/`Shipped` order
   from the buyer link, then resolve it (back into flow) or refund it from
   the order's detail page.
8. **Admin → Reset demo data** restores the original seed at any time.

## Production build / Render deploy

Single-service deploy: the server serves both the API and the built client.

```bash
npm run build
npm run start   # node server/dist/index.js, serves client/dist + /api/*
```

`render.yaml` configures this as a single Render web service
(`npm install && npm run build` / `npm run start`, health check on
`/api/health`).

## Domain model

`TradeOrder` state machine (the spine — matches PRD F3.4's order-status
progression and F8.2's payment timeline):

```
Created → PaymentAwaited → InEscrow → Shipped → DeliveryConfirmed → FxSettled → Completed
                               │
                               └──> Disputed ──> (resolved → back into flow) | Refunded
```

Every transition goes through `server/src/domain/orderStateMachine.ts` (pure,
guarded, throws on illegal jumps) via `orderService.transitionOrder`, which
always appends an immutable `AuditEvent` (PRD F4.7 — escrow audit trail).
Mock services — `PaymentGateway`, `EscrowService`, `FxService`,
`ComplianceService`, `KycService`, `Notifier` — each live behind a
TypeScript interface in `server/src/services/interfaces`, with mock
implementations in `server/src/services/mocks`, composed once in
`server/src/services/container.ts` so a real bank-partner integration
(PRD §4.4/F11) can swap in later without touching call sites.

## REST endpoints

```
GET  /api/health
GET  /api/orders                              (status filter + search)
GET  /api/orders/:ref
POST /api/orders
POST /api/orders/:ref/transition
GET  /api/exporter/dashboard
GET  /api/exporter/virtual-account
GET  /api/exporter/buyers
POST /api/exporter/onboarding
POST /api/orders/:ref/invoice
POST /api/orders/:ref/shipping-docs/:type/generate
GET  /api/buyer/:token
POST /api/buyer/:token/pay
POST /api/buyer/:token/confirm
POST /api/buyer/:token/dispute
GET  /api/admin/overview
POST /api/admin/kyc/:id/approve
POST /api/admin/reset
```

## What's in scope vs. out of scope (mapped to the PRD)

**Implemented** (PRD feature IDs in parentheses):

- Exporter onboarding: business registration, director KYC (PAN + stubbed
  Aadhaar OTP), bank account linking, an editable onboarding wizard (F1.1–F1.3)
- Virtual SGD account provisioning + display, linked at onboarding (F2.1, F2.2)
- Trade order creation, proforma invoice, order status tracking, shipping
  document attachment (F3.1, F3.2, F3.4, F3.5)
- Two-layer escrow: hold on receipt, visibility to both sides, a condition
  engine (delivery confirmation), dispute handling, immutable audit trail
  (F4.1–F4.3, F4.5, F4.7)
- Delivery confirmation + buyer no-login confirm/dispute flow (F5.1–F5.3)
- FX conversion at a transparent spread, INR credit, FX savings summary
  (F6.2–F6.4)
- Automated e-FIRC generation, eBRC linkage, EDPMS reporting (F7.1–F7.3)
- Exporter home dashboard, payment status timeline, buyer management
  (F8.1, F8.2, F8.6)
- Singapore buyer portal: payment instructions, status visibility, delivery
  confirmation, dispute button — all no-login (F9.1–F9.4)
- Admin/ops panel: exporter view, KYC review, payment/escrow monitoring,
  dispute management, compliance monitoring (F10.1–F10.4, F10.6)

**Explicitly out of scope for this MVP** (per the PRD's own phasing):

- Real bank partner integration, webhooks, FX desk, FIRC/EDPMS APIs (F11) —
  all mocked
- Multi-currency (F6.5 is Phase 3) — this build is SGD-only by design
- WhatsApp/SMS notifications (F8.3), statement PDFs (F8.5), referral program
  (F8.7) — console-logged or omitted
- Real JWT/session auth, MFA, PCI-DSS — Login/Register/Admin are cosmetic
  gates only, matching the PRD's own "Payment Gateway, not PA-CB" posture of
  keeping this thin in Phase 1–2
- Document vault / OCR, GST refund assistance, SOFTEX filing, re-KYC
  triggers, account dormancy management — all P1/P2 or Phase 3 in the PRD

## Multiple exporters, each with their own virtual account

There's no real login/session in this demo, so "the exporter" the dashboard,
orders list, and order-creation reflect is whichever one **most recently
completed onboarding** (`Store.createExporter()` sets it as current — see
`server/src/store/store.ts`). Submitting the onboarding wizard always
creates a brand-new `Exporter` row and provisions a brand-new virtual SGD
account for them (`onboardExporter()` in `onboardingService.ts`) — never
edits an existing one and never reuses an account.

This needed real scoping, not just a new account number to display:

- **Every `TradeOrder` now carries an `exporterId`.** It's stamped at
  creation (`orderCreationService.ts`) from whichever exporter is active at
  that moment, and never changes afterward.
- **Escrow, invoices, and the buyer portal all resolve *the order's own*
  exporter** (`Store.getExporterById(order.exporterId)`), not whichever
  exporter is currently active. This matters: if exporter A has an order
  sitting `InEscrow` and exporter B then onboards, B becomes "active" — but
  A's buyer-facing payment instructions, and the escrow release when that
  buyer confirms delivery, must still point at A's account, not B's. Getting
  this wrong would silently move money into the wrong exporter's virtual
  account.
- **The exporter-facing dashboard and orders list are scoped to the active
  exporter's own orders** (`GET /api/exporter/dashboard`, `GET /api/orders`,
  `GET /api/orders/:ref` all filter by `exporterId`) — a freshly onboarded
  exporter sees a genuinely empty workspace, not the previous exporter's
  seed data.
- **Admin stays global**, per the PRD's own description of the ops panel
  (F10.1: "View all onboarded exporters", F10.3: "escrow positions across
  all exporters") — `GET /api/admin/overview` now returns `exporters: []`
  (every exporter ever onboarded) alongside the existing `exporter` (whoever
  is currently active), and the admin UI lists all of them with the active
  one highlighted.

Verified live: onboarded a second exporter (Coastal Handicrafts) after the
seeded Mehta Knitwear — the dashboard immediately switched to Coastal with
a fresh account and zero orders, while Mehta's 8 seed orders and 152,900 SGD
escrow stayed exactly as they were (confirmed via admin overview, which
still listed both). Created a new order under Coastal and pushed it through
payment — it credited Coastal's account (3,000 SGD), not Mehta's. Then
fetched a *pre-existing* Mehta order's buyer portal by its magic link while
Coastal was active — it still showed Mehta's own account number, not
Coastal's, confirming escrow/buyer-portal resolution is order-scoped, not
"whichever exporter is active right now" scoped. `POST /api/admin/reset`
still restores the exact original single-exporter seed state afterward.

**Buyers are exporter-scoped too** (PRD F8.6 — "Add, edit, and deactivate
buyer profiles"): `Buyer` now carries an `exporterId`, seeded buyers belong
to the seed exporter, and a new **Buyers** page
(`client/src/pages/exporter/Buyers.tsx`, `POST /api/exporter/buyers`) lets
each exporter add their own. A freshly onboarded exporter starts with zero
buyers, not the previous exporter's contact list — "New order"'s buyer
picker shows a prompt to add one first when the list is empty.
`orderCreationService.ts` also rejects a `buyerId` that belongs to a
different exporter, so one exporter can't accidentally (or deliberately)
create an order against another exporter's buyer. Not built: editing or
deactivating a buyer, and the "average payment time" stat from F8.6 — the
Buyers page shows total business done and last order date instead.

## Magic links survive redeploys

Every buyer/order magic-link token (`buyerToken`, `portalToken`) is derived
deterministically from a stable value (the order reference, the buyer name)
via SHA-256, instead of `crypto.randomUUID()`. The in-memory store reseeds
from scratch on every server boot — a random token would silently go stale
on every redeploy or restart, breaking any link you'd bookmarked or shared.
A deterministic token stays valid for a *seeded* demo order forever. This is
not meant as real security — it's a stable-but-guessable-if-you-know-the-
scheme identifier, appropriate for a demo link, not a production secret.

## Known limitations (MVP scope)

- No visual/browser testing beyond what's noted in commit messages — click
  through it yourself before relying on it for a demo.
- Login/Register/Admin are cosmetic gates only (see above).
- "Received this month" / "FX saved this month" on the dashboard are computed
  live from FX settlements that happen during the current server session.
