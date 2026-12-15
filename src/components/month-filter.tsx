import Link from "next/link";

export function MonthFilter({
  action,
  month,
  hasFilter,
  clearHref,
  extraFields,
}: {
  action: string;
  month: string;
  hasFilter?: boolean;
  clearHref?: string;
  extraFields?: Record<string, string>;
}) {
  return (
    <form action={action} method="get" className="flex items-center gap-2">
      <input
        type="month"
        name="month"
        defaultValue={month}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
      />
      {Object.entries(extraFields || {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button
        type="submit"
        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        Filter
      </button>
      {hasFilter && clearHref && (
        <Link href={clearHref} className="text-sm text-indigo-600 hover:text-indigo-700 font-medium px-2">
          Clear
        </Link>
      )}
    </form>
  );
}
