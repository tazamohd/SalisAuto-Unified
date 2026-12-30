/** Writes the errors vitest caught outside any test to UNHANDLED_ERRORS_FILE.
 *
 *  Such an error fails the run, yet the JSON reporter leaves it out entirely:
 *  every test passed, `success: true`, exit code 1. `release-gates.mjs` runs
 *  this next to the JSON reporter so CI can print the cause. */
import { writeFileSync } from 'node:fs'

const MAX_ERRORS = 10
const MAX_FRAMES = 4

export default class UnhandledErrorsReporter {
  onTestRunEnd(_testModules, unhandledErrors) {
    const file = process.env.UNHANDLED_ERRORS_FILE
    if (!file) return
    const errors = unhandledErrors.slice(0, MAX_ERRORS).map((error) => ({
      name: String(error.name ?? 'Error'),
      message: String(error.message ?? error).split('\n')[0].slice(0, 300),
      stack: String(error.stack ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.startsWith('at '))
        .slice(0, MAX_FRAMES),
      testPath: error.VITEST_TEST_PATH ?? null,
    }))
    writeFileSync(file, `${JSON.stringify(errors, null, 2)}\n`)
  }
}
