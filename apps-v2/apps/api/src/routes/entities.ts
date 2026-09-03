import { z } from "zod";
import { crudRouter } from "../http/crud.js";
import { requirePerm } from "../auth/middleware.js";
import { badRequest, handler, notFound } from "../http/errors.js";
import { serialiseMoney } from "../domain/money.js";
import { redact } from "../domain/audit.js";

/* ------------------------------------------------------------------ *
 * Customers, vehicles, fleets
 * ------------------------------------------------------------------ */

export const customersRouter = crudRouter({
  model: "customer",
  module: "customers",
  label: "Customer",
  searchFields: ["name", "nameAr", "phone", "email"],
  sortable: ["name", "createdAt", "totalSpent"],
  filterable: ["type", "fleetId", "branchId"],
  defaultSort: "name",
  include: { vehicles: true, fleet: true },
  createSchema: z.object({
    name: z.string().min(2),
    nameAr: z.string().optional(),
    phone: z.string().min(6),
    email: z.string().email().optional(),
    type: z.enum(["individual", "fleet", "corporate"]).default("individual"),
    vatNumber: z.string().optional(),
    city: z.string().optional(),
    address: z.string().optional(),
    fleetId: z.string().optional(),
    notes: z.string().optional(),
  }),
  updateSchema: z.object({
    name: z.string().min(2).optional(),
    nameAr: z.string().optional(),
    phone: z.string().min(6).optional(),
    email: z.string().email().nullable().optional(),
    type: z.enum(["individual", "fleet", "corporate"]).optional(),
    vatNumber: z.string().optional(),
    city: z.string().optional(),
    address: z.string().optional(),
    fleetId: z.string().nullable().optional(),
    notes: z.string().optional(),
  }),
});

/** The Customer 360 the CustomerDetail screen renders. */
customersRouter.get(
  "/:id/360",
  requirePerm("customers", "v"),
  handler(async (req, res) => {
    const customer = await req.db.customer.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: {
        vehicles: { where: { deletedAt: null } },
        fleet: true,
        jobs: { where: { deletedAt: null }, orderBy: { openedAt: "desc" }, take: 25, include: { vehicle: true } },
        invoices: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 25 },
        estimates: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 25 },
        feedback: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
    if (!customer) throw notFound("Customer");
    res.json(serialiseMoney(redact(customer, req.principal!.role)));
  })
);

export const vehiclesRouter = crudRouter({
  model: "vehicle",
  module: "vehicles",
  label: "Vehicle",
  searchFields: ["plate", "vin", "make", "model"],
  sortable: ["plate", "createdAt", "mileageKm"],
  filterable: ["status", "customerId", "fleetId", "make"],
  defaultSort: "plate",
  include: { customer: true, fleet: true, mileageLog: { orderBy: { recordedAt: "desc" }, take: 20 } },
  createSchema: z.object({
    plate: z.string().min(2),
    vin: z.string().optional(),
    make: z.string().min(1),
    model: z.string().min(1),
    year: z.number().int().optional(),
    colour: z.string().optional(),
    customerId: z.string().optional(),
    fleetId: z.string().optional(),
    mileageKm: z.number().int().nonnegative().default(0),
    insuranceExpiry: z.coerce.date().optional(),
    registrationExpiry: z.coerce.date().optional(),
  }),
  updateSchema: z.object({
    plate: z.string().min(2).optional(),
    vin: z.string().nullable().optional(),
    make: z.string().optional(),
    model: z.string().optional(),
    year: z.number().int().optional(),
    colour: z.string().optional(),
    status: z.string().optional(),
    customerId: z.string().nullable().optional(),
    fleetId: z.string().nullable().optional(),
    mileageKm: z.number().int().nonnegative().optional(),
    insuranceExpiry: z.coerce.date().nullable().optional(),
    registrationExpiry: z.coerce.date().nullable().optional(),
  }),
});

/** Every job, part and service for one vehicle. */
vehiclesRouter.get(
  "/:id/history",
  requirePerm("vehicles", "v"),
  handler(async (req, res) => {
    const vehicle = await req.db.vehicle.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!vehicle) throw notFound("Vehicle");

    const [jobs, mileage, diagnostics] = await Promise.all([
      req.db.job.findMany({
        where: { vehicleId: vehicle.id, deletedAt: null },
        orderBy: { openedAt: "desc" },
        include: {
          technician: { select: { id: true, name: true } },
          invoices: { select: { id: true, reference: true, grossTotal: true, status: true } },
          transitions: { orderBy: { at: "asc" } },
        },
      }),
      req.db.mileageEntry.findMany({
        where: { vehicleId: vehicle.id },
        orderBy: { recordedAt: "desc" },
      }),
      req.db.diagnosticSession.findMany({
        where: { vehicleId: vehicle.id },
        orderBy: { startedAt: "desc" },
        include: { codes: true },
      }),
    ]);

    res.json(serialiseMoney(redact({ vehicle, jobs, mileage, diagnostics }, req.principal!.role)));
  })
);

/** Attaches registration / insurance documents to a vehicle. */
vehiclesRouter.post(
  "/:id/documents",
  requirePerm("vehicles", "e"),
  handler(async (req, res) => {
    const { fileIds } = z.object({ fileIds: z.array(z.string()).min(1) }).parse(req.body);
    const vehicle = await req.db.vehicle.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });
    if (!vehicle) throw notFound("Vehicle");

    // Files are tenant-scoped by RLS, so this cannot attach another org's file.
    const files = await req.db.fileObject.findMany({ where: { id: { in: fileIds } } });
    if (files.length !== fileIds.length) {
      throw notFound("One or more files");
    }
    await req.db.fileObject.updateMany({
      where: { id: { in: fileIds } },
      data: { kind: "document" },
    });
    res.status(201).json({ vehicleId: vehicle.id, data: files });
  })
);

export const fleetsRouter = crudRouter({
  model: "fleet",
  module: "vehicles",
  label: "Fleet",
  searchFields: ["name", "nameAr", "contractRef"],
  sortable: ["name", "createdAt"],
  filterable: ["status"],
  defaultSort: "name",
  include: { vehicles: true, customers: true },
  createSchema: z.object({
    name: z.string().min(2),
    nameAr: z.string().optional(),
    contractRef: z.string().optional(),
    contractStart: z.coerce.date().optional(),
    contractEnd: z.coerce.date().optional(),
    discountPct: z.number().int().min(0).max(100).default(0),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    nameAr: z.string().optional(),
    contractRef: z.string().optional(),
    contractStart: z.coerce.date().optional(),
    contractEnd: z.coerce.date().optional(),
    status: z.string().optional(),
    discountPct: z.number().int().min(0).max(100).optional(),
  }),
});

/** Records or replaces a fleet's service contract terms. */
fleetsRouter.post(
  "/:id/contracts",
  requirePerm("vehicles", "e"),
  handler(async (req, res) => {
    const body = z
      .object({
        contractRef: z.string().min(1),
        contractStart: z.coerce.date(),
        contractEnd: z.coerce.date(),
        discountPct: z.number().int().min(0).max(100).default(0),
      })
      .parse(req.body);

    if (body.contractEnd <= body.contractStart) {
      throw badRequest("Contract end must be after its start", "contractEnd");
    }

    const fleet = await req.db.fleet.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!fleet) throw notFound("Fleet");

    const updated = await req.db.fleet.update({
      where: { id: fleet.id },
      data: { ...body, status: "active", version: { increment: 1 } },
    });
    res.status(201).json(serialiseMoney(updated));
  })
);

/* ------------------------------------------------------------------ *
 * Team
 * ------------------------------------------------------------------ */

export const techniciansRouter = crudRouter({
  model: "technician",
  module: "technicians",
  label: "Technician",
  searchFields: ["name", "nameAr", "specialty"],
  sortable: ["name", "ratingX10"],
  filterable: ["branchId", "active"],
  defaultSort: "name",
  createSchema: z.object({
    name: z.string().min(2),
    nameAr: z.string().optional(),
    specialty: z.string().optional(),
    branchId: z.string().optional(),
    userId: z.string().optional(),
    hourlyRateNet: z.number().int().nonnegative().default(0).transform((n) => BigInt(n)),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    nameAr: z.string().optional(),
    specialty: z.string().optional(),
    active: z.boolean().optional(),
    branchId: z.string().nullable().optional(),
    hourlyRateNet: z.number().int().nonnegative().optional().transform((n) => (n == null ? undefined : BigInt(n))),
  }),
});

/** Who is working on what, for the TechnicianSchedule screen. */
techniciansRouter.get(
  "/schedule",
  requirePerm("technicians", "v"),
  handler(async (req, res) => {
    const { date, branchId } = z
      .object({ date: z.coerce.date().default(() => new Date()), branchId: z.string().optional() })
      .parse(req.query);

    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60_000);

    const technicians = await req.db.technician.findMany({
      where: { deletedAt: null, active: true, ...(branchId ? { branchId } : {}) },
      include: {
        jobs: {
          where: {
            deletedAt: null,
            status: { notIn: ["closed", "cancelled"] },
            openedAt: { lt: dayEnd },
          },
          include: { vehicle: true, customer: { select: { id: true, name: true, nameAr: true } } },
          orderBy: { openedAt: "asc" },
        },
      },
      orderBy: { name: "asc" },
    });

    res.json(serialiseMoney({ date: dayStart, data: technicians }));
  })
);

/** Assigns a technician to a job card, from the technician side. */
techniciansRouter.post(
  "/:id/assign",
  requirePerm("technicians", "e"),
  handler(async (req, res) => {
    const { jobId } = z.object({ jobId: z.string() }).parse(req.body);

    const tech = await req.db.technician.findFirst({
      where: { id: req.params.id, deletedAt: null, active: true },
    });
    if (!tech) throw notFound("Technician");

    const job = await req.db.job.findFirst({ where: { id: jobId, deletedAt: null } });
    if (!job) throw notFound("Job card");
    if (job.status === "closed" || job.status === "cancelled") {
      throw badRequest(`Cannot assign work to a ${job.status} job card`, "jobId");
    }

    const updated = await req.db.job.update({
      where: { id: job.id },
      data: { technicianId: tech.id, updatedBy: req.principal!.sub, version: { increment: 1 } },
    });
    res.json(serialiseMoney(updated));
  })
);

export const departmentsRouter = crudRouter({
  model: "department",
  module: "hr",
  label: "Department",
  searchFields: ["name", "nameAr", "head", "costCenter"],
  sortable: ["name", "headcount"],
  filterable: ["branchId"],
  defaultSort: "name",
  createSchema: z.object({
    name: z.string().min(2),
    nameAr: z.string().optional(),
    head: z.string().optional(),
    costCenter: z.string().optional(),
    branchId: z.string().optional(),
    headcount: z.number().int().nonnegative().default(0),
    icon: z.string().optional(),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    nameAr: z.string().optional(),
    head: z.string().optional(),
    costCenter: z.string().optional(),
    headcount: z.number().int().nonnegative().optional(),
    icon: z.string().optional(),
  }),
});

export const suppliersRouter = crudRouter({
  model: "supplier",
  module: "procurement",
  label: "Supplier",
  searchFields: ["name", "nameAr", "crNumber", "city"],
  sortable: ["name", "rating"],
  filterable: ["status", "city"],
  defaultSort: "name",
  createSchema: z.object({
    name: z.string().min(2),
    nameAr: z.string().optional(),
    crNumber: z.string().optional(),
    vatNumber: z.string().optional(),
    city: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
  }),
  updateSchema: z.object({
    name: z.string().optional(),
    nameAr: z.string().optional(),
    city: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
    rating: z.number().int().min(0).max(5).optional(),
    status: z.string().optional(),
  }),
});
