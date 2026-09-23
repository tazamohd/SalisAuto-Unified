import { Router, type Request } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import type { PermAction, PermModule } from "@salis/shared";
import { requirePerm } from "../auth/middleware.js";
import { handler, notFound } from "./errors.js";
import { audit, redact } from "../domain/audit.js";
import { serialiseMoney } from "../domain/money.js";
import type { PrismaTx } from "../db/prisma.js";

/**
 * List conventions from handoff/API_ENDPOINTS.md:
 *   ?page=1&pageSize=25&sort=field:desc&q=search&filter[field]=value
 */
export const listParams = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.string().optional(),
  q: z.string().optional(),
});

export function parseSort(sort: string | undefined, allowed: string[], fallback: string) {
  if (!sort) return { [fallback]: "desc" as const };
  const [field, dir] = sort.split(":");
  if (!allowed.includes(field)) return { [fallback]: "desc" as const };
  return { [field]: dir === "asc" ? ("asc" as const) : ("desc" as const) };
}

/** Pulls `filter[field]=value` pairs, keeping only whitelisted fields. */
export function parseFilters(req: Request, allowed: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const raw = req.query as Record<string, unknown>;
  const nested = raw.filter as Record<string, string> | undefined;
  if (nested && typeof nested === "object") {
    for (const [k, v] of Object.entries(nested)) {
      if (allowed.includes(k) && v !== "") out[k] = coerce(v);
    }
  }
  return out;
}

function coerce(v: string): unknown {
  if (v === "true") return true;
  if (v === "false") return false;
  return v;
}

export interface CrudConfig<TCreate extends z.ZodTypeAny, TUpdate extends z.ZodTypeAny> {
  /** Prisma delegate name, e.g. "customer". */
  model: keyof PrismaTx & string;
  /** Permission module this resource belongs to. */
  module: PermModule;
  /** Human name for 404s. */
  label: string;
  createSchema: TCreate;
  updateSchema: TUpdate;
  /** Fields `?q=` searches, case-insensitively. */
  searchFields?: string[];
  /** Fields exposed to `sort=` and `filter[]=`. */
  sortable?: string[];
  filterable?: string[];
  /** Relations expanded on the detail endpoint. */
  include?: Record<string, unknown>;
  /** Default ordering column. */
  defaultSort?: string;
  /** Extra defaults applied on create (org id, generated reference, …). */
  onCreate?: (req: Request, data: Record<string, unknown>) => Promise<Record<string, unknown>>;
  /** Extra transforms applied on update before writing to DB. */
  onUpdate?: (req: Request, id: string, data: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

/**
 * Builds the standard list / detail / create / update / soft-delete routes.
 *
 * Every resource in the design behaves this way, so hand-writing 30 near-copies
 * would be the bug surface, not the feature. Anything with real business rules
 * (job transitions, invoice issue, subscription changes) gets an explicit
 * handler instead.
 */
export function crudRouter<TCreate extends z.ZodTypeAny, TUpdate extends z.ZodTypeAny>(
  cfg: CrudConfig<TCreate, TUpdate>
): Router {
  const router = Router();
  const sortable = cfg.sortable ?? ["createdAt", "updatedAt"];
  const defaultSort = cfg.defaultSort ?? "createdAt";
  const delegate = (req: Request) => (req.db as any)[cfg.model];

  const perm = (action: PermAction) => requirePerm(cfg.module, action);

  router.get(
    "/",
    perm("v"),
    handler(async (req, res) => {
      const { page, pageSize, sort, q } = listParams.parse(req.query);
      const where: Record<string, unknown> = {
        deletedAt: null,
        ...parseFilters(req, cfg.filterable ?? []),
      };
      if (q && cfg.searchFields?.length) {
        where.OR = cfg.searchFields.map((f) => ({
          [f]: { contains: q, mode: "insensitive" },
        }));
      }

      const [data, total] = await Promise.all([
        delegate(req).findMany({
          where,
          orderBy: parseSort(sort, sortable, defaultSort),
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        delegate(req).count({ where }),
      ]);

      res.json(serialiseMoney({ data: redact(data, req.principal!.role), page, pageSize, total }));
    })
  );

  router.get(
    "/:id",
    perm("v"),
    handler(async (req, res) => {
      const row = await delegate(req).findFirst({
        where: { id: req.params.id, deletedAt: null },
        ...(cfg.include ? { include: cfg.include } : {}),
      });
      if (!row) throw notFound(cfg.label);
      res.json(serialiseMoney(redact(row, req.principal!.role)));
    })
  );

  router.post(
    "/",
    perm("c"),
    handler(async (req, res) => {
      const parsed = cfg.createSchema.parse(req.body) as Record<string, unknown>;
      let data: Record<string, unknown> = {
        id: ulid(),
        orgId: req.principal!.orgId,
        createdBy: req.principal!.sub,
        ...parsed,
      };
      if (cfg.onCreate) data = await cfg.onCreate(req, data);

      const row = await delegate(req).create({ data });
      await audit(req.db, req, { action: "create", entity: cfg.model, entityId: row.id, after: row });
      res.status(201).json(serialiseMoney(redact(row, req.principal!.role)));
    })
  );

  router.patch(
    "/:id",
    perm("e"),
    handler(async (req, res) => {
      const parsed = cfg.updateSchema.parse(req.body) as Record<string, unknown>;
      const before = await delegate(req).findFirst({ where: { id: req.params.id, deletedAt: null } });
      if (!before) throw notFound(cfg.label);

      let data = { ...parsed, updatedBy: req.principal!.sub, version: { increment: 1 } };
      if (cfg.onUpdate) data = await cfg.onUpdate(req, req.params.id, data);

      const row = await delegate(req).update({
        where: { id: req.params.id },
        data,
      });
      await audit(req.db, req, {
        action: "update",
        entity: cfg.model,
        entityId: row.id,
        before,
        after: row,
      });
      res.json(serialiseMoney(redact(row, req.principal!.role)));
    })
  );

  router.delete(
    "/:id",
    perm("x"),
    handler(async (req, res) => {
      const before = await delegate(req).findFirst({ where: { id: req.params.id, deletedAt: null } });
      if (!before) throw notFound(cfg.label);

      // Soft delete: history, invoices and the audit trail must keep resolving.
      const row = await delegate(req).update({
        where: { id: req.params.id },
        data: { deletedAt: new Date(), updatedBy: req.principal!.sub },
      });
      await audit(req.db, req, {
        action: "delete",
        entity: cfg.model,
        entityId: row.id,
        before,
      });
      res.status(204).end();
    })
  );

  return router;
}
