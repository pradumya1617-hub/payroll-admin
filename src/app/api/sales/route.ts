import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, toISODate } from "@/lib/utils";

function parseMonthParam(monthParam: string | null) {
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
  const { year, month } = parseMonthParam(searchParams.get("month"));
  const employeeId = searchParams.get("employeeId") || undefined;
  const daysInMonth = getDaysInMonth(year, month);
  const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`);
  const end = new Date(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}T00:00:00.000Z`);

  const [employees, sales, target] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIVE", ...(employeeId ? { id: employeeId } : {}) },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, department: true, designation: true },
    }),
    prisma.vehicleSale.findMany({
      where: { saleDate: { gte: start, lte: end }, ...(employeeId ? { employeeId } : {}) },
      include: { employee: { select: { id: true, code: true, name: true } } },
      orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.monthlyTarget.findUnique({ where: { month_year: { month, year } } }),
  ]);

  const counts = new Map<string, number>();
  for (const sale of sales) counts.set(sale.employeeId, (counts.get(sale.employeeId) || 0) + 1);

  return NextResponse.json({
    month,
    year,
    target: target?.targetVehicles ?? 0,
    totalSales: sales.length,
    sales: sales.map((s) => ({
      id: s.id,
      employeeId: s.employeeId,
      employeeName: s.employee.name,
      employeeCode: s.employee.code,
      saleDate: toISODate(new Date(s.saleDate)),
      vehicleModel: s.vehicleModel,
      registrationNo: s.registrationNo,
      customerName: s.customerName,
      saleAmount: s.saleAmount ? s.saleAmount.toString() : null,
    })),
    summary: employees.map((e) => ({
      ...e,
      vehiclesSold: counts.get(e.id) || 0,
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { employeeId, saleDate, vehicleModel, registrationNo, customerName, saleAmount } = body as {
      employeeId: string;
      saleDate: string;
      vehicleModel?: string;
      registrationNo?: string;
      customerName?: string;
      saleAmount?: string | number;
    };

    if (!employeeId || !saleDate) {
      return NextResponse.json({ error: "Employee and sale date are required." }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDate)) {
      return NextResponse.json({ error: "Invalid sale date." }, { status: 400 });
    }

    const today = toISODate(new Date());
    if (saleDate > today) {
      return NextResponse.json({ error: "Sale date cannot be in the future." }, { status: 400 });
    }

    const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true } });
    if (!employee) return NextResponse.json({ error: "Employee not found." }, { status: 404 });

    const amount = saleAmount === "" || saleAmount === null || saleAmount === undefined ? null : Number(saleAmount);
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
      return NextResponse.json({ error: "Sale amount must be a valid number." }, { status: 400 });
    }

    const sale = await prisma.vehicleSale.create({
      data: {
        employeeId,
        saleDate: new Date(`${saleDate}T00:00:00.000Z`),
        vehicleModel: vehicleModel?.trim() || null,
        registrationNo: registrationNo?.trim() || null,
        customerName: customerName?.trim() || null,
        saleAmount: amount,
      },
    });

    return NextResponse.json({ ok: true, sale });
  } catch (err) {
    console.error("Sale create error", err);
    return NextResponse.json({ error: "Failed to save vehicle sale." }, { status: 500 });
  }
}
