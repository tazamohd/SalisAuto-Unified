import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { createHash, randomBytes } from "node:crypto";
import { requirePerm } from "../auth/middleware.js";
import { badRequest, forbidden, handler, notFound } from "../http/errors.js";
import { env } from "../env.js";
import { audit } from "../domain/audit.js";

/**
 * File metadata and short-lived read URLs.
 *
 * The bytes belong in an object store (S3/GCS), which needs credentials this
 * deployment does not have — so uploads register metadata and return a signed
 * PUT target, and reads return a signed GET. Swapping the two `sign*` helpers
 * for a real SDK call is the whole integration.
 *
 * Deliberately *not* streaming bytes through the API: inspection photos and
 * diagnostic attachments would saturate it, and a signed direct upload is the
 * standard shape.
 */
export const filesRouter = Router();

const ALLOWED_MIME = [
  "image/jpeg", "image/png", "image/webp", "image/heic",
  "application/pdf",
  "video/mp4", "video/quicktime",
];

const MAX_BYTES = 25 * 1024 * 1024;

function signUrl(storageKey: string, method: "GET" | "PUT", ttlSeconds = 300): string {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  // HMAC over the key so a URL cannot be forged or its expiry extended.
  const sig = createHash("sha256")
    .update(`${method}:${storageKey}:${expires}:${env.JWT_SECRET}`)
    .digest("hex")
    .slice(0, 32);
  return `/files/blob/${encodeURIComponent(storageKey)}?expires=${expires}&sig=${sig}&method=${method}`;
}

filesRouter.post(
  "/upload",
  handler(async (req, res) => {
    const body = z
      .object({
        filename: z.string().min(1).max(255),
        mime: z.string(),
        size: z.number().int().positive(),
        kind: z.enum(["attachment", "inspection", "signature", "document", "avatar"]).default("attachment"),
        jobId: z.string().optional(),
      })
      .parse(req.body);

    if (!ALLOWED_MIME.includes(body.mime)) {
      throw badRequest(`Unsupported file type: ${body.mime}`, "mime");
    }
    if (body.size > MAX_BYTES) {
      throw badRequest(`File exceeds the ${MAX_BYTES / 1024 / 1024}MB limit`, "size");
    }

    const id = ulid();
    // Namespaced by tenant so a misconfigured bucket policy still segregates.
    const storageKey = `${req.principal!.orgId}/${body.kind}/${id}-${randomBytes(4).toString("hex")}`;

    const file = await req.db.fileObject.create({
      data: {
        id,
        orgId: req.principal!.orgId,
        jobId: body.jobId ?? null,
        kind: body.kind,
        filename: body.filename,
        mime: body.mime,
        size: body.size,
        storageKey,
        uploadedBy: req.principal!.sub,
      },
    });

    await audit(req.db, req, { action: "upload", entity: "file", entityId: file.id, after: { filename: body.filename } });

    res.status(201).json({
      id: file.id,
      url: signUrl(storageKey, "GET"),
      uploadUrl: signUrl(storageKey, "PUT"),
      mime: file.mime,
      size: file.size,
    });
  })
);

filesRouter.get(
  "/:id",
  handler(async (req, res) => {
    const file = await req.db.fileObject.findFirst({ where: { id: req.params.id } });
    if (!file) throw notFound("File");
    // 307 preserves the method and keeps the signed URL out of the response body.
    res.redirect(307, signUrl(file.storageKey, "GET"));
  })
);

filesRouter.delete(
  "/:id",
  handler(async (req, res) => {
    const file = await req.db.fileObject.findFirst({ where: { id: req.params.id } });
    if (!file) throw notFound("File");
    if (file.uploadedBy !== req.principal!.sub && !["owner", "manager"].includes(req.principal!.role)) {
      throw forbidden("Only the uploader or a manager can remove a file");
    }
    await req.db.fileObject.delete({ where: { id: file.id } });
    await audit(req.db, req, { action: "delete", entity: "file", entityId: file.id });
    res.status(204).end();
  })
);

/* ------------------------------------------------------------------ *
 * Server-sent events
 * ------------------------------------------------------------------ */

export const streamsRouter = Router();

/**
 * SSE rather than WebSockets, per handoff/API_ENDPOINTS.md — these flows are
 * one-way, and SSE reconnects on its own.
 *
 * Polling the row is honest for a single-process deployment. A multi-instance
 * deployment should replace the interval with Postgres LISTEN/NOTIFY or Redis
 * pub/sub; the client contract does not change.
 */
function openStream(res: Parameters<Router["get"]>[1] extends never ? never : any) {
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    // Defeats proxy buffering, which otherwise holds events until the buffer fills.
    "x-accel-buffering": "no",
  });
  res.write("retry: 3000\n\n");
}

function send(res: any, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

streamsRouter.get(
  "/jobs/:id",
  requirePerm("jobcards", "v"),
  handler(async (req, res) => {
    openStream(res);
    let lastStatus: string | null = null;

    const tick = async () => {
      const job = await req.db.job.findFirst({
        where: { id: req.params.id, deletedAt: null },
        select: { status: true, updatedAt: true },
      });
      if (!job) return;
      if (job.status !== lastStatus) {
        lastStatus = job.status;
        send(res, "status", { status: job.status, at: job.updatedAt });
      }
    };

    await tick();
    const interval = setInterval(() => void tick().catch(() => {}), 3000);
    // Heartbeat keeps intermediaries from closing an idle connection.
    const beat = setInterval(() => res.write(": ping\n\n"), 20000);
    req.on("close", () => {
      clearInterval(interval);
      clearInterval(beat);
    });
  })
);

streamsRouter.get(
  "/diagnostics/:sessionId",
  requirePerm("jobcards", "v"),
  handler(async (req, res) => {
    openStream(res);
    const tick = async () => {
      const s = await req.db.diagnosticSession.findFirst({
        where: { id: req.params.sessionId },
        select: { snapshot: true, status: true },
      });
      if (s) send(res, "sensors", s);
    };
    await tick();
    const interval = setInterval(() => void tick().catch(() => {}), 1000);
    const beat = setInterval(() => res.write(": ping\n\n"), 20000);
    req.on("close", () => {
      clearInterval(interval);
      clearInterval(beat);
    });
  })
);

streamsRouter.get(
  "/notifications",
  handler(async (req, res) => {
    openStream(res);
    let since = new Date();
    const tick = async () => {
      const rows = await req.db.notification.findMany({
        where: { userId: req.principal!.sub, createdAt: { gt: since } },
        orderBy: { createdAt: "asc" },
      });
      if (rows.length) {
        since = rows[rows.length - 1].createdAt;
        for (const n of rows) send(res, "notification", n);
      }
    };
    const interval = setInterval(() => void tick().catch(() => {}), 5000);
    const beat = setInterval(() => res.write(": ping\n\n"), 20000);
    req.on("close", () => {
      clearInterval(interval);
      clearInterval(beat);
    });
  })
);

streamsRouter.get(
  "/ai/chat/:threadId",
  requirePerm("ai", "v"),
  handler(async (_req, res) => {
    openStream(res);
    send(res, "error", { message: "No model provider is configured." });
    res.end();
  })
);
