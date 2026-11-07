import { describe, expect, it } from 'vitest'
import { attachmentOf, attachmentTypeOf, documentId, formatBytes } from '@/data/linked-documents'

describe('linked documents → Attachments rail', () => {
  it('formats sizes in the unit a person would say', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(40 * 1024)).toBe('40 KB')
    expect(formatBytes(1_572_864)).toBe('1.5 MB')
    expect(formatBytes(-1)).toBe('—')
    expect(formatBytes(Number.NaN)).toBe('—')
  })

  it('keys the icon on the MIME type the server proved', () => {
    expect(attachmentTypeOf('application/pdf')).toBe('PDF')
    expect(attachmentTypeOf('image/jpeg')).toBe('Image')
    expect(attachmentTypeOf('text/csv')).toBe('Spreadsheet')
    expect(attachmentTypeOf('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe('Spreadsheet')
    expect(attachmentTypeOf('application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe('Document')
  })

  it('maps a server row to the rail, preferring the filed title and the live _id', () => {
    const row = {
      _id: '01DOC000000000000000000001',
      title: 'Registration card',
      category: 'registration',
      entityType: 'vehicle',
      entityId: '01VEH000000000000000000001',
      fileName: 'registration_card.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1_572_864,
      sha256: 'a'.repeat(64),
      uploadedBy: null,
      uploadedAt: '2026-11-07T00:00:00.000Z',
      url: 'documents/01DOC000000000000000000001/file',
    }
    expect(documentId(row as never)).toBe('01DOC000000000000000000001')
    expect(attachmentOf(row as never)).toEqual({
      id: '01DOC000000000000000000001',
      name: 'Registration card',
      size: '1.5 MB',
      type: 'PDF',
    })
    expect(attachmentOf({ ...row, title: '' } as never).name).toBe('registration_card.pdf')
  })
})
