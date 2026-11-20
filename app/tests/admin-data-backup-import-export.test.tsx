import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { DataBackup } from '@/screens/admin/DataBackup'

/** Data Backup / Data Import-Export. Both screens rendered a hardcoded
 *  operations log (BLK-004) — `BK-0048`, `4.2 GB`, `AWS S3`; `245 Customers
 *  imported`, `Total Imports: 142` — with no collection behind either, and were
 *  then honest gap states. BLK-013 (pack AH1) wired them onto real sources:
 *  restore-drill results (`GET /backup/drills`) and CSV import with a dry run
 *  (`POST /data-import/:entity`) beside the existing audited export. On the
 *  fixture build neither API exists, so each screen names the endpoint it needs
 *  — and, as before, not one fabricated figure appears. The live behaviour is
 *  covered in `component/backup.test.tsx` and
 *  `component/data-import-export.test.tsx`. */

const FABRICATED = ['BK-0048', '4.2 GB', 'AWS S3', '96%', '245', '1,820', 'Total Imports', '142']

describe('DataBackup', () => {
  it('names its live source rather than showing a fabricated backup history', async () => {
    const { DataBackup } = await import('@/screens/admin/DataBackup')
    renderScreen(DataBackup, { role: 'owner' })
    expect(screen.getByText('backup/drills')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})

describe('DataImportExport', () => {
  it('names its live source rather than showing a fabricated operations log', async () => {
    const { DataImportExport } = await import('@/screens/admin/DataImportExport')
    renderScreen(DataImportExport, { role: 'owner' })
    expect(screen.getByText('data-import')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
