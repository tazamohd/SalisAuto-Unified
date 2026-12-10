const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '../..')
const server = path.join(root, 'server')
const manifestPath = path.join(__dirname, 'batches.json')

function prepare() {
  const files = fs.readdirSync(path.join(server, 'tests'))
    .filter((file) => file.endsWith('.test.ts'))
    .sort()
  const batches = []
  let current = { files: [], weight: 0 }
  for (const file of files) {
    const source = fs.readFileSync(path.join(server, 'tests', file), 'utf8')
    const resets = (source.match(/\b(?:startHarness|startKit)\s*\(/g) ?? []).length
    const usesDatabase = /\b(?:startHarness|startKit)\b/.test(source)
    const weight = usesDatabase ? Math.max(1, resets) : 0.15
    if (current.files.length > 0 && current.weight + weight > 16) {
      batches.push(current)
      current = { files: [], weight: 0 }
    }
    current.files.push(file)
    current.weight += weight
  }
  if (current.files.length > 0) batches.push(current)
  const manifest = batches.map((batch, index) => ({
    batch: index + 1,
    files: batch.files,
    weight: Number(batch.weight.toFixed(2)),
  }))
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
  console.log(JSON.stringify({ testFiles: files.length, batches: manifest.length, weights: manifest.map((batch) => batch.weight) }, null, 2))
}

function run(batchNumber) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const batch = manifest[batchNumber - 1]
  if (!batch) throw new Error(`Unknown batch ${batchNumber}; manifest has ${manifest.length}`)
  const report = path.join(__dirname, `batch-${String(batchNumber).padStart(3, '0')}.json`)
  const args = [
    path.join(server, 'node_modules', 'vitest', 'vitest.mjs'),
    'run',
    '--reporter=json',
    `--outputFile=${report}`,
    ...batch.files.map((file) => `tests/${file}`),
  ]
  const started = Date.now()
  const result = spawnSync(process.execPath, args, { cwd: server, env: process.env, stdio: 'inherit' })
  const elapsedSeconds = Number(((Date.now() - started) / 1000).toFixed(1))
  if (fs.existsSync(report)) {
    const data = JSON.parse(fs.readFileSync(report, 'utf8'))
    console.log(JSON.stringify({
      batch: batchNumber,
      exitStatus: result.status,
      signal: result.signal,
      elapsedSeconds,
      files: batch.files.length,
      totalTests: data.numTotalTests,
      passedTests: data.numPassedTests,
      failedTests: data.numFailedTests,
      pendingTests: data.numPendingTests,
      todoTests: data.numTodoTests,
    }, null, 2))
  } else {
    console.log(JSON.stringify({ batch: batchNumber, exitStatus: result.status, signal: result.signal, elapsedSeconds, report: 'not created' }, null, 2))
  }
  process.exit(result.status ?? 1)
}

if (process.argv[2] === '--prepare') prepare()
else run(Number(process.argv[2]))
