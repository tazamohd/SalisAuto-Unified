import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { requirePerm } from "../auth/middleware.js";
import { conflict, handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";
import { audit } from "../domain/audit.js";

/**
 * Subscription lifecycle (handoff/README.md §6c).
 *
 * The rule the user set: paid upgrades create a pending request that a platform
 * admin approves; downgrades and cancellations apply immediately. Direction is
 * decided from the plan tiers server-side — a client cannot relabel an upgrade
 * as a downgrade to skip approval.
 */
export const subscriptionRouter = Router();

subscriptionRouter.get(
  "/",
  requirePerm("settings", "v"),
  handler(async (req, res) => {
    const org = await req.db.organization.findFirst({
      where: { id: req.principal!.orgId },
      include: { plan: true },
    });
    if (!org) throw notFound("Organization");

    const [pending, usage] = await Promise.all([
      req.db.subscriptionRequest.findFirst({
        where: { orgId: org.id, status: "pending" },
        orderBy: { createdAt: "desc" },
      }),
      Promise.all([
        req.db.user.count({ where: { orgId: org.id, deletedAt: null } }),
        req.db.branch.count({ where: { orgId: org.id, deletedAt: null } }),
        req.db.job.count({ where: { orgId: org.id, deletedAt: null } }),
      ]).then(([users, branches, jobs]) => ({ users, branches, jobs })),
    ]);

    res.json(
      serialiseMoney({
        plan: org.plan,
        status: org.status,
        entitlements: org.plan?.entitlements ?? null,
        usage,
        pendingRequest: pending,
      })
    );
  })
);

subscriptionRouter.get(
  "/plans",
  requirePerm("settings", "v"),
  handler(async (req, res) => {
    const data = await req.db.plan.findMany({ where: { active: true }, orderBy: { tier: "asc" } });
    res.json(serialiseMoney({ data }));
  })
);

subscriptionRouter.post(
  "/change",
  requirePerm("settings", "e"),
  handler(async (req, res) => {
    const { toPlanId, reason } = z
      .object({ toPlanId: z.string(), reason: z.string().optional() })
      .parse(req.body);

    const org = await req.db.organization.findFirst({
      where: { id: req.principal!.orgId },
      include: { plan: true },
    });
    if (!org) throw notFound("Organization");

    const target = await req.db.plan.findFirst({ where: { id: toPlanId, active: true } });
    if (!target) throw notFound("Plan");
    if (org.planId === target.id) throw conflict("Already on this plan");

    const existing = await req.db.subscriptionRequest.findFirst({
      where: { orgId: org.id, status: "pending" },
    });
    if (existing) throw conflict("A plan change is already awaiting approval");

    const currentTier = org.plan?.tier ?? -1;
    const isUpgrade = target.tier > currentTier;

    if (!isUpgrade) {
      // Downgrades apply immediately — no approval gate.
      const updated = await req.db.organization.update({
        where: { id: org.id },
        data: { planId: target.id },
        include: { plan: true },
      });
      await audit(req.db, req, {
        action: "subscription:downgrade",
        entity: "organization",
        entityId: org.id,
        before: { plan: org.planId },
        after: { plan: target.id },
      });
      return res.json(serialiseMoney({ status: "applied", plan: updated.plan }));
    }

    const request = await req.db.subscriptionRequest.create({
      data: {
        id: ulid(),
        orgId: org.id,
        fromPlan: org.planId,
        toPlan: target.id,
        direction: "upgrade",
        reason: reason ?? null,
        requestedBy: req.principal!.sub,
      },
    });

    await audit(req.db, req, {
      action: "subscription:upgrade-requested",
      entity: "organization",
      entityId: org.id,
      after: { toPlan: target.id },
    });

    res.status(202).json({ status: "pending", requestId: request.id });
  })
);

subscriptionRouter.post(
  "/cancel",
  requirePerm("settings", "e"),
  handler(async (req, res) => {
    const org = await req.db.organization.update({
      where: { id: req.principal!.orgId },
      data: { status: "cancelled" },
    });
    await audit(req.db, req, {
      action: "subscription:cancel",
      entity: "organization",
      entityId: org.id,
    });
    res.json({ status: org.status });
  })
);

subscriptionRouter.post(
  "/reactivate",
  requirePerm("settings", "e"),
  handler(async (req, res) => {
    const org = await req.db.organization.update({
      where: { id: req.principal!.orgId },
      data: { status: "active" },
    });
    await audit(req.db, req, {
      action: "subscription:reactivate",
      entity: "organization",
      entityId: org.id,
    });
    res.json({ status: org.status });
  })
);
