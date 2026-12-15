import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, isSunday, toISODate, monthName, calcSalary } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const monthParam = searchParams.get("month");
  const employeeId = searchParams.get("employeeId");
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

  const employees = await prisma.employee.findMany({
    where: { status: "ACTIVE", ...(employeeId ? { id: employeeId } : {}) },
    orderBy: { name: "asc" },
  });

  const records = await prisma.attendance.findMany({
    where: { date: { gte: start, lte: end }, ...(employeeId ? { employeeId } : {}) },
  });

  const recordMap = new Map<string, string>();
  for (const r of records) recordMap.set(`${r.employeeId}|${toISODate(new Date(r.date))}`, r.status);

  const slips = await prisma.salarySlip.findMany({
    where: { month, year, ...(employeeId ? { employeeId } : {}) },
  });
  const slipMap = new Map(slips.map((s) => [s.employeeId, s]));

  const rows = employees.map((e) => {
    let presentDays = 0;
    let absentDays = 0;
    let offDays = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const sunday = isSunday(year, month, d);
      const status = recordMap.get(`${e.id}|${iso}`);
      if (sunday || status === "OFF" || status === "HOLIDAY") { offDays++; continue; }
      if (status === "PRESENT") presentDays++;
      else if (status === "ABSENT") absentDays++;
      // Unmarked working days are not paid under the present + week-off formula.
    }
    const monthlySalary = Number(e.monthlySalary);
    const { perDayRate, payableDays, deduction, netPay } = calcSalary(
      monthlySalary,
      daysInMonth,
      presentDays,
      offDays
    );
    const slip = slipMap.get(e.id);
    return {
      employee: { id: e.id, code: e.code, name: e.name, designation: e.designation, department: e.department, monthlySalary: e.monthlySalary.toString() },
      month,
      year,
      monthLabel: `${monthName(month)} ${year}`,
      daysInMonth,
      perDayRate,
      payableDays,
      presentDays,
      absentDays,
      offDays,
      gross: monthlySalary,
      deduction,
      netPay,
      slip: slip ? { id: slip.id, generatedAt: slip.generatedAt.toISOString() } : null,
    };
  });

  return NextResponse.json({ month, year, daysInMonth, rows });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const { employeeId, month, year } = body as { employeeId: string; month: number; year: number };
    if (!employeeId || !month || !year) return NextResponse.json({ error: "employeeId, month, year are required." }, { status: 400 });

    const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee) return NextResponse.json({ error: "Employee not found." }, { status: 404 });

    const daysInMonth = getDaysInMonth(year, month);
    const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`);
    const end = new Date(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}T00:00:00.000Z`);
    const records = await prisma.attendance.findMany({ where: { employeeId, date: { gte: start, lte: end } } });
    const recordMap = new Map<string, string>();
    for (const r of records) recordMap.set(toISODate(new Date(r.date)), r.status);

    let presentDays = 0; let absentDays = 0; let offDays = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const sunday = isSunday(year, month, d);
      const status = recordMap.get(iso);
      if (sunday || status === "OFF" || status === "HOLIDAY") { offDays++; continue; }
      if (status === "PRESENT") presentDays++;
      else if (status === "ABSENT") absentDays++;
    }

    const monthlySalary = Number(employee.monthlySalary);
    const { perDayRate, deduction, netPay } = calcSalary(
      monthlySalary,
      daysInMonth,
      presentDays,
      offDays
    );

    const slip = await prisma.salarySlip.upsert({
      where: { employeeId_month_year: { employeeId, month, year } },
      update: {
        daysInMonth, perDayRate, presentDays, absentDays, offDays,
        gross: monthlySalary, deduction, netPay, generatedAt: new Date(),
      },
      create: {
        employeeId, month, year, daysInMonth, perDayRate, presentDays, absentDays, offDays,
        gross: monthlySalary, deduction, netPay,
      },
    });

    return NextResponse.json({ ok: true, slip });
  } catch (err) {
    console.error("Salary generate error", err);
    return NextResponse.json({ error: "Failed to generate salary slip." }, { status: 500 });
  }
}