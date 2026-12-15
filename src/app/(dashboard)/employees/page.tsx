import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Plus, Pencil, Users } from "lucide-react";
import { formatINR, formatDate } from "@/lib/utils";
import { EmployeeStatusToggle } from "./status-toggle";

export const dynamic = "force-dynamic";

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q || "").trim();

  const employees = await prisma.employee.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { code: { contains: query, mode: "insensitive" } },
            { department: { contains: query, mode: "insensitive" } },
            { designation: { contains: query, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: [{ status: "asc" }, { name: "asc" }],
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Employees</h1>
          <p className="text-sm text-slate-500 mt-1">Manage your team members and their salary details.</p>
        </div>
        <Link
          href="/employees/new"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-200"
        >
          <Plus className="h-4 w-4" />
          Add employee
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div>
            <p className="text-sm font-medium text-slate-900">{employees.length} employee{employees.length === 1 ? "" : "s"}</p>
            <p className="text-xs text-slate-500">Total records{query ? ` matching "${query}"` : ""}</p>
          </div>
          <form className="w-full sm:w-72">
            <input
              name="q"
              defaultValue={query}
              placeholder="Search name, code, dept..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
            />
          </form>
        </div>

        {employees.length === 0 ? (
          <div className="p-12 text-center">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Users className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-slate-900">{query ? "No employees found" : "No employees yet"}</p>
            <p className="text-sm text-slate-500 mt-1">
              {query ? "Try a different search term." : "Add your first employee to start tracking attendance and salaries."}
            </p>
            {!query && (
              <Link href="/employees/new" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700">
                <Plus className="h-4 w-4" /> Add employee
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wider text-slate-500 bg-slate-50/50">
                  <th className="px-6 py-3 font-medium">Employee</th>
                  <th className="px-6 py-3 font-medium">Department</th>
                  <th className="px-6 py-3 font-medium">Joining Date</th>
                  <th className="px-6 py-3 font-medium">Monthly Salary</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-xs font-semibold flex-shrink-0">
                          {emp.name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                        </div>
                        <div>
                          <div className="font-medium text-slate-900">{emp.name}</div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono">{emp.code}</span>
                            {emp.designation ? <span> · {emp.designation}</span> : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{emp.department || "—"}</td>
                    <td className="px-6 py-4 text-slate-700">{formatDate(emp.joiningDate)}</td>
                    <td className="px-6 py-4 font-medium text-slate-900">{formatINR(emp.monthlySalary.toString())}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${emp.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {emp.status === "ACTIVE" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/employees/${emp.id}/edit`}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Link>
                        <EmployeeStatusToggle id={emp.id} name={emp.name} status={emp.status} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}