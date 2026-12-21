<div align="center">

# 🎓 TuitionDesk

**Fast, Cloud-Synced Coaching & Tuition Management OS for Indian Coaching Centres**

![License](https://img.shields.io/badge/License-Proprietary_All_Rights_Reserved-DC2626?style=for-the-badge)
![Visibility](https://img.shields.io/badge/Repository-Private-1E1B4B?style=for-the-badge&logo=github&logoColor=white)
![Target SDK](https://img.shields.io/badge/Android-16_(API_36)-3DDC84?style=for-the-badge&logo=android&logoColor=white)
![Capacitor 8](https://img.shields.io/badge/Capacitor-8.0-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-18181B?style=for-the-badge&logo=supabase&logoColor=3ECF8E)
![PDF Engine](https://img.shields.io/badge/PDF-Report_Cards_%26_Receipts-4F46E5?style=for-the-badge)

*Built for speed, zero-commission UPI fee tracking, parent-confirmed attendance, and one-tap WhatsApp PDF sharing.*

</div>

---

## 📱 App Preview

| Interactive Login | Fee Collection & UTR Approval | Smart Attendance Board | Parent & Student Portal |
| :---: | :---: | :---: | :---: |
| <img src="screenshots/screenshot-login.png" width="195" alt="TuitionDesk Login" /> | <img src="screenshots/screenshot-fees.png" width="195" alt="TuitionDesk Fee Tracker" /> | <img src="screenshots/screenshot-attendance.png" width="195" alt="TuitionDesk Attendance" /> | <img src="screenshots/screenshot-parent.png" width="195" alt="TuitionDesk Parent Portal" /> |

---

## ✨ Core Features (v3.5)

- **⚡ Fast, Cache-First Mobile UI:** Zero runtime transpilation, zero WebView blur lag, cache-first instant startup, optimistic updates on attendance/fees/homework, and instant search filtering.
- **💰 Zero-Commission Direct UPI + UTR Approval:** Parents pay straight to the coaching centre's UPI ID via GPay, PhonePe, or Paytm and submit their 12-digit UTR. Fees remain in `Verify UTR` until verified and approved by the owner—blocking fake screenshots at 0% gateway fee.
- **✅ Smart 4-Status Attendance System:**
  - Supports **P** (Present), **A** (Absent), **L** (Late), and **E** (Excused Leave) across any calendar date.
  - **Parent Check-In Sync:** Parents confirm daily attendance within a 15-minute correction window; mismatches automatically float to the top with a **`CONFLICT`** badge.
  - **One-Tap Bulk Marking:** Marks unmarked students Present while protecting parent-reported absences and conflicts.
  - **Monthly Calendar & Absentee Alerts:** Per-student calendar grid with live attendance `%` and an unreported-absentee WhatsApp queue.
- **📄 Native PDF Exports (Direct WhatsApp Share):**
  - Individual Student Attendance Record PDF (monthly or all-time, `<75%` alert banner, signature block)
  - Academic Report Card PDF (marks, grades, homework progress, teacher remarks)
  - Batch Monthly Attendance Summary PDF
  - Official Verified Fee Receipt PDF (with UTR reference)
- **🧭 Guided Role-Specific Onboarding & Legal Gate:**
  - Mandatory first-launch **Terms & Conditions** and **Privacy Notes** acceptance gate.
  - Separate interactive walkthrough tours for **Teachers/Owners (5 steps)** and **Parents/Students (4 steps)**, replayable anytime via `?`.
- **🔐 Server-Side Anti-Piracy & Data Isolation:**
  - Server-only `licenses` table with 1-device binding, optional subscription expiry dates, and instant remote kill-switch.
  - Strict PostgreSQL Row Level Security (RLS), `SECURITY DEFINER` RPCs, append-only `audit_logs`, and Play-Store-ready in-app account deletion.

---

## 🏗️ Architecture

```text
┌──────────────────────────────────────────────────────────┐
│        TuitionDesk Android App (Capacitor 8 / API 36)    │
│   Obfuscated JS Build • Cache-First UI • jsPDF + Share   │
└───────────────────────────┬──────────────────────────────┘
                            │ HTTPS + Supabase Auth JWT
                            ▼
┌──────────────────────────────────────────────────────────┐
│            Supabase PostgreSQL (ap-south-1)              │
│  • Strict Row Level Security (Owner & Parent Scoped)     │
│  • Server-Only `licenses` Table (1-Device Binding)       │
│  • Atomic Roll Numbers, UTR Verification & Audit Logs    │
└───────────────┬──────────────────────────┬───────────────┘
                │                          │
                ▼                          ▼
   [ Direct UPI Intent ]         [ Native Share / WhatsApp ]
  GPay / PhonePe / Paytm         PDF Reports & Fee Reminders
```

---

## 📂 Repository Layout

```text
tuitiondesk-apk/
├── .github/workflows/build-apk.yml   # Secret injection + JS obfuscation + APK build
├── screenshots/                      # UI preview captures
├── supabase/schema.sql               # PostgreSQL tables, RLS policies & RPCs
├── www/
│   ├── index.html                    # Lean app shell
│   ├── styles.css                    # Fast flat mobile CSS (safe-area aware)
│   ├── config.js                     # Populated via GitHub Secrets during CI
│   ├── pdf-utils.js                  # Report Cards, Attendance & Receipt PDFs
│   └── app.js                        # Dual-mode app logic, legal gate & tours
├── capacitor.config.json
├── package.json
├── LICENSE                           # Proprietary — All Rights Reserved
└── README.md
```

---

## 🛠️ Tech Stack

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor_8-119EFF?style=flat-square&logo=capacitor&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=flat-square&logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat-square&logo=github-actions&logoColor=white)

---

## 🔒 Play Store Readiness Checklist

- [x] Targets **Android 16 (API level 36)** via Capacitor 8
- [x] Mandatory **Terms & Conditions** and **Privacy Notes** gate
- [x] In-app **Delete Account** (`delete_own_account` RPC)
- [x] Play Billing compliant (no external software purchase links inside the app; 0% commission direct UPI for offline tuition fees)
- [ ] Host public Privacy Policy & Account Deletion web page on `shahalamlaskar.click`
- [ ] Switch Gradle build from `assembleDebug` to signed `bundleRelease` (`.aab`) with keystore in GitHub Secrets

---

## 👨‍💻 Developer

**Shah Alam Laskar**

[![Website](https://img.shields.io/badge/Website-shahalamlaskar.click-4F46E5?style=for-the-badge&logo=googlechrome&logoColor=white)](https://shahalamlaskar.click)
[![Email](https://img.shields.io/badge/Email-Contact-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](mailto:shahalamlaskar.official@gmail.com)
[![GitHub](https://img.shields.io/badge/GitHub-shahalamlaskarofficial-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/shahalamlaskarofficial)

---

<div align="center">
  <sub>© 2026 Shah Alam Laskar • TuitionDesk Proprietary Software — All Rights Reserved</sub>
</div>
