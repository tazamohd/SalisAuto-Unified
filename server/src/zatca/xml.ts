/** The XML the ZATCA pipeline needs, and nothing more.
 *
 *  Three jobs, all over one small element tree:
 *
 *  - **build** — the UBL generator (`ubl.ts`) assembles a tree with `el()`;
 *  - **parse** — a stored or authority-returned invoice is read back to be
 *    hashed and verified (`parseXml`). The parser is deliberately narrow: it
 *    refuses a DOCTYPE outright (no DTD, no external entity, no entity
 *    expansion — the XXE and billion-laughs classes do not exist here), knows
 *    only the five predefined entities and character references, and drops
 *    comments, which canonical XML without comments drops anyway;
 *  - **canonicalise** — Canonical XML, in the two flavours ZATCA's signature
 *    uses. The invoice digest is *inclusive* C14N 1.1 of the document with the
 *    signature parts removed; the XAdES `SignedProperties` digest is
 *    *exclusive* C14N of that one element (which is what reproduces the
 *    namespace placement ZATCA's own SDK hashes — see ZATCA_PHASE2_DESIGN.md
 *    §6.3). For documents with no `xml:id`/`xml:base` attributes — every
 *    document this system produces or accepts — C14N 1.0 and 1.1 are
 *    byte-identical, so one inclusive routine serves both names.
 *
 *  The tree keeps namespace declarations as ordinary `xmlns`/`xmlns:p`
 *  attributes, exactly where the author put them; namespace resolution happens
 *  during traversal. Matching is by (namespace URI, local name), never by
 *  prefix, so an authority document that binds different prefixes is still
 *  hashed correctly. */

export interface XElement {
  readonly name: string
  readonly attrs: ReadonlyArray<readonly [string, string]>
  readonly children: ReadonlyArray<XNode>
}
export type XNode = XElement | string

type Child = XNode | null | undefined | false | ReadonlyArray<Child>

/** Builds an element. `undefined`/`null` attributes are omitted, and
 *  `null`/`undefined`/`false` children are skipped, so optional parts read
 *  inline: `el('cbc:Note', null, note || null)`. Attribute order is kept as
 *  given; the canonicaliser sorts it anyway. */
export function el(
  name: string,
  attrs?: Record<string, string | number | undefined | null> | null,
  ...children: Child[]
): XElement {
  const list: [string, string][] = []
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === undefined || value === null) continue
    list.push([key, String(value)])
  }
  const flat: XNode[] = []
  const push = (child: Child): void => {
    if (child === null || child === undefined || child === false) return
    if (Array.isArray(child)) {
      for (const inner of child as ReadonlyArray<Child>) push(inner)
      return
    }
    flat.push(child as XNode)
  }
  for (const child of children) push(child)
  return { name, attrs: list, children: flat }
}

export function isElement(node: XNode): node is XElement {
  return typeof node !== 'string'
}

/* ------------------------------------------------------------ namespaces */

const XML_NS = 'http://www.w3.org/XML/1998/namespace'
type NsScope = ReadonlyMap<string, string>

function prefixOf(qname: string): string {
  const i = qname.indexOf(':')
  return i < 0 ? '' : qname.slice(0, i)
}
function localOf(qname: string): string {
  const i = qname.indexOf(':')
  return i < 0 ? qname : qname.slice(i + 1)
}
function isNsDecl(name: string): boolean {
  return name === 'xmlns' || name.startsWith('xmlns:')
}
function declPrefix(name: string): string {
  return name === 'xmlns' ? '' : name.slice(6)
}

/** The namespace scope inside `node`, given the scope it sits in. */
export function scopeOf(node: XElement, outer: NsScope): Map<string, string> {
  const scope = new Map(outer)
  for (const [name, value] of node.attrs) {
    if (isNsDecl(name)) scope.set(declPrefix(name), value)
  }
  return scope
}

/** The element's namespace URI ('' when unqualified and no default). */
export function nsOf(node: XElement, scope: NsScope): string {
  const p = prefixOf(node.name)
  if (p === 'xml') return XML_NS
  return scope.get(p) ?? ''
}

export interface QName {
  ns: string
  local: string
}
export function matches(node: XElement, scope: NsScope, q: QName): boolean {
  return localOf(node.name) === q.local && nsOf(node, scope) === q.ns
}

/** The concatenated text content of an element (XPath string-value). */
export function textOf(node: XNode): string {
  if (typeof node === 'string') return node
  return node.children.map(textOf).join('')
}

/* ------------------------------------------------------------ traversal */

/** First element (document order) satisfying `pred`, with the namespace scope
 *  in force inside it — what `canonicalize` needs for a subtree apex. */
export function findElement(
  root: XElement,
  pred: (node: XElement, scope: NsScope) => boolean,
  outer: NsScope = new Map(),
): { node: XElement; scope: Map<string, string>; outer: NsScope } | null {
  const scope = scopeOf(root, outer)
  if (pred(root, scope)) return { node: root, scope, outer }
  for (const child of root.children) {
    if (!isElement(child)) continue
    const hit = findElement(child, pred, scope)
    if (hit) return hit
  }
  return null
}

/** Every element satisfying `pred`, in document order. */
export function findAll(
  root: XElement,
  pred: (node: XElement, scope: NsScope) => boolean,
  outer: NsScope = new Map(),
  out: { node: XElement; scope: Map<string, string> }[] = [],
): { node: XElement; scope: Map<string, string> }[] {
  const scope = scopeOf(root, outer)
  if (pred(root, scope)) out.push({ node: root, scope })
  for (const child of root.children) if (isElement(child)) findAll(child, pred, scope, out)
  return out
}

/** A copy of the tree with every element satisfying `pred` removed, subtree
 *  and all. The text around a removed element is kept exactly — that is what
 *  the XPath `not(ancestor-or-self::…)` transform does, and it matters for an
 *  indented authority document. */
export function removeElements(
  root: XElement,
  pred: (node: XElement, scope: NsScope) => boolean,
  outer: NsScope = new Map(),
): XElement {
  const scope = scopeOf(root, outer)
  const children: XNode[] = []
  for (const child of root.children) {
    if (!isElement(child)) {
      children.push(child)
      continue
    }
    if (pred(child, scopeOf(child, scope))) continue
    children.push(removeElements(child, pred, scope))
  }
  return { name: root.name, attrs: root.attrs, children }
}

/** A copy of the tree with the first element satisfying `pred` replaced. */
export function replaceElement(
  root: XElement,
  pred: (node: XElement, scope: NsScope) => boolean,
  replacement: XElement,
  outer: NsScope = new Map(),
): XElement {
  const scope = scopeOf(root, outer)
  if (pred(root, scope)) return replacement
  return {
    name: root.name,
    attrs: root.attrs,
    children: root.children.map((child) =>
      isElement(child) ? replaceElement(child, pred, replacement, scope) : child,
    ),
  }
}

/* ------------------------------------------------------- canonicalisation */

function escapeText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r/g, '&#xD;')
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')
    .replace(/\t/g, '&#x9;')
    .replace(/\n/g, '&#xA;')
    .replace(/\r/g, '&#xD;')
}

export type C14nMode = 'inclusive' | 'exclusive'

/** Canonical XML (without comments) of `node` as the apex of a document
 *  subset. `outer` is the namespace scope the node sits in (empty for a
 *  document root); ancestors render nothing, so the apex renders every
 *  declaration it needs.
 *
 *  - inclusive: every in-scope namespace is rendered on the apex, and on a
 *    descendant only where it differs from what its nearest rendered ancestor
 *    output;
 *  - exclusive: only the prefixes an element *visibly utilises* (its own and
 *    its prefixed attributes'), again only where not already rendered with
 *    the same URI.
 *
 *  Namespace declarations sort by prefix (the default first); other
 *  attributes by (namespace URI, local name). Empty elements are written as a
 *  start/end pair, text and attribute values are escaped per the spec. */
export function canonicalize(node: XElement, mode: C14nMode, outer: NsScope = new Map()): string {
  const out: string[] = []
  writeCanonical(node, mode, outer, new Map(), out)
  return out.join('')
}

function writeCanonical(
  node: XElement,
  mode: C14nMode,
  outer: NsScope,
  rendered: ReadonlyMap<string, string>,
  out: string[],
): void {
  const scope = scopeOf(node, outer)
  const nextRendered = new Map(rendered)
  const nsDecls: [string, string][] = []

  const consider = (prefix: string): void => {
    if (prefix === 'xml') return
    const uri = scope.get(prefix) ?? ''
    const already = rendered.get(prefix)
    if (prefix === '' && uri === '' && (already ?? '') === '') return
    if (already === uri) return
    nsDecls.push([prefix, uri])
    nextRendered.set(prefix, uri)
  }

  if (mode === 'inclusive') {
    for (const prefix of scope.keys()) consider(prefix)
  } else {
    const used = new Set<string>([prefixOf(node.name)])
    for (const [name] of node.attrs) {
      if (isNsDecl(name)) continue
      const p = prefixOf(name)
      if (p !== '') used.add(p)
    }
    for (const prefix of used) consider(prefix)
  }
  nsDecls.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))

  const attrs = node.attrs
    .filter(([name]) => !isNsDecl(name))
    .map(([name, value]) => {
      const p = prefixOf(name)
      const ns = p === '' ? '' : p === 'xml' ? XML_NS : scope.get(p) ?? ''
      return { name, value, ns, local: localOf(name) }
    })
    .sort((a, b) =>
      a.ns !== b.ns ? (a.ns < b.ns ? -1 : 1) : a.local < b.local ? -1 : a.local > b.local ? 1 : 0,
    )

  out.push('<', node.name)
  for (const [prefix, uri] of nsDecls) {
    out.push(' ', prefix === '' ? 'xmlns' : `xmlns:${prefix}`, '="', escapeAttr(uri), '"')
  }
  for (const attr of attrs) out.push(' ', attr.name, '="', escapeAttr(attr.value), '"')
  out.push('>')
  for (const child of node.children) {
    if (isElement(child)) writeCanonical(child, mode, scope, nextRendered, out)
    else out.push(escapeText(child))
  }
  out.push('</', node.name, '>')
}

/** The document as stored and sent: an XML declaration and the canonical
 *  (inclusive) form of the root. Storing the canonical bytes means the stored
 *  document, the hashed document and the transmitted document are one string,
 *  with no serializer between them to disagree. */
export function serializeDocument(root: XElement): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${canonicalize(root, 'inclusive')}`
}

/* ---------------------------------------------------------------- parser */

export class XmlParseError extends Error {
  constructor(message: string, readonly offset: number) {
    super(`${message} (at offset ${offset})`)
    this.name = 'XmlParseError'
  }
}

const NAME = /[A-Za-z_:][-A-Za-z0-9_:.·À-￿]*/y
const PREDEFINED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }

function decodeEntities(raw: string, offset: number): string {
  return raw.replace(/&([^;&\s]*);?/g, (whole, body: string) => {
    if (!whole.endsWith(';')) throw new XmlParseError('unterminated entity reference', offset)
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16)
      if (!Number.isFinite(code)) throw new XmlParseError(`bad character reference &${body};`, offset)
      return String.fromCodePoint(code)
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10)
      if (!Number.isFinite(code)) throw new XmlParseError(`bad character reference &${body};`, offset)
      return String.fromCodePoint(code)
    }
    const value = PREDEFINED[body]
    if (value === undefined) throw new XmlParseError(`undeclared entity &${body};`, offset)
    return value
  })
}

/** Parses a document into the element tree. Line endings are normalised to
 *  LF first, as an XML processor must; attribute values get the spec's
 *  whitespace normalisation (a literal tab or newline becomes a space;
 *  character references survive). A DOCTYPE is refused. */
export function parseXml(input: string): XElement {
  const src = input.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  let i = 0

  const fail = (message: string): never => {
    throw new XmlParseError(message, i)
  }
  const readName = (): string => {
    NAME.lastIndex = i
    const m = NAME.exec(src)
    if (!m) fail('expected a name')
    i += (m as RegExpExecArray)[0].length
    return (m as RegExpExecArray)[0]
  }
  const skipWs = (): void => {
    while (i < src.length && /\s/.test(src[i] as string)) i++
  }
  /** Prolog/epilog: whitespace, comments, PIs. */
  const skipMisc = (): void => {
    for (;;) {
      skipWs()
      if (src.startsWith('<!--', i)) {
        const end = src.indexOf('-->', i + 4)
        if (end < 0) fail('unterminated comment')
        i = end + 3
      } else if (src.startsWith('<?', i)) {
        const end = src.indexOf('?>', i + 2)
        if (end < 0) fail('unterminated processing instruction')
        i = end + 2
      } else if (src.startsWith('<!DOCTYPE', i) || src.startsWith('<!doctype', i)) {
        fail('a DOCTYPE is not accepted')
      } else return
    }
  }

  const parseElement = (): XElement => {
    if (src[i] !== '<') fail('expected an element')
    i++
    const name = readName()
    const attrs: [string, string][] = []
    const seen = new Set<string>()
    for (;;) {
      skipWs()
      if (src.startsWith('/>', i)) {
        i += 2
        return { name, attrs, children: [] }
      }
      if (src[i] === '>') {
        i++
        break
      }
      const attrName = readName()
      skipWs()
      if (src[i] !== '=') fail(`expected = after ${attrName}`)
      i++
      skipWs()
      const quote = src[i]
      if (quote !== '"' && quote !== "'") fail('expected a quoted attribute value')
      const end = src.indexOf(quote as string, i + 1)
      if (end < 0) fail('unterminated attribute value')
      const raw = src.slice(i + 1, end)
      if (raw.includes('<')) fail('< is not allowed in an attribute value')
      if (seen.has(attrName)) fail(`duplicate attribute ${attrName}`)
      seen.add(attrName)
      attrs.push([attrName, decodeEntities(raw.replace(/[\t\n]/g, ' '), i)])
      i = end + 1
    }

    const children: XNode[] = []
    let text = ''
    const flush = (): void => {
      if (text !== '') children.push(text)
      text = ''
    }
    for (;;) {
      if (i >= src.length) fail(`unterminated element ${name}`)
      if (src.startsWith('</', i)) {
        i += 2
        const closing = readName()
        if (closing !== name) fail(`mismatched </${closing}>, expected </${name}>`)
        skipWs()
        if (src[i] !== '>') fail('expected >')
        i++
        flush()
        return { name, attrs, children }
      }
      if (src.startsWith('<!--', i)) {
        const end = src.indexOf('-->', i + 4)
        if (end < 0) fail('unterminated comment')
        i = end + 3
        continue
      }
      if (src.startsWith('<![CDATA[', i)) {
        const end = src.indexOf(']]>', i + 9)
        if (end < 0) fail('unterminated CDATA section')
        text += src.slice(i + 9, end)
        i = end + 3
        continue
      }
      if (src.startsWith('<?', i)) {
        /* A PI inside the document element would be canonicalised by C14N;
         * no ZATCA document carries one, so refusing it is safer than
         * silently hashing something different from what was signed. */
        fail('processing instructions inside the document element are not accepted')
      }
      if (src.startsWith('<!', i)) fail('markup declarations are not accepted')
      if (src[i] === '<') {
        flush()
        children.push(parseElement())
        continue
      }
      const next = src.indexOf('<', i)
      const end = next < 0 ? src.length : next
      text += decodeEntities(src.slice(i, end), i)
      i = end
    }
  }

  skipMisc()
  const root = parseElement()
  skipMisc()
  if (i < src.length) fail('content after the document element')
  return root
}
