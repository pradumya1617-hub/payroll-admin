"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { UserX, UserCheck } from "lucide-react";

export function EmployeeStatusToggle({ id, name, status }: { id: string; name: string; status: "ACTIVE" | "INACTIVE" }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function toggle() {
    if (status === "ACTIVE") {
      if (!confirm(`Deactivate ${name}? They will be hidden from attendance marking but their records will remain.`)) return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/employees/${id}`, {
        method: status === "ACTIVE" ? "DELETE" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: status === "ACTIVE" ? undefined : JSON.stringify({ status: "ACTIVE" }),
      });
      if (!res.ok) {
        // for reactivation we need full payload; handle below
        if (status !== "ACTIVE") {
          // fetch then update
          const empRes = await fetch(`/api/employees/${id}`);
          const empData = await empRes.json();
          if (!empRes.ok) throw new Error();
          const e = empData.employee;
          const putRes = await fetch(`/api/employees/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code: e.code,
              name: e.name,
              email: e.email || "",
              phone: e.phone || "",
              designation: e.designation || "",
              department: e.department || "",
              joiningDate: new Date(e.joiningDate).toISOString().slice(0, 10),
              monthlySalary: Number(e.monthlySalary),
              status: "ACTIVE",
            }),
          });
          if (!putRes.ok) throw new Error();
        } else {
          throw new Error();
        }
      }
      toast.success(status === "ACTIVE" ? `${name} deactivated` : `${name} reactivated`);
      router.refresh();
    } catch {
      if (status === "INACTIVE") {
        // retry proper reactivation
        try {
          const empRes = await fetch(`/api/employees/${id}`);
          const empData = await empRes.json();
          const e = empData.employee;
          const putRes = await fetch(`/api/employees/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code: e.code, name: e.name, email: e.email || "", phone: e.phone || "",
              designation: e.designation || "", department: e.department || "",
              joiningDate: new Date(e.joiningDate).toISOString().slice(0, 10),
              monthlySalary: Number(e.monthlySalary), status: "ACTIVE",
            }),
          });
          if (putRes.ok) { toast.success(`${name} reactivated`); router.refresh(); return; }
        } catch {}
      }
      toast.error("Action failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${status === "ACTIVE" ? "text-rose-600 hover:bg-rose-50" : "text-emerald-700 hover:bg-emerald-50"}`}
    >
      {status === "ACTIVE" ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
      {loading ? "..." : status === "ACTIVE" ? "Deactivate" : "Activate"}
    </button>
  );
}