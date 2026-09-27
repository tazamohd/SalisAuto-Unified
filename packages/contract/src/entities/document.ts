/** Uploaded documents (BLK-013) — a registration certificate, an insurance
 *  policy, a signed contract, a scanned delivery note: files the workshop
 *  keeps, optionally linked to the customer, vehicle, job, invoice, supplier
 *  or employee they are about.
 *
 *  **The file's own bytes decide its type, not the upload's label.** A browser
 *  sends whatever `Content-Type` it guesses from the file name, and a client
 *  can send anything at all, so a `.pdf` that is really an executable would
 *  otherwise be stored and served back as a PDF. `sniffDocumentType` reads the
 *  signature at the head of the file; the server refuses an upload whose
 *  signature is not one of the four accepted types, or disagrees with the
 *  declared mime. Office formats (docx/xlsx) are deliberately not accepted:
 *  their signature is a plain ZIP header, which every ZIP shares, so "it
 *  starts with PK" proves nothing about it being a spreadsheet.
 */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'

export const DOCUMENT_MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'] as const
export const documentMimeType = z.enum(DOCUMENT_MIME_TYPES)
export type DocumentMimeType = z.infer<typeof documentMimeType>

/** 10 MB. A scanned multi-page PDF fits; a video does not belong here. */
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024

export const documentCategory = z.enum([
  'contract',
  'insurance',
  'registration',
  'invoice',
  'warranty',
  'hr',
  'compliance',
  'other',
])
export type DocumentCategory = z.infer<typeof documentCategory>

/** The records a document may be filed against. Each is a real collection,
 *  and the server resolves the id under the caller's own RLS before it will
 *  write the link. */
export const documentEntityType = z.enum(['customer', 'vehicle', 'job', 'invoice', 'supplier', 'employee'])
export type DocumentEntityType = z.infer<typeof documentEntityType>

/** Reads the file signature ("magic bytes") and names the type it proves, or
 *  null when it is none of the accepted four.
 *
 *  - PDF: `%PDF-`
 *  - PNG: `89 50 4E 47 0D 0A 1A 0A`
 *  - JPEG: `FF D8 FF`
 *  - WebP: `RIFF` · four size bytes · `WEBP` */
export function sniffDocumentType(bytes: Uint8Array): DocumentMimeType | null {
  const at = (offset: number, ...expected: number[]) =>
    bytes.length >= offset + expected.length && expected.every((value, i) => bytes[offset + i] === value)

  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return 'application/pdf'
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'
  return null
}

/** Metadata for `POST /documents/upload`, sent on the query string — the same reason
 *  `POST /inspection-findings/:id/media` takes `?stage=`: a multipart parser
 *  only reliably sees fields that arrive *before* the file part, and making
 *  correctness depend on a client's field order is a bug waiting to happen. */
export const documentUploadQuery = z
  .object({
    title: nonEmpty.max(200),
    category: documentCategory.default('other'),
    entityType: documentEntityType.optional(),
    entityId: ulid.optional(),
  })
  .refine((value) => (value.entityType === undefined) === (value.entityId === undefined), {
    message: 'A linked record needs both its type and its id.',
    path: ['entityId'],
  })
export type DocumentUploadQuery = z.infer<typeof documentUploadQuery>

/** A document's bytes never change after upload — a corrected scan is a new
 *  document — so only its filing is editable. Unlinking sends both as null. */
export const documentUpdate = z
  .object({
    title: nonEmpty.max(200).optional(),
    category: documentCategory.optional(),
    entityType: documentEntityType.nullable().optional(),
    entityId: ulid.nullable().optional(),
  })
  .strict()
  .refine(
    (value) =>
      (value.entityType === undefined && value.entityId === undefined) ||
      (value.entityType === null && value.entityId === null) ||
      (typeof value.entityType === 'string' && typeof value.entityId === 'string'),
    { message: 'A linked record needs both its type and its id.', path: ['entityId'] },
  )
export type DocumentUpdate = z.infer<typeof documentUpdate>
