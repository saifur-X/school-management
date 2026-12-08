# i MS — Dual-Platform School Management ERP (Web + 100% Native Android)

![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-18-149ECA?style=flat-square&logo=react&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-Jetpack_Compose-7F52FF?style=flat-square&logo=kotlin&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Android APK](https://img.shields.io/badge/Android_APK-Auto_Built-4F46E5?style=flat-square&logo=android&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-1E1B4B?style=flat-square)

**i MS** is a complete, real-time cloud **School Management System (ERP)** built for both **Web (Next.js App Router)** and **100% Native Android (Kotlin + Jetpack Compose)** backed by a single **Supabase (PostgreSQL)** database. Every admission, barcode attendance scan, fee payment, marksheet, admit card, certificate, homework post, and timetable update syncs instantly across Web and Android.

* **Live Web Portal:** [school-management-eight-alpha.vercel.app](https://school-management-eight-alpha.vercel.app)
* **Direct Android APK Download:** [GitHub Releases (`android-latest`)](https://github.com/saifur-X/school-management/releases/latest)

---

## Core Modules & Features (v2.9.0)

### 1. Multi-Role Portals & Access Control
* **Biometric / Fingerprint App Lock (Android):** Automatically prompts for Fingerprint, Face, or Device PIN/Pattern when opening the app (plus 30-second background auto-relock and an in-app ON/OFF toggle).
* **Three Dedicated Portals:** Separate sign-in flows for **Admin** (Supabase Auth), **Teachers / Staff** (mobile + password), and **Students** (Unique ID + Date of Birth).
* **9-Module Granular Staff Permissions:** Admins can toggle individual access (`Students`, `Attendance`, `Mark Entry`, `Notices`, `ID Cards`, `ERP Billing`, `Class Config`, `Staff`, `School Profile`) ON/OFF per staff member in real time, apply 1-tap presets (`Teacher`, `Accountant`, `Attendance Only`, `All Access`), or pause accounts.
* **Password-Protected System Reset:** Selective or full test-data wipe protected by live Admin password re-verification and `RESET` confirmation.

### 2. Daily School Operations & Certificates
* **Students Directory & Lifecycle:** Auto-assigned Roll Numbers and Unique IDs, Google Drive photo auto-conversion, Active / Alumni / Transferred tabs, 1-click class promotion, and bulk CSV Import & Export.
* **Rapid-Fire Continuous Barcode Attendance:** Native camera **Code-128 / QR barcode scanner** (`⚡ Rapid-Fire ON`) that scans student and staff ID cards back-to-back with live beep + counter without closing the camera, cross-class auto-matching, Day-Type control (`Class Day`, `Exam Day`, `Class Off`, `Holiday`), instant **WhatsApp Parent Absent Alerts**, and a **Monthly 75% Compliance Register** with CSV export.
* **Official Certificates (A4 PDF + Logo Watermark):** 1-click **Transfer Certificate (TC)**, **Bonafide Student Certificate** (with custom purpose for scholarships/bank/Aadhaar), and **Character & Conduct Certificate**.
* **Student & Staff PVC ID Cards (ISO CR80 & Bulk A4):** Exact `54 × 85.6 mm` print-ready PVC ID cards with school logo, contact & email header, portal QR code, circular photo, and real scannable **Code-128** attendance barcodes — supports **Single CR80** and **Bulk A4 Print (9 cards/page with cut marks)** for both Students and Staff.

### 3. Finance, UPI Auto-Verification, Cashbook & Payroll
* **ERP Billing & 12-Month Fee Tracker:** Class-wise default fee structures with per-student custom overrides, color-coded 12-month visual tracker (`Paid`, `Partial`, `Due`, `Upcoming`), multi-head fee collection, discounts, transaction editing, and official **A4 Fee Receipt PDFs**.
* **UPI QR Fee Collection & Free Gmail Auto-Verifier:** Students see an amount-locked **UPI QR Code** and **Pay via App** button in the Student Portal and submit their 12-digit UTR. Supports both 1-tap Admin approval in **UPI Queue** and 100% free 24/7 **Gmail Bank Alert + Google Apps Script** automatic UTR + Amount verification with duplicate-UTR fraud blocking.
* **WhatsApp Fee Due Reminders:** One-tap WhatsApp reminder directly from the Defaulters List pre-filled with student details, exact pending amount, and school UPI ID.
* **School Expense Cashbook (P&L PDF):** Track daily expenses (`Electricity`, `Stationery`, `Maintenance`, `Events`, etc.), monitor Fee Income vs Expenses Net Balance, and print **Cashbook P&L PDF** reports.
* **Staff Salary Payroll & Payslip PDF:** Attendance-linked monthly salary computation with bonus/deduction adjustments and official printable **Salary Payslip PDFs**.

### 4. Academics, Exams & Classroom Tools
* **Mark Entry, Auto Class Rank & Broadsheet PDF:** Subject-wise Oral + Theory marks entry with automatic total, percentage, grade (`A+` to `F`), and **1st / 2nd / 3rd Class Rank** calculation. Export single or bulk **A4 Landscape Marksheets** (with school logo + centered watermark) and a **Master Class Broadsheet / Tabulation Register PDF**.
* **Exam Admit Cards (Single & Bulk PDF):** Configurable exam title, start date, timing, venue, and optional subject timetable — prints **2 Admit Cards per A4 Portrait page** with student photo, centered logo watermark, and 3 signature lines.
* **Homework & Study Notes:** Class-wise daily homework, Google Drive PDF notes, and YouTube lesson links synced straight to the Student Portal.
* **Weekly Class Timetable (Mon–Sat):** Period-wise schedule visible to students and exportable as an **A4 Landscape Timetable PDF**.
* **Official Notice Board:** Class-targeted notices with one-click **Letterhead PDF** generation across Admin, Teacher, and Student Portals.

### 5. Editorial Design & Dual-Platform UX
* **Stripe & RazorpayX Inspired Whisper Pearl + Graphite + Stripe Indigo SaaS ERP Palette:** Clean editorial Light mode and rich Emerald Dark mode with spring-animated `White / Dark` pill toggles, animated metric counters, and print-safe light PDFs.
* **100% Native Android Performance:** Zero WebView — pure Jetpack Compose UI, OkHttp REST sync, Coil image loading, ZXing camera barcode scanning, and native Android `PdfDocument` + `PrintManager` PDF export.

---

## Tech Stack

| Layer | Web Portal | Native Android App |
| :--- | :--- | :--- |
| **Framework & UI** | Next.js 14 (App Router), React 18, Tailwind CSS 3.4 | Kotlin, Jetpack Compose, Material 3 |
| **Charts & Media** | Recharts, Lucide React | Custom Compose Canvas Charts, Coil |
| **Scanning & PDFs** | Web `BarcodeDetector` API, `@media print` A4/CR80 | ZXing Embedded (Continuous Rapid-Fire), Android `PdfDocument` |
| **Backend & Auth** | Supabase (PostgreSQL + RLS + Supabase Auth) | Shared Supabase REST & Auth API (OkHttp) |
| **CI/CD & Hosting** | Vercel (auto-deploy on push) | GitHub Actions (`build-android-apk.yml`) → GitHub Releases |
| **Free Automation** | Google Apps Script (Gmail Bank Credit Alert → Supabase RPC) | Real-time sync with `upi_payments` & `erp_transactions` |

---

## Project Structure

```text
school-management/
├── .github/workflows/
│   └── build-android-apk.yml       # Auto-builds signed Native Release APK & publishes GitHub Release
├── android-app/                    # 100% Native Kotlin + Jetpack Compose Android App
│   ├── app/
│   │   ├── build.gradle.kts        # Android SDK 34, Compose, ZXing, Coil, OkHttp & BuildConfig injection
│   │   └── src/main/
│   │       ├── AndroidManifest.xml
│   │       └── java/com/saifurx/ims/
│   │           ├── MainActivity.kt
│   │           ├── data/           # Models, Permissions, SessionStore, ImageUrlHelper, SupabaseRepository
│   │           ├── pdf/            # BarcodeHelper (ZXing Code-128/QR) & NativePdfEngine (all PDFs/CSV)
│   │           ├── viewmodel/      # AppViewModel (StateFlow + Coroutines)
│   │           └── ui/
│   │               ├── theme/      # Editorial Light & Dark palettes
│   │               ├── components/ # ChartsSection, AnimatedCounter, SlidingThemeToggle, CommonComponents
│   │               └── screens/    # Login, AdminDashboard, Students, Attendance, ContinuousScanActivity,
│   │                               # ErpBilling, AdmitCard, Phase4Screens (Marks/ID/Profile),
│   │                               # FinanceAndAcademicsScreens (Cashbook/Payroll/Homework/Timetable),
│   │                               # StaffAndConfigScreens, StudentPortal
├── app/
│   ├── globals.css                 # Editorial Light/Dark tokens, micro-animations & print rules
│   ├── layout.js                   # Fonts, metadata & theme bootstrap
│   ├── page.js                     # Main Admin, Teacher & Student Web Dashboard
│   ├── login/page.js               # Multi-role web sign-in page
│   └── mark-entry/page.js          # Mark Entry, Auto Class Rank, Bulk Marksheets & Broadsheet PDF
├── components/
│   ├── AnimatedCounter.js          # Smooth metric counters
│   ├── DashboardCharts.js          # Class strength bar chart & fee collection progress ring
│   ├── LiveClock.js                # Live date & time pill
│   ├── PrintModals.js              # Fee Receipt, TC, Notice Letterhead, Admit Card & CR80 ID modals
│   ├── StaffPermissionsModal.js    # Per-teacher 9-module access control toggles
│   ├── SystemResetModal.js         # Password-protected selective database reset
│   ├── ThemeToggle.js              # System-aware White / Dark sliding pill toggle
│   ├── V24Modules.js               # Cashbook, Payroll, Homework, Timetable, Bonafide/Character Certs,
│   │                               # Bulk 9/A4 IDs & Student Portal UPI QR panels
│   └── ViewModeToggle.js           # Auto / Mobile / Desktop layout switcher
├── lib/
│   ├── imageUrl.js                 # Google Drive share link auto-converter & fallbacks
│   ├── permissions.js              # Role presets & permission resolution engine
│   └── supabase.js                 # Supabase browser client
├── supabase/
│   └── schema.sql                  # Core PostgreSQL schema setup
├── supabase_v2.4_migration.sql     # v2.4.0 migration (UPI, Cashbook, Payroll, Homework, Timetable)
└── package.json
```

---

## Getting Started

### 1. Clone & Install Web Dependencies
```bash
git clone https://github.com/saifur-X/school-management.git
cd school-management
npm install
```

### 2. Configure Web Environment Variables
Create `.env.local` in the project root:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Set Up the Supabase Database
In **Supabase Dashboard → SQL Editor**:
1. Run [`supabase/schema.sql`](./supabase/schema.sql) for the core tables.
2. Run [`supabase_v2.4_migration.sql`](./supabase_v2.4_migration.sql) for UPI Payments, Expense Cashbook, Staff Payroll, Homework, and Weekly Timetables.
3. Create your Admin account under **Supabase Authentication → Users**.

### 4. Run Web Locally or Deploy on Vercel
```bash
npm run dev
```
For production, import the repo into [Vercel](https://vercel.com) and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under **Project Settings → Environment Variables**.

---

## Building the Native Android APK (GitHub Actions)

1. Go to **GitHub Repo → Settings → Secrets and variables → Actions** and add:
   * `SUPABASE_URL` (your Supabase Project URL)
   * `SUPABASE_ANON_KEY` (your Supabase `anon` public key)
   * *(Optional)* `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` for custom release signing (if omitted, the workflow auto-generates a 2048-bit release keystore).
2. Push changes to `android-app/**` or trigger **Actions → Build i MS 100% Native Android APK → Run workflow**.
3. Download `i-MS-Native-Android.apk` directly from **GitHub Releases (`android-latest`)** or the workflow artifact — it installs pre-connected to your Supabase server.

---

## Security Note

Never commit `.env.local`, Android `*.keystore` files, or private verifier secrets to Git. Sensitive credentials are injected securely via Vercel Environment Variables and GitHub Actions Secrets.

---

## Author

**Saifur Rahaman**
* GitHub: [@saifur-X](https://github.com/saifur-X)
* Portfolio: [saifurrahaman.vercel.app](https://saifurrahaman.vercel.app)

## License

This project is licensed under the [MIT License](./LICENSE).
