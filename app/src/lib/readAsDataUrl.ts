/** A file as a `data:` URL. The page's security policy (`img-src`) takes an
 *  image from `data:` and refuses `blob:`, so a picture fetched by the app is
 *  drawn from one of these. */
export function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('unreadable image'))
    reader.readAsDataURL(blob)
  })
}
