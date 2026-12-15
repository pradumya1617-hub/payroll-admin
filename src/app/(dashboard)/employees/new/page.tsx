import { EmployeeForm } from "../employee-form";

export const dynamic = "force-dynamic";

export default function NewEmployeePage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-sm text-slate-500 mb-1">Employees / New</p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Add employee</h1>
        <p className="text-sm text-slate-500 mt-1">Create a new employee record for attendance and salary management.</p>
      </div>
      <EmployeeForm mode="create" />
    </div>
  );
}