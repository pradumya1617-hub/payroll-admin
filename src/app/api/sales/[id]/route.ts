import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await params;
    await prisma.vehicleSale.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Sale delete error", err);
    return NextResponse.json({ error: "Failed to delete sale." }, { status: 500 });
  }
}
