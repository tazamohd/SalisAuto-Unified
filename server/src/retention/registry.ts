/** The eraser registry (V5-04).
 *
 *  Erasers register themselves by data class, and the run engine asks for one
 *  by class without knowing which exist. The same shape
 *  `gov/adapters/registry.ts` uses, and for the same reason: the day a class
 *  gains an implementation, or a test wants a fake, one call changes and
 *  nothing else does.
 *
 *  Two refusals, and they are deliberately different errors:
 *
 *  - `ExemptDataClass` — the law requires the record. Asked for before the
 *    registry is even consulted, so an exempt class cannot be given an eraser
 *    by accident.
 *  - `EraserNotRegistered` — the taxonomy knows the class but this build has
 *    no implementation. That is a gap in the product, and the run engine
 *    records it as a per-class failure so it appears on the admin screen,
 *    rather than as a skip that reads like "nothing was due".
 */
import { dataClassOf, isExemptDataClass, type DataClassId } from '@salis/contract'
import { SHIPPED_ERASERS } from './erasers'
import { EraserNotRegistered, ExemptDataClass, type DataClassEraser } from './ports/eraser'

const registry = new Map<DataClassId, DataClassEraser>()

/** Registers an eraser. Registering the same class twice replaces the earlier
 *  one — which is how a test installs a fake without disturbing the rest.
 *
 *  Refuses an exempt class outright. A registry that accepted one would make
 *  the contract's `exempt` flag advisory. */
export function registerEraser(eraser: DataClassEraser): void {
  if (isExemptDataClass(eraser.dataClass)) {
    throw new ExemptDataClass(eraser.dataClass, dataClassOf(eraser.dataClass)?.exemptReason ?? null)
  }
  registry.set(eraser.dataClass, eraser)
}

/** The eraser for a class, or the reason there is none. */
export function eraserFor(dataClass: string): DataClassEraser {
  if (isExemptDataClass(dataClass)) {
    throw new ExemptDataClass(dataClass, dataClassOf(dataClass)?.exemptReason ?? null)
  }
  const found = registry.get(dataClass as DataClassId)
  if (!found) throw new EraserNotRegistered(dataClass)
  return found
}

/** The classes that have an eraser — what the run engine will act on, and
 *  what a test asserts against. */
export function registeredErasers(): DataClassId[] {
  return [...registry.keys()]
}

/** The erasers this build ships with. Called once, at route registration and
 *  at scheduler start, and idempotent so calling it from both is harmless. */
export function registerDefaultErasers(): void {
  for (const eraser of SHIPPED_ERASERS) registerEraser(eraser)
}
