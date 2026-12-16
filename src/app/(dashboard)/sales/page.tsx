import { prisma } from "@/lib/prisma";
import { getDaysInMonth, monthName, toISODate, toLocalISODate } from "@/lib/utils";
import { SalesClient } from "./sales-client";

export const dynamic = "force-dynamic";

export default async function SalesPage({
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
    if (m >= 1 && m <= 12 && y >= 2000 && y <= 2100) {
      year = y;
      month = m;
      hasMonthFilter = true;
    }
  }

  const daysInMonth = getDaysInMonth(year, month);
  const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`);
  const end = new Date(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}T00:00:00.000Z`);

  const [employees, sales, target, incentives] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, department: true, designation: true },
    }),
    prisma.vehicleSale.findMany({
      where: { saleDate: { gte: start, lte: end } },
      include: { employee: { select: { id: true, code: true, name: true } } },
      orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.monthlyTarget.findUnique({ where: { month_year: { month, year } } }),
    prisma.incentive.findMany({ where: { month, year }, select: { employeeId: true, amount: true } }),
  ]);

  const countMap = new Map<string, number>();
  for (const sale of sales) countMap.set(sale.employeeId, (countMap.get(sale.employeeId) || 0) + 1);
  const incentiveMap = new Map(incentives.map((i) => [i.employeeId, Number(i.amount)]));

  return (
    <SalesClient
      year={year}
      month={month}
      monthLabel={`${monthName(month)} ${year}`}
      hasMonthFilter={hasMonthFilter}
      todayISO={toLocalISODate(now)}
      target={target?.targetVehicles ?? 0}
      employees={employees}
      sales={sales.map((s) => ({
        id: s.id,
        employeeId: s.employeeId,
        employeeName: s.employee.name,
        employeeCode: s.employee.code,
        saleDate: toISODate(new Date(s.saleDate)),
        vehicleModel: s.vehicleModel,
        registrationNo: s.registrationNo,
        customerName: s.customerName,
        saleAmount: s.saleAmount ? s.saleAmount.toString() : null,
      }))}
      summary={employees.map((e) => ({
        ...e,
        vehiclesSold: countMap.get(e.id) || 0,
        incentiveAmount: incentiveMap.get(e.id) || 0,
      }))}
    />
  );
}
