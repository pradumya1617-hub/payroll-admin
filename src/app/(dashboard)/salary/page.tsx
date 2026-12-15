import { prisma } from "@/lib/prisma";
import { monthName } from "@/lib/utils";
import { SalaryClient } from "./salary-client";

export const dynamic = "force-dynamic";

export default async function SalaryPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; employeeId?: string }>;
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

  const employees = await prisma.employee.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true, monthlySalary: true, designation: true, department: true },
  });

  const selectedEmployeeId = params.employeeId && employees.some(e => e.id === params.employeeId)
    ? params.employeeId
    : (employees[0]?.id || "");

  return (
    <SalaryClient
      year={year}
      month={month}
      monthLabel={`${monthName(month)} ${year}`}
      employees={employees.map(e => ({ ...e, monthlySalary: e.monthlySalary.toString() }))}
      selectedEmployeeId={selectedEmployeeId}
      hasMonthFilter={hasMonthFilter}
    />
  );
}