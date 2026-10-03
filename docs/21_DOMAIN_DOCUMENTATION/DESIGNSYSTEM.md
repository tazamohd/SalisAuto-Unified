<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/domains.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/CAPABILITY_REGISTRY.json
       - project-control/API_REGISTRY.json
       - project-control/ENTITY_REGISTRY.json
       - project-control/PERMISSION_REGISTRY.json
       - project-control/BUSINESS_RULES.json
       - project-control/MASTER_REGISTRY.json
-->

# Domain — Design system and reference surfaces

**Status:** GENERATED · **Capability:** CAP-DESIGNSYSTEM · **Sources as of:** 2026-10-03

## Purpose and scope

This domain serves the objective **OBJ-VISIBILITY** (Give owners operational visibility). It comprises 48 screens, 0 API endpoints and 0 entities, gated by the `ui`, `featuremap` screen domain.

**This domain has no permission module of its own.** Its screens are grouped by their registry `domain` instead — the registry files them that way because they are pre-authorization, unauthenticated, or reference material rather than a gated business surface.

## Actors

_No permission module gates this domain, so no grants apply. Access is controlled at the route level or the surface is unauthenticated._

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

_No API endpoints. This domain is presentation-only._

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-UI.ActivityFeed | `/ui/activity-feed` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.AdvancedFilters | `/ui/advanced-filters` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Attachments | `/ui/attachments` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.CalendarView | `/ui/calendar-view` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.CardView | `/ui/card-view` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Charts | `/ui/charts` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Comments | `/ui/comments` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.ExportCenter | `/ui/export-center` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.ImportCenter | `/ui/import-center` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.KanbanView | `/ui/kanban-view` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.ListView | `/ui/list-view` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.MapView | `/ui/map-view` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.MediaGallery | `/ui/media-gallery` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Messages | `/ui/messages` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Modals.Actions | `/ui/modals/actions` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Modals.Capture | `/ui/modals/capture` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Modals.CRUD | `/ui/modals/crud` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Modals.Data | `/ui/modals/data` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Modals.Lifecycle | `/ui/modals/lifecycle` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Modals.Status | `/ui/modals/status` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.TableView | `/ui/table-view` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.TimelineView | `/ui/timeline-view` | reference | **mock** | yes | — | yes | verified | yes |
| F-025 | `/vehicle-tracking` | app | **mock** | — | — | — | verified | yes |
| F-029 | `/fleet-tracking` | app | **mock** | — | — | — | verified | yes |
| F-034 | `/telematics-integration` | app | **mock** | — | — | — | verified | yes |
| F-036 | `/license-plate-recognition` | app | **mock** | — | — | — | verified | yes |
| F-050 | `/video-consultations` | app | **mock** | — | — | — | verified | yes |
| F-052 | `/stripe-payment-processing` | app | **mock** | — | — | — | verified | yes |
| F-144 | `/wearable-integration` | app | **mock** | — | — | — | verified | yes |
| F-175 | `/social-media-integration` | app | **mock** | — | — | — | verified | yes |
| F-176 | `/social-media-monitoring` | app | **mock** | — | — | — | verified | yes |
| F-177 | `/google-my-business` | app | **mock** | — | — | — | verified | yes |
| F-204 | `/io-t-dashboard` | app | **mock** | — | — | — | verified | yes |
| F-205 | `/edge-computing` | app | **mock** | — | — | — | verified | yes |
| F-206 | `/digital-twin-viewer` | app | **mock** | — | — | — | verified | yes |
| F-207 | `/drone-inspection` | app | **mock** | — | — | — | verified | yes |
| F-208 | `/ar-repair-guide` | app | **mock** | — | — | — | verified | yes |
| F-209 | `/ar-overlay` | app | **mock** | — | — | — | verified | yes |
| F-210 | `/vr-showroom` | app | **mock** | — | — | — | verified | yes |
| F-211 | `/blockchain-service-history` | app | **mock** | — | — | — | verified | yes |
| F-212 | `/smart-contracts` | app | **mock** | — | — | — | verified | yes |
| F-213 | `/quantum-computing` | app | **mock** | — | — | — | verified | yes |
| F-214 | `/sustainable-energy-monitoring` | app | **mock** | — | — | — | verified | yes |
| F-215 | `/digital-signage` | app | **mock** | — | — | — | verified | yes |
| F-217 | `/security-cameras` | app | **mock** | — | — | — | verified | yes |
| F-218 | `/mobile-device-management` | app | **mock** | — | — | — | verified | yes |
| F-220 | `/document-ocr` | app | **mock** | — | — | — | verified | yes |
| F-234 | `/sms-integration` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **47 of 48 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **25 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | — |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
