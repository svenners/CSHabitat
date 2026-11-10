# CSHabitat Renovation Hub — User & Operator Training Manual

Welcome to the **CSHabitat Renovation Hub** training manual. This application is an enterprise-grade digital companion built to replace manual renovation spreadsheets with an interactive, cloud-ready, bilingual management system.

---

## 1. System Overview & Core Philosophy

The Renovation Hub centralizes all capital expenditures, contractor assignments, trade schedules, and documentation (quotes, receipts, specification sheets) for residential and commercial renovation projects.

```mermaid
flowchart TD
    Hub["The Renovation Hub (Dashboard)"] --> Gen["General Schedules\n(Build, Hardware, Lighting)"]
    Hub --> FFE["FF&E Schedules\n(Bathrooms, Kitchens, Living, Bedrooms)"]
    Hub --> Fin["Finishes Schedules\n(Paints, Tiles, Cladding, Cornices)"]
    
    Gen --> Tasks["Tasks & Line Items"]
    FFE --> Tasks
    Fin --> Tasks
    
    Tasks --> Calc["Reactive Calculation Engine\n(Totals, Variances, % Used, Area Rollups)"]
    Calc --> Hub
    
    Tasks --> Docs["Attachments & Links Drawer\n(Quotes, Receipts, Spec URLs)"]
```

### Key Audiences
- **Project Managers & Lead Architects:** Monitor high-level budget vs. actual variance, approve orders, and manage project milestone completion.
- **Contractors & Site Foremen:** View trade schedules on mobile devices, inspect scopes of work, and review drawing references on-site.
- **Interior Designers & Procurement Specialists:** Track furniture, fixtures, and finishes (FF&E), attach vendor quotations, and verify lead times.
- **Clients:** Transparent, real-time visibility into project budgets, remaining surplus, and milestone completion.

---

## 2. Navigation & Bilingual Engine

The application includes an integrated translation engine supporting **English (EN)** and **Portuguese (PT)** across every view, status badge, task name, and scope description.

### Header Controls
- **View Switcher:** Toggle between **Dashboard** (The Renovation Hub) and **Trade Schedules** (Line Item Worksheets).
- **Language Switcher (`EN 🇬🇧` / `PT 🇵🇹`):** Click the language button in the upper-right corner to toggle the interface. All labels, currency descriptions, and seed data terms translate instantly.
- **Cloud Sync Status:** Displays current connectivity to Firebase Firestore and local persistent cache.
- **Reset to Seed Data (`↺`):** Reverts the database back to the base state extracted from the project spreadsheets.

---

## 3. The Renovation Hub Dashboard

The Dashboard provides immediate visibility into project financial health and spatial cost allocation.

### 3.1. Project & Client Banner
- Displays project title, physical site address, client contact information, and primary project currency.

### 3.2. Spreadsheet Navigation Grid
Replicates the spreadsheet navigation matrix with three procurement groups:
1. **General:** *Build*, *Hardware*, *Lighting*.
2. **FF&E & Furniture:** *Bathroom FF&E*, *Kitchen FF&E*, *Living Furniture*, *Bedroom Furniture*.
3. **Finishes:** *Bathroom Finishes*, *Kitchen Finishes*, *Living Finishes*, *Bedroom Finishes*.

> Click any **`GO →`** button in this grid to jump straight to that trade schedule with all filters pre-applied.

### 3.3. Financial Metric Cards
1. **Total Budget Cost:** Baseline expenditure projection calculated across all trade sections.
2. **Total Actual Cost:** Invoiced, committed, and spent capital across all completed and in-progress items.
3. **Cost Difference:** 
   $$\text{Cost Difference} = \text{Proposed Budget} - \text{Actual Cost}$$
   - Displays green **▼ Under Budget** when surplus remains.
   - Displays red **▲ Over Budget** when expenditures exceed the baseline.
4. **Budget Used %:** Visual progress meter indicating financial consumption.
5. **Biggest Cost Area:** Automatically identifies the trade category with the highest capital allocation.
6. **Focus Area Cost:** Interactive dropdown allowing operators to query any specific category or trade cost immediately without leaving the hub.

### 3.4. Overall Summary Table
- Itemized comparison of all 11 categories.
- Columns: *Category*, *Proposed Budget*, *Actual Cost*, *% Budget Used* (with colored progress indicator), and *Remaining Budget*.
- Quick action to jump directly to any category's schedule.

### 3.5. Area Summaries & Granular Room Breakdowns
- **Category Summary:** Macro rollups across *FF&E*, *Furniture*, *Finishes*, *Build*, and *Hardware & Lighting*.
- **Area Summary:** Spatial distribution across physical architectural zones: *Build*, *Kitchen*, *Bathroom*, *Bedrooms*, and *Living*.
- **Room & Trade Breakdowns:** Interactive tabs breaking down costs per room:
  - **Build (11 Stages):** Preliminaries, Demolition, Groundworks, Roof, Windows, Internal Construction, Plumbing, Electrical, Ventilation, External Works, Handover.
  - **FF&E Rooms:** Powder Room, Master En-Suite, Bathrooms 1–3, Kitchen, Pantry, Utility.
  - **Furniture Rooms:** Dining, Living, Home Office, Master Bedroom, Bedrooms 2–5.
  - **Finishes Rooms:** Granular surface finishes across each zone.

---

## 4. Trade Schedules & Mobile Card View

The **Trade Schedules** view serves as the operational execution engine.

### 4.1. Category Tabs & Quick Summary Bar
- Switch between all 11 trades at the top.
- The summary bar displays the active trade's *Proposed Budget*, *Total Actual Cost*, *Remaining Balance*, and *% Utilized*.

### 4.2. Search, Section & Status Filters
- **Real-Time Search Bar:** Search by task name, scope, contractor, brand, drawing reference, or product code.
- **Section Dropdown:** Filter by specific room or construction phase (e.g., *Demolition*, *Pendant Lights*, *Master En-Suite*).
- **Status Filter:** Filter tasks by lifecycle stage:
  - `Not Started` — Planning and specification phase.
  - `In Progress` — Active on-site labor or structural execution.
  - `Ordered` — Purchase order dispatched to supplier.
  - `Delivered` — Materials received on-site and verified.
  - `Completed` — Installed, tested, and approved.

### 4.3. Desktop View (High-Density Interactive Table)
Designed for desktop operators and quantity surveyors:
- Direct visibility of task descriptions, drawing references (e.g. `A-102`), quantities, unit prices, and contractor names.
- Document and URL counter pill: Click to open the **Attachments & Links Drawer**.
- Inline task edit and delete buttons.

### 4.4. Mobile View (Swipeable Contractor Cards)
Designed for site foremen and tradespeople walking the site with phones or tablets:
- Touch-responsive carousel displaying one task per card.
- High-contrast visual pills for budget vs. actual cost.
- Expandable scope and specification details.
- Quick horizontal thumbnail strip to jump between tasks.
- Single-tap access to open attached drawings, quotes, or receipts.

---

## 5. Attachments, Receipts & Supplier Links Drawer

Every line item features a dedicated slide-out drawer for document and link management.

### 5.1. Adding Supplier & Specification Links
1. Open the drawer for any task.
2. Under **Add Supplier / Spec URL**, paste or type any website or product link (e.g., `https://www.busterandpunch.com` or `https://porcelanosa.com`).
3. Click **Add Link**. The link is validated and added to the task with a direct external launch icon.

### 5.2. Uploading Quotes and Receipts
1. In the file uploader section, select the document type:
   - **Quotes:** Vendor estimates, contractor tender sheets, pro-forma invoices.
   - **Receipts:** Proof of payment, merchant receipts, delivery dockets.
2. Drag and drop your file into the dashed dropzone, or click anywhere inside to browse your device.
3. Supported file formats: `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp` (up to 25MB).
4. Watch the upload progress meter complete.

### 5.3. Managing & Previewing Attached Documents
- **Filter Tabs:** Filter the gallery by **All**, **Quotes**, or **Receipts**.
- **Image Previews:** Image uploads automatically generate an inline visual card.
- **PDF Documents:** Formatted with document icon, exact file size (e.g. `2.4 MB`), and upload timestamp.
- **Preview Button:** Opens the original document in a new tab for inspection.
- **Delete (`🗑`):** Removes the attachment from Firestore and storage after confirmation.

---

## 6. Mathematical Formulas Reference

The application calculates metrics reactively using the standard formulas from *The Renovation Hub*:

| Metric | Mathematical Formula |
| :--- | :--- |
| **Total Proposed Budget** | $$\sum_{c \in \text{Categories}} c.\text{proposedBudget}$$ |
| **Total Actual Cost** | $$\sum_{t \in \text{Tasks}} t.\text{actualCost}$$ |
| **Cost Difference** | $$\text{Total Proposed Budget} - \text{Total Actual Cost}$$ |
| **% Budget Used** | $$\frac{\text{Total Actual Cost}}{\text{Total Proposed Budget}} \times 100$$ |
| **Category Remaining** | $$c.\text{proposedBudget} - \sum_{t \in \text{Tasks}_c} t.\text{actualCost}$$ |
| **FF&E Macro Group** | $$\text{Cost}_{\text{bathroom-ffe}} + \text{Cost}_{\text{kitchen-ffe}}$$ |
| **Furniture Macro Group** | $$\text{Cost}_{\text{living-furniture}} + \text{Cost}_{\text{bedroom-furniture}}$$ |
| **Finishes Macro Group** | $$\text{Cost}_{\text{bathroom-finishes}} + \text{Cost}_{\text{kitchen-finishes}} + \text{Cost}_{\text{living-finishes}} + \text{Cost}_{\text{bedroom-finishes}}$$ |
| **Hardware & Lighting** | $$\text{Cost}_{\text{hardware}} + \text{Cost}_{\text{lighting}}$$ |
| **Kitchen Zone Area** | $$\text{Cost}_{\text{kitchen-ffe}} + \text{Cost}_{\text{kitchen-finishes}}$$ |
| **Bathroom Zone Area** | $$\text{Cost}_{\text{bathroom-ffe}} + \text{Cost}_{\text{bathroom-finishes}}$$ |

---

## 7. Operational Troubleshooting & FAQs

### Q: Does the app work offline or without active Firebase credentials?
> Yes. The app contains a built-in Local/Cloud-Ready persistence engine. If Firebase environment keys are not configured, it transparently stores data in the browser's persistent storage, simulates file uploads via DataURLs, and allows complete CRUD functionality. Once live Firebase credentials are added to `.env`, it automatically switches to Cloud Firestore and Firebase Storage.

### Q: What if budget figures don't match after manual test edits?
> Click the **Reset to Seed Data** (`↺`) button in the top navigation bar. This re-syncs all 11 categories and 146 line items with the baseline numbers from `/seed-data/Copy of The Renovation Hub.xlsx`.

### Q: How do I export or print schedules for contractors?
> Use your browser's Print dialog (`Ctrl + P` / `Cmd + P`). The table is configured with responsive CSS to format cleanly into PDF reports suitable for contractor tenders.
