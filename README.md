# <div align="center">

# 🎓 TuitionDesk

**Mobile-First Coaching & Tuition Management OS for Indian Tuition Centres**

[![APK Build](https://img.shields.io/github/actions/workflow/status/YOUR_USERNAME/tuitiondesk-apk/build-apk.yml?style=for-the-badge&logo=githubactions&logoColor=white&label=APK%20Build)](https://github.com/YOUR_USERNAME/tuitiondesk-apk/actions)
[![Latest Release](https://img.shields.io/github/v/release/YOUR_USERNAME/tuitiondesk-apk?style=for-the-badge&logo=github&color=4F46E5&label=Latest%20APK)](https://github.com/YOUR_USERNAME/tuitiondesk-apk/releases)
[![Downloads](https://img.shields.io/github/downloads/YOUR_USERNAME/tuitiondesk-apk/total?style=for-the-badge&color=10B981)](https://github.com/YOUR_USERNAME/tuitiondesk-apk/releases)

[![Android API 36](https://img.shields.io/badge/Target%20SDK-Android%2016%20(API%2036)-3DDC84?style=for-the-badge&logo=android&logoColor=white)](#-download--install-apk)
[![Capacitor 8](https://img.shields.io/badge/Capacitor-8.0-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![React 18](https://img.shields.io/badge/React-18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-UI-0F172A?style=for-the-badge&logo=tailwind-css&logoColor=38B2AC)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-18181B?style=for-the-badge&logo=supabase&logoColor=3ECF8E)](https://supabase.com/)

[Download Latest APK](https://github.com/YOUR_USERNAME/tuitiondesk-apk/releases/latest) • [Features](#-key-features) • [Architecture](#-system-architecture) • [Setup Guide](#-quick-setup-guide) • [Security](#-security--licensing)

</div>

---

## 📌 Overview

**TuitionDesk** replaces scattered WhatsApp groups, paper attendance registers, and manual fee diaries with one clean Android & Web application built specifically for small and mid-sized coaching centres in India.

It pairs a **zero-commission Direct UPI + UTR verification workflow**, **Parent-Confirmed Attendance** with multi-child sibling support, sequential auto-generated **Roll Numbers (`TD-2026-101+`)**, and a **server-side anti-piracy license engine** powered by Supabase.

---

## ✨ Key Features

| Module | What It Does |
| :--- | :--- |
| **💰 Fee Collection & UTR Approval** | Tracks pending fees in `₹`, overdue counts, and 1-tap WhatsApp reminders (`wa.me`). Parents pay directly to the centre's UPI ID and submit their 12-digit UTR for teacher verification—preventing fake payment screenshots at **0% gateway fees**. |
| **✅ Parent-Confirmed Attendance** | Separates **Parent Confirmation** (`Attended`, `Absent`, `Not sure` + optional reason within a 15-minute edit window) from **Teacher Verification**. The Exception Board floats reported absences and conflicts to the top and avoids sending redundant absent alerts. |
| **📊 Weekly Tests & Analytics** | Tracks weekly scores, batch rank badges, and visual test-score bar charts with 1-tap **WhatsApp Report Card** sharing. |
| **👪 Multi-Child Parent Portal** | Parents sign in with their 10-digit mobile number + PIN and are strictly scoped via server RLS to their own linked children, complete with a sibling switcher, radial attendance ring, homework list, and UPI fee pay. |
| **🏢 Owner Dashboard & Audit Trail** | Displays active student roster with atomic sequential **Roll Numbers**, referral lead tracking with WhatsApp chat links, and an append-only **Audit Log** of every attendance and payment event. |
| **🔐 Server-Side License Control** | Zero hardcoded keys inside the APK. Supports 1-device binding, optional subscription expiry dates, and an instant remote kill-switch from Supabase. |

---

## 🏗️ System Architecture

```text
┌──────────────────────────────────────────────────────────┐
│            TuitionDesk Android App (Capacitor 8)         │
│       React 18 + Tailwind CSS  •  Android 16 (API 36)    │
└───────────────────────────┬──────────────────────────────┘
                            │ HTTPS + Auth JWT
                            ▼
┌──────────────────────────────────────────────────────────┐
│             Supabase Backend (ap-south-1)                │
│  • PostgreSQL + Strict Row Level Security (RLS)          │
│  • Server-Only `licenses` Table (Device Binding)         │
│  • Security Definer RPCs (Roll Nos, UTR, Attendance)     │
│  • Append-Only `audit_logs` & Account Deletion RPC       │
└───────────────┬──────────────────────────┬───────────────┘
                │                          │
                ▼                          ▼
   [ Direct UPI Intent ]         [ WhatsApp Deep Links ]
  GPay / PhonePe / Paytm         Fee, Absent & Test Alerts
```

---

## 📂 Repository Structure

```text
tuitiondesk-apk/
├── .github/
│   └── workflows/
│       └── build-apk.yml      # GitHub Actions CI/CD (Node 22 + Java 21 → APK Release)
├── www/
│   └── index.html             # Complete TuitionDesk React + Supabase Web App
├── capacitor.config.json      # Capacitor Android app config (in.tuitiondesk.app)
├── package.json               # Capacitor 8 dependencies
└── README.md
```

---

## 🚀 Quick Setup Guide

### 1. Backend Setup (Supabase — Free Tier)
1. Create a new project at [supabase.com](https://supabase.com/) (recommended region: **Mumbai `ap-south-1`**).
2. Go to **Authentication → Providers → Email**, toggle **OFF** `Confirm email`, and click **Save**.
3. Open **SQL Editor → New query** and run the database schema, RLS policies, and RPC functions script.
4. Go to **Project Settings → API** and copy your **Project URL** and **`anon` public key**.

### 2. Connect Frontend & Build APK on GitHub
1. Open `www/index.html` and replace `SUPABASE_URL` and `SUPABASE_ANON_KEY` with your Supabase values.
2. In your GitHub repo, go to **Settings → Actions → General → Workflow permissions** and enable **Read and write permissions**.
3. Commit and push to `main`. GitHub Actions will automatically compile the Android app and publish `app-debug.apk` under **Releases**.

### 3. Download & Install APK
1. Open the [**Releases**](https://github.com/YOUR_USERNAME/tuitiondesk-apk/releases/latest) section of this repository.
2. Download **`app-debug.apk`** on your Android phone and install it.
3. Sign up as a **Teacher / Owner** and activate with a key from your Supabase `licenses` table (default starter key: `TD-FOUNDER-2026`).

---

## 🔐 Security & Licensing

- **No Secrets in APK:** License validation, device binding, roll number generation, and payment status transitions run strictly inside PostgreSQL `SECURITY DEFINER` RPCs—never in frontend JavaScript.
- **Row Level Security (RLS):** Owners can only access students belonging to their own active, licensed institution; parents can only read records linked to their authenticated mobile number.
- **Remote License Management:** Add new client keys anytime in Supabase **Table Editor → `licenses`**. Unchecking `is_active` immediately syncs to `institutions` via database trigger and revokes access.
- **Google Play Readiness:** Targets **Android 16 (API 36)** via Capacitor 8, includes mandatory **In-App Account Deletion** (`delete_own_account`), and keeps license provisioning outside the app to comply with Play Billing policies.

---

## 🛠️ Tech Stack

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![React](https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor_8-119EFF?style=flat-square&logo=capacitor&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=flat-square&logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat-square&logo=github-actions&logoColor=white)

---

## 👨‍💻 Developer

**Shah Alam Laskar**

[![Website](https://img.shields.io/badge/Website-shahalamlaskar.click-4F46E5?style=for-the-badge&logo=googlechrome&logoColor=white)](https://shahalamlaskar.click)
[![Email](https://img.shields.io/badge/Email-Contact-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](mailto:shahalamlaskar.official@gmail.com)
[![GitHub](https://img.shields.io/badge/GitHub-Profile-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/YOUR_USERNAME)

---

<div align="center">
  <sub>Built for small Indian coaching centres • All rights reserved © 2026 TuitionDesk</sub>
</div>
