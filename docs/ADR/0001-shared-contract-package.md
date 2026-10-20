# ADR-0001: One package defines every shape

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively; the decision predates this record)
- **Owner:** 05 Backend & Data
- **Source:** `packages/contract/src/index.ts`

## Context

The same shape — a customer, an invoice line, an estimate — is needed by the
React app as a form validator, by the Fastify server as a request guard, and by
both as a TypeScript type. Declaring it three times means three declarations
that agree on the day they are written and disagree afterwards. The second
declaration is always the one that drifts, and the drift surfaces as a runtime
error in production rather than a type error at build time.

## Decision

`@salis/contract` is the one place a shape is defined. A Zod schema there is
simultaneously the API type, the server's request guard and the client's form
validator. Both sides import it. Nothing re-declares a shape that already lives
there.

Business rules live beside the shapes, in `packages/contract/src/rules/`, as
pure functions. They are called from the server handler — the enforcement
point — and from the form for the inline message, which is the courtesy. A rule
that lives only in a component is a rule a second component will contradict.

## Alternatives considered

- **Generate client types from an OpenAPI document.** Requires the OpenAPI
  document to exist and stay accurate; today it does not exist at all. It also
  gives types without giving validators, so the client still needs a second
  declaration for form validation.
- **Duplicate schemas per side, reconciled by tests.** A contract test can
  detect drift after it happens. Sharing the declaration prevents it.
- **Server-only validation.** Leaves the client unable to give inline feedback
  without re-stating every rule.

## Consequences

- A shape change is one edit, type-checked across both sides.
- The contract package is a shared file: changes to it are serialised through
  its owner, not made directly by a domain agent.
- The contract becomes the natural place to generate an OpenAPI document from —
  which remains unbuilt, and is the highest-value generation work outstanding.
- Zod is now a hard dependency of the client bundle.

## Related

[ADR-0002](0002-money-as-integer-halalas.md) · [Error Handling](../ERROR_HANDLING.md) · [State Machines](../STATE_MACHINES.md)
