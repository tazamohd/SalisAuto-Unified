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

**Status:** GENERATED · **Capability:** CAP-DESIGNSYSTEM · **Sources as of:** 2026-12-09

## Purpose and scope

This domain serves the objective **OBJ-VISIBILITY** (Give owners operational visibility). It comprises 28 screens, 0 API endpoints and 0 entities, with no permission module of its own — the design system is not a business surface.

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

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-FlowSpec | `/flow-spec` | reference | reference only | — | — | — | verified | yes |
| D-Index | `/index` | reference | reference only | — | — | — | verified | yes |
| D-RBACSpec | `/rbacspec` | reference | reference only | — | — | — | verified | yes |
| D-UI.ActivityFeed | `/ui/activity-feed` | reference | reference only | — | — | — | verified | yes |
| D-UI.AdvancedFilters | `/ui/advanced-filters` | reference | reference only | yes | — | yes | verified | yes |
| D-UI.Attachments | `/ui/attachments` | reference | reference only | — | — | — | verified | yes |
| D-UI.CalendarView | `/ui/calendar-view` | reference | reference only | — | — | — | verified | yes |
| D-UI.CardView | `/ui/card-view` | reference | reference only | — | — | — | verified | yes |
| D-UI.Charts | `/ui/charts` | reference | reference only | — | — | — | verified | yes |
| D-UI.Comments | `/ui/comments` | reference | reference only | — | — | — | verified | yes |
| D-UI.EmptyStates | `/ui/empty-states` | reference | reference only | yes | — | yes | verified | yes |
| D-UI.ExportCenter | `/ui/export-center` | reference | reference only | yes | — | yes | verified | yes |
| D-UI.FormValidation | `/ui/form-validation` | reference | reference only | yes | — | yes | verified | yes |
| D-UI.ImportCenter | `/ui/import-center` | reference | reference only | yes | — | yes | verified | yes |
| D-UI.KanbanView | `/ui/kanban-view` | reference | reference only | — | — | — | verified | yes |
| D-UI.ListView | `/ui/list-view` | reference | reference only | — | — | — | verified | yes |
| D-UI.LoadingStates | `/ui/loading-states` | reference | reference only | yes | — | yes | verified | yes |
| D-UI.MapView | `/ui/map-view` | reference | reference only | — | — | — | verified | yes |
| D-UI.MediaGallery | `/ui/media-gallery` | reference | reference only | — | — | — | verified | yes |
| D-UI.Messages | `/ui/messages` | reference | reference only | — | — | — | verified | yes |
| D-UI.Modals.Actions | `/ui/modals/actions` | reference | reference only | — | — | — | verified | yes |
| D-UI.Modals.Capture | `/ui/modals/capture` | reference | reference only | — | — | — | verified | yes |
| D-UI.Modals.CRUD | `/ui/modals/crud` | reference | reference only | — | — | — | verified | yes |
| D-UI.Modals.Data | `/ui/modals/data` | reference | reference only | — | — | — | verified | yes |
| D-UI.Modals.Lifecycle | `/ui/modals/lifecycle` | reference | reference only | — | — | — | verified | yes |
| D-UI.Modals.Status | `/ui/modals/status` | reference | reference only | — | — | — | verified | yes |
| D-UI.TableView | `/ui/table-view` | reference | reference only | — | — | — | verified | yes |
| D-UI.TimelineView | `/ui/timeline-view` | reference | reference only | — | — | — | verified | yes |

## Known gaps in this domain

- **28 of 28 screens declare no error state**, and 22 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | — |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
