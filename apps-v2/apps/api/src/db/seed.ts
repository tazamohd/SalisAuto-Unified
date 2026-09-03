/**
 * Seeds a working tenant from the design's own demo data.
 *
 * handoff/README.md §4 documents the Login screen's 14 demo role cards and the
 * shared password `Demo@1234`. Seeding those exact accounts is what makes the
 * ported Login screen work end to end, and it is the fastest way to prove every
 * role's nav filtering behaves.
 *
 * Idempotent: re-running upserts rather than duplicating.
 */
import bcrypt from "bcryptjs";
import { ulid } from "ulid";
import {
  AI_AGENTS,
  APPOINTMENTS,
  CAMPAIGNS,
  CRM_TASKS,
  CUSTOMERS,
  DEPARTMENTS,
  ESTIMATES,
  FLEETS,
  INVOICES,
  INVOICE_LINES,
  JOBS,
  LEADS,
  OPPORTUNITIES,
  PARTS,
  ROLES,
  SEGMENTS,
  TECHS,
  VEHICLES,
  sarToHalalas,
} from "@salis/shared";
import { prismaSystem as prisma } from "./prisma.js";
import { logger } from "../logger.js";

const DEMO_PASSWORD = "Demo@1234";

/** "SAR 12,840" / "12,840" / 12840 → halalas. */
function money(value: unknown): bigint {
  if (typeof value === "number") return BigInt(sarToHalalas(value));
  const digits = String(value ?? "").replace(/[^\d.]/g, "");
  if (!digits) return 0n;
  return BigInt(sarToHalalas(Number(digits)));
}

/** Deterministic ids, so re-seeding updates rather than duplicating. */
const id = (prefix: string, key: string | number) =>
  `${prefix}_${String(key).replace(/[^A-Za-z0-9]/g, "").slice(0, 20).padEnd(4, "0")}`;

const ORG_ID = "org_salisauto_demo";
const BRANCH_MAIN = "br_riyadh_main";
const BRANCH_JEDDAH = "br_jeddah";

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  /* --- Plans ------------------------------------------------------- */
  const plans = [
    { id: "plan_starter", name: "Starter", nameAr: "المبتدئ", tier: 0, priceNet: money(499) },
    { id: "plan_pro", name: "Pro", nameAr: "المحترف", tier: 1, priceNet: money(1499) },
    { id: "plan_enterprise", name: "Enterprise", nameAr: "المؤسسات", tier: 2, priceNet: money(4999) },
  ];
  for (const p of plans) {
    await prisma.plan.upsert({
      where: { id: p.id },
      create: { ...p, entitlements: { branches: p.tier + 1, users: (p.tier + 1) * 25 } },
      update: { name: p.name, priceNet: p.priceNet },
    });
  }

  /* --- Organization & branches ------------------------------------- */
  await prisma.organization.upsert({
    where: { id: ORG_ID },
    create: {
      id: ORG_ID,
      name: "SALIS AUTO",
      nameAr: "ساليس أوتو",
      crNumber: "1010123456",
      vatNumber: "300000000000003",
      city: "Riyadh",
      phone: "+966112345678",
      email: "info@salisauto.sa",
      planId: "plan_enterprise",
    },
    update: {},
  });

  for (const b of [
    { id: BRANCH_MAIN, name: "Riyadh Main", nameAr: "الرياض الرئيسي", city: "Riyadh", isMain: true },
    { id: BRANCH_JEDDAH, name: "Jeddah", nameAr: "جدة", city: "Jeddah", isMain: false },
  ]) {
    await prisma.branch.upsert({
      where: { id: b.id },
      create: { ...b, orgId: ORG_ID },
      update: { name: b.name },
    });
  }

  /* --- The 14 demo users from the Login screen --------------------- */
  for (const role of ROLES) {
    // superadmin is platform-scoped: it belongs to no tenant.
    const orgId = role.id === "superadmin" ? null : ORG_ID;
    const branchId =
      role.scope === "branch" ? BRANCH_MAIN : role.id === "superadmin" ? null : BRANCH_MAIN;

    await prisma.user.upsert({
      where: { email: role.demo.email },
      create: {
        id: id("usr", role.id),
        orgId,
        branchId,
        role: role.id,
        name: role.demo.name,
        nameAr: role.demo.ar,
        email: role.demo.email,
        passwordHash,
        status: "active",
        locale: "en",
      },
      update: { name: role.demo.name, nameAr: role.demo.ar, role: role.id, passwordHash },
    });
  }

  /* --- Fleets, customers, vehicles --------------------------------- */
  const fleetIds = new Map<string, string>();
  for (const f of FLEETS as any[]) {
    const fid = id("flt", f.name);
    fleetIds.set(f.name, fid);
    await prisma.fleet.upsert({
      where: { id: fid },
      create: { id: fid, orgId: ORG_ID, name: f.name, status: f.contract ?? "active" },
      update: { name: f.name },
    });
  }

  const customerIds = new Map<string, string>();
  for (const c of CUSTOMERS as any[]) {
    const cid = id("cus", c.name);
    customerIds.set(c.name, cid);
    await prisma.customer.upsert({
      where: { id: cid },
      create: {
        id: cid,
        orgId: ORG_ID,
        name: c.name,
        phone: String(c.phone ?? "").replace(/\s/g, ""),
        totalSpent: money(c.spent),
        city: "Riyadh",
      },
      update: { name: c.name, totalSpent: money(c.spent) },
    });
  }

  const vehicleIds = new Map<string, string>();
  for (const v of VEHICLES as any[]) {
    const vid = id("veh", v.plate);
    vehicleIds.set(v.plate, vid);
    const [make, ...rest] = String(v.make).split(" ");
    const year = Number(rest[rest.length - 1]);
    await prisma.vehicle.upsert({
      where: { id: vid },
      create: {
        id: vid,
        orgId: ORG_ID,
        customerId: customerIds.get(v.owner) ?? null,
        plate: v.plate,
        make,
        model: rest.slice(0, -1).join(" ") || rest.join(" "),
        year: Number.isFinite(year) ? year : null,
        mileageKm: Number(String(v.mileage).replace(/\D/g, "")) || 0,
        status: v.status ?? "active",
      },
      update: { plate: v.plate, status: v.status ?? "active" },
    });
  }

  /* --- Technicians & departments ----------------------------------- */
  // The technician demo account needs a technician profile, or the Technician
  // Portal has nothing to resolve "my jobs" against and returns 403.
  const techRole = ROLES.find((r) => r.id === "technician")!;
  const techUser = await prisma.user.findUnique({ where: { email: techRole.demo.email } });

  const techIds = new Map<string, string>();
  for (const [i, t] of (TECHS as any[]).entries()) {
    const tid = id("tec", t.name);
    techIds.set(t.name, tid);
    // Link the first profile to the signed-in demo technician.
    const userId = i === 0 ? techUser?.id ?? null : null;
    await prisma.technician.upsert({
      where: { id: tid },
      create: {
        id: tid,
        orgId: ORG_ID,
        branchId: BRANCH_MAIN,
        userId,
        name: i === 0 ? techRole.demo.name : t.name,
        nameAr: i === 0 ? techRole.demo.ar : null,
        specialty: t.specialty,
        ratingX10: Math.round(Number(t.rating) * 10) || 0,
        hourlyRateNet: BigInt(sarToHalalas(150)),
      },
      update: {
        name: i === 0 ? techRole.demo.name : t.name,
        nameAr: i === 0 ? techRole.demo.ar : null,
        specialty: t.specialty,
        userId,
        hourlyRateNet: BigInt(sarToHalalas(150)),
      },
    });
  }

  for (const d of DEPARTMENTS as any[]) {
    await prisma.department.upsert({
      where: { id: id("dep", d.name) },
      create: {
        id: id("dep", d.name),
        orgId: ORG_ID,
        branchId: BRANCH_MAIN,
        name: d.name,
        head: d.head,
        headcount: d.headcount ?? 0,
        costCenter: d.costCenter,
        icon: d.icon,
      },
      update: { headcount: d.headcount ?? 0 },
    });
  }

  /* --- Parts & stock ------------------------------------------------ */
  for (const p of PARTS as any[]) {
    const pid = id("prt", p.sku);
    await prisma.part.upsert({
      where: { id: pid },
      create: {
        id: pid,
        orgId: ORG_ID,
        sku: p.sku,
        name: p.name,
        priceNet: money(p.price),
        // The design carries no cost price; assume a 35% margin so the
        // redaction rules and inventory valuation have something real to act on.
        costNet: (money(p.price) * 65n) / 100n,
        reorderLevel: p.reorder ?? 0,
      },
      update: { name: p.name, priceNet: money(p.price) },
    });
    await prisma.inventoryLevel.upsert({
      where: { partId_branchId: { partId: pid, branchId: BRANCH_MAIN } },
      create: {
        id: id("lvl", p.sku),
        orgId: ORG_ID,
        partId: pid,
        branchId: BRANCH_MAIN,
        onHand: p.stock ?? 0,
      },
      update: { onHand: p.stock ?? 0 },
    });
  }

  /* --- Job cards ---------------------------------------------------- */
  // The design's job statuses are a coarser set than the lifecycle in
  // FLOW_SPEC.md; map each onto the nearest real state.
  const STATUS_MAP: Record<string, any> = {
    pending: "checkin",
    assigned: "inspection",
    in_progress: "repair",
    completed: "qc",
    delivered: "delivery",
    cancelled: "cancelled",
  };
  let jobSeq = 1;
  const jobIds = new Map<string, string>();
  for (const j of JOBS as any[]) {
    const jid = id("job", j.id);
    jobIds.set(j.id, jid);
    const vehiclePlate = [...vehicleIds.keys()].find((_p, i) => i === jobSeq % vehicleIds.size);
    await prisma.job.upsert({
      where: { id: jid },
      create: {
        id: jid,
        orgId: ORG_ID,
        branchId: BRANCH_MAIN,
        reference: `JOB-2026-${String(jobSeq).padStart(4, "0")}`,
        customerId: customerIds.get(j.cust) ?? [...customerIds.values()][0],
        vehicleId: vehicleIds.get(vehiclePlate!) ?? [...vehicleIds.values()][0],
        serviceType: j.svc,
        status: STATUS_MAP[j.st] ?? "checkin",
        priority: j.pr ?? "medium",
        technicianId: [...techIds.values()][jobSeq % techIds.size] ?? null,
      },
      update: { serviceType: j.svc, priority: j.pr ?? "medium" },
    });
    jobSeq++;
  }

  /* --- Estimates ---------------------------------------------------- */
  let estSeq = 1;
  for (const e of ESTIMATES as any[]) {
    const eid = id("est", e.id);
    const gross = money(e.amount);
    const net = (gross * 100n) / 115n;
    await prisma.estimate.upsert({
      where: { id: eid },
      create: {
        id: eid,
        orgId: ORG_ID,
        reference: `EST-2026-${String(estSeq).padStart(4, "0")}`,
        customerId: customerIds.get(e.cust) ?? [...customerIds.values()][0],
        status: e.status === "draft" ? "draft" : e.status === "approved" ? "approved" : "sent",
        netTotal: net,
        vatTotal: gross - net,
        grossTotal: gross,
      },
      update: { grossTotal: gross },
    });
    estSeq++;
  }

  /* --- Invoices with real lines ------------------------------------- */
  let invSeq = 1;
  for (const inv of INVOICES as any[]) {
    const iid = id("inv", inv.id);
    const lines = (INVOICE_LINES as any[]).map((l, i) => ({
      id: id("ivl", `${inv.id}${i}`),
      kind: l.kind,
      partNumber: l.part ?? null,
      description: l.desc,
      descriptionAr: l.ar ?? null,
      qty: l.qty ?? 1,
      unitNet: money(l.unit),
      sortOrder: i,
    }));
    const net = lines.reduce((s, l) => s + BigInt(l.qty) * l.unitNet, 0n);
    const vat = (net * 1500n + 5000n) / 10000n;

    await prisma.invoice.upsert({
      where: { id: iid },
      create: {
        id: iid,
        orgId: ORG_ID,
        reference: `INV-2026-${String(invSeq).padStart(4, "0")}`,
        customerId: customerIds.get(inv.cust) ?? [...customerIds.values()][0],
        status: inv.status === "paid" ? "paid" : "issued",
        issuedAt: new Date(),
        netTotal: net,
        vatTotal: vat,
        grossTotal: net + vat,
        paidTotal: inv.status === "paid" ? net + vat : 0n,
        sellerVatNumber: "300000000000003",
        lines: { create: lines },
      },
      update: { status: inv.status === "paid" ? "paid" : "issued" },
    });
    invSeq++;
  }

  /* --- Appointments ------------------------------------------------- */
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let apptSeq = 0;
  for (const a of APPOINTMENTS as any[]) {
    const [time, meridiem] = String(a.time).split(" ");
    const [hh, mm] = time.split(":").map(Number);
    const hour = meridiem === "PM" && hh !== 12 ? hh + 12 : meridiem === "AM" && hh === 12 ? 0 : hh;
    const scheduledAt = new Date(today);
    scheduledAt.setHours(hour, mm ?? 0);

    await prisma.appointment.upsert({
      where: { id: id("apt", `${a.time}${a.cust}`) },
      create: {
        id: id("apt", `${a.time}${a.cust}`),
        orgId: ORG_ID,
        branchId: BRANCH_MAIN,
        customerId: customerIds.get(a.cust) ?? null,
        vehicleId: vehicleIds.get(a.plate) ?? null,
        serviceType: a.svc,
        status: a.status === "confirmed" ? "confirmed" : "requested",
        scheduledAt,
        durationMins: a.mins ?? 60,
        bay: a.bay,
      },
      update: { scheduledAt },
    });
    apptSeq++;
  }

  /* --- CRM ---------------------------------------------------------- */
  for (const l of LEADS as any[]) {
    await prisma.lead.upsert({
      where: { id: id("led", l.name) },
      create: {
        id: id("led", l.name),
        orgId: ORG_ID,
        name: l.name,
        company: l.company,
        value: money(l.value),
        source: l.source,
        stage: l.stage,
        score: l.score ?? 0,
      },
      update: { stage: l.stage, score: l.score ?? 0 },
    });
  }
  for (const o of OPPORTUNITIES as any[]) {
    await prisma.opportunity.upsert({
      where: { id: id("opp", o.name) },
      create: {
        id: id("opp", o.name),
        orgId: ORG_ID,
        name: o.name,
        company: o.company,
        value: money(o.value),
        stage: o.stage,
        probability: Number(String(o.prob).replace("%", "")) || 0,
      },
      update: { stage: o.stage },
    });
  }
  for (const s of SEGMENTS as any[]) {
    await prisma.segment.upsert({
      where: { id: id("seg", s.name) },
      create: {
        id: id("seg", s.name),
        orgId: ORG_ID,
        name: s.name,
        // The design stores the rule as prose; encode the one it describes.
        rules: /10,?000/.test(String(s.rules)) ? { totalSpentGte: sarToHalalas(10000) } : {},
        memberCount: s.count ?? 0,
      },
      update: { memberCount: s.count ?? 0 },
    });
  }
  for (const c of CAMPAIGNS as any[]) {
    await prisma.campaign.upsert({
      where: { id: id("cmp", c.name) },
      create: {
        id: id("cmp", c.name),
        orgId: ORG_ID,
        name: c.name,
        channel: c.type,
        status: c.status,
        reach: c.reach ?? 0,
        opens: c.opens ?? 0,
        clicks: c.clicks ?? 0,
        conversions: c.conversions ?? 0,
        budget: money(c.budget),
        spent: money(c.spent),
      },
      update: { status: c.status },
    });
  }
  for (const t of CRM_TASKS as any[]) {
    await prisma.crmTask.upsert({
      where: { id: id("tsk", t.title) },
      create: {
        id: id("tsk", t.title),
        orgId: ORG_ID,
        title: t.title,
        type: t.type,
        priority: t.priority,
        status: t.status,
      },
      update: { status: t.status },
    });
  }

  /* --- Chart of accounts + a balanced opening entry ----------------- */
  const accounts = [
    { code: "1000", name: "Cash & Bank", type: "Assets" },
    { code: "1100", name: "Accounts Receivable", type: "Assets" },
    { code: "1200", name: "Inventory", type: "Assets" },
    { code: "2000", name: "Accounts Payable", type: "Liabilities" },
    { code: "2100", name: "VAT Payable", type: "Liabilities" },
    { code: "3000", name: "Owner's Equity", type: "Equity" },
    { code: "4000", name: "Service Revenue", type: "Revenue" },
    { code: "4100", name: "Parts Revenue", type: "Revenue" },
    { code: "5000", name: "Cost of Parts", type: "Expenses" },
    { code: "5100", name: "Salaries", type: "Expenses" },
  ];
  for (const a of accounts) {
    await prisma.account.upsert({
      where: { id: id("acc", a.code) },
      create: { id: id("acc", a.code), orgId: ORG_ID, ...a },
      update: { name: a.name },
    });
  }

  const openingId = "je_opening_balance";
  const existingOpening = await prisma.journalEntry.findUnique({ where: { id: openingId } });
  if (!existingOpening) {
    await prisma.journalEntry.create({
      data: {
        id: openingId,
        orgId: ORG_ID,
        reference: "JE-2026-0001",
        narration: "Opening balances",
        entryDate: new Date(),
        status: "posted",
        postedAt: new Date(),
        lines: {
          create: [
            { id: ulid(), accountId: id("acc", "1000"), debit: money(842500), credit: 0n },
            { id: ulid(), accountId: id("acc", "3000"), debit: 0n, credit: money(842500) },
          ],
        },
      },
    });
    // Posted entries move balances, so mirror that here.
    await prisma.account.update({
      where: { id: id("acc", "1000") },
      data: { balance: money(842500) },
    });
    await prisma.account.update({
      where: { id: id("acc", "3000") },
      data: { balance: -money(842500) },
    });
  }

  /* --- Platform health sample -------------------------------------- */
  await prisma.systemHealth.create({
    data: {
      id: ulid(),
      uptimePct: 99.9,
      queueDepth: 3,
      errorRatePct: 0.02,
      dbSizeGb: 1.4,
      activeSessions: 12,
    },
  });

  const counts = {
    users: await prisma.user.count(),
    customers: await prisma.customer.count(),
    vehicles: await prisma.vehicle.count(),
    jobs: await prisma.job.count(),
    invoices: await prisma.invoice.count(),
    parts: await prisma.part.count(),
    aiAgents: (AI_AGENTS as any[]).length,
  };
  logger.info(counts, `seed complete — demo password for all roles: ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    logger.error({ err }, "seed failed");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
