// The ledger: the single source of truth for the fleet. It is a set of named
// documents. Every store adapter (git / server / supabase) reads and writes the
// SAME documents with the SAME shapes — that is what lets you switch backends
// without changing anything else.
import { uid, nowIso } from './util.mjs'

// The documents that make up the ledger.
export const DOCS = ['tasks', 'usage', 'humanQueue', 'events']

// Task lifecycle. A task moves strictly forward through these, except that a
// review can send it back to `changes_requested`, and anything can go `blocked`
// or `needs_human`.
export const STATUS = {
  BACKLOG: 'backlog', // written by the planner, not yet assignable
  READY: 'ready', // assignable: dependencies met, scope clear
  ASSIGNED: 'assigned', // scheduler picked a (device, agent); not started
  IN_PROGRESS: 'in_progress', // an agent is running it in a worktree
  AWAITING_EXEC: 'awaiting_exec', // handed to a human (queue) or GUI lane; waiting for the result to be submitted
  NEEDS_REVIEW: 'needs_review', // agent finished; waiting on a reviewer
  IN_REVIEW: 'in_review', // a reviewer claimed it (transient, prevents double pickup)
  CHANGES_REQUESTED: 'changes_requested', // reviewer bounced it back
  APPROVED: 'approved', // reviewer approved; gate will commit+push
  PUSHED: 'pushed', // committed and pushed to its branch / PR opened
  DONE: 'done', // merged / closed out
  BLOCKED: 'blocked', // cannot proceed (dependency, defect, infra)
  NEEDS_HUMAN: 'needs_human', // an agent asked a question only a human can answer
}

export const ACTIVE_STATUSES = [STATUS.ASSIGNED, STATUS.IN_PROGRESS]
export const OPEN_STATUSES = [
  STATUS.READY, STATUS.ASSIGNED, STATUS.IN_PROGRESS, STATUS.AWAITING_EXEC,
  STATUS.NEEDS_REVIEW, STATUS.IN_REVIEW, STATUS.CHANGES_REQUESTED, STATUS.APPROVED,
  STATUS.BLOCKED, STATUS.NEEDS_HUMAN,
]

// Create a well-formed task. Callers (planner / `fleet add`) pass the fields
// that describe the work; the rest get safe defaults.
export function makeTask(fields) {
  const t = {
    id: fields.id || uid('task'),
    title: fields.title || 'untitled task',
    sprint: fields.sprint || null,
    description: fields.description || '',
    // Pointers, not pasted context — keeps assignment prompts tiny (token-cheap).
    contextRefs: fields.contextRefs || [], // e.g. ["docs/...", "app/src/pages/X.tsx"]
    files: fields.files || [], // files the task is expected to touch
    acceptance: fields.acceptance || [], // bullet list the reviewer checks against
    capabilities: fields.capabilities || [], // tags matched against agent.capabilities
    preferredAgent: fields.preferredAgent || null, // soft routing hint: try this agent first, fall back to any capable+affordable lane
    estimatedTokens: fields.estimatedTokens ?? 150000,
    priority: fields.priority ?? 3, // 1 highest .. 5 lowest
    dependsOn: fields.dependsOn || [], // task ids that must be DONE/PUSHED first
    status: fields.status || STATUS.BACKLOG,
    device: null,
    agent: null,
    reviewer: null,
    branch: fields.branch || null,
    worktree: null,
    attempts: 0,
    review: null, // { verdict, by, at, notes[] }
    createdAt: nowIso(),
    updatedAt: nowIso(),
    history: [{ at: nowIso(), event: 'created', status: fields.status || STATUS.BACKLOG }],
  }
  return t
}

export function touch(task, event, patch = {}) {
  Object.assign(task, patch, { updatedAt: nowIso() })
  task.history = task.history || []
  task.history.push({ at: nowIso(), event, status: task.status, device: task.device, agent: task.agent })
  // Keep history bounded so the ledger does not grow without limit.
  if (task.history.length > 50) task.history = task.history.slice(-50)
  return task
}

// A task is schedulable when it is READY (or bounced back) and all its
// dependencies are resolved.
export function isSchedulable(task, allById) {
  if (![STATUS.READY, STATUS.CHANGES_REQUESTED].includes(task.status)) return false
  return (task.dependsOn || []).every((d) => {
    const dep = allById[d]
    return dep && [STATUS.PUSHED, STATUS.DONE].includes(dep.status)
  })
}

// An append-only event for the audit log / dashboard activity feed.
export function event(kind, data = {}) {
  return { id: uid('ev'), at: nowIso(), kind, ...data }
}

// A human-queue entry: a question or escalation an agent could not resolve.
export function humanAsk(fields) {
  return {
    id: uid('ask'),
    taskId: fields.taskId || null,
    agent: fields.agent || null,
    device: fields.device || null,
    kind: fields.kind || 'question', // question | permission | blocker
    text: fields.text || '',
    options: fields.options || null, // optional multiple-choice
    status: 'open', // open | answered
    answer: null,
    askedAt: nowIso(),
    answeredAt: null,
  }
}
