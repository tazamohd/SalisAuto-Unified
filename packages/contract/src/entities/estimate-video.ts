/** Video Estimates (BLK-013) — a technician's video walkthrough attached to a
 *  real estimate.
 *
 *  The bytes live in the A1 media store (`server/src/storage/media.ts`, local
 *  disk under `MEDIA_STORAGE_DIR`); the row keeps only the `storageKey`, which
 *  is never sent to a client. A client reads the clip through
 *  `GET /estimate-videos/:id/file`, gated exactly like the row.
 *
 *  **Staff-only, stated plainly.** Estimates themselves carry a customer
 *  self-scope (`drizzle/0014`), but no customer-portal screen presents an
 *  estimate's attachments, so `estimate_videos` denies the `self` scope rather
 *  than opening a path nothing uses. Whether a customer *viewed* a clip is
 *  therefore not recorded either, and the screen names that absence instead of
 *  showing a "Viewed" count of zero.
 *
 *  Duration is not recorded: the server does not parse video containers, and a
 *  duration typed by the uploader would be a second, unverifiable figure.
 */
import { z } from 'zod'

/** Only video — a photo belongs on an inspection finding, not here. The same
 *  three containers the inspection evidence store already accepts. */
export const ESTIMATE_VIDEO_MIME_TYPES: readonly string[] = ['video/mp4', 'video/quicktime', 'video/webm']

/** Matches the inspection-video ceiling. */
export const ESTIMATE_VIDEO_MAX_BYTES = 150 * 1024 * 1024

export const estimateVideoCaption = z.string().max(300)
