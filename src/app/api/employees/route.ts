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

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const employees = await prisma.employee.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ employees });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const parsed = employeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const data = parsed.data;
    const existing = await prisma.employee.findUnique({ where: { code: data.code } });
    if (existing) return NextResponse.json({ error: "Employee code already exists." }, { status: 409 });

    const employee = await prisma.employee.create({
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
    return NextResponse.json({ employee }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to create employee." }, { status: 500 });
  }
}
