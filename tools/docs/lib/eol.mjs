/** Line endings belong to the checkout, not to the document.
 *
 *  A file committed from a Windows checkout holds CRLF, and a Linux checkout
 *  hands the generator that same file with the CRLF still in it. Every scanner
 *  that matches on a line ending — a Mermaid fence, a table row — must see
 *  the same text on both, or the generated documentation says something
 *  different depending on where it was generated.
 *
 *  CRLF and LF are spelled with character codes so that no editor or patch
 *  tool can turn them into literal control characters.
 */
export const CRLF = String.fromCharCode(13, 10)
export const LF = String.fromCharCode(10)

/** The text of a document, with its line endings normalised to LF. */
export function toLf(text) {
  return text.split(CRLF).join(LF)
}
