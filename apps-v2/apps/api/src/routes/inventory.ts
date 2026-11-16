import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { crudRouter } from "../http/crud.js";
import { requirePerm } from "../auth/middleware.js";
import { badRequest, conflict, handler, notFound } from "../http/errors.js";
import { serialiseMoney, totals } from "../domain/money.js";
import { audit } from "../domain/audit.js";

/* ------------------------------------------------------------------ *
 * Parts & stock
 * ------------------------------------------------------------------ */

export const inventoryRouter = crudRouter({
  model: "part",
  module: "inventory",
  label: "Part",
  searchFields: ["name", "nameAr", "sku", "brand"],
  sortable: ["name", "sku", "priceNet"],
  filterable: ["category", "brand"],
  defaultSort: "name",
  include: { levels: { include: { branch: { select: { id: true, name: true } } } } },
  createSchema: z.object({
    sku: z.string().min(1),
    name: z.string().min(2),
    nameAr: z.string().optional(),
    category: z.string().optional(),
    brand: z.string().optional(),
    priceNet: z.number().int().nonnegative().default(0).transform((n) => BigInt(n)),
    costNet: z.number().int().nonnegative().default(0).transform((n) => BigInt(n)),
    reorderLevel: z.number().int().nonnegative().default(0),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    nameAr: z.string().optional(),
    category: z.string().optional(),
    brand: z.string().optional(),
    priceNet: z.number().int().nonnegative().optional().transform((n) => (n == null ? undefined : BigInt(n))),
    costNet: z.number().int().nonnegative().optional().transform((n) => (n == null ? undefined : BigInt(n))),
    reorderLevel: z.number().int().nonnegative().optional(),
  }),
});

/**
 * Stock movement. Levels are per branch, so this both records the movement and
 * adjusts the level in one transaction — a movement that did not move stock
 * would be worse than no record at all.
 */
inventoryRouter.post(
  "/:id/movement",
  requirePerm("inventory", "e"),
  handler(async (req, res) => {
    const body = z
      .object({
        type: z.enum(["in", "out", "transfer", "adjust"]),
        qty: z.number().int(),
        branchId: z.string().optional(),
        toBranchId: z.string().optional(),
        ref: z.string().optional(),
        note: z.string().optional(),
      })
      .parse(req.body);

    const part = await req.db.part.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!part) throw notFound("Part");

    const branchId = body.branchId ?? req.principal!.branchId;
    if (!branchId) throw badRequest("branchId is required — stock is held per branch", "branchId");
    if (body.type === "transfer" && !body.toBranchId) {
      throw badRequest("toBranchId is required for a transfer", "toBranchId");
    }
    if (body.qty === 0) throw badRequest("qty must be non-zero", "qty");

    const delta =
      body.type === "in" ? Math.abs(body.qty)
      : body.type === "out" ? -Math.abs(body.qty)
      : body.type === "transfer" ? -Math.abs(body.qty)
      : body.qty; // adjust: signed

    const level = await req.db.inventoryLevel.findUnique({
      where: { partId_branchId: { partId: part.id, branchId } },
    });
    const current = level?.onHand ?? 0;
    if (current + delta < 0) {
      throw conflict(`Only ${current} in stock at this branch — cannot move ${Math.abs(delta)}`);
    }

    await req.db.inventoryLevel.upsert({
      where: { partId_branchId: { partId: part.id, branchId } },
      create: {
        id: ulid(),
        orgId: req.principal!.orgId,
        partId: part.id,
        branchId,
        onHand: current + delta,
      },
      update: { onHand: current + delta },
    });

    if (body.type === "transfer" && body.toBranchId) {
      const dest = await req.db.inventoryLevel.findUnique({
        where: { partId_branchId: { partId: part.id, branchId: body.toBranchId } },
      });
      await req.db.inventoryLevel.upsert({
        where: { partId_branchId: { partId: part.id, branchId: body.toBranchId } },
        create: {
          id: ulid(),
          orgId: req.principal!.orgId,
          partId: part.id,
          branchId: body.toBranchId,
          onHand: Math.abs(body.qty),
        },
        update: { onHand: (dest?.onHand ?? 0) + Math.abs(body.qty) },
      });
    }

    const movement = await req.db.inventoryMovement.create({
      data: {
        id: ulid(),
        orgId: req.principal!.orgId,
        partId: part.id,
        branchId,
        type: body.type,
        qty: delta,
        reference: body.ref ?? null,
        note: body.note ?? null,
        actorId: req.principal!.sub,
      },
    });

    await audit(req.db, req, {
      action: `stock:${body.type}`,
      entity: "part",
      entityId: part.id,
      before: { onHand: current },
      after: { onHand: current + delta },
    });

    res.status(201).json(serialiseMoney({ movement, onHand: current + delta }));
  })
);

/* ------------------------------------------------------------------ *
 * Purchase orders
 * ------------------------------------------------------------------ */

export const purchaseOrdersRouter = crudRouter({
  model: "purchaseOrder",
  module: "procurement",
  label: "Purchase order",
  searchFields: ["reference"],
  sortable: ["createdAt", "expectedAt", "grossTotal", "status"],
  filterable: ["status", "supplierId", "branchId"],
  include: { lines: { include: { part: true } }, supplier: true },
  createSchema: z.object({
    supplierId: z.string().optional(),
    branchId: z.string().optional(),
    expectedAt: z.coerce.date().optional(),
  }),
  updateSchema: z.object({
    supplierId: z.string().nullable().optional(),
    expectedAt: z.coerce.date().optional(),
    status: z.enum(["draft", "pending_approval", "approved", "sent", "cancelled"]).optional(),
  }),
  onCreate: async (req, data) => {
    const year = new Date().getFullYear();
    const like = `PO-${year}-`;
    const last = await req.db.purchaseOrder.findFirst({
      where: { reference: { startsWith: like } },
      orderBy: { reference: "desc" },
      select: { reference: true },
    });
    const seq = last ? Number(last.reference.slice(like.length)) + 1 : 1;
    return {
      ...data,
      reference: `${like}${String(seq).padStart(4, "0")}`,
      branchId: data.branchId ?? req.principal!.branchId,
    };
  },
});

purchaseOrdersRouter.put(
  "/:id/lines",
  requirePerm("procurement", "e"),
  handler(async (req, res) => {
    const lines = z
      .array(
        z.object({
          partId: z.string().optional(),
          description: z.string().min(1),
          qty: z.number().int().positive(),
          unitNet: z.number().int().nonnegative(),
        })
      )
      .parse(req.body?.lines ?? req.body);

    const po = await req.db.purchaseOrder.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!po) throw notFound("Purchase order");
    if (po.status !== "draft") throw conflict("Only a draft purchase order can be edited");

    const t = totals(lines);
    const updated = await req.db.purchaseOrder.update({
      where: { id: po.id },
      data: {
        netTotal: t.net,
        vatTotal: t.vat,
        grossTotal: t.gross,
        version: { increment: 1 },
        lines: {
          deleteMany: {},
          create: lines.map((l) => ({ id: ulid(), ...l, unitNet: BigInt(l.unitNet) })),
        },
      },
      include: { lines: true },
    });
    res.json(serialiseMoney(updated));
  })
);

/** Receiving raises stock for each received line. */
purchaseOrdersRouter.post(
  "/:id/receive",
  requirePerm("procurement", "e"),
  handler(async (req, res) => {
    const body = z
      .object({
        lines: z.array(z.object({ lineId: z.string(), qty: z.number().int().positive() })).min(1),
        branchId: z.string().optional(),
      })
      .parse(req.body);

    const po = await req.db.purchaseOrder.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { lines: true },
    });
    if (!po) throw notFound("Purchase order");
    if (po.status === "cancelled") throw conflict("Purchase order was cancelled");

    const branchId = body.branchId ?? po.branchId ?? req.principal!.branchId;
    if (!branchId) throw badRequest("branchId is required", "branchId");

    for (const entry of body.lines) {
      const line = po.lines.find((l) => l.id === entry.lineId);
      if (!line) throw badRequest(`Unknown line ${entry.lineId}`);
      const remaining = line.qty - line.received;
      if (entry.qty > remaining) {
        throw conflict(`Line ${line.description}: only ${remaining} still outstanding`);
      }

      await req.db.purchaseOrderLine.update({
        where: { id: line.id },
        data: { received: { increment: entry.qty } },
      });

      if (line.partId) {
        const level = await req.db.inventoryLevel.findUnique({
          where: { partId_branchId: { partId: line.partId, branchId } },
        });
        await req.db.inventoryLevel.upsert({
          where: { partId_branchId: { partId: line.partId, branchId } },
          create: {
            id: ulid(),
            orgId: po.orgId,
            partId: line.partId,
            branchId,
            onHand: entry.qty,
          },
          update: { onHand: (level?.onHand ?? 0) + entry.qty },
        });
        await req.db.inventoryMovement.create({
          data: {
            id: ulid(),
            orgId: po.orgId,
            partId: line.partId,
            branchId,
            type: "in",
            qty: entry.qty,
            reference: po.reference,
            actorId: req.principal!.sub,
          },
        });
      }
    }

    const refreshed = await req.db.purchaseOrder.findUnique({
      where: { id: po.id },
      include: { lines: true },
    });
    const fullyReceived = refreshed!.lines.every((l) => l.received >= l.qty);

    const updated = await req.db.purchaseOrder.update({
      where: { id: po.id },
      data: { status: fullyReceived ? "received" : "partially_received" },
      include: { lines: true },
    });

    await audit(req.db, req, { action: "receive", entity: "purchaseOrder", entityId: po.id });
    res.json(serialiseMoney(updated));
  })
);

/* ------------------------------------------------------------------ *
 * Parts network (B2B RFQ marketplace)
 * ------------------------------------------------------------------ */

export const partsNetworkRouter = Router();

partsNetworkRouter.get(
  "/requests",
  requirePerm("network", "v"),
  handler(async (req, res) => {
    const rows = await req.db.partsRfq.findMany({
      where: { orgId: req.principal!.orgId },
      orderBy: { createdAt: "desc" },
      include: { quotes: true },
    });
    res.json(serialiseMoney({ data: rows }));
  })
);

partsNetworkRouter.post(
  "/requests",
  requirePerm("network", "c"),
  handler(async (req, res) => {
    const body = z
      .object({
        partNumber: z.string().min(1),
        partName: z.string().min(1),
        partNameAr: z.string().optional(),
        brand: z.string().optional(),
        altBrands: z.array(z.string()).default([]),
        qty: z.number().int().positive(),
        vehicleMake: z.string().optional(),
        vehicleModel: z.string().optional(),
        vehicleYear: z.number().int().optional(),
        vin: z.string().optional(),
        fulfilment: z.enum(["delivery", "pickup"]).default("delivery"),
        targetRegions: z.array(z.string()).min(1),
      })
      .parse(req.body);

    const year = new Date().getFullYear();
    const like = `RFQ-${year}-`;
    const last = await req.db.partsRfq.findFirst({
      where: { reference: { startsWith: like } },
      orderBy: { reference: "desc" },
      select: { reference: true },
    });
    const seq = last ? Number(last.reference.slice(like.length)) + 1 : 1;

    const rfq = await req.db.partsRfq.create({
      data: {
        id: ulid(),
        orgId: req.principal!.orgId,
        reference: `${like}${String(seq).padStart(5, "0")}`,
        createdBy: req.principal!.sub,
        ...body,
      },
    });
    res.status(201).json(serialiseMoney(rfq));
  })
);

partsNetworkRouter.get(
  "/requests/:id/quotes",
  requirePerm("network", "v"),
  handler(async (req, res) => {
    const rfq = await req.db.partsRfq.findFirst({ where: { id: req.params.id } });
    if (!rfq) throw notFound("Request");
    const quotes = await req.db.partsQuote.findMany({
      where: { rfqId: rfq.id },
      include: { supplier: true },
      orderBy: { unitNet: "asc" },
    });
    res.json(serialiseMoney({ data: quotes }));
  })
);

/** Accepting a quote closes the RFQ and creates the order. */
partsNetworkRouter.post(
  "/requests/:id/quotes/:qid/accept",
  requirePerm("network", "e"),
  handler(async (req, res) => {
    const rfq = await req.db.partsRfq.findFirst({ where: { id: req.params.id } });
    if (!rfq) throw notFound("Request");
    if (rfq.status === "ordered") throw conflict("This request already has an accepted quote");

    const quote = await req.db.partsQuote.findFirst({
      where: { id: req.params.qid, rfqId: rfq.id },
    });
    if (!quote) throw notFound("Quote");

    const amount = BigInt(quote.unitNet) * BigInt(rfq.qty) + quote.deliverySurcharge;
    const year = new Date().getFullYear();
    const like = `ORD-${year}-`;
    const last = await req.db.partsOrder.findFirst({
      where: { reference: { startsWith: like } },
      orderBy: { reference: "desc" },
      select: { reference: true },
    });
    const seq = last ? Number(last.reference.slice(like.length)) + 1 : 1;

    const [order] = await Promise.all([
      req.db.partsOrder.create({
        data: {
          id: ulid(),
          orgId: rfq.orgId,
          reference: `${like}${String(seq).padStart(5, "0")}`,
          rfqId: rfq.id,
          quoteId: quote.id,
          amount,
          expectedAt: new Date(Date.now() + quote.deliveryDays * 24 * 60 * 60_000),
        },
      }),
      req.db.partsQuote.update({ where: { id: quote.id }, data: { status: "selected" } }),
      req.db.partsQuote.updateMany({
        where: { rfqId: rfq.id, id: { not: quote.id } },
        data: { status: "not_selected" },
      }),
      req.db.partsRfq.update({ where: { id: rfq.id }, data: { status: "ordered" } }),
    ]);

    await audit(req.db, req, { action: "accept-quote", entity: "partsRfq", entityId: rfq.id });
    res.status(201).json(serialiseMoney(order));
  })
);

/** RFQs broadcast to this org as a supplier. */
partsNetworkRouter.get(
  "/incoming",
  requirePerm("network", "v"),
  handler(async (req, res) => {
    const org = await req.db.organization.findFirst({ where: { id: req.principal!.orgId } });
    const rows = await req.db.partsRfq.findMany({
      where: {
        orgId: { not: req.principal!.orgId },
        status: "open",
        ...(org?.city ? { targetRegions: { has: org.city } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json(serialiseMoney({ data: rows }));
  })
);

partsNetworkRouter.post(
  "/incoming/:id/quote",
  requirePerm("network", "c"),
  handler(async (req, res) => {
    const body = z
      .object({
        unitNet: z.number().int().nonnegative(),
        available: z.number().int().nonnegative(),
        brand: z.string().optional(),
        condition: z.enum(["new", "used", "refurbished", "oem", "aftermarket"]).default("new"),
        warrantyMonths: z.number().int().nonnegative().default(0),
        deliveryDays: z.number().int().nonnegative().default(1),
        deliverySurcharge: z.number().int().nonnegative().default(0),
      })
      .parse(req.body);

    const quote = await req.db.partsQuote.create({
      data: {
        id: ulid(),
        rfqId: req.params.id,
        supplierOrgId: req.principal!.orgId,
        ...body,
        unitNet: BigInt(body.unitNet),
        deliverySurcharge: BigInt(body.deliverySurcharge),
      },
    });
    res.status(201).json(serialiseMoney(quote));
  })
);

partsNetworkRouter.get(
  "/orders",
  requirePerm("network", "v"),
  handler(async (req, res) => {
    const rows = await req.db.partsOrder.findMany({
      where: { orgId: req.principal!.orgId },
      orderBy: { createdAt: "desc" },
      include: { rfq: true },
    });
    res.json(serialiseMoney({ data: rows }));
  })
);

partsNetworkRouter.get(
  "/members",
  requirePerm("network", "v"),
  handler(async (req, res) => {
    const rows = await req.db.supplier.findMany({
      where: { deletedAt: null, status: "active" },
      orderBy: { rating: "desc" },
    });
    res.json(serialiseMoney({ data: rows }));
  })
);
