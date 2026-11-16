import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ulid } from "ulid";
import { randomBytes } from "node:crypto";
import { prismaSystem } from "../db/prisma.js";
import { requireSuperAdmin } from "../auth/middleware.js";
import { conflict, handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";
import { logger } from "../logger.js";

/**
 * Platform control plane (handoff/README.md §6a). Superadmin only, and
 * deliberately unscoped — this is the one surface that reads across tenants.
 */
export const platformRouter = Router();
platformRouter.use(requireSuperAdmin);

platformRouter.get(
  "/applications",
  handler(async (req, res) => {
    const { type, status } = z
      .object({
        type: z.enum(["garage", "supplier"]).default("garage"),
        status: z.enum(["pending", "approved", "rejected", "suspended"]).optional(),
      })
      .parse(req.query);

    const where = status ? { status } : {};
    const data =
      type === "garage"
        ? await prismaSystem.garageApplication.findMany({ where, orderBy: { createdAt: "desc" } })
        : await prismaSystem.supplierApplication.findMany({ where, orderBy: { createdAt: "desc" } });

    res.json({ data, type });
  })
);

/**
 * Approving a garage application provisions the tenant: the organization, its
 * main branch, and the owner user with a generated password.
 */
platformRouter.post(
  "/applications/:id/approve",
  handler(async (req, res) => {
    const { type } = z.object({ type: z.enum(["garage", "supplier"]).default("garage") }).parse(req.query);
    const reviewer = req.principal!.sub;

    if (type === "supplier") {
      const app = await prismaSystem.supplierApplication.findUnique({ where: { id: req.params.id } });
      if (!app) throw notFound("Application");
      if (app.status !== "pending") throw conflict(`Application is already ${app.status}`);

      const updated = await prismaSystem.supplierApplication.update({
        where: { id: app.id },
        data: { status: "approved", reviewedBy: reviewer, reviewedAt: new Date() },
      });
      return res.json(updated);
    }

    const app = await prismaSystem.garageApplication.findUnique({ where: { id: req.params.id } });
    if (!app) throw notFound("Application");
    if (app.status !== "pending") throw conflict(`Application is already ${app.status}`);

    const existing = await prismaSystem.user.findUnique({ where: { email: app.email.toLowerCase() } });
    if (existing) throw conflict("A user already exists for this email address");

    const orgId = ulid();
    const branchId = ulid();
    // Temporary credential — emailed, then forced to rotate on first sign-in.
    const tempPassword = randomBytes(9).toString("base64url");

    const [org] = await prismaSystem.$transaction([
      prismaSystem.organization.create({
        data: {
          id: orgId,
          name: app.legalName,
          crNumber: app.crNumber,
          vatNumber: app.vatNumber,
          city: app.city,
          phone: app.phone,
          email: app.email,
          planId: app.planRequested ?? null,
        },
      }),
      prismaSystem.branch.create({
        data: { id: branchId, orgId, name: `${app.legalName} — Main`, city: app.city, isMain: true },
      }),
      prismaSystem.user.create({
        data: {
          id: ulid(),
          orgId,
          branchId,
          role: "owner",
          name: app.contactName,
          email: app.email.toLowerCase(),
          phone: app.phone,
          passwordHash: await bcrypt.hash(tempPassword, 12),
          status: "active",
        },
      }),
      prismaSystem.garageApplication.update({
        where: { id: app.id },
        data: {
          status: "approved",
          reviewedBy: reviewer,
          reviewedAt: new Date(),
          createdOrgId: orgId,
        },
      }),
    ]);

    // TODO(delivery): email the credentials. Never logged in production.
    logger.debug({ email: app.email, tempPassword }, "garage owner provisioned");

    res.status(201).json({ organization: org, ownerEmail: app.email });
  })
);

platformRouter.post(
  "/applications/:id/reject",
  handler(async (req, res) => {
    const { reason } = z.object({ reason: z.string().min(3) }).parse(req.body);
    const { type } = z.object({ type: z.enum(["garage", "supplier"]).default("garage") }).parse(req.query);
    const data = {
      status: "rejected" as const,
      rejectionReason: reason,
      reviewedBy: req.principal!.sub,
      reviewedAt: new Date(),
    };

    const updated =
      type === "garage"
        ? await prismaSystem.garageApplication.update({ where: { id: req.params.id }, data })
        : await prismaSystem.supplierApplication.update({ where: { id: req.params.id }, data });

    res.json(updated);
  })
);

platformRouter.get(
  "/subscription-requests",
  handler(async (req, res) => {
    const { status } = z
      .object({ status: z.enum(["pending", "approved", "rejected", "applied"]).optional() })
      .parse(req.query);
    const data = await prismaSystem.subscriptionRequest.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: "desc" },
      include: { org: { select: { id: true, name: true } } },
    });
    res.json({ data });
  })
);

platformRouter.post(
  "/subscription-requests/:id/approve",
  handler(async (req, res) => {
    const request = await prismaSystem.subscriptionRequest.findUnique({
      where: { id: req.params.id },
    });
    if (!request) throw notFound("Request");
    if (request.status !== "pending") throw conflict(`Request is already ${request.status}`);

    const [updated] = await prismaSystem.$transaction([
      prismaSystem.subscriptionRequest.update({
        where: { id: request.id },
        data: {
          status: "applied",
          reviewedBy: req.principal!.sub,
          reviewedAt: new Date(),
          effectiveAt: new Date(),
        },
      }),
      prismaSystem.organization.update({
        where: { id: request.orgId },
        data: { planId: request.toPlan },
      }),
    ]);
    res.json(updated);
  })
);

platformRouter.post(
  "/subscription-requests/:id/reject",
  handler(async (req, res) => {
    const { reason } = z.object({ reason: z.string().optional() }).parse(req.body ?? {});
    const updated = await prismaSystem.subscriptionRequest.update({
      where: { id: req.params.id },
      data: {
        status: "rejected",
        reason: reason ?? null,
        reviewedBy: req.principal!.sub,
        reviewedAt: new Date(),
      },
    });
    res.json(updated);
  })
);

platformRouter.get(
  "/stores",
  handler(async (_req, res) => {
    const data = await prismaSystem.organization.findMany({
      where: { deletedAt: null },
      include: {
        plan: true,
        _count: { select: { users: true, branches: true, jobs: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(serialiseMoney({ data }));
  })
);

platformRouter.get(
  "/support-tickets",
  handler(async (req, res) => {
    const { status } = z.object({ status: z.string().optional() }).parse(req.query);
    const data = await prismaSystem.supportTicket.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: "desc" },
      include: { org: { select: { id: true, name: true } } },
    });
    res.json({ data });
  })
);

platformRouter.post(
  "/support-tickets/:id/assign",
  handler(async (req, res) => {
    const { assigneeId } = z.object({ assigneeId: z.string() }).parse(req.body);
    const updated = await prismaSystem.supportTicket.update({
      where: { id: req.params.id },
      data: { assignedTo: assigneeId, status: "pending" },
    });
    res.json(updated);
  })
);

platformRouter.get(
  "/system-health",
  handler(async (_req, res) => {
    const data = await prismaSystem.systemHealth.findMany({
      orderBy: { ts: "desc" },
      take: 96,
    });
    res.json({ data, latest: data[0] ?? null });
  })
);

platformRouter.get(
  "/audit-log",
  handler(async (req, res) => {
    const { entity, actor, from, to, limit } = z
      .object({
        entity: z.string().optional(),
        actor: z.string().optional(),
        from: z.coerce.date().optional(),
        to: z.coerce.date().optional(),
        limit: z.coerce.number().int().min(1).max(500).default(100),
      })
      .parse(req.query);

    const data = await prismaSystem.auditLog.findMany({
      where: {
        ...(entity ? { entity } : {}),
        ...(actor ? { actorId: actor } : {}),
        ...(from || to ? { ts: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      },
      orderBy: { ts: "desc" },
      take: limit,
    });
    res.json({ data });
  })
);
