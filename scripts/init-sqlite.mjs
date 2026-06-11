import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const prismaDir = join(projectRoot, "prisma");
const migrationsDir = join(prismaDir, "migrations");
const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";

function sqliteString(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

function resolveSqlitePath(url) {
  if (!url.startsWith("file:")) {
    throw new Error(`Only SQLite file URLs are supported by this local init script: ${url}`);
  }

  const rawPath = url.slice("file:".length);
  return rawPath.startsWith("/") ? rawPath : resolve(prismaDir, rawPath);
}

function runSqlite(dbPath, sql) {
  return execFileSync("sqlite3", [dbPath, sql], {
    encoding: "utf8"
  }).trim();
}

const dbPath = resolveSqlitePath(databaseUrl);
mkdirSync(dirname(dbPath), { recursive: true });

runSqlite(
  dbPath,
  `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "checksum" TEXT NOT NULL,
    "finished_at" DATETIME,
    "migration_name" TEXT NOT NULL,
    "logs" TEXT,
    "rolled_back_at" DATETIME,
    "started_at" DATETIME NOT NULL DEFAULT current_timestamp,
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0
  );`
);

const migrationNames = existsSync(migrationsDir)
  ? readdirSync(migrationsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
  : [];

for (const migrationName of migrationNames) {
  const migrationPath = join(migrationsDir, migrationName, "migration.sql");
  const applied = runSqlite(
    dbPath,
    `SELECT COUNT(*) FROM "_prisma_migrations" WHERE "migration_name" = ${sqliteString(
      migrationName
    )};`
  );

  if (Number(applied) > 0) {
    console.log(`[db:init] skipped ${migrationName}`);
    continue;
  }

  const migrationSql = readFileSync(migrationPath, "utf8");
  execFileSync("sqlite3", [dbPath], {
    input: migrationSql,
    stdio: ["pipe", "inherit", "inherit"]
  });

  const checksum = createHash("sha256").update(migrationSql).digest("hex");
  runSqlite(
    dbPath,
    `INSERT INTO "_prisma_migrations" (
      "id",
      "checksum",
      "finished_at",
      "migration_name",
      "logs",
      "rolled_back_at",
      "started_at",
      "applied_steps_count"
    ) VALUES (
      ${sqliteString(migrationName)},
      ${sqliteString(checksum)},
      CURRENT_TIMESTAMP,
      ${sqliteString(migrationName)},
      NULL,
      NULL,
      CURRENT_TIMESTAMP,
      1
    );`
  );

  console.log(`[db:init] applied ${migrationName}`);
}

console.log(`[db:init] ready ${dbPath}`);
