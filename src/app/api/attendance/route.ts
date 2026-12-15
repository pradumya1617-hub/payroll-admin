import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, toISODate } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const monthParam = searchParams.get("month"); // YYYY-MM
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split("-").map(Number);
    if (m >= 1 && m <= 12) { year = y; month = m; }
  }

  const daysInMonth = getDaysInMonth(year, month);
  const start = new Date(`${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`);
  const end = new Date(`${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}T00:00:00.000Z`);

  const [employees, records] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, department: true, designation: true },
    }),
    prisma.attendance.findMany({
      where: { date: { gte: start, lte: end } },
      select: { employeeId: true, date: true, status: true, note: true },
    }),
  ]);

  return NextResponse.json({ year, month, daysInMonth, employees, records: records.map(r => ({ ...r, date: toISODate(new Date(r.date)) })) });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();

    const { employeeId, date, status, note } = body as { employeeId: string; date: string; status: string; note?: string };
    if (!employeeId || !date || !status) {
      return NextResponse.json({ error: "employeeId, date, and status are required." }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Invalid date format." }, { status: 400 });
    }

    const dateObj = new Date(date + "T00:00:00.000Z");
    const dayOfWeek = dateObj.getUTCDay();
    // Sunday is off
    if (dayOfWeek === 0 && status !== "OFF") {
      // force OFF on Sunday
      // but allow saving OFF
    }

    if (status === "UNMARKED") {
      await prisma.attendance.deleteMany({ where: { employeeId, date: dateObj } });
      return NextResponse.json({ ok: true, deleted: true });
    }

    const allowed = ["PRESENT", "ABSENT", "OFF", "HOLIDAY"];
    if (!allowed.includes(status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    // Enforce Sunday as OFF
    const finalStatus = dayOfWeek === 0 ? "OFF" : status;

    const record = await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId, date: dateObj } },
      update: { status: finalStatus as any, note: note ?? null },
      create: { employeeId, date: dateObj, status: finalStatus as any, note: note ?? null },
    });

    return NextResponse.json({ ok: true, record: { ...record, date } });
  } catch (err) {
    console.error("Attendance POST error", err);
    return NextResponse.json({ error: "Failed to save attendance." }, { status: 500 });
  }
}