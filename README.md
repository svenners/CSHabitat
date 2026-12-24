# CSHabitat | The Renovation Hub

A cloud-ready multi-property renovation management web application replicating **The Renovation Hub** spreadsheet architecture with real-time budget rollup calculation, bilingual (English & Portuguese) engine, responsive trade schedules, attachments drawer for quotes/receipts, and a passkey-protected Admin Mode.

---

## 🏗 Architecture & Features

### 1. Multi-Property Renovation Engine
- **Manage Multiple Properties:** Create, switch between, edit, and delete independent renovation projects.
- **Template Cloning:** When adding a new property, you can clone the full 146-task schedule template across all 11 trade categories with zeroed actuals, or start with a blank canvas.
- **Header Property Switcher:** Instant dropdown in the top navigation bar to toggle between active properties. All budgets, tasks, and rollups update reactively per property.

### 2. Passkey-Protected Admin Mode
- **Security PIN Access:** Locked by default. Click **Admin PIN** in the header and enter the master access code (Default: `2026`).
- **Property Management:** Add new properties, edit client contact cards, adjust project addresses, and set project currencies (`EUR €`, `GBP £`, `USD $`).
- **General Settings & Profiles:** Customize the company/studio profile name and change the master access passkey at any time.

### 3. Self-Hosted VPS Deployment (Docker + Express + SQLite)
- Runs as a single Docker container (`node:22-bookworm-slim`) serving both the Vite React SPA and the Express + SQLite (`better-sqlite3`, WAL mode) API on `127.0.0.1:3001`.
- Supports both **Caddy `forward_auth` SSO** (`TRUST_PROXY_AUTH=true`) and built-in **email/password session auth** with first-run admin setup.
- Automated CI/CD via GitHub Actions (`.github/workflows/deploy.yml`) to deploy over SSH to the VPS.

### 4. Data Architecture & Seed Parser
- Pre-loaded with seed data from `/seed-data/Copy of The Renovation Hub.xlsx`:
  - **11 Categories:** `build`, `hardware`, `lighting`, `bathroom-ffe`, `bathroom-finishes`, `kitchen-ffe`, `kitchen-finishes`, `living-furniture`, `living-finishes`, `bedroom-furniture`, `bedroom-finishes`.
  - **146 Structured Tasks:** bilingual `taskName` (`en`/`pt`), bilingual `scope` (`en`/`pt`), contractor, budget, actual cost, drawing references, codes, external URLs, and attachments.
- **Reactive Calculation Engine:** Total Proposed Budget, Total Actual Cost, % Budget Used, Cost Difference, Biggest Cost Area, and interactive Focus Area drilldown.

### 5. Data Portability, Reporting & Charts
- **1-Click CSV Export:** Export category or property-wide renovation schedules directly to spreadsheet CSV with RFC 4180 escaping and UTF-8 BOM for Microsoft Excel.
- **Full Project Backup & Restore:** Export complete property projects to `.json` backup files and restore/import them on any workstation.
- **Interactive Budget Analytics:** Responsive SVG Proposed vs. Actual comparison bars and Cost Distribution Donut charts.
- **Printable Executive Summary:** `@media print` optimized layout for site meetings or saving clean one-page reports to PDF.

### 6. Workflow, Security & Theming
- **Bulk Task Operations:** Multi-select checkboxes to bulk-update status (Not Started, In Progress, Ordered, Delivered, Completed) or bulk delete.
- **Cost Overrun & Savings Badges:** Real-time visual variance tags (`+€X / +Y% over` or `-€X saved`) and sorting by highest cost overrun.
- **Hashed Security & Rate Limiting:** `scrypt` user password hashing, HMAC-SHA256 `HttpOnly` sessions, Caddy `forward_auth` SSO support, and SHA-256 Admin Mode PIN protection with rate limiting and 15-minute auto-lock.
- **Dark Mode & Accessibility:** System-aware theme toggle with full Tailwind dark styling, and Escape key dismissal across all modals and drawers.

---

## 🚀 Deploying to VPS (`habitat.charltonshaw.co.uk`)

See [SELF_HOSTING.md](./SELF_HOSTING.md) for the complete Docker Compose, Caddy HTTPS/SSO, and GitHub Actions SSH deployment guide.

---

## 🛠 Local Development & Testing

### Start Full-Stack Dev Server (Express + Vite Middleware)
```bash
npm run dev
```
Open [http://localhost:3001](http://localhost:3001).

### Run Typecheck & Automated Tests
```bash
npm run typecheck
npm test
```

### Build & Run Production Bundle
```bash
npm run build
NODE_ENV=production npm start
```

