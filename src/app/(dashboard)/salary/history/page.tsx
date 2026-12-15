import { prisma } from "@/lib/prisma";
import { formatINR, monthName } from "@/lib/utils";
import Link from "next/link";
import { Download, ReceiptIndianRupee } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SalaryHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  let hasFilter = false;
  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const [y, m] = params.month.split("-").map(Number);
    if (m >= 1 && m <= 12 && y >= 2000 && y <= 2100) { year = y; month = m; hasFilter = true; }
  }

  const slips = await prisma.salarySlip.findMany({
    where: hasFilter ? { month, year } : undefined,
    include: { employee: { select: { name: true, code: true, department: true } } },
    orderBy: [{ year: "desc" }, { month: "desc" }, { generatedAt: "desc" }],
    take: 200,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Salary slip history</h1>
          <p className="text-sm text-slate-500 mt-1">View and download previously generated salary slips.</p>
        </div>
        <div className="flex items-center gap-2">
          <form className="flex items-center gap-2">
            <input
              type="month"
              name="month"
              defaultValue={hasFilter ? `${year}-${String(month).padStart(2, "0")}` : ""}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
            />
            <button type="submit" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Filter</button>
            {hasFilter && <Link href="/salary/history" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium px-2">Clear</Link>}
          </form>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <p className="text-sm font-medium text-slate-900">{slips.length} slip{slips.length === 1 ? "" : "s"}{hasFilter ? ` for ${monthName(month)} ${year}` : ""}</p>
        </div>
        {slips.length === 0 ? (
          <div className="p-12 text-center">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <ReceiptIndianRupee className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-slate-900">No salary slips found</p>
            <p className="text-sm text-slate-500 mt-1">Generate a salary slip from the Salary Slips page.</p>
            <Link href="/salary" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700">Go to Salary Slips</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wider text-slate-500 bg-slate-50/50">
                  <th className="px-6 py-3 font-medium">Employee</th>
                  <th className="px-6 py-3 font-medium">Period</th>
                  <th className="px-6 py-3 font-medium">Present / Absent</th>
                  <th className="px-6 py-3 font-medium">Gross</th>
                  <th className="px-6 py-3 font-medium">Deduction</th>
                  <th className="px-6 py-3 font-medium">Net Pay</th>
                  <th className="px-6 py-3 font-medium">Generated</th>
                  <th className="px-6 py-3 font-medium text-right">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slips.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">{s.employee.name}</div>
                      <div className="text-xs text-slate-500 font-mono">{s.employee.code}{s.employee.department ? ` · ${s.employee.department}` : ""}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{monthName(s.month)} {s.year}</td>
                    <td className="px-6 py-4 text-slate-700">
                      <span className="text-emerald-700 font-medium">{s.presentDays}P</span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="text-rose-700 font-medium">{s.absentDays}A</span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="text-slate-500">{s.offDays} off</span>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{formatINR(s.gross.toString())}</td>
                    <td className="px-6 py-4 text-rose-700">{formatINR(s.deduction.toString())}</td>
                    <td className="px-6 py-4 font-semibold text-slate-900">{formatINR(s.netPay.toString())}</td>
                    <td className="px-6 py-4 text-slate-500">{new Date(s.generatedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td>
                    <td className="px-6 py-4 text-right">
                      <a
                        href={`/api/salary/pdf?slipId=${s.id}`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </a>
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