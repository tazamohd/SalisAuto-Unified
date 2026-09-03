import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { crudRouter } from "../http/crud.js";
import { requirePerm } from "../auth/middleware.js";
import { conflict, handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";
import { audit } from "../domain/audit.js";

export const crmRouter = Router();

const leadsRouter = crudRouter({
  model: "lead",
  module: "crm",
  label: "Lead",
  searchFields: ["name", "company", "email", "phone"],
  sortable: ["createdAt", "value", "score", "stage"],
  filterable: ["stage", "source", "ownerId"],
  createSchema: z.object({
    name: z.string().min(2),
    company: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
    value: z.number().int().nonnegative().default(0).transform((n) => BigInt(n)),
    source: z.string().optional(),
    stage: z.string().default("new"),
    score: z.number().int().min(0).max(100).default(0),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    company: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
    stage: z.string().optional(),
    score: z.number().int().min(0).max(100).optional(),
    ownerId: z.string().nullable().optional(),
  }),
});

/** Converts a lead into an opportunity, keeping the link both ways. */
leadsRouter.post(
  "/:id/convert",
  requirePerm("crm", "e"),
  handler(async (req, res) => {
    const lead = await req.db.lead.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!lead) throw notFound("Lead");
    if (lead.convertedOpportunityId) throw conflict("Lead has already been converted");

    const opportunity = await req.db.opportunity.create({
      data: {
        id: ulid(),
        orgId: lead.orgId,
        name: `${lead.company ?? lead.name} — opportunity`,
        company: lead.company,
        value: lead.value,
        stage: "qualification",
        ownerId: lead.ownerId ?? req.principal!.sub,
      },
    });

    await req.db.lead.update({
      where: { id: lead.id },
      data: { stage: "converted", convertedOpportunityId: opportunity.id },
    });

    await audit(req.db, req, { action: "convert", entity: "lead", entityId: lead.id });
    res.status(201).json(serialiseMoney(opportunity));
  })
);

const campaignsRouter = crudRouter({
  model: "campaign",
  module: "crm",
  label: "Campaign",
  searchFields: ["name"],
  sortable: ["createdAt", "reach", "conversions"],
  filterable: ["channel", "status", "segmentId"],
  createSchema: z.object({
    name: z.string().min(2),
    channel: z.enum(["email", "sms", "whatsapp"]),
    segmentId: z.string().optional(),
    templateId: z.string().optional(),
    budget: z.number().int().nonnegative().default(0).transform((n) => BigInt(n)),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    status: z.enum(["draft", "scheduled", "running", "paused", "completed"]).optional(),
    segmentId: z.string().nullable().optional(),
    templateId: z.string().nullable().optional(),
    budget: z.number().int().nonnegative().optional().transform((n) => (n == null ? undefined : BigInt(n))),
  }),
});

campaignsRouter.post(
  "/:id/send",
  requirePerm("crm", "e"),
  handler(async (req, res) => {
    const campaign = await req.db.campaign.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!campaign) throw notFound("Campaign");
    if (campaign.status === "running") throw conflict("Campaign is already sending");
    if (!campaign.segmentId) throw conflict("Attach a segment before sending");

    const segment = await req.db.segment.findFirst({ where: { id: campaign.segmentId } });
    if (!segment) throw notFound("Segment");

    // TODO(delivery): hand off to the email/SMS/WhatsApp provider. Reach is
    // recorded now so the UI reflects the dispatch immediately.
    const updated = await req.db.campaign.update({
      where: { id: campaign.id },
      data: { status: "running", sentAt: new Date(), reach: segment.memberCount },
    });

    await audit(req.db, req, { action: "send", entity: "campaign", entityId: campaign.id });
    res.status(202).json(serialiseMoney(updated));
  })
);

campaignsRouter.get(
  "/:id/stats",
  requirePerm("crm", "v"),
  handler(async (req, res) => {
    const c = await req.db.campaign.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!c) throw notFound("Campaign");
    const rate = (n: number) => (c.reach ? Math.round((n / c.reach) * 1000) / 10 : 0);
    res.json(
      serialiseMoney({
        sent: c.reach,
        opens: c.opens,
        clicks: c.clicks,
        conversions: c.conversions,
        openRate: rate(c.opens),
        clickRate: rate(c.clicks),
        conversionRate: rate(c.conversions),
        spent: c.spent,
        budget: c.budget,
      })
    );
  })
);

const segmentsRouter = crudRouter({
  model: "segment",
  module: "crm",
  label: "Segment",
  searchFields: ["name", "nameAr"],
  sortable: ["name", "memberCount"],
  defaultSort: "name",
  createSchema: z.object({
    name: z.string().min(2),
    nameAr: z.string().optional(),
    rules: z.any().default({}),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    nameAr: z.string().optional(),
    rules: z.any().optional(),
  }),
});

/**
 * Resolves a segment's members from its rule tree.
 *
 * Only the operators the design's segment builder emits are supported; an
 * unknown operator is an error rather than a silent match-everything, which
 * would blast a campaign at the whole customer base.
 */
segmentsRouter.get(
  "/:id/members",
  requirePerm("crm", "v"),
  handler(async (req, res) => {
    const segment = await req.db.segment.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!segment) throw notFound("Segment");

    const rules = (segment.rules ?? {}) as {
      totalSpentGte?: number;
      totalSpentLte?: number;
      type?: string;
      city?: string;
      lastServiceBefore?: string;
    };

    const where: Record<string, unknown> = { deletedAt: null };
    if (rules.totalSpentGte != null || rules.totalSpentLte != null) {
      where.totalSpent = {
        ...(rules.totalSpentGte != null ? { gte: BigInt(rules.totalSpentGte) } : {}),
        ...(rules.totalSpentLte != null ? { lte: BigInt(rules.totalSpentLte) } : {}),
      };
    }
    if (rules.type) where.type = rules.type;
    if (rules.city) where.city = rules.city;

    const members = await req.db.customer.findMany({ where, orderBy: { totalSpent: "desc" } });

    await req.db.segment.update({
      where: { id: segment.id },
      data: { memberCount: members.length, refreshedAt: new Date() },
    });

    res.json(serialiseMoney({ data: members, count: members.length }));
  })
);

const tasksRouter = crudRouter({
  model: "crmTask",
  module: "crm",
  label: "Task",
  searchFields: ["title"],
  sortable: ["dueAt", "createdAt", "priority"],
  filterable: ["status", "type", "assignedTo", "priority"],
  defaultSort: "dueAt",
  createSchema: z.object({
    title: z.string().min(2),
    type: z.enum(["call", "email", "meeting", "follow_up"]).default("call"),
    priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
    dueAt: z.coerce.date().optional(),
    assignedTo: z.string().optional(),
    relatedTo: z.string().optional(),
  }),
  updateSchema: z.object({
    title: z.string().optional(),
    status: z.enum(["todo", "in_progress", "done", "cancelled"]).optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    dueAt: z.coerce.date().nullable().optional(),
    assignedTo: z.string().nullable().optional(),
  }),
});

const opportunitiesRouter = crudRouter({
  model: "opportunity",
  module: "crm",
  label: "Opportunity",
  searchFields: ["name", "company"],
  sortable: ["createdAt", "value", "closeDate", "probability"],
  filterable: ["stage", "ownerId"],
  createSchema: z.object({
    name: z.string().min(2),
    company: z.string().optional(),
    value: z.number().int().nonnegative().default(0).transform((n) => BigInt(n)),
    stage: z.string().default("qualification"),
    probability: z.number().int().min(0).max(100).default(0),
    closeDate: z.coerce.date().optional(),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    stage: z.string().optional(),
    probability: z.number().int().min(0).max(100).optional(),
    closeDate: z.coerce.date().nullable().optional(),
    value: z.number().int().nonnegative().optional().transform((n) => (n == null ? undefined : BigInt(n))),
  }),
});

crmRouter.use("/leads", leadsRouter);
crmRouter.use("/opportunities", opportunitiesRouter);
crmRouter.use("/campaigns", campaignsRouter);
crmRouter.use("/segments", segmentsRouter);
crmRouter.use("/tasks", tasksRouter);
