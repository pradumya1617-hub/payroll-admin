import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { employeeId, month, year, fuelAmount } = body as {
      employeeId: string;
      month: number;
      year: number;
      fuelAmount: number | string;
    };

    if (!employeeId || !month || !year || month < 1 || month > 12 || year < 2000 || year > 2100) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const amount = Number(fuelAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ error: "Fuel amount must be a valid number." }, { status: 400 });
    }

    const record = await prisma.monthlyMiscellaneous.upsert({
      where: { employeeId_month_year: { employeeId, month, year } },
      update: { fuelAmount: amount },
      create: { employeeId, month, year, fuelAmount: amount },
    });

    return NextResponse.json({ ok: true, record: { ...record, fuelAmount: record.fuelAmount.toString() } });
  } catch (err) {
    console.error("Misc save error", err);
    return NextResponse.json({ error: "Failed to save fuel amount." }, { status: 500 });
  }
}
