import { describe, expect, it } from 'vitest'
import { repository } from '@/data/repository'
import * as T from '@/data/generated/tables'

/** The `crm_tasks` field names — one canonical shape for the type, the fixture
 *  and the API.
 *
 *  `crm_tasks` stores `assigned_to` and `due_date`, so `GET /crm/tasks` returns
 *  `assignedTo` and `dueDate`. The design fixture ported into
 *  `generated/tables.ts` calls the same two columns `assigned` and `due`, and
 *  the collection's TypeScript type used to be *derived from that fixture* — so
 *  the compiler described, and enforced, a shape the server never sends.
 *
 *  Three consumers were wrong as a result, and the compiler could not say so:
 *
 *  - `crm/Crm.tsx` and `crm/CRMCalendar.tsx` read `task.assigned` / `task.due`,
 *    rendering an empty assignee and due date against a real server;
 *  - `crm/CrmTaskFormModal.tsx` *wrote* the correct names but *read* the wrong
 *    ones when pre-filling an edit, so opening an existing task showed an empty
 *    assignee and the default due date — and saving wrote those over whatever
 *    the task actually had. Silent data loss on edit.
 *
 *  These tests guard the seam rather than any one screen: if the fixture is ever
 *  wired through unadapted again, the shape assertion fails here and the three
 *  screens fail to compile, which is the whole point of declaring the row type
 *  from the server instead of from the fixture.
 */
describe('crmTasks row shape', () => {
  it('presents the server’s field names, not the design fixture’s', async () => {
    const { rows } = await repository.crmTasks.list({ pageSize: 50 })
    expect(rows.length).toBeGreaterThan(0)

    for (const row of rows) {
      /* The names every consumer reads, and the API sends. */
      expect(row).toHaveProperty('assignedTo')
      expect(row).toHaveProperty('dueDate')
      /* The fixture's spellings must not leak through the adapter: leaving them
       * on the row is what let a consumer read the wrong one and compile. */
      expect(row).not.toHaveProperty('assigned')
      expect(row).not.toHaveProperty('due')
    }
  })

  it('carries the fixture’s values across the rename rather than dropping them', async () => {
    /* The adapter renames, so it must move the values too. Each seeded task is
     * matched by title and its assignee and due date compared against the design
     * row they came from — so this follows the fixture rather than restating it,
     * and a mapping that renamed the key while reading the wrong source would
     * fail here rather than merely producing nulls. */
    const { rows } = await repository.crmTasks.list({ pageSize: 100 })
    const byTitle = new Map(rows.map((row) => [row.title, row]))
    expect(T.CRM_TASKS.length).toBeGreaterThan(0)

    for (const seeded of T.CRM_TASKS) {
      const row = byTitle.get(seeded.title)
      expect(row, `no row for seeded task "${seeded.title}"`).toBeTruthy()
      expect(row!.assignedTo).toBe(seeded.assigned ?? null)
      expect(row!.dueDate).toBe(seeded.due ?? null)
      expect(row!.priority).toBe(seeded.priority)
      expect(row!.status).toBe(seeded.status)
    }
  })

  it('carries assignee and due date through a list read', async () => {
    const { rows } = await repository.crmTasks.list({ pageSize: 50 })
    const withAssignee = rows.filter((row) => row.assignedTo)
    const withDue = rows.filter((row) => row.dueDate)
    /* If the adapter mapped the wrong source key these would both be empty —
     * which is exactly how the original defect looked on screen. */
    expect(withAssignee.length).toBeGreaterThan(0)
    expect(withDue.length).toBeGreaterThan(0)
  })

  it('keeps every fixture task, one row per seeded task', async () => {
    const { rows } = await repository.crmTasks.list({ pageSize: 100 })
    expect(rows).toHaveLength(T.CRM_TASKS.length)
  })
})
