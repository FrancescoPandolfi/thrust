import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { getDb } from "../lib/db";
import { userAssetSnapshots, users } from "../lib/schema";

type SnapshotRow = {
  userId: string;
  date: string;
  cashValueEur: string;
  realEstateValueEur: string;
};

const DUMP_PATTERN = /^thrust-(\d{4}-\d{2}-\d{2})\.dump$/;

function toCents(raw: string): number {
  const num = Number.parseFloat(raw);
  return Number.isFinite(num) ? Math.round(num * 100) : 0;
}

function centsToNumeric(cents: number): string {
  return (cents / 100).toFixed(2);
}

function parseCopySections(sqlText: string): Map<string, Record<string, string>[]> {
  const tables = new Map<string, Record<string, string>[]>();
  const lines = sqlText.split(/\r?\n/);

  let currentTable: string | null = null;
  let currentCols: string[] = [];

  for (const line of lines) {
    if (currentTable === null) {
      const match = line.match(
        /^COPY\s+public\.([a-z_]+)\s*\(([^)]+)\)\s+FROM\s+stdin;$/,
      );
      if (match) {
        currentTable = match[1];
        currentCols = match[2].split(",").map((col) => col.trim());
        tables.set(currentTable, []);
      }
      continue;
    }

    if (line === "\\.") {
      currentTable = null;
      currentCols = [];
      continue;
    }

    const values = line.split("\t");
    const row: Record<string, string> = {};
    for (let i = 0; i < currentCols.length; i += 1) {
      row[currentCols[i]] = values[i] ?? "";
    }
    tables.get(currentTable)?.push(row);
  }

  return tables;
}

function extractDumpSnapshots(dumpPath: string, date: string): SnapshotRow[] {
  const stdout = execFileSync(
    "pg_restore",
    [
      "--data-only",
      "-t",
      "users",
      "-t",
      "cash_balances",
      "-t",
      "real_estate_assets",
      "-f",
      "-",
      dumpPath,
    ],
    { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 },
  );

  const tables = parseCopySections(stdout);
  const userIds = new Set(
    (tables.get("users") ?? []).map((row) => row.id).filter(Boolean),
  );
  const cashCentsByUser = new Map<string, number>();
  const realEstateCentsByUser = new Map<string, number>();

  for (const row of tables.get("cash_balances") ?? []) {
    if (!row.user_id) continue;
    userIds.add(row.user_id);
    cashCentsByUser.set(
      row.user_id,
      (cashCentsByUser.get(row.user_id) ?? 0) + toCents(row.amount_eur),
    );
  }

  for (const row of tables.get("real_estate_assets") ?? []) {
    if (!row.user_id) continue;
    userIds.add(row.user_id);
    realEstateCentsByUser.set(
      row.user_id,
      (realEstateCentsByUser.get(row.user_id) ?? 0) + toCents(row.value_eur),
    );
  }

  return [...userIds].sort().map((userId) => ({
    userId,
    date,
    cashValueEur: centsToNumeric(cashCentsByUser.get(userId) ?? 0),
    realEstateValueEur: centsToNumeric(realEstateCentsByUser.get(userId) ?? 0),
  }));
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const backupsDir = path.resolve(process.cwd(), "backups");
  const files = readdirSync(backupsDir)
    .map((name) => {
      const match = name.match(DUMP_PATTERN);
      return match ? { name, date: match[1] } : null;
    })
    .filter((entry): entry is { name: string; date: string } => entry !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  const extracted: SnapshotRow[] = [];
  for (const file of files) {
    const rows = extractDumpSnapshots(path.join(backupsDir, file.name), file.date);
    extracted.push(...rows);
  }

  console.log(
    `Parsed ${files.length} dump(s) (${files[0]?.date ?? "none"} .. ${files[files.length - 1]?.date ?? "none"}) -> ${extracted.length} snapshot row(s).`,
  );

  if (dryRun) {
    for (const row of extracted) {
      console.log(
        `  ${row.date} | user=${row.userId.slice(0, 8)} | cash=${row.cashValueEur} | real_estate=${row.realEstateValueEur}`,
      );
    }
    return;
  }

  const db = getDb();
  const existingUsers = new Set(
    (await db.select({ id: users.id }).from(users)).map((row) => row.id),
  );
  const validRows = extracted.filter((row) => existingUsers.has(row.userId));

  if (validRows.length === 0) {
    console.log("No matching user rows to insert.");
    return;
  }

  const inserted = await db
    .insert(userAssetSnapshots)
    .values(validRows)
    .onConflictDoNothing({
      target: [userAssetSnapshots.userId, userAssetSnapshots.date],
    })
    .returning({
      date: userAssetSnapshots.date,
      userId: userAssetSnapshots.userId,
    });

  console.log(
    `Inserted ${inserted.length} new user_asset_snapshots row(s) (${validRows.length - inserted.length} already existed).`,
  );
}

main().catch((error) => {
  console.error("Backfill failed:", error);
  process.exit(1);
});
