"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeIndianRupee, Car, Save } from "lucide-react";
import { toast } from "sonner";
import { MonthFilter } from "@/components/month-filter";
import { formatINR } from "@/lib/utils";

type Row = {
  employee: { id: string; code: string; name: string; department: string | null; designation: string | null };
  vehiclesSold: number;
  ratePerVehicle: string;
  amount: number;
  saved: boolean;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function IncentivesClient(props: {
  year: number;
  month: number;
  monthLabel: string;
  hasMonthFilter: boolean;
  rows: Row[];
}) {
  const router = useRouter();
  const [rates, setRates] = useState<Record<string, string>>(() =>
    Object.fromEntries(props.rows.map((r) => [r.employee.id, r.ratePerVehicle]))
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRates(Object.fromEntries(props.rows.map((r) => [r.employee.id, r.ratePerVehicle])));
  }, [props.rows, props.year, props.month]);

  const computed = useMemo(() => {
    return props.rows.map((r) => {
      const rate = Number(rates[r.employee.id] ?? r.ratePerVehicle);
      const safeRate = Number.isFinite(rate) && rate >= 0 ? rate : 0;
      return {
        ...r,
        rateValue: safeRate,
        amount: Math.round((r.vehiclesSold * safeRate + Number.EPSILON) * 100) / 100,
      };
    });
  }, [props.rows, rates]);

  const totalVehicles = computed.reduce((a, r) => a + r.vehiclesSold, 0);
  const totalAmount = computed.reduce((a, r) => a + r.amount, 0);

  async function save() {
    setSaving(true);
    try {
      const items = props.rows.map((r) => ({
        employeeId: r.employee.id,
        ratePerVehicle: Number(rates[r.employee.id] || 0),
      }));
      for (const item of items) {
        if (!Number.isFinite(item.ratePerVehicle) || item.ratePerVehicle < 0) {
          throw new Error("Rate per vehicle must be a valid non-negative number.");
        }
      }
      const res = await fetch("/api/incentives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: props.month, year: props.year, items }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save incentives");
      toast.success("Incentives saved.");
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "Failed to save incentives.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Incentives</h1>
          <p className="text-sm text-slate-500 mt-1">Calculate monthly incentives based on vehicles sold. Enter the rate per vehicle and save.</p>
        </div>
        <MonthFilter
          action="/incentives"
          month={props.hasMonthFilter ? `${props.year}-${pad(props.month)}` : ""}
          hasFilter={props.hasMonthFilter}
          clearHref="/incentives"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">Vehicles sold</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{totalVehicles}</p>
              <p className="mt-1 text-xs text-slate-500">{props.monthLabel}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Car className="h-5 w-5" /></div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">Total incentive</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{formatINR(totalAmount)}</p>
              <p className="mt-1 text-xs text-slate-500">Calculated from rates</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><BadgeIndianRupee className="h-5 w-5" /></div>
          </div>
        </div>
        <div className="bg-indigo-50 rounded-2xl border border-indigo-100 p-5">
          <p className="text-sm font-semibold text-indigo-900">How it works</p>
          <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
            Incentive = Vehicles sold × Rate per vehicle.<br />
            Enter the rate for each employee and click Save. Saved incentives are included in salary slips and the attendance export.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Employee incentives</h2>
            <p className="text-sm text-slate-500 mt-0.5">Set the rate per vehicle for {props.monthLabel}.</p>
          </div>
          <button onClick={save} disabled={saving || props.rows.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 shadow-sm shadow-indigo-200">
            <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Incentives"}
          </button>
        </div>

        {props.rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No active employees.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wider text-slate-500 bg-slate-50/50">
                  <th className="px-6 py-3 font-medium">Employee</th>
                  <th className="px-6 py-3 font-medium">Department</th>
                  <th className="px-6 py-3 font-medium text-right">Vehicles sold</th>
                  <th className="px-6 py-3 font-medium text-right">Rate / vehicle (₹)</th>
                  <th className="px-6 py-3 font-medium text-right">Incentive amount</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {computed.map((row) => (
                  <tr key={row.employee.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-slate-900">{row.employee.name}</div>
                      <div className="text-xs text-slate-500 font-mono">{row.employee.code}</div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{row.employee.department || "—"}</td>
                    <td className="px-6 py-3.5 text-right font-semibold text-slate-900">{row.vehiclesSold}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex justify-end">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={rates[row.employee.id] ?? ""}
                          onChange={(e) => setRates((prev) => ({ ...prev, [row.employee.id]: e.target.value }))}
                          placeholder="0"
                          className="w-36 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 text-right outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                        />
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-right font-semibold text-slate-900">{formatINR(row.amount)}</td>
                    <td className="px-6 py-3.5">
                      {row.saved ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-1 text-xs font-medium">Saved</span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-700 border border-amber-100 px-2.5 py-1 text-xs font-medium">Not saved</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/70">
                  <td className="px-6 py-4 font-semibold text-slate-900" colSpan={2}>Total</td>
                  <td className="px-6 py-4 text-right font-semibold text-slate-900">{totalVehicles}</td>
                  <td className="px-6 py-4"></td>
                  <td className="px-6 py-4 text-right font-semibold text-indigo-700">{formatINR(totalAmount)}</td>
                  <td className="px-6 py-4"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
