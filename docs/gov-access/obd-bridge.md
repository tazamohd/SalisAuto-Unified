# The on-prem OBD scan-tool bridge — open questions

Register row: **G-29**. Written by the external-dependency audit, 2026-11-18.

This dependency is unlike the others in this audit: **we are the integrator.** The
bridge is an on-premise service we (or our deployment operator) run inside the
workshop's own network, and it is the thing that talks to a scan tool in a bay. There
is no third-party provider to contract, no vendor licence to obtain and no endpoint
to guess — but there is a real operational dependency that the MVP must not claim to
have.

## Status: the adapter ships; the bridge does not exist in any deployment yet

### Where our code stops

| What | File:line | Behaviour |
|---|---|---|
| Live command | `server/src/integrations/obd.ts:163-175` | `POST {OBD_BRIDGE_URL}/v1/devices/{deviceCode}/rescan` or `/clear`, `Authorization: Bearer {OBD_BRIDGE_TOKEN}`, body `{ deviceId, knownDtcs }` |
| Expected reply | `server/src/integrations/obd.ts:117-125` | `{ status, dtcs: [{ code, description, severity }], readAt }` |
| Refusal rules | `server/src/integrations/obd.ts:128-160` | an unreachable bridge, an error status, a non-JSON body, a reply with **no `dtcs` array**, a DTC with **no code**, or a missing `readAt` all answer 503 `external_dependency_unavailable` |
| Credential check | `server/src/integrations/obd.ts:200` | `OBD_TRANSPORT=live` with either key missing stays unconfigured and refuses, naming the keys |
| Routes | `server/src/routes/obd.ts:97`, `:125`, `:174`, `:193` | `POST /diagnostics/devices/:id/rescan` and `/clear-codes` (both `requirePermission(principal, 'jobcards', 'e')` at `:99` and `:127`), `GET /diagnostics/devices/:id/readings` and `GET /diagnostics/integrations` (`'jobcards', 'v'`) — every read and write inside `withTenant()` |
| Center | `server/src/integrations/center/adapters.ts` (`obdBridgeAdapter`) | reports `live` only when the transport and both credentials are present; a health check **never commands a device** |

**It never fabricates a scan.** A reply that does not clearly say what the device read
is refused rather than recorded, because a `dtcs` array read as empty would mean "the
car is clear" — a claim about a car that was never read. What the bridge clearly read
is persisted to `obd_dtc_readings` exactly as read, with `mock: false`.

**No silent fallback.** `OBD_TRANSPORT=live` with a credential missing stays
unconfigured; `mock: true` stays reserved for the mock transport.

### Credentials, by name only

`OBD_TRANSPORT`, `OBD_BRIDGE_URL`, `OBD_BRIDGE_TOKEN`.

## What the bridge actually has to be

1. **Who deploys it, and where?** One bridge for the whole deployment, on the bay
   network, reachable by the API but not by the internet. Its URL is an internal
   address, and its token is a bearer credential for a service that can command
   vehicles' diagnostic ports.
2. **Which scan tools does it drive?** The bridge is the adapter over a physical tool.
   The DTC code vocabulary, the severity scale and the `readAt` timestamp semantics
   are the bridge's contract with us — but they originate in the tool. We record what
   the bridge says; we do not translate between tools' vocabularies, and we must not
   present a tool-specific code as a universal one.
3. **What is the DTC-code vocabulary and the severity scale?** `severity` is carried
   through as a string today. A documented vocabulary — and whether the severity is the
   tool's own or ours — is needed before a code can be shown to a customer as
   "critical".
4. **Is the bridge auditable?** It holds a bearer token and can command devices. Who
   may call it, what it logs, and whether its own audit trail is retained are
   operational questions with security weight. The token is a deployment secret and
   must not be shared with a tenant.
5. **Does the bridge survive a partial read?** A tool that answers half a scan must
   answer in the shape that lets us refuse, or we record a partial scan as a whole one.

## Data residency and PDPL

A device code may be a VIN, and a VIN plus a fault history is vehicle data that can
identify an owner. The bridge and the API therefore both process personal data. The
bridge is on-premise, which is favourable for residency, but the readings are stored
in our database and become part of the vehicle record — so the retention question under
G-07 and the vehicle-history sharing surface apply.

## Owner actions, in order

1. Decide who deploys and operates the bridge, and where it runs.
2. Deploy it in the bay network; set `OBD_BRIDGE_URL` and `OBD_BRIDGE_TOKEN` in the
   deployment's secret store; set `OBD_TRANSPORT=live`; restart.
3. Confirm `obd` in `GET /diagnostics/integrations`.
4. Run one re-scan against a device **with known codes** and confirm the readings and
   the audit trail record what the tool read.
5. Record the DTC vocabulary and the severity scale as the bridge's contract.

## Does the MVP need it?

**No — not for the MVP's three journeys.** The adapter, the routes, the storage and
the refusal rules are complete and tested, and they are honest: with no bridge, a
device command refuses with a 503 naming the missing keys rather than returning a
plausible scan. The bridge is a **bay-level** deployment decision that follows the
pilot, not a code dependency that blocks the MVP.

What *is* MVP-relevant: the seven screens that depend on this family (G-22) must keep
their honest blocked state rather than pretending a scan happened.
