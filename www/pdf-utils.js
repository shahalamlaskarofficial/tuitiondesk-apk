// TuitionDesk PDF Engine — Report Cards, Individual Attendance Records, Batch Summaries, Fee Receipts
// Uses "Rs." inside PDFs because jsPDF's built-in Helvetica font does not include the Unicode rupee glyph.

(function () {
  function safeName(str) {
    return String(str || "document").trim().replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
  }

  function formatINR(n) {
    return "Rs. " + Number(n || 0).toLocaleString("en-IN");
  }

  function getDoc() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error("PDF library is still loading (internet needed once). Please try again.");
    }
    return new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  }

  function drawHeader(doc, institution, title, subtitle) {
    doc.setFillColor(30, 27, 75);
    doc.rect(0, 0, 210, 30, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text(String(institution.name || "TuitionDesk Academy"), 14, 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(199, 210, 254);
    const meta = [institution.city, institution.upiId ? ("UPI: " + institution.upiId) : ""].filter(Boolean).join("  |  ");
    doc.text(meta || "Coaching Management System", 14, 20);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text(String(title || ""), 196, 13, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(224, 231, 255);
    doc.text(String(subtitle || ""), 196, 20, { align: "right" });
  }

  function drawFooter(doc, note) {
    const pageCount = doc.internal.getNumberOfPages();
    const stamp = "Generated via TuitionDesk  |  " + new Date().toLocaleString("en-IN");
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.line(14, 282, 196, 282);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(note || stamp, 14, 287);
      doc.text("Page " + i + " of " + pageCount, 196, 287, { align: "right" });
    }
  }

  function drawKpiRow(doc, items, y) {
    const gap = 3;
    const totalW = 182;
    const boxW = (totalW - gap * (items.length - 1)) / items.length;
    items.forEach(function (it, idx) {
      const x = 14 + idx * (boxW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, y, boxW, 18, 2, 2, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.2);
      doc.setTextColor(100, 116, 139);
      doc.text(String(it.label).toUpperCase(), x + 3, y + 6);
      doc.setFontSize(12);
      const c = it.color || [15, 23, 42];
      doc.setTextColor(c[0], c[1], c[2]);
      doc.text(String(it.value), x + 3, y + 13.5);
    });
    return y + 23;
  }

  function calcGrade(pct) {
    if (pct >= 90) return "A+";
    if (pct >= 80) return "A";
    if (pct >= 70) return "B+";
    if (pct >= 60) return "B";
    if (pct >= 50) return "C";
    return "D";
  }

  function statusLabel(code) {
    if (code === "P") return "Present";
    if (code === "A") return "Absent";
    if (code === "L") return "Late";
    if (code === "E") return "Excused";
    return "Unmarked";
  }

  function weekdayShort(iso) {
    const parts = String(iso).split("-");
    if (parts.length !== 3) return "";
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString("en-IN", { weekday: "short" });
  }

  // Share via Android native Capacitor Share sheet (WhatsApp!) -> Web Share API -> Blob download
  async function deliverPDF(doc, filename, shareText, forceDownload) {
    const cleanFile = filename.endsWith(".pdf") ? filename : (filename + ".pdf");
    const cap = window.Capacitor;

    // 1. Native Android Capacitor path (works directly with WhatsApp!)
    if (!forceDownload && cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Filesystem && cap.Plugins.Share) {
      try {
        const dataUri = doc.output("datauristring");
        const base64 = dataUri.split(",")[1];
        const saved = await cap.Plugins.Filesystem.writeFile({
          path: cleanFile,
          data: base64,
          directory: "CACHE",
          recursive: true
        });
        await cap.Plugins.Share.share({
          title: cleanFile,
          text: shareText || "Shared from TuitionDesk",
          url: saved.uri,
          dialogTitle: "Share PDF via WhatsApp"
        });
        return { method: "capacitor-share", filename: cleanFile };
      } catch (err) {
        if (err && /cancel/i.test(String(err.message || err))) {
          return { method: "cancelled", filename: cleanFile };
        }
        console.warn("Capacitor share fallback:", err);
      }
    }

    const blob = doc.output("blob");

    // 2. Web Share API Level 2 (Chrome on Android)
    if (!forceDownload && navigator.share && typeof File !== "undefined") {
      try {
        const file = new File([blob], cleanFile, { type: "application/pdf" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: cleanFile,
            text: shareText || "Shared from TuitionDesk"
          });
          return { method: "web-share", filename: cleanFile };
        }
      } catch (err) {
        if (err && err.name === "AbortError") {
          return { method: "cancelled", filename: cleanFile };
        }
      }
    }

    // 3. Direct browser download fallback
    doc.save(cleanFile);
    return { method: "download", filename: cleanFile };
  }

  // ===== PDF 1: INDIVIDUAL STUDENT ATTENDANCE RECORD =====
  async function exportStudentAttendancePDF(institution, student, periodLabel, rows, stats, options) {
    options = options || {};
    const doc = getDoc();
    drawHeader(doc, institution, "ATTENDANCE RECORD", "Period: " + periodLabel);

    // Student Info Box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 35, 182, 22, 2, 2, "FD");
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(student.name + "  (" + student.rollNo + ")", 18, 42.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("Batch: " + student.batch, 18, 48.5);
    doc.text("Parent: " + student.parentName + "  |  Phone: +91 " + student.parentPhone, 18, 53.5);

    const pctColor = stats.pct >= 85 ? [5, 150, 105] : stats.pct >= 75 ? [217, 119, 6] : [220, 38, 38];
    let y = drawKpiRow(doc, [
      { label: "Recorded Days", value: String(stats.total) },
      { label: "Present (P)", value: String(stats.P), color: [5, 150, 105] },
      { label: "Absent (A)", value: String(stats.A), color: [220, 38, 38] },
      { label: "Late (L)", value: String(stats.L), color: [217, 119, 6] },
      { label: "Excused (E)", value: String(stats.E), color: [37, 99, 235] },
      { label: "Attendance %", value: stats.pct + "%", color: pctColor }
    ], 62);

    if (stats.total > 0 && stats.pct < 75) {
      doc.setFillColor(254, 242, 242);
      doc.setDrawColor(254, 202, 202);
      doc.roundedRect(14, y, 182, 9, 1.5, 1.5, "FD");
      doc.setTextColor(185, 28, 28);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text("ATTENDANCE ALERT: Attendance is below 75%. Regular class attendance is advised.", 18, y + 6);
      y += 13;
    }

    const tableRows = rows.length > 0
      ? rows.map(function (r) {
          return [
            r.date,
            weekdayShort(r.date),
            statusLabel(r.teacherStatus),
            r.parentStatus || "Unconfirmed",
            r.parentReason || r.teacherNote || "-"
          ];
        })
      : [["-", "-", "No records for this period", "-", "-"]];

    doc.autoTable({
      startY: y,
      head: [["Date", "Day", "Teacher Status", "Parent Check-In", "Reason / Note"]],
      body: tableRows,
      theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 2.6, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
      headStyles: { fillColor: [39, 34, 98], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 26 },
        1: { cellWidth: 16 },
        2: { cellWidth: 30, fontStyle: "bold" },
        3: { cellWidth: 34 },
        4: { cellWidth: 76 }
      },
      didParseCell: function (data) {
        if (data.section === "body" && data.column.index === 2) {
          const val = String(data.cell.raw || "");
          if (val === "Present") data.cell.styles.textColor = [5, 150, 105];
          else if (val === "Absent") data.cell.styles.textColor = [220, 38, 38];
          else if (val === "Late") data.cell.styles.textColor = [217, 119, 6];
          else if (val === "Excused") data.cell.styles.textColor = [37, 99, 235];
        }
      }
    });

    const finalY = Math.min((doc.lastAutoTable ? doc.lastAutoTable.finalY : y + 40) + 14, 265);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.line(14, finalY + 8, 66, finalY + 8);
    doc.text("Parent Signature", 14, finalY + 13);
    doc.line(144, finalY + 8, 196, finalY + 8);
    doc.text("Teacher / Authorised Sign", 144, finalY + 13);

    drawFooter(doc);
    const filename = "Attendance_" + safeName(student.rollNo) + "_" + safeName(student.name) + "_" + safeName(periodLabel) + ".pdf";
    const msg = "Attendance Record for " + student.name + " (" + student.rollNo + ") - " + periodLabel + " | Attendance: " + stats.pct + "% (P:" + stats.P + ", A:" + stats.A + ", L:" + stats.L + ", E:" + stats.E + ")";
    return deliverPDF(doc, filename, msg, options.forceDownload);
  }

  // ===== PDF 2: ACADEMIC REPORT CARD =====
  async function exportReportCardPDF(institution, student, attStats, options) {
    options = options || {};
    const doc = getDoc();
    const todayStr = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    drawHeader(doc, institution, "STUDENT REPORT CARD", "Issued: " + todayStr);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 35, 182, 22, 2, 2, "FD");
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(student.name, 18, 43);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("Roll No: " + student.rollNo + "  |  Batch: " + student.batch, 18, 49);
    doc.text("Parent: " + student.parentName + "  |  Phone: +91 " + student.parentPhone, 18, 54);

    const scores = student.testScores || [];
    const pctList = scores.map(function (t) {
      const mx = Number(t.max) || 100;
      return Math.round((Number(t.score || 0) / mx) * 100);
    });
    const latestPct = pctList.length ? pctList[pctList.length - 1] : 0;
    const avgPct = pctList.length ? Math.round(pctList.reduce(function (a, b) { return a + b; }, 0) / pctList.length) : 0;
    const feeLabel = student.feeStatus === "paid" ? "PAID" : (student.feeStatus === "verification_pending" ? "VERIFY UTR" : "PENDING");

    let y = drawKpiRow(doc, [
      { label: "Latest Score", value: latestPct + "%", color: [49, 46, 129] },
      { label: "Average %", value: avgPct + "% (" + calcGrade(avgPct) + ")", color: avgPct >= 75 ? [5, 150, 105] : [217, 119, 6] },
      { label: "Batch Rank", value: "#" + (student.rank || "-"), color: [217, 119, 6] },
      { label: "Attendance", value: attStats.pct + "%", color: attStats.pct >= 75 ? [5, 150, 105] : [220, 38, 38] },
      { label: "Fee Status", value: feeLabel, color: student.feeStatus === "paid" ? [5, 150, 105] : [220, 38, 38] }
    ], 62);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Weekly Test Performance", 14, y + 3);

    const testRows = scores.length > 0
      ? scores.map(function (t) {
          const mx = Number(t.max) || 100;
          const pct = Math.round((Number(t.score || 0) / mx) * 100);
          return [t.test || "-", t.topic || "-", t.score + " / " + mx, pct + "%", calcGrade(pct)];
        })
      : [["-", "No tests recorded yet", "-", "-", "-"]];

    doc.autoTable({
      startY: y + 6,
      head: [["Test", "Topic / Chapter", "Marks", "Percentage", "Grade"]],
      body: testRows,
      theme: "grid",
      styles: { fontSize: 9, cellPadding: 3, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
      headStyles: { fillColor: [39, 34, 98], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: { 0: { cellWidth: 20, fontStyle: "bold" }, 2: { cellWidth: 28 }, 3: { cellWidth: 26 }, 4: { cellWidth: 20, fontStyle: "bold" } }
    });

    y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y + 40) + 10;

    // Homework Summary
    const hw = student.homework || [];
    if (hw.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text("Homework Progress", 14, y);
      doc.autoTable({
        startY: y + 3,
        head: [["Subject", "Assigned Task", "Status"]],
        body: hw.map(function (h) { return [h.subject || "General", h.task || "-", h.done ? "Completed" : "Pending"]; }),
        theme: "grid",
        styles: { fontSize: 8.5, cellPadding: 2.6, lineColor: [226, 232, 240] },
        headStyles: { fillColor: [55, 48, 163], textColor: [255, 255, 255] },
        didParseCell: function (data) {
          if (data.section === "body" && data.column.index === 2) {
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.textColor = data.cell.raw === "Completed" ? [5, 150, 105] : [217, 119, 6];
          }
        }
      });
      y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y + 30) + 10;
    }

    // Teacher Remarks Box
    const remarkText = avgPct >= 85
      ? "Excellent consistency and strong grasp of concepts. Keep up the great effort!"
      : avgPct >= 70
      ? "Good progress overall. Focus on revising weaker chapters before upcoming tests."
      : "Needs regular revision and extra practice sessions. Parent follow-up recommended.";

    if (y < 235) {
      doc.setFillColor(238, 242, 255);
      doc.setDrawColor(199, 210, 254);
      doc.roundedRect(14, y, 182, 20, 2, 2, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(49, 46, 129);
      doc.text("TEACHER REMARKS", 18, y + 6.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      doc.text(remarkText, 18, y + 13.5, { maxWidth: 174 });
      y += 28;
    }

    const sigY = Math.min(Math.max(y, 245), 266);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.line(14, sigY, 66, sigY);
    doc.text("Parent Signature", 14, sigY + 5);
    doc.line(144, sigY, 196, sigY);
    doc.text("Class Teacher / Owner", 144, sigY + 5);

    drawFooter(doc);
    const filename = "ReportCard_" + safeName(student.rollNo) + "_" + safeName(student.name) + ".pdf";
    const msg = "Report Card - " + student.name + " (" + student.rollNo + ") | Avg: " + avgPct + "% (" + calcGrade(avgPct) + ") | Rank: #" + student.rank + " | Attendance: " + attStats.pct + "%";
    return deliverPDF(doc, filename, msg, options.forceDownload);
  }

  // ===== PDF 3: BATCH MONTHLY ATTENDANCE SUMMARY =====
  async function exportBatchAttendancePDF(institution, batchName, periodLabel, summaries, options) {
    options = options || {};
    const doc = getDoc();
    drawHeader(doc, institution, "BATCH ATTENDANCE SUMMARY", batchName + "  |  " + periodLabel);

    doc.autoTable({
      startY: 38,
      head: [["Roll No", "Student Name", "Batch", "P", "A", "L", "E", "Days", "Attendance %"]],
      body: summaries.map(function (s) {
        return [s.student.rollNo, s.student.name, s.student.batch, s.stats.P, s.stats.A, s.stats.L, s.stats.E, s.stats.total, s.stats.pct + "%"];
      }),
      theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 2.8, lineColor: [226, 232, 240] },
      headStyles: { fillColor: [39, 34, 98], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      didParseCell: function (data) {
        if (data.section === "body" && data.column.index === 8) {
          const n = parseInt(String(data.cell.raw || "0"), 10);
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.textColor = n >= 85 ? [5, 150, 105] : n >= 75 ? [217, 119, 6] : [220, 38, 38];
        }
      }
    });

    drawFooter(doc);
    const filename = "BatchAttendance_" + safeName(batchName) + "_" + safeName(periodLabel) + ".pdf";
    return deliverPDF(doc, filename, "Batch Attendance Summary: " + batchName + " (" + periodLabel + ")", options.forceDownload);
  }

  // ===== PDF 4: OFFICIAL FEE RECEIPT =====
  async function exportFeeReceiptPDF(institution, student, options) {
    options = options || {};
    const doc = getDoc();
    const recDate = student.paidAt ? new Date(student.paidAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    const recNo = "RCP-" + safeName(student.rollNo) + "-" + new Date().getFullYear() + String(new Date().getMonth() + 1).padStart(2, "0");

    drawHeader(doc, institution, "FEE RECEIPT", "Receipt No: " + recNo);

    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(14, 38, 182, 16, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(5, 150, 105);
    doc.text("PAYMENT STATUS: VERIFIED PAID", 20, 48);
    doc.text(formatINR(student.feeAmount), 190, 48, { align: "right" });

    doc.autoTable({
      startY: 60,
      head: [["Field", "Details"]],
      body: [
        ["Receipt Number", recNo],
        ["Date Issued", recDate],
        ["Student Name", student.name],
        ["Roll Number", student.rollNo],
        ["Batch", student.batch],
        ["Parent Name", student.parentName],
        ["Parent Mobile", "+91 " + student.parentPhone],
        ["Amount Paid", formatINR(student.feeAmount)],
        ["Payment Mode / UTR", student.lastUtr ? ("UPI / Ref: " + student.lastUtr) : "Direct Cash / Verified by Owner"],
        ["Received By", institution.name + (institution.upiId ? " (" + institution.upiId + ")" : "")]
      ],
      theme: "grid",
      styles: { fontSize: 10, cellPadding: 3.5, lineColor: [226, 232, 240] },
      headStyles: { fillColor: [39, 34, 98], textColor: [255, 255, 255] },
      columnStyles: { 0: { cellWidth: 62, fontStyle: "bold", fillColor: [248, 250, 252] } }
    });

    const sigY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 160) + 22;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("This is a digitally generated fee receipt issued via TuitionDesk.", 14, sigY);
    doc.line(140, sigY + 12, 196, sigY + 12);
    doc.text("Authorised Signatory", 140, sigY + 17);

    drawFooter(doc, "Thank you for your timely payment  |  " + institution.name);
    const filename = "Receipt_" + safeName(student.rollNo) + "_" + safeName(student.name) + ".pdf";
    return deliverPDF(doc, filename, "Fee Receipt for " + student.name + " (" + student.rollNo + ") - " + formatINR(student.feeAmount) + " PAID.", options.forceDownload);
  }

  window.TuitionDeskPDF = {
    exportStudentAttendancePDF: exportStudentAttendancePDF,
    exportReportCardPDF: exportReportCardPDF,
    exportBatchAttendancePDF: exportBatchAttendancePDF,
    exportFeeReceiptPDF: exportFeeReceiptPDF
  };
})();
