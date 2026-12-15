import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const employeeSchema = z.object({
  code: z.string().trim().min(1, "Employee code is required").max(30),
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  designation: z.string().trim().max(100).optional().or(z.literal("")),
  department: z.string().trim().max(100).optional().or(z.literal("")),
  joiningDate: z.string().min(1, "Joining date is required"),
  monthlySalary: z.coerce.number().positive("Monthly salary must be greater than 0"),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional().default("ACTIVE"),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const employee = await prisma.employee.findUnique({ where: { id } });
  if (!employee) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ employee });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    const body = await req.json();
    const parsed = employeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const data = parsed.data;
    const conflict = await prisma.employee.findFirst({ where: { code: data.code, NOT: { id } } });
    if (conflict) return NextResponse.json({ error: "Employee code already exists." }, { status: 409 });
    const employee = await prisma.employee.update({
      where: { id },
      data: {
        code: data.code,
        name: data.name,
        email: data.email || null,
        phone: data.phone || null,
        designation: data.designation || null,
        department: data.department || null,
        joiningDate: new Date(data.joiningDate),
        monthlySalary: data.monthlySalary,
        status: data.status,
      },
    });
    return NextResponse.json({ employee });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to update employee." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    await prisma.employee.update({ where: { id }, data: { status: "INACTIVE" } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to deactivate employee." }, { status: 500 });
  }
}