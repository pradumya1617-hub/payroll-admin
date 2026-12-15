import { prisma } from "@/lib/prisma";
import { getDaysInMonth, toISODate } from "@/lib/utils";
import { AttendanceClient } from "./attendance-client";

export const dynamic = "force-dynamic";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  let hasMonthFilter = false;
  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const [y, m] = params.month.split("-").map(Number);
    if (m >= 1 && m <= 12 && y >= 2000 && y <= 2100) { year = y; month = m; hasMonthFilter = true; }
  }

  const daysInMonth = getDaysInMonth(year, month);
  const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`);
  const end = new Date(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}T00:00:00.000Z`);

  const [employees, records] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, department: true },
    }),
    prisma.attendance.findMany({
      where: { date: { gte: start, lte: end } },
      select: { employeeId: true, date: true, status: true },
    }),
  ]);

  const recordMap: Record<string, string> = {};
  for (const r of records) {
    recordMap[`${r.employeeId}|${toISODate(new Date(r.date))}`] = r.status;
  }

  return (
    <AttendanceClient
      year={year}
      month={month}
      daysInMonth={daysInMonth}
      employees={employees}
      initialRecords={recordMap}
      hasMonthFilter={hasMonthFilter}
    />
  );
}