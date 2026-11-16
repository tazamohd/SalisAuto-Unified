import { afterEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import vm from 'node:vm'

const app = process.cwd()
const registrySource = fs.readFileSync(path.join(app, 'scripts/build-registry.mjs'), 'utf8')
const temporaryApps: string[] = []

// Execute the production detector declarations, not the generator's writes or
// a copied implementation. The filesystem exposed to the VM is read-only.
function declarations(start: string, end: string) {
  const from = registrySource.indexOf(start)
  const to = registrySource.indexOf(end, from)
  if (from < 0 || to < 0) throw new Error(`Registry detector boundary missing: ${start}`)
  return registrySource.slice(from, to)
}

function fixture(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(process.env.TMPDIR ?? os.tmpdir(), 'registry-detectors-'))
  temporaryApps.push(root)
  for (const [relative, source] of Object.entries({ 'src/data/repository.ts': '', ...files })) {
    const target = path.join(root, relative)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, source)
  }
  return root
}

afterEach(() => {
  for (const root of temporaryApps.splice(0)) fs.rmSync(root, { recursive: true, force: true })
})

function evaluate(root: string, source: string, result: string) {
  const read = (file: string) => fs.readFileSync(file, 'utf8')
  return vm.runInNewContext(`${source}\n${result}`, {
    APP: root,
    fs: { readFileSync: fs.readFileSync, readdirSync: fs.readdirSync, existsSync: fs.existsSync },
    path,
    read,
    readApp: (relative: string) => read(path.join(root, relative)),
    BARREL_ALIASES: new Map(),
  })
}

function dataSources(root: string): Map<string, { keys: string[]; crud: { read: boolean } }> {
  return evaluate(root, declarations('const SEAM_CALL =', '/** What each screen lets a user'), 'dataBackedScreens')
}

function apiFactory(name: string, endpoint: string) {
  return `export function create${name}(baseUrl: string): Api {
  const root = baseUrl
  return {
    list: () => request(\`\${root}/${endpoint}\`),
  }
}
export const ${name}: Api | null = API_URL ? create${name}(API_URL) : null
`
}

describe('registry sibling panel attribution', () => {
  const panel = (name: string, collection: string) => `export function ${name}() {
  return useCollection('${collection}')
}
`

  it('does not borrow a matching export from a different module', () => {
    const root = fixture({
      'src/screens/A.tsx': panel('Panel', 'branches'),
      'src/screens/B.tsx': 'export function Panel() { return null }',
      'src/screens/Wrapper.tsx': "import { Panel } from './B'\nexport function Wrapper() { return <Panel /> }",
    })
    expect(dataSources(root).has('Wrapper')).toBe(false)
  })

  it('follows the exact module and a local alias when it is mounted', () => {
    const root = fixture({
      'src/screens/A.tsx': panel('Panel', 'branches'),
      'src/screens/B.tsx': panel('Panel', 'organizations'),
      'src/screens/Wrapper.tsx': "import { Panel as SettingsPanel } from './B'\nexport function Wrapper() { return <SettingsPanel /> }",
    })
    expect(dataSources(root).get('Wrapper')?.keys).toEqual(['organizations'])
  })

  it('does not credit an unused panel import', () => {
    const root = fixture({
      'src/screens/Panel.tsx': panel('Panel', 'branches'),
      'src/screens/Wrapper.tsx': "import { Panel } from './Panel'\nexport function Wrapper() { return null }",
    })
    expect(dataSources(root).has('Wrapper')).toBe(false)
  })

  it('does not turn a one-level detector into an order-dependent call graph', () => {
    const root = fixture({
      'src/screens/A.tsx': panel('Panel', 'branches'),
      'src/screens/B.tsx': "import { Panel } from './A'\nexport function Middle() { return <Panel /> }",
      'src/screens/C.tsx': "import { Middle } from './B'\nexport function Outer() { return <Middle /> }",
    })
    const sources = dataSources(root)
    expect(sources.get('Middle')?.keys).toEqual(['branches'])
    expect(sources.has('Outer')).toBe(false)
  })
})

describe('registry repository endpoint attribution', () => {
  it('detects the real single-line system-status accessor', () => {
    const root = fixture({
      'src/data/repository/apis-system-status.ts': fs.readFileSync(path.join(app, 'src/data/repository/apis-system-status.ts'), 'utf8'),
      'src/screens/Status.tsx': `import { systemStatusApi } from '@/data/repository/apis-system-status'
export function Status() {
  return (systemStatusApi as NonNullable<typeof systemStatusApi>).get()
}
`,
    })
    expect(dataSources(root).get('Status')?.keys).toEqual(['system/status'])
  })

  it.each(['LF', 'CRLF'])('does not borrow a later factory method with %s input', (ending) => {
    const newline = ending === 'CRLF' ? '\r\n' : '\n'
    const root = fixture({
      'src/data/repository/apis-first.ts': apiFactory('firstApi', 'notification-preferences').replace(/\n/g, newline),
      'src/data/repository/apis-last.ts': apiFactory('lastApi', 'platform/registrations').replace(/\n/g, newline),
      'src/screens/Settings.tsx': `import { firstApi } from '@/data/repository/apis-first'
export function Settings() {
  return (firstApi as NonNullable<typeof firstApi>).list()
}
`,
    })
    expect(dataSources(root).get('Settings')?.keys).toEqual(['notification-preferences'])
  })
})
