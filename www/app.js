/* Copyright (c) 2026 Shah Alam Laskar — TuitionDesk Proprietary Software.
   All Rights Reserved. Unauthorized copying, decompilation, or reuse is prohibited. See LICENSE. */

/* TuitionDesk v3.5 + Shield — Fast Dual-Mode Coaching OS
   Includes: Mandatory T&C + Privacy Gate, Interactive Login UI,
   Role-Specific Onboarding Tours (Teacher vs Parent/Student),
   TuitionDesk Shield Security Engine integration,
   Cache-First Instant Cloud Boot, Optimistic UI Updates, Advanced Attendance & PDFs. */

(function () {
  "use strict";

  const CFG = window.TUITIONDESK_CONFIG || {};
  const SUPA_URL = String(CFG.SUPABASE_URL || "").trim();
  const SUPA_KEY = String(CFG.SUPABASE_ANON_KEY || "").trim();
  const CLOUD_MODE = SUPA_URL.startsWith("https://") && SUPA_KEY.length > 20 && !SUPA_URL.includes("PASTE_");
  const PRIVACY_URL = String(CFG.PRIVACY_POLICY_URL || "https://shahalamlaskar.click/tuitiondesk/privacy");
  const LOCAL_STORAGE_KEY = "tuitiondesk_v3_local_db";
  const LEGAL_KEY = "td_legal_accepted_v1";

  let supabase = null;
  if (CLOUD_MODE && window.supabase && window.supabase.createClient) {
    supabase = window.supabase.createClient(SUPA_URL, SUPA_KEY);
    if (window.TuitionDeskShield) {
      window.TuitionDeskShield.attach(supabase, getDeviceId, function () { return state.role; });
    }
  }

  // ---------- Role-Specific Onboarding Content ----------
  const TOURS = {
    owner: [
      {
        icon: "🏢",
        badge: "Teacher / Owner Guide • 1 of 5",
        title: "Welcome to Your Command Centre",
        desc: "Everything you need to run your coaching centre sits in 4 fast tabs at the bottom, with live totals always pinned at the top.",
        points: [
          "Top KPI Strip: Instantly view Pending Fees, UTRs waiting approval, and Today's Present count.",
          "Tap '+ Enroll' in the top bar anytime to register a new student with an automatic Roll Number.",
          "Tap '?' in the top bar whenever you want to replay this guide."
        ]
      },
      {
        icon: "₹",
        badge: "Teacher / Owner Guide • 2 of 5",
        title: "Fees, UTR Approval & Receipts",
        desc: "Located in the 'Fees' tab (bottom-left). Collect fees at 0% commission without risking fake payment screenshots.",
        points: [
          "Switch filters between Unpaid, Verify UTR, Paid, and All — or search instantly by name or roll no.",
          "When parents pay via UPI and submit their 12-digit UTR, verify it in your bank app and tap Approve.",
          "Tap 'Share Receipt PDF' on any paid student or send 1-tap WhatsApp reminders to unpaid parents."
        ]
      },
      {
        icon: "✓",
        badge: "Teacher / Owner Guide • 3 of 5",
        title: "Smart Attendance & Conflicts",
        desc: "Located in the 'Attendance' tab. Fast daily marking with full calendar history and parent sync.",
        points: [
          "Mark P (Present), A (Absent), L (Late), or E (Excused Leave) on any date using the ◀ / ▶ picker.",
          "Tap 'Mark Unmarked Present' to fill the class in 1 tap while protecting parent-reported absences.",
          "Conflict badges (⚠ CONFLICT) float to the top automatically. Tap 'History / PDF' for monthly reports."
        ]
      },
      {
        icon: "📊",
        badge: "Teacher / Owner Guide • 4 of 5",
        title: "Tests, Homework & PDF Sharing",
        desc: "Located in the 'Tests' tab. Keep parents impressed with professional report cards.",
        points: [
          "Pick a student to add weekly test scores (+ Add Score) and track their 6-test progress chart.",
          "Assign or check off homework (+ Assign) directly on the same screen.",
          "Tap 'Report Card PDF' or 'Attendance PDF' to share directly to WhatsApp."
        ]
      },
      {
        icon: "⚙",
        badge: "Teacher / Owner Guide • 5 of 5",
        title: "Owner Controls & Data Safety",
        desc: "Located in the 'Owner' tab (bottom-right). Manage your centre profile and security.",
        points: [
          "Tap 'Edit' to update your Academy Name, City, or Merchant UPI ID.",
          "Use 'Parent Portal Simulator' to preview what parents see during demos.",
          "Track referral enquiries, check the immutable Audit Log, or review Terms & Privacy anytime."
        ]
      }
    ],
    parent: [
      {
        icon: "🎓",
        badge: "Parent & Student Guide • 1 of 4",
        title: "Welcome to Your Family Portal",
        desc: "View real-time attendance, homework, fees, and report cards strictly for your enrolled ward(s).",
        points: [
          "Multi-Child Switcher: If more than one child is linked to your mobile number, tap their name chips at the top to switch.",
          "Your child's Roll Number, Batch, Batch Rank, and Monthly Attendance Ring stay pinned right at the top.",
          "Tap '?' in the header anytime to view this guide again."
        ]
      },
      {
        icon: "✓",
        badge: "Parent & Student Guide • 2 of 4",
        title: "Daily Class Check-In",
        desc: "Keep teachers informed before class starts with 1-tap attendance confirmation.",
        points: [
          "Tap Attended, Absent, or Not sure for today's class.",
          "Add an optional note (for example: fever, exam leave, or arriving 10 mins late).",
          "You can edit your check-in within 15 minutes; afterwards, contact your teacher directly."
        ]
      },
      {
        icon: "₹",
        badge: "Parent & Student Guide • 3 of 4",
        title: "Direct UPI Fees & Official Receipts",
        desc: "Pay tuition fees straight to your coaching centre's UPI ID with full transparency.",
        points: [
          "Tap 'Pay UPI →' to launch GPay, PhonePe, or Paytm with the exact fee amount prefilled.",
          "Paste the 12-digit UPI UTR / Reference number so your teacher can verify and confirm payment.",
          "Once approved, tap 'Receipt PDF' anytime to download or share your official receipt."
        ]
      },
      {
        icon: "📄",
        badge: "Parent & Student Guide • 4 of 4",
        title: "Homework & Downloadable PDFs",
        desc: "Stay on top of daily studies and exam progress from one clean screen.",
        points: [
          "Tap any homework item in the Homework Checklist to mark it completed.",
          "Tap 'Attendance PDF' to download this month's date-by-date attendance log.",
          "Tap 'Report Card PDF' for a formatted test summary with grades and teacher remarks."
        ]
      }
    ]
  };

  // ---------- Legal Content (Terms & Privacy) ----------
  const TERMS_HTML =
    "<h4>1. Authorised Use & Licensing</h4>" +
    "<p>TuitionDesk is licensed coaching management software provided for authorised tuition centres, teachers, parents, and students. Each institution license is strictly bound to one authorised owner device unless reset by the administrator. Sharing, reselling, copying, or attempting to bypass server-side license controls is strictly prohibited and may result in immediate suspension.</p>" +
    "<h4>2. Roles & Data Accuracy</h4>" +
    "<p>Coaching centre owners and teachers are responsible for obtaining parent/guardian consent before enrolling minor students and for maintaining accurate attendance, test scores, and fee records. Parents are linked exclusively by the mobile number registered by their coaching centre.</p>" +
    "<h4>3. Direct UPI Payments</h4>" +
    "<p>TuitionDesk facilitates direct UPI payment links and UTR record keeping between parents and their coaching centre. TuitionDesk does not process, hold, or guarantee funds. Payment verification and fee receipt issuance are solely the responsibility of the coaching centre owner.</p>" +
    "<h4>4. Account Responsibility</h4>" +
    "<p>Keep your login PIN/password confidential. All critical attendance and fee verification actions are recorded in the institution's audit log for transparency and dispute resolution.</p>" +
    "<h4>5. Service Availability & Updates</h4>" +
    "<p>Features and cloud availability may be updated periodically to improve performance and security. Inactive or expired institution subscriptions pause dashboard access until renewed.</p>";

  const PRIVACY_HTML =
    "<h4>1. Data We Collect</h4>" +
    "<p>TuitionDesk stores only the minimum information required to operate coaching workflows: mobile numbers (used for login and parent-child linking), academy profile details (name, city, merchant UPI ID), student names, roll numbers, batches, daily attendance records, homework, test scores, and parent-submitted UPI UTR reference strings.</p>" +
    "<h4>2. Financial Data Safety</h4>" +
    "<p>We <strong>never</strong> collect, see, or store bank account passwords, debit/credit card numbers, or UPI PINs. UPI apps (GPay, PhonePe, Paytm) handle payments independently on your phone.</p>" +
    "<h4>3. Isolation & Security (RLS)</h4>" +
    "<p>Cloud data is hosted on encrypted PostgreSQL infrastructure (Supabase, Mumbai region) with strict Row Level Security (RLS). Owners can access only students in their own licensed centre, and parents can view only children linked to their authenticated mobile number.</p>" +
    "<h4>4. PDF Exports & Local Cache</h4>" +
    "<p>PDF report cards, attendance logs, and fee receipts are generated locally on your device for sharing. A temporary local cache is kept on-device for fast startup and cleared upon Sign Out.</p>" +
    "<h4>5. Account Deletion & Contact</h4>" +
    "<p>You may permanently delete your account and associated records anytime using the in-app <strong>Delete Account</strong> option. Support & full policy: <strong>shahalamlaskar.click</strong> • <strong>shahalamlaskar.official@gmail.com</strong>.</p>";

  // ---------- Utility Helpers ----------
  function esc(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function localTodayISO(dateObj) {
    const d = dateObj || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function localMonthISO(dateISO) {
    return String(dateISO || localTodayISO()).slice(0, 7);
  }

  function shiftDateISO(iso, deltaDays) {
    const p = String(iso).split("-").map(Number);
    return localTodayISO(new Date(p[0], p[1] - 1, p[2] + deltaDays));
  }

  function formatMonthLabel(monthISO) {
    const p = String(monthISO).split("-").map(Number);
    if (p.length !== 2) return monthISO;
    return new Date(p[0], p[1] - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  }

  function formatShortDate(iso) {
    const p = String(iso).split("-").map(Number);
    if (p.length !== 3) return iso;
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  }

  function nowTime() {
    return new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }

  function phoneToEmail(phone) {
    return "91" + String(phone || "").replace(/\D/g, "").slice(-10) + "@tuitiondesk.app";
  }

  function getDeviceId() {
    let id = localStorage.getItem("td_device_id");
    if (!id) {
      id = "dev_" + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : (Date.now() + "_" + Math.random().toString(36).slice(2)));
      localStorage.setItem("td_device_id", id);
    }
    return id;
  }

  function mapStudent(row) {
    return {
      id: String(row.id),
      rollNo: row.roll_no || row.rollNo || "TD-000",
      name: row.name || "",
      batch: row.batch || "General",
      parentName: row.parent_name || row.parentName || "Parent",
      parentPhone: row.parent_phone || row.parentPhone || "",
      feeAmount: Number(row.fee_amount != null ? row.fee_amount : row.feeAmount) || 0,
      dueDate: row.due_date || row.dueDate || "05 Jan 2027",
      daysLate: Number(row.days_late != null ? row.days_late : row.daysLate) || 0,
      feeStatus: row.fee_status || row.feeStatus || "pending",
      lastUtr: row.last_utr || row.lastUtr || "",
      paidAt: row.paid_at || row.paidAt || null,
      rank: Number(row.rank) || 1,
      homework: Array.isArray(row.homework) ? row.homework : [],
      testScores: Array.isArray(row.test_scores) ? row.test_scores : (Array.isArray(row.testScores) ? row.testScores : []),
      institutions: row.institutions || null
    };
  }

  function mapAttRecord(row) {
    return {
      studentId: String(row.student_id || row.studentId),
      date: String(row.session_date || row.date).slice(0, 10),
      parentStatus: row.parent_status || row.parentStatus || "Unconfirmed",
      parentReason: row.parent_reason || row.parentReason || "",
      parentSubmittedAt: row.parent_submitted_at || row.parentSubmittedAt || null,
      teacherStatus: row.teacher_status || row.teacherStatus || "Unconfirmed",
      teacherNote: row.teacher_note || row.teacherNote || "",
      teacherVerifiedAt: row.teacher_verified_at || row.teacherVerifiedAt || null
    };
  }

  function isConflict(rec) {
    if (!rec) return false;
    if (rec.parentStatus === "Not sure") return true;
    if (rec.parentStatus === "Attended" && rec.teacherStatus === "A") return true;
    if (rec.parentStatus === "Absent" && (rec.teacherStatus === "P" || rec.teacherStatus === "L")) return true;
    return false;
  }

  function computeAttendanceStats(records) {
    let P = 0, A = 0, L = 0, E = 0;
    for (let i = 0; i < records.length; i++) {
      const s = records[i].teacherStatus;
      if (s === "P") P++;
      else if (s === "A") A++;
      else if (s === "L") L++;
      else if (s === "E") E++;
    }
    const counted = P + A + L;
    const pct = counted > 0 ? Math.round(((P + L) / counted) * 100) : 100;
    return { P: P, A: A, L: L, E: E, total: P + A + L + E, pct: pct };
  }

  function ringSVG(pct) {
    const r = 24;
    const c = 2 * Math.PI * r;
    const p = Math.min(Math.max(Number(pct) || 0, 0), 100);
    const off = c - (p / 100) * c;
    const color = p >= 85 ? "#059669" : p >= 75 ? "#d97706" : "#dc2626";
    return '<div style="position:relative;width:62px;height:62px;display:inline-flex;align-items:center;justify-content:center;">' +
      '<svg width="62" height="62" style="transform:rotate(-90deg);">' +
      '<circle cx="31" cy="31" r="' + r + '" stroke="#e2e8f0" stroke-width="6" fill="transparent"/>' +
      '<circle cx="31" cy="31" r="' + r + '" stroke="' + color + '" stroke-width="6" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" stroke-linecap="round" fill="transparent"/>' +
      '</svg><span style="position:absolute;font-size:12px;font-weight:800;color:#0f172a;">' + p + '%</span></div>';
  }

  // ---------- Seed Data (Offline Mode Only) ----------
  function buildSeedAttendance() {
    const today = localTodayISO();
    const ym = localMonthISO(today);
    const maxDay = Number(today.slice(8, 10));
    const records = [];
    const patterns = {
      stu_1: { abs: [5, 14], late: [9], exc: [], todayP: "Attended", todayT: "P", reason: "" },
      stu_2: { abs: [11], late: [], exc: [17], todayP: "Unconfirmed", todayT: "Unconfirmed", reason: "" },
      stu_3: { abs: [3, 8, 16, maxDay], late: [12], exc: [], todayP: "Absent", todayT: "A", reason: "Fever and mild cold" },
      stu_4: { abs: [2, 6, 10, 15, 18], late: [4, 13], exc: [], todayP: "Not sure", todayT: "P", reason: "Left home early, please confirm" }
    };
    Object.keys(patterns).forEach(function (sid) {
      const pat = patterns[sid];
      for (let d = 1; d <= maxDay; d++) {
        const dt = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, d);
        if (dt.getDay() === 0) continue;
        const iso = ym + "-" + String(d).padStart(2, "0");
        if (d === maxDay) {
          records.push({ studentId: sid, date: iso, parentStatus: pat.todayP, parentReason: pat.reason, teacherStatus: pat.todayT, teacherNote: pat.reason });
        } else {
          let st = "P", ps = "Attended", note = "";
          if (pat.abs.indexOf(d) !== -1) { st = "A"; ps = d % 2 === 0 ? "Absent" : "Unconfirmed"; note = ps === "Absent" ? "Family / unwell" : "Unreported absence"; }
          else if (pat.late.indexOf(d) !== -1) { st = "L"; note = "Arrived 10 mins late"; }
          else if (pat.exc.indexOf(d) !== -1) { st = "E"; ps = "Absent"; note = "Approved exam leave"; }
          records.push({ studentId: sid, date: iso, parentStatus: ps, parentReason: note, teacherStatus: st, teacherNote: note });
        }
      }
    });
    return records;
  }

  function defaultLocalDB() {
    return {
      institution: { name: "Vidya Vihar Academy", city: "Silchar", upiId: "vidyavihar@okaxis", ownerPhone: "9820098200", appPin: String(CFG.OFFLINE_APP_PIN || "2026") },
      nextRollSeq: 105,
      students: [
        mapStudent({
          id: "stu_1", rollNo: "TD-2026-101", name: "Aarav Patel", batch: "Class 10 - Maths & Sci (4 PM)",
          parentName: "Rajesh Patel", parentPhone: "9820111223", feeAmount: 2500, dueDate: "15 Dec 2026", daysLate: 6, feeStatus: "pending", rank: 2,
          homework: [{ id: 101, subject: "Maths", task: "Ex 4.2 Quadratic Equations (Q1-Q8)", done: true }, { id: 102, subject: "Physics", task: "Light Reflection Numericals", done: false }],
          testScores: [{ test: "T1", topic: "Real Numbers", score: 74, max: 100 }, { test: "T2", topic: "Polynomials", score: 78, max: 100 }, { test: "T3", topic: "Light Reflection", score: 82, max: 100 }, { test: "T4", topic: "Linear Eq.", score: 86, max: 100 }, { test: "T5", topic: "Quadratic Eq.", score: 91, max: 100 }]
        }),
        mapStudent({
          id: "stu_2", rollNo: "TD-2026-102", name: "Riya Patel", batch: "Class 9 - Foundation (5:30 PM)",
          parentName: "Rajesh Patel", parentPhone: "9820111223", feeAmount: 2200, dueDate: "12 Dec 2026", daysLate: 9, feeStatus: "verification_pending", lastUtr: "635219847201", rank: 1,
          homework: [{ id: 201, subject: "Maths", task: "Lines and Angles Ex 6.1", done: true }, { id: 202, subject: "Science", task: "Motion Graphs Practice", done: false }],
          testScores: [{ test: "T1", topic: "Number System", score: 80, max: 100 }, { test: "T2", topic: "Motion", score: 84, max: 100 }, { test: "T3", topic: "Force & Laws", score: 88, max: 100 }, { test: "T4", topic: "Triangles", score: 90, max: 100 }]
        }),
        mapStudent({
          id: "stu_3", rollNo: "TD-2026-103", name: "Diya Sharma", batch: "Class 10 - Maths & Sci (4 PM)",
          parentName: "Meena Sharma", parentPhone: "9811223344", feeAmount: 2500, dueDate: "10 Dec 2026", daysLate: 0, feeStatus: "paid", lastUtr: "634882910345", paidAt: new Date().toISOString(), rank: 1,
          homework: [{ id: 301, subject: "Maths", task: "Ex 4.2 Quadratic Equations (Q1-Q8)", done: true }],
          testScores: [{ test: "T1", topic: "Real Numbers", score: 88, max: 100 }, { test: "T2", topic: "Polynomials", score: 92, max: 100 }, { test: "T3", topic: "Quadratic Eq.", score: 95, max: 100 }]
        }),
        mapStudent({
          id: "stu_4", rollNo: "TD-2026-104", name: "Rohan Verma", batch: "Class 9 - Foundation (5:30 PM)",
          parentName: "Suresh Verma", parentPhone: "9876543210", feeAmount: 2200, dueDate: "10 Dec 2026", daysLate: 11, feeStatus: "pending", rank: 4,
          homework: [{ id: 401, subject: "Maths", task: "Lines and Angles Proof", done: false }],
          testScores: [{ test: "T1", topic: "Number System", score: 62, max: 100 }, { test: "T2", topic: "Motion", score: 68, max: 100 }, { test: "T3", topic: "Triangles", score: 74, max: 100 }]
        })
      ],
      attendance: buildSeedAttendance(),
      referrals: [{ id: "ref_1", studentName: "Vivaan Kulkarni", className: "Class 10", referredBy: "Aarav Patel (Parent)", phone: "9823019283" }],
      auditLogs: [{ id: "log_1", timestamp: "2:10 PM", actor: "Meena Sharma (Parent)", action: "Reported Absent", details: "[TD-2026-103] Diya Sharma - Fever" }]
    };
  }

  function loadLocalDB() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const db = defaultLocalDB();
    saveLocalDB(db);
    return db;
  }

  function saveLocalDB(db) {
    try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db)); } catch (e) {}
  }

  // ---------- Application State ----------
  const state = {
    cloud: CLOUD_MODE && !!supabase,
    deviceId: getDeviceId(),
    legalAccepted: localStorage.getItem(LEGAL_KEY) === "1",
    legalTab: "terms",
    legalChecked: false,
    loading: CLOUD_MODE && !!supabase,
    syncing: false,
    session: null,
    authMode: "signin",
    authPhone: "",
    authPin: "",
    showPin: false,
    role: localStorage.getItem("td_role") || "owner",
    offlineUnlocked: localStorage.getItem("td_v3_unlocked") === "1",
    screen: "login",
    parentPreview: false,
    parentPhone: "9820111223",
    activeChildIdx: 0,
    activeTab: "fees",
    feeFilter: "pending",
    attDate: localTodayISO(),
    attBatch: "All",
    selectedStudentId: "",
    institution: null,
    nextRollSeq: 105,
    students: [],
    attendance: [],
    attIndex: {},
    referrals: [],
    auditLogs: [],
    modal: null,
    authError: "",
    licError: "",
    busy: false,
    parentDraftReason: "",
    tourChecked: {}
  };

  function rebuildAttIndex() {
    const idx = {};
    for (let i = 0; i < state.attendance.length; i++) {
      const r = state.attendance[i];
      idx[r.studentId + "|" + r.date] = r;
    }
    state.attIndex = idx;
  }

  function getAttFor(studentId, dateISO) {
    return state.attIndex[String(studentId) + "|" + dateISO] || null;
  }

  let localDB = null;
  if (!state.cloud) {
    localDB = loadLocalDB();
    state.institution = localDB.institution;
    state.nextRollSeq = localDB.nextRollSeq;
    state.students = localDB.students;
    state.attendance = localDB.attendance;
    state.referrals = localDB.referrals;
    state.auditLogs = localDB.auditLogs;
    state.selectedStudentId = state.students[0] ? state.students[0].id : "";
    rebuildAttIndex();
  }

  function syncLocal() {
    if (state.cloud) return;
    localDB = {
      institution: state.institution,
      nextRollSeq: state.nextRollSeq,
      students: state.students,
      attendance: state.attendance,
      referrals: state.referrals,
      auditLogs: state.auditLogs
    };
    saveLocalDB(localDB);
  }

  function pushAudit(actor, action, details) {
    if (state.cloud) return;
    state.auditLogs.unshift({
      id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      timestamp: nowTime(),
      actor: actor,
      action: action,
      details: details
    });
    if (state.auditLogs.length > 60) state.auditLogs.length = 60;
  }

  function toast(msg) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    root.innerHTML = '<div class="toast-bar">' + esc(msg) + '</div>';
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { root.innerHTML = ""; }, 2900);
  }

  // ---------- Cloud Cache Helpers (Instant Startup!) ----------
  function cloudCacheKey() {
    if (!state.session || !state.session.user) return null;
    return "td_cache_" + state.session.user.id + "_" + state.role;
  }

  function saveCloudCache() {
    const k = cloudCacheKey();
    if (!k) return;
    try {
      localStorage.setItem(k, JSON.stringify({
        institution: state.institution,
        nextRollSeq: state.nextRollSeq,
        students: state.students,
        attendance: state.attendance,
        referrals: state.referrals,
        auditLogs: state.auditLogs
      }));
    } catch (e) {}
  }

  function loadCloudCache() {
    const k = cloudCacheKey();
    if (!k) return false;
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return false;
      const d = JSON.parse(raw);
      state.institution = d.institution || null;
      state.nextRollSeq = d.nextRollSeq || 101;
      state.students = d.students || [];
      state.attendance = d.attendance || [];
      state.referrals = d.referrals || [];
      state.auditLogs = d.auditLogs || [];
      state.selectedStudentId = state.students[0] ? state.students[0].id : "";
      rebuildAttIndex();
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearCloudCache() {
    const k = cloudCacheKey();
    if (k) localStorage.removeItem(k);
  }

  function isOwnerLicensed() {
    if (!state.cloud) return true;
    const i = state.institution;
    if (!i || !i.licenseActive) return false;
    if (i.licenseExpiresAt && new Date(i.licenseExpiresAt) <= new Date()) return false;
    if (i.boundDeviceId && i.boundDeviceId !== state.deviceId) return false;
    return true;
  }

  function maybeAutoOpenTour() {
    if (!state.legalAccepted || state.loading || state.modal) return;
    if (state.cloud && (!state.session || (state.role === "owner" && !isOwnerLicensed()))) return;
    if (!state.cloud && (!state.offlineUnlocked || state.screen === "login")) return;

    const tourRole = (state.role === "parent" || state.parentPreview) ? "parent" : "owner";
    if (state.tourChecked[tourRole]) return;
    state.tourChecked[tourRole] = true;

    if (localStorage.getItem("td_tour_done_" + tourRole) !== "1") {
      state.modal = { type: "tour", role: tourRole, step: 0 };
      renderModal();
    }
  }

  // ---------- Cloud Sync ----------
  async function loadCloudData(silent) {
    if (!state.cloud || !state.session) {
      state.loading = false;
      render();
      return;
    }
    if (silent) {
      state.syncing = true;
    } else {
      const hasCache = loadCloudCache();
      if (hasCache) {
        state.loading = false;
        state.syncing = true;
        render();
      } else {
        state.loading = true;
        render();
      }
    }

    try {
      if (state.role === "owner") {
        const instRes = await supabase
          .from("institutions")
          .select("*")
          .eq("owner_user_id", state.session.user.id)
          .maybeSingle();

        const inst = instRes.data;
        state.institution = inst ? {
          id: inst.id,
          name: inst.name,
          city: inst.city || "",
          upiId: inst.upi_vpa || "",
          ownerPhone: inst.owner_phone || "",
          nextRollSeq: inst.next_roll_seq || 101,
          licenseActive: !!inst.license_active,
          licenseExpiresAt: inst.license_expires_at,
          boundDeviceId: inst.bound_device_id
        } : null;

        if (isOwnerLicensed()) {
          const [stRes, attRes, refRes, logRes] = await Promise.all([
            supabase.from("students").select("*").eq("institution_id", inst.id).order("created_at", { ascending: false }),
            supabase.from("daily_attendance").select("*").eq("institution_id", inst.id).order("session_date", { ascending: false }).limit(2000),
            supabase.from("referrals").select("*").eq("institution_id", inst.id).order("created_at", { ascending: false }),
            supabase.from("audit_logs").select("*").eq("institution_id", inst.id).order("created_at", { ascending: false }).limit(50)
          ]);
          state.students = (stRes.data || []).map(mapStudent);
          state.attendance = (attRes.data || []).map(mapAttRecord);
          state.referrals = (refRes.data || []).map(function (r) {
            return { id: String(r.id), studentName: r.student_name, className: r.class_name, referredBy: r.referred_by, phone: r.phone };
          });
          state.auditLogs = (logRes.data || []).map(function (l) {
            return { id: String(l.id), timestamp: new Date(l.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), actor: l.actor_name, action: l.action, details: l.details };
          });
          state.nextRollSeq = inst.next_roll_seq || 101;
          if (!state.selectedStudentId || !state.students.some(function (s) { return s.id === state.selectedStudentId; })) {
            state.selectedStudentId = state.students[0] ? state.students[0].id : "";
          }
          rebuildAttIndex();
          saveCloudCache();
        }
      } else {
        const kidRes = await supabase
          .from("students")
          .select("*, institutions(name, city, upi_vpa)")
          .order("created_at", { ascending: true });
        state.students = (kidRes.data || []).map(mapStudent);
        if (state.students.length > 0) {
          const i = state.students[0].institutions || {};
          state.institution = { name: i.name || "TuitionDesk", city: i.city || "", upiId: i.upi_vpa || "" };
          const attRes = await supabase
            .from("daily_attendance")
            .select("*")
            .in("student_id", state.students.map(function (k) { return k.id; }))
            .order("session_date", { ascending: false })
            .limit(1000);
          state.attendance = (attRes.data || []).map(mapAttRecord);
        } else {
          state.institution = { name: "TuitionDesk", city: "", upiId: "" };
          state.attendance = [];
        }
        rebuildAttIndex();
        saveCloudCache();
      }
    } catch (err) {
      toast("Sync error: " + (err.message || err));
    } finally {
      state.loading = false;
      state.syncing = false;
      render();
      maybeAutoOpenTour();
    }
  }

  function getStudentRecords(studentId, monthFilter) {
    return state.attendance
      .filter(function (r) {
        if (r.studentId !== String(studentId)) return false;
        if (monthFilter && monthFilter !== "ALL") return r.date.slice(0, 7) === monthFilter;
        return true;
      })
      .sort(function (a, b) { return b.date.localeCompare(a.date); });
  }

  function getUniqueBatches() {
    const set = {};
    state.students.forEach(function (s) { set[s.batch] = true; });
    return ["All"].concat(Object.keys(set));
  }

  function getParentKids() {
    if (state.cloud) return state.students;
    const matched = state.students.filter(function (s) { return s.parentPhone === state.parentPhone; });
    return matched.length > 0 ? matched : (state.students[0] ? [state.students[0]] : []);
  }

  function getPortalStudent() {
    if (state.role === "parent" && !state.parentPreview) {
      const list = getParentKids();
      return list[state.activeChildIdx] || list[0] || null;
    }
    return state.students.find(function (s) { return s.id === state.selectedStudentId; }) || state.students[0] || null;
  }

  // ---------- Main Render ----------
  function render() {
    const root = document.getElementById("app");
    if (!root) return;

    if (!state.legalAccepted) {
      root.innerHTML = renderLegalGate();
      renderModal();
      return;
    }

    if (state.loading) {
      root.innerHTML = '<div class="auth-bg min-h-screen flex items-center justify-center p-6 text-white text-center">' +
        '<div><div style="width:56px;height:56px;border-radius:16px;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-size:28px;margin:0 auto 12px;">🎓</div>' +
        '<div style="font-size:18px;font-weight:800;">TuitionDesk</div><div style="font-size:12px;color:#c7d2fe;margin-top:4px;">Loading workspace securely...</div></div></div>';
      renderModal();
      return;
    }

    if (!state.cloud && !state.offlineUnlocked) {
      root.innerHTML = renderOfflineLock();
      renderModal();
      return;
    }

    if (state.cloud && !state.session) {
      root.innerHTML = renderCloudAuth();
      renderModal();
      return;
    }

    if (state.cloud && state.role === "owner" && !isOwnerLicensed()) {
      root.innerHTML = renderLicenseGate();
      renderModal();
      return;
    }

    if (!state.cloud && state.screen === "login") {
      root.innerHTML = renderOfflineRoleSelect();
      renderModal();
      return;
    }

    const showParent = state.role === "parent" || state.parentPreview;
    const inst = state.institution || { name: "TuitionDesk", city: "", upiId: "" };
    const pendingStudents = state.students.filter(function (s) { return s.feeStatus !== "paid"; });
    const verifyCount = state.students.filter(function (s) { return s.feeStatus === "verification_pending"; }).length;
    const today = localTodayISO();
    const presentToday = state.students.filter(function (s) {
      const r = getAttFor(s.id, today);
      return r && (r.teacherStatus === "P" || r.teacherStatus === "L");
    }).length;

    let headerHtml = '<header class="brand-bg text-white px-4 pb-4 safe-top sticky top-0 z-30">' +
      '<div class="flex items-center justify-between gap-2">' +
        '<div class="flex items-center gap-2.5 min-w-0">' +
          '<div style="width:38px;height:38px;border-radius:11px;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;flex-shrink:0;">' + esc((inst.name || "T").charAt(0).toUpperCase()) + '</div>' +
          '<div class="min-w-0">' +
            '<h1 class="text-[15px] font-extrabold truncate leading-tight">' + esc(inst.name) + '</h1>' +
            '<p class="text-[11px] text-indigo-200 truncate flex items-center gap-1.5">' +
              '<span style="width:6px;height:6px;border-radius:999px;background:' + (state.syncing ? '#fbbf24' : '#34d399') + ';display:inline-block;"></span>' +
              (showParent ? 'Parent & Student Portal' : (state.students.length + ' Students • ' + (state.cloud ? (state.syncing ? 'Syncing...' : 'Cloud') : 'Local'))) +
            '</p>' +
          '</div>' +
        '</div>' +
        '<div class="flex items-center gap-1.5 flex-shrink-0">' +
          '<button data-action="open-tour" title="App Guide" class="icon-btn btn-press">?</button>' +
          (state.cloud ? '<button data-action="refresh-cloud" title="Sync" class="icon-btn btn-press">↻</button>' : '') +
          (!showParent ? '<button data-action="open-enroll" class="btn-press bg-white text-indigo-950 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg">+ Enroll</button>' : '') +
          '<button data-action="switch-or-signout" class="btn-press text-[11px] font-bold px-2.5 py-1.5 rounded-lg text-white" style="background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2);">' +
            (state.cloud ? 'Sign Out' : 'Switch') +
          '</button>' +
        '</div>' +
      '</div>';

    if (!showParent) {
      headerHtml += '<div class="grid grid-cols-3 gap-2 mt-3.5">' +
        '<div class="kpi-chip"><div class="text-[10px] text-indigo-200 font-semibold">Pending Fees</div><div class="text-[13px] font-extrabold text-rose-200 mt-0.5">₹' + pendingStudents.reduce(function (a, b) { return a + b.feeAmount; }, 0).toLocaleString("en-IN") + '</div></div>' +
        '<div class="kpi-chip"><div class="text-[10px] text-indigo-200 font-semibold">UTR Check</div><div class="text-[13px] font-extrabold text-amber-200 mt-0.5">' + verifyCount + ' Pending</div></div>' +
        '<div class="kpi-chip"><div class="text-[10px] text-indigo-200 font-semibold">Present Today</div><div class="text-[13px] font-extrabold text-emerald-200 mt-0.5">' + presentToday + '/' + state.students.length + '</div></div>' +
      '</div>';
    }
    headerHtml += '</header>';

    let bodyHtml = '<main class="flex-1 p-3.5 pb-24 space-y-3 fade-in">';
    if (showParent) bodyHtml += renderParentPortal();
    else if (state.activeTab === "fees") bodyHtml += renderFeesTab();
    else if (state.activeTab === "attendance") bodyHtml += renderAttendanceTab();
    else if (state.activeTab === "tests") bodyHtml += renderTestsTab();
    else bodyHtml += renderOwnerTab();
    bodyHtml += '</main>';

    let footerHtml = "";
    if (!showParent) {
      const tabs = [
        { id: "fees", label: "Fees", icon: "₹" },
        { id: "attendance", label: "Attendance", icon: "✓" },
        { id: "tests", label: "Tests", icon: "📊" },
        { id: "owner", label: "Owner", icon: "⚙" }
      ];
      footerHtml = '<nav class="bottom-nav px-2 pt-1.5 safe-bottom flex gap-1">' +
        tabs.map(function (t) {
          return '<button data-action="tab" data-tab="' + t.id + '" class="nav-item ' + (state.activeTab === t.id ? 'active' : '') + '">' +
            '<span style="font-size:15px;font-weight:800;line-height:1.1;">' + t.icon + '</span>' +
            '<span style="margin-top:2px;">' + t.label + '</span></button>';
        }).join("") + '</nav>';
    } else {
      const ps = getPortalStudent();
      footerHtml = '<div class="bottom-nav px-4 pt-2.5 safe-bottom flex items-center justify-between">' +
        '<span class="text-xs font-bold text-slate-700">' + esc(ps ? ps.parentName : "Parent") + '</span>' +
        (state.parentPreview
          ? '<button data-action="exit-preview" class="text-xs font-extrabold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg">← Back to Owner</button>'
          : '<button data-action="open-tour" class="text-xs font-extrabold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg">App Guide</button>') +
      '</div>';
    }

    root.innerHTML = headerHtml + bodyHtml + footerHtml;
    renderModal();
  }

  // ---------- SCREEN 0: MANDATORY TERMS & PRIVACY GATE ----------
  function renderLegalGate() {
    return '<div class="auth-bg min-h-screen flex items-center justify-center p-4 safe-top safe-bottom">' +
      '<div class="w-full max-w-sm auth-card">' +
        '<div class="brand-bg p-6 text-white text-center">' +
          '<div style="width:52px;height:52px;border-radius:16px;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.24);display:flex;align-items:center;justify-content:center;font-size:24px;margin:0 auto;">🛡️</div>' +
          '<h1 class="text-lg font-extrabold mt-3 tracking-tight">Welcome to TuitionDesk</h1>' +
          '<p class="text-[11px] text-indigo-200 mt-1">Please review and accept our Terms & Privacy Notice to continue</p>' +
        '</div>' +
        '<div class="p-5 space-y-3.5">' +
          '<div class="seg-wrap">' +
            '<button type="button" data-action="legal-tab" data-tab="terms" class="seg-btn ' + (state.legalTab === "terms" ? "active" : "") + '">Terms & Conditions</button>' +
            '<button type="button" data-action="legal-tab" data-tab="privacy" class="seg-btn ' + (state.legalTab === "privacy" ? "active" : "") + '">Privacy Notes</button>' +
          '</div>' +
          '<div class="legal-scroll">' + (state.legalTab === "terms" ? TERMS_HTML : PRIVACY_HTML) + '</div>' +
          '<label class="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">' +
            '<input type="checkbox" id="legal-accept-box" ' + (state.legalChecked ? 'checked' : '') + ' style="width:18px;height:18px;margin-top:1px;accent-color:#3730a3;flex-shrink:0;" />' +
            '<span class="text-[11px] font-bold text-slate-700 leading-snug">I have read and accept the <strong>Terms & Conditions</strong> and <strong>Privacy Notes</strong> of TuitionDesk.</span>' +
          '</label>' +
          '<button type="button" data-action="accept-legal" ' + (state.legalChecked ? '' : 'disabled') + ' class="btn-press w-full brand-bg disabled:opacity-40 text-white font-extrabold py-3.5 rounded-xl text-sm">' +
            'Accept & Enter TuitionDesk →' +
          '</button>' +
        '</div>' +
      '</div></div>';
  }

  // ---------- INTERACTIVE CLOUD LOGIN ----------
  function renderCloudAuth() {
    const isOwner = state.role === "owner";
    const digits = state.authPhone.replace(/\D/g, "").length;
    return '<div class="auth-bg min-h-screen flex items-center justify-center p-4 safe-top safe-bottom">' +
      '<div class="w-full max-w-sm auth-card">' +
        '<div class="brand-bg p-6 text-white">' +
          '<div class="flex items-center justify-between">' +
            '<div class="flex items-center gap-2.5">' +
              '<div style="width:44px;height:44px;border-radius:13px;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.24);display:flex;align-items:center;justify-content:center;font-size:22px;">🎓</div>' +
              '<div><h1 class="text-lg font-extrabold leading-tight tracking-tight">TuitionDesk</h1><p class="text-[11px] text-indigo-200">Smart Coaching Management OS</p></div>' +
            '</div>' +
            '<span class="sync-pill">● Secure</span>' +
          '</div>' +
        '</div>' +
        '<form data-form="cloud-auth" class="p-5 space-y-3.5">' +
          '<div>' +
            '<label class="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1.5">Select Your Portal</label>' +
            '<div class="seg-wrap">' +
              '<button type="button" data-action="pick-role" data-role="owner" class="seg-btn ' + (isOwner ? "active" : "") + '">👨‍🏫 Teacher / Owner</button>' +
              '<button type="button" data-action="pick-role" data-role="parent" class="seg-btn ' + (!isOwner ? "active" : "") + '">👪 Parent / Student</button>' +
            '</div>' +
          '</div>' +
          '<div class="p-2.5 rounded-xl text-[11px] font-semibold leading-relaxed ' + (isOwner ? 'bg-indigo-50 text-indigo-950 border border-indigo-100' : 'bg-emerald-50 text-emerald-950 border border-emerald-100') + '">' +
            (isOwner
              ? '<strong>Owner Portal:</strong> Manage students, daily attendance, UTR fee verification, and WhatsApp PDF reports.'
              : '<strong>Parent & Student Portal:</strong> Sign in with the mobile number registered by your teacher to view attendance, homework, fees & PDFs.') +
          '</div>' +
          '<div class="flex gap-2 border-b border-slate-100 pb-2">' +
            '<button type="button" data-action="auth-mode-set" data-mode="signin" class="text-xs font-extrabold px-3 py-1.5 rounded-lg ' + (state.authMode === "signin" ? "bg-slate-900 text-white" : "text-slate-500 bg-slate-100") + '">Sign In</button>' +
            '<button type="button" data-action="auth-mode-set" data-mode="signup" class="text-xs font-extrabold px-3 py-1.5 rounded-lg ' + (state.authMode === "signup" ? "bg-slate-900 text-white" : "text-slate-500 bg-slate-100") + '">New Account</button>' +
          '</div>' +
          '<div>' +
            '<div class="flex justify-between items-center mb-1"><label class="text-[11px] font-bold text-slate-600 uppercase">Mobile Number</label><span class="text-[10px] font-extrabold ' + (digits === 10 ? 'text-emerald-600' : 'text-slate-400') + '">' + digits + '/10 digits</span></div>' +
            '<div class="phone-group"><span class="phone-prefix">+91</span><input id="auth-phone-input" name="phone" type="tel" inputmode="numeric" maxlength="10" required placeholder="10-digit mobile number" value="' + esc(state.authPhone) + '" /></div>' +
          '</div>' +
          '<div>' +
            '<label class="text-[11px] font-bold text-slate-600 uppercase block mb-1">6+ Character PIN / Password</label>' +
            '<div class="pin-wrap">' +
              '<input id="auth-pin-input" name="pin" type="' + (state.showPin ? 'text' : 'password') + '" minlength="6" required placeholder="' + (state.authMode === "signup" ? 'Create a strong PIN (min 6 chars)' : 'Enter your PIN / password') + '" value="' + esc(state.authPin) + '" class="input-field" />' +
              '<button type="button" data-action="toggle-pin-vis" class="pin-eye" title="Show/Hide PIN">' + (state.showPin ? '🙈' : '👁') + '</button>' +
            '</div>' +
          '</div>' +
          (state.authError ? '<div class="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">' + esc(state.authError) + '</div>' : '') +
          '<button type="submit" ' + (state.busy ? 'disabled' : '') + ' class="btn-press w-full brand-bg text-white font-extrabold py-3.5 rounded-xl text-sm shadow-sm">' +
            (state.busy ? 'Authenticating...' : (state.authMode === "signin" ? 'Sign In to ' + (isOwner ? 'Owner Portal' : 'Parent Portal') + ' →' : 'Create Account & Continue →')) +
          '</button>' +
          '<div class="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">' +
            '<button type="button" data-action="open-legal" data-tab="terms" class="text-slate-500 font-bold underline">Terms & Conditions</button>' +
            '<button type="button" data-action="open-legal" data-tab="privacy" class="text-slate-500 font-bold underline">Privacy Notes</button>' +
          '</div>' +
        '</form>' +
      '</div></div>';
  }

  // ---------- PROFESSIONAL LICENSE ACTIVATION SCREEN ----------
  function renderLicenseGate() {
    const inst = state.institution;
    const hasInst = !!inst;
    const deviceMismatch = hasInst && inst.licenseActive && inst.boundDeviceId && inst.boundDeviceId !== state.deviceId;
    const statusText = deviceMismatch
      ? "This license is currently bound to another phone. Contact your administrator to reset device binding."
      : (hasInst && !inst.licenseActive)
      ? "Your institution subscription is currently inactive or expired. Enter an active key or tap Refresh Status after renewal."
      : "Enter the Institution License Key assigned to your coaching centre to unlock your workspace.";

    return '<div class="auth-bg min-h-screen flex items-center justify-center p-4 safe-top safe-bottom">' +
      '<div class="w-full max-w-sm auth-card">' +
        '<div class="brand-bg p-6 text-white text-center">' +
          '<div style="width:52px;height:52px;border-radius:16px;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;font-size:24px;margin:0 auto;">🔐</div>' +
          '<h1 class="text-lg font-extrabold mt-3 tracking-tight">Institution Activation</h1>' +
          '<p class="text-xs text-indigo-200 mt-1">Server-Verified License Security</p>' +
        '</div>' +
        '<form data-form="activate-license" class="p-5 space-y-3">' +
          '<div class="text-xs text-slate-700 bg-slate-50 border border-slate-200 p-3 rounded-xl leading-relaxed">' + esc(statusText) + '</div>' +
          '<div><label class="text-[10px] font-extrabold text-slate-500 uppercase">Activation License Key</label><input name="licenseKey" required placeholder="TD-XXXX-XXXX-XXXX" class="input-field mt-1 text-center uppercase font-extrabold" style="letter-spacing:0.08em;" /></div>' +
          (!hasInst
            ? '<input name="instName" required placeholder="Coaching Centre Name" class="input-field" />' +
              '<div class="grid grid-cols-2 gap-2"><input name="city" required placeholder="City" class="input-field" /><input name="upiId" required placeholder="Merchant UPI ID" class="input-field" /></div>'
            : '') +
          (state.licError ? '<p class="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">' + esc(state.licError) + '</p>' : '') +
          '<button type="submit" ' + (state.busy ? 'disabled' : '') + ' class="btn-press w-full brand-bg text-white font-extrabold py-3.5 rounded-xl text-sm">' + (state.busy ? 'Verifying on Server...' : 'Verify & Activate →') + '</button>' +
          (hasInst ? '<button type="button" data-action="refresh-cloud" class="btn-press w-full bg-indigo-50 border border-indigo-200 text-indigo-800 font-extrabold py-2.5 rounded-xl text-xs">↻ Refresh License Status</button>' : '') +
          '<div class="flex justify-between pt-2 border-t border-slate-100 text-xs">' +
            '<button type="button" data-action="switch-or-signout" class="text-slate-500 font-bold">Sign Out</button>' +
            '<button type="button" data-action="open-legal" data-tab="privacy" class="text-slate-400 font-semibold underline">Privacy</button>' +
            '<button type="button" data-action="open-delete" class="text-rose-600 font-bold">Delete Account</button>' +
          '</div>' +
        '</form>' +
      '</div></div>';
  }

  function renderOfflineLock() {
    return '<div class="auth-bg min-h-screen flex items-center justify-center p-4 safe-top safe-bottom">' +
      '<div class="w-full max-w-sm auth-card">' +
        '<div class="brand-bg p-6 text-white text-center">' +
          '<div style="font-size:30px;">🔒</div>' +
          '<h1 class="text-lg font-extrabold mt-2">TuitionDesk Private</h1>' +
          '<p class="text-xs text-indigo-200 mt-1">Offline Mode Passcode</p>' +
        '</div>' +
        '<form data-form="offline-unlock" class="p-5 space-y-3">' +
          '<div class="pin-wrap"><input name="pin" type="' + (state.showPin ? 'text' : 'password') + '" inputmode="numeric" required placeholder="Enter passcode" class="input-field text-center text-base font-extrabold" style="letter-spacing:0.25em;" />' +
          '<button type="button" data-action="toggle-pin-vis" class="pin-eye">' + (state.showPin ? '🙈' : '👁') + '</button></div>' +
          (state.authError ? '<p class="text-xs font-bold text-rose-600 text-center">' + esc(state.authError) + '</p>' : '') +
          '<button type="submit" class="btn-press w-full brand-bg text-white font-extrabold py-3.5 rounded-xl text-sm">Unlock Workspace →</button>' +
        '</form>' +
      '</div></div>';
  }

  function renderOfflineRoleSelect() {
    const isOwner = state.role === "owner";
    return '<div class="auth-bg min-h-screen flex items-center justify-center p-4 safe-top safe-bottom">' +
      '<div class="w-full max-w-sm auth-card">' +
        '<div class="brand-bg p-5 text-white flex items-center justify-between">' +
          '<div><h1 class="text-lg font-extrabold">TuitionDesk</h1><p class="text-[11px] text-indigo-200">' + esc(state.institution.name) + ' • Local Mode</p></div>' +
          '<button data-action="lock-offline" class="btn-press text-[11px] font-bold px-2.5 py-1.5 rounded-lg text-white" style="background:rgba(255,255,255,0.14);">🔒 Lock</button>' +
        '</div>' +
        '<div class="p-5 space-y-3.5">' +
          '<div class="seg-wrap">' +
            '<button data-action="pick-role" data-role="owner" class="seg-btn ' + (isOwner ? "active" : "") + '">👨‍🏫 Teacher / Owner</button>' +
            '<button data-action="pick-role" data-role="parent" class="seg-btn ' + (!isOwner ? "active" : "") + '">👪 Parent / Student</button>' +
          '</div>' +
          (isOwner
            ? '<button data-action="enter-owner" class="btn-press w-full brand-bg text-white font-extrabold py-3.5 rounded-xl text-sm">Open Owner Dashboard →</button>'
            : '<form data-form="offline-parent-login" class="space-y-3">' +
                '<div class="phone-group"><span class="phone-prefix">+91</span><input name="phone" type="tel" maxlength="10" required value="' + esc(state.parentPhone) + '" placeholder="10-digit parent mobile" /></div>' +
                '<button type="submit" class="btn-press w-full bg-emerald-600 text-white font-extrabold py-3.5 rounded-xl text-sm">Open Parent Portal →</button>' +
              '</form>') +
          '<div class="flex justify-between pt-2 border-t border-slate-100 text-[11px]">' +
            '<button type="button" data-action="open-legal" data-tab="terms" class="text-slate-500 font-bold underline">Terms</button>' +
            '<button type="button" data-action="open-legal" data-tab="privacy" class="text-slate-500 font-bold underline">Privacy Notes</button>' +
          '</div>' +
        '</div>' +
      '</div></div>';
  }

  // ---------- TAB 1: FEES ----------
  function renderFeesTab() {
    const pending = state.students.filter(function (s) { return s.feeStatus !== "paid"; });
    const verify = state.students.filter(function (s) { return s.feeStatus === "verification_pending"; });
    const paid = state.students.filter(function (s) { return s.feeStatus === "paid"; });
    const list = state.feeFilter === "pending" ? pending : state.feeFilter === "verify" ? verify : state.feeFilter === "paid" ? paid : state.students;

    let html = '<div class="card p-3.5 flex items-center justify-between gap-2">' +
      '<div><div class="text-sm font-extrabold text-slate-900">Fee Collection</div><div class="text-[11px] text-slate-500">UTR approval, receipts & reminders</div></div>' +
      '<button data-action="open-bulk-remind" ' + (pending.length === 0 ? 'disabled' : '') + ' class="btn-press bg-emerald-600 disabled:bg-slate-300 text-white text-xs font-extrabold px-3 py-2 rounded-xl flex-shrink-0">Remind (' + pending.length + ')</button>' +
    '</div>' +
    '<input type="search" data-search-target="fees-list" placeholder="Search name, roll no, or parent..." class="input-field" />' +
    '<div class="chip-scroll no-scrollbar">' +
      '<button data-action="fee-filter" data-filter="pending" class="chip-btn ' + (state.feeFilter === "pending" ? "active" : "") + '">Unpaid (' + pending.length + ')</button>' +
      '<button data-action="fee-filter" data-filter="verify" class="chip-btn ' + (state.feeFilter === "verify" ? "active" : "") + '">Verify UTR (' + verify.length + ')</button>' +
      '<button data-action="fee-filter" data-filter="paid" class="chip-btn ' + (state.feeFilter === "paid" ? "active" : "") + '">Paid (' + paid.length + ')</button>' +
      '<button data-action="fee-filter" data-filter="all" class="chip-btn ' + (state.feeFilter === "all" ? "active" : "") + '">All (' + state.students.length + ')</button>' +
    '</div>' +
    '<div id="fees-list" class="space-y-2.5">';

    if (list.length === 0) {
      html += '<div class="card p-6 text-center space-y-2"><div class="text-xs font-bold text-slate-500">No students in this filter yet.</div>' +
        (state.students.length === 0 ? '<button data-action="open-enroll" class="btn-press brand-bg text-white text-xs font-extrabold px-4 py-2 rounded-xl">+ Enroll First Student</button>' : '') + '</div>';
    } else {
      list.forEach(function (st) {
        const searchKey = (st.name + " " + st.rollNo + " " + st.parentName + " " + st.parentPhone + " " + st.batch).toLowerCase();
        const badge = st.feeStatus === "paid"
          ? '<span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">PAID</span>'
          : st.feeStatus === "verification_pending"
          ? '<span class="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">VERIFY UTR</span>'
          : '<span class="text-[10px] font-extrabold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full">' + (st.daysLate > 0 ? st.daysLate + 'd late' : 'PENDING') + '</span>';

        html += '<div data-search-card="' + esc(searchKey) + '" class="card p-3.5 space-y-2.5">' +
          '<div class="flex items-start justify-between gap-2">' +
            '<div class="min-w-0">' +
              '<div class="flex flex-wrap items-center gap-1.5">' +
                '<span class="text-[10px] font-extrabold bg-indigo-50 text-indigo-800 px-1.5 py-0.5 rounded">' + esc(st.rollNo) + '</span>' +
                '<span class="text-sm font-extrabold text-slate-900">' + esc(st.name) + '</span>' +
              '</div>' +
              '<div class="text-[11px] text-slate-500 mt-0.5 truncate">' + esc(st.batch) + '</div>' +
              '<div class="text-[11px] text-slate-400">' + esc(st.parentName) + ' • +91 ' + esc(st.parentPhone) + '</div>' +
            '</div>' +
            '<div class="text-right flex-shrink-0">' +
              '<div class="text-sm font-extrabold text-slate-900">₹' + st.feeAmount.toLocaleString("en-IN") + '</div>' +
              '<div class="mt-0.5">' + badge + '</div>' +
            '</div>' +
          '</div>';

        if (st.feeStatus === "verification_pending") {
          html += '<div class="bg-amber-50 border border-amber-200 p-2.5 rounded-xl flex items-center justify-between gap-2">' +
            '<div><div class="text-[10px] font-extrabold text-amber-800 uppercase">UTR Submitted</div><div class="text-xs font-extrabold text-slate-900">' + esc(st.lastUtr) + '</div></div>' +
            '<div class="flex gap-1.5">' +
              '<button data-action="verify-pay" data-id="' + esc(st.id) + '" data-approve="0" class="btn-press bg-white border border-rose-200 text-rose-600 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg">Reject</button>' +
              '<button data-action="verify-pay" data-id="' + esc(st.id) + '" data-approve="1" class="btn-press bg-emerald-600 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg">Approve</button>' +
            '</div></div>';
        } else if (st.feeStatus === "pending") {
          html += '<div class="flex justify-end gap-1.5 pt-2 border-t border-slate-100">' +
            '<button data-action="verify-pay" data-id="' + esc(st.id) + '" data-approve="1" class="btn-press bg-slate-100 text-slate-800 text-[11px] font-bold px-2.5 py-1.5 rounded-lg">Mark Paid</button>' +
            '<button data-action="wa-fee" data-id="' + esc(st.id) + '" class="btn-press bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg">WhatsApp</button>' +
          '</div>';
        } else {
          html += '<div class="flex justify-end gap-1.5 pt-2 border-t border-slate-100">' +
            '<button data-action="pdf-receipt" data-id="' + esc(st.id) + '" class="btn-press bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-extrabold px-3 py-1.5 rounded-lg">🧾 Share Receipt PDF</button>' +
          '</div>';
        }
        html += '</div>';
      });
    }
    return html + '</div>';
  }

  // ---------- TAB 2: ADVANCED ATTENDANCE ----------
  function renderAttendanceTab() {
    const batches = getUniqueBatches();
    const filtered = state.attBatch === "All" ? state.students : state.students.filter(function (s) { return s.batch === state.attBatch; });

    let cP = 0, cA = 0, cL = 0, cE = 0, cU = 0, cConflict = 0;
    filtered.forEach(function (s) {
      const r = getAttFor(s.id, state.attDate);
      const t = r ? r.teacherStatus : "Unconfirmed";
      if (t === "P") cP++; else if (t === "A") cA++; else if (t === "L") cL++; else if (t === "E") cE++; else cU++;
      if (isConflict(r)) cConflict++;
    });

    const dayPct = (cP + cA + cL) > 0 ? Math.round(((cP + cL) / (cP + cA + cL)) * 100) : 0;

    const sorted = filtered.slice().sort(function (a, b) {
      const prio = function (s) {
        const r = getAttFor(s.id, state.attDate);
        if (isConflict(r)) return 0;
        const t = r ? r.teacherStatus : "Unconfirmed";
        if (t === "A" || (r && r.parentStatus === "Absent")) return 1;
        if (t === "Unconfirmed") return 2;
        if (t === "L") return 3;
        if (t === "E") return 4;
        return 5;
      };
      return prio(a) - prio(b) || a.rollNo.localeCompare(b.rollNo);
    });

    const unreportedAbs = filtered.filter(function (s) {
      const r = getAttFor(s.id, state.attDate);
      return r && r.teacherStatus === "A" && r.parentStatus !== "Absent";
    });

    let html = '<div class="card p-3 space-y-2.5">' +
      '<div class="flex items-center gap-1.5">' +
        '<button data-action="att-date-shift" data-delta="-1" class="btn-press bg-slate-100 border border-slate-200 px-3 py-2 rounded-lg text-xs font-extrabold">◀</button>' +
        '<input type="date" id="att-date-picker" value="' + esc(state.attDate) + '" class="input-field flex-1 text-center py-1.5" />' +
        '<button data-action="att-date-today" class="btn-press bg-indigo-50 border border-indigo-200 text-indigo-800 px-2.5 py-2 rounded-lg text-[11px] font-extrabold">Today</button>' +
        '<button data-action="att-date-shift" data-delta="1" class="btn-press bg-slate-100 border border-slate-200 px-3 py-2 rounded-lg text-xs font-extrabold">▶</button>' +
      '</div>' +
      '<div class="grid grid-cols-2 gap-2">' +
        '<select id="att-batch-select" class="input-field py-2 text-xs">' +
          batches.map(function (b) { return '<option value="' + esc(b) + '" ' + (state.attBatch === b ? 'selected' : '') + '>' + esc(b) + '</option>'; }).join("") +
        '</select>' +
        '<input type="search" data-search-target="att-list" placeholder="Filter student..." class="input-field py-2 text-xs" />' +
      '</div>' +
      '<div class="grid grid-cols-5 gap-1.5 text-center">' +
        '<div class="bg-emerald-50 border border-emerald-200 rounded-lg py-1.5"><div class="text-[10px] font-bold text-emerald-700">P</div><div class="text-xs font-extrabold text-emerald-900">' + cP + '</div></div>' +
        '<div class="bg-rose-50 border border-rose-200 rounded-lg py-1.5"><div class="text-[10px] font-bold text-rose-700">A</div><div class="text-xs font-extrabold text-rose-900">' + cA + '</div></div>' +
        '<div class="bg-amber-50 border border-amber-200 rounded-lg py-1.5"><div class="text-[10px] font-bold text-amber-700">L</div><div class="text-xs font-extrabold text-amber-900">' + cL + '</div></div>' +
        '<div class="bg-blue-50 border border-blue-200 rounded-lg py-1.5"><div class="text-[10px] font-bold text-blue-700">E</div><div class="text-xs font-extrabold text-blue-900">' + cE + '</div></div>' +
        '<div class="bg-slate-100 border border-slate-200 rounded-lg py-1.5"><div class="text-[10px] font-bold text-slate-600">Left</div><div class="text-xs font-extrabold text-slate-900">' + cU + '</div></div>' +
      '</div>' +
      '<div class="w-full h-2 bg-slate-200 rounded-full overflow-hidden"><div style="height:100%;width:' + dayPct + '%;background:' + (dayPct >= 75 ? '#059669' : '#dc2626') + ';"></div></div>' +
      '<div class="flex gap-2">' +
        '<button data-action="bulk-present" class="btn-press flex-1 bg-emerald-600 text-white text-[11px] font-extrabold py-2.5 rounded-xl">✓ Mark Unmarked Present</button>' +
        '<button data-action="pdf-batch-att" class="btn-press bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-extrabold px-3 py-2.5 rounded-xl">📄 Batch PDF</button>' +
      '</div>' +
      (cConflict > 0 ? '<div class="bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold px-2.5 py-1.5 rounded-lg">⚠ ' + cConflict + ' parent/teacher conflict(s) floated to top</div>' : '') +
    '</div>' +
    '<div id="att-list" class="space-y-2">';

    if (sorted.length === 0) {
      html += '<div class="card p-6 text-center text-xs text-slate-400">No students enrolled yet. Tap <strong>+ Enroll</strong> above.</div>';
    } else {
      sorted.forEach(function (st) {
        const rec = getAttFor(st.id, state.attDate);
        const tStatus = rec ? rec.teacherStatus : "Unconfirmed";
        const pStatus = rec ? rec.parentStatus : "Unconfirmed";
        const conflict = isConflict(rec);
        const monthStats = computeAttendanceStats(getStudentRecords(st.id, localMonthISO(state.attDate)));
        const searchKey = (st.name + " " + st.rollNo + " " + st.batch).toLowerCase();

        html += '<div data-search-card="' + esc(searchKey) + '" class="card p-3 space-y-2" style="' + (conflict ? 'border-color:#f59e0b;background:#fffdf5;' : '') + '">' +
          '<div class="flex items-start justify-between gap-2">' +
            '<div class="min-w-0">' +
              '<div class="flex flex-wrap items-center gap-1.5">' +
                '<span class="text-[10px] font-extrabold bg-indigo-50 text-indigo-800 px-1.5 py-0.5 rounded">' + esc(st.rollNo) + '</span>' +
                '<span class="text-[13px] font-extrabold text-slate-900">' + esc(st.name) + '</span>' +
                (conflict ? '<span class="text-[10px] font-extrabold bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded">⚠ CONFLICT</span>' : '') +
              '</div>' +
              '<div class="flex flex-wrap items-center gap-1.5 mt-1">' +
                '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">Parent: ' + esc(pStatus) + '</span>' +
                '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded ' + (monthStats.pct < 75 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-50 text-emerald-800') + '">Month: ' + monthStats.pct + '%</span>' +
              '</div>' +
              (rec && (rec.parentReason || rec.teacherNote) ? '<div class="text-[11px] text-rose-700 font-semibold mt-1">Note: ' + esc(rec.parentReason || rec.teacherNote) + '</div>' : '') +
            '</div>' +
            '<button data-action="open-att-history" data-id="' + esc(st.id) + '" class="btn-press bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold px-2.5 py-1.5 rounded-lg flex-shrink-0">History / PDF</button>' +
          '</div>' +
          '<div class="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">' +
            '<span class="text-[10px] font-bold text-slate-400">P=Present • A=Absent • L=Late • E=Leave</span>' +
            '<div class="flex gap-1">' +
              ["P", "A", "L", "E"].map(function (code) {
                return '<button data-action="mark-att" data-id="' + esc(st.id) + '" data-status="' + code + '" class="att-btn ' + (tStatus === code ? ('active-' + code) : '') + '">' + code + '</button>';
              }).join("") +
            '</div>' +
          '</div>' +
        '</div>';
      });
    }

    html += '</div>' +
      '<button data-action="open-absent-alerts" class="btn-press w-full brand-bg text-white font-extrabold py-3.5 rounded-xl text-xs">' +
        'Alert Unreported Absentees on WhatsApp (' + unreportedAbs.length + ')' +
      '</button>';
    return html;
  }

  // ---------- TAB 3: TESTS & REPORT CARDS ----------
  function renderTestsTab() {
    if (state.students.length === 0) {
      return '<div class="card p-6 text-center text-xs text-slate-400">Enroll a student first to track tests and export Report Card PDFs.</div>';
    }
    const st = state.students.find(function (s) { return s.id === state.selectedStudentId; }) || state.students[0];
    state.selectedStudentId = st.id;
    const scores = st.testScores || [];
    const pcts = scores.map(function (t) { return Math.round(((Number(t.score) || 0) / (Number(t.max) || 100)) * 100); });
    const latestPct = pcts.length ? pcts[pcts.length - 1] : 0;
    const avgPct = pcts.length ? Math.round(pcts.reduce(function (a, b) { return a + b; }, 0) / pcts.length) : 0;
    const attStats = computeAttendanceStats(getStudentRecords(st.id, "ALL"));

    return '<div class="card p-3 space-y-2">' +
      '<label class="text-[10px] font-extrabold text-slate-400 uppercase">Select Student</label>' +
      '<select id="tests-student-select" class="input-field font-extrabold">' +
        state.students.map(function (s) { return '<option value="' + esc(s.id) + '" ' + (s.id === st.id ? 'selected' : '') + '>' + esc(s.rollNo + ' - ' + s.name) + '</option>'; }).join("") +
      '</select>' +
    '</div>' +
    '<div class="grid grid-cols-3 gap-2 text-center">' +
      '<div class="card p-3"><div class="text-[10px] font-bold text-slate-400">Latest</div><div class="text-lg font-extrabold text-indigo-800">' + latestPct + '%</div></div>' +
      '<div class="card p-3"><div class="text-[10px] font-bold text-slate-400">Average</div><div class="text-lg font-extrabold text-emerald-700">' + avgPct + '%</div></div>' +
      '<div class="card p-3"><div class="text-[10px] font-bold text-slate-400">Rank / Att</div><div class="text-lg font-extrabold text-amber-600">#' + st.rank + ' / ' + attStats.pct + '%</div></div>' +
    '</div>' +
    '<div class="grid grid-cols-2 gap-2">' +
      '<button data-action="pdf-report" data-id="' + esc(st.id) + '" class="btn-press brand-bg text-white text-xs font-extrabold py-3 rounded-xl">📄 Report Card PDF</button>' +
      '<button data-action="pdf-student-att" data-id="' + esc(st.id) + '" data-month="ALL" class="btn-press bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-extrabold py-3 rounded-xl">📅 Attendance PDF</button>' +
    '</div>' +
    '<div class="card p-3.5 space-y-2">' +
      '<div class="flex items-center justify-between">' +
        '<span class="text-xs font-extrabold text-slate-800 uppercase">Weekly Test Scores</span>' +
        '<button data-action="open-add-test" data-id="' + esc(st.id) + '" class="btn-press text-[11px] font-extrabold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">+ Add Score</button>' +
      '</div>' +
      '<div class="bar-wrap">' +
        (scores.length ? scores.slice(-6).map(function (t, i, arr) {
          const pct = Math.round(((Number(t.score) || 0) / (Number(t.max) || 100)) * 100);
          const h = Math.max(Math.round(pct * 1.15), 14);
          return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;">' +
            '<span style="font-size:10px;font-weight:800;color:#334155;">' + pct + '%</span>' +
            '<div style="width:100%;height:' + h + 'px;border-radius:8px 8px 0 0;background:' + (i === arr.length - 1 ? '#312e81' : '#c7d2fe') + ';"></div>' +
          '</div>';
        }).join("") : '<div class="text-xs text-slate-400 w-full text-center pb-10">No scores yet</div>') +
      '</div>' +
      '<div class="flex gap-2">' +
        scores.slice(-6).map(function (t) { return '<div style="flex:1;text-align:center;font-size:10px;font-weight:700;color:#64748b;">' + esc(t.test) + '</div>'; }).join("") +
      '</div>' +
    '</div>' +
    '<div class="card p-3.5 space-y-2">' +
      '<div class="flex items-center justify-between">' +
        '<span class="text-xs font-extrabold text-slate-800 uppercase">Homework (' + st.homework.length + ')</span>' +
        '<button data-action="open-add-hw" data-id="' + esc(st.id) + '" class="btn-press text-[11px] font-extrabold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">+ Assign</button>' +
      '</div>' +
      (st.homework.length === 0 ? '<p class="text-xs text-slate-400">No homework assigned.</p>' : st.homework.map(function (h) {
        return '<div data-action="toggle-hw" data-sid="' + esc(st.id) + '" data-hid="' + esc(h.id) + '" class="btn-press flex items-center justify-between p-2.5 rounded-xl border border-slate-200 ' + (h.done ? 'bg-slate-50 opacity-75' : 'bg-white') + '">' +
          '<div class="min-w-0 pr-2"><div class="text-[10px] font-extrabold text-indigo-700 uppercase">' + esc(h.subject) + '</div><div class="text-xs font-bold ' + (h.done ? 'line-through text-slate-400' : 'text-slate-900') + '">' + esc(h.task) + '</div></div>' +
          '<span class="text-[11px] font-extrabold px-2 py-1 rounded-lg ' + (h.done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800') + '">' + (h.done ? '✓' : 'Open') + '</span>' +
        '</div>';
      }).join("")) +
    '</div>' +
    '<button data-action="wa-report" data-id="' + esc(st.id) + '" class="btn-press w-full bg-emerald-600 text-white text-xs font-extrabold py-3.5 rounded-xl">💬 Share Text Summary on WhatsApp</button>';
  }

  // ---------- TAB 4: OWNER ----------
  function renderOwnerTab() {
    const inst = state.institution || { name: "", city: "", upiId: "" };
    return '<div class="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between gap-2">' +
      '<div class="min-w-0">' +
        '<div class="text-[10px] font-extrabold text-emerald-400 uppercase">' + (state.cloud ? '● Licensed Cloud Workspace' : '● Offline Local Mode') + '</div>' +
        '<div class="text-sm font-extrabold truncate mt-0.5">' + esc(inst.name) + '</div>' +
        '<div class="text-[11px] text-slate-400 truncate">UPI: ' + esc(inst.upiId) + '</div>' +
      '</div>' +
      '<div class="flex gap-1.5 flex-shrink-0">' +
        '<button data-action="open-settings" class="btn-press text-[11px] font-bold px-2.5 py-1.5 rounded-lg" style="background:rgba(255,255,255,0.14);">Edit</button>' +
        (!state.cloud ? '<button data-action="lock-offline" class="btn-press text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-rose-600 text-white">Lock</button>' : '') +
      '</div>' +
    '</div>' +
    '<div class="grid grid-cols-2 gap-2">' +
      '<button data-action="enter-preview" class="btn-press card p-3 text-left bg-indigo-50" style="border-color:#c7d2fe;"><div class="text-xs font-extrabold text-indigo-950">👪 Parent Preview</div><div class="text-[10px] text-indigo-700 mt-0.5">Test parent view</div></button>' +
      '<button data-action="open-tour" class="btn-press card p-3 text-left"><div class="text-xs font-extrabold text-slate-900">📖 Feature Guide</div><div class="text-[10px] text-slate-500 mt-0.5">What is where</div></button>' +
    '</div>' +
    '<div class="card p-3.5 space-y-2">' +
      '<div class="flex items-center justify-between"><span class="text-xs font-extrabold text-slate-800 uppercase">Referral Leads (' + state.referrals.length + ')</span><button data-action="open-add-ref" class="text-[11px] font-extrabold text-indigo-700">+ Add Lead</button></div>' +
      (state.referrals.length === 0 ? '<p class="text-xs text-slate-400">No referral leads yet.</p>' : state.referrals.map(function (r) {
        return '<div class="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">' +
          '<div><div class="text-xs font-extrabold text-slate-900">' + esc(r.studentName) + ' <span class="text-slate-400">(' + esc(r.className) + ')</span></div><div class="text-[11px] text-slate-500">By: ' + esc(r.referredBy) + '</div></div>' +
          '<a href="https://wa.me/91' + String(r.phone || "").replace(/\D/g, "").slice(-10) + '" target="_blank" rel="noopener noreferrer" class="bg-emerald-600 text-white text-[10px] font-extrabold px-2.5 py-1.5 rounded-lg">Chat ↗</a>' +
        '</div>';
      }).join("")) +
    '</div>' +
    '<div class="card p-3.5 space-y-2">' +
      '<div class="text-xs font-extrabold text-slate-800 uppercase">Audit Log (' + state.auditLogs.length + ')</div>' +
      '<div class="space-y-1.5 max-h-44 overflow-y-auto no-scrollbar">' +
        state.auditLogs.slice(0, 20).map(function (l) {
          return '<div class="p-2 bg-slate-50 rounded-lg text-[11px]"><div class="flex justify-between font-bold text-slate-800"><span>' + esc(l.action) + '</span><span class="text-slate-400 font-normal">' + esc(l.timestamp) + '</span></div><div class="text-slate-500">' + esc(l.details) + ' (' + esc(l.actor) + ')</div></div>';
        }).join("") +
      '</div>' +
    '</div>' +
    '<div class="grid grid-cols-2 gap-2">' +
      '<button data-action="export-backup" class="btn-press card py-2.5 text-xs font-extrabold text-slate-700">Backup JSON</button>' +
      (!state.cloud
        ? '<button data-action="reset-demo" class="btn-press card py-2.5 text-xs font-extrabold text-rose-600">Reset Demo Data</button>'
        : '<button data-action="open-delete" class="btn-press card py-2.5 text-xs font-extrabold text-rose-600">Delete Account</button>') +
    '</div>' +
    '<div class="flex justify-center gap-4 text-[11px] text-slate-500 pt-1">' +
      '<button data-action="open-legal" data-tab="terms" class="underline font-semibold">Terms & Conditions</button>' +
      '<button data-action="open-legal" data-tab="privacy" class="underline font-semibold">Privacy Notes</button>' +
    '</div>';
  }

  // ---------- PARENT & STUDENT PORTAL ----------
  function renderParentPortal() {
    const kids = state.parentPreview ? state.students : getParentKids();
    const st = getPortalStudent();
    if (!st) {
      return '<div class="card p-6 text-center space-y-2.5"><div style="font-size:30px;">👨‍👩‍👧</div><div class="text-sm font-extrabold">No Linked Student Found</div><p class="text-xs text-slate-500 leading-relaxed">Ask your tuition teacher to enroll your child using the exact 10-digit mobile number you signed in with, then tap Refresh.</p>' +
        (state.cloud ? '<button data-action="refresh-cloud" class="btn-press brand-bg text-white text-xs font-extrabold px-4 py-2.5 rounded-xl">↻ Refresh Now</button>' : '') + '</div>';
    }

    const today = localTodayISO();
    const todayRec = getAttFor(st.id, today);
    const pStatus = todayRec ? todayRec.parentStatus : "Unconfirmed";
    const pReason = state.parentDraftReason !== "" ? state.parentDraftReason : (todayRec ? todayRec.parentReason : "");
    const monthStats = computeAttendanceStats(getStudentRecords(st.id, localMonthISO(today)));

    let html = "";
    if (state.parentPreview) {
      html += '<div class="bg-amber-50 border border-amber-300 p-2.5 rounded-xl flex items-center gap-2">' +
        '<span class="text-[11px] font-extrabold text-amber-900">Viewing:</span>' +
        '<select id="preview-student-select" class="input-field py-1.5 text-xs flex-1">' +
          state.students.map(function (s) { return '<option value="' + esc(s.id) + '" ' + (s.id === st.id ? 'selected' : '') + '>' + esc(s.rollNo + ' - ' + s.name) + '</option>'; }).join("") +
        '</select></div>';
    } else if (kids.length > 1) {
      html += '<div class="chip-scroll no-scrollbar">' +
        kids.map(function (k, i) {
          return '<button data-action="pick-child" data-idx="' + i + '" class="chip-btn ' + (i === state.activeChildIdx ? 'active' : '') + '">' + esc(k.name.split(" ")[0]) + ' (' + esc(k.rollNo) + ')</button>';
        }).join("") + '</div>';
    }

    html += '<div class="card p-3.5 flex items-center justify-between gap-2">' +
      '<div>' +
        '<span class="text-[10px] font-extrabold bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded">' + esc(st.rollNo) + '</span>' +
        '<h2 class="text-base font-extrabold text-slate-900 mt-1">' + esc(st.name) + '</h2>' +
        '<div class="text-xs text-slate-500">' + esc(st.batch) + '</div>' +
        '<div class="text-[11px] font-bold text-indigo-700 mt-0.5">Batch Rank #' + st.rank + '</div>' +
      '</div>' +
      '<div class="text-center flex-shrink-0">' + ringSVG(monthStats.pct) + '<div class="text-[10px] font-bold text-slate-400">This Month</div></div>' +
    '</div>' +
    '<div class="grid grid-cols-2 gap-2">' +
      '<button data-action="pdf-student-att" data-id="' + esc(st.id) + '" data-month="' + esc(localMonthISO(today)) + '" class="btn-press bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-extrabold py-2.5 rounded-xl">📅 Attendance PDF</button>' +
      '<button data-action="pdf-report" data-id="' + esc(st.id) + '" class="btn-press bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-extrabold py-2.5 rounded-xl">📄 Report Card PDF</button>' +
    '</div>' +
    '<div class="card p-3.5 space-y-2.5">' +
      '<div class="flex items-center justify-between">' +
        '<div><div class="text-xs font-extrabold text-slate-900 uppercase">Today\'s Class Check-In</div><div class="text-[11px] text-slate-400">' + esc(today) + '</div></div>' +
        '<span class="text-[10px] font-extrabold bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded-full">' + esc(pStatus) + '</span>' +
      '</div>' +
      '<div class="grid grid-cols-3 gap-1.5">' +
        ["Attended", "Absent", "Not sure"].map(function (opt) {
          const active = pStatus === opt;
          const cls = opt === "Attended" ? "bg-emerald-600 text-white" : (opt === "Absent" ? "bg-rose-600 text-white" : "bg-amber-500 text-white");
          return '<button data-action="parent-att" data-id="' + esc(st.id) + '" data-status="' + opt + '" class="btn-press py-2.5 rounded-xl text-xs font-extrabold ' + (active ? cls : 'bg-slate-100 text-slate-700') + '">' + opt + '</button>';
        }).join("") +
      '</div>' +
      '<input id="parent-reason-input" type="text" placeholder="Optional note (e.g. fever, late arrival)..." value="' + esc(pReason) + '" class="input-field text-xs" />' +
    '</div>' +
    '<div class="card p-3.5 flex items-center justify-between gap-2">' +
      '<div><div class="text-[10px] font-extrabold text-slate-400 uppercase">Monthly Tuition Fee</div><div class="text-xl font-extrabold text-slate-900">₹' + st.feeAmount.toLocaleString("en-IN") + '</div><div class="text-[11px] text-slate-500">' + (st.feeStatus === "paid" ? "Verified Paid" : st.feeStatus === "verification_pending" ? ("UTR Pending: " + esc(st.lastUtr)) : ("Due: " + esc(st.dueDate))) + '</div></div>' +
      (st.feeStatus === "paid"
        ? '<button data-action="pdf-receipt" data-id="' + esc(st.id) + '" class="btn-press bg-emerald-100 text-emerald-800 text-xs font-extrabold px-3.5 py-2.5 rounded-xl">🧾 Receipt PDF</button>'
        : st.feeStatus === "verification_pending"
        ? '<span class="bg-amber-100 text-amber-800 text-[11px] font-extrabold px-3 py-2 rounded-xl text-center">Pending<br/>Check</span>'
        : '<button data-action="open-upi" data-id="' + esc(st.id) + '" class="btn-press brand-bg text-white text-xs font-extrabold px-4 py-3 rounded-xl">Pay UPI →</button>') +
    '</div>' +
    '<div class="card p-3.5 space-y-2">' +
      '<div class="text-xs font-extrabold text-slate-800 uppercase">Homework Checklist</div>' +
      (st.homework.length === 0 ? '<p class="text-xs text-slate-400">No homework right now.</p>' : st.homework.map(function (h) {
        return '<div data-action="toggle-hw" data-sid="' + esc(st.id) + '" data-hid="' + esc(h.id) + '" class="btn-press flex items-center justify-between p-2.5 rounded-xl border border-slate-200 ' + (h.done ? 'bg-slate-50 opacity-75' : 'bg-white') + '">' +
          '<div class="pr-2"><div class="text-[10px] font-extrabold text-indigo-700 uppercase">' + esc(h.subject) + '</div><div class="text-xs font-bold ' + (h.done ? 'line-through text-slate-400' : 'text-slate-900') + '">' + esc(h.task) + '</div></div>' +
          '<span class="text-[11px] font-extrabold px-2 py-1 rounded-lg ' + (h.done ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600') + '">' + (h.done ? '✓' : 'Tap') + '</span>' +
        '</div>';
      }).join("")) +
    '</div>' +
    '<div class="flex justify-center gap-4 text-[11px] text-slate-500 pt-1">' +
      '<button data-action="open-legal" data-tab="terms" class="underline font-semibold">Terms</button>' +
      '<button data-action="open-legal" data-tab="privacy" class="underline font-semibold">Privacy Notes</button>' +
      (state.cloud && !state.parentPreview ? '<button data-action="open-delete" class="text-rose-600 font-bold">Delete Account</button>' : '') +
    '</div>';
    return html;
  }

  // ---------- MODALS ----------
  function renderModal() {
    const root = document.getElementById("modal-root");
    if (!root) return;
    const m = state.modal;
    if (!m) { root.innerHTML = ""; return; }

    let inner = "";

    if (m.type === "tour") {
      const steps = TOURS[m.role] || TOURS.owner;
      const idx = Math.min(Math.max(m.step || 0, 0), steps.length - 1);
      const cur = steps[idx];
      const isLast = idx === steps.length - 1;
      inner = '<div class="space-y-4">' +
        '<div class="flex items-center justify-between">' +
          '<span class="text-[10px] font-extrabold uppercase tracking-wider bg-indigo-50 text-indigo-800 px-2.5 py-1 rounded-full">' + esc(cur.badge) + '</span>' +
          '<button data-action="tour-skip" class="text-xs font-bold text-slate-400">Skip</button>' +
        '</div>' +
        '<div class="text-center pt-1">' +
          '<div style="width:58px;height:58px;border-radius:18px;background:#eef2ff;border:1px solid #c7d2fe;display:flex;align-items:center;justify-content:center;font-size:28px;margin:0 auto;">' + cur.icon + '</div>' +
          '<h3 class="text-base font-extrabold text-slate-900 mt-3">' + esc(cur.title) + '</h3>' +
          '<p class="text-xs text-slate-500 mt-1 leading-relaxed">' + esc(cur.desc) + '</p>' +
        '</div>' +
        '<div class="space-y-2 bg-slate-50 border border-slate-200 rounded-2xl p-3">' +
          cur.points.map(function (pt) {
            return '<div class="flex items-start gap-2 text-xs text-slate-700 leading-snug"><span class="text-indigo-700 font-extrabold">•</span><span>' + esc(pt) + '</span></div>';
          }).join("") +
        '</div>' +
        '<div class="tour-dots">' +
          steps.map(function (_s, i) { return '<span class="tour-dot ' + (i === idx ? 'active' : '') + '"></span>'; }).join("") +
        '</div>' +
        '<div class="flex gap-2">' +
          (idx > 0 ? '<button data-action="tour-prev" class="btn-press flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold">← Back</button>' : '') +
          '<button data-action="' + (isLast ? 'tour-finish' : 'tour-next') + '" class="btn-press flex-1 py-3 rounded-xl brand-bg text-white text-xs font-extrabold">' +
            (isLast ? 'Start Using App ✓' : 'Next →') +
          '</button>' +
        '</div>' +
      '</div>';
    } else if (m.type === "legal") {
      const tab = m.tab || "terms";
      inner = '<div class="space-y-3">' +
        '<div class="flex items-center justify-between"><h3 class="text-base font-extrabold text-slate-900">Terms & Privacy Notes</h3><button data-action="close-modal" class="bg-slate-100 px-3 py-1 rounded-lg text-xs font-bold">Close</button></div>' +
        '<div class="seg-wrap">' +
          '<button data-action="modal-legal-tab" data-tab="terms" class="seg-btn ' + (tab === "terms" ? "active" : "") + '">Terms & Conditions</button>' +
          '<button data-action="modal-legal-tab" data-tab="privacy" class="seg-btn ' + (tab === "privacy" ? "active" : "") + '">Privacy Notes</button>' +
        '</div>' +
        '<div class="legal-scroll" style="max-height:55vh;">' + (tab === "terms" ? TERMS_HTML : PRIVACY_HTML) + '</div>' +
        '<div class="text-center"><a href="' + esc(PRIVACY_URL) + '" target="_blank" rel="noopener noreferrer" class="text-[11px] text-indigo-700 font-bold underline">View Web Privacy Policy ↗</a></div>' +
      '</div>';
    } else if (m.type === "att-history") {
      const st = state.students.find(function (s) { return s.id === m.studentId; });
      if (!st) { state.modal = null; root.innerHTML = ""; return; }
      const month = m.month || localMonthISO(state.attDate);
      const recs = getStudentRecords(st.id, month);
      const stats = computeAttendanceStats(recs);
      const mp = month.split("-").map(Number);
      const daysInMonth = new Date(mp[0], mp[1], 0).getDate();
      const firstWeekday = new Date(mp[0], mp[1] - 1, 1).getDay();
      const mapByDay = {};
      recs.forEach(function (r) { mapByDay[Number(r.date.slice(8, 10))] = r; });

      let cells = ["S", "M", "T", "W", "T", "F", "S"].map(function (w) {
        return '<div style="text-align:center;font-size:10px;font-weight:800;color:#94a3b8;padding-bottom:2px;">' + w + '</div>';
      }).join("");
      for (let pad = 0; pad < firstWeekday; pad++) cells += '<div></div>';
      for (let d = 1; d <= daysInMonth; d++) {
        const rec = mapByDay[d];
        const stCls = rec && ["P", "A", "L", "E"].indexOf(rec.teacherStatus) !== -1 ? ("st-" + rec.teacherStatus) : "";
        cells += '<div class="cal-cell ' + stCls + '"><span>' + d + '</span>' + (rec && stCls ? '<span style="font-size:8px;line-height:1;">' + rec.teacherStatus + '</span>' : '') + '</div>';
      }

      inner = '<div class="space-y-3">' +
        '<div class="flex items-start justify-between gap-2"><div><span class="text-[10px] font-extrabold bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded">' + esc(st.rollNo) + '</span><h3 class="text-base font-extrabold text-slate-900 mt-1">' + esc(st.name) + '</h3><div class="text-[11px] text-slate-500">' + esc(st.batch) + '</div></div><button data-action="close-modal" class="bg-slate-100 px-3 py-1.5 rounded-lg text-xs font-bold">Close</button></div>' +
        '<div class="flex items-center gap-2"><input type="month" id="history-month-picker" value="' + esc(month) + '" class="input-field py-2 text-xs flex-1" /><button data-action="pdf-student-att" data-id="' + esc(st.id) + '" data-month="' + esc(month) + '" class="btn-press brand-bg text-white text-xs font-extrabold px-3 py-2.5 rounded-xl flex-shrink-0">📄 Share PDF</button></div>' +
        '<div class="grid grid-cols-5 gap-1.5 text-center text-[11px] font-extrabold">' +
          '<div class="bg-emerald-50 text-emerald-800 rounded-lg py-1.5">P: ' + stats.P + '</div>' +
          '<div class="bg-rose-50 text-rose-800 rounded-lg py-1.5">A: ' + stats.A + '</div>' +
          '<div class="bg-amber-50 text-amber-800 rounded-lg py-1.5">L: ' + stats.L + '</div>' +
          '<div class="bg-blue-50 text-blue-800 rounded-lg py-1.5">E: ' + stats.E + '</div>' +
          '<div class="bg-slate-900 text-white rounded-lg py-1.5">' + stats.pct + '%</div>' +
        '</div>' +
        '<div class="cal-grid">' + cells + '</div>' +
        '<div class="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar">' +
          (recs.length === 0 ? '<p class="text-xs text-slate-400 text-center py-2">No attendance logged in this month.</p>' : recs.map(function (r) {
            return '<div class="p-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-[11px]">' +
              '<div><span class="font-extrabold text-slate-900">' + esc(formatShortDate(r.date)) + '</span> <span class="text-slate-500">• Parent: ' + esc(r.parentStatus) + '</span>' + (r.parentReason || r.teacherNote ? '<div class="text-rose-700">' + esc(r.parentReason || r.teacherNote) + '</div>' : '') + '</div>' +
              '<span class="font-extrabold px-2 py-0.5 rounded ' + (r.teacherStatus === "P" ? "bg-emerald-100 text-emerald-800" : r.teacherStatus === "A" ? "bg-rose-100 text-rose-800" : r.teacherStatus === "L" ? "bg-amber-100 text-amber-800" : r.teacherStatus === "E" ? "bg-blue-100 text-blue-800" : "bg-slate-200 text-slate-700") + '">' + esc(r.teacherStatus) + '</span>' +
            '</div>';
          }).join("")) +
        '</div>' +
        '<button data-action="pdf-student-att" data-id="' + esc(st.id) + '" data-month="ALL" class="btn-press w-full bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-extrabold py-2.5 rounded-xl">Export Complete All-Time Attendance PDF</button>' +
      '</div>';
    } else if (m.type === "enroll") {
      inner = '<form data-form="enroll-student" class="space-y-2.5">' +
        '<div class="flex justify-between items-center"><h3 class="text-base font-extrabold text-slate-900">Enroll Student</h3><span class="text-[10px] font-extrabold bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded">TD-' + new Date().getFullYear() + '-' + state.nextRollSeq + '</span></div>' +
        '<input name="name" required placeholder="Student Full Name" class="input-field" />' +
        '<input name="batch" required placeholder="Batch (e.g. Class 10 Maths 4 PM)" value="Class 10 - Maths & Sci (4 PM)" class="input-field" />' +
        '<input name="parentName" placeholder="Parent Name" class="input-field" />' +
        '<div class="phone-group"><span class="phone-prefix">+91</span><input name="parentPhone" type="tel" maxlength="10" required placeholder="Parent 10-Digit Mobile" /></div>' +
        '<div class="grid grid-cols-2 gap-2"><input name="feeAmount" type="number" required value="2500" placeholder="Monthly Fee" class="input-field" /><input name="dueDate" value="05 Jan 2027" placeholder="Due Date" class="input-field" /></div>' +
        '<div class="flex gap-2 pt-1"><button type="button" data-action="close-modal" class="flex-1 py-2.5 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button><button type="submit" class="flex-1 py-2.5 rounded-xl brand-bg text-white text-xs font-extrabold">Save Student</button></div>' +
      '</form>';
    } else if (m.type === "add-test") {
      const st = state.students.find(function (s) { return s.id === m.studentId; });
      inner = '<form data-form="add-test" class="space-y-2.5">' +
        '<h3 class="text-base font-extrabold text-slate-900">Add Test Score — ' + esc(st ? st.name : "") + '</h3>' +
        '<input name="test" required value="T' + ((st ? st.testScores.length : 0) + 1) + '" placeholder="Test Code (e.g. T5)" class="input-field" />' +
        '<input name="topic" required placeholder="Topic / Chapter" class="input-field" />' +
        '<div class="grid grid-cols-2 gap-2"><input name="score" type="number" required placeholder="Marks Scored" class="input-field" /><input name="max" type="number" required value="100" placeholder="Max Marks" class="input-field" /></div>' +
        '<div class="flex gap-2 pt-1"><button type="button" data-action="close-modal" class="flex-1 py-2.5 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button><button type="submit" class="flex-1 py-2.5 rounded-xl brand-bg text-white text-xs font-extrabold">Save Score</button></div>' +
      '</form>';
    } else if (m.type === "add-hw") {
      inner = '<form data-form="add-hw" class="space-y-2.5">' +
        '<h3 class="text-base font-extrabold text-slate-900">Assign Homework</h3>' +
        '<input name="subject" required placeholder="Subject (e.g. Maths)" class="input-field" />' +
        '<input name="task" required placeholder="Homework Task Description" class="input-field" />' +
        '<div class="flex gap-2 pt-1"><button type="button" data-action="close-modal" class="flex-1 py-2.5 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button><button type="submit" class="flex-1 py-2.5 rounded-xl brand-bg text-white text-xs font-extrabold">Assign</button></div>' +
      '</form>';
    } else if (m.type === "add-ref") {
      inner = '<form data-form="add-ref" class="space-y-2.5">' +
        '<h3 class="text-base font-extrabold text-slate-900">New Referral Lead</h3>' +
        '<input name="studentName" required placeholder="Student Name" class="input-field" />' +
        '<input name="className" required value="Class 10" placeholder="Class" class="input-field" />' +
        '<input name="referredBy" required placeholder="Referred By" class="input-field" />' +
        '<input name="phone" type="tel" maxlength="10" required placeholder="Parent Phone" class="input-field" />' +
        '<div class="flex gap-2 pt-1"><button type="button" data-action="close-modal" class="flex-1 py-2.5 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button><button type="submit" class="flex-1 py-2.5 rounded-xl brand-bg text-white text-xs font-extrabold">Save Lead</button></div>' +
      '</form>';
    } else if (m.type === "settings") {
      const i = state.institution || {};
      inner = '<form data-form="save-settings" class="space-y-2.5">' +
        '<h3 class="text-base font-extrabold text-slate-900">Academy Settings</h3>' +
        '<input name="name" required value="' + esc(i.name) + '" placeholder="Academy Name" class="input-field" />' +
        '<input name="city" required value="' + esc(i.city) + '" placeholder="City" class="input-field" />' +
        '<input name="upiId" required value="' + esc(i.upiId) + '" placeholder="Merchant UPI ID" class="input-field" />' +
        (!state.cloud ? '<div><label class="text-[10px] font-bold text-slate-400 uppercase">Offline Lock Passcode</label><input name="appPin" required value="' + esc(i.appPin || "2026") + '" class="input-field mt-1 font-extrabold" /></div>' : '') +
        '<div class="flex gap-2 pt-1"><button type="button" data-action="close-modal" class="flex-1 py-2.5 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button><button type="submit" class="flex-1 py-2.5 rounded-xl brand-bg text-white text-xs font-extrabold">Save</button></div>' +
      '</form>';
    } else if (m.type === "upi") {
      const st = state.students.find(function (s) { return s.id === m.studentId; });
      if (!st) { state.modal = null; root.innerHTML = ""; return; }
      const upiUrl = "upi://pay?pa=" + encodeURIComponent(state.institution.upiId || "") + "&pn=" + encodeURIComponent(state.institution.name || "TuitionDesk") + "&am=" + st.feeAmount + "&cu=INR&tn=" + encodeURIComponent("Fee " + st.rollNo);
      inner = '<form data-form="submit-utr" class="space-y-3">' +
        '<div class="text-center"><h3 class="text-base font-extrabold text-slate-900">Direct UPI Fee Payment</h3><p class="text-xs text-slate-500 mt-1">Pay <strong>₹' + st.feeAmount.toLocaleString("en-IN") + '</strong> to <strong>' + esc(state.institution.upiId) + '</strong></p></div>' +
        '<a href="' + esc(upiUrl) + '" class="block w-full py-3 brand-bg text-white text-center text-xs font-extrabold rounded-xl">1. Open GPay / PhonePe / Paytm ↗</a>' +
        '<div><label class="text-[11px] font-bold text-slate-500 uppercase">2. Enter 12-Digit UPI UTR / Ref No.</label><input name="utr" required minlength="8" placeholder="635219847201" class="input-field mt-1 text-center uppercase font-extrabold" style="letter-spacing:0.12em;" /></div>' +
        '<div class="flex gap-2"><button type="button" data-action="close-modal" class="flex-1 py-2.5 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button><button type="submit" class="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold">Submit UTR</button></div>' +
      '</form>';
    } else if (m.type === "wa-queue") {
      inner = '<div class="space-y-3">' +
        '<div class="flex justify-between items-center"><h3 class="text-sm font-extrabold text-slate-900">' + esc(m.title) + '</h3><button data-action="close-modal" class="bg-slate-100 px-3 py-1 rounded-lg text-xs font-bold">Close</button></div>' +
        (m.items.length === 0 ? '<p class="text-xs text-slate-500">All clear! No pending parents to notify.</p>' :
          '<div class="space-y-2 max-h-72 overflow-y-auto no-scrollbar">' +
          m.items.map(function (it) {
            const url = "https://wa.me/91" + String(it.phone || "").replace(/\D/g, "").slice(-10) + "?text=" + encodeURIComponent(it.message);
            return '<div class="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-2">' +
              '<div class="min-w-0"><div class="text-xs font-extrabold text-slate-900 truncate">' + esc(it.label) + '</div><div class="text-[11px] text-slate-600 truncate">+91 ' + esc(it.phone) + '</div></div>' +
              '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" class="bg-emerald-600 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-lg flex-shrink-0">Send ↗</a>' +
            '</div>';
          }).join("") + '</div>') +
      '</div>';
    } else if (m.type === "delete-account") {
      inner = '<div class="space-y-3">' +
        '<h3 class="text-base font-extrabold text-rose-600">Delete Account Permanently?</h3>' +
        '<p class="text-xs text-slate-600">This permanently removes your login and associated records from the server. This cannot be undone.</p>' +
        '<div class="flex gap-2"><button data-action="close-modal" class="flex-1 py-2.5 bg-slate-100 rounded-xl text-xs font-bold">Cancel</button><button data-action="confirm-delete-account" class="flex-1 py-2.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold">Delete Forever</button></div>' +
      '</div>';
    }

    root.innerHTML = '<div class="modal-backdrop" data-action="backdrop-close"><div class="modal-sheet">' + inner + '</div></div>';
  }

  // ---------- Action Router ----------
  async function handleAction(el) {
    const act = el.getAttribute("data-action");
    if (!act || act === "backdrop-close") return;

    if (act === "legal-tab") { state.legalTab = el.getAttribute("data-tab"); render(); return; }
    if (act === "accept-legal") {
      if (!state.legalChecked) return;
      localStorage.setItem(LEGAL_KEY, "1");
      state.legalAccepted = true;
      render();
      maybeAutoOpenTour();
      return;
    }
    if (act === "open-legal") { state.modal = { type: "legal", tab: el.getAttribute("data-tab") || "terms" }; renderModal(); return; }
    if (act === "modal-legal-tab") { if (state.modal && state.modal.type === "legal") { state.modal.tab = el.getAttribute("data-tab"); renderModal(); } return; }

    if (act === "open-tour") {
      const r = (state.role === "parent" || state.parentPreview) ? "parent" : "owner";
      state.modal = { type: "tour", role: r, step: 0 };
      renderModal(); return;
    }
    if (act === "tour-next") { if (state.modal && state.modal.type === "tour") { state.modal.step++; renderModal(); } return; }
    if (act === "tour-prev") { if (state.modal && state.modal.type === "tour") { state.modal.step = Math.max(0, state.modal.step - 1); renderModal(); } return; }
    if (act === "tour-skip" || act === "tour-finish") {
      if (state.modal && state.modal.role) localStorage.setItem("td_tour_done_" + state.modal.role, "1");
      state.modal = null; renderModal(); return;
    }

    if (act === "close-modal") { state.modal = null; renderModal(); return; }
    if (act === "tab") { state.activeTab = el.getAttribute("data-tab"); render(); return; }
    if (act === "fee-filter") { state.feeFilter = el.getAttribute("data-filter"); render(); return; }
    if (act === "pick-role") { state.role = el.getAttribute("data-role"); state.authError = ""; render(); return; }
    if (act === "auth-mode-set") { state.authMode = el.getAttribute("data-mode"); state.authError = ""; render(); return; }
    if (act === "toggle-pin-vis") { state.showPin = !state.showPin; render(); return; }
    if (act === "enter-owner") { state.role = "owner"; state.parentPreview = false; state.activeTab = "fees"; state.screen = "app"; render(); maybeAutoOpenTour(); return; }
    if (act === "enter-preview") { state.parentPreview = true; render(); maybeAutoOpenTour(); return; }
    if (act === "exit-preview") { state.parentPreview = false; render(); return; }
    if (act === "pick-child") { state.activeChildIdx = Number(el.getAttribute("data-idx")) || 0; state.parentDraftReason = ""; render(); return; }
    if (act === "lock-offline") { localStorage.removeItem("td_v3_unlocked"); state.offlineUnlocked = false; state.screen = "login"; render(); return; }
    if (act === "refresh-cloud") { await loadCloudData(true); toast("Synced with cloud"); return; }

    if (act === "switch-or-signout") {
      if (state.cloud) {
        clearCloudCache();
        if (supabase) await supabase.auth.signOut();
        state.session = null; state.institution = null; state.students = []; state.attendance = []; state.attIndex = {}; state.parentPreview = false; state.authPin = ""; render();
      } else {
        state.screen = "login"; state.parentPreview = false; render();
      }
      return;
    }

    if (act === "open-enroll") { state.modal = { type: "enroll" }; renderModal(); return; }
    if (act === "open-settings") { state.modal = { type: "settings" }; renderModal(); return; }
    if (act === "open-add-ref") { state.modal = { type: "add-ref" }; renderModal(); return; }
    if (act === "open-delete") { state.modal = { type: "delete-account" }; renderModal(); return; }
    if (act === "open-add-test") { state.modal = { type: "add-test", studentId: el.getAttribute("data-id") }; renderModal(); return; }
    if (act === "open-add-hw") { state.modal = { type: "add-hw", studentId: el.getAttribute("data-id") }; renderModal(); return; }
    if (act === "open-upi") { state.modal = { type: "upi", studentId: el.getAttribute("data-id") }; renderModal(); return; }
    if (act === "open-att-history") { state.modal = { type: "att-history", studentId: el.getAttribute("data-id"), month: localMonthISO(state.attDate) }; renderModal(); return; }

    if (act === "att-date-shift") { state.attDate = shiftDateISO(state.attDate, Number(el.getAttribute("data-delta")) || 0); render(); return; }
    if (act === "att-date-today") { state.attDate = localTodayISO(); render(); return; }

    if (act === "mark-att") { await doMarkAttendance(el.getAttribute("data-id"), el.getAttribute("data-status")); return; }
    if (act === "bulk-present") { await doBulkMarkPresent(); return; }
    if (act === "parent-att") {
      const rEl = document.getElementById("parent-reason-input");
      await doParentAttendance(el.getAttribute("data-id"), el.getAttribute("data-status"), rEl ? rEl.value.trim() : "");
      return;
    }
    if (act === "verify-pay") { await doVerifyPayment(el.getAttribute("data-id"), el.getAttribute("data-approve") === "1"); return; }
    if (act === "toggle-hw") { await doToggleHomework(el.getAttribute("data-sid"), Number(el.getAttribute("data-hid"))); return; }

    if (act === "wa-fee") {
      const st = state.students.find(function (s) { return s.id === el.getAttribute("data-id"); });
      if (!st) return;
      const msg = "Namaste " + st.parentName + " ji, gentle reminder from *" + state.institution.name + "*. Fee for *" + st.name + "* (" + st.rollNo + ") of *Rs. " + st.feeAmount + "* is pending. Pay via UPI: *" + state.institution.upiId + "*";
      state.modal = { type: "wa-queue", title: "Fee Reminder", items: [{ label: st.name + " (" + st.parentName + ")", phone: st.parentPhone, message: msg }] };
      renderModal(); return;
    }

    if (act === "open-bulk-remind") {
      const pending = state.students.filter(function (s) { return s.feeStatus !== "paid"; });
      state.modal = {
        type: "wa-queue",
        title: "Pending Fee Reminders (" + pending.length + ")",
        items: pending.map(function (st) {
          return {
            label: st.name + " (₹" + st.feeAmount + ")",
            phone: st.parentPhone,
            message: "Namaste " + st.parentName + " ji, gentle reminder from *" + state.institution.name + "*. Fee for *" + st.name + "* (" + st.rollNo + ") of *Rs. " + st.feeAmount + "* is due. UPI: *" + state.institution.upiId + "*"
          };
        })
      };
      renderModal(); return;
    }

    if (act === "open-absent-alerts") {
      const filtered = state.attBatch === "All" ? state.students : state.students.filter(function (s) { return s.batch === state.attBatch; });
      const list = filtered.filter(function (s) {
        const r = getAttFor(s.id, state.attDate);
        return r && r.teacherStatus === "A" && r.parentStatus !== "Absent";
      });
      state.modal = {
        type: "wa-queue",
        title: "Unreported Absentees (" + state.attDate + ")",
        items: list.map(function (st) {
          return {
            label: st.name + " (" + st.rollNo + ")",
            phone: st.parentPhone,
            message: "Namaste " + st.parentName + " ji, *" + st.name + "* (" + st.rollNo + ") was marked *ABSENT* on " + state.attDate + " at *" + state.institution.name + "*. Please confirm if everything is okay."
          };
        })
      };
      renderModal(); return;
    }

    if (act === "wa-report") {
      const st = state.students.find(function (s) { return s.id === el.getAttribute("data-id"); });
      if (!st) return;
      const latest = st.testScores[st.testScores.length - 1] || { score: 0, max: 100, topic: "-" };
      const att = computeAttendanceStats(getStudentRecords(st.id, "ALL"));
      const msg = "Report Card - *" + state.institution.name + "*\nStudent: *" + st.name + "* (" + st.rollNo + ")\nLatest (" + latest.topic + "): *" + latest.score + "/" + (latest.max || 100) + "*\nRank: *#" + st.rank + "*\nAttendance: *" + att.pct + "%*";
      state.modal = { type: "wa-queue", title: "Share Progress Text", items: [{ label: st.name, phone: st.parentPhone, message: msg }] };
      renderModal(); return;
    }

    // PDF Exports
    if (act === "pdf-student-att") {
      const st = state.students.find(function (s) { return s.id === el.getAttribute("data-id"); });
      const month = el.getAttribute("data-month") || localMonthISO(state.attDate);
      if (!st) return;
      try {
        const recs = getStudentRecords(st.id, month);
        const stats = computeAttendanceStats(recs);
        const label = month === "ALL" ? "All Recorded Dates" : formatMonthLabel(month);
        const res = await window.TuitionDeskPDF.exportStudentAttendancePDF(state.institution, st, label, recs, stats);
        if (res.method === "download") toast("PDF saved: " + res.filename);
      } catch (err) { toast(err.message || "PDF failed"); }
      return;
    }

    if (act === "pdf-report") {
      const st = state.students.find(function (s) { return s.id === el.getAttribute("data-id"); });
      if (!st) return;
      try {
        const stats = computeAttendanceStats(getStudentRecords(st.id, "ALL"));
        const res = await window.TuitionDeskPDF.exportReportCardPDF(state.institution, st, stats);
        if (res.method === "download") toast("PDF saved: " + res.filename);
      } catch (err) { toast(err.message || "PDF failed"); }
      return;
    }

    if (act === "pdf-batch-att") {
      try {
        const month = localMonthISO(state.attDate);
        const filtered = state.attBatch === "All" ? state.students : state.students.filter(function (s) { return s.batch === state.attBatch; });
        const summaries = filtered.map(function (st) {
          return { student: st, stats: computeAttendanceStats(getStudentRecords(st.id, month)) };
        });
        const res = await window.TuitionDeskPDF.exportBatchAttendancePDF(state.institution, state.attBatch, formatMonthLabel(month), summaries);
        if (res.method === "download") toast("PDF saved: " + res.filename);
      } catch (err) { toast(err.message || "PDF failed"); }
      return;
    }

    if (act === "pdf-receipt") {
      const st = state.students.find(function (s) { return s.id === el.getAttribute("data-id"); });
      if (!st) return;
      try {
        const res = await window.TuitionDeskPDF.exportFeeReceiptPDF(state.institution, st);
        if (res.method === "download") toast("Receipt saved: " + res.filename);
      } catch (err) { toast(err.message || "PDF failed"); }
      return;
    }

    if (act === "export-backup") {
      const dataStr = JSON.stringify({ institution: state.institution, students: state.students, attendance: state.attendance, referrals: state.referrals, auditLogs: state.auditLogs }, null, 2);
      const blob = new Blob([dataStr], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "TuitionDesk_Backup_" + localTodayISO() + ".json";
      a.click();
      toast("Backup exported!");
      return;
    }

    if (act === "reset-demo") {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      localDB = loadLocalDB();
      state.institution = localDB.institution;
      state.nextRollSeq = localDB.nextRollSeq;
      state.students = localDB.students;
      state.attendance = localDB.attendance;
      state.referrals = localDB.referrals;
      state.auditLogs = localDB.auditLogs;
      state.selectedStudentId = state.students[0] ? state.students[0].id : "";
      rebuildAttIndex();
      render();
      toast("Demo data reset.");
      return;
    }

    if (act === "confirm-delete-account") {
      if (!state.cloud) return;
      try {
        const r = await supabase.rpc("delete_own_account");
        if (r.error) throw r.error;
        clearCloudCache();
        await supabase.auth.signOut();
        state.session = null; state.modal = null; state.students = []; state.attendance = []; state.attIndex = {};
        render(); toast("Account deleted permanently.");
      } catch (err) { toast("Delete failed: " + err.message); }
      return;
    }
  }

  // ---------- Optimistic Fast Mutations ----------
  async function doMarkAttendance(sid, status) {
    let existing = getAttFor(sid, state.attDate);
    if (existing) { existing.teacherStatus = status; existing.teacherVerifiedAt = new Date().toISOString(); }
    else { state.attendance.push({ studentId: String(sid), date: state.attDate, parentStatus: "Unconfirmed", parentReason: "", teacherStatus: status, teacherNote: "" }); }
    rebuildAttIndex();
    const st = state.students.find(function (s) { return s.id === String(sid); });
    render();
    toast((st ? st.name : "Student") + ": " + status);

    if (state.cloud) {
      saveCloudCache();
      const r = await supabase.rpc("owner_mark_attendance", { p_student_id: sid, p_session_date: state.attDate, p_teacher_status: status, p_teacher_note: "" });
      if (r.error) { toast(r.error.message); loadCloudData(true); }
    } else {
      pushAudit("Owner", "Marked " + status, (st ? "[" + st.rollNo + "] " : "") + state.attDate);
      syncLocal();
    }
  }

  async function doBulkMarkPresent() {
    const list = state.attBatch === "All" ? state.students : state.students.filter(function (s) { return s.batch === state.attBatch; });
    let count = 0;
    list.forEach(function (st) {
      const ex = getAttFor(st.id, state.attDate);
      if (!ex) {
        state.attendance.push({ studentId: st.id, date: state.attDate, parentStatus: "Unconfirmed", parentReason: "", teacherStatus: "P", teacherNote: "" });
        count++;
      } else if (ex.teacherStatus === "Unconfirmed" && ex.parentStatus !== "Absent" && ex.parentStatus !== "Not sure") {
        ex.teacherStatus = "P"; count++;
      }
    });
    rebuildAttIndex();
    render();
    toast("Marked " + count + " unmarked student(s) Present");

    if (state.cloud) {
      saveCloudCache();
      const r = await supabase.rpc("owner_bulk_mark_present", { p_batch: state.attBatch, p_session_date: state.attDate });
      if (r.error) { toast(r.error.message); loadCloudData(true); }
    } else {
      pushAudit("Owner", "Bulk Marked Present", state.attBatch + " (" + state.attDate + ") - " + count);
      syncLocal();
    }
  }

  async function doParentAttendance(sid, status, reason) {
    const today = localTodayISO();
    let ex = getAttFor(sid, today);
    if (ex) {
      ex.parentStatus = status; ex.parentReason = reason;
      if (status === "Absent" && ex.teacherStatus === "Unconfirmed") ex.teacherStatus = "A";
    } else {
      state.attendance.push({ studentId: String(sid), date: today, parentStatus: status, parentReason: reason, teacherStatus: status === "Absent" ? "A" : "Unconfirmed", teacherNote: "" });
    }
    rebuildAttIndex();
    state.parentDraftReason = "";
    render();
    toast("Confirmed: " + status);

    if (state.cloud && !state.parentPreview) {
      saveCloudCache();
      const r = await supabase.rpc("submit_parent_attendance", { p_student_id: sid, p_session_date: today, p_status: status, p_reason: reason });
      if (r.error) { toast(r.error.message); loadCloudData(true); }
    } else {
      const st = state.students.find(function (s) { return s.id === String(sid); });
      pushAudit((st ? st.parentName : "Parent") + " (Parent)", "Parent: " + status, (st ? "[" + st.rollNo + "] " : "") + reason);
      syncLocal();
    }
  }

  async function doVerifyPayment(sid, approve) {
    const st = state.students.find(function (s) { return s.id === String(sid); });
    if (st) {
      st.feeStatus = approve ? "paid" : "pending";
      if (approve) { st.daysLate = 0; st.paidAt = new Date().toISOString(); }
    }
    render();
    toast(approve ? "Payment verified PAID!" : "UTR rejected");

    if (state.cloud) {
      saveCloudCache();
      const r = await supabase.rpc("owner_verify_payment", { p_student_id: sid, p_approve: approve });
      if (r.error) { toast(r.error.message); loadCloudData(true); }
    } else if (st) {
      pushAudit("Owner", approve ? "Fee Verified Paid" : "UTR Rejected", "[" + st.rollNo + "] " + st.name);
      syncLocal();
    }
  }

  async function doToggleHomework(sid, hid) {
    const st = state.students.find(function (s) { return s.id === String(sid); });
    if (!st) return;
    st.homework = st.homework.map(function (h) { return Number(h.id) === hid ? Object.assign({}, h, { done: !h.done }) : h; });
    render();

    if (state.cloud) {
      saveCloudCache();
      const r = (state.role === "parent" && !state.parentPreview)
        ? await supabase.rpc("parent_toggle_homework", { p_student_id: sid, p_hw_id: hid })
        : await supabase.rpc("owner_update_homework", { p_student_id: sid, p_homework: st.homework });
      if (r.error) { toast(r.error.message); loadCloudData(true); }
    } else {
      syncLocal();
    }
  }

  // ---------- Form Submissions ----------
  async function handleFormSubmit(form) {
    const kind = form.getAttribute("data-form");
    const fd = new FormData(form);

    if (kind === "offline-unlock") {
      const pin = String(fd.get("pin") || "").trim();
      if (pin === String(state.institution.appPin || "2026")) {
        localStorage.setItem("td_v3_unlocked", "1");
        state.offlineUnlocked = true; state.authError = ""; render();
      } else {
        state.authError = "Incorrect passcode."; render();
      }
      return;
    }

    if (kind === "offline-parent-login") {
      state.parentPhone = String(fd.get("phone") || "").replace(/\D/g, "").slice(-10) || "9820111223";
      state.role = "parent"; state.parentPreview = false; state.activeChildIdx = 0; state.screen = "app"; render(); maybeAutoOpenTour();
      return;
    }

    if (kind === "cloud-auth") {
      const phone = String(fd.get("phone") || "").replace(/\D/g, "");
      const pin = String(fd.get("pin") || "");
      state.authPhone = phone;
      state.authPin = pin;
      if (phone.length !== 10) { state.authError = "Enter a valid 10-digit mobile number."; return render(); }
      state.busy = true; state.authError = ""; render();
      try {
        localStorage.setItem("td_role", state.role);
        const creds = { email: phoneToEmail(phone), password: pin };
        const res = state.authMode === "signup"
          ? await supabase.auth.signUp(creds)
          : await supabase.auth.signInWithPassword(creds);
        if (res.error) throw res.error;
        if (!res.data.session) throw new Error("Email confirmation is still enabled in Supabase Auth settings.");
        state.session = res.data.session;
        state.busy = false;
        state.authPin = "";
        await loadCloudData(false);
        if (window.TuitionDeskShield) window.TuitionDeskShield.checkNow();
      } catch (err) {
        state.busy = false; state.authError = err.message; render();
      }
      return;
    }

    if (kind === "activate-license") {
      state.busy = true; state.licError = ""; render();
      try {
        const fp = window.TuitionDeskShield ? await window.TuitionDeskShield.getFingerprint() : "";
        const res = await supabase.rpc("secure_activate_license", {
          p_license_key: String(fd.get("licenseKey") || ""),
          p_device_id: state.deviceId,
          p_inst_name: String(fd.get("instName") || (state.institution ? state.institution.name : "Coaching Centre")),
          p_city: String(fd.get("city") || (state.institution ? state.institution.city : "")),
          p_upi_vpa: String(fd.get("upiId") || (state.institution ? state.institution.upiId : "owner@upi")),
          p_fingerprint: fp
        });
        if (res.error) throw res.error;
        if (!res.data || !res.data.ok) throw new Error((res.data && res.data.error) || "Activation denied.");
        state.busy = false;
        toast("License activated!");
        await loadCloudData(false);
        if (window.TuitionDeskShield) window.TuitionDeskShield.checkNow();
      } catch (err) {
        state.busy = false; state.licError = err.message; render();
      }
      return;
    }

    if (kind === "enroll-student") {
      const payload = {
        name: String(fd.get("name") || "").trim(),
        batch: String(fd.get("batch") || "General").trim(),
        parentName: String(fd.get("parentName") || "Parent").trim(),
        parentPhone: String(fd.get("parentPhone") || "").replace(/\D/g, "").slice(-10),
        feeAmount: Number(fd.get("feeAmount")) || 2500,
        dueDate: String(fd.get("dueDate") || "05 Jan 2027").trim()
      };
      if (state.cloud) {
        const res = await supabase.rpc("enroll_student", {
          p_name: payload.name, p_batch: payload.batch, p_parent_name: payload.parentName,
          p_parent_phone: payload.parentPhone, p_fee_amount: payload.feeAmount, p_due_date: payload.dueDate
        });
        if (res.error) return toast(res.error.message);
        state.modal = null; toast("Student enrolled!"); await loadCloudData(true);
      } else {
        const roll = "TD-" + new Date().getFullYear() + "-" + state.nextRollSeq++;
        const st = mapStudent({
          id: "stu_" + Date.now(), rollNo: roll, name: payload.name, batch: payload.batch,
          parentName: payload.parentName, parentPhone: payload.parentPhone,
          feeAmount: payload.feeAmount, dueDate: payload.dueDate, feeStatus: "pending",
          rank: state.students.length + 1, homework: [], testScores: []
        });
        state.students.unshift(st); state.selectedStudentId = st.id;
        pushAudit("Owner", "Enrolled Student", "[" + roll + "] " + st.name);
        syncLocal(); state.modal = null; render(); toast("Enrolled " + st.name + " (" + roll + ")");
      }
      return;
    }

    if (kind === "add-test") {
      const sid = state.modal.studentId;
      const entry = { test: String(fd.get("test") || "T").trim(), topic: String(fd.get("topic") || "Test").trim(), score: Number(fd.get("score")) || 0, max: Number(fd.get("max")) || 100 };
      const st = state.students.find(function (s) { return s.id === sid; });
      if (st) st.testScores.push(entry);
      state.modal = null; render(); toast("Test score saved!");
      if (state.cloud) {
        saveCloudCache();
        const res = await supabase.rpc("owner_add_test_score", { p_student_id: sid, p_test: entry.test, p_topic: entry.topic, p_score: entry.score, p_max: entry.max });
        if (res.error) { toast(res.error.message); loadCloudData(true); }
      } else {
        if (st) pushAudit("Owner", "Added Test Score", "[" + st.rollNo + "] " + entry.test + " " + entry.score + "/" + entry.max);
        syncLocal();
      }
      return;
    }

    if (kind === "add-hw") {
      const sid = state.modal.studentId;
      const st = state.students.find(function (s) { return s.id === sid; });
      if (!st) return;
      st.homework.push({ id: Date.now(), subject: String(fd.get("subject") || "General").trim(), task: String(fd.get("task") || "").trim(), done: false });
      state.modal = null; render(); toast("Homework assigned!");
      if (state.cloud) {
        saveCloudCache();
        const res = await supabase.rpc("owner_update_homework", { p_student_id: sid, p_homework: st.homework });
        if (res.error) { toast(res.error.message); loadCloudData(true); }
      } else { syncLocal(); }
      return;
    }

    if (kind === "add-ref") {
      const rObj = { studentName: String(fd.get("studentName") || "").trim(), className: String(fd.get("className") || "").trim(), referredBy: String(fd.get("referredBy") || "").trim(), phone: String(fd.get("phone") || "").replace(/\D/g, "").slice(-10) };
      if (state.cloud) {
        const res = await supabase.from("referrals").insert({ institution_id: state.institution.id, student_name: rObj.studentName, class_name: rObj.className, referred_by: rObj.referredBy, phone: rObj.phone });
        if (res.error) return toast(res.error.message);
        state.modal = null; toast("Lead saved!"); await loadCloudData(true);
      } else {
        state.referrals.unshift(Object.assign({ id: "ref_" + Date.now() }, rObj));
        syncLocal(); state.modal = null; render(); toast("Lead saved!");
      }
      return;
    }

    if (kind === "save-settings") {
      const name = String(fd.get("name") || "").trim();
      const city = String(fd.get("city") || "").trim();
      const upiId = String(fd.get("upiId") || "").trim();
      state.institution.name = name; state.institution.city = city; state.institution.upiId = upiId;
      if (!state.cloud) state.institution.appPin = String(fd.get("appPin") || "2026").trim();
      state.modal = null; render(); toast("Settings saved!");
      if (state.cloud) {
        saveCloudCache();
        const res = await supabase.rpc("update_institution_profile", { p_name: name, p_city: city, p_upi_vpa: upiId });
        if (res.error) { toast(res.error.message); loadCloudData(true); }
      } else { syncLocal(); }
      return;
    }

    if (kind === "submit-utr") {
      const sid = state.modal.studentId;
      const utr = String(fd.get("utr") || "").replace(/\s+/g, "").toUpperCase();
      if (utr.length < 8) return toast("Enter valid UTR (min 8 chars)");
      const st = state.students.find(function (s) { return s.id === sid; });
      if (st) { st.feeStatus = "verification_pending"; st.lastUtr = utr; }
      state.modal = null; render(); toast("UTR submitted! Waiting for teacher approval.");
      if (state.cloud && !state.parentPreview) {
        saveCloudCache();
        const res = await supabase.rpc("submit_fee_utr", { p_student_id: sid, p_utr: utr });
        if (res.error) { toast(res.error.message); loadCloudData(true); }
      } else if (st) {
        pushAudit(st.parentName + " (Parent)", "UTR Submitted", "[" + st.rollNo + "] " + utr);
        syncLocal();
      }
      return;
    }
  }

  // ---------- Delegated Event Listeners ----------
  document.addEventListener("click", function (e) {
    if (e.target.getAttribute && e.target.getAttribute("data-action") === "backdrop-close") {
      if (state.modal && state.modal.type === "tour" && state.modal.role) {
        localStorage.setItem("td_tour_done_" + state.modal.role, "1");
      }
      state.modal = null; renderModal(); return;
    }
    const btn = e.target.closest("[data-action]");
    if (btn && btn.tagName !== "A") handleAction(btn);
  });

  document.addEventListener("submit", function (e) {
    const form = e.target.closest("form[data-form]");
    if (!form) return;
    e.preventDefault();
    handleFormSubmit(form);
  });

  document.addEventListener("change", function (e) {
    const id = e.target.id;
    if (id === "legal-accept-box") { state.legalChecked = !!e.target.checked; render(); }
    else if (id === "att-date-picker") { state.attDate = e.target.value || localTodayISO(); render(); }
    else if (id === "att-batch-select") { state.attBatch = e.target.value; render(); }
    else if (id === "tests-student-select") { state.selectedStudentId = e.target.value; render(); }
    else if (id === "preview-student-select") { state.selectedStudentId = e.target.value; state.parentDraftReason = ""; render(); }
    else if (id === "history-month-picker" && state.modal && state.modal.type === "att-history") {
      state.modal.month = e.target.value; renderModal();
    }
  });

  document.addEventListener("input", function (e) {
    const id = e.target.id;
    if (id === "auth-phone-input") {
      state.authPhone = e.target.value.replace(/\D/g, "").slice(0, 10);
      if (e.target.value !== state.authPhone) e.target.value = state.authPhone;
      const counter = e.target.closest("div").previousElementSibling;
      if (counter && counter.lastElementChild) {
        counter.lastElementChild.textContent = state.authPhone.length + "/10 digits";
        counter.lastElementChild.style.color = state.authPhone.length === 10 ? "#059669" : "#94a3b8";
      }
      return;
    }
    if (id === "auth-pin-input") { state.authPin = e.target.value; return; }
    if (id === "parent-reason-input") { state.parentDraftReason = e.target.value; return; }

    const targetId = e.target.getAttribute && e.target.getAttribute("data-search-target");
    if (!targetId) return;
    const container = document.getElementById(targetId);
    if (!container) return;
    const q = e.target.value.trim().toLowerCase();
    const cards = container.querySelectorAll("[data-search-card]");
    for (let i = 0; i < cards.length; i++) {
      const key = cards[i].getAttribute("data-search-card") || "";
      cards[i].style.display = (!q || key.indexOf(q) !== -1) ? "" : "none";
    }
  });

  // ---------- Boot ----------
  if (state.cloud && supabase) {
    supabase.auth.getSession().then(function (res) {
      state.session = res.data ? res.data.session : null;
      if (state.session) loadCloudData(false);
      else { state.loading = false; render(); }
    }).catch(function () {
      state.loading = false; render();
    });
  } else {
    render();
    maybeAutoOpenTour();
  }
})();
