import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { requireAnyPerm, requirePerm } from "../auth/middleware.js";
import { crudRouter } from "../http/crud.js";
import { badRequest, conflict, handler, notFound } from "../http/errors.js";
import { assertQcSegregation, assertTransition } from "../domain/jobState.js";
import { invoiceHash, serialiseMoney, totals, zatcaQr } from "../domain/money.js";
import { arabicNote, renderPdf } from "../domain/pdf.js";
import { audit } from "../domain/audit.js";
import { env } from "../env.js";
import type { PrismaTx } from "../db/prisma.js";

/* ------------------------------------------------------------------ *
 * Standard account codes (from chart of accounts seed)
 * ------------------------------------------------------------------ */

const ACCOUNTS = {
  CASH_BANK: "1000",
  ACCOUNTS_RECEIVABLE: "1100",
  INVENTORY: "1200",
  FIXED_ASSETS: "1300",
  ACCOUNTS_PAYABLE: "2000",
  VAT_PAYABLE: "2100",
  OWNERS_EQUITY: "3000",
  SERVICE_REVENUE: "4000",
  COST_OF_SERVICES: "5000",
  OPERATING_EXPENSES: "6000",
} as const;

async function getAccountId(db: PrismaTx, orgId: string, code: string): Promise<string> {
  const account = await db.account.findFirst({
    where: { orgId, code, deletedAt: null },
    select: { id: true },
  });
  if (!account) throw new Error(`Account ${code} not found for org ${orgId}`);
  return account.id;
}

async function nextJournalReference(db: PrismaTx, prefix: string): Promise<string> {
  const year = new Date().getFullYear();
  const like = `${prefix}-${year}-`;
  const last = await db.journalEntry.findFirst({
    where: { reference: { startsWith: like } },
    orderBy: { reference: "desc" },
    select: { reference: true },
  });
  const seq = last ? Number(String(last.reference).slice(like.length)) + 1 : 1;
  return `${like}${String(seq).padStart(4, "0")}`;
}

/**
 * Creates a journal entry to record an issued invoice.
 * Debit: Accounts Receivable (asset, increases with debit)
 * Credit: Service Revenue (revenue, increases with credit)
 * Credit: VAT Payable (liability, increases with credit)
 */
async function createInvoiceJournalEntry(
  db: PrismaTx,
  req: Request,
  invoice: { id: string; reference: string; orgId: string; customerId: string; netTotal: bigint; vatTotal: bigint; grossTotal: bigint }
): Promise<void> {
  const arAccountId = await getAccountId(db, invoice.orgId, ACCOUNTS.ACCOUNTS_RECEIVABLE);
  const revenueAccountId = await getAccountId(db, invoice.orgId, ACCOUNTS.SERVICE_REVENUE);
  const vatAccountId = await getAccountId(db, invoice.orgId, ACCOUNTS.VAT_PAYABLE);

  const reference = await nextJournalReference(db, "JE");

  const entry = await db.journalEntry.create({
    data: {
      id: ulid(),
      orgId: invoice.orgId,
      reference,
      narration: `Invoice ${invoice.reference}`,
      entryDate: new Date(),
      status: "posted",
      postedAt: new Date(),
      postedBy: req.principal!.sub,
      sourceRef: invoice.id,
      lines: {
        create: [
          // Debit Accounts Receivable (debit increases assets)
          { id: ulid(), accountId: arAccountId, debit: invoice.grossTotal, credit: 0n },
          // Credit Service Revenue (credit increases revenue)
          { id: ulid(), accountId: revenueAccountId, debit: 0n, credit: invoice.netTotal },
          // Credit VAT Payable (credit increases liabilities)
          { id: ulid(), accountId: vatAccountId, debit: 0n, credit: invoice.vatTotal },
        ],
      },
    },
  });

  await audit(db, req, {
    action: "journal_entry_posted",
    entity: "journalEntry",
    entityId: entry.id,
    after: { sourceRef: invoice.id, sourceType: "invoice", amount: invoice.grossTotal.toString() },
  });
}

/**
 * Creates a journal entry to record a payment received against an invoice.
 * Debit: Cash/Bank (asset, increases with debit)
 * Credit: Accounts Receivable (asset, decreases with credit)
 */
async function createPaymentJournalEntry(
  db: PrismaTx,
  req: Request,
  payment: { id: string; invoiceId: string; orgId: string; amount: bigint; method: string },
  invoiceRef: string
): Promise<void> {
  const cashAccountId = await getAccountId(db, payment.orgId, ACCOUNTS.CASH_BANK);
  const arAccountId = await getAccountId(db, payment.orgId, ACCOUNTS.ACCOUNTS_RECEIVABLE);

  const reference = await nextJournalReference(db, "JE");

  const entry = await db.journalEntry.create({
    data: {
      id: ulid(),
      orgId: payment.orgId,
      reference,
      narration: `Payment received for invoice ${invoiceRef} via ${payment.method}`,
      entryDate: new Date(),
      status: "posted",
      postedAt: new Date(),
      postedBy: req.principal!.sub,
      sourceRef: payment.id,
      lines: {
        create: [
          // Debit Cash/Bank (debit increases assets)
          { id: ulid(), accountId: cashAccountId, debit: payment.amount, credit: 0n },
          // Credit Accounts Receivable (credit decreases assets)
          { id: ulid(), accountId: arAccountId, debit: 0n, credit: payment.amount },
        ],
      },
    },
  });

  await audit(db, req, {
    action: "journal_entry_posted",
    entity: "journalEntry",
    entityId: entry.id,
    after: { sourceRef: payment.id, sourceType: "payment", amount: payment.amount.toString() },
  });
}

/* ------------------------------------------------------------------ *
 * Reference numbers
 * ------------------------------------------------------------------ */

/**
 * Human-facing references (JOB-2026-0142). Sequential per org per year, taken
 * inside the request transaction so two concurrent creates cannot collide.
 */
async function nextReference(db: PrismaTx, model: "job" | "estimate" | "invoice" | "receipt", prefix: string) {
  const year = new Date().getFullYear();
  const like = `${prefix}-${year}-`;
  const last = await (db as any)[model].findFirst({
    where: { reference: { startsWith: like } },
    orderBy: { reference: "desc" },
    select: { reference: true },
  });
  const seq = last ? Number(String(last.reference).slice(like.length)) + 1 : 1;
  return `${like}${String(seq).padStart(4, "0")}`;
}

/* ------------------------------------------------------------------ *
 * Jobs
 * ------------------------------------------------------------------ */

export const jobsRouter = crudRouter({
  model: "job",
  module: "jobcards",
  label: "Job card",
  searchFields: ["reference", "complaint", "bay"],
  sortable: ["createdAt", "openedAt", "promisedAt", "status", "priority"],
  filterable: ["status", "priority", "branchId", "technicianId", "customerId", "vehicleId"],
  defaultSort: "openedAt",
  include: {
    customer: true,
    vehicle: true,
    technician: true,
    advisor: { select: { id: true, name: true, role: true } },
    transitions: { orderBy: { at: "asc" } },
    estimates: { include: { lines: true } },
    invoices: true,
  },
  createSchema: z.object({
    customerId: z.string(),
    vehicleId: z.string(),
    serviceType: z.string(),
    branchId: z.string().optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    bay: z.string().optional(),
    complaint: z.string().optional(),
    odometerIn: z.number().int().nonnegative().optional(),
    promisedAt: z.coerce.date().optional(),
    advisorId: z.string().optional(),
    technicianId: z.string().optional(),
  }),
  updateSchema: z.object({
    serviceType: z.string().optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    bay: z.string().optional(),
    complaint: z.string().optional(),
    odometerOut: z.number().int().nonnegative().optional(),
    promisedAt: z.coerce.date().optional(),
    technicianId: z.string().nullable().optional(),
    // `status` is deliberately absent — see POST /jobs/:id/transition.
  }),
  onCreate: async (req, data) => ({
    ...data,
    reference: await nextReference(req.db, "job", "JOB"),
    branchId: data.branchId ?? req.principal!.branchId,
    advisorId: data.advisorId ?? req.principal!.sub,
  }),
});

/**
 * The only way to move a job card. The server owns the state machine, so a
 * client cannot skip QC by PATCHing `status` (handoff/FLOW_SPEC.md).
 */
jobsRouter.post(
  "/:id/transition",
  // Edit *or* approve — the QC role holds only "va" but owns the QC gate.
  requireAnyPerm("jobcards", ["e", "a"]),
  handler(async (req, res) => {
    const { to, note } = z
      .object({
        to: z.enum([
          "checkin", "inspection", "estimate", "approval",
          "repair", "qc", "delivery", "invoiced", "closed", "cancelled",
        ]),
        note: z.string().max(1000).optional(),
      })
      .parse(req.body);

    const job = await req.db.job.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { technician: { select: { userId: true } } },
    });
    if (!job) throw notFound("Job card");

    assertTransition(job.status, to, req.principal!.role);
    assertQcSegregation({
      to,
      actorId: req.principal!.sub,
      jobTechnicianUserId: job.technician?.userId,
    });

    const updated = await req.db.job.update({
      where: { id: job.id },
      data: {
        status: to,
        closedAt: to === "closed" ? new Date() : job.closedAt,
        updatedBy: req.principal!.sub,
        version: { increment: 1 },
        transitions: {
          create: {
            id: ulid(),
            fromState: job.status,
            toState: to,
            actorId: req.principal!.sub,
            actorRole: req.principal!.role,
            note: note ?? null,
          },
        },
      },
      include: { transitions: { orderBy: { at: "asc" } } },
    });

    await audit(req.db, req, {
      action: `transition:${job.status}->${to}`,
      entity: "job",
      entityId: job.id,
      before: { status: job.status },
      after: { status: to },
    });

    res.json(serialiseMoney(updated));
  })
);

jobsRouter.post(
  "/:id/assign",
  requirePerm("jobcards", "e"),
  handler(async (req, res) => {
    const { techId } = z.object({ techId: z.string() }).parse(req.body);

    const tech = await req.db.technician.findFirst({ where: { id: techId, deletedAt: null } });
    if (!tech) throw notFound("Technician");

    const job = await req.db.job.update({
      where: { id: req.params.id },
      data: { technicianId: techId, updatedBy: req.principal!.sub, version: { increment: 1 } },
    });
    await audit(req.db, req, { action: "assign", entity: "job", entityId: job.id, after: { techId } });
    res.json(serialiseMoney(job));
  })
);

/**
 * Registers an inspection photo or document against a job card.
 *
 * The bytes go straight to object storage via the signed URL from
 * `POST /files/upload`; this only links the resulting file to the job, so a
 * 20MB photo never travels through the API.
 */
jobsRouter.post(
  "/:id/upload",
  requirePerm("jobcards", "e"),
  handler(async (req, res) => {
    const { fileIds } = z.object({ fileIds: z.array(z.string()).min(1) }).parse(req.body);

    const job = await req.db.job.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!job) throw notFound("Job card");

    const { count } = await req.db.fileObject.updateMany({
      where: { id: { in: fileIds } },
      data: { jobId: job.id },
    });
    if (count !== fileIds.length) {
      throw badRequest("One or more file ids do not exist in this tenant", "fileIds");
    }

    const files = await req.db.fileObject.findMany({ where: { jobId: job.id } });
    await audit(req.db, req, { action: "attach", entity: "job", entityId: job.id, after: { fileIds } });
    res.status(201).json({ data: files });
  })
);

/* ------------------------------------------------------------------ *
 * Appointments
 * ------------------------------------------------------------------ */

export const appointmentsRouter = crudRouter({
  model: "appointment",
  module: "appointments",
  label: "Appointment",
  searchFields: ["serviceType", "bay", "notes"],
  sortable: ["scheduledAt", "createdAt", "status"],
  filterable: ["status", "branchId", "customerId", "technicianId"],
  defaultSort: "scheduledAt",
  include: { customer: true, vehicle: true },
  createSchema: z.object({
    customerId: z.string().optional(),
    vehicleId: z.string().optional(),
    serviceType: z.string(),
    scheduledAt: z.coerce.date(),
    durationMins: z.number().int().positive().default(60),
    branchId: z.string().optional(),
    bay: z.string().optional(),
    technicianId: z.string().optional(),
    notes: z.string().optional(),
  }),
  updateSchema: z.object({
    serviceType: z.string().optional(),
    scheduledAt: z.coerce.date().optional(),
    durationMins: z.number().int().positive().optional(),
    status: z
      .enum(["requested", "confirmed", "arrived", "no_show", "cancelled", "completed"])
      .optional(),
    bay: z.string().optional(),
    technicianId: z.string().nullable().optional(),
    notes: z.string().optional(),
  }),
  onCreate: async (req, data) => ({ ...data, branchId: data.branchId ?? req.principal!.branchId }),
});

/** Calendar view — the range query the AppointmentCalendar screen needs. */
appointmentsRouter.get(
  "/calendar",
  requirePerm("appointments", "v"),
  handler(async (req, res) => {
    const { from, to, branchId } = z
      .object({
        from: z.coerce.date(),
        to: z.coerce.date(),
        branchId: z.string().optional(),
      })
      .parse(req.query);

    if (to < from) throw badRequest("`to` must be after `from`", "to");

    const rows = await req.db.appointment.findMany({
      where: {
        deletedAt: null,
        scheduledAt: { gte: from, lte: to },
        ...(branchId ? { branchId } : {}),
      },
      orderBy: { scheduledAt: "asc" },
      include: { customer: { select: { id: true, name: true, nameAr: true, phone: true } }, vehicle: true },
    });
    res.json(serialiseMoney({ data: rows, from, to }));
  })
);

/* ------------------------------------------------------------------ *
 * Estimates
 * ------------------------------------------------------------------ */

export const estimatesRouter = crudRouter({
  model: "estimate",
  module: "estimates",
  label: "Estimate",
  searchFields: ["reference"],
  sortable: ["createdAt", "status", "grossTotal"],
  filterable: ["status", "customerId", "jobId"],
  include: { lines: { orderBy: { sortOrder: "asc" } }, customer: true, vehicle: true },
  createSchema: z.object({
    customerId: z.string(),
    vehicleId: z.string().optional(),
    jobId: z.string().optional(),
    expiresAt: z.coerce.date().optional(),
  }),
  updateSchema: z.object({
    status: z.enum(["draft", "sent", "awaiting_customer", "declined", "expired"]).optional(),
    expiresAt: z.coerce.date().optional(),
  }),
  onCreate: async (req, data) => ({
    ...data,
    reference: await nextReference(req.db, "estimate", "EST"),
  }),
});

const lineInput = z.object({
  kind: z.enum(["part", "labour", "fee"]),
  partNumber: z.string().optional(),
  description: z.string().min(1),
  descriptionAr: z.string().optional(),
  qty: z.number().int().positive().default(1),
  /** Net unit price in halalas. */
  unitNet: z.number().int().nonnegative(),
  urgency: z.enum(["critical", "required", "advisory"]).default("advisory"),
  note: z.string().optional(),
});

/** Replaces the estimate's lines and recomputes totals from them. */
estimatesRouter.put(
  "/:id/lines",
  requirePerm("estimates", "e"),
  handler(async (req, res) => {
    const lines = z.array(lineInput).parse(req.body?.lines ?? req.body);

    const estimate = await req.db.estimate.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!estimate) throw notFound("Estimate");
    if (estimate.status === "approved") throw conflict("An approved estimate cannot be edited");

    const t = totals(lines);
    const updated = await req.db.estimate.update({
      where: { id: estimate.id },
      data: {
        netTotal: t.net,
        vatTotal: t.vat,
        grossTotal: t.gross,
        updatedBy: req.principal!.sub,
        version: { increment: 1 },
        lines: {
          deleteMany: {},
          create: lines.map((l, i) => ({
            id: ulid(),
            ...l,
            unitNet: BigInt(l.unitNet),
            sortOrder: i,
          })),
        },
      },
      include: { lines: { orderBy: { sortOrder: "asc" } } },
    });

    await audit(req.db, req, { action: "replace-lines", entity: "estimate", entityId: estimate.id });
    res.json(serialiseMoney(updated));
  })
);

estimatesRouter.post(
  "/:id/send-for-customer-approval",
  requirePerm("estimates", "e"),
  handler(async (req, res) => {
    const estimate = await req.db.estimate.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { customer: true },
    });
    if (!estimate) throw notFound("Estimate");
    if (estimate.grossTotal === 0n) throw conflict("Add at least one line before sending");

    const updated = await req.db.estimate.update({
      where: { id: estimate.id },
      data: {
        status: "awaiting_customer",
        expiresAt: estimate.expiresAt ?? new Date(Date.now() + 7 * 24 * 60 * 60_000),
      },
    });

    await audit(req.db, req, {
      action: "send-for-approval",
      entity: "estimate",
      entityId: estimate.id,
    });
    res.json(serialiseMoney(updated));
  })
);

/**
 * The customer's itemised sign-off.
 *
 * Totals are recomputed from the approved lines server-side. The design had a
 * stale-closure bug here where deselected lines could still be billed — doing
 * the arithmetic on the server means the client cannot get it wrong at all.
 */
estimatesRouter.post(
  "/:id/customer-approve",
  requirePerm("estimates", "v"),
  handler(async (req, res) => {
    const body = z
      .object({
        approvedLineIds: z.array(z.string()).min(1),
        signatureFileId: z.string().optional(),
        via: z.enum(["portal", "in_person", "link"]).default("portal"),
      })
      .parse(req.body);

    const estimate = await req.db.estimate.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { lines: true },
    });
    if (!estimate) throw notFound("Estimate");
    if (estimate.status === "approved") throw conflict("Already approved");
    if (estimate.expiresAt && estimate.expiresAt < new Date()) {
      throw conflict("This estimate has expired — ask the workshop to reissue it");
    }

    const approved = new Set(body.approvedLineIds);
    const unknown = body.approvedLineIds.filter((id) => !estimate.lines.some((l) => l.id === id));
    if (unknown.length) throw badRequest(`Unknown line ids: ${unknown.join(", ")}`);

    const kept = estimate.lines.filter((l) => approved.has(l.id));
    const t = totals(kept);
    const partial = kept.length < estimate.lines.length;

    const updated = await req.db.estimate.update({
      where: { id: estimate.id },
      data: {
        status: partial ? "partially_approved" : "approved",
        approvedAt: new Date(),
        approvedVia: body.via,
        signatureFileId: body.signatureFileId ?? null,
        netTotal: t.net,
        vatTotal: t.vat,
        grossTotal: t.gross,
        version: { increment: 1 },
      },
      include: { lines: true },
    });

    await req.db.estimateLine.updateMany({
      where: { estimateId: estimate.id },
      data: { approved: false },
    });
    await req.db.estimateLine.updateMany({
      where: { estimateId: estimate.id, id: { in: body.approvedLineIds } },
      data: { approved: true },
    });

    await audit(req.db, req, {
      action: "customer-approve",
      entity: "estimate",
      entityId: estimate.id,
      before: { total: estimate.grossTotal.toString() },
      after: { total: t.gross.toString(), approvedLines: kept.length },
    });

    res.json(serialiseMoney(updated));
  })
);

/* ------------------------------------------------------------------ *
 * Invoices
 * ------------------------------------------------------------------ */

const invoiceLineInput = z.object({
  kind: z.enum(["part", "labour", "fee"]),
  partSku: z.string().optional(),
  description: z.string().min(1),
  descriptionAr: z.string().optional(),
  /** Quantity may be fractional — 1.5 hours of labour is a line. */
  qty: z.number().positive(),
  /** Net unit price in halalas. VAT is never sent by the client. */
  unitPriceHalalas: z.number().int().nonnegative(),
});

export const invoicesRouter = crudRouter({
  model: "invoice",
  module: "invoices",
  label: "Invoice",
  searchFields: ["reference"],
  sortable: ["createdAt", "issuedAt", "dueAt", "grossTotal", "status"],
  filterable: ["status", "customerId", "jobId"],
  include: { lines: { orderBy: { sortOrder: "asc" } }, payments: true, customer: true },
  createSchema: z.object({
    customerId: z.string().optional(),
    customerName: z.string().optional(),
    jobId: z.string().optional(),
    vehicleId: z.string().optional(),
    dueDate: z.string().optional(),
    buyerVatNumber: z.string().optional(),
    notes: z.string().optional(),
    lines: z.array(invoiceLineInput).min(1).max(500).optional(),
    discountHalalas: z.number().int().nonnegative().default(0),
  }),
  updateSchema: z.object({
    dueDate: z.string().optional(),
    buyerVatNumber: z.string().optional(),
    notes: z.string().optional(),
    discountHalalas: z.number().int().nonnegative().optional(),
  }),
  onCreate: async (req, data) => {
    const reference = await nextReference(req.db, "invoice", "INV");
    const lines = (data.lines as z.infer<typeof invoiceLineInput>[] | undefined) ?? [];
    const discountHalalas = (data.discountHalalas as number) ?? 0;

    let customerId = data.customerId as string | undefined;
    if (!customerId && data.customerName) {
      const customer = await req.db.customer.findFirst({
        where: { orgId: req.principal!.orgId, name: data.customerName as string, deletedAt: null },
        select: { id: true },
      });
      if (customer) customerId = customer.id;
    }
    if (!customerId) throw badRequest("Customer is required. Provide customerId or a matching customerName.");

    const dueAt = data.dueDate
      ? new Date(data.dueDate as string)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    if (lines.length === 0) {
      return { ...data, reference, customerId, dueAt };
    }

    // Compute subtotal from lines
    const subtotal = lines.reduce(
      (sum, l) => sum + BigInt(l.qty) * BigInt(l.unitPriceHalalas),
      0n
    );
    // Discount is capped at subtotal
    const discount = BigInt(Math.min(Math.max(discountHalalas, 0), Number(subtotal)));
    // Net after discount is the taxable amount
    const netAfterDiscount = subtotal - discount;
    // VAT computed on discounted net (ZATCA requirement)
    const vat = (netAfterDiscount * BigInt(VAT_RATE_BP) + 5000n) / 10000n;

    return {
      ...data,
      reference,
      customerId,
      dueAt,
      netTotal: netAfterDiscount,
      vatTotal: vat,
      grossTotal: netAfterDiscount + vat,
      lines: {
        create: lines.map((l, i) => ({
          id: ulid(),
          kind: l.kind,
          partNumber: l.partSku ?? null,
          description: l.description,
          descriptionAr: l.descriptionAr ?? null,
          qty: l.qty,
          unitNet: BigInt(l.unitPriceHalalas),
          sortOrder: i,
        })),
      },
    };
  },
  onUpdate: async (req, _id, data) => {
    const { dueDate, ...rest } = data as { dueDate?: string; [key: string]: unknown };
    return {
      ...rest,
      ...(dueDate ? { dueAt: new Date(dueDate) } : {}),
    };
  },
});

invoicesRouter.put(
  "/:id/lines",
  requirePerm("invoices", "e"),
  handler(async (req, res) => {
    const lines = z.array(invoiceLineInput.omit({ descriptionAr: true })).parse(
      req.body?.lines ?? req.body
    );

    const invoice = await req.db.invoice.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!invoice) throw notFound("Invoice");
    // An issued invoice is immutable — that is the whole point of clearance.
    if (invoice.status !== "draft") throw conflict("An issued invoice cannot be edited");

    const t = totals(lines.map((l) => ({ qty: l.qty, unitNet: BigInt(l.unitPriceHalalas) })));
    const updated = await req.db.invoice.update({
      where: { id: invoice.id },
      data: {
        netTotal: t.net,
        vatTotal: t.vat,
        grossTotal: t.gross,
        version: { increment: 1 },
        lines: {
          deleteMany: {},
          create: lines.map((l, i) => ({
            id: ulid(),
            kind: l.kind,
            partNumber: l.partSku ?? null,
            description: l.description,
            qty: l.qty,
            unitNet: BigInt(l.unitPriceHalalas),
            sortOrder: i,
          })),
        },
      },
      include: { lines: { orderBy: { sortOrder: "asc" } } },
    });
    res.json(serialiseMoney(updated));
  })
);

/**
 * Generate an invoice draft from an approved job.
 * S4-T02: Draft lines match approved work.
 */
invoicesRouter.post(
  "/from-job/:jobId",
  requirePerm("invoices", "c"),
  handler(async (req, res) => {
    const job = await req.db.job.findFirst({
      where: { id: req.params.jobId, deletedAt: null },
      include: {
        customer: true,
        vehicle: true,
        lines: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
        },
      },
    });
    if (!job) throw notFound("Job card");
    if (job.status !== "approved") throw conflict("Only approved jobs can be invoiced");

    const reference = await nextReference(req.db, "invoice", "INV");
    const dueAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    // Build invoice lines from job lines
    const invoiceLines = job.lines.map((jl, i) => ({
      id: ulid(),
      kind: jl.kind,
      partNumber: jl.partNumber,
      description: jl.description,
      descriptionAr: jl.descriptionAr,
      qty: jl.qty,
      unitNet: jl.unitNet,
      sortOrder: i,
    }));

    // Compute totals from lines
    const netTotal = invoiceLines.reduce((sum, l) => sum + BigInt(l.qty) * l.unitNet, 0n);
    const vatTotal = (netTotal * BigInt(VAT_RATE_BP) + 5000n) / 10000n;
    const grossTotal = netTotal + vatTotal;

    const invoice = await req.db.invoice.create({
      data: {
        id: ulid(),
        orgId: req.principal!.orgId,
        reference,
        jobId: job.id,
        customerId: job.customerId,
        status: "draft",
        dueAt,
        netTotal,
        vatTotal,
        grossTotal,
        paidTotal: 0n,
        buyerVatNumber: job.customer.vatNumber ?? undefined,
        createdBy: req.principal!.sub,
        lines: { create: invoiceLines },
      },
      include: { lines: { orderBy: { sortOrder: "asc" } }, customer: true },
    });

    await audit(req.db, req, {
      action: "create_from_job",
      entity: "invoice",
      entityId: invoice.id,
      after: { jobId: job.id, lineCount: invoiceLines.length },
    });

    res.status(201).json(serialiseMoney(invoice));
  })
);

/**
 * Issue: locks the invoice, stamps the ZATCA QR and extends the hash chain.
 * After this the row is immutable.
 */
invoicesRouter.post(
  "/:id/issue",
  requirePerm("invoices", "e"),
  handler(async (req, res) => {
    const invoice = await req.db.invoice.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { lines: true, customer: true, org: true },
    });
    if (!invoice) throw notFound("Invoice");
    if (invoice.status !== "draft") throw conflict("Invoice is already issued");
    if (invoice.lines.length === 0) throw conflict("Cannot issue an invoice with no lines");

    const issuedAt = new Date();
    const sellerVat = invoice.org.vatNumber ?? env.DEFAULT_SELLER_VAT;

    const previous = await req.db.invoice.findFirst({
      where: { status: { not: "draft" }, invoiceHash: { not: null } },
      orderBy: { issuedAt: "desc" },
      select: { invoiceHash: true },
    });

    const hash = invoiceHash({
      previousHash: previous?.invoiceHash ?? null,
      reference: invoice.reference,
      issuedAt,
      grossHalalas: invoice.grossTotal,
    });

    const updated = await req.db.invoice.update({
      where: { id: invoice.id },
      data: {
        status: "issued",
        issuedAt,
        dueAt: invoice.dueAt ?? new Date(issuedAt.getTime() + 30 * 24 * 60 * 60_000),
        sellerVatNumber: sellerVat,
        buyerVatNumber: invoice.buyerVatNumber ?? invoice.customer.vatNumber,
        previousHash: previous?.invoiceHash ?? null,
        invoiceHash: hash,
        qrCode: zatcaQr({
          sellerName: invoice.org.name,
          sellerVat,
          issuedAt,
          grossHalalas: invoice.grossTotal,
          vatHalalas: invoice.vatTotal,
        }),
        version: { increment: 1 },
      },
      include: { lines: true },
    });

    // S4-T12: Create journal entries for posted invoice
    await createInvoiceJournalEntry(req.db, req, {
      id: invoice.id,
      reference: invoice.reference,
      orgId: invoice.orgId,
      customerId: invoice.customerId,
      netTotal: invoice.netTotal,
      vatTotal: invoice.vatTotal,
      grossTotal: invoice.grossTotal,
    });

    await audit(req.db, req, { action: "issue", entity: "invoice", entityId: invoice.id });
    res.json(serialiseMoney(updated));
  })
);

/**
 * Invoice summary for dashboard - server-calculated totals.
 * S4-T14: Reconcile finance dashboard/report totals from API.
 */
invoicesRouter.get(
  "/summary",
  requirePerm("invoices", "v"),
  handler(async (req, res) => {
    const { from, to, status } = req.query as { from?: string; to?: string; status?: string };

    const where: Record<string, unknown> = { deletedAt: null };
    if (status) where.status = status;
    if (from || to) {
      where.issuedAt = {};
      if (from) (where.issuedAt as Record<string, unknown>).gte = new Date(from);
      if (to) (where.issuedAt as Record<string, unknown>).lte = new Date(to + "T23:59:59.999Z");
    }

    const [invoices, receipts] = await Promise.all([
      req.db.invoice.findMany({
        where,
        select: { grossTotal: true, vatTotal: true, paidTotal: true, status: true },
      }),
      req.db.receipt.findMany({
        where: { deletedAt: null },
        select: { amount: true, status: true },
      }),
    ]);

    const totalInvoiced = invoices.reduce((sum, i) => sum + i.grossTotal, 0n);
    const totalVat = invoices.reduce((sum, i) => sum + i.vatTotal, 0n);
    const totalPaid = invoices.reduce((sum, i) => sum + i.paidTotal, 0n);
    const totalOutstanding = totalInvoiced - totalPaid;
    const clearedReceipts = receipts.filter((r) => r.status === "cleared").reduce((sum, r) => sum + r.amount, 0n);

    res.json({
      totalInvoiced: totalInvoiced.toString(),
      totalVat: totalVat.toString(),
      totalPaid: totalPaid.toString(),
      totalOutstanding: totalOutstanding.toString(),
      clearedReceipts: clearedReceipts.toString(),
      invoiceCount: invoices.length,
      paidCount: invoices.filter((i) => i.status === "paid").length,
      overdueCount: invoices.filter((i) => i.status === "overdue").length,
    });
  })
);

/**
 * Mark overdue invoices - called by a scheduled job daily.
 * S4-T11: Invoice status rules - overdue detection.
 */
invoicesRouter.post(
  "/mark-overdue",
  requirePerm("invoices", "a"),
  handler(async (req, res) => {
    const now = new Date();
    // Find issued invoices past their due date that aren't already paid or void
    const overdueInvoices = await req.db.invoice.findMany({
      where: {
        status: "issued",
        dueAt: { lt: now },
        deletedAt: null,
      },
      select: { id: true, reference: true },
    });

    if (overdueInvoices.length === 0) {
      res.json({ updated: 0 });
      return;
    }

    // Update all overdue invoices to 'overdue' status
    await req.db.invoice.updateMany({
      where: { id: { in: overdueInvoices.map((i) => i.id) } },
      data: { status: "overdue", version: { increment: 1 } },
    });

    // Audit each update
    for (const invoice of overdueInvoices) {
      await audit(req.db, req, {
        action: "mark_overdue",
        entity: "invoice",
        entityId: invoice.id,
        after: { status: "overdue" },
      });
    }

    res.json({ updated: overdueInvoices.length });
  })
);

invoicesRouter.post(
  "/:id/payments",
  requirePerm("payments", "c"),
  handler(async (req, res) => {
    const body = z
      .object({
        amount: z.number().int().positive(),
        method: z.enum(["mada", "visa", "applepay", "stcpay", "cash", "cheque", "transfer"]),
        ref: z.string().optional(),
      })
      .parse(req.body);

    const invoice = await req.db.invoice.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!invoice) throw notFound("Invoice");
    if (invoice.status === "draft") throw conflict("Issue the invoice before taking payment");
    if (invoice.status === "void") throw conflict("Invoice is void");

    const amount = BigInt(body.amount);
    const outstanding = invoice.grossTotal - invoice.paidTotal;
    if (amount > outstanding) {
      throw conflict(
        `Payment exceeds the outstanding balance (${outstanding.toString()} halalas remaining)`
      );
    }

    const paidTotal = invoice.paidTotal + amount;
    const [payment, updated] = await Promise.all([
      req.db.payment.create({
        data: {
          id: ulid(),
          orgId: invoice.orgId,
          invoiceId: invoice.id,
          amount,
          method: body.method,
          reference: body.ref ?? null,
          createdBy: req.principal!.sub,
        },
      }),
      req.db.invoice.update({
        where: { id: invoice.id },
        data: {
          paidTotal,
          status: paidTotal >= invoice.grossTotal ? "paid" : "partially_paid",
          version: { increment: 1 },
        },
      }),
    ]);

    // Lifetime spend drives the CRM segments and the loyalty tier.
    await req.db.customer.update({
      where: { id: invoice.customerId },
      data: { totalSpent: { increment: amount } },
    });

    // S4-T12: Create journal entry for payment received
    await createPaymentJournalEntry(req.db, req, {
      id: payment.id,
      invoiceId: invoice.id,
      orgId: invoice.orgId,
      amount,
      method: body.method,
    }, invoice.reference);

    await audit(req.db, req, {
      action: "payment",
      entity: "invoice",
      entityId: invoice.id,
      after: { amount: amount.toString(), method: body.method },
    });

    res.status(201).json(serialiseMoney({ payment, invoice: updated }));
  })
);

export const receiptsRouter = crudRouter({
  model: "receipt",
  module: "payments",
  label: "Receipt",
  searchFields: ["reference"],
  sortable: ["issuedAt", "amount"],
  filterable: ["status", "method", "invoiceId"],
  defaultSort: "issuedAt",
  createSchema: z.object({
    invoiceId: z.string().optional(),
    customerId: z.string().optional(),
    method: z.string(),
    amount: z.number().int().positive().transform((n) => BigInt(n)),
  }),
  updateSchema: z.object({ status: z.string().optional() }),
  onCreate: async (req, data) => ({
    ...data,
    reference: await nextReference(req.db, "receipt", "RCP"),
  }),
});

const receiptCreateSchema = z.object({
  invoiceId: z.string().optional(),
  customerId: z.string().optional(),
  method: z.string(),
  amount: z.number().int().positive(),
});

/** Override POST /receipts to atomically update invoice balance when receipt is linked. */
receiptsRouter.post(
  "/",
  requirePerm("payments", "c"),
  handler(async (req, res) => {
    const parsed = receiptCreateSchema.parse(req.body);
    const invoiceId = parsed.invoiceId;
    const amount = BigInt(parsed.amount);
    const method = parsed.method;
    const customerId = parsed.customerId;

    const receiptData = {
      id: ulid(),
      orgId: req.principal!.orgId,
      createdBy: req.principal!.sub,
      reference: await nextReference(req.db, "receipt", "RCP"),
      invoiceId: invoiceId ?? null,
      customerId: customerId ?? null,
      method,
      amount,
      status: "cleared",
    };

    // If linked to an invoice, update the invoice's paidTotal and status
    if (invoiceId) {
      const invoice = await req.db.invoice.findFirst({
        where: { id: invoiceId, deletedAt: null },
      });
      if (!invoice) throw notFound("Invoice");
      if (invoice.status === "draft") throw conflict("Cannot apply a receipt to a draft invoice");
      if (invoice.status === "void") throw conflict("Invoice is void");

      const newPaidTotal = invoice.paidTotal + amount;
      const newStatus = newPaidTotal >= invoice.grossTotal ? "paid" : "partially_paid";

      const [receipt, updatedInvoice] = await req.db.$transaction([
        req.db.receipt.create({ data: receiptData }),
        req.db.invoice.update({
          where: { id: invoiceId },
          data: {
            paidTotal: newPaidTotal,
            status: newStatus,
            version: { increment: 1 },
          },
        }),
      ]);

      await audit(req.db, req, {
        action: "create",
        entity: "receipt",
        entityId: receipt.id,
        after: receipt,
      });
      await audit(req.db, req, {
        action: "receipt_applied",
        entity: "invoice",
        entityId: invoiceId,
        after: { amount: amount.toString(), newStatus, newPaidTotal: newPaidTotal.toString() },
      });

      res.status(201).json(
        serialiseMoney(
          redact({ receipt, invoice: updatedInvoice }, req.principal!.role)
        )
      );
    } else {
      // Receipt without invoice link - just create it
      const receipt = await req.db.receipt.create({ data: receiptData });
      await audit(req.db, req, {
        action: "create",
        entity: "receipt",
        entityId: receipt.id,
        after: receipt,
      });
      res.status(201).json(serialiseMoney(redact({ receipt }, req.principal!.role)));
    }
  })
);

/**
 * Printable receipt.
 *
 * See src/domain/pdf.ts for why this renders directly rather than pulling in a
 * PDF engine — and for the Arabic limitation.
 */
receiptsRouter.get(
  "/:id/pdf",
  requirePerm("payments", "v"),
  handler(async (req, res) => {
    const receipt = await req.db.receipt.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { invoice: { include: { customer: true } } },
    });
    if (!receipt) throw notFound("Receipt");

    const org = await req.db.organization.findFirst({ where: { id: receipt.orgId } });
    const sar = (h: bigint) => `SAR ${(Number(h) / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

    const pdf = renderPdf("PAYMENT RECEIPT", [
      { text: org?.name ?? "SALIS AUTO", size: 12, bold: true, gap: 6 },
      { text: `VAT ${org?.vatNumber ?? "-"}`, size: 9 },
      { text: `Receipt ${receipt.reference}`, size: 11, bold: true, gap: 18 },
      { text: `Date: ${receipt.issuedAt.toISOString().slice(0, 10)}` },
      { text: `Customer: ${receipt.invoice?.customer?.name ?? "-"}` },
      { text: `Invoice: ${receipt.invoice?.reference ?? "-"}` },
      { text: `Method: ${receipt.method}` },
      { text: `Status: ${receipt.status}` },
      { text: `Amount: ${sar(receipt.amount)}`, size: 14, bold: true, gap: 18 },
      { text: "This is a computer-generated receipt.", size: 8, gap: 28 },
    ]);

    res.setHeader("content-type", "application/pdf");
    res.setHeader("content-disposition", `inline; filename="${receipt.reference}.pdf"`);
    res.setHeader("x-arabic-support", arabicNote);
    res.send(pdf);
  })
);
