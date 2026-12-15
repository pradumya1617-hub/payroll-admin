import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getDaysInMonth, isSunday, toISODate } from "@/lib/utils";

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

    // Bulk mark
    if (body.action === "bulk") {
      const { month: monthStr, status, employeeIds } = body as { month: string; status: "PRESENT" | "ABSENT"; employeeIds?: string[] };
      if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) {
        return NextResponse.json({ error: "Invalid month" }, { status: 400 });
      }
      if (status !== "PRESENT" && status !== "ABSENT") {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      const [y, m] = monthStr.split("-").map(Number);
      const dim = getDaysInMonth(y, m);
      const today = new Date();
      const todayISO = toISODate(today);

      const employees = await prisma.employee.findMany({
        where: { status: "ACTIVE", ...(employeeIds?.length ? { id: { in: employeeIds } } : {}) },
        select: { id: true },
      });

      const ops = [];
      for (const emp of employees) {
        for (let d = 1; d <= dim; d++) {
          if (isSunday(y, m, d)) continue;
          const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          // only mark up to today when current/future month? allow all days in month for admin flexibility except maybe future - but keep simple
          // We'll allow marking any day in the month (admin may backfill).
          const date = new Date(iso + "T00:00:00.000Z");
          ops.push(
            prisma.attendance.upsert({
              where: { employeeId_date: { employeeId: emp.id, date } },
              update: { status },
              create: { employeeId: emp.id, date, status },
            })
          );
        }
      }
      // Execute in chunks to avoid overwhelming the connection
      const chunkSize = 100;
      for (let i = 0; i < ops.length; i += chunkSize) {
        await Promise.all(ops.slice(i, i + chunkSize));
      }
      return NextResponse.json({ ok: true, count: ops.length });
    }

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