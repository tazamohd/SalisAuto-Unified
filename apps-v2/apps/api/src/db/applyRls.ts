/**
 * Applies prisma/rls.sql.
 *
 * Prisma Migrate does not manage policies, so this runs after every deploy.
 * It is idempotent — every statement is CREATE OR REPLACE or DROP-then-CREATE.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { env } from "../env.js";
import { logger } from "../logger.js";

const here = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(resolve(here, "../../prisma/rls.sql"), "utf8");

/**
 * Creating policies is a DDL operation on tables owned by the migration role,
 * so this connects as the owner (DIRECT_URL) — the runtime `salis_app` role has
 * no rights over the schema, which is exactly the point.
 */
const prisma = new PrismaClient({
  datasources: { db: { url: env.DIRECT_URL ?? env.DATABASE_URL } },
});

/**
 * Splits the file into statements.
 *
 * A naive split on ";" would tear apart the `DO $$ … $$;` block and the
 * function bodies, so dollar-quoted regions are tracked and their semicolons
 * ignored.
 */
function statements(text: string): string[] {
  const out: string[] = [];
  let buf = "";
  let tag: string | null = null;

  for (let i = 0; i < text.length; i++) {
    if (tag) {
      buf += text[i];
      if (text.startsWith(tag, i)) {
        buf += text.slice(i + 1, i + tag.length);
        i += tag.length - 1;
        tag = null;
      }
      continue;
    }

    const dollar = /^\$[A-Za-z_]*\$/.exec(text.slice(i));
    if (dollar) {
      tag = dollar[0];
      buf += tag;
      i += tag.length - 1;
      continue;
    }

    if (text[i] === "-" && text[i + 1] === "-") {
      const nl = text.indexOf("\n", i);
      i = nl < 0 ? text.length : nl;
      buf += "\n";
      continue;
    }

    if (text[i] === ";") {
      if (buf.trim()) out.push(buf.trim());
      buf = "";
      continue;
    }

    buf += text[i];
  }

  if (buf.trim()) out.push(buf.trim());
  return out;
}

async function main() {
  const stmts = statements(sql);
  for (const stmt of stmts) {
    await prisma.$executeRawUnsafe(stmt);
  }
  logger.info({ statements: stmts.length }, "row-level security policies applied");
}

main()
  .catch((err) => {
    logger.error({ err }, "failed to apply RLS");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
