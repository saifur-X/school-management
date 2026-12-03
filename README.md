# Islamic National School — School Management Portal

![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-18-149ECA?style=flat-square&logo=react&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Android_Ready-FF3EA5?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-16382B?style=flat-square)

A cloud-hosted, mobile-first **School Management System (ERP)** built with **Next.js (App Router)**, **Tailwind CSS**, and **Supabase**. Designed with a soft editorial Light & Dark theme, GPU-accelerated micro-animations, role-based portals, instant PDF printing, and full Progressive Web App (PWA / Android TWA) support.

**Live Portal:** [school-management-eight-alpha.vercel.app](https://school-management-eight-alpha.vercel.app)

---

## Key Features

### Role-Based Access & Security
* **Three Dedicated Portals:** Separate sign-in flows for **Admin** (Supabase Auth), **Teachers / Staff** (mobile + password), and **Students** (Unique ID + Date of Birth).
* **Granular Teacher Access Control:** Admins can toggle 9 individual modules (`Students`, `Attendance`, `Mark Entry`, `Notices`, `ID Cards`, `ERP Billing`, `Class Config`, `Staff`, `School Profile`) ON/OFF per staff member in real time, apply 1-tap role presets, or pause accounts.
* **Password-Protected System Reset:** Admin-only selective reset modal (verified against Supabase Auth password + `RESET` confirmation) to wipe test data safely without losing school branding or fee configurations.

### Academics, Operations & ERP
* **Students Directory:** New admissions with auto-assigned Roll Numbers and Unique IDs, Active / Alumni / Transferred lifecycle tabs, bulk class promotion, CSV Import/Export, and printable Transfer Certificates (TC).
* **ERP Billing & Fee Tracker:** Class-wise default fees with per-student custom overrides, 12-month visual payment tracker, automatic arrears & defaulters calculation, discount settlement, and printable A4 Fee Receipts.
* **Smart Attendance:** Daily attendance sheets with barcode/ID scanner support, day-type scheduling (`Class Day`, `Exam Day`, `Class Off`, `Holiday`), instant WhatsApp parent absent alerts, and a monthly 75% compliance register with CSV export.
* **Mark Entry & Transcripts:** Subject-wise Oral + Theory marks entry with blur auto-save, live percentage/grade computation, and single or bulk **A4 Landscape** marksheet printing.
* **PVC ID Cards (ISO CR80):** Print-calibrated `54 × 85.6 mm` single-page student ID cards with live portal QR codes and Code-128 attendance barcodes.
* **Official Notice Board:** Targeted class-wise notices published directly to Student Portals with one-click letterhead PDF export.

### Modern UX & Mobile App Ready
* **Light & Dark Theme:** Automatically follows the device system theme with a spring-animated `White / Dark` pill toggle and print-safe light document preservation.
* **Adaptive Layout Switcher:** `Auto / Mobile / Desktop` view switcher with a dedicated bottom navigation bar on mobile screens.
* **Google Drive Photo Integration:** Automatically converts standard Google Drive share links into direct high-resolution previews for student photos, school logos, and cover banners.
* **PWA & Android App (TWA):** Includes Web App Manifest, Workbox offline service worker, offline fallback page, and `.well-known/assetlinks.json` support for fullscreen Android APK packaging via PWABuilder.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 14 (App Router), React 18 |
| **Styling & Motion** | Tailwind CSS 3.4, CSS GPU-accelerated micro-animations, `requestAnimationFrame` counters |
| **Charts & Icons** | Recharts, Lucide React |
| **Backend & Database** | Supabase (PostgreSQL + Supabase Auth) |
| **Deployment & PWA** | Vercel, PWABuilder / Workbox Service Worker |

---

## Project Structure

```text
school-management/
├── app/
│   ├── globals.css                 # Theme tokens, dark mode, micro-animations & print rules
│   ├── layout.js                   # Fonts, PWA metadata, theme init & SW registration
│   ├── page.js                     # Main Admin, Teacher & Student Portal dashboard
│   ├── login/page.js               # Unified multi-role login screen
│   └── mark-entry/page.js          # Exam mark entry & A4 landscape marksheet printer
├── components/
│   ├── AnimatedCounter.js          # Smooth requestAnimationFrame metric counter
│   ├── DashboardCharts.js          # Class strength bar chart & fee collection ring
│   ├── LiveClock.js                # Real-time date & clock pill
│   ├── PrintModals.js              # Fee Receipt, TC, Notice Letterhead & PVC ID modals
│   ├── PwaRegister.js              # Service worker registration lifecycle handler
│   ├── StaffPermissionsModal.js    # Admin per-teacher module toggle controls
│   ├── SystemResetModal.js         # Password-protected selective database reset
│   ├── ThemeToggle.js              # System-aware White / Dark sliding pill toggle
│   └── ViewModeToggle.js           # Auto / Mobile / Desktop layout switcher
├── lib/
│   ├── imageUrl.js                 # Google Drive share link auto-converter & fallbacks
│   ├── permissions.js              # Role presets & permission resolution engine
│   └── supabase.js                 # Supabase client initialization
├── public/
│   ├── .well-known/assetlinks.json # Android Digital Asset Links (fullscreen TWA)
│   ├── icons/                      # 192px, 512px & maskable PWA icons
│   ├── manifest.json               # Web App Manifest
│   ├── offline.html                # Branded offline fallback page
│   └── pwabuilder-sw.js            # Workbox navigation-preload service worker
├── supabase/
│   └── schema.sql                  # Idempotent PostgreSQL schema setup script
├── next.config.js                  # PWA & manifest cache headers
├── .env.example                    # Required environment variables template
└── package.json
```

---

## Getting Started

### 1. Clone the Repository
```bash
git clone https://github.com/saifur-X/school-management.git
cd school-management
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and add your Supabase project credentials:
```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Set Up the Database
Open your **Supabase Dashboard → SQL Editor**, paste the contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**. Then create your Admin user under **Authentication → Users**.

### 4. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Deployment (Vercel)

1. Import the GitHub repository into [Vercel](https://vercel.com).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in **Project Settings → Environment Variables**.
3. Deploy — every push to `main` triggers an automatic production build.

---

## Security Note

Never commit `.env.local`, Android `*.keystore` files, or `signing-key-info.txt` to version control. These patterns are already excluded in `.gitignore`.

---

## Author

**Saifur Rahaman**
* GitHub: [@saifur-X](https://github.com/saifur-X)
* Portfolio: [saifurrahaman.vercel.app](https://saifurrahaman.vercel.app)

## License

This project is licensed under the [MIT License](./LICENSE).
