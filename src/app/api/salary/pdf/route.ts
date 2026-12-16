import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, isSunday, toISODate, monthName, formatINR } from "@/lib/utils";
import { Document, Page, Text, View, StyleSheet, renderToBuffer, Font } from "@react-pdf/renderer";
import React from "react";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const slipId = searchParams.get("slipId");
  const employeeId = searchParams.get("employeeId");
  const monthParam = searchParams.get("month"); // YYYY-MM

  let slip;
  if (slipId) {
    slip = await prisma.salarySlip.findUnique({ where: { id: slipId }, include: { employee: true } });
  } else if (employeeId && monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split("-").map(Number);
    slip = await prisma.salarySlip.findUnique({
      where: { employeeId_month_year: { employeeId, month: m, year: y } },
      include: { employee: true },
    });
  }

  if (!slip) return NextResponse.json({ error: "Salary slip not found." }, { status: 404 });

  const companyName = process.env.COMPANY_NAME || "Sri R.S. Automobile";
  const monthLabel = `${monthName(slip.month)} ${slip.year}`;
  const perDay = Number(slip.perDayRate);
  const gross = Number(slip.gross);
  const deduction = Number(slip.deduction);
  const incentiveAmount = Number((slip as any).incentiveAmount ?? 0);
  const incentiveRate = Number((slip as any).incentiveRate ?? 0);
  const vehiclesSold = Number((slip as any).vehiclesSold ?? 0);
  const fuelAmount = Number((slip as any).fuelAmount ?? 0);
  const salaryEarnings = Math.round((perDay * (slip.presentDays + slip.offDays) + Number.EPSILON) * 100) / 100;
  const net = Number(slip.netPay);

  const styles = StyleSheet.create({
    page: { padding: 36, fontSize: 10, fontFamily: "Helvetica", color: "#0f172a", backgroundColor: "#ffffff" },
    header: { marginBottom: 20, paddingBottom: 16, borderBottomWidth: 2, borderBottomColor: "#4f46e5", flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    company: { fontSize: 20, fontWeight: 700, color: "#1e1b4b" },
    subtitle: { fontSize: 10, color: "#64748b", marginTop: 4 },
    badge: { backgroundColor: "#eef2ff", color: "#4338ca", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, fontSize: 10, fontWeight: 700 },
    section: { marginTop: 16 },
    sectionTitle: { fontSize: 9, color: "#64748b", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8, fontWeight: 700 },
    infoGrid: { flexDirection: "row", flexWrap: "wrap" },
    infoItem: { width: "50%", marginBottom: 10 },
    label: { fontSize: 8, color: "#64748b", marginBottom: 2, textTransform: "uppercase", letterSpacing: 0.5 },
    value: { fontSize: 11, color: "#0f172a", fontWeight: 600 },
    table: { marginTop: 8, borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 6, overflow: "hidden" },
    row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#e2e8f0" },
    rowLast: { flexDirection: "row" },
    rowHeader: { flexDirection: "row", backgroundColor: "#f8fafc", borderBottomWidth: 1, borderBottomColor: "#e2e8f0" },
    cell: { padding: 10, fontSize: 10 },
    cellLabel: { width: "70%", color: "#334155" },
    cellValue: { width: "30%", textAlign: "right", color: "#0f172a", fontWeight: 600 },
    headerCell: { padding: 10, fontSize: 8, color: "#64748b", textTransform: "uppercase", letterSpacing: 0.5, fontWeight: 700 },
    totalRow: { flexDirection: "row", backgroundColor: "#eef2ff" },
    totalLabel: { width: "70%", padding: 12, fontSize: 11, fontWeight: 700, color: "#1e1b4b" },
    totalValue: { width: "30%", padding: 12, fontSize: 12, fontWeight: 700, color: "#4338ca", textAlign: "right" },
    footer: { position: "absolute", bottom: 30, left: 36, right: 36, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#e2e8f0", flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#94a3b8" },
    summaryBox: { marginTop: 16, backgroundColor: "#f8fafc", borderRadius: 8, padding: 14, borderWidth: 1, borderColor: "#e2e8f0", flexDirection: "row", justifyContent: "space-between" },
    summaryItem: { alignItems: "center", width: "25%" },
    summaryNum: { fontSize: 16, fontWeight: 700, color: "#0f172a" },
    summaryLbl: { fontSize: 8, color: "#64748b", marginTop: 3, textTransform: "uppercase", letterSpacing: 0.5 },
    note: { marginTop: 18, fontSize: 8, color: "#64748b", lineHeight: 1.5 },
  });

  const fmt = (n: number) => `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const doc = React.createElement(
    Document,
    {},
    React.createElement(
      Page,
      { size: "A4", style: styles.page },
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(
          View,
          {},
          React.createElement(Text, { style: styles.company }, companyName),
          React.createElement(Text, { style: styles.subtitle }, "Salary Slip / Payslip")
        ),
        React.createElement(
          View,
          { style: { alignItems: "flex-end" } },
          React.createElement(Text, { style: styles.badge }, monthLabel),
          React.createElement(Text, { style: { fontSize: 8, color: "#64748b", marginTop: 6 } }, `Generated: ${new Date(slip.generatedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`)
        )
      ),

      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, "Employee Details"),
        React.createElement(
          View,
          { style: styles.infoGrid },
          React.createElement(View, { style: styles.infoItem }, React.createElement(Text, { style: styles.label }, "Employee Name"), React.createElement(Text, { style: styles.value }, slip.employee.name)),
          React.createElement(View, { style: styles.infoItem }, React.createElement(Text, { style: styles.label }, "Employee Code"), React.createElement(Text, { style: styles.value }, slip.employee.code)),
          React.createElement(View, { style: styles.infoItem }, React.createElement(Text, { style: styles.label }, "Designation"), React.createElement(Text, { style: styles.value }, slip.employee.designation || "-")),
          React.createElement(View, { style: styles.infoItem }, React.createElement(Text, { style: styles.label }, "Department"), React.createElement(Text, { style: styles.value }, slip.employee.department || "-"))
        )
      ),

      React.createElement(
        View,
        { style: styles.summaryBox },
        React.createElement(View, { style: styles.summaryItem }, React.createElement(Text, { style: styles.summaryNum }, String(slip.daysInMonth)), React.createElement(Text, { style: styles.summaryLbl }, "Days in Month")),
        React.createElement(View, { style: styles.summaryItem }, React.createElement(Text, { style: [styles.summaryNum, { color: "#047857" }] }, String(slip.presentDays)), React.createElement(Text, { style: styles.summaryLbl }, "Present")),
        React.createElement(View, { style: styles.summaryItem }, React.createElement(Text, { style: [styles.summaryNum, { color: "#be123c" }] }, String(slip.absentDays)), React.createElement(Text, { style: styles.summaryLbl }, "Absent")),
        React.createElement(View, { style: styles.summaryItem }, React.createElement(Text, { style: [styles.summaryNum, { color: "#475569" }] }, String(slip.offDays)), React.createElement(Text, { style: styles.summaryLbl }, "Week Off"))
      ),

      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, "Salary Details"),
        React.createElement(
          View,
          { style: styles.table },
          React.createElement(
            View,
            { style: styles.rowHeader },
            React.createElement(Text, { style: [styles.headerCell, styles.cellLabel] }, "Description"),
            React.createElement(Text, { style: [styles.headerCell, styles.cellValue] }, "Amount")
          ),
          React.createElement(View, { style: styles.row }, React.createElement(Text, { style: [styles.cell, styles.cellLabel] }, "Monthly Gross Salary"), React.createElement(Text, { style: [styles.cell, styles.cellValue] }, fmt(gross))),
          React.createElement(View, { style: styles.row }, React.createElement(Text, { style: [styles.cell, styles.cellLabel] }, "Per-Day Rate (Gross / Days in Month)"), React.createElement(Text, { style: [styles.cell, styles.cellValue] }, fmt(perDay))),
          React.createElement(View, { style: styles.row }, React.createElement(Text, { style: [styles.cell, styles.cellLabel] }, `Payable Days (${slip.presentDays} Present + ${slip.offDays} Week Off)`), React.createElement(Text, { style: [styles.cell, styles.cellValue] }, `${slip.presentDays + slip.offDays} day(s)`)),
          React.createElement(View, { style: styles.row }, React.createElement(Text, { style: [styles.cell, styles.cellLabel] }, "Salary Earnings (Attendance-based)"), React.createElement(Text, { style: [styles.cell, styles.cellValue] }, fmt(salaryEarnings))),
          React.createElement(View, { style: styles.row }, React.createElement(Text, { style: [styles.cell, styles.cellLabel] }, `Incentive (${vehiclesSold} Vehicles x ${fmt(incentiveRate)})`), React.createElement(Text, { style: [styles.cell, styles.cellValue, { color: "#047857" }] }, `+ ${fmt(incentiveAmount)}`)),
          React.createElement(View, { style: styles.row }, React.createElement(Text, { style: [styles.cell, styles.cellLabel] }, "Fuel (Miscellaneous)"), React.createElement(Text, { style: [styles.cell, styles.cellValue, { color: "#047857" }] }, `+ ${fmt(fuelAmount)}`)),
          React.createElement(View, { style: styles.row }, React.createElement(Text, { style: [styles.cell, styles.cellLabel] }, "Deduction (Absent / Unmarked Days)"), React.createElement(Text, { style: [styles.cell, styles.cellValue, { color: "#be123c" }] }, `- ${fmt(deduction)}`)),
          React.createElement(
            View,
            { style: styles.totalRow },
            React.createElement(Text, { style: styles.totalLabel }, "Net Pay"),
            React.createElement(Text, { style: styles.totalValue }, fmt(net))
          )
        )
      ),

      React.createElement(
        Text,
        { style: styles.note },
        "Note: Net pay is calculated as Per-Day Rate x (Present Days + Week-Off Days). Sundays are weekly off. Absent and unmarked working days are not paid. This is a system-generated slip."
      ),

      React.createElement(
        View,
        { style: styles.footer },
        React.createElement(Text, {}, `${companyName} | Confidential`),
        React.createElement(Text, {}, `Payslip: ${slip.employee.code} / ${monthLabel}`)
      )
    )
  );

  const buffer = await renderToBuffer(doc as any);
  const filename = `salary-slip-${slip.employee.code}-${slip.year}-${String(slip.month).padStart(2, "0")}.pdf`;
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}