import express from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { errorHandler } from "./http/errors.js";
import { requireAuth, tenantScope } from "./auth/middleware.js";
import { prisma } from "./db/prisma.js";

import { authRouter } from "./routes/auth.js";
import { publicRouter } from "./routes/public.js";
import { platformRouter } from "./routes/platform.js";
import { subscriptionRouter } from "./routes/subscription.js";
import { adminRouter } from "./routes/admin.js";
import { crmRouter } from "./routes/crm.js";
import {
  appointmentsRouter,
  estimatesRouter,
  invoicesRouter,
  jobsRouter,
  receiptsRouter,
} from "./routes/workshop.js";
import {
  customersRouter,
  departmentsRouter,
  fleetsRouter,
  suppliersRouter,
  techniciansRouter,
  vehiclesRouter,
} from "./routes/entities.js";
import {
  inventoryRouter,
  partsNetworkRouter,
  purchaseOrdersRouter,
} from "./routes/inventory.js";
import {
  accountsRouter,
  expensesRouter,
  journalRouter,
  statementsRouter,
} from "./routes/accounting.js";
import {
  approvalsRouter,
  notificationsRouter,
  reportsRouter,
  searchRouter,
} from "./routes/misc.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()), credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(pinoHttp({ logger }));

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", db: "up" });
  } catch {
    res.status(503).json({ status: "degraded", db: "down" });
  }
});

// --- Unauthenticated ---------------------------------------------------
app.use("/auth", authRouter);
app.use("/public", publicRouter);

// --- Everything below requires a valid access token --------------------
// `tenantScope` opens the RLS-bound transaction, so a handler physically
// cannot read another tenant's rows even if its WHERE clause forgets to.
app.use(requireAuth, tenantScope);

app.use("/platform", platformRouter);
app.use("/subscription", subscriptionRouter);
app.use("/admin", adminRouter);

app.use("/jobs", jobsRouter);
app.use("/appointments", appointmentsRouter);
app.use("/estimates", estimatesRouter);
app.use("/invoices", invoicesRouter);
app.use("/receipts", receiptsRouter);

app.use("/customers", customersRouter);
app.use("/vehicles", vehiclesRouter);
app.use("/fleets", fleetsRouter);

app.use("/inventory", inventoryRouter);
app.use("/purchase-orders", purchaseOrdersRouter);
app.use("/parts-network", partsNetworkRouter);
app.use("/suppliers", suppliersRouter);

app.use("/technicians", techniciansRouter);
app.use("/departments", departmentsRouter);

app.use("/crm", crmRouter);

app.use("/accounting/coa", accountsRouter);
app.use("/accounting/journal-entries", journalRouter);
app.use("/accounting/expenses", expensesRouter);
app.use("/accounting/statements", statementsRouter);

app.use("/approvals", approvalsRouter);
app.use("/notifications", notificationsRouter);
app.use("/reports", reportsRouter);
app.use("/search", searchRouter);

app.use((_req, res) => {
  res.status(404).json({ error: { code: "not_found", message: "No such endpoint" } });
});

app.use(errorHandler);

// Only listen when run directly, so tests can import `app`.
const isMain = process.argv[1]?.endsWith("index.ts") || process.argv[1]?.endsWith("index.js");
if (isMain) {
  const server = app.listen(env.PORT, () => {
    logger.info(`SALIS AUTO API listening on :${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "shutting down");
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}
