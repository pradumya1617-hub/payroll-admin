"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, CalendarDays, FileSpreadsheet, CheckCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Employee = { id: string; code: string; name: string; department: string | null };
type Status = "PRESENT" | "ABSENT" | "OFF" | "HOLIDAY" | "";

function isSunday(year: number, month: number, day: number) {
  return new Date(year, month - 1, day).getDay() === 0;
}
function pad(n: number) { return String(n).padStart(2, "0"); }
function isoDate(y: number, m: number, d: number) { return `${y}-${pad(m)}-${pad(d)}`; }

export function AttendanceClient({
  year,
  month,
  monthLabel,
  daysInMonth,
  employees,
  initialRecords,
}: {
  year: number;
  month: number;
  monthLabel: string;
  daysInMonth: number;
  employees: Employee[];
  initialRecords: Record<string, string>;
}) {
  const router = useRouter();
  const [records, setRecords] = useState<Record<string, string>>(initialRecords);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [, startTransition] = useTransition();

  const days = useMemo(() => Array.from({ length: daysInMonth }, (_, i) => i + 1), [daysInMonth]);
  const today = new Date();
  const todayISO = isoDate(today.getFullYear(), today.getMonth() + 1, today.getDate());

  function changeMonth(delta: number) {
    let m = month + delta;
    let y = year;
    if (m < 1) { m = 12; y--; }
    if (m > 12) { m = 1; y++; }
    router.push(`/attendance?month=${y}-${pad(m)}`);
  }

  function getStatus(empId: string, day: number): Status {
    const key = `${empId}|${isoDate(year, month, day)}`;
    const v = records[key];
    if (isSunday(year, month, day)) return "OFF";
    if (v === "PRESENT" || v === "ABSENT" || v === "OFF" || v === "HOLIDAY") return v;
    return "";
  }

  async function cycleStatus(empId: string, day: number) {
    if (isSunday(year, month, day)) return;
    const date = isoDate(year, month, day);
    const key = `${empId}|${date}`;
    const current = getStatus(empId, day);
    const next: Status = current === "" ? "PRESENT" : current === "PRESENT" ? "ABSENT" : "";
    const prev = records[key] || "";

    setPendingKey(key);
    setRecords((r) => {
      const copy = { ...r };
      if (next === "") delete copy[key];
      else copy[key] = next;
      return copy;
    });

    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: empId, date, status: next === "" ? "UNMARKED" : next }),
      });
      if (!res.ok) throw new Error();
      startTransition(() => router.refresh());
    } catch {
      setRecords((r) => {
        const copy = { ...r };
        if (prev) copy[key] = prev; else delete copy[key];
        return copy;
      });
      toast.error("Failed to save attendance.");
    } finally {
      setPendingKey(null);
    }
  }

  async function markAllPresent() {
    if (!confirm(`Mark all active employees as Present for all working days in ${monthLabel}? This will overwrite existing marks for working days.`)) return;
    setBulkLoading(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bulk", month: `${year}-${pad(month)}`, status: "PRESENT" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast.success("All working days marked present.");
      router.refresh();
      // optimistically update
      setRecords((prev) => {
        const copy = { ...prev };
        for (const emp of employees) {
          for (const d of days) {
            if (isSunday(year, month, d)) continue;
            copy[`${emp.id}|${isoDate(year, month, d)}`] = "PRESENT";
          }
        }
        return copy;
      });
    } catch (e: any) {
      toast.error(e.message || "Bulk update failed.");
    } finally {
      setBulkLoading(false);
    }
  }

  function totalsFor(empId: string) {
    let present = 0, absent = 0, off = 0, unmarked = 0;
    for (const d of days) {
      const s = getStatus(empId, d);
      if (s === "PRESENT") present++;
      else if (s === "ABSENT") absent++;
      else if (s === "OFF" || s === "HOLIDAY") off++;
      else unmarked++;
    }
    return { present, absent, off, unmarked };
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Attendance</h1>
          <p className="text-sm text-slate-500 mt-1">Mark daily attendance for your team. Sundays are automatically marked as off.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white shadow-sm">
            <button onClick={() => changeMonth(-1)} className="h-9 w-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 rounded-l-xl" aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="px-3 text-sm font-medium text-slate-700 min-w-[150px] text-center border-x border-slate-200 h-9 inline-flex items-center justify-center">
              <CalendarDays className="h-4 w-4 mr-2 text-slate-400" />
              {monthLabel}
            </div>
            <button onClick={() => changeMonth(1)} className="h-9 w-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 rounded-r-xl" aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={markAllPresent}
            disabled={bulkLoading || employees.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-sm disabled:opacity-60"
          >
            {bulkLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4 text-emerald-600" />}
            Mark all present
          </button>
          <a
            href={`/api/attendance/export?month=${year}-${pad(month)}`}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700 shadow-sm shadow-indigo-200"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export .xlsx
          </a>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Absent</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Sunday/Off</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Unmarked</span>
          </div>
          <p className="text-xs text-slate-500">Click a cell to cycle: Unmarked → Present → Absent → Unmarked. Sundays are locked.</p>
        </div>

        {employees.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No active employees. Add employees first.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200">
                  <th className="sticky left-0 z-10 bg-slate-50/95 backdrop-blur px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider border-r border-slate-200 min-w-[220px]">Employee</th>
                  {days.map((d) => {
                    const sun = isSunday(year, month, d);
                    const isToday = isoDate(year, month, d) === todayISO;
                    return (
                      <th key={d} className={cn("px-0 py-2 text-center text-[11px] font-semibold w-9 min-w-9 border-r border-slate-100", sun ? "bg-slate-100 text-slate-400" : "text-slate-500", isToday && "bg-indigo-50 text-indigo-700")}>
                        <div>{d}</div>
                        <div className="text-[9px] font-normal opacity-80">{["S","M","T","W","T","F","S"][new Date(year, month - 1, d).getDay()]}</div>
                      </th>
                    );
                  })}
                  <th className="px-2 py-2 text-center text-[11px] font-semibold text-emerald-700 bg-emerald-50/50 min-w-[44px]">P</th>
                  <th className="px-2 py-2 text-center text-[11px] font-semibold text-rose-700 bg-rose-50/50 min-w-[44px]">A</th>
                  <th className="px-2 py-2 text-center text-[11px] font-semibold text-slate-600 bg-slate-50 min-w-[44px]">Off</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => {
                  const t = totalsFor(emp.id);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/40">
                      <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-slate-200">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-[10px] font-semibold flex-shrink-0">
                            {emp.name.split(" ").filter(Boolean).slice(0,2).map(p=>p[0]).join("").toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{emp.name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{emp.code}</div>
                          </div>
                        </div>
                      </td>
                      {days.map((d) => {
                        const sun = isSunday(year, month, d);
                        const status = getStatus(emp.id, d);
                        const key = `${emp.id}|${isoDate(year, month, d)}`;
                        const isPending = pendingKey === key;
                        const isToday = isoDate(year, month, d) === todayISO;
                        return (
                          <td key={d} className={cn("p-0.5 text-center border-r border-slate-100", sun && "bg-slate-50", isToday && !sun && "bg-indigo-50/30")}>
                            <button
                              type="button"
                              disabled={sun || isPending}
                              onClick={() => cycleStatus(emp.id, d)}
                              title={sun ? "Sunday (Off)" : `${emp.name} - ${isoDate(year, month, d)}`}
                              className={cn(
                                "h-8 w-8 mx-auto rounded-md text-[11px] font-bold transition-all flex items-center justify-center",
                                sun && "bg-slate-100 text-slate-400 cursor-default",
                                !sun && status === "" && "bg-amber-50 text-amber-500 hover:bg-amber-100 border border-dashed border-amber-200",
                                !sun && status === "PRESENT" && "bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm",
                                !sun && status === "ABSENT" && "bg-rose-500 text-white hover:bg-rose-600 shadow-sm",
                                !sun && status === "HOLIDAY" && "bg-slate-200 text-slate-600",
                                isPending && "opacity-60"
                              )}
                            >
                              {sun ? "S" : status === "PRESENT" ? "P" : status === "ABSENT" ? "A" : status === "HOLIDAY" ? "H" : "·"}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-center text-sm font-semibold text-emerald-700 bg-emerald-50/30">{t.present}</td>
                      <td className="px-2 py-2 text-center text-sm font-semibold text-rose-700 bg-rose-50/30">{t.absent}</td>
                      <td className="px-2 py-2 text-center text-sm font-semibold text-slate-600 bg-slate-50/50">{t.off}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}