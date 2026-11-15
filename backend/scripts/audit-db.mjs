import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const args = process.argv.slice(2);
let prisma;

try {
  if (args.some((arg) => !["--json", "--help"].includes(arg))) {
    throw new Error("USAGE");
  }
  if (args.includes("--help")) {
    console.log("Usage: npm run db:audit -- [--json]");
    console.log("Build first: npm run db:generate && npm run build");
    console.log("Read-only checks of Room and Booking using DATABASE_URL.");
    console.log(
      "Exit codes: 0 = passed, 1 = findings, 2 = could not complete.",
    );
  } else {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL");
    let auditDatabase;
    try {
      ({ auditDatabase } =
        await import("../dist/maintenance/database-audit.js"));
    } catch {
      throw new Error("BUILD");
    }
    prisma = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        options: "-c timezone=UTC -c default_transaction_read_only=on",
        connectionTimeoutMillis: 5000,
        max: 1,
      }),
    });
    const report = await auditDatabase(prisma);
    if (args.includes("--json")) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`M4 database audit: ${report.ok ? "PASS" : "FINDINGS"}`);
      console.log(`Snapshot: ${report.checkedAt}`);
      console.log(
        `Scanned ${report.roomsScanned} rooms and ${report.bookingsScanned} bookings.`,
      );
      for (const check of report.checks) {
        console.log(
          `${check.affectedCount ? "FAIL" : "PASS"} ${check.code}: ${check.affectedCount}`,
        );
        if (check.sampleIds.length)
          console.log(`  Sample IDs: ${check.sampleIds.join(", ")}`);
      }
      console.log(
        "No records were changed. Samples are limited to 10 IDs per check.",
      );
    }
    process.exitCode = report.ok ? 0 : 1;
  }
} catch (error) {
  const messages = {
    USAGE: "Unknown option. Run npm run db:audit -- --help.",
    DATABASE_URL: "Set DATABASE_URL for the database to inspect.",
    BUILD: "Build the backend first: npm run db:generate && npm run build.",
  };
  // Raw database errors can contain credentials or record data. Keep stderr safe.
  console.error(
    messages[error.message] ??
      "Audit could not complete. Check database access, migrations, and query timeouts.",
  );
  process.exitCode = 2;
} finally {
  await prisma?.$disconnect();
}
