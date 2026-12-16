# Grand Indonesia — Vertical Transit Maintenance & Operations Platform (Portfolio Demo)

An open-source full-stack building operations platform for managing **elevator and escalator maintenance**, call center incident lifecycles, preventive maintenance (PM) schedules, spare part replacement analytics, and vendor SLA/KPI compliance.

> **Portfolio & Dummy Data Notice:** This repository is a sanitized open-source portfolio edition branded for **Grand Indonesia**, using **100% fictional dummy data**. All zones (**North Wing**, **South Wing**, **Central Atrium**), vendors (**ApexLift**, **Vertex**, **Kinetix**), units, tickets, users (`@grandindonesia.demo`), and SLA clauses are synthetic sample data generated solely for demonstration — no real internal records, credentials, or contracts are included.

---

## Key Capabilities

- **Call Center Incident Lifecycle**: End-to-end ticket reporting, technician dispatch, handover summary generation, approval/rejection workflows, reopen history, and aging analytics.
- **Breakdown & Category Analytics**: Interactive daily trends, monthly breakdown calendar heatmaps, root-cause error code tracking (`E01`–`E20`), and unit health classifications.
- **Preventive Maintenance (PM) Management**: Monthly PM planning schedules across all 60 sample vertical transit units, structured inspection checklists, findings logs, and automated schedule compliance tracking.
- **Part Replacement Tracking**: Multi-source spare part consumption logging (Call Center, Preventive, and Corrective), component distribution charts, and replacement timelines.
- **Vendor KPI & SLA Monitoring**: Configurable SLA evaluation engine across 4 fictional vendor scopes (`apex-elevator`, `vertex-elevator`, `kinetix-elevator`, `kinetix-escalator`) with scorecard views, penalty estimators, and audit trails.
- **Role-Based Access Control (RBAC)**: Distinct permissions for `Admin`, `Coordinator`, `Technician`, and `Vendor` roles, supporting JWT HTTP-only cookie sessions and optional Firebase Google Sign-In.
- **Excel (.xlsx) Reporting**: Multi-sheet operational exports filtered by date range, vendor, status, and module.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Motion, Lucide Icons, Vite |
| **Backend** | Node.js, Express, TypeScript (`tsx`), Helmet, Rate Limiting, ExcelJS |
| **Database** | PostgreSQL with Drizzle ORM (`drizzle-orm` & `drizzle-kit`) |
| **Authentication** | JWT (`jsonwebtoken` + `bcryptjs` + HTTP-only cookies) & optional Firebase Auth |

---

## Dummy Demo Dataset

The built-in demo seeder (`server/initialData.json` + `server/seed.ts`) populates a realistic medium-scale dummy dataset:

- **60 Sample Vertical Transit Units**: 28 Elevators + 32 Escalators across `North Wing`, `South Wing`, and `Central Atrium`
- **4 Fictional Vendor Scopes**: `ApexLift` (10 Elevators), `Vertex` (10 Elevators), `Kinetix Lift` (8 Elevators), `Kinetix Esc` (32 Escalators)
- **80 Sample Maintenance Tickets** across Open, Pending Approval, Approved, and Closed workflows
- **14+ Spare Part Replacements**, **22 Preventive Maintenance Reports**, and **60 Monthly PM Schedules**
- **16 Generic Industry SLA/KPI Rules** (`APX-01..04`, `VTX-01..04`, `KNX-L01..04`, `KNX-E01..04`)

### Demo Accounts (1-Click Auto-Fill on Login Screen)

| Role | Email | Password | Capabilities |
| --- | --- | --- | --- |
| **Admin** | `admin@grandindonesia.demo` | `DemoPassword123!` | Full access, user management, master data, SLA config, seed reset |
| **Coordinator** | `coordinator@grandindonesia.demo` | `DemoPassword123!` | Ticket/PM/part approvals, KPI review, exports |
| **Technician** | `technician@grandindonesia.demo` | `DemoPassword123!` | Field ticket updates, PM reports, part logs |
| **Vendor** | `vendor@grandindonesia.demo` | `DemoPassword123!` | Scoped maintenance visibility & reporting |

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and set a strong unique `JWT_SECRET` alongside your PostgreSQL connection credentials (`SQL_HOST`, `SQL_PORT`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DATABASE`):
   ```bash
   cp .env.example .env
   ```

3. **Push database schema**:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```

4. **Start the development server** (runs Express API + Vite on port `3000`):
   ```bash
   npm run dev
   ```

5. **Run verification tests & production build**:
   ```bash
   npx tsx tests/system_test.ts
   npm run build
   ```

---

## Security Practices

- **No hardcoded secrets**: `JWT_SECRET` is loaded strictly from environment variables (with a per-process ephemeral random fallback in local dev so no static secret exists in source code).
- **Protected administrative endpoints**: Database seed and reset routes require an authenticated `Admin` session.
- **Strict `.gitignore`**: Environment files, SQLite artifacts, dumps, and local logs are excluded from version control.

---

## License

MIT License — free to study, fork, and adapt for educational or portfolio purposes.
