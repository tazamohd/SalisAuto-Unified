import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { SOD, approvalLimit, roleMeta } from "@salis/shared";
import { requirePerm, withinApprovalLimit } from "../auth/middleware.js";
import { conflict, forbidden, handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";
import { audit, redact } from "../domain/audit.js";

/* ------------------------------------------------------------------ *
 * Approvals
 * ------------------------------------------------------------------ */

export const approvalsRouter = Router();

approvalsRouter.get(
  "/",
  requirePerm("approvals", "v"),
  handler(async (req, res) => {
    const { status } = z
      .object({ status: z.enum(["pending", "approved", "rejected", "escalated"]).default("pending") })
      .parse(req.query);

    const rows = await req.db.approvalRequest.findMany({
      where: { status },
      orderBy: { createdAt: "asc" },
      include: {
        requester: { select: { id: true, name: true, role: true } },
        decider: { select: { id: true, name: true, role: true } },
      },
    });

    const limit = approvalLimit(req.principal!.role);
    res.json(
      serialiseMoney({
        data: rows.map((r) => ({
          ...r,
          /** Whether *this* signed-in role may decide it, or must escalate. */
          withinMyLimit: withinApprovalLimit(req.principal!, Number(r.amount)),
        })),
        myLimitSar: limit,
      })
    );
  })
);

approvalsRouter.post(
  "/",
  requirePerm("approvals", "v"),
  handler(async (req, res) => {
    const body = z
      .object({
        entity: z.string().min(1),
        entityId: z.string().min(1),
        title: z.string().min(2),
        titleAr: z.string().optional(),
        amount: z.number().int().nonnegative().default(0),
      })
      .parse(req.body);

    const row = await req.db.approvalRequest.create({
      data: {
        id: ulid(),
        orgId: req.principal!.orgId,
        ...body,
        amount: BigInt(body.amount),
        requestedBy: req.principal!.sub,
      },
    });
    res.status(201).json(serialiseMoney(row));
  })
);

/**
 * Deciding an approval.
 *
 * Two guards, both from handoff/RBAC.md: the amount must sit within the
 * decider's ceiling, and the decider must not be the requester (the
 * segregation-of-duties pairs in SOD all reduce to "the person who raised it
 * cannot approve it").
 */
approvalsRouter.post(
  "/:id/decide",
  requirePerm("approvals", "a"),
  handler(async (req, res) => {
    const { decision, reason } = z
      .object({ decision: z.enum(["approve", "reject"]), reason: z.string().optional() })
      .parse(req.body);

    const request = await req.db.approvalRequest.findFirst({ where: { id: req.params.id } });
    if (!request) throw notFound("Approval request");
    if (request.status !== "pending") throw conflict(`Already ${request.status}`);

    if (request.requestedBy === req.principal!.sub) {
      throw forbidden(
        "Segregation of duties: you cannot approve a request you raised yourself"
      );
    }

    if (decision === "approve" && !withinApprovalLimit(req.principal!, Number(request.amount))) {
      const limit = approvalLimit(req.principal!.role);
      const escalated = await req.db.approvalRequest.update({
        where: { id: request.id },
        data: { status: "escalated", escalatedTo: "owner", sodConflict: false },
      });
      await audit(req.db, req, {
        action: "escalate",
        entity: "approvalRequest",
        entityId: request.id,
      });
      return res.status(202).json(
        serialiseMoney({
          ...escalated,
          message: `Amount exceeds your ceiling of SAR ${limit?.toLocaleString() ?? "—"}; escalated.`,
        })
      );
    }

    const updated = await req.db.approvalRequest.update({
      where: { id: request.id },
      data: {
        status: decision === "approve" ? "approved" : "rejected",
        decidedBy: req.principal!.sub,
        decidedAt: new Date(),
        reason: reason ?? null,
      },
    });

    await audit(req.db, req, {
      action: decision,
      entity: "approvalRequest",
      entityId: request.id,
      after: { status: updated.status },
    });
    res.json(serialiseMoney(updated));
  })
);

approvalsRouter.get(
  "/sod-matrix",
  requirePerm("approvals", "v"),
  handler(async (_req, res) => {
    res.json({ data: SOD });
  })
);

/* ------------------------------------------------------------------ *
 * Notifications
 * ------------------------------------------------------------------ */

export const notificationsRouter = Router();

notificationsRouter.get(
  "/",
  handler(async (req, res) => {
    const { unread } = z.object({ unread: z.coerce.boolean().optional() }).parse(req.query);
    const data = await req.db.notification.findMany({
      where: { userId: req.principal!.sub, ...(unread ? { readAt: null } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const unreadCount = await req.db.notification.count({
      where: { userId: req.principal!.sub, readAt: null },
    });
    res.json({ data, unreadCount });
  })
);

notificationsRouter.post(
  "/:id/read",
  handler(async (req, res) => {
    await req.db.notification.updateMany({
      where: { id: req.params.id, userId: req.principal!.sub },
      data: { readAt: new Date() },
    });
    res.status(204).end();
  })
);

notificationsRouter.post(
  "/read-all",
  handler(async (req, res) => {
    const { count } = await req.db.notification.updateMany({
      where: { userId: req.principal!.sub, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ marked: count });
  })
);

/* ------------------------------------------------------------------ *
 * Federated search
 * ------------------------------------------------------------------ */

export const searchRouter = Router();

/**
 * Backs the ⌘K palette. Each scope is queried only when the role may view it,
 * so search cannot become a side channel around the permission matrix.
 */
searchRouter.get(
  "/",
  handler(async (req, res) => {
    const { q, scope } = z
      .object({
        q: z.string().min(1),
        scope: z.enum(["jobs", "customers", "vehicles", "invoices", "all"]).default("all"),
      })
      .parse(req.query);

    const like = { contains: q, mode: "insensitive" as const };
    const want = (s: string) => scope === "all" || scope === s;
    const role = req.principal!.role;
    const { can } = await import("@salis/shared");

    const [jobs, customers, vehicles, invoices] = await Promise.all([
      want("jobs") && can("jobcards", "v", role)
        ? req.db.job.findMany({
            where: { deletedAt: null, OR: [{ reference: like }, { complaint: like }] },
            take: 8,
            include: { customer: { select: { name: true } }, vehicle: { select: { plate: true } } },
          })
        : [],
      want("customers") && can("customers", "v", role)
        ? req.db.customer.findMany({
            where: { deletedAt: null, OR: [{ name: like }, { nameAr: like }, { phone: like }] },
            take: 8,
          })
        : [],
      want("vehicles") && can("vehicles", "v", role)
        ? req.db.vehicle.findMany({
            where: { deletedAt: null, OR: [{ plate: like }, { vin: like }, { make: like }] },
            take: 8,
          })
        : [],
      want("invoices") && can("invoices", "v", role)
        ? req.db.invoice.findMany({ where: { deletedAt: null, reference: like }, take: 8 })
        : [],
    ]);

    res.json(serialiseMoney(redact({ jobs, customers, vehicles, invoices }, role)));
  })
);

/* ------------------------------------------------------------------ *
 * Reports
 * ------------------------------------------------------------------ */

export const reportsRouter = Router();

function range(query: unknown) {
  const { from, to } = z
    .object({
      from: z.coerce.date().default(() => new Date(Date.now() - 30 * 24 * 60 * 60_000)),
      to: z.coerce.date().default(() => new Date()),
    })
    .parse(query);
  return { from, to };
}

reportsRouter.get(
  "/operational",
  requirePerm("reports", "v"),
  handler(async (req, res) => {
    const { from, to } = range(req.query);
    const { branchId } = z.object({ branchId: z.string().optional() }).parse(req.query);
    const where = { deletedAt: null, openedAt: { gte: from, lte: to }, ...(branchId ? { branchId } : {}) };

    const [byStatus, byService, total, closed] = await Promise.all([
      req.db.job.groupBy({ by: ["status"], where, _count: true }),
      req.db.job.groupBy({ by: ["serviceType"], where, _count: true }),
      req.db.job.count({ where }),
      req.db.job.count({ where: { ...where, status: "closed" } }),
    ]);

    res.json({
      from,
      to,
      total,
      closed,
      completionRate: total ? Math.round((closed / total) * 1000) / 10 : 0,
      byStatus,
      byService,
    });
  })
);

reportsRouter.get(
  "/workshop",
  requirePerm("reports", "v"),
  handler(async (req, res) => {
    const { from, to } = range(req.query);

    const technicians = await req.db.technician.findMany({
      where: { deletedAt: null, active: true },
      include: {
        jobs: { where: { deletedAt: null, openedAt: { gte: from, lte: to } }, select: { id: true, status: true } },
      },
    });

    res.json({
      from,
      to,
      technicians: technicians.map((t) => ({
        id: t.id,
        name: t.name,
        nameAr: t.nameAr,
        specialty: t.specialty,
        rating: t.ratingX10 / 10,
        assigned: t.jobs.length,
        completed: t.jobs.filter((j) => j.status === "closed").length,
      })),
    });
  })
);

reportsRouter.get(
  "/inventory",
  requirePerm("reports", "v"),
  handler(async (req, res) => {
    const levels = await req.db.inventoryLevel.findMany({
      include: { part: true, branch: { select: { id: true, name: true } } },
    });
    const belowReorder = levels.filter((l) => l.onHand <= l.part.reorderLevel);
    const valuation = levels.reduce((s, l) => s + BigInt(l.onHand) * l.part.costNet, 0n);
    res.json(serialiseMoney({ lines: levels.length, belowReorder, valuationHalalas: valuation }));
  })
);

/**
 * Executive, sales, insurance and loan reports sit behind `execreports`, which
 * was split out of `reports` precisely so a storekeeper cannot read them.
 */
reportsRouter.get(
  "/executive",
  requirePerm("execreports", "v"),
  handler(async (req, res) => {
    const { from, to } = range(req.query);

    const [revenue, invoiceCount, jobCount, customers] = await Promise.all([
      req.db.invoice.aggregate({
        where: { deletedAt: null, issuedAt: { gte: from, lte: to }, status: { not: "void" } },
        _sum: { grossTotal: true, paidTotal: true },
      }),
      req.db.invoice.count({ where: { deletedAt: null, issuedAt: { gte: from, lte: to } } }),
      req.db.job.count({ where: { deletedAt: null, openedAt: { gte: from, lte: to } } }),
      req.db.customer.count({ where: { deletedAt: null, createdAt: { gte: from, lte: to } } }),
    ]);

    const billed = revenue._sum.grossTotal ?? 0n;
    const collected = revenue._sum.paidTotal ?? 0n;

    res.json(
      serialiseMoney({
        from,
        to,
        billed,
        collected,
        outstanding: billed - collected,
        invoiceCount,
        jobCount,
        newCustomers: customers,
        averageInvoice: invoiceCount ? billed / BigInt(invoiceCount) : 0n,
      })
    );
  })
);

reportsRouter.get(
  "/sales",
  requirePerm("execreports", "v"),
  handler(async (req, res) => {
    const { from, to } = range(req.query);
    const [byStage, won] = await Promise.all([
      req.db.opportunity.groupBy({
        by: ["stage"],
        where: { deletedAt: null, createdAt: { gte: from, lte: to } },
        _count: true,
        _sum: { value: true },
      }),
      req.db.opportunity.aggregate({
        where: { deletedAt: null, stage: "won", createdAt: { gte: from, lte: to } },
        _sum: { value: true },
      }),
    ]);
    res.json(serialiseMoney({ from, to, byStage, wonValue: won._sum.value ?? 0n }));
  })
);
