import { lazy, type ComponentType } from 'react'
import type { PartnerKind } from '@contract'

/** Where each partner portal puts its own dashboard on `/partner`.
 *
 *  `PartnerHome` renders the foundation's account and workshop-link panels for
 *  every kind. A portal's real home — the claims board, the fleet board, the
 *  supplier board — is a component its agent registers here, one line per
 *  kind, and `PartnerHome` shows it above the panels. Nothing else in the
 *  foundation changes when a kind's home is built.
 *
 *      import { lazy } from 'react'
 *      export const KIND_HOMES = {
 *        insurer: lazy(() => import('./insurer/InsurerHome').then((m) => ({ default: m.InsurerHome }))),
 *      }
 *
 *  Each kind's entry is edited only by that kind's agent. */
export const KIND_HOMES: Readonly<Partial<Record<PartnerKind, ComponentType>>> = {
  supplier: lazy(() => import('./supplier/SupplierHome').then((m) => ({ default: m.SupplierHome }))),
  fleet: lazy(() => import('./fleet/FleetHome').then((m) => ({ default: m.FleetHome }))),
  insurer: lazy(() => import('./insurer/InsurerHome').then((m) => ({ default: m.InsurerHome }))),
}
