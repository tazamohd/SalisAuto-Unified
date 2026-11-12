import type { Request } from "express";
import { ulid } from "ulid";
import type { PrismaTx } from "../db/prisma.js";
import { redactedFields } from "@salis/shared";

/**
 * One audit row per mutating request (handoff/DATA_MODEL.md `audit_log`,
 * README §"Audit every login").
 */
export async function audit(
  db: PrismaTx,
  req: Request,
  entry: {
    action: string;
    entity: string;
    entityId?: string | null;
    before?: unknown;
    after?: unknown;
  }
): Promise<void> {
  const p = req.principal;
  await db.auditLog.create({
    data: {
      id: ulid(),
      orgId: p?.orgId || null,
      actorId: p?.sub ?? null,
      actorRole: p?.role ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId ?? null,
      before: sanitise(entry.before),
      after: sanitise(entry.after),
      ip: req.ip ?? null,
      userAgent: req.get("user-agent") ?? null,
    },
  });
}

const SECRET_KEYS = new Set([
  "passwordHash",
  "password",
  "totpSecret",
  "refreshTokenHash",
  "codeHash",
  "tokenHash",
]);

/** Never let a secret reach the audit trail — it is widely readable. */
function sanitise(value: unknown): any {
  if (value == null) return undefined;
  return JSON.parse(
    JSON.stringify(value, (k, v) => {
      if (SECRET_KEYS.has(k)) return "[redacted]";
      return typeof v === "bigint" ? v.toString() : v;
    })
  );
}

/**
 * Strips fields this role may not see, per FIELD_RULES in the design data.
 *
 * The mapping from a rule's human label to the actual response keys lives here
 * because the design expresses redaction in domain language ("Part cost /
 * margin"), not field paths.
 */
const RULE_FIELDS: Record<string, string[]> = {
  "Part cost / margin": ["costNet", "margin", "marginPct"],
  "Labour cost rate": ["hourlyRateNet", "labourCostNet"],
  "Employee salary": ["salary", "baseSalary", "netPay", "allowances", "deductions"],
  "Supplier purchase price": ["purchasePrice", "supplierPriceNet"],
  "Customer contact details": ["phone", "email", "address"],
  "Bank account details": ["iban", "bankAccount", "bankName"],
  "Branch P&L": ["branchProfit", "branchPnl"],
};

export function redact<T>(payload: T, role: Parameters<typeof redactedFields>[0]): T {
  const keys = new Set(redactedFields(role).flatMap((f) => RULE_FIELDS[f] ?? []));
  if (keys.size === 0) return payload;
  const walk = (value: any): any => {
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) {
        if (keys.has(k)) continue;
        out[k] = walk(v);
      }
      return out;
    }
    return value;
  };
  return walk(payload) as T;
}
