import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, isSunday, toISODate, monthName, calcSalary } from "@/lib/utils";

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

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

  const [employees, records, sales, incentives, miscRows, slips] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIVE", ...(employeeId ? { id: employeeId } : {}) },
      orderBy: { name: "asc" },
    }),
    prisma.attendance.findMany({
      where: { date: { gte: start, lte: end }, ...(employeeId ? { employeeId } : {}) },
    }),
    prisma.vehicleSale.groupBy({
      by: ["employeeId"],
      where: { saleDate: { gte: start, lte: end }, ...(employeeId ? { employeeId } : {}) },
      _count: { _all: true },
    }),
    prisma.incentive.findMany({
      where: { month, year, ...(employeeId ? { employeeId } : {}) },
    }),
    prisma.monthlyMiscellaneous.findMany({
      where: { month, year, ...(employeeId ? { employeeId } : {}) },
    }),
    prisma.salarySlip.findMany({
      where: { month, year, ...(employeeId ? { employeeId } : {}) },
    }),
  ]);

  const recordMap = new Map<string, string>();
  for (const r of records) recordMap.set(`${r.employeeId}|${toISODate(new Date(r.date))}`, r.status);
  const salesMap = new Map(sales.map((s) => [s.employeeId, s._count._all]));
  const incentiveMap = new Map(incentives.map((i) => [i.employeeId, i]));
  const miscMap = new Map(miscRows.map((m) => [m.employeeId, m]));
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
    const { perDayRate, payableDays, deduction, netPay: salaryNetPay } = calcSalary(
      monthlySalary,
      daysInMonth,
      presentDays,
      offDays
    );
    const vehiclesSold = salesMap.get(e.id) || 0;
    const savedIncentive = incentiveMap.get(e.id);
    const incentiveRate = savedIncentive ? Number(savedIncentive.ratePerVehicle) : 0;
    const incentiveAmount = savedIncentive ? Number(savedIncentive.amount) : 0;
    const fuelAmount = miscMap.get(e.id) ? Number(miscMap.get(e.id)!.fuelAmount) : 0;
    const netPay = round2(salaryNetPay + incentiveAmount + fuelAmount);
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
      salaryNetPay,
      vehiclesSold,
      incentiveRate,
      incentiveAmount,
      fuelAmount,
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
    const [records, vehiclesSold, incentive, misc] = await Promise.all([
      prisma.attendance.findMany({ where: { employeeId, date: { gte: start, lte: end } } }),
      prisma.vehicleSale.count({ where: { employeeId, saleDate: { gte: start, lte: end } } }),
      prisma.incentive.findUnique({ where: { employeeId_month_year: { employeeId, month, year } } }),
      prisma.monthlyMiscellaneous.findUnique({ where: { employeeId_month_year: { employeeId, month, year } } }),
    ]);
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
    const { perDayRate, deduction, netPay: salaryNetPay } = calcSalary(
      monthlySalary,
      daysInMonth,
      presentDays,
      offDays
    );
    const incentiveRate = incentive ? Number(incentive.ratePerVehicle) : 0;
    const incentiveAmount = incentive ? Number(incentive.amount) : 0;
    const fuelAmount = misc ? Number(misc.fuelAmount) : 0;
    const netPay = round2(salaryNetPay + incentiveAmount + fuelAmount);

    const slip = await prisma.salarySlip.upsert({
      where: { employeeId_month_year: { employeeId, month, year } },
      update: {
        daysInMonth, perDayRate, presentDays, absentDays, offDays,
        gross: monthlySalary, deduction,
        vehiclesSold, incentiveRate, incentiveAmount, fuelAmount,
        netPay, generatedAt: new Date(),
      },
      create: {
        employeeId, month, year, daysInMonth, perDayRate, presentDays, absentDays, offDays,
        gross: monthlySalary, deduction,
        vehiclesSold, incentiveRate, incentiveAmount, fuelAmount,
        netPay,
      },
    });

    return NextResponse.json({ ok: true, slip });
  } catch (err) {
    console.error("Salary generate error", err);
    return NextResponse.json({ error: "Failed to generate salary slip." }, { status: 500 });
  }
}