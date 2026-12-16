import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, monthName } from "@/lib/utils";

function parseMonth(monthParam: string | null) {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split("-").map(Number);
    if (m >= 1 && m <= 12 && y >= 2000 && y <= 2100) {
      year = y;
      month = m;
    }
  }
  return { year, month };
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const { year, month } = parseMonth(searchParams.get("month"));
  const employeeId = searchParams.get("employeeId") || undefined;

  const daysInMonth = getDaysInMonth(year, month);
  const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`);
  const end = new Date(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}T00:00:00.000Z`);

  const [employees, sales, incentives] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIVE", ...(employeeId ? { id: employeeId } : {}) },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, department: true, designation: true },
    }),
    prisma.vehicleSale.findMany({
      where: { saleDate: { gte: start, lte: end }, ...(employeeId ? { employeeId } : {}) },
      select: { employeeId: true },
    }),
    prisma.incentive.findMany({
      where: { month, year, ...(employeeId ? { employeeId } : {}) },
    }),
  ]);

  const countMap = new Map<string, number>();
  for (const s of sales) countMap.set(s.employeeId, (countMap.get(s.employeeId) || 0) + 1);
  const incentiveMap = new Map(incentives.map((i) => [i.employeeId, i]));

  const rows = employees.map((e) => {
    const vehiclesSold = countMap.get(e.id) || 0;
    const saved = incentiveMap.get(e.id);
    const rate = saved ? Number(saved.ratePerVehicle) : 0;
    const amount = saved ? Number(saved.amount) : 0;
    return {
      employee: e,
      vehiclesSold,
      ratePerVehicle: rate,
      amount,
      saved: !!saved,
    };
  });

  return NextResponse.json({
    month,
    year,
    monthLabel: `${monthName(month)} ${year}`,
    rows,
    totalVehicles: rows.reduce((a, r) => a + r.vehiclesSold, 0),
    totalAmount: rows.reduce((a, r) => a + r.amount, 0),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { month, year, items } = body as {
      month: number;
      year: number;
      items: Array<{ employeeId: string; ratePerVehicle: number | string }>;
    };

    if (!month || !year || month < 1 || month > 12 || year < 2000 || year > 2100) {
      return NextResponse.json({ error: "Invalid month/year." }, { status: 400 });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "No incentive rows provided." }, { status: 400 });
    }

    const daysInMonth = getDaysInMonth(year, month);
    const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`);
    const end = new Date(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}T00:00:00.000Z`);

    const sales = await prisma.vehicleSale.groupBy({
      by: ["employeeId"],
      where: { saleDate: { gte: start, lte: end } },
      _count: { _all: true },
    });
    const countMap = new Map(sales.map((s) => [s.employeeId, s._count._all]));

    const results = [];
    for (const item of items) {
      const rate = Number(item.ratePerVehicle);
      if (!item.employeeId || !Number.isFinite(rate) || rate < 0) {
        return NextResponse.json({ error: "Each row must have a valid rate." }, { status: 400 });
      }
      const vehiclesSold = countMap.get(item.employeeId) || 0;
      const amount = Math.round((vehiclesSold * rate + Number.EPSILON) * 100) / 100;
      const record = await prisma.incentive.upsert({
        where: { employeeId_month_year: { employeeId: item.employeeId, month, year } },
        update: { vehiclesSold, ratePerVehicle: rate, amount },
        create: { employeeId: item.employeeId, month, year, vehiclesSold, ratePerVehicle: rate, amount },
      });
      results.push(record);
    }

    return NextResponse.json({ ok: true, count: results.length });
  } catch (err) {
    console.error("Incentive save error", err);
    return NextResponse.json({ error: "Failed to save incentives." }, { status: 500 });
  }
}
