"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";

type EmployeeFormValues = {
  code: string;
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  joiningDate: string;
  monthlySalary: string;
  status: "ACTIVE" | "INACTIVE";
};

export function EmployeeForm({
  mode,
  employeeId,
  initialValues,
}: {
  mode: "create" | "edit";
  employeeId?: string;
  initialValues?: Partial<EmployeeFormValues>;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [values, setValues] = useState<EmployeeFormValues>({
    code: initialValues?.code || "",
    name: initialValues?.name || "",
    email: initialValues?.email || "",
    phone: initialValues?.phone || "",
    designation: initialValues?.designation || "",
    department: initialValues?.department || "",
    joiningDate: initialValues?.joiningDate || new Date().toISOString().slice(0, 10),
    monthlySalary: initialValues?.monthlySalary || "",
    status: (initialValues?.status as "ACTIVE" | "INACTIVE") || "ACTIVE",
  });

  const perDayPreview = useMemo(() => {
    const salary = Number(values.monthlySalary);
    if (!salary || salary <= 0) return null;
    const now = new Date();
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return { days, perDay: salary / days };
  }, [values.monthlySalary]);

  function set<K extends keyof EmployeeFormValues>(key: K, val: EmployeeFormValues[K]) {
    setValues((v) => ({ ...v, [key]: val }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...values,
        monthlySalary: Number(values.monthlySalary),
      };
      const url = mode === "create" ? "/api/employees" : `/api/employees/${employeeId}`;
      const method = mode === "create" ? "POST" : "PUT";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save employee.");
        return;
      }
      toast.success(mode === "create" ? "Employee added successfully." : "Employee updated successfully.");
      router.push("/employees");
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Personal details</h2>
          <p className="text-sm text-slate-500 mt-0.5">Basic information about the employee.</p>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Full name" required>
            <input className={inputCls} value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Rahul Sharma" required />
          </Field>
          <Field label="Employee code" required hint="Must be unique (e.g. EMP001)">
            <input className={inputCls} value={values.code} onChange={(e) => set("code", e.target.value)} placeholder="EMP001" required />
          </Field>
          <Field label="Email">
            <input className={inputCls} type="email" value={values.email} onChange={(e) => set("email", e.target.value)} placeholder="name@company.com" />
          </Field>
          <Field label="Phone">
            <input className={inputCls} value={values.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98765 43210" />
          </Field>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Job details</h2>
          <p className="text-sm text-slate-500 mt-0.5">Role and joining information.</p>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Designation">
            <input className={inputCls} value={values.designation} onChange={(e) => set("designation", e.target.value)} placeholder="e.g. Software Engineer" />
          </Field>
          <Field label="Department">
            <input className={inputCls} value={values.department} onChange={(e) => set("department", e.target.value)} placeholder="e.g. Engineering" />
          </Field>
          <Field label="Joining date" required>
            <input className={inputCls} type="date" value={values.joiningDate} onChange={(e) => set("joiningDate", e.target.value)} required />
          </Field>
          <Field label="Status">
            <select className={inputCls} value={values.status} onChange={(e) => set("status", e.target.value as "ACTIVE" | "INACTIVE")}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </Field>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Salary</h2>
          <p className="text-sm text-slate-500 mt-0.5">Monthly salary used for attendance-based salary slip calculation.</p>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Monthly salary (₹)" required hint="Gross monthly salary">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">₹</span>
              <input
                className={`${inputCls} pl-8`}
                type="number"
                min="1"
                step="0.01"
                value={values.monthlySalary}
                onChange={(e) => set("monthlySalary", e.target.value)}
                placeholder="45000"
                required
              />
            </div>
          </Field>
          <div className="flex items-end">
            <div className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Per-day rate (this month preview)</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {perDayPreview ? `₹${perDayPreview.perDay.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {perDayPreview ? `Monthly salary ÷ ${perDayPreview.days} days` : "Enter monthly salary to see per-day rate"}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => router.push("/employees")}
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 shadow-sm shadow-indigo-200"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {loading ? "Saving..." : mode === "create" ? "Save employee" : "Update employee"}
        </button>
      </div>
    </form>
  );
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1.5">
        {label} {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="block mt-1.5 text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition";