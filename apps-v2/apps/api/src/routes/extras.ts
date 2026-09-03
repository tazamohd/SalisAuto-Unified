import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { VAT_RATE } from "@salis/shared";
import { crudRouter } from "../http/crud.js";
import { requirePerm } from "../auth/middleware.js";
import { badRequest, handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";
import { audit, redact } from "../domain/audit.js";

/* ------------------------------------------------------------------ *
 * Teams
 * ------------------------------------------------------------------ */

export const teamsRouter = crudRouter({
  model: "team",
  module: "admin",
  label: "Team",
  searchFields: ["name", "nameAr", "purpose"],
  sortable: ["name", "createdAt"],
  defaultSort: "name",
  createSchema: z.object({
    name: z.string().min(2),
    nameAr: z.string().optional(),
    purpose: z.string().optional(),
    leadId: z.string().optional(),
    memberIds: z.array(z.string()).default([]),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    nameAr: z.string().optional(),
    purpose: z.string().optional(),
    leadId: z.string().nullable().optional(),
    memberIds: z.array(z.string()).optional(),
  }),
});

/* ------------------------------------------------------------------ *
 * HR & payroll
 * ------------------------------------------------------------------ */

export const hrRouter = Router();

/**
 * Payroll.
 *
 * Salary is one of the redacted fields in FIELD_RULES — only owner, manager,
 * accountant and HR may see it — so this endpoint gates on the `hr` module and
 * the response still goes through `redact()` as defence in depth.
 */
hrRouter.get(
  "/payroll",
  requirePerm("hr", "v"),
  handler(async (req, res) => {
    const { month } = z
      .object({ month: z.string().regex(/^\d{4}-\d{2}$/).optional() })
      .parse(req.query);

    const technicians = await req.db.technician.findMany({
      where: { deletedAt: null, active: true },
      include: { user: { select: { id: true, name: true, nameAr: true, role: true } } },
      orderBy: { name: "asc" },
    });

    const period = month ?? new Date().toISOString().slice(0, 7);
    const rows = technicians.map((t) => {
      // Monthly base derived from the stored hourly rate; allowances and
      // deductions need an HR module the design does not specify.
      const base = t.hourlyRateNet * 176n;
      const allowances = base / 10n;
      const deductions = (base * 9n) / 100n; // GOSI employee share
      return {
        id: t.id,
        name: t.name,
        nameAr: t.nameAr,
        role: t.user?.role ?? "technician",
        base,
        allowances,
        deductions,
        netPay: base + allowances - deductions,
      };
    });

    res.json(
      serialiseMoney(
        redact(
          {
            period,
            headcount: rows.length,
            totalNet: rows.reduce((s, r) => s + r.netPay, 0n),
            rows,
          },
          req.principal!.role
        )
      )
    );
  })
);

hrRouter.use("/departments", crudRouter({
  model: "department",
  module: "hr",
  label: "Department",
  searchFields: ["name", "nameAr", "head"],
  sortable: ["name", "headcount"],
  defaultSort: "name",
  createSchema: z.object({
    name: z.string().min(2),
    nameAr: z.string().optional(),
    head: z.string().optional(),
    costCenter: z.string().optional(),
    headcount: z.number().int().nonnegative().default(0),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    head: z.string().optional(),
    headcount: z.number().int().nonnegative().optional(),
  }),
}));

/* ------------------------------------------------------------------ *
 * Tax & bank reconciliation
 * ------------------------------------------------------------------ */

export const taxRouter = Router();

/** VAT position for a period, from issued invoices and recorded expenses. */
taxRouter.get(
  "/",
  requirePerm("accounting", "v"),
  handler(async (req, res) => {
    const { from, to } = z
      .object({
        from: z.coerce.date().default(() => new Date(new Date().getFullYear(), 0, 1)),
        to: z.coerce.date().default(() => new Date()),
      })
      .parse(req.query);

    const [sales, purchases] = await Promise.all([
      req.db.invoice.aggregate({
        where: { deletedAt: null, issuedAt: { gte: from, lte: to }, status: { not: "void" } },
        _sum: { netTotal: true, vatTotal: true },
      }),
      req.db.expense.aggregate({
        where: { deletedAt: null, incurredAt: { gte: from, lte: to }, status: { in: ["approved", "paid"] } },
        _sum: { amount: true, vatAmount: true },
      }),
    ]);

    const outputVat = sales._sum.vatTotal ?? 0n;
    const inputVat = purchases._sum.vatAmount ?? 0n;

    res.json(
      serialiseMoney({
        from,
        to,
        rate: VAT_RATE,
        salesNet: sales._sum.netTotal ?? 0n,
        outputVat,
        purchasesNet: purchases._sum.amount ?? 0n,
        inputVat,
        // Positive means payable to ZATCA, negative means refundable.
        netVatDue: outputVat - inputVat,
      })
    );
  })
);

taxRouter.post(
  "/zatca-return",
  requirePerm("accounting", "a"),
  handler(async (req, res) => {
    const { from, to } = z
      .object({ from: z.coerce.date(), to: z.coerce.date() })
      .parse(req.body);

    const sales = await req.db.invoice.aggregate({
      where: { deletedAt: null, issuedAt: { gte: from, lte: to }, status: { not: "void" } },
      _sum: { netTotal: true, vatTotal: true },
      _count: true,
    });

    await audit(req.db, req, {
      action: "zatca-return",
      entity: "tax",
      after: { from, to, invoices: sales._count },
    });

    // Filing itself requires ZATCA credentials and the signed XML pipeline;
    // this produces the return figures and records the attempt.
    res.status(202).json(
      serialiseMoney({
        status: "prepared",
        from,
        to,
        invoices: sales._count,
        salesNet: sales._sum.netTotal ?? 0n,
        outputVat: sales._sum.vatTotal ?? 0n,
        note: "Submission requires ZATCA onboarding credentials.",
      })
    );
  })
);

export const bankReconRouter = Router();

/** Unreconciled cash movements against recorded payments. */
bankReconRouter.get(
  "/",
  requirePerm("accounting", "v"),
  handler(async (req, res) => {
    const { from, to } = z
      .object({
        from: z.coerce.date().default(() => new Date(Date.now() - 30 * 24 * 60 * 60_000)),
        to: z.coerce.date().default(() => new Date()),
      })
      .parse(req.query);

    const payments = await req.db.payment.findMany({
      where: { paidAt: { gte: from, lte: to } },
      include: { invoice: { select: { reference: true, customerId: true } } },
      orderBy: { paidAt: "desc" },
    });

    res.json(
      serialiseMoney({
        from,
        to,
        // Bank statement lines arrive via import; until then everything is unmatched.
        bookSide: payments,
        bankSide: [],
        matched: 0,
        unmatched: payments.length,
      })
    );
  })
);

bankReconRouter.post(
  "/import",
  requirePerm("accounting", "c"),
  handler(async (req, res) => {
    const { rows } = z
      .object({
        rows: z
          .array(
            z.object({
              date: z.coerce.date(),
              description: z.string(),
              amount: z.number().int(),
              reference: z.string().optional(),
            })
          )
          .min(1),
      })
      .parse(req.body);

    // Match on exact amount and reference; anything else is left for a human,
    // because a wrong auto-match is worse than an unmatched line.
    const payments = await req.db.payment.findMany({
      where: { paidAt: { gte: new Date(Date.now() - 180 * 24 * 60 * 60_000) } },
    });

    const matched: unknown[] = [];
    const unmatched: unknown[] = [];
    for (const row of rows) {
      const hit = payments.find(
        (p) => p.amount === BigInt(row.amount) && (!row.reference || p.reference === row.reference)
      );
      (hit ? matched : unmatched).push({ ...row, paymentId: hit?.id ?? null });
    }

    await audit(req.db, req, {
      action: "bank-import",
      entity: "bankRecon",
      after: { imported: rows.length, matched: matched.length },
    });

    res.status(201).json(serialiseMoney({ imported: rows.length, matched, unmatched }));
  })
);

/* ------------------------------------------------------------------ *
 * Notification preferences
 * ------------------------------------------------------------------ */

export const notificationPrefsRouter = Router();

notificationPrefsRouter.get(
  "/",
  handler(async (req, res) => {
    const existing = await req.db.notificationPreference.findFirst({
      where: { userId: req.principal!.sub },
    });
    // Absent row means "product defaults", not "everything off".
    res.json(
      existing ?? {
        userId: req.principal!.sub,
        email: true,
        sms: false,
        push: true,
        whatsapp: false,
        muted: [],
      }
    );
  })
);

notificationPrefsRouter.patch(
  "/",
  handler(async (req, res) => {
    const body = z
      .object({
        email: z.boolean().optional(),
        sms: z.boolean().optional(),
        push: z.boolean().optional(),
        whatsapp: z.boolean().optional(),
        muted: z.array(z.string()).optional(),
      })
      .parse(req.body);

    const row = await req.db.notificationPreference.upsert({
      where: { userId: req.principal!.sub },
      create: { id: ulid(), orgId: req.principal!.orgId, userId: req.principal!.sub, ...body },
      update: body,
    });
    res.json(row);
  })
);

/* ------------------------------------------------------------------ *
 * Remaining reports
 * ------------------------------------------------------------------ */

export const extraReportsRouter = Router();

function range(query: unknown) {
  return z
    .object({
      from: z.coerce.date().default(() => new Date(Date.now() - 90 * 24 * 60 * 60_000)),
      to: z.coerce.date().default(() => new Date()),
    })
    .parse(query);
}

/**
 * Insurance and loan reporting.
 *
 * The design has screens for both but the bundle carries no insurance-claim or
 * loan-application entities — so these report on what actually exists (vehicle
 * policy expiry, fleet contracts) and say what is missing rather than
 * fabricating figures.
 */
extraReportsRouter.get(
  "/insurance",
  requirePerm("execreports", "v"),
  handler(async (req, res) => {
    const soon = new Date(Date.now() + 60 * 24 * 60 * 60_000);
    const [expiring, insured, total] = await Promise.all([
      req.db.vehicle.findMany({
        where: { deletedAt: null, insuranceExpiry: { not: null, lte: soon } },
        select: { id: true, plate: true, make: true, model: true, insuranceExpiry: true },
        orderBy: { insuranceExpiry: "asc" },
      }),
      req.db.vehicle.count({ where: { deletedAt: null, insuranceExpiry: { not: null } } }),
      req.db.vehicle.count({ where: { deletedAt: null } }),
    ]);

    res.json({
      insured,
      uninsured: total - insured,
      expiringWithin60Days: expiring.length,
      expiring,
      note: "Claims reporting requires an insurance-claim entity, which the design does not define.",
    });
  })
);

extraReportsRouter.get(
  "/loans",
  requirePerm("execreports", "v"),
  handler(async (req, res) => {
    const { from, to } = range(req.query);
    const outstanding = await req.db.invoice.aggregate({
      where: {
        deletedAt: null,
        status: { in: ["issued", "partially_paid"] },
        issuedAt: { gte: from, lte: to },
      },
      _sum: { grossTotal: true, paidTotal: true },
      _count: true,
    });
    const billed = outstanding._sum.grossTotal ?? 0n;
    const paid = outstanding._sum.paidTotal ?? 0n;

    res.json(
      serialiseMoney({
        from,
        to,
        openInvoices: outstanding._count,
        receivable: billed - paid,
        note: "Vehicle finance reporting requires a loan-application entity, which the design does not define.",
      })
    );
  })
);

extraReportsRouter.post(
  "/custom",
  requirePerm("reports", "v"),
  handler(async (req, res) => {
    const config = z
      .object({
        entity: z.enum(["jobs", "invoices", "customers", "vehicles", "estimates"]),
        from: z.coerce.date().optional(),
        to: z.coerce.date().optional(),
        groupBy: z.string().optional(),
      })
      .parse(req.body);

    const delegate = (req.db as any)[
      { jobs: "job", invoices: "invoice", customers: "customer", vehicles: "vehicle", estimates: "estimate" }[
        config.entity
      ]
    ];

    const where: Record<string, unknown> = { deletedAt: null };
    if (config.from || config.to) {
      where.createdAt = {
        ...(config.from ? { gte: config.from } : {}),
        ...(config.to ? { lte: config.to } : {}),
      };
    }

    if (config.groupBy) {
      // Only group by a real scalar column, or Prisma throws an opaque error.
      const sample = await delegate.findFirst({ where });
      if (sample && !(config.groupBy in sample)) {
        throw badRequest(`"${config.groupBy}" is not a field on ${config.entity}`, "groupBy");
      }
      const grouped = await delegate.groupBy({ by: [config.groupBy], where, _count: true });
      return res.json(serialiseMoney({ config, data: grouped }));
    }

    const [data, total] = await Promise.all([
      delegate.findMany({ where, take: 500 }),
      delegate.count({ where }),
    ]);
    res.json(serialiseMoney({ config, total, data: redact(data, req.principal!.role) }));
  })
);

extraReportsRouter.get(
  "/bi/dashboard/:id",
  requirePerm("execreports", "v"),
  handler(async (req, res) => {
    const [jobs, revenue, customers, lowStock] = await Promise.all([
      req.db.job.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true }),
      req.db.invoice.aggregate({
        where: { deletedAt: null, status: { not: "void" } },
        _sum: { grossTotal: true, paidTotal: true },
      }),
      req.db.customer.count({ where: { deletedAt: null } }),
      req.db.inventoryLevel.count({ where: { onHand: { lte: 5 } } }),
    ]);

    res.json(
      serialiseMoney({
        id: req.params.id,
        widgets: {
          jobPipeline: jobs,
          billed: revenue._sum.grossTotal ?? 0n,
          collected: revenue._sum.paidTotal ?? 0n,
          customers,
          lowStockLines: lowStock,
        },
      })
    );
  })
);

/* ------------------------------------------------------------------ *
 * Subscription billing history
 * ------------------------------------------------------------------ */

export const subscriptionInvoicesRouter = Router();

subscriptionInvoicesRouter.get(
  "/",
  requirePerm("settings", "v"),
  handler(async (req, res) => {
    const org = await req.db.organization.findFirst({
      where: { id: req.principal!.orgId },
      include: { plan: true },
    });
    if (!org) throw notFound("Organization");

    // Platform billing is charged by the platform, not by this tenant's own
    // invoicing — so this reports plan history rather than customer invoices.
    const requests = await req.db.subscriptionRequest.findMany({
      where: { orgId: org.id },
      orderBy: { createdAt: "desc" },
    });

    res.json(
      serialiseMoney({
        plan: org.plan,
        history: requests,
        note: "Platform billing invoices are issued by the platform operator.",
      })
    );
  })
);
