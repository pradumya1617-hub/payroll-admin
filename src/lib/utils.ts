import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number | string | { toString(): string }) {
  const num = typeof amount === "number" ? amount : parseFloat(amount.toString());
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(date: Date | string) {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

export function monthName(month: number) {
  return new Date(2000, month - 1, 1).toLocaleString("en-IN", { month: "long" });
}

export function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

export function isSunday(year: number, month: number, day: number) {
  return new Date(year, month - 1, day).getDay() === 0;
}

export function toISODate(date: Date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Calendar date in the admin's local timezone (avoids UTC off-by-one near midnight).
export function toLocalISODate(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseMonthParam(value?: string | null) {
  const now = new Date();
  if (!value) return { year: now.getFullYear(), month: now.getMonth() + 1 };
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return { year: now.getFullYear(), month: now.getMonth() + 1 };
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || year < 2000 || year > 2100) {
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
  return { year, month };
}

export function monthParam(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function calcSalary(
  monthlySalary: number,
  daysInMonth: number,
  presentDays: number,
  offDays: number
) {
  const perDayRate = daysInMonth > 0 ? monthlySalary / daysInMonth : 0;
  const payableDays = Math.min(daysInMonth, Math.max(0, presentDays + offDays));
  const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const netPay = round2((monthlySalary * payableDays) / daysInMonth);
  const deduction = round2(monthlySalary - netPay);
  return { perDayRate, payableDays, deduction, netPay };
}