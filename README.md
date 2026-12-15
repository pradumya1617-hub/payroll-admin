# Payroll Admin

Admin-only web app to manage employee attendance and generate salary slips.

## Features
- Admin login (single admin)
- Employee management (add/edit/deactivate)
- Monthly attendance grid (Sunday auto-off, inline marking)
- Combined attendance export to `.xlsx` (all employees, one sheet)
- Salary slip calculation from attendance
- PDF salary slip generation + history
- Dashboard with today's roster, KPIs, and quick actions

## Tech stack
- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma + PostgreSQL
- `exceljs` for `.xlsx` export
- `@react-pdf/renderer` for PDF slips

## Salary rule (as configured)
- `perDayRate = monthlySalary / daysInMonth`
- `deduction = absentDays * perDayRate`
- `netPay = monthlySalary - deduction`
- Sundays are treated as week off (not deducted)
- No paid-leave policy

## Setup

1. Install dependencies
   ```bash
   npm install
   ```

2. Configure environment
   - Copy `.env` values as needed.
   - Set `DATABASE_URL` to a PostgreSQL database (Neon/Supabase/local Postgres).
   - Set a strong `AUTH_SECRET`.

3. Create DB tables and seed admin/sample employees
   ```bash
   npm run db:push
   npm run db:seed
   ```

4. Run the app
   ```bash
   npm run dev
   ```

Open http://localhost:3000

## Default seeded admin
- Email: `rsauto@admin.com` (or `ADMIN_EMAIL` from `.env`)
- Password: `VishalDighi@2424` (or `ADMIN_PASSWORD` from `.env`)

Change these before deploying.

## Deploy (recommended)
- **App**: Vercel
- **Database**: Neon / Supabase Postgres

Set the same environment variables in your host:
- `DATABASE_URL`
- `AUTH_SECRET`
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` (for seeding)
- `COMPANY_NAME`

Then run `npm run db:push` and `npm run db:seed` against the hosted DB once.