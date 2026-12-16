"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, ReceiptIndianRupee, Save } from "lucide-react";
import { toast } from "sonner";
import { formatINR } from "@/lib/utils";
import { MonthFilter } from "@/components/month-filter";

type Employee = {
  id: string;
  code: string;
  name: string;
  monthlySalary: string;
  designation: string | null;
  department: string | null;
};

type SalaryRow = {
  employee: Employee;
  month: number;
  year: number;
  monthLabel: string;
  daysInMonth: number;
  perDayRate: number;
  payableDays: number;
  presentDays: number;
  absentDays: number;
  offDays: number;
  gross: number;
  deduction: number;
  salaryNetPay: number;
  vehiclesSold: number;
  incentiveRate: number;
  incentiveAmount: number;
  fuelAmount: number;
  netPay: number;
  slip: { id: string; generatedAt: string } | null;
};

function pad(n: number) { return String(n).padStart(2, "0"); }

export function SalaryClient({
  year,
  month,
  monthLabel,
  employees,
  selectedEmployeeId,
  hasMonthFilter,
}: {
  year: number;
  month: number;
  monthLabel: string;
  employees: Employee[];
  selectedEmployeeId: string;
  hasMonthFilter: boolean;
}) {
  const router = useRouter();
  const [employeeId, setEmployeeId] = useState(selectedEmployeeId);
  const [row, setRow] = useState<SalaryRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingFuel, setSavingFuel] = useState(false);
  const [fuelAmount, setFuelAmount] = useState("");

  useEffect(() => { setEmployeeId(selectedEmployeeId); }, [selectedEmployeeId]);

  useEffect(() => {
    if (!employeeId) { setRow(null); setFuelAmount(""); return; }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/salary?month=${year}-${pad(month)}&employeeId=${encodeURIComponent(employeeId)}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Failed to load");
        const next = data.rows?.[0] || null;
        if (!cancelled) {
          setRow(next);
          setFuelAmount(next ? String(next.fuelAmount ?? 0) : "");
        }
      })
      .catch((e) => { if (!cancelled) { toast.error(e.message || "Failed to load salary preview."); setRow(null); setFuelAmount(""); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [employeeId, year, month]);

  function onEmployeeChange(id: string) {
    setEmployeeId(id);
    router.push(`/salary?month=${year}-${pad(month)}&employeeId=${encodeURIComponent(id)}`);
  }

  async function generateSlip() {
    if (!employeeId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, month, year }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate slip");
      toast.success("Salary slip generated and saved.");
      // refresh preview
      const r = await fetch(`/api/salary?month=${year}-${pad(month)}&employeeId=${encodeURIComponent(employeeId)}`);
      const d = await r.json();
      if (r.ok) {
        const next = d.rows?.[0] || null;
        setRow(next);
        setFuelAmount(next ? String(next.fuelAmount ?? 0) : "");
      }
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "Failed to generate salary slip.");
    } finally {
      setSaving(false);
    }
  }

  async function saveFuel() {
    if (!employeeId) return;
    setSavingFuel(true);
    try {
      const res = await fetch("/api/miscellaneous", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, month, year, fuelAmount: Number(fuelAmount || 0) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save fuel");
      toast.success("Fuel amount saved for this month.");
      const r = await fetch(`/api/salary?month=${year}-${pad(month)}&employeeId=${encodeURIComponent(employeeId)}`);
      const d = await r.json();
      if (r.ok) {
        const next = d.rows?.[0] || null;
        setRow(next);
        setFuelAmount(next ? String(next.fuelAmount ?? 0) : "");
      }
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "Failed to save fuel amount.");
    } finally {
      setSavingFuel(false);
    }
  }

  const selectedEmployee = employees.find((e) => e.id === employeeId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Salary slips</h1>
          <p className="text-sm text-slate-500 mt-1">Calculate monthly salary from attendance and generate a PDF slip.</p>
        </div>
        <MonthFilter
          action="/salary"
          month={hasMonthFilter ? `${year}-${pad(month)}` : ""}
          hasFilter={hasMonthFilter}
          clearHref={`/salary?employeeId=${encodeURIComponent(employeeId)}`}
          extraFields={{ employeeId }}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Select employee</h2>
            {employees.length === 0 ? (
              <p className="text-sm text-slate-500">No active employees found.</p>
            ) : (
              <div className="space-y-3">
                <label className="block">
                  <span className="block text-sm font-medium text-slate-700 mb-1.5">Employee</span>
                  <select
                    value={employeeId}
                    onChange={(e) => onEmployeeChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>{e.name} ({e.code})</option>
                    ))}
                  </select>
                </label>

                {selectedEmployee && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Code</span>
                      <span className="font-medium text-slate-900 font-mono">{selectedEmployee.code}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Designation</span>
                      <span className="font-medium text-slate-900">{selectedEmployee.designation || "—"}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Monthly salary</span>
                      <span className="font-medium text-slate-900">{formatINR(selectedEmployee.monthlySalary)}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Miscellaneous</h2>
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1.5">Fuel amount (₹)</span>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={fuelAmount}
                  onChange={(e) => setFuelAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                  placeholder="0"
                />
                <button
                  onClick={saveFuel}
                  disabled={savingFuel || !employeeId}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {savingFuel ? "Saving..." : "Save"}
                </button>
              </div>
            </label>
            <p className="mt-2 text-xs text-slate-500">Saved per employee per month. Fuel is added to net pay.</p>
          </div>

          <div className="bg-indigo-50 rounded-2xl border border-indigo-100 p-5">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center flex-shrink-0">
                <ReceiptIndianRupee className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-indigo-900">Salary formula</p>
                <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                  Per-day rate = Monthly salary / Days in month.<br />
                  Salary earnings = Per-day rate × (Present + Week-off days).<br />
                  Incentive = Vehicles sold × Rate per vehicle.<br />
                  Net pay = Salary earnings + Incentive + Fuel.<br />
                  Absent/unmarked working days are not paid.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="xl:col-span-2">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Salary slip preview</h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  {selectedEmployee ? `${selectedEmployee.name} · ${monthLabel}` : "Select an employee"}
                </p>
              </div>
              {row?.slip && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-1 text-xs font-medium">
                  Slip saved
                </span>
              )}
            </div>

            {loading ? (
              <div className="p-10 flex items-center justify-center text-slate-500 gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Calculating...
              </div>
            ) : !row ? (
              <div className="p-10 text-center text-sm text-slate-500">Select an employee to preview salary.</div>
            ) : (
              <>
                <div className="p-6 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
                  <Stat label="Days in month" value={String(row.daysInMonth)} />
                  <Stat label="Present" value={String(row.presentDays)} tone="emerald" />
                  <Stat label="Absent" value={String(row.absentDays)} tone="rose" />
                  <Stat label="Week off" value={String(row.offDays)} tone="slate" />
                  <Stat label="Vehicles sold" value={String(row.vehiclesSold)} tone="slate" />
                  <Stat label="Fuel" value={formatINR(row.fuelAmount)} tone="slate" />
                </div>

                <div className="px-6 pb-6">
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="divide-y divide-slate-100">
                      <Row label="Monthly gross salary" value={formatINR(row.gross)} />
                      <Row label={`Per-day rate (₹${row.gross.toLocaleString("en-IN")} / ${row.daysInMonth} days)`} value={formatINR(row.perDayRate)} />
                      <Row label={`Payable days (${row.presentDays} present + ${row.offDays} week off)`} value={`${row.payableDays} day(s)`} />
                      <Row label="Salary earnings (attendance-based)" value={formatINR(row.salaryNetPay)} />
                      <Row label={`Incentive (${row.vehiclesSold} vehicle${row.vehiclesSold === 1 ? "" : "s"} × ${formatINR(row.incentiveRate)})`} value={`+ ${formatINR(row.incentiveAmount)}`} valueClass="text-emerald-700 font-semibold" />
                      <Row label="Fuel (miscellaneous)" value={`+ ${formatINR(row.fuelAmount)}`} valueClass="text-emerald-700 font-semibold" />
                      <Row label="Deduction (absent / unmarked days)" value={`- ${formatINR(row.deduction)}`} valueClass="text-rose-700 font-semibold" />
                    </div>
                    <div className="flex items-center justify-between px-4 py-4 bg-indigo-50 border-t border-indigo-100">
                      <span className="text-sm font-semibold text-indigo-900">Net Pay</span>
                      <span className="text-xl font-bold text-indigo-700">{formatINR(row.netPay)}</span>
                    </div>
                  </div>

                  {row.absentDays === 0 && row.presentDays === 0 && (
                    <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                      No present days marked yet. Under this formula, only present days and week-off days are paid — unmarked working days are not paid.
                    </p>
                  )}
                </div>

                <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center gap-3 justify-between">
                  <p className="text-xs text-slate-500">
                    {row.slip ? `Last generated: ${new Date(row.slip.generatedAt).toLocaleString("en-IN")}` : "Slip not generated yet for this month."}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={generateSlip}
                      disabled={saving || !employeeId}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 shadow-sm shadow-indigo-200"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {row.slip ? "Regenerate & Save" : "Generate & Save Slip"}
                    </button>
                    <a
                      href={row.slip ? `/api/salary/pdf?slipId=${row.slip.id}` : undefined}
                      target="_blank"
                      onClick={(e) => { if (!row.slip) { e.preventDefault(); toast.error("Generate and save the slip first."); } }}
                      className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-sm ${row.slip ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50" : "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"}`}
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </a>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "emerald" | "rose" | "slate" }) {
  const toneCls = tone === "emerald" ? "text-emerald-700" : tone === "rose" ? "text-rose-700" : tone === "slate" ? "text-slate-700" : "text-slate-900";
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${toneCls}`}>{value}</p>
    </div>
  );
}

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
      <span className="text-slate-600">{label}</span>
      <span className={valueClass || "font-medium text-slate-900"}>{value}</span>
    </div>
  );
}