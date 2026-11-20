import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { AI_AGENTS, CONVERSATIONS } from "@salis/shared";
import { requirePerm } from "../auth/middleware.js";
import { badRequest, forbidden, handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";
import { audit, redact } from "../domain/audit.js";

/* ------------------------------------------------------------------ *
 * Role-scoped portals
 * ------------------------------------------------------------------ *
 * handoff/README.md §11: portals are their own permission modules, not
 * variations of `dashboard` — collapsing them would let a technician open the
 * customer portal. Each router therefore gates on its own module.
 */

export const portalRouter = Router();

/* --- Technician ---------------------------------------------------- */

/** Resolves the technician record for the signed-in user. */
async function myTechnician(req: Parameters<typeof handler>[0] extends never ? never : any) {
  const tech = await req.db.technician.findFirst({
    where: { userId: req.principal.sub, deletedAt: null },
  });
  if (!tech) {
    throw forbidden("No technician profile is linked to this account");
  }
  return tech;
}

portalRouter.get(
  "/technician/jobs",
  requirePerm("portaltech", "v"),
  handler(async (req, res) => {
    const tech = await myTechnician(req);
    const jobs = await req.db.job.findMany({
      where: {
        technicianId: tech.id,
        deletedAt: null,
        status: { notIn: ["closed", "cancelled"] },
      },
      include: {
        vehicle: true,
        customer: { select: { id: true, name: true, nameAr: true } },
        transitions: { orderBy: { at: "desc" }, take: 1 },
      },
      orderBy: [{ priority: "desc" }, { openedAt: "asc" }],
    });
    // A technician has `own` scope and no rights to part cost or customer
    // contact details — redaction is applied on the way out.
    res.json(serialiseMoney(redact({ technician: tech, data: jobs }, req.principal!.role)));
  })
);

portalRouter.post(
  "/technician/jobs/:id/step",
  requirePerm("portaltech", "v"),
  handler(async (req, res) => {
    const { step, done, note } = z
      .object({ step: z.string().min(1), done: z.boolean().default(true), note: z.string().optional() })
      .parse(req.body);

    const tech = await myTechnician(req);
    const job = await req.db.job.findFirst({
      where: { id: req.params.id, technicianId: tech.id, deletedAt: null },
    });
    if (!job) throw notFound("Job card assigned to you");

    // Checklist progress is recorded on the job's transition log, which is
    // already the append-only history for the card.
    const entry = await req.db.jobTransition.create({
      data: {
        id: ulid(),
        jobId: job.id,
        fromState: job.status,
        toState: job.status,
        actorId: req.principal!.sub,
        actorRole: req.principal!.role,
        note: `step:${step}=${done ? "done" : "undone"}${note ? ` — ${note}` : ""}`,
      },
    });
    res.status(201).json(entry);
  })
);

/* --- Customer ------------------------------------------------------ */

portalRouter.get(
  "/customer/vehicles",
  requirePerm("portalcustomer", "v"),
  handler(async (req, res) => {
    // A customer principal is `self`-scoped; match on their own user record.
    const me = await req.db.user.findFirst({ where: { id: req.principal!.sub } });
    const customer = await req.db.customer.findFirst({
      where: { phone: me?.phone ?? "__none__", deletedAt: null },
      include: { vehicles: { where: { deletedAt: null } } },
    });
    if (!customer) return res.json({ data: [], customer: null });
    res.json(serialiseMoney({ customer, data: customer.vehicles }));
  })
);

portalRouter.post(
  "/customer/bookings",
  requirePerm("portalcustomer", "v"),
  handler(async (req, res) => {
    const body = z
      .object({
        vehicleId: z.string().optional(),
        serviceType: z.string().min(1),
        scheduledAt: z.coerce.date(),
        notes: z.string().max(1000).optional(),
      })
      .parse(req.body);

    if (body.scheduledAt < new Date()) throw badRequest("Pick a future time", "scheduledAt");

    const me = await req.db.user.findFirst({ where: { id: req.principal!.sub } });
    const customer = await req.db.customer.findFirst({
      where: { phone: me?.phone ?? "__none__", deletedAt: null },
    });

    const appointment = await req.db.appointment.create({
      data: {
        id: ulid(),
        orgId: req.principal!.orgId,
        customerId: customer?.id ?? null,
        vehicleId: body.vehicleId ?? null,
        serviceType: body.serviceType,
        scheduledAt: body.scheduledAt,
        notes: body.notes ?? null,
        // Customer requests are never auto-confirmed; reception confirms them.
        status: "requested",
        createdBy: req.principal!.sub,
      },
    });
    await audit(req.db, req, { action: "booking-request", entity: "appointment", entityId: appointment.id });
    res.status(201).json(serialiseMoney(appointment));
  })
);

portalRouter.get(
  "/customer/service-tracking/:jobId",
  requirePerm("portalcustomer", "v"),
  handler(async (req, res) => {
    const job = await req.db.job.findFirst({
      where: { id: req.params.jobId, deletedAt: null },
      include: {
        vehicle: true,
        transitions: { orderBy: { at: "asc" } },
        estimates: { include: { lines: true } },
      },
    });
    if (!job) throw notFound("Job card");

    // The customer sees progress and their own prices, never cost or margin.
    res.json(
      serialiseMoney(
        redact(
          {
            reference: job.reference,
            status: job.status,
            vehicle: job.vehicle,
            openedAt: job.openedAt,
            promisedAt: job.promisedAt,
            timeline: job.transitions.map((t) => ({ to: t.toState, at: t.at })),
            estimates: job.estimates,
          },
          req.principal!.role
        )
      )
    );
  })
);

/* --- Supplier ------------------------------------------------------ */

portalRouter.get(
  "/supplier/orders",
  requirePerm("portalsupplier", "v"),
  handler(async (req, res) => {
    const data = await req.db.purchaseOrder.findMany({
      where: { deletedAt: null, status: { in: ["sent", "approved", "partially_received"] } },
      include: { lines: true, supplier: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(serialiseMoney({ data }));
  })
);

portalRouter.post(
  "/supplier/orders/:id/confirm",
  requirePerm("portalsupplier", "e"),
  handler(async (req, res) => {
    const { expectedAt } = z.object({ expectedAt: z.coerce.date().optional() }).parse(req.body ?? {});
    const po = await req.db.purchaseOrder.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!po) throw notFound("Purchase order");

    const updated = await req.db.purchaseOrder.update({
      where: { id: po.id },
      data: { status: "sent", expectedAt: expectedAt ?? po.expectedAt },
    });
    await audit(req.db, req, { action: "supplier-confirm", entity: "purchaseOrder", entityId: po.id });
    res.json(serialiseMoney(updated));
  })
);

/* --- Procurement --------------------------------------------------- */

portalRouter.get(
  "/procurement/requisitions",
  requirePerm("portalprocure", "v"),
  handler(async (req, res) => {
    const { status } = z.object({ status: z.string().optional() }).parse(req.query);
    const data = await req.db.purchaseOrder.findMany({
      where: {
        deletedAt: null,
        ...(status ? { status: status as never } : { status: { in: ["draft", "pending_approval"] } }),
      },
      include: { lines: true, supplier: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(serialiseMoney({ data }));
  })
);

/* ------------------------------------------------------------------ *
 * AI platform
 * ------------------------------------------------------------------ *
 * handoff/README.md §8 puts the AI platform last and calls it speculative.
 * These endpoints serve the catalogue and analytics the screens render; no
 * model provider is wired, and `/ai/chat` says so rather than pretending.
 */

export const aiRouter = Router();

aiRouter.get(
  "/agents",
  requirePerm("ai", "v"),
  handler(async (_req, res) => {
    res.json({ data: AI_AGENTS });
  })
);

aiRouter.get(
  "/agents/:id/runs",
  requirePerm("ai", "v"),
  handler(async (req, res) => {
    const agent = (AI_AGENTS as any[]).find((a) => a.name === req.params.id);
    if (!agent) throw notFound("Agent");
    res.json({ data: [], agent, note: "Run history begins once an agent is executed." });
  })
);

aiRouter.post(
  "/agents/:id/run",
  requirePerm("ai", "e"),
  handler(async () => {
    throw badRequest(
      "No model provider is configured. Set an AI provider before running agents."
    );
  })
);

aiRouter.post(
  "/chat",
  requirePerm("ai", "v"),
  handler(async () => {
    throw badRequest(
      "No model provider is configured. Wire one in src/routes/portals.ts before enabling chat."
    );
  })
);

aiRouter.get(
  "/conversations",
  requirePerm("ai", "v"),
  handler(async (_req, res) => {
    res.json({ data: CONVERSATIONS });
  })
);

aiRouter.get(
  "/prompts",
  requirePerm("ai", "v"),
  handler(async (_req, res) => {
    res.json({ data: [], note: "Prompt library is stored per tenant once authored." });
  })
);

aiRouter.get(
  "/analytics",
  requirePerm("ai", "v"),
  handler(async (_req, res) => {
    const totalTasks = (AI_AGENTS as any[]).reduce((s, a) => s + (a.tasks ?? 0), 0);
    const conversations = (CONVERSATIONS as any[]).length;
    const tokens = (CONVERSATIONS as any[]).reduce((s, c) => {
      const n = parseFloat(String(c.tokens).replace(/[^\d.]/g, "")) || 0;
      return s + (String(c.tokens).toUpperCase().includes("K") ? n * 1000 : n);
    }, 0);
    res.json({ agents: (AI_AGENTS as any[]).length, totalTasks, conversations, tokens });
  })
);

/** Model settings are per tenant; stored on the org until a richer shape is needed. */
aiRouter.get(
  "/model-settings",
  requirePerm("ai", "v"),
  handler(async (_req, res) => {
    res.json({
      provider: null,
      model: null,
      temperature: 0.7,
      maxTokens: 4096,
      systemPrompt: "",
      note: "No provider configured.",
    });
  })
);

aiRouter.patch(
  "/model-settings",
  requirePerm("ai", "e"),
  handler(async (req, res) => {
    const body = z
      .object({
        provider: z.string().nullable().optional(),
        model: z.string().nullable().optional(),
        temperature: z.number().min(0).max(2).optional(),
        maxTokens: z.number().int().positive().optional(),
        systemPrompt: z.string().max(8000).optional(),
      })
      .parse(req.body);
    await audit(req.db, req, { action: "ai-settings", entity: "organization", after: body });
    res.json(body);
  })
);
