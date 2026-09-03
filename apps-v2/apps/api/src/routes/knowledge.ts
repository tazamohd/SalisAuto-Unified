import { Router } from "express";
import { z } from "zod";
import { DTC_CODES, KB_PROCEDURES, OBD_DEVICES } from "@salis/shared";
import { requirePerm } from "../auth/middleware.js";
import { handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";

/**
 * Technician knowledge base.
 *
 * Procedures, DTC references and torque specs are reference content, not tenant
 * data — they ship with the product rather than being authored per garage, so
 * they are served from the shared package. Moving them into the database is a
 * later step and only changes this file.
 */
export const kbRouter = Router();

kbRouter.get(
  "/procedures",
  requirePerm("technicians", "v"),
  handler(async (req, res) => {
    const { q, cat, make } = z
      .object({ q: z.string().optional(), cat: z.string().optional(), make: z.string().optional() })
      .parse(req.query);

    const needle = q?.toLowerCase();
    const data = (KB_PROCEDURES as any[]).filter((p) => {
      if (cat && p.cat !== cat) return false;
      if (make && !String(p.make).toLowerCase().includes(make.toLowerCase())) return false;
      if (!needle) return true;
      // Bilingual search: the Arabic title must match too, or an Arabic-speaking
      // technician cannot find anything.
      return [p.title, p.ar, p.cat, p.make, p.id].some((v) =>
        String(v ?? "").toLowerCase().includes(needle)
      );
    });
    res.json({ data, categories: [...new Set((KB_PROCEDURES as any[]).map((p) => p.cat))] });
  })
);

kbRouter.get(
  "/procedures/:id",
  requirePerm("technicians", "v"),
  handler(async (req, res) => {
    const proc = (KB_PROCEDURES as any[]).find((p) => p.id === req.params.id);
    if (!proc) throw notFound("Procedure");
    res.json(proc);
  })
);

kbRouter.get(
  "/dtc/:code",
  requirePerm("technicians", "v"),
  handler(async (req, res) => {
    const code = (DTC_CODES as any[]).find(
      (d) => d.code.toLowerCase() === req.params.code.toLowerCase()
    );
    if (!code) throw notFound(`DTC ${req.params.code}`);

    // Procedures that mention this code, so the technician can go straight to the fix.
    const related = (KB_PROCEDURES as any[]).filter((p) =>
      JSON.stringify(p).toLowerCase().includes(String(code.code).toLowerCase())
    );
    res.json({ ...code, procedures: related });
  })
);

kbRouter.get(
  "/torque",
  requirePerm("technicians", "v"),
  handler(async (req, res) => {
    const { make, model } = z
      .object({ make: z.string().optional(), model: z.string().optional() })
      .parse(req.query);
    const needle = [make, model].filter(Boolean).join(" ").toLowerCase();

    const data = (KB_PROCEDURES as any[])
      .filter((p) => p.torque && (!needle || String(p.make).toLowerCase().includes(needle)))
      .map((p) => ({ id: p.id, title: p.title, ar: p.ar, make: p.make, torque: p.torque, ar_torque: p.ar_torque }));
    res.json({ data });
  })
);

kbRouter.get(
  "/wiring",
  requirePerm("technicians", "v"),
  handler(async (req, res) => {
    const { make, model } = z
      .object({ make: z.string().optional(), model: z.string().optional() })
      .parse(req.query);
    // The design catalogues wiring diagrams as procedure media; there is no
    // diagram library in the bundle, so this returns the procedures that carry
    // media rather than inventing content.
    const needle = [make, model].filter(Boolean).join(" ").toLowerCase();
    const data = (KB_PROCEDURES as any[])
      .filter((p) => p.media && (!needle || String(p.make).toLowerCase().includes(needle)))
      .map((p) => ({ id: p.id, title: p.title, make: p.make, media: p.media }));
    res.json({ data, note: "Diagram assets are not part of the design bundle." });
  })
);

/* ------------------------------------------------------------------ *
 * Diagnostics
 * ------------------------------------------------------------------ */

export const diagnosticsRouter = Router();

/** Scan tools available to start a session (OBD_DEVICES in the design data). */
diagnosticsRouter.get(
  "/devices",
  requirePerm("jobcards", "v"),
  handler(async (_req, res) => {
    res.json({ data: OBD_DEVICES });
  })
);

diagnosticsRouter.post(
  "/sessions",
  requirePerm("jobcards", "c"),
  handler(async (req, res) => {
    const body = z
      .object({
        vehicleId: z.string().optional(),
        jobId: z.string().optional(),
        vin: z.string().optional(),
        deviceId: z.string().optional(),
        bay: z.string().optional(),
        protocol: z.string().optional(),
      })
      .parse(req.body);

    const { ulid } = await import("ulid");
    const session = await req.db.diagnosticSession.create({
      data: {
        id: ulid(),
        orgId: req.principal!.orgId,
        vehicleId: body.vehicleId ?? null,
        jobId: body.jobId ?? null,
        deviceId: body.deviceId ?? null,
        bay: body.bay ?? null,
        protocol: body.protocol ?? null,
        status: "live",
      },
    });
    res.status(201).json(serialiseMoney(session));
  })
);

diagnosticsRouter.get(
  "/sessions/:id",
  requirePerm("jobcards", "v"),
  handler(async (req, res) => {
    const session = await req.db.diagnosticSession.findFirst({
      where: { id: req.params.id },
      include: { codes: true, vehicle: true, job: true },
    });
    if (!session) throw notFound("Diagnostic session");
    res.json(serialiseMoney(session));
  })
);

diagnosticsRouter.get(
  "/sessions/:id/dtc",
  requirePerm("jobcards", "v"),
  handler(async (req, res) => {
    const codes = await req.db.diagnosticCode.findMany({
      where: { sessionId: req.params.id },
      orderBy: { severity: "desc" },
    });
    // Enrich with the reference entry so the UI can show cause and symptoms.
    const data = codes.map((c) => ({
      ...c,
      reference: (DTC_CODES as any[]).find((d) => d.code === c.code) ?? null,
    }));
    res.json({ data });
  })
);

/**
 * The five-desk diagnostic report chain the user specified: technician →
 * reception → storekeeper → supervisor → customer. Cost accumulates as it
 * moves, and each desk only sees what it is entitled to.
 */
diagnosticsRouter.post(
  "/reports",
  requirePerm("jobcards", "c"),
  handler(async (req, res) => {
    const body = z
      .object({
        sessionId: z.string().optional(),
        findings: z.any().optional(),
      })
      .parse(req.body);

    const { ulid } = await import("ulid");
    const year = new Date().getFullYear();
    const like = `DR-${year}-`;
    const last = await req.db.diagnosticReport.findFirst({
      where: { reference: { startsWith: like } },
      orderBy: { reference: "desc" },
      select: { reference: true },
    });
    const seq = last ? Number(last.reference.slice(like.length)) + 1 : 1;

    const report = await req.db.diagnosticReport.create({
      data: {
        id: ulid(),
        orgId: req.principal!.orgId,
        sessionId: body.sessionId ?? null,
        reference: `${like}${String(seq).padStart(4, "0")}`,
        findings: body.findings ?? undefined,
        stage: "diagnose",
      },
    });
    res.status(201).json(serialiseMoney(report));
  })
);

const RECIPIENTS = ["reception", "customer", "vehicle_history", "storekeeper", "supervisor"] as const;

diagnosticsRouter.post(
  "/reports/:id/share",
  requirePerm("jobcards", "e"),
  handler(async (req, res) => {
    const { recipients } = z
      .object({ recipients: z.array(z.enum(RECIPIENTS)).min(1) })
      .parse(req.body);

    const report = await req.db.diagnosticReport.findFirst({ where: { id: req.params.id } });
    if (!report) throw notFound("Diagnostic report");

    const { ulid } = await import("ulid");
    await req.db.diagnosticDistribution.createMany({
      data: recipients.map((r) => ({
        id: ulid(),
        reportId: report.id,
        recipient: r,
        state: "sent",
      })),
    });

    const distributions = await req.db.diagnosticDistribution.findMany({
      where: { reportId: report.id },
      orderBy: { at: "asc" },
    });
    res.status(202).json({ data: distributions });
  })
);

/** Advances the report to the next desk, revealing that desk's cost line. */
diagnosticsRouter.post(
  "/reports/:id/advance",
  requirePerm("jobcards", "e"),
  handler(async (req, res) => {
    const body = z
      .object({
        stage: z.enum(["diagnose", "reception", "pricing", "labour", "customer"]),
        partsNet: z.number().int().nonnegative().optional(),
        labourNet: z.number().int().nonnegative().optional(),
        handlingNet: z.number().int().nonnegative().optional(),
        estimatedMins: z.number().int().nonnegative().optional(),
      })
      .parse(req.body);

    const report = await req.db.diagnosticReport.findFirst({ where: { id: req.params.id } });
    if (!report) throw notFound("Diagnostic report");

    const updated = await req.db.diagnosticReport.update({
      where: { id: report.id },
      data: {
        stage: body.stage,
        ...(body.partsNet != null ? { partsNet: BigInt(body.partsNet) } : {}),
        ...(body.labourNet != null ? { labourNet: BigInt(body.labourNet) } : {}),
        ...(body.handlingNet != null ? { handlingNet: BigInt(body.handlingNet) } : {}),
        ...(body.estimatedMins != null ? { estimatedMins: body.estimatedMins } : {}),
      },
    });
    res.json(serialiseMoney(updated));
  })
);
