import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, isSunday, toISODate, monthName } from "@/lib/utils";
import ExcelJS from "exceljs";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const monthParam = searchParams.get("month");
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split("-").map(Number);
    if (m >= 1 && m <= 12) { year = y; month = m; }
  }

  const daysInMonth = getDaysInMonth(year, month);
  const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`);
  const end = new Date(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}T00:00:00.000Z`);

  const [employees, records] = await Promise.all([
    prisma.employee.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } }),
    prisma.attendance.findMany({ where: { date: { gte: start, lte: end } } }),
  ]);

  const recordMap = new Map<string, string>();
  for (const r of records) {
    const key = `${r.employeeId}|${toISODate(new Date(r.date))}`;
    recordMap.set(key, r.status);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Payroll Admin";
  wb.created = new Date();
  const ws = wb.addWorksheet("Attendance");

  const dayHeaders: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) dayHeaders.push(String(d));

  const headers = ["S.No", "Employee Code", "Employee Name", "Department", ...dayHeaders, "Present", "Absent", "Off", "Unmarked"];
  ws.addRow([`${process.env.COMPANY_NAME || "Sri R.S. Automobile"} — Attendance Sheet`]);
  ws.addRow([`Month: ${monthName(month)} ${year}`]);
  ws.addRow([]);
  const headerRow = ws.addRow(headers);

  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
  });

  // Column widths
  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 14;
  ws.getColumn(3).width = 24;
  ws.getColumn(4).width = 16;
  for (let i = 0; i < dayHeaders.length; i++) {
    ws.getColumn(5 + i).width = 4;
  }
  ws.getColumn(5 + dayHeaders.length).width = 9;
  ws.getColumn(6 + dayHeaders.length).width = 9;
  ws.getColumn(7 + dayHeaders.length).width = 7;
  ws.getColumn(8 + dayHeaders.length).width = 10;

  employees.forEach((emp, idx) => {
    const rowValues: (string | number)[] = [idx + 1, emp.code, emp.name, emp.department || "-"];
    let present = 0, absent = 0, off = 0, unmarked = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const sunday = isSunday(year, month, d);
      const status = recordMap.get(`${emp.id}|${iso}`);
      let cell = "";
      if (sunday) { cell = "OFF"; off++; }
      else if (status === "PRESENT") { cell = "P"; present++; }
      else if (status === "ABSENT") { cell = "A"; absent++; }
      else if (status === "OFF" || status === "HOLIDAY") { cell = "OFF"; off++; }
      else { cell = ""; unmarked++; }
      rowValues.push(cell);
    }
    rowValues.push(present, absent, off, unmarked);
    const row = ws.addRow(rowValues);
    row.eachCell((cell, colNumber) => {
      cell.border = { top: { style: "thin", color: { argb: "FFE2E8F0" } }, bottom: { style: "thin", color: { argb: "FFE2E8F0" } }, left: { style: "thin", color: { argb: "FFE2E8F0" } }, right: { style: "thin", color: { argb: "FFE2E8F0" } } };
      cell.alignment = { vertical: "middle", horizontal: colNumber === 3 ? "left" : "center" };
      const v = String(cell.value || "");
      if (v === "P") {
        cell.font = { bold: true, color: { argb: "FF047857" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
      } else if (v === "A") {
        cell.font = { bold: true, color: { argb: "FFBE123C" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF1F2" } };
      } else if (v === "OFF") {
        cell.font = { color: { argb: "FF64748B" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }
    });
  });

  // Merge title rows
  ws.mergeCells(1, 1, 1, headers.length);
  ws.mergeCells(2, 1, 2, headers.length);
  ws.getRow(1).font = { bold: true, size: 14, color: { argb: "FF1E293B" } };
  ws.getRow(1).alignment = { horizontal: "left" };
  ws.getRow(2).font = { size: 11, color: { argb: "FF475569" } };
  ws.getRow(2).alignment = { horizontal: "left" };

  // Freeze header
  ws.views = [{ state: "frozen", xSplit: 4, ySplit: 4 }];

  const buffer = await wb.xlsx.writeBuffer();
  const filename = `attendance-${year}-${String(month).padStart(2, "0")}.xlsx`;
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}