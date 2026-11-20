/** Proves the RLS policies isolate tenants, rather than assuming they do. */
import bcrypt from "bcryptjs";
import { prisma, prismaSystem, withTenant } from "../prisma.js";

const OTHER_ORG = "org_rival_garage";

async function main() {
  await prismaSystem.organization.upsert({
    where: { id: OTHER_ORG },
    create: { id: OTHER_ORG, name: "Rival Garage", city: "Jeddah" },
    update: {},
  });
  await prismaSystem.branch.upsert({
    where: { id: "br_rival" },
    create: { id: "br_rival", orgId: OTHER_ORG, name: "Rival Main", isMain: true },
    update: {},
  });
  await prismaSystem.customer.upsert({
    where: { id: "cus_rival_secret" },
    create: { id: "cus_rival_secret", orgId: OTHER_ORG, name: "Rival Secret Customer", phone: "+966500000000" },
    update: {},
  });

  const salis = { orgId: "org_salisauto_demo", branchId: "br_riyadh_main", scope: "all" as const, sub: "usr_owner" };
  const rival = { orgId: OTHER_ORG, branchId: "br_rival", scope: "all" as const, sub: "usr_rival" };
  const branchScoped = { orgId: "org_salisauto_demo", branchId: "br_jeddah", scope: "branch" as const, sub: "usr_manager" };
  const platform = { orgId: "", branchId: null, scope: "platform" as const, sub: "usr_superadmin" };

  const names = async (p: any) =>
    (await withTenant(p, (tx) => tx.customer.findMany({ select: { name: true } }))).map((c) => c.name);

  console.log("SALIS tenant sees      :", await names(salis));
  console.log("Rival tenant sees      :", await names(rival));
  console.log("Platform scope sees    :", (await names(platform)).length, "customers across all tenants");

  // Direct targeted read of another tenant's row by primary key.
  const stolen = await withTenant(salis, (tx) =>
    tx.customer.findFirst({ where: { id: "cus_rival_secret" } })
  );
  console.log("SALIS reading rival row by id:", stolen === null ? "BLOCKED (null)" : `LEAKED -> ${stolen.name}`);

  // Branch-scoped visibility on jobs.
  const jobsMain = await withTenant(
    { ...branchScoped, branchId: "br_riyadh_main" },
    (tx) => tx.job.count()
  );
  const jobsJeddah = await withTenant(branchScoped, (tx) => tx.job.count());
  console.log(`Branch-scoped job counts: Riyadh=${jobsMain} Jeddah=${jobsJeddah} (all jobs are seeded in Riyadh)`);
}

main().finally(() => prisma.$disconnect());
