import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, isSunday, toISODate, monthName, formatINR } from "@/lib/utils";
import { DashboardClient } from "./dashboard-client";

export const dynamic = "force-dynamic";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const now = new Date();
  const monthParam = params.month;
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split("-").map(Number);
    if (m >= 1 && m <= 12 && y >= 2000 && y <= 2100) {
      year = y;
      month = m;
    }
  }

  const today = new Date();
  const todayISO = toISODate(today);
  const isTodayInSelectedMonth = today.getFullYear() === year && today.getMonth() + 1 === month;
  const todayDay = today.getDate();
  const todayIsSunday = today.getDay() === 0;

  const daysInMonth = getDaysInMonth(year, month);
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month - 1, daysInMonth));

  const employees = await prisma.employee.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true, designation: true, department: true, monthlySalary: true },
  });

  const [todayRecords, monthAttendance, slips] = await Promise.all([
    isTodayInSelectedMonth
      ? prisma.attendance.findMany({ where: { date: new Date(todayISO) } })
      : Promise.resolve([]),
    prisma.attendance.findMany({
      where: { date: { gte: monthStart, lte: monthEnd } },
      select: { employeeId: true, date: true, status: true },
    }),
    prisma.salarySlip.findMany({
      where: { month, year },
      select: { id: true, employeeId: true },
    }),
  ]);

  const todayMap = new Map(todayRecords.map((a) => [a.employeeId, a.status]));

  const roster = employees.map((e) => {
    let status: "PRESENT" | "ABSENT" | "OFF" | "UNMARKED" = "UNMARKED";
    if (isTodayInSelectedMonth) {
      if (todayIsSunday) status = "OFF";
      else status = (todayMap.get(e.id) as any) || "UNMARKED";
    } else {
      status = "UNMARKED";
    }
    return {
      id: e.id,
      code: e.code,
      name: e.name,
      designation: e.designation,
      department: e.department,
      status,
    };
  });

  const presentToday = roster.filter((r) => r.status === "PRESENT").length;
  const absentToday = roster.filter((r) => r.status === "ABSENT").length;
  const notMarkedToday = isTodayInSelectedMonth && !todayIsSunday
    ? roster.filter((r) => r.status === "UNMARKED").length
    : 0;

  const slipsGenerated = slips.length;
  const slipsTotal = employees.length;

  // Monthly unmarked count (excluding Sundays)
  let unmarkedMonthTotal = 0;
  const attendanceByEmp = new Map<string, Map<string, string>>();
  for (const a of monthAttendance) {
    const key = toISODate(new Date(a.date));
    if (!attendanceByEmp.has(a.employeeId)) attendanceByEmp.set(a.employeeId, new Map());
    attendanceByEmp.get(a.employeeId)!.set(key, a.status);
  }
  const pastOrTodayLimit = isTodayInSelectedMonth ? todayDay : (year < today.getFullYear() || (year === today.getFullYear() && month < today.getMonth() + 1) ? daysInMonth : 0);
  for (const e of employees) {
    const empMap = attendanceByEmp.get(e.id) || new Map();
    for (let d = 1; d <= pastOrTodayLimit; d++) {
      if (isSunday(year, month, d)) continue;
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      if (!empMap.has(iso)) unmarkedMonthTotal++;
    }
  }

  const recentSlips = await prisma.salarySlip.findMany({
    where: { month, year },
    include: { employee: { select: { name: true, code: true } } },
    orderBy: { generatedAt: "desc" },
    take: 8,
  });

  return (
    <DashboardClient
      greeting={getGreeting()}
      adminName={session?.name?.split(" ")[0] || "Admin"}
      todayISO={todayISO}
      todayLabel={today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      isTodayInSelectedMonth={isTodayInSelectedMonth}
      todayIsSunday={todayIsSunday}
      year={year}
      month={month}
      monthLabel={`${monthName(month)} ${year}`}
      roster={roster}
      stats={{ presentToday, absentToday, notMarkedToday, slipsGenerated, slipsTotal, unmarkedMonthTotal }}
      recentSlips={recentSlips.map((s) => ({
        id: s.id,
        employeeName: s.employee.name,
        employeeCode: s.employee.code,
        month: s.month,
        year: s.year,
        netPay: s.netPay.toString(),
        generatedAt: s.generatedAt.toISOString(),
      }))}
      companyName={process.env.COMPANY_NAME || "My Company"}
    />
  );
}
