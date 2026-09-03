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

export const invoicesRouter = crudRouter({
  model: "invoice",
  module: "invoices",
  label: "Invoice",
  searchFields: ["reference"],
  sortable: ["createdAt", "issuedAt", "dueAt", "grossTotal", "status"],
  filterable: ["status", "customerId", "jobId"],
  include: { lines: { orderBy: { sortOrder: "asc" } }, payments: true, customer: true },
  createSchema: z.object({
    customerId: z.string(),
    jobId: z.string().optional(),
    dueAt: z.coerce.date().optional(),
    buyerVatNumber: z.string().optional(),
  }),
  updateSchema: z.object({
    dueAt: z.coerce.date().optional(),
    buyerVatNumber: z.string().optional(),
  }),
  onCreate: async (req, data) => ({
    ...data,
    reference: await nextReference(req.db, "invoice", "INV"),
  }),
});

invoicesRouter.put(
  "/:id/lines",
  requirePerm("invoices", "e"),
  handler(async (req, res) => {
    const lines = z.array(lineInput.omit({ urgency: true, note: true })).parse(
      req.body?.lines ?? req.body
    );

    const invoice = await req.db.invoice.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!invoice) throw notFound("Invoice");
    // An issued invoice is immutable — that is the whole point of clearance.
    if (invoice.status !== "draft") throw conflict("An issued invoice cannot be edited");

    const t = totals(lines);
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
            partNumber: l.partNumber,
            description: l.description,
            descriptionAr: l.descriptionAr,
            qty: l.qty,
            unitNet: BigInt(l.unitNet),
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

    await audit(req.db, req, { action: "issue", entity: "invoice", entityId: invoice.id });
    res.json(serialiseMoney(updated));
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
