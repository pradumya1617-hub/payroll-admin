"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileSpreadsheet,
  Users,
  ReceiptIndianRupee,
  Plus,
  Download,
  Clock,
  ArrowRight,
  Sun,
  Car,
  Target,
} from "lucide-react";
import { toast } from "sonner";
import { cn, formatINR, monthName } from "@/lib/utils";

type RosterItem = {
  id: string;
  code: string;
  name: string;
  designation: string | null;
  department: string | null;
  status: "PRESENT" | "ABSENT" | "OFF" | "UNMARKED";
};

type RecentSlip = {
  id: string;
  employeeName: string;
  employeeCode: string;
  month: number;
  year: number;
  netPay: string;
  generatedAt: string;
};

export function DashboardClient(props: {
  greeting: string;
  adminName: string;
  todayISO: string;
  selectedDateISO: string;
  selectedDateLabel: string;
  isSelectedDateToday: boolean;
  selectedDateIsSunday: boolean;
  year: number;
  month: number;
  monthLabel: string;
  previousMonthLabel: string;
  roster: RosterItem[];
  stats: {
    presentSelected: number;
    absentSelected: number;
    notMarkedSelected: number;
    slipsGenerated: number;
    slipsTotal: number;
    pendingPreviousMonthSlips: number;
    unmarkedMonthTotal: number;
  };
  sales: {
    sold: number;
    target: number;
  };
  recentSlips: RecentSlip[];
  companyName: string;
}) {
  const router = useRouter();
  const [roster, setRoster] = useState<RosterItem[]>(props.roster);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Reset local optimistic data whenever the selected date (or server data) changes.
  useEffect(() => {
    setRoster(props.roster);
    setPendingId(null);
  }, [props.roster, props.selectedDateISO]);

  const monthQuery = `${props.year}-${String(props.month).padStart(2, "0")}`;
  const attendanceHref = `/attendance?month=${monthQuery}`;
  const exportHref = `/api/attendance/export?month=${monthQuery}`;
  const dateSubject = props.isSelectedDateToday ? "today" : props.selectedDateLabel;

  const markedCount = useMemo(
    () => roster.filter((r) => r.status === "PRESENT" || r.status === "ABSENT").length,
    [roster]
  );
  const totalMarkable = useMemo(() => roster.filter((r) => r.status !== "OFF").length, [roster]);
  const presentCount = useMemo(() => roster.filter((r) => r.status === "PRESENT").length, [roster]);
  const absentCount = useMemo(() => roster.filter((r) => r.status === "ABSENT").length, [roster]);
  const notMarkedCount = useMemo(() => roster.filter((r) => r.status === "UNMARKED").length, [roster]);

  function changeDate(value: string) {
    if (!value) return;
    router.push(`/dashboard?date=${value}`);
  }

  async function mark(employeeId: string, status: "PRESENT" | "ABSENT") {
    if (!props.isSelectedDateToday || props.selectedDateIsSunday) return;
    const prev = roster.find((r) => r.id === employeeId)?.status || "UNMARKED";
    if (prev === status) return;
    setPendingId(employeeId);
    setRoster((rs) => rs.map((r) => (r.id === employeeId ? { ...r, status } : r)));
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, date: props.selectedDateISO, status }),
      });
      if (!res.ok) throw new Error("Failed");
      const emp = roster.find((r) => r.id === employeeId);
      toast.success(`${emp?.name || "Employee"} marked ${status === "PRESENT" ? "present" : "absent"} for ${dateSubject}`, {
        action: prev !== "OFF" ? {
          label: "Undo",
          onClick: () => undoMark(employeeId, prev),
        } : undefined,
      });
      startTransition(() => router.refresh());
    } catch {
      setRoster((rs) => rs.map((r) => (r.id === employeeId ? { ...r, status: prev } : r)));
      toast.error("Could not update attendance. Please try again.");
    } finally {
      setPendingId(null);
    }
  }

  async function undoMark(employeeId: string, prev: RosterItem["status"]) {
    if (prev === "UNMARKED") {
      setRoster((rs) => rs.map((r) => (r.id === employeeId ? { ...r, status: "UNMARKED" } : r)));
      await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, date: props.selectedDateISO, status: "UNMARKED" }),
      });
      router.refresh();
      return;
    }
    await mark(employeeId, prev as "PRESENT" | "ABSENT");
  }

  const progressPct = totalMarkable === 0 ? 100 : Math.round((markedCount / totalMarkable) * 100);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-indigo-600 mb-1">{props.selectedDateLabel}</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            {props.greeting}, {props.adminName} <span className="inline-block">👋</span>
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            Here&apos;s what&apos;s happening with your team {dateSubject}.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <label htmlFor="dashboard-date" className="text-xs font-medium text-slate-500">
            Select date
          </label>
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <CalendarDays className="h-4 w-4 text-indigo-500" />
            <input
              id="dashboard-date"
              type="date"
              value={props.selectedDateISO}
              onChange={(e) => changeDate(e.target.value)}
              className="bg-transparent text-sm font-medium text-slate-700 outline-none"
            />
            {!props.isSelectedDateToday && (
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="ml-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
              >
                Today
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        <Link
          href={attendanceHref}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-200"
        >
          <CalendarDays className="h-4 w-4" />
          {props.isSelectedDateToday ? "Mark Attendance for Today" : "View Attendance"}
        </Link>
        <a
          href={exportHref}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition shadow-sm"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
          Export .xlsx
        </a>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label={props.isSelectedDateToday ? "Present today" : "Present on selected date"}
          value={`${presentCount}`}
          sub={props.selectedDateIsSunday ? "Sunday — week off" : `of ${totalMarkable} employees`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          iconClass="bg-emerald-50 text-emerald-600"
          href={attendanceHref}
        />
        <KpiCard
          label={props.isSelectedDateToday ? "Absent today" : "Absent on selected date"}
          value={`${absentCount}`}
          sub={props.selectedDateIsSunday ? "—" : "Marked absent"}
          icon={<XCircle className="h-5 w-5" />}
          iconClass="bg-rose-50 text-rose-600"
          href={attendanceHref}
        />
        <KpiCard
          label="Not marked"
          value={`${notMarkedCount}`}
          sub={props.selectedDateIsSunday ? "All clear" : "Need attention"}
          icon={<AlertCircle className="h-5 w-5" />}
          iconClass="bg-amber-50 text-amber-600"
          href={attendanceHref}
          highlight={notMarkedCount > 0 && !props.selectedDateIsSunday}
        />
        <KpiCard
          label="Slips this month"
          value={`${props.stats.slipsGenerated} / ${props.stats.slipsTotal}`}
          sub={props.monthLabel}
          icon={<ReceiptIndianRupee className="h-5 w-5" />}
          iconClass="bg-indigo-50 text-indigo-600"
          href="/salary/history"
        />
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Roster */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {props.isSelectedDateToday ? "Today's roster" : `Roster for ${props.selectedDateLabel}`}
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                {props.selectedDateIsSunday
                  ? "Sunday — weekly off for everyone."
                  : props.isSelectedDateToday
                    ? `${markedCount} of ${totalMarkable} marked today`
                    : "View only — attendance can be marked for today only."}
              </p>
            </div>
            {!props.selectedDateIsSunday && (
              <div className="hidden sm:flex items-center gap-3 min-w-[180px]">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                </div>
                <span className="text-xs font-medium text-slate-500 w-10 text-right">{progressPct}%</span>
              </div>
            )}
          </div>

          {props.selectedDateIsSunday ? (
            <div className="p-10 flex flex-col items-center justify-center text-center">
              <div className="h-14 w-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                <Sun className="h-7 w-7" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">It&apos;s Sunday — week off</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-sm">
                Attendance marking is closed for this date. Use the Attendance page to review or update records.
              </p>
              <Link href={attendanceHref} className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700">
                Go to Attendance <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {roster.length === 0 ? (
                <div className="p-10 text-center">
                  <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                    <Users className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium text-slate-900">No active employees yet</p>
                  <p className="text-sm text-slate-500 mt-1">Add your first employee to start tracking attendance.</p>
                  <Link href="/employees/new" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700">
                    <Plus className="h-4 w-4" /> Add employee
                  </Link>
                </div>
              ) : (
                roster.map((emp) => (
                  <div key={emp.id} className="px-6 py-3.5 flex items-center gap-4 hover:bg-slate-50/60 transition-colors">
                    <div className="h-9 w-9 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-xs font-semibold flex-shrink-0">
                      {emp.name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-slate-900 truncate">{emp.name}</p>
                        <span className="text-[11px] text-slate-400 font-mono">{emp.code}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{emp.designation || emp.department || "—"}</p>
                    </div>
                    <StatusChip status={emp.status} />
                    {props.isSelectedDateToday ? (
                      <div className="flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden flex-shrink-0">
                        <button
                          onClick={() => mark(emp.id, "PRESENT")}
                          disabled={pendingId === emp.id}
                          className={cn(
                            "px-3 py-1.5 text-xs font-semibold transition-colors",
                            emp.status === "PRESENT"
                              ? "bg-emerald-600 text-white"
                              : "text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                          )}
                          title="Mark present"
                        >
                          P
                        </button>
                        <div className="w-px h-6 bg-slate-200" />
                        <button
                          onClick={() => mark(emp.id, "ABSENT")}
                          disabled={pendingId === emp.id}
                          className={cn(
                            "px-3 py-1.5 text-xs font-semibold transition-colors",
                            emp.status === "ABSENT"
                              ? "bg-rose-600 text-white"
                              : "text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          )}
                          title="Mark absent"
                        >
                          A
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 hidden sm:inline">View only</span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <SalesTargetCard
            sold={props.sales.sold}
            target={props.sales.target}
            monthLabel={props.monthLabel}
            href={`/sales?month=${monthQuery}`}
          />

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Quick actions</h2>
            <div className="space-y-2">
              <QuickAction href="/employees/new" icon={<Plus className="h-4 w-4" />} label="Add employee" />
              <QuickAction href="/salary" icon={<ReceiptIndianRupee className="h-4 w-4" />} label="Generate salary slip" />
              <QuickAction href={exportHref} icon={<Download className="h-4 w-4" />} label="Export attendance (.xlsx)" external />
              <QuickAction href={attendanceHref} icon={<CalendarCheckIcon />} label="Open attendance sheet" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Alerts</h2>
            <div className="space-y-3">
              {!props.selectedDateIsSunday && notMarkedCount > 0 && (
                <AlertItem tone="amber" text={`${notMarkedCount} employee${notMarkedCount === 1 ? "" : "s"} not marked on ${props.isSelectedDateToday ? "today" : "the selected date"}`} />
              )}
              {props.stats.unmarkedMonthTotal > 0 && (
                <AlertItem tone="amber" text={`${props.stats.unmarkedMonthTotal} unmarked day${props.stats.unmarkedMonthTotal === 1 ? "" : "s"} in ${props.monthLabel}`} />
              )}
              {props.stats.pendingPreviousMonthSlips > 0 && (
                <AlertItem tone="indigo" text={`${props.stats.pendingPreviousMonthSlips} salary slip${props.stats.pendingPreviousMonthSlips === 1 ? "" : "s"} pending for ${props.previousMonthLabel}`} />
              )}
              {notMarkedCount === 0 && props.stats.unmarkedMonthTotal === 0 && props.stats.pendingPreviousMonthSlips === 0 && (
                <div className="flex items-start gap-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2.5">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>All caught up. No pending actions.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent slips */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent salary slips</h2>
            <p className="text-sm text-slate-500 mt-0.5">Latest slips generated for {props.monthLabel}.</p>
          </div>
          <Link href="/salary/history" className="text-sm font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {props.recentSlips.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No salary slips generated for {props.monthLabel} yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3 font-medium">Employee</th>
                  <th className="px-6 py-3 font-medium">Month</th>
                  <th className="px-6 py-3 font-medium">Net Pay</th>
                  <th className="px-6 py-3 font-medium">Generated</th>
                  <th className="px-6 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {props.recentSlips.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-slate-900">{s.employeeName}</div>
                      <div className="text-xs text-slate-500 font-mono">{s.employeeCode}</div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">{monthName(s.month)} {s.year}</td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{formatINR(s.netPay)}</td>
                    <td className="px-6 py-3.5 text-slate-500">{new Date(s.generatedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td>
                    <td className="px-6 py-3.5 text-right">
                      <a
                        href={`/api/salary/pdf?slipId=${s.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-700 font-medium"
                      >
                        <Download className="h-4 w-4" /> PDF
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

function SalesTargetCard({ sold, target, monthLabel, href }: { sold: number; target: number; monthLabel: string; href: string }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const pct = target > 0 ? Math.min(100, Math.round((sold / target) * 100)) : 0;
  const over = target > 0 && sold > target;
  const arc = target > 0 ? Math.min(1, sold / target) : 0;
  const dash = circumference * arc;

  return (
    <Link href={href} className="block bg-white rounded-2xl border border-slate-200 shadow-sm p-6 hover:shadow-md hover:border-indigo-200 transition-all">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Car className="h-5 w-5 text-indigo-600" />
            Sales vs Target
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{monthLabel} - click to view report</p>
        </div>
        <ArrowRight className="h-4 w-4 text-slate-400" />
      </div>

      <div className="flex items-center gap-5">
        <div className="relative h-32 w-32 flex-shrink-0">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
            <circle cx="70" cy="70" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="18" />
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={over ? "#10B981" : "#4F46E5"}
              strokeWidth="18"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference - dash}`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold text-slate-900">{target > 0 ? `${pct}%` : "—"}</span>
            <span className="text-[11px] text-slate-500">achieved</span>
          </div>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
            <span className="text-slate-600">Sold</span>
            <span className="ml-auto font-semibold text-slate-900">{sold}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
            <span className="text-slate-600">Target</span>
            <span className="ml-auto font-semibold text-slate-900">{target || "Not set"}</span>
          </div>
          {over && (
            <div className="flex items-center gap-2 text-emerald-700">
              <Target className="h-4 w-4" />
              <span className="font-medium">Target achieved</span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

function KpiCard({ label, value, sub, icon, iconClass, href, highlight }: { label: string; value: string; sub: string; icon: React.ReactNode; iconClass: string; href: string; highlight?: boolean }) {
  return (
    <Link href={href} className={cn("bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-shadow block", highlight ? "border-amber-200 ring-1 ring-amber-100" : "border-slate-200")}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{sub}</p>
        </div>
        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0", iconClass)}>
          {icon}
        </div>
      </div>
    </Link>
  );
}

function StatusChip({ status }: { status: RosterItem["status"] }) {
  const map = {
    PRESENT: { label: "Present", cls: "bg-emerald-50 text-emerald-700 border-emerald-100" },
    ABSENT: { label: "Absent", cls: "bg-rose-50 text-rose-700 border-rose-100" },
    OFF: { label: "Off", cls: "bg-slate-100 text-slate-600 border-slate-200" },
    UNMARKED: { label: "Unmarked", cls: "bg-amber-50 text-amber-700 border-amber-100" },
  } as const;
  const s = map[status];
  return <span className={cn("inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium", s.cls)}>{s.label}</span>;
}

function QuickAction({ href, icon, label, external }: { href: string; icon: React.ReactNode; label: string; external?: boolean }) {
  const cls = "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors group";
  const inner = (
    <>
      <span className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-100 transition-colors">{icon}</span>
      <span className="font-medium">{label}</span>
    </>
  );
  if (external) return <a href={href} className={cls}>{inner}</a>;
  return <Link href={href} className={cls}>{inner}</Link>;
}

function AlertItem({ tone, text }: { tone: "amber" | "indigo" | "rose"; text: string }) {
  const tones = {
    amber: "text-amber-800 bg-amber-50 border-amber-100",
    indigo: "text-indigo-800 bg-indigo-50 border-indigo-100",
    rose: "text-rose-800 bg-rose-50 border-rose-100",
  } as const;
  return (
    <div className={cn("flex items-start gap-3 text-sm border rounded-xl px-3 py-2.5", tones[tone])}>
      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
      <span>{text}</span>
    </div>
  );
}

function CalendarCheckIcon() {
  return <Clock className="h-4 w-4" />;
}
