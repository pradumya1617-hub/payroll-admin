"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Car, Plus, Target, Trash2, Trophy, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { MonthFilter } from "@/components/month-filter";
import { formatINR } from "@/lib/utils";

type Employee = { id: string; code: string; name: string; department: string | null; designation: string | null };
type Sale = {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  saleDate: string;
  vehicleModel: string | null;
  registrationNo: string | null;
  customerName: string | null;
  saleAmount: string | null;
};
type SummaryRow = Employee & { vehiclesSold: number; incentiveAmount: number };

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function SalesClient(props: {
  year: number;
  month: number;
  monthLabel: string;
  hasMonthFilter: boolean;
  todayISO: string;
  target: number;
  employees: Employee[];
  sales: Sale[];
  summary: SummaryRow[];
}) {
  const router = useRouter();
  const [target, setTarget] = useState(String(props.target || ""));
  const [savingTarget, setSavingTarget] = useState(false);
  const [savingSale, setSavingSale] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    employeeId: props.employees[0]?.id || "",
    saleDate: props.todayISO,
    vehicleModel: "",
    registrationNo: "",
    customerName: "",
    saleAmount: "",
  });

  const totalSales = props.sales.length;
  const targetNum = Math.max(0, Number(target) || props.target || 0);
  const achievement = targetNum > 0 ? Math.round((totalSales / targetNum) * 100) : 0;
  const totalIncentive = useMemo(() => props.summary.reduce((a, r) => a + r.incentiveAmount, 0), [props.summary]);
  const monthValue = props.hasMonthFilter ? `${props.year}-${pad(props.month)}` : "";

  async function saveTarget() {
    setSavingTarget(true);
    try {
      const res = await fetch("/api/sales/target", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: props.month, year: props.year, targetVehicles: Number(target || 0) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save target");
      toast.success("Monthly sales target saved.");
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "Failed to save target.");
    } finally {
      setSavingTarget(false);
    }
  }

  async function addSale(e: React.FormEvent) {
    e.preventDefault();
    if (!form.employeeId) return toast.error("Select an employee.");
    setSavingSale(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add sale");
      toast.success("Vehicle sale added.");
      setForm((f) => ({ ...f, vehicleModel: "", registrationNo: "", customerName: "", saleAmount: "" }));
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "Failed to add sale.");
    } finally {
      setSavingSale(false);
    }
  }

  async function deleteSale(id: string) {
    if (!confirm("Delete this sale entry?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/sales/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      toast.success("Sale entry deleted.");
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "Failed to delete sale.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sales</h1>
          <p className="text-sm text-slate-500 mt-1">Track monthly vehicle sales, targets, and employee-wise performance.</p>
        </div>
        <MonthFilter action="/sales" month={monthValue} hasFilter={props.hasMonthFilter} clearHref="/sales" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Kpi title="Vehicles sold" value={String(totalSales)} sub={props.monthLabel} icon={<Car className="h-5 w-5" />} tone="indigo" />
        <Kpi title="Monthly target" value={String(targetNum || 0)} sub={targetNum ? "Company target" : "Target not set"} icon={<Target className="h-5 w-5" />} tone="amber" />
        <Kpi title="Achievement" value={targetNum ? `${achievement}%` : "—"} sub={targetNum ? `${totalSales} of ${targetNum} vehicles` : "Set a target"} icon={<TrendingUp className="h-5 w-5" />} tone="emerald" />
        <Kpi title="Incentive payout" value={formatINR(totalIncentive)} sub="Saved incentives" icon={<Trophy className="h-5 w-5" />} tone="rose" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Monthly target</h2>
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1.5">Target vehicles for {props.monthLabel}</span>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                  placeholder="e.g. 25"
                />
                <button onClick={saveTarget} disabled={savingTarget} className="rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-indigo-700 disabled:opacity-60">
                  {savingTarget ? "Saving..." : "Save"}
                </button>
              </div>
            </label>
            <p className="mt-2 text-xs text-slate-500">Company-wide vehicle sales target for this month.</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Add vehicle sale</h2>
            <form onSubmit={addSale} className="space-y-3">
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1.5">Employee</span>
                <select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className={inputCls}>
                  {props.employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.code})</option>)}
                </select>
              </label>
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1.5">Sale date</span>
                <input type="date" value={form.saleDate} max={props.todayISO} onChange={(e) => setForm({ ...form, saleDate: e.target.value })} className={inputCls} />
              </label>
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1.5">Vehicle model</span>
                <input value={form.vehicleModel} onChange={(e) => setForm({ ...form, vehicleModel: e.target.value })} className={inputCls} placeholder="e.g. Maruti Swift" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-sm font-medium text-slate-700 mb-1.5">Registration no.</span>
                  <input value={form.registrationNo} onChange={(e) => setForm({ ...form, registrationNo: e.target.value })} className={inputCls} placeholder="Optional" />
                </label>
                <label className="block">
                  <span className="block text-sm font-medium text-slate-700 mb-1.5">Sale amount (₹)</span>
                  <input type="number" min="0" step="0.01" value={form.saleAmount} onChange={(e) => setForm({ ...form, saleAmount: e.target.value })} className={inputCls} placeholder="Optional" />
                </label>
              </div>
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1.5">Customer name</span>
                <input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className={inputCls} placeholder="Optional" />
              </label>
              <button type="submit" disabled={savingSale || props.employees.length === 0} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-indigo-700 disabled:opacity-60">
                <Plus className="h-4 w-4" /> {savingSale ? "Adding..." : "Add sale"}
              </button>
            </form>
          </div>
        </div>

        <div className="xl:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">Employee-wise sales</h2>
              <p className="text-sm text-slate-500 mt-0.5">How many vehicles each employee sold in {props.monthLabel}.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wider text-slate-500 bg-slate-50/50">
                    <th className="px-6 py-3 font-medium">Employee</th>
                    <th className="px-6 py-3 font-medium">Department</th>
                    <th className="px-6 py-3 font-medium text-right">Vehicles sold</th>
                    <th className="px-6 py-3 font-medium text-right">Saved incentive</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {props.summary.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">{row.name}</div>
                        <div className="text-xs text-slate-500 font-mono">{row.code}</div>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">{row.department || "—"}</td>
                      <td className="px-6 py-3.5 text-right font-semibold text-slate-900">{row.vehiclesSold}</td>
                      <td className="px-6 py-3.5 text-right text-slate-700">{formatINR(row.incentiveAmount)}</td>
                    </tr>
                  ))}
                  {props.summary.length === 0 && (
                    <tr><td colSpan={4} className="px-6 py-10 text-center text-slate-500">No active employees.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">Sales entries</h2>
              <p className="text-sm text-slate-500 mt-0.5">{props.sales.length} sale{props.sales.length === 1 ? "" : "s"} in {props.monthLabel}.</p>
            </div>
            {props.sales.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No vehicle sales recorded for this month.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wider text-slate-500 bg-slate-50/50">
                      <th className="px-6 py-3 font-medium">Date</th>
                      <th className="px-6 py-3 font-medium">Employee</th>
                      <th className="px-6 py-3 font-medium">Vehicle</th>
                      <th className="px-6 py-3 font-medium">Customer</th>
                      <th className="px-6 py-3 font-medium text-right">Amount</th>
                      <th className="px-6 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {props.sales.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3.5 text-slate-700">{new Date(s.saleDate + "T00:00:00Z").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })}</td>
                        <td className="px-6 py-3.5">
                          <div className="font-medium text-slate-900">{s.employeeName}</div>
                          <div className="text-xs text-slate-500 font-mono">{s.employeeCode}</div>
                        </td>
                        <td className="px-6 py-3.5 text-slate-700">
                          <div>{s.vehicleModel || "—"}</div>
                          {s.registrationNo && <div className="text-xs text-slate-500">{s.registrationNo}</div>}
                        </td>
                        <td className="px-6 py-3.5 text-slate-700">{s.customerName || "—"}</td>
                        <td className="px-6 py-3.5 text-right text-slate-700">{s.saleAmount ? formatINR(s.saleAmount) : "—"}</td>
                        <td className="px-6 py-3.5 text-right">
                          <button onClick={() => deleteSale(s.id)} disabled={deletingId === s.id} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50">
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const inputCls = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";

function Kpi({ title, value, sub, icon, tone }: { title: string; value: string; sub: string; icon: React.ReactNode; tone: "indigo" | "amber" | "emerald" | "rose" }) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    amber: "bg-amber-50 text-amber-600",
    emerald: "bg-emerald-50 text-emerald-600",
    rose: "bg-rose-50 text-rose-600",
  } as const;
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{sub}</p>
        </div>
        <div className={`h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 ${tones[tone]}`}>{icon}</div>
      </div>
    </div>
  );
}
