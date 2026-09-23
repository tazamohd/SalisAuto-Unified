import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** Data Backup / Data Import-Export (BLK-004). Both screens rendered a
 *  hardcoded operations log — `BK-0048`, `4.2 GB`, `AWS S3`; `245 Customers
 *  imported`, `Total Imports: 142` — with no collection behind either.
 *  Neither is a wiring gap: a real backup subsystem (schedule, destination,
 *  credentials, retention) and a real bulk-import endpoint both need a
 *  product decision this codebase can't make on its own, so both now show
 *  the same honest GAP state `Backup.tsx` already established. */

const FABRICATED = ['BK-0048', '4.2 GB', 'AWS S3', '96%', '245', '1,820', 'Total Imports', '142']

describe('DataBackup', () => {
  it('shows an honest gap rather than a fabricated backup history', async () => {
    const { DataBackup } = await import('@/screens/admin/DataBackup')
    renderScreen(DataBackup, { role: 'owner' })
    expect(screen.getByText('Backup history has no data source yet')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})

describe('DataImportExport', () => {
  it('shows an honest gap rather than a fabricated operations log', async () => {
    const { DataImportExport } = await import('@/screens/admin/DataImportExport')
    renderScreen(DataImportExport, { role: 'owner' })
    expect(screen.getByText('Import / export history has no data source yet')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
