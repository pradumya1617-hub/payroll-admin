import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/sidebar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const companyName = process.env.COMPANY_NAME || "Sri R.S. Automobile";
  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar companyName={companyName} />
      <div className="md:pl-64">
        <header className="sticky top-0 z-20 h-16 border-b border-slate-200/80 bg-white/80 backdrop-blur flex items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="md:hidden h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm font-semibold">
              {(companyName[0] || "P").toUpperCase()}
            </div>
            <div className="md:hidden">
              <p className="text-sm font-semibold text-slate-900">{companyName}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-slate-900">{session.name}</p>
              <p className="text-xs text-slate-500">{session.email}</p>
            </div>
            <div className="h-9 w-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-sm font-semibold">
              {(session.name || session.email || "A")[0].toUpperCase()}
            </div>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
