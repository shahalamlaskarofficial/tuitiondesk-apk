<div align="center">

# TuitionDesk v3

**Fast, Delivery-Ready Coaching Management App for Indian Tuition Centres**

![Private Repo](https://img.shields.io/badge/Repository-Private-1E1B4B?style=for-the-badge&logo=github&logoColor=white)
![Target SDK](https://img.shields.io/badge/Target%20SDK-Android%2016%20(API%2036)-3DDC84?style=for-the-badge&logo=android&logoColor=white)
![Capacitor 8](https://img.shields.io/badge/Capacitor-8.0-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-18181B?style=for-the-badge&logo=supabase&logoColor=3ECF8E)
![PDF Export](https://img.shields.io/badge/PDF-Report%20Cards%20%26%20Attendance-DC2626?style=for-the-badge)

</div>

---

## What's New in v3

- **Snappy Zero-Build UI:** Removed runtime Babel transpilation and heavy WebView blur/glow effects for instant launch and fast scrolling on Android phones.
- **Advanced Attendance System:**
  - `P` (Present), `A` (Absent), `L` (Late), and `E` (Excused Leave) with date picker history.
  - One-tap **Mark Unmarked Present** (automatically preserves parent-reported absences and conflicts).
  - Real-time **Conflict Detection** floating parent/teacher mismatches to the top.
  - **Per-Student Monthly Calendar & History Modal** with calculated attendance %.
  - Multi-parent **Alert Unreported Absentees** WhatsApp queue.
- **Built-in PDF Generation & Native Android Share (WhatsApp):**
  - **Individual Student Attendance Record PDF** (date-by-date log, parent notes, summary KPIs, `<75%` warning, signature block).
  - **Student Academic Report Card PDF** (marks, %, grade, homework progress, teacher remarks).
  - **Batch Monthly Attendance Summary PDF** (`P / A / L / E / %` matrix).
  - **Verified Fee Receipt PDF** (with UTR reference).
  - Uses `@capacitor/filesystem` + `@capacitor/share` so tapping Share opens Android's native Share Sheet directly to WhatsApp.
- **Dual-Mode Supabase Integration:**
  - Runs immediately in **Offline Local Mode** before setup (default passcode `2026`).
  - Paste `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `www/config.js` to switch straight to **Supabase Cloud Mode** (server-side license binding, remote kill-switch, RLS, UTR verification, and account deletion RPC).

---

## Repository Structure

```text
├── .github/workflows/build-apk.yml   # Builds API 36 APK via Node 22 + Java 21
├── supabase/schema.sql               # Complete PostgreSQL schema + RLS + RPCs
├── www/
│   ├── config.js                     # Edit ONLY this file to connect Supabase
│   ├── index.html                    # Lean app shell + jsPDF + Supabase CDNs
│   ├── styles.css                    # Fast flat mobile CSS (safe-area aware)
│   ├── pdf-utils.js                  # Report Card, Attendance & Receipt PDFs
│   └── app.js                        # Zero-Babel Dual-Mode app logic
├── capacitor.config.json
├── package.json
└── README.md
```

---

## Quick Supabase Connection (5 Minutes)

1. Create a project at **supabase.com** (region: Mumbai `ap-south-1`).
2. Go to **Authentication -> Providers -> Email** and turn **OFF** `Confirm email`.
3. Paste `supabase/schema.sql` into **SQL Editor -> New query** and click **Run**.
4. Copy **Project URL** and **`anon` public key** from **Project Settings -> API**.
5. Paste them into **`www/config.js`** and push to `main` — GitHub Actions builds the cloud-connected APK automatically.
6. Starter Founder license key: **`TD-FOUNDER-2026`**.
