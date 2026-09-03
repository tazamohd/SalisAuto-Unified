import type { NextFunction, Request, Response } from "express";
import type { PermAction, PermModule, Principal } from "@salis/shared";
import { can, approvalLimit } from "@salis/shared";
import { verifyAccessToken } from "./tokens.js";
import { forbidden, unauthorized } from "../http/errors.js";
import { withTenant, type PrismaTx } from "../db/prisma.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      principal?: Principal;
      /** Tenant-scoped client, available on authenticated routes. */
      db: PrismaTx;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(unauthorized());
  req.principal = verifyAccessToken(header.slice(7));
  next();
}

/**
 * Opens a tenant-scoped transaction for the request and keeps it open until the
 * response is sent, so every query inside the handler runs under RLS.
 */
export function tenantScope(req: Request, res: Response, next: NextFunction): void {
  const principal = req.principal;
  if (!principal) return next(unauthorized());

  let release!: () => void;
  let fail!: (e: unknown) => void;
  const finished = new Promise<void>((resolve, reject) => {
    release = resolve;
    fail = reject;
  });

  withTenant(principal, async (tx) => {
    req.db = tx;
    next();
    await finished;
  }).catch((err) => {
    if (!res.headersSent) next(err);
  });

  res.on("finish", release);
  res.on("close", release);
  res.on("error", fail);
}

/**
 * Server-side permission check.
 *
 * handoff/README.md §3: "Enforce on both sides. Frontend hides / disables; the
 * API layer must re-check on every request." This is that re-check — the same
 * matrix the UI uses, from @salis/shared, so they cannot drift.
 */
export function requirePerm(mod: PermModule, action: PermAction) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const principal = req.principal;
    if (!principal) return next(unauthorized());
    if (!can(mod, action, principal.role)) {
      return next(forbidden(`Role "${principal.role}" may not ${action} ${mod}`));
    }
    next();
  };
}

/**
 * Passes when the role holds *any* of the listed actions.
 *
 * Needed where one endpoint serves two kinds of actor: a QC inspector's grant
 * on `jobcards` is "va" (view + approve, no edit), because signing off a repair
 * is an approval — but it moves the job card, so a plain `edit` check would
 * lock the QC role out of the one transition it exists to perform.
 */
export function requireAnyPerm(mod: PermModule, actions: PermAction[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const principal = req.principal;
    if (!principal) return next(unauthorized());
    if (!actions.some((a) => can(mod, a, principal.role))) {
      return next(
        forbidden(`Role "${principal.role}" may not ${actions.join("/")} ${mod}`)
      );
    }
    next();
  };
}

/** Platform control-plane routes. */
export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.principal?.role !== "superadmin") return next(forbidden("Platform administrators only"));
  next();
}

/**
 * Guards an approval against the role's ceiling (handoff/RBAC.md).
 * Returns true when the actor may decide; false means it must escalate.
 */
export function withinApprovalLimit(principal: Principal, amountHalalas: number): boolean {
  const limit = approvalLimit(principal.role);
  if (limit === null) return true;
  if (limit === 0) return false;
  return amountHalalas <= limit * 100;
}
