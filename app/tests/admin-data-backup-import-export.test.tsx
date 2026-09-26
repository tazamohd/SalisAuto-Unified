import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** Data Backup / Data Import-Export (BLK-004). Both screens rendered a
 *  hardcoded operations log — `BK-0048`, `4.2 GB`, `AWS S3`; `245 Customers
 *  imported`, `Total Imports: 142` — with no collection behind either.
 *  Neither is a wiring gap: a real backup subsystem (schedule, destination,
 *  credentials, retention) and a real bulk-import endpoint both need a
 *  product decision this codebase can't make on its own, so both now show
 *  the same honest GAP state `Backup.tsx` already established.
 *
 *  BLK-013 wave 2, pack AH wired both: Data Backup reads the backup-run log ops
 *  tooling records (`GET /system/backups`), and Data Import / Export offers the
 *  audited exports and a customer CSV import. Both accessors are live-only, so
 *  on this fixture build each screen says it needs the live API — and still
 *  shows none of the old fabricated figures. The live behaviour is covered in
 *  `tests/component/pack-ah-admin.test.tsx`. */

const FABRICATED = ['BK-0048', '4.2 GB', 'AWS S3', '96%', '245', '1,820', 'Total Imports', '142']

describe('DataBackup', () => {
  it('shows an honest gap rather than a fabricated backup history', async () => {
    const { DataBackup } = await import('@/screens/admin/DataBackup')
    renderScreen(DataBackup, { role: 'owner' })
    expect(screen.getByText('Backup history needs the live API')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})

describe('DataImportExport', () => {
  it('shows an honest gap rather than a fabricated operations log', async () => {
    const { DataImportExport } = await import('@/screens/admin/DataImportExport')
    renderScreen(DataImportExport, { role: 'owner' })
    expect(screen.getByText('Import and export need the live API')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
