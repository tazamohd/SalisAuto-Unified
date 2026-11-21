import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ulid } from "ulid";
import { createHash, randomBytes } from "node:crypto";
import { PERMS, ROLES, resolveRole, roleMeta } from "@salis/shared";
import { crudRouter } from "../http/crud.js";
import { requirePerm } from "../auth/middleware.js";
import { conflict, handler, notFound } from "../http/errors.js";
import { audit } from "../domain/audit.js";
import { serialiseMoney } from "../domain/money.js";
import { logger } from "../logger.js";

export const adminRouter = Router();

/* ------------------------------------------------------------------ *
 * Users
 * ------------------------------------------------------------------ */

const ROLE_IDS = ROLES.map((r) => r.id) as [string, ...string[]];

/** Never return the password hash, whatever the query shape. */
const USER_FIELDS = {
  id: true,
  name: true,
  nameAr: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  orgId: true,
  branchId: true,
  avatarUrl: true,
  locale: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

adminRouter.get(
  "/users",
  requirePerm("admin", "v"),
  handler(async (req, res) => {
    const { q, role, branchId } = z
      .object({ q: z.string().optional(), role: z.string().optional(), branchId: z.string().optional() })
      .parse(req.query);

    const data = await req.db.user.findMany({
      where: {
        deletedAt: null,
        ...(role ? { role: resolveRole(role) } : {}),
        ...(branchId ? { branchId } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      select: USER_FIELDS,
      orderBy: { name: "asc" },
    });
    res.json({ data });
  })
);

adminRouter.post(
  "/users",
  requirePerm("admin", "c"),
  handler(async (req, res) => {
    const body = z
      .object({
        name: z.string().min(2),
        nameAr: z.string().optional(),
        email: z.string().email(),
        phone: z.string().optional(),
        role: z.enum(ROLE_IDS),
        branchId: z.string().optional(),
        password: z.string().min(10).optional(),
      })
      .parse(req.body);

    const email = body.email.toLowerCase();
    const existing = await req.db.user.findUnique({ where: { email } });
    if (existing) throw conflict("A user with this email already exists");

    const password = body.password ?? randomBytes(9).toString("base64url");
    const user = await req.db.user.create({
      data: {
        id: ulid(),
        orgId: req.principal!.orgId,
        branchId: body.branchId ?? req.principal!.branchId,
        role: resolveRole(body.role),
        name: body.name,
        nameAr: body.nameAr,
        email,
        phone: body.phone,
        passwordHash: await bcrypt.hash(password, 12),
      },
      select: USER_FIELDS,
    });

    await audit(req.db, req, { action: "create", entity: "user", entityId: user.id, after: user });
    if (!body.password) logger.debug({ email, password }, "user created with generated password");

    res.status(201).json(user);
  })
);

adminRouter.patch(
  "/users/:id",
  requirePerm("admin", "e"),
  handler(async (req, res) => {
    const body = z
      .object({
        name: z.string().min(2).optional(),
        nameAr: z.string().optional(),
        phone: z.string().optional(),
        role: z.enum(ROLE_IDS).optional(),
        branchId: z.string().nullable().optional(),
        status: z.enum(["pending", "active", "suspended", "locked"]).optional(),
        locale: z.enum(["en", "ar"]).optional(),
      })
      .parse(req.body);

    const before = await req.db.user.findFirst({
      where: { id: req.params.id, deletedAt: null },
      select: USER_FIELDS,
    });
    if (!before) throw notFound("User");

    const user = await req.db.user.update({
      where: { id: req.params.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.nameAr !== undefined ? { nameAr: body.nameAr } : {}),
        ...(body.phone !== undefined ? { phone: body.phone } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.locale !== undefined ? { locale: body.locale } : {}),
        ...(body.role !== undefined ? { role: resolveRole(body.role) } : {}),
        ...(body.branchId !== undefined ? { branchId: body.branchId } : {}),
      },
      select: USER_FIELDS,
    });

    // A role or status change must not leave live sessions with stale claims.
    if (body.role || body.status) {
      await req.db.userSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await audit(req.db, req, { action: "update", entity: "user", entityId: user.id, before, after: user });
    res.json(user);
  })
);

adminRouter.delete(
  "/users/:id",
  requirePerm("admin", "x"),
  handler(async (req, res) => {
    if (req.params.id === req.principal!.sub) throw conflict("You cannot delete your own account");

    await req.db.user.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date(), status: "suspended" },
    });
    await req.db.userSession.updateMany({
      where: { userId: req.params.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit(req.db, req, { action: "delete", entity: "user", entityId: req.params.id });
    res.status(204).end();
  })
);

adminRouter.post(
  "/users/:id/reset-password",
  requirePerm("admin", "e"),
  handler(async (req, res) => {
    const password = randomBytes(9).toString("base64url");
    await req.db.user.update({
      where: { id: req.params.id },
      data: { passwordHash: await bcrypt.hash(password, 12), failedLogins: 0, lockedUntil: null },
    });
    await req.db.userSession.updateMany({
      where: { userId: req.params.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit(req.db, req, { action: "reset-password", entity: "user", entityId: req.params.id });
    // TODO(delivery): email it. Returned here so the admin UI can show it once.
    res.json({ status: "reset", temporaryPassword: password });
  })
);

/**
 * Invites a colleague: creates a pending account and a single-use setup token.
 *
 * Distinct from POST /admin/users, which provisions an active account with a
 * generated password — an invited user chooses their own, so no admin ever
 * knows it.
 */
adminRouter.post(
  "/users/invite",
  requirePerm("admin", "c"),
  handler(async (req, res) => {
    const body = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        role: z.enum(ROLE_IDS),
        branchId: z.string().optional(),
      })
      .parse(req.body);

    const email = body.email.toLowerCase();
    if (await req.db.user.findUnique({ where: { email } })) {
      throw conflict("A user with this email already exists");
    }

    const userId = ulid();
    // Unusable placeholder hash: the account cannot be signed into until the
    // invitee sets a password through the reset flow.
    const placeholder = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
    const token = `${ulid()}.${randomBytes(24).toString("base64url")}`;

    // Already inside the request's tenant transaction (see tenantScope), so
    // these two writes are atomic without opening a nested one.
    const user = await req.db.user.create({
      data: {
        id: userId,
        orgId: req.principal!.orgId,
        branchId: body.branchId ?? req.principal!.branchId,
        role: resolveRole(body.role),
        name: body.name,
        email,
        passwordHash: placeholder,
        status: "pending",
      },
      select: USER_FIELDS,
    });
    await req.db.passwordReset.create({
      data: {
        id: ulid(),
        userId,
        tokenHash: createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60_000),
      },
    });

    await audit(req.db, req, { action: "invite", entity: "user", entityId: user.id, after: user });
    // TODO(delivery): email the setup link. Logged in development only.
    logger.debug({ email, token }, "invite issued");

    res.status(201).json({ user, inviteExpiresInDays: 7 });
  })
);

/* ------------------------------------------------------------------ *
 * Roles & permissions
 * ------------------------------------------------------------------ */

adminRouter.get(
  "/roles",
  requirePerm("admin", "v"),
  handler(async (req, res) => {
    const overrides = await req.db.rolePermission.findMany({
      where: { orgId: req.principal!.orgId },
    });

    // Start from the shipped matrix, then layer this tenant's overrides.
    const matrix: Record<string, Record<string, string>> = {};
    for (const [mod, byRole] of Object.entries(PERMS)) {
      matrix[mod] = { ...(byRole as Record<string, string>) };
    }
    for (const o of overrides) {
      matrix[o.module] ??= {};
      matrix[o.module][o.role] = o.actions;
    }

    res.json({
      roles: ROLES.map((r) => ({
        id: r.id,
        label: r.label,
        ar: r.ar,
        scope: r.scope,
        approvalLimitSar: r.limit,
        icon: r.icon,
        color: r.color,
      })),
      matrix,
      overrides: overrides.length,
    });
  })
);

/**
 * The role roster is fixed.
 *
 * handoff/RBAC.md defines exactly 14 roles, and they are baked into the
 * permission matrix, the JWT claim and the `RoleId` database enum. Adding one
 * at runtime would leave it with no matrix column and no data scope, so this
 * says no with a reason instead of half-creating something.
 *
 * Customise a role's grants with PATCH /admin/permissions.
 */
adminRouter.post(
  "/roles",
  requirePerm("admin", "c"),
  handler(async () => {
    throw conflict(
      "Roles are fixed by the RBAC specification (14 roles). Adjust an existing role's permissions with PATCH /admin/permissions."
    );
  })
);

/** Backs the RolesPermissions matrix editor. */
adminRouter.patch(
  "/permissions",
  requirePerm("admin", "e"),
  handler(async (req, res) => {
    const { roleId, module, actions } = z
      .object({
        roleId: z.enum(ROLE_IDS),
        module: z.string().min(1),
        actions: z.string().regex(/^[vcexa]*$/, "actions may only contain v, c, e, x, a"),
      })
      .parse(req.body);

    const role = resolveRole(roleId);

    // The owner must keep full administration, or a tenant can lock itself out.
    if (role === "owner" && module === "admin" && !actions.includes("v")) {
      throw conflict("The owner role cannot lose access to Administration");
    }

    const row = await req.db.rolePermission.upsert({
      where: { orgId_role_module: { orgId: req.principal!.orgId, role, module } },
      create: {
        id: ulid(),
        orgId: req.principal!.orgId,
        role,
        module,
        actions,
        updatedBy: req.principal!.sub,
      },
      update: { actions, updatedBy: req.principal!.sub },
    });

    await audit(req.db, req, {
      action: "permissions:update",
      entity: "rolePermission",
      entityId: row.id,
      after: { role, module, actions },
    });
    res.json(row);
  })
);

/* ------------------------------------------------------------------ *
 * Org structure
 * ------------------------------------------------------------------ */

adminRouter.use(
  "/branches",
  crudRouter({
    model: "branch",
    module: "admin",
    label: "Branch",
    searchFields: ["name", "nameAr", "city"],
    sortable: ["name", "createdAt"],
    filterable: ["city", "isMain"],
    defaultSort: "name",
    createSchema: z.object({
      name: z.string().min(2),
      nameAr: z.string().optional(),
      city: z.string().optional(),
      phone: z.string().optional(),
      isMain: z.boolean().default(false),
    }),
    updateSchema: z.object({
      name: z.string().optional(),
      nameAr: z.string().optional(),
      city: z.string().optional(),
      phone: z.string().optional(),
      isMain: z.boolean().optional(),
    }),
  })
);

adminRouter.get(
  "/organizations",
  requirePerm("admin", "v"),
  handler(async (req, res) => {
    const data = await req.db.organization.findMany({
      where: { deletedAt: null },
      include: { plan: true, branches: { where: { deletedAt: null } } },
    });
    res.json(serialiseMoney({ data }));
  })
);

adminRouter.get(
  "/audit-log",
  requirePerm("audit", "v"),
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

    const data = await req.db.auditLog.findMany({
      where: {
        ...(entity ? { entity } : {}),
        ...(actor ? { actorId: actor } : {}),
        ...(from || to ? { ts: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      },
      orderBy: { ts: "desc" },
      take: limit,
      include: { actor: { select: { id: true, name: true, email: true } } },
    });
    res.json({ data });
  })
);

/** Human-readable RBAC reference, backing RBACSpec.dc.html. */
adminRouter.get(
  "/rbac-spec",
  requirePerm("admin", "v"),
  handler(async (_req, res) => {
    res.json({
      roles: ROLES.map((r) => ({ ...r, meta: roleMeta(r.id) })),
      modules: Object.keys(PERMS),
      matrix: PERMS,
    });
  })
);
