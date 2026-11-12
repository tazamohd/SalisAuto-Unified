import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { crudRouter } from "../http/crud.js";
import { requirePerm } from "../auth/middleware.js";
import { badRequest, conflict, handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";
import { audit } from "../domain/audit.js";

export const accountsRouter = crudRouter({
  model: "account",
  module: "accounting",
  label: "Account",
  searchFields: ["code", "name", "nameAr"],
  sortable: ["code", "name", "balance"],
  filterable: ["type", "parentId", "active"],
  defaultSort: "code",
  include: { children: true },
  createSchema: z.object({
    code: z.string().min(1),
    name: z.string().min(1),
    nameAr: z.string().optional(),
    type: z.enum(["Assets", "Liabilities", "Equity", "Revenue", "Expenses"]),
    parentId: z.string().optional(),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    nameAr: z.string().optional(),
    parentId: z.string().nullable().optional(),
    active: z.boolean().optional(),
  }),
});

/** The chart as a tree, which is how ChartOfAccounts renders it. */
accountsRouter.get(
  "/tree",
  requirePerm("accounting", "v"),
  handler(async (req, res) => {
    const rows = await req.db.account.findMany({
      where: { deletedAt: null },
      orderBy: { code: "asc" },
    });
    const byId = new Map(rows.map((r) => [r.id, { ...r, children: [] as unknown[] }]));
    const roots: unknown[] = [];
    for (const row of byId.values()) {
      const parent = row.parentId ? byId.get(row.parentId) : undefined;
      if (parent) parent.children.push(row);
      else roots.push(row);
    }
    res.json(serialiseMoney({ data: roots }));
  })
);

export const journalRouter = crudRouter({
  model: "journalEntry",
  module: "accounting",
  label: "Journal entry",
  searchFields: ["reference", "narration"],
  sortable: ["entryDate", "createdAt", "status"],
  filterable: ["status"],
  defaultSort: "entryDate",
  include: { lines: { include: { account: true } } },
  createSchema: z.object({
    narration: z.string().optional(),
    entryDate: z.coerce.date(),
    sourceRef: z.string().optional(),
  }),
  updateSchema: z.object({
    narration: z.string().optional(),
    entryDate: z.coerce.date().optional(),
  }),
  onCreate: async (req, data) => {
    const year = new Date().getFullYear();
    const like = `JE-${year}-`;
    const last = await req.db.journalEntry.findFirst({
      where: { reference: { startsWith: like } },
      orderBy: { reference: "desc" },
      select: { reference: true },
    });
    const seq = last ? Number(last.reference.slice(like.length)) + 1 : 1;
    return { ...data, reference: `${like}${String(seq).padStart(4, "0")}` };
  },
});

journalRouter.put(
  "/:id/lines",
  requirePerm("accounting", "e"),
  handler(async (req, res) => {
    const lines = z
      .array(
        z.object({
          accountId: z.string(),
          debit: z.number().int().nonnegative().default(0),
          credit: z.number().int().nonnegative().default(0),
          memo: z.string().optional(),
        })
      )
      .min(2)
      .parse(req.body?.lines ?? req.body);

    const entry = await req.db.journalEntry.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!entry) throw notFound("Journal entry");
    if (entry.status !== "draft") throw conflict("A posted entry cannot be edited");

    for (const l of lines) {
      if (l.debit > 0 && l.credit > 0) {
        throw badRequest("A line carries either a debit or a credit, not both");
      }
    }

    const updated = await req.db.journalEntry.update({
      where: { id: entry.id },
      data: {
        lines: {
          deleteMany: {},
          create: lines.map((l) => ({
            id: ulid(),
            accountId: l.accountId,
            debit: BigInt(l.debit),
            credit: BigInt(l.credit),
            memo: l.memo ?? null,
          })),
        },
      },
      include: { lines: true },
    });
    res.json(serialiseMoney(updated));
  })
);

/**
 * Posting is where double entry is enforced: debits must equal credits, and
 * only then do account balances move.
 */
journalRouter.post(
  "/:id/post",
  requirePerm("accounting", "a"),
  handler(async (req, res) => {
    const entry = await req.db.journalEntry.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { lines: true },
    });
    if (!entry) throw notFound("Journal entry");
    if (entry.status !== "draft") throw conflict("Entry is already posted");
    if (entry.lines.length < 2) throw conflict("A journal entry needs at least two lines");

    const debits = entry.lines.reduce((s, l) => s + l.debit, 0n);
    const credits = entry.lines.reduce((s, l) => s + l.credit, 0n);
    if (debits !== credits) {
      throw conflict(
        `Entry does not balance: debits ${debits.toString()} vs credits ${credits.toString()}`
      );
    }

    for (const line of entry.lines) {
      await req.db.account.update({
        where: { id: line.accountId },
        data: { balance: { increment: line.debit - line.credit } },
      });
    }

    const updated = await req.db.journalEntry.update({
      where: { id: entry.id },
      data: { status: "posted", postedAt: new Date(), postedBy: req.principal!.sub },
      include: { lines: true },
    });

    await audit(req.db, req, { action: "post", entity: "journalEntry", entityId: entry.id });
    res.json(serialiseMoney(updated));
  })
);

export const expensesRouter = crudRouter({
  model: "expense",
  module: "accounting",
  label: "Expense",
  searchFields: ["reference", "category", "vendor"],
  sortable: ["incurredAt", "amount", "status"],
  filterable: ["status", "category"],
  defaultSort: "incurredAt",
  createSchema: z.object({
    category: z.string().min(1),
    vendor: z.string().optional(),
    amount: z.number().int().positive().transform((n) => BigInt(n)),
    vatAmount: z.number().int().nonnegative().default(0).transform((n) => BigInt(n)),
    incurredAt: z.coerce.date(),
    receiptFileId: z.string().optional(),
  }),
  updateSchema: z.object({
    category: z.string().optional(),
    vendor: z.string().optional(),
    status: z.enum(["pending", "approved", "rejected", "paid"]).optional(),
  }),
  onCreate: async (req, data) => {
    const like = "EXP-";
    const last = await req.db.expense.findFirst({
      where: { reference: { startsWith: like } },
      orderBy: { reference: "desc" },
      select: { reference: true },
    });
    const seq = last ? Number(last.reference.slice(like.length)) + 1 : 1;
    return { ...data, reference: `${like}${String(seq).padStart(4, "0")}` };
  },
});

/* ------------------------------------------------------------------ *
 * Financial statements
 * ------------------------------------------------------------------ */

export const statementsRouter = Router();

/**
 * Statements are derived from posted journal lines, never from a cached
 * summary — a stale trial balance is worse than a slow one.
 */
async function balancesByType(db: Express.Request["db"], asOf: Date) {
  const rows = await db.journalLine.findMany({
    where: { entry: { status: "posted", entryDate: { lte: asOf }, deletedAt: null } },
    include: { account: { select: { id: true, code: true, name: true, nameAr: true, type: true } } },
  });

  const byAccount = new Map<
    string,
    { code: string; name: string; nameAr: string | null; type: string; debit: bigint; credit: bigint }
  >();
  for (const line of rows) {
    const key = line.account.id;
    const acc = byAccount.get(key) ?? {
      code: line.account.code,
      name: line.account.name,
      nameAr: line.account.nameAr,
      type: line.account.type,
      debit: 0n,
      credit: 0n,
    };
    acc.debit += line.debit;
    acc.credit += line.credit;
    byAccount.set(key, acc);
  }
  return [...byAccount.values()].sort((a, b) => a.code.localeCompare(b.code));
}

statementsRouter.get(
  "/trial-balance",
  requirePerm("accounting", "v"),
  handler(async (req, res) => {
    const { asOf } = z.object({ asOf: z.coerce.date().default(() => new Date()) }).parse(req.query);
    const accounts = await balancesByType(req.db, asOf);
    const debit = accounts.reduce((s, a) => s + a.debit, 0n);
    const credit = accounts.reduce((s, a) => s + a.credit, 0n);
    res.json(
      serialiseMoney({
        asOf,
        rows: accounts.map((a) => ({ ...a, balance: a.debit - a.credit })),
        totals: { debit, credit, balanced: debit === credit },
      })
    );
  })
);

statementsRouter.get(
  "/income",
  requirePerm("accounting", "v"),
  handler(async (req, res) => {
    const { from, to } = z
      .object({
        from: z.coerce.date(),
        to: z.coerce.date().default(() => new Date()),
      })
      .parse(req.query);

    const lines = await req.db.journalLine.findMany({
      where: {
        entry: { status: "posted", entryDate: { gte: from, lte: to }, deletedAt: null },
        account: { type: { in: ["Revenue", "Expenses"] } },
      },
      include: { account: true },
    });

    const revenue = lines
      .filter((l) => l.account.type === "Revenue")
      .reduce((s, l) => s + (l.credit - l.debit), 0n);
    const expenses = lines
      .filter((l) => l.account.type === "Expenses")
      .reduce((s, l) => s + (l.debit - l.credit), 0n);

    res.json(serialiseMoney({ from, to, revenue, expenses, netProfit: revenue - expenses }));
  })
);

statementsRouter.get(
  "/balance-sheet",
  requirePerm("accounting", "v"),
  handler(async (req, res) => {
    const { asOf } = z.object({ asOf: z.coerce.date().default(() => new Date()) }).parse(req.query);
    const accounts = await balancesByType(req.db, asOf);

    const sum = (type: string, sign: 1n | -1n) =>
      accounts
        .filter((a) => a.type === type)
        .reduce((s, a) => s + sign * (a.debit - a.credit), 0n);

    const assets = sum("Assets", 1n);
    const liabilities = sum("Liabilities", -1n);
    const equity = sum("Equity", -1n);

    res.json(
      serialiseMoney({
        asOf,
        assets,
        liabilities,
        equity,
        rows: accounts.filter((a) => ["Assets", "Liabilities", "Equity"].includes(a.type)),
        balanced: assets === liabilities + equity,
      })
    );
  })
);

statementsRouter.get(
  "/cash-flow",
  requirePerm("accounting", "v"),
  handler(async (req, res) => {
    const { from, to } = z
      .object({ from: z.coerce.date(), to: z.coerce.date().default(() => new Date()) })
      .parse(req.query);

    // Cash movement is the net change on cash/bank accounts (code 1xxx).
    const lines = await req.db.journalLine.findMany({
      where: {
        entry: { status: "posted", entryDate: { gte: from, lte: to }, deletedAt: null },
        account: { code: { startsWith: "1" } },
      },
      include: { account: true, entry: { select: { entryDate: true, narration: true } } },
      orderBy: { entry: { entryDate: "asc" } },
    });

    const inflow = lines.reduce((s, l) => s + l.debit, 0n);
    const outflow = lines.reduce((s, l) => s + l.credit, 0n);
    res.json(serialiseMoney({ from, to, inflow, outflow, net: inflow - outflow, movements: lines }));
  })
);
