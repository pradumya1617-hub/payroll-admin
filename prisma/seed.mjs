import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import "dotenv/config";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const email = (process.env.ADMIN_EMAIL || "rsauto@admin.com").toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || "VishalDighi@2424";
  const name = process.env.ADMIN_NAME || "Admin";
  const hash = await bcrypt.hash(password, 10);

  const admin = await prisma.admin.upsert({
    where: { email },
    update: { passwordHash: hash, name },
    create: { email, passwordHash: hash, name },
  });

  console.log("Admin ready:", admin.email);

  const count = await prisma.employee.count();
  if (count === 0) {
    const employees = [
      { code: "EMP001", name: "Rahul Sharma", designation: "Software Engineer", department: "Engineering", monthlySalary: 45000 },
      { code: "EMP002", name: "Priya Patel", designation: "HR Manager", department: "HR", monthlySalary: 50000 },
      { code: "EMP003", name: "Amit Kumar", designation: "Accountant", department: "Finance", monthlySalary: 40000 },
      { code: "EMP004", name: "Sneha Singh", designation: "Designer", department: "Design", monthlySalary: 42000 },
      { code: "EMP005", name: "Vikram Rao", designation: "Operations Lead", department: "Operations", monthlySalary: 48000 },
    ];
    for (const e of employees) {
      await prisma.employee.create({
        data: {
          ...e,
          joiningDate: new Date("2025-01-01T00:00:00.000Z"),
          status: "ACTIVE",
          email: null,
          phone: null,
        },
      });
    }
    console.log("Seeded sample employees:", employees.length);
  } else {
    console.log("Employees already exist, skipping sample seed.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
