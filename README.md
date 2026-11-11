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

### 3. Vercel & Firebase Deployment
- Fully configured for zero-config **Vercel** deployment via `vercel.json` with SPA routing and asset caching headers.
- Cloud-ready with **Firebase** (Firestore + Firebase Storage + Firebase Hosting) with automatic local persistent fallback.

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
- **Hashed Security & Rate Limiting:** SHA-256 passkey verification, rate limiting lockout protection (5 failed attempts), and 15-minute session auto-lock.
- **Dark Mode & Accessibility:** System-aware theme toggle with full Tailwind dark styling, and Escape key dismissal across all modals and drawers.

---

## 🚀 Moving & Deploying to Vercel

The application is pre-configured for Vercel with [vercel.json](file:///c:/Users/Svenners/Documents/CSHabitat/vercel.json).

### Method A: Connect via Vercel Dashboard (Recommended)
1. Push this repository to GitHub or GitLab.
2. In the [Vercel Dashboard](https://vercel.com/new), click **Add New... ➔ Project**.
3. Import your repository. Vercel will automatically detect:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. *(Optional)* In the **Environment Variables** section, add your Firebase keys if using live Firebase (otherwise it runs in local persistent mode).
5. Click **Deploy**.

### Method B: Deploy via Vercel CLI
```bash
# 1. Install Vercel CLI globally (if not already installed)
npm install -g vercel

# 2. Deploy from the project root
vercel

# 3. Deploy directly to production
vercel --prod
```

---

## 🛠 Local Development & Testing

### Start Dev Server
```powershell
npm run dev
```
Open [http://localhost:5173](http://localhost:5173).

### Run Automated Unit Tests (33 tests in 6 suites)
```powershell
npm test
```

### Build for Production
```powershell
npm run build
```
