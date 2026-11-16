// Print the stamp the docs toolchain computes, plus the git answer it uses.
import { sourceStamp } from './tools/docs/lib/stamp.mjs'
import { execFileSync } from 'node:child_process'
import { P } from './tools/docs/lib/paths.mjs'

const SOURCES = [
  'server/src', 'server/drizzle', 'server/tests', 'packages/contract/src',
  'app/src', 'app/e2e', 'app/tests', 'app/scripts', 'tools/docs',
  'project-control/MASTER_REGISTRY.json', 'project-control/STATUS.json',
  'project-control/GOLDEN_PATHS.json', 'project-control/RELEASE_GATES.json',
  'project-control/BLOCKERS.json', 'project-control/RISK_REGISTER.json',
  'project-control/FINDINGS.json', 'project-control/BASELINE.json',
  'project-control/DEPENDENCIES.json',
]
const out = execFileSync('git', ['log', '-1', '--format=%as', '--', ...SOURCES],
  { cwd: P.root, encoding: 'utf8' }).trim()
console.log('ROOT            :', P.root)
console.log('git log %as     :', out)
console.log('sourceStamp()   :', sourceStamp())
