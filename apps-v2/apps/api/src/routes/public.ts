import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ulid } from "ulid";
import { normalizePhone } from "@salis/shared";
import { prismaSystem } from "../db/prisma.js";
import { badRequest, conflict, handler, notFound } from "../http/errors.js";
import { issueOtp, verifyOtp } from "./auth.js";
import { serialiseMoney } from "../domain/money.js";

/**
 * Unauthenticated endpoints (handoff/README.md §6a/§6b).
 *
 * These are the only routes that write without a tenant context, so each one
 * writes to a quarantined table (`*_applications`) or creates a pending user —
 * never to live operational data.
 */
export const publicRouter = Router();

publicRouter.post(
  "/garage-applications",
  handler(async (req, res) => {
    const body = z
      .object({
        legalName: z.string().min(2),
        crNumber: z.string().optional(),
        vatNumber: z.string().optional(),
        contactName: z.string().min(2),
        phone: z.string().min(6),
        email: z.string().email(),
        city: z.string().optional(),
        planRequested: z.string().optional(),
        notes: z.string().max(2000).optional(),
      })
      .parse(req.body);

    const application = await prismaSystem.garageApplication.create({
      data: { id: ulid(), ...body, phone: normalizePhone(body.phone) },
    });
    res.status(201).json({ id: application.id, status: application.status });
  })
);

publicRouter.post(
  "/supplier-applications",
  handler(async (req, res) => {
    const body = z
      .object({
        company: z.string().min(2),
        crNumber: z.string().optional(),
        vatNumber: z.string().optional(),
        contactName: z.string().min(2),
        phone: z.string().min(6),
        email: z.string().email(),
        categories: z.array(z.string()).default([]),
        regions: z.array(z.string()).default([]),
      })
      .parse(req.body);

    const application = await prismaSystem.supplierApplication.create({
      data: { id: ulid(), ...body, phone: normalizePhone(body.phone) },
    });
    res.status(201).json({ id: application.id, status: application.status });
  })
);

/**
 * Customers sign up against a specific garage — the URL, the reception QR or
 * the app carries `garageId` (README §6b).
 */
publicRouter.post(
  "/customers/register",
  handler(async (req, res) => {
    const body = z
      .object({
        garageId: z.string().min(1),
        name: z.string().min(2),
        phone: z.string().min(6),
        email: z.string().email().optional(),
        password: z.string().min(10),
      })
      .parse(req.body);

    const garage = await prismaSystem.organization.findFirst({
      where: { id: body.garageId, status: "active", deletedAt: null },
    });
    if (!garage) throw notFound("Garage");

    const phone = normalizePhone(body.phone);
    const email = body.email?.toLowerCase() ?? `${phone.replace("+", "")}@customer.salisauto.sa`;

    const existing = await prismaSystem.user.findUnique({ where: { email } });
    if (existing) throw conflict("An account already exists for this contact");

    const user = await prismaSystem.user.create({
      data: {
        id: ulid(),
        role: "customer",
        name: body.name,
        email,
        phone,
        passwordHash: await bcrypt.hash(body.password, 12),
        // Pending until the OTP is confirmed.
        status: "pending",
        orgId: garage.id,
        garageId: garage.id,
      },
    });

    await issueOtp(phone, "register");
    res.status(201).json({ id: user.id, status: user.status, otpSentTo: phone });
  })
);

publicRouter.post(
  "/customers/verify-otp",
  handler(async (req, res) => {
    const { phone, otp } = z
      .object({ phone: z.string().min(6), otp: z.string().length(6) })
      .parse(req.body);

    const normalised = normalizePhone(phone);
    await verifyOtp(normalised, "register", otp);

    const user = await prismaSystem.user.findFirst({
      where: { phone: normalised, role: "customer" },
      orderBy: { createdAt: "desc" },
    });
    if (!user) throw notFound("Registration");

    await prismaSystem.user.update({ where: { id: user.id }, data: { status: "active" } });
    res.json({ status: "active" });
  })
);

publicRouter.post(
  "/customers/resend-otp",
  handler(async (req, res) => {
    const { phone } = z.object({ phone: z.string().min(6) }).parse(req.body);
    await issueOtp(normalizePhone(phone), "register");
    res.status(202).json({ status: "sent" });
  })
);

/** Plan catalogue for the marketing site. */
publicRouter.get(
  "/plans",
  handler(async (_req, res) => {
    const plans = await prismaSystem.plan.findMany({
      where: { active: true },
      orderBy: { tier: "asc" },
    });
    res.json(serialiseMoney({ data: plans }));
  })
);

publicRouter.post(
  "/*",
  handler(async () => {
    throw badRequest("Unknown public endpoint");
  })
);
