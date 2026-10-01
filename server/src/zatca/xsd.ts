/** Schema validation of a ZATCA document against the vendored OASIS UBL 2.1
 *  schemas in `./xsd` (the `UBL-Invoice-2.1.xsd` import closure: the common
 *  aggregate/basic/extension components, and the signature, XAdES 1.3.2/1.4.1
 *  and XML-DSig modules the extension content is laxly validated against).
 *
 *  libxml2's validator, compiled to WebAssembly (`xmllint-wasm`), so it needs
 *  no system package and behaves the same on a developer laptop and in CI.
 *  The schema files are read once and kept.
 *
 *  Schema validity is necessary, not sufficient: ZATCA's business rules
 *  (the BR-KSA schematron) are the authority's to apply, and the compliance
 *  checks during onboarding (Z3) are where they are exercised. */
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateXML, type XMLFileInfo } from 'xmllint-wasm'

const XSD_ROOT = join(dirname(fileURLToPath(import.meta.url)), 'xsd')
const MAIN = 'maindoc/UBL-Invoice-2.1.xsd'

let cache: { main: XMLFileInfo; preload: XMLFileInfo[] } | null = null

function schemas(): { main: XMLFileInfo; preload: XMLFileInfo[] } {
  if (cache) return cache
  const preload = readdirSync(join(XSD_ROOT, 'common'))
    .filter((f) => f.endsWith('.xsd'))
    .sort()
    .map((f) => ({ fileName: `common/${f}`, contents: readFileSync(join(XSD_ROOT, 'common', f), 'utf8') }))
  cache = { main: { fileName: MAIN, contents: readFileSync(join(XSD_ROOT, MAIN), 'utf8') }, preload }
  return cache
}

export interface XsdResult {
  valid: boolean
  errors: string[]
}

/** Validates one UBL `Invoice` document (388, 381 or 383). */
export async function validateUblInvoice(xml: string): Promise<XsdResult> {
  const { main, preload } = schemas()
  const result = await validateXML({
    xml: { fileName: 'maindoc/invoice.xml', contents: xml },
    schema: main,
    preload,
    maxMemoryPages: 4096,
  })
  return { valid: result.valid, errors: result.errors.map((e) => e.message) }
}
