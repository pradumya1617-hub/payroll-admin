import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, isSunday, toISODate, toLocalISODate, monthName } from "@/lib/utils";
import { DashboardClient } from "./dashboard-client";

export const dynamic = "force-dynamic";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function isValidISODate(value?: string): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function dateFromMonthParam(value?: string) {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return null;
  const candidate = `${value}-01`;
  return isValidISODate(candidate) ? candidate : null;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; month?: string }>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const now = new Date();
  const todayISO = toLocalISODate(now);

  // Prefer the date picker value. Keep month links working by selecting the 1st.
  const selectedDateISO = isValidISODate(params.date)
    ? params.date
    : dateFromMonthParam(params.month) || todayISO;

  const [year, month, selectedDay] = selectedDateISO.split("-").map(Number);
  const selectedDateObj = new Date(`${selectedDateISO}T00:00:00.000Z`);
  const isSelectedDateToday = selectedDateISO === todayISO;
  const selectedDateIsSunday = selectedDateObj.getUTCDay() === 0;

  const daysInMonth = getDaysInMonth(year, month);
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month - 1, daysInMonth));

  // Salary slips are usually completed for the month that just ended.
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth() + 1;
  const previousMonthLabel = `${monthName(prevMonth)} ${prevYear}`;

  const employees = await prisma.employee.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true, designation: true, department: true },
  });

  const [monthAttendance, slips, previousMonthSlips, recentSlips, salesCount, monthlyTarget] = await Promise.all([
    prisma.attendance.findMany({
      where: { date: { gte: monthStart, lte: monthEnd } },
      select: { employeeId: true, date: true, status: true },
    }),
    prisma.salarySlip.findMany({
      where: { month, year },
      select: { id: true, employeeId: true },
    }),
    prisma.salarySlip.findMany({
      where: { month: prevMonth, year: prevYear },
      select: { id: true, employeeId: true },
    }),
    prisma.salarySlip.findMany({
      where: { month, year },
      include: { employee: { select: { name: true, code: true } } },
      orderBy: { generatedAt: "desc" },
      take: 8,
    }),
    prisma.vehicleSale.count({
      where: { saleDate: { gte: monthStart, lte: monthEnd } },
    }),
    prisma.monthlyTarget.findUnique({
      where: { month_year: { month, year } },
      select: { targetVehicles: true },
    }),
  ]);

  const attendanceByEmp = new Map<string, Map<string, string>>();
  for (const a of monthAttendance) {
    const key = toISODate(new Date(a.date));
    if (!attendanceByEmp.has(a.employeeId)) attendanceByEmp.set(a.employeeId, new Map());
    attendanceByEmp.get(a.employeeId)!.set(key, a.status);
  }

  const roster = employees.map((e) => {
    const recordStatus = attendanceByEmp.get(e.id)?.get(selectedDateISO);
    let status: "PRESENT" | "ABSENT" | "OFF" | "UNMARKED" = "UNMARKED";
    if (selectedDateIsSunday) status = "OFF";
    else if (recordStatus === "PRESENT" || recordStatus === "ABSENT" || recordStatus === "OFF") status = recordStatus;
    else if (recordStatus === "HOLIDAY") status = "OFF";

    return {
      id: e.id,
      code: e.code,
      name: e.name,
      designation: e.designation,
      department: e.department,
      status,
    };
  });

  const presentSelected = roster.filter((r) => r.status === "PRESENT").length;
  const absentSelected = roster.filter((r) => r.status === "ABSENT").length;
  const notMarkedSelected = !selectedDateIsSunday
    ? roster.filter((r) => r.status === "UNMARKED").length
    : 0;

  const slipsGenerated = slips.length;
  const slipsTotal = employees.length;
  const previousMonthSlipsGenerated = previousMonthSlips.length;
  const pendingPreviousMonthSlips = Math.max(0, slipsTotal - previousMonthSlipsGenerated);

  // Unmarked working days in the selected month, up to the selected date.
  let unmarkedMonthTotal = 0;
  const selectedMonthIsPastOrCurrent =
    year < now.getFullYear() ||
    (year === now.getFullYear() && month <= now.getMonth() + 1);
  const limitDay = selectedMonthIsPastOrCurrent ? Math.min(selectedDay, daysInMonth) : 0;
  for (const e of employees) {
    const empMap = attendanceByEmp.get(e.id) || new Map();
    for (let d = 1; d <= limitDay; d++) {
      if (isSunday(year, month, d)) continue;
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      if (!empMap.has(iso)) unmarkedMonthTotal++;
    }
  }

  return (
    <DashboardClient
      greeting={getGreeting()}
      adminName={session?.name?.split(" ")[0] || "Admin"}
      todayISO={todayISO}
      selectedDateISO={selectedDateISO}
      selectedDateLabel={selectedDateObj.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })}
      isSelectedDateToday={isSelectedDateToday}
      selectedDateIsSunday={selectedDateIsSunday}
      year={year}
      month={month}
      monthLabel={`${monthName(month)} ${year}`}
      previousMonthLabel={previousMonthLabel}
      roster={roster}
      stats={{
        presentSelected,
        absentSelected,
        notMarkedSelected,
        slipsGenerated,
        slipsTotal,
        pendingPreviousMonthSlips,
        unmarkedMonthTotal,
      }}
      sales={{
        sold: salesCount,
        target: monthlyTarget?.targetVehicles ?? 0,
      }}
      recentSlips={recentSlips.map((s) => ({
        id: s.id,
        employeeName: s.employee.name,
        employeeCode: s.employee.code,
        month: s.month,
        year: s.year,
        netPay: s.netPay.toString(),
        generatedAt: s.generatedAt.toISOString(),
      }))}
      companyName={process.env.COMPANY_NAME || "Sri R.S. Automobile"}
    />
  );
}
