import { prisma } from "@/lib/prisma";
import { getDaysInMonth, monthName } from "@/lib/utils";
import { IncentivesClient } from "./incentives-client";

export const dynamic = "force-dynamic";

export default async function IncentivesPage({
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

  const [employees, sales, incentives] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, department: true, designation: true },
    }),
    prisma.vehicleSale.groupBy({
      by: ["employeeId"],
      where: { saleDate: { gte: start, lte: end } },
      _count: { _all: true },
    }),
    prisma.incentive.findMany({ where: { month, year } }),
  ]);

  const salesMap = new Map(sales.map((s) => [s.employeeId, s._count._all]));
  const incentiveMap = new Map(incentives.map((i) => [i.employeeId, i]));

  return (
    <IncentivesClient
      year={year}
      month={month}
      monthLabel={`${monthName(month)} ${year}`}
      hasMonthFilter={hasMonthFilter}
      rows={employees.map((e) => {
        const saved = incentiveMap.get(e.id);
        return {
          employee: e,
          vehiclesSold: salesMap.get(e.id) || 0,
          ratePerVehicle: saved ? saved.ratePerVehicle.toString() : "",
          amount: saved ? Number(saved.amount) : 0,
          saved: !!saved,
        };
      })}
    />
  );
}
