import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { month, year, targetVehicles } = body as { month: number; year: number; targetVehicles: number };
    if (!month || !year || month < 1 || month > 12 || year < 2000 || year > 2100) {
      return NextResponse.json({ error: "Invalid month/year." }, { status: 400 });
    }
    const target = Math.max(0, Math.floor(Number(targetVehicles)));
    if (!Number.isFinite(target)) {
      return NextResponse.json({ error: "Target must be a valid number." }, { status: 400 });
    }

    const record = await prisma.monthlyTarget.upsert({
      where: { month_year: { month, year } },
      update: { targetVehicles: target },
      create: { month, year, targetVehicles: target },
    });

    return NextResponse.json({ ok: true, target: record.targetVehicles });
  } catch (err) {
    console.error("Target save error", err);
    return NextResponse.json({ error: "Failed to save target." }, { status: 500 });
  }
}
