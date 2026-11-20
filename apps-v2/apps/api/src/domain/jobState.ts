import type { JobStatus } from "@prisma/client";
import type { RoleId } from "@salis/shared";
import { conflict, forbidden } from "../http/errors.js";

/**
 * Job-card lifecycle from handoff/FLOW_SPEC.md.
 *
 * The client may not set `status` directly — it calls
 * `POST /jobs/:id/transition` and the server validates both the edge and who is
 * allowed to cross it. That is what makes "who can move a card between states"
 * enforceable rather than advisory.
 */
export const JOB_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  checkin: ["inspection", "cancelled"],
  inspection: ["estimate", "repair", "cancelled"],
  estimate: ["approval", "inspection", "cancelled"],
  approval: ["repair", "estimate", "cancelled"],
  repair: ["qc", "approval", "cancelled"],
  qc: ["delivery", "repair"],
  delivery: ["invoiced"],
  invoiced: ["closed"],
  closed: [],
  cancelled: [],
};

/**
 * Who may perform each transition.
 *
 * The QC gate deliberately excludes `technician`: handoff/RBAC.md lists
 * "Perform repair / Pass quality check" as a high-risk segregation-of-duties
 * pair, so the person who did the work cannot sign it off.
 */
const TRANSITION_ROLES: Partial<Record<JobStatus, RoleId[]>> = {
  inspection: ["owner", "manager", "advisor", "technician", "frontdesk"],
  estimate: ["owner", "manager", "advisor"],
  approval: ["owner", "manager", "advisor", "frontdesk"],
  repair: ["owner", "manager", "advisor", "technician"],
  qc: ["owner", "manager", "qc"],
  delivery: ["owner", "manager", "advisor", "qc", "frontdesk"],
  invoiced: ["owner", "manager", "accountant", "advisor"],
  closed: ["owner", "manager", "accountant"],
  cancelled: ["owner", "manager", "advisor"],
};

export function assertTransition(from: JobStatus, to: JobStatus, role: RoleId): void {
  const allowed = JOB_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw conflict(
      `A job in "${from}" cannot move to "${to}". Allowed: ${allowed.join(", ") || "none"}`
    );
  }
  const roles = TRANSITION_ROLES[to];
  if (roles && !roles.includes(role)) {
    throw forbidden(`Role "${role}" may not move a job to "${to}"`);
  }
}

/**
 * The technician who performed the repair may not pass QC on it.
 * Checked separately because it depends on the row, not just the edge.
 */
export function assertQcSegregation(opts: {
  to: JobStatus;
  actorId: string;
  jobTechnicianUserId: string | null | undefined;
}): void {
  if (opts.to !== "delivery") return;
  if (opts.jobTechnicianUserId && opts.jobTechnicianUserId === opts.actorId) {
    throw forbidden(
      "Segregation of duties: the technician who performed the repair cannot pass its quality check"
    );
  }
}
