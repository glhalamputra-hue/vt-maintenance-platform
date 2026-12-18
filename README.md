# Grand Indonesia — Vertical Transit Operations & Maintenance Platform

[![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express + PostgreSQL](https://img.shields.io/badge/Express_%2B_PostgreSQL-Drizzle_ORM-336791?logo=postgresql&logoColor=white)](https://orm.drizzle.team/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E.svg)](./LICENSE)

A full-stack **Vertical Transportation (Elevator & Escalator) Maintenance & Operations Platform** built for managing call center incident lifecycles, preventive maintenance (PM) schedules, spare part replacements, breakdown analytics, and vendor SLA/KPI compliance — featuring a **Dual-Skin UI Architecture** with **ZZZ Neo-Brutalist** as the native default experience and an instant switch to a clean **Corporate Modern (Profesional)** skin.

> **Portfolio & Dummy Data Notice:** This repository is a sanitized open-source portfolio edition branded for **Grand Indonesia**, powered by **100% synthetic dummy data**. All zones (**North Wing**, **South Wing**, **Central Atrium**), vendors (**ApexLift**, **Vertex**, **Kinetix**), units, tickets, users (`@grandindonesia.demo`), and SLA rules are fictional sample records created solely for demonstration — no real internal records, contracts, or secrets are included.

---

## Dual-Skin Architecture (4 Visual Modes)

Switch skins anytime via **Sidebar Settings → Skin Tampilan** or the **Quick Command Palette (`Ctrl+K` / `Cmd+K`)**. Each skin remembers its own Light/Dark preference independently.

| Skin | Default Mode | Visual Identity | Interactive Layer |
| --- | --- | --- | --- |
| **ZZZ** *(Native Default)* | **ZZZ Dark** *(toggleable to ZZZ Light)* | Asphalt `#0E0E11`, Volt Lime `#D8FF00`, Safety Orange `#FF5A1F`, notched folder tabs, chamfered frames, hazard stripes | Full tactical suite: **Bangboo Patrol Bay** (`Rally` / `Boost` / `Snack`), custom reticle cursor + spark trails, rapid-click combo counter & celebration confetti, diagonal page shutter wipe, header live radar ticker, and low-latency Web Audio UI feedback |
| **Profesional** | **Profesional Light** *(toggleable to Profesional Dark)* | Clean Corporate Modern White `#FFFFFF` / Slate `#F8FAFC`, Deep Navy `#0F172A`, Corporate Teal `#0F766E` / `#14B8A6`, subtle 1px hairlines | Distraction-free executive workspace keeping smooth page transitions, subtle 3D card hover tilt/sheen, and Quick Command Palette (`Ctrl+K`) while automatically disabling game-style overlays & audio |

---

## Core Operational Modules

- **Call Center Incident Lifecycle**: End-to-end ticket reporting, technician dispatch, automated shift handover text generator, Coordinator approval/rejection workflows, reopen history, and open-ticket aging tiers (`< 24h`, `1–3d`, `> 3d`).
- **Breakdown & Category Analytics**: Interactive daily trend charts, monthly breakdown calendar heatmaps, root-cause error code tracking (`E01`–`E20`), and area distribution breakdowns.
- **Preventive Maintenance (PM) Management**: Monthly PM scheduling across all 60 vertical transit units, structured inspection checklists, findings/outstanding tracking, and automated schedule compliance scoring.
- **Part Replacement Tracking**: Multi-source spare part logging (linked to Call Center tickets, PM, or direct entry), component consumption summaries, and unit replacement histories.
- **Vendor KPI & SLA Monitoring**: Configurable SLA evaluation engine across 4 fictional vendor scopes (`apex-elevator`, `vertex-elevator`, `kinetix-elevator`, `kinetix-escalator`) with scorecards, compliance calendars, penalty estimators, and corrective actions.
- **Quick Command Palette (`Ctrl+K`)**: Role-aware instant navigation, theme & skin switching, data refresh, inbox/handover/export launchers, and Bangboo Squad commands (in ZZZ skin).
- **Role-Based Access Control (RBAC)**: Granular permissions for `Admin`, `Coordinator`, `Technician`, and `Vendor` roles backed by HTTP-only JWT cookies and optional Firebase Sign-In.
- **Multi-Sheet Excel Exports (`.xlsx`)**: Filterable operational reports per module via `ExcelJS`.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons, Vite 8 |
| **Backend** | Node.js, Express, TypeScript (`tsx`), Helmet, `express-rate-limit`, `cookie-parser`, `ExcelJS` |
| **Database** | PostgreSQL with Drizzle ORM (`drizzle-orm` & `drizzle-kit`) |
| **Auth & Security** | JWT (`jsonwebtoken` + `bcryptjs` + HTTP-only cookies) & optional Firebase Auth |
| **Testing** | Node.js built-in test runner (`node:test` via `tsx --test`) + system integration script |

---

## Project Structure

```text
├── api/                 # Serverless handler entry (Vercel deployment)
├── server/              # Express API app, routes, middleware, services & demo seeder
│   ├── routes/          # Auth, tickets, dashboard, PM, parts, vendor KPI, master data
│   ├── services/        # SLA/KPI calculations & Excel export builders
│   ├── initialData.json # Sanitized portfolio dummy dataset (60 units, 80 tickets)
│   └── seed.ts          # Idempotent PostgreSQL seeder
├── src/
│   ├── components/      # Modular UI (layout, dashboard, tickets, parts, PM, ZZZ/Pro chrome)
│   ├── context/         # AuthContext, ThemeContext (Dual-Skin), LogoContext, VendorKpiContext
│   ├── db/              # Drizzle schema, pool & drizzle-kit config
│   ├── pages/           # All module views & Login portal
│   └── utils/           # Pure engines (skinTheme, commandPalette, bangbooPatrol, motion, cursor) + *.test.ts
├── tests/               # End-to-end API/system verification script
├── Dockerfile           # Containerized production build
├── server.ts            # Unified dev & production Express + Vite entry point
└── vercel.json          # Vercel SPA + /api rewrite configuration
```

---

## Demo Accounts (1-Click Auto-Fill on Login Screen)

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Admin** | `admin@grandindonesia.demo` | `DemoPassword123!` | Full access, user management, master data, SLA config, audit logs |
| **Coordinator** | `coordinator@grandindonesia.demo` | `DemoPassword123!` | Ticket/PM/part approvals, categorization, KPI review, exports |
| **Technician** | `technician@grandindonesia.demo` | `DemoPassword123!` | Field ticket updates, PM reports, part replacement logs |
| **Vendor** | `vendor@grandindonesia.demo` | `DemoPassword123!` | Scoped maintenance visibility & reporting |

### Included Synthetic Dataset

- **60 Sample Units**: 28 Elevators + 32 Escalators across `North Wing`, `South Wing`, and `Central Atrium`
- **4 Vendor Scopes**: `ApexLift` (10 Elevators), `Vertex` (10 Elevators), `Kinetix Lift` (8 Elevators), `Kinetix Esc` (32 Escalators)
- **80 Maintenance Tickets**, **14+ Spare Part Replacements**, **22 PM Reports**, **60 Monthly PM Schedules**, and **16 SLA/KPI Rules**

---

## Local Development Setup

### Prerequisites
- Node.js `>= 20`
- PostgreSQL `>= 15`

### Steps

1. **Clone & install dependencies**:
   ```bash
   git clone https://github.com/<your-username>/grand-indonesia-vt-ops.git
   cd grand-indonesia-vt-ops
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Fill in your PostgreSQL credentials and a strong random `JWT_SECRET` in `.env`:
   - `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`
   - `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` *(for Drizzle schema push)*
   - `JWT_SECRET` *(generate with `openssl rand -hex 32`)*

3. **Push database schema**:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```

4. **Start the development server** (Express API + Vite on `http://localhost:3000`):
   ```bash
   npm run dev
   ```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Runs Express API + Vite frontend middleware on port `3000` |
| `npm run build` | Builds Vite production bundle (`dist/`) and bundles serverless API (`api/index.js`) |
| `npm run start` | Runs the production server (`tsx server.ts`) |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Executes all deterministic unit tests (`src/utils/*.test.ts`) |
| `npm run clean` | Removes generated build artifacts (`dist`, `api/index.js`) |

---

## Security & Repository Hygiene

- **Zero hardcoded secrets**: `JWT_SECRET` and database credentials are read strictly from environment variables (with an ephemeral per-process fallback only in local development).
- **Protected admin routes**: Seed/reset and administrative endpoints enforce authenticated `Admin` / `Coordinator` roles.
- **Clean `.gitignore`**: Excludes `.env*` (keeping `.env.example`), build artifacts (`dist/`, `api/index.js`), local database dumps, and temporary test outputs.

---

## License

Released under the [MIT License](./LICENSE) — free to study, fork, and showcase in your portfolio.
