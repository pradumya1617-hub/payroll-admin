import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { EmployeeForm } from "../../employee-form";

export const dynamic = "force-dynamic";

export default async function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const employee = await prisma.employee.findUnique({ where: { id } });
  if (!employee) notFound();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-sm text-slate-500 mb-1">Employees / {employee.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Edit employee</h1>
        <p className="text-sm text-slate-500 mt-1">Update employee details and salary information.</p>
      </div>
      <EmployeeForm
        mode="edit"
        employeeId={employee.id}
        initialValues={{
          code: employee.code,
          name: employee.name,
          email: employee.email || "",
          phone: employee.phone || "",
          designation: employee.designation || "",
          department: employee.department || "",
          joiningDate: new Date(employee.joiningDate).toISOString().slice(0, 10),
          monthlySalary: employee.monthlySalary.toString(),
          status: employee.status,
        }}
      />
    </div>
  );
}