/** Upload validation for walkaround and QC photos (BLK-013 wave 2 · pack AC).
 *
 *  The bytes go to the same A1 store the DVHC evidence uses
 *  (`./media.ts`'s `MediaStore`) — local disk under `MEDIA_STORAGE_DIR`,
 *  `<orgId>/<ulid>.<ext>`, served back only through an authenticated route.
 *  That store accepts video as well, because inspection evidence may be a clip;
 *  a walkaround or QC record is a still photo. So the narrower allowlist lives
 *  here, beside the store, rather than as an edit to its exports (which other
 *  packs use as they are).
 */
import type { MultipartFile } from '@fastify/multipart'
import { WORKSHOP_PHOTO_MAX_BYTES, WORKSHOP_PHOTO_MIME_TYPES } from '@salis/contract'
import { badRequest } from '../http/errors'

export interface AcceptedPhoto {
  mimeType: string
  bytes: Buffer
}

/** Reads the multipart part and refuses anything that is not an accepted,
 *  non-empty photo under the ceiling — before a byte reaches the store. */
export async function acceptWorkshopPhoto(file: MultipartFile | undefined): Promise<AcceptedPhoto> {
  if (!file) throw badRequest('Expected a multipart file upload in field "file".', 'file')
  if (!(WORKSHOP_PHOTO_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
    throw badRequest(`"${file.mimetype}" is not an accepted photo type (JPEG, PNG or WebP).`, 'file')
  }
  const bytes = await file.toBuffer()
  if (bytes.byteLength === 0) throw badRequest('The uploaded file is empty.', 'file')
  if (bytes.byteLength > WORKSHOP_PHOTO_MAX_BYTES) {
    throw badRequest(`A photo may not exceed ${Math.round(WORKSHOP_PHOTO_MAX_BYTES / (1024 * 1024))} MB.`, 'file')
  }
  return { mimeType: file.mimetype, bytes }
}
