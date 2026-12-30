/** The ZATCA CSID handshake, as a command line: key and CSR → compliance CSID
 *  → compliance checks → production CSID, for one organization, against the
 *  Fatoora environment the deployment is configured for.
 *
 *      cd server
 *      npm run zatca:sandbox -- --org <orgId> --confirm [options]
 *
 *  WHY THIS EXISTS. The ZATCA sandbox is reachable only by the owner, who
 *  alone holds the Fatoora portal credentials. The engineering up to the
 *  boundary is done and tested against the local Fatoora mock
 *  (`tests/zatca-e2e.test.ts`); what is missing is a path the owner can run,
 *  repeatably, and a reviewer can read. That is this script. It is never run
 *  by CI and never run by `npm test`.
 *
 *  THE SELLER IDENTITY IS NOT AN ARGUMENT. The VAT and CR numbers a CSR
 *  certifies are the organization's own record (Settings → Organization);
 *  `generateKeyAndCsr` refuses while either is missing or malformed, and
 *  refuses a published sample or demo VAT number outside the mock and the
 *  developer portal. This script reads them from the database and never
 *  types one.
 *
 *  WHAT IT STORES. The EGS private key and the two CSID secrets are sealed
 *  into `zatca_egs_units` under `ZATCA_KEY_ENCRYPTION_KEY`, exactly as the
 *  HTTP API seals them. Nothing is written to the repository, nothing is
 *  printed, and the OTP is used once and stored nowhere.
 *
 *  THE ENVIRONMENT (the deployment's, not this script's):
 *    ZATCA_MODE                 mock | sandbox | simulation. `off` and
 *                               `production` are refused: production
 *                               onboarding is an administrator's job in the
 *                               settings screen, not a script's.
 *    ZATCA_API_BASE             the Fatoora base URL, when the mode's default
 *                               is not the one wanted.
 *    ZATCA_KEY_ENCRYPTION_KEY   32 bytes, base64 — the key that seals the
 *                               unit's private key and CSID secrets.
 *    ZATCA_SANDBOX_OTP          the portal OTP, when it is not passed as
 *                               `--otp`. The developer portal publishes a
 *                               fixed test OTP of its own; every other
 *                               environment needs the code the organization's
 *                               own admin took from the portal.
 *
 *  WHAT THE DEVELOPER PORTAL PROVES. It answers every CSR with a fixed test
 *  certificate that does not certify our key, so signature and certificate
 *  warnings on the samples are expected there. `simulation` is the rehearsal
 *  that means something.
 *
 *  SAFETY. The script refuses to run without an explicit `--confirm`, and
 *  `--dry-run` prints the plan and stops without touching the network or
 *  writing anything.
 */
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { zatcaBlockingSellerProblems, zatcaCsrRequest, zatcaOtpRequest, zatcaSellerProblems } from '@salis/contract'
import { createDb } from '../src/db/client'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { loadDotEnvFile, loadEnv } from '../src/env'
import { loadIntegrationConfig, zatcaBaseUrl } from '../src/integrations/config'
import { ApiError } from '../src/http/errors'
import { runCsidOnboarding } from '../src/modules/zatca/onboarding'
import { findOrgSeller } from '../src/modules/zatca/zatca.repository'
import { FatooraError } from '../src/zatca/fatoora'
import { ZatcaService, ZATCA_JOB_USER_ID } from '../src/zatca/service'

/* ------------------------------------------------------------ the flags */

export interface SandboxArgs {
  org: string | null
  commonName: string | null
  organizationalUnit: string | null
  egsSerialNumber: string | null
  location: string | null
  industry: string
  invoiceType: string
  street: string | null
  buildingNumber: string | null
  district: string | null
  city: string | null
  postalCode: string | null
  additionalNumber: string | null
  otp: string | null
  /** The operator's explicit agreement to make the calls. */
  confirm: boolean
  /** Print the plan and stop. No network, no writes. */
  dryRun: boolean
  help: boolean
}

/** Every flag, and what it is for. Printed on `--help`. */
export const SANDBOX_USAGE = `Usage: npm run zatca:sandbox -- --org <orgId> --confirm [options]

  --org <id>                the organization to onboard (Settings → Organization)
  --common-name <name>      CN of the EGS unit, e.g. "SalisAuto-EGS-1"
  --organizational-unit <u> OU — the branch or organisational unit
  --egs-serial <serial>     "1-<solution>|2-<model>|3-<serial>"
  --location <text>         the branch location, in the CSR's SAN
  --industry <text>         the industry, in the CSR's SAN (default: Automotive)
  --invoice-type <1100>     the four-digit invoice-type flag (default: 1100)
  --street <text>           street name of the branch's national address
  --building-number <4dig>  building number
  --district <text>         district
  --city <text>             city
  --postal-code <5dig>      postal code
  --additional-number <4d>  additional number, when the address has one
  --otp <6digits>           the Fatoora portal OTP (or ZATCA_SANDBOX_OTP)
  --dry-run                 print the plan and stop; no network, no writes
  --confirm                 required: the operator's explicit agreement to call
  --help                    this text

The seller's VAT and CR numbers are read from the organization's own record;
they are not flags and cannot be typed here.`

/**
 * Parses the command line. Pure: it reads nothing but its argument, so a
 * test can pin it without a database, a network or an environment.
 *
 * `--flag value` and `--flag=value` are both accepted. An unknown flag is
 * an error rather than a shrug: a typo in a flag that decides which
 * authority is called must not read as a default.
 */
export function parseSandboxArgs(argv: readonly string[]): { args: SandboxArgs; error: string | null } {
  const args: SandboxArgs = {
    org: null,
    commonName: null,
    organizationalUnit: null,
    egsSerialNumber: null,
    location: null,
    industry: 'Automotive',
    invoiceType: '1100',
    street: null,
    buildingNumber: null,
    district: null,
    city: null,
    postalCode: null,
    additionalNumber: null,
    otp: null,
    confirm: false,
    dryRun: false,
    help: false,
  }
  const set: Record<string, (value: string) => void> = {
    org: (v) => (args.org = v),
    'common-name': (v) => (args.commonName = v),
    'organizational-unit': (v) => (args.organizationalUnit = v),
    'egs-serial': (v) => (args.egsSerialNumber = v),
    location: (v) => (args.location = v),
    industry: (v) => (args.industry = v),
    'invoice-type': (v) => (args.invoiceType = v),
    street: (v) => (args.street = v),
    'building-number': (v) => (args.buildingNumber = v),
    district: (v) => (args.district = v),
    city: (v) => (args.city = v),
    'postal-code': (v) => (args.postalCode = v),
    'additional-number': (v) => (args.additionalNumber = v),
    otp: (v) => (args.otp = v),
  }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]!
    if (!token.startsWith('--')) return { args, error: `unexpected argument "${token}"` }
    const eq = token.indexOf('=')
    const name = eq === -1 ? token.slice(2) : token.slice(2, eq)
    const inline = eq === -1 ? null : token.slice(eq + 1)
    if (name === 'confirm') {
      args.confirm = true
      continue
    }
    if (name === 'dry-run') {
      args.dryRun = true
      continue
    }
    if (name === 'help' || name === 'h') {
      args.help = true
      continue
    }
    const setter = set[name]
    if (!setter) return { args, error: `unknown flag "--${name}"` }
    const value = inline ?? argv[++i]
    if (value === undefined) return { args, error: `"--${name}" needs a value` }
    setter(value)
  }
  return { args, error: null }
}

/** The flags that must be present, by name. Empty when the command line is
 *  complete. */
export function missingSandboxArgs(args: SandboxArgs): string[] {
  const missing: string[] = []
  const required: [string, string | null][] = [
    ['--org', args.org],
    ['--common-name', args.commonName],
    ['--organizational-unit', args.organizationalUnit],
    ['--egs-serial', args.egsSerialNumber],
    ['--location', args.location],
    ['--street', args.street],
    ['--building-number', args.buildingNumber],
    ['--district', args.district],
    ['--city', args.city],
    ['--postal-code', args.postalCode],
  ]
  for (const [flag, value] of required) {
    if (value === null || value.trim() === '') missing.push(flag)
  }
  return missing
}

/* --------------------------------------------------------------- the run */

/** The modes this script may drive. `off` submits nothing; `production` is
 *  an administrator's onboarding, not a script's. */
const RUNNABLE_MODES = ['mock', 'sandbox', 'simulation'] as const

/**
 * The developer portal's published test OTP. It certifies nothing and is
 * accepted only by that portal, which is why it is a constant here and not
 * a credential anywhere: no other environment has it.
 */
const DEVELOPER_PORTAL_OTP = '123345'

/** Exit codes: 0 done, 1 ran and failed, 2 refused to run. */
function refuse(message: string): number {
  console.error(message)
  return 2
}

function fail(message: string, detail?: string): number {
  console.error(message)
  if (detail) console.error(detail)
  return 1
}

/**
 * Runs the script. Returns the exit code instead of exiting, so a test can
 * drive it in-process and read what it decided.
 */
export async function runSandbox(argv: readonly string[]): Promise<number> {
  const { args, error } = parseSandboxArgs(argv)
  if (error) return refuse(error)
  if (args.help) {
    console.log(SANDBOX_USAGE)
    return 0
  }

  loadDotEnvFile()
  const config = loadIntegrationConfig()
  const mode = config.ZATCA_MODE

  if (!((RUNNABLE_MODES as readonly string[]).includes(mode))) {
    return refuse(
      mode === 'off'
        ? 'ZATCA_MODE is off; there is nothing to onboard. Set it to mock, sandbox or simulation.'
        : `ZATCA_MODE=${mode} is not a mode this script drives. Production onboarding is an administrator's step in the settings screen, not a script's.`,
    )
  }
  if (!config.zatcaConfigured) {
    return refuse(`ZATCA is not configured in this deployment (missing: ${config.zatcaMissing.join(', ')}).`)
  }
  /* The dry run changes nothing and calls nothing, so it needs no
   * confirmation — that is what makes it safe to run first. */
  if (!args.confirm && !args.dryRun && process.env.ZATCA_SANDBOX_CONFIRM !== 'yes') {
    return refuse(
      'Refusing to call Fatoora without --confirm (or ZATCA_SANDBOX_CONFIRM=yes). ' +
        'Run with --dry-run first to see the plan.',
    )
  }
  const missing = missingSandboxArgs(args)
  if (missing.length > 0) {
    return refuse(`Missing ${missing.join(', ')}.\n\n${SANDBOX_USAGE}`)
  }

  /* The request body is validated by the contract's own schema — the same
   * one the API validates against — so a malformed address is refused here
   * with the same words the screen would use. */
  const requestBody = {
    commonName: args.commonName as string,
    organizationalUnit: args.organizationalUnit as string,
    egsSerialNumber: args.egsSerialNumber as string,
    location: args.location as string,
    industry: args.industry,
    invoiceType: args.invoiceType,
    seller: {
      address: {
        street: args.street as string,
        buildingNumber: args.buildingNumber as string,
        district: args.district as string,
        city: args.city as string,
        postalCode: args.postalCode as string,
        ...(args.additionalNumber ? { additionalNumber: args.additionalNumber } : {}),
      },
    },
  }
  const parsedCsr = zatcaCsrRequest.safeParse(requestBody)
  if (!parsedCsr.success) {
    return refuse(
      `The EGS details are not valid: ${parsedCsr.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
    )
  }
  const env = loadEnv()
  const handle = createDb(env.DATABASE_URL, 1)
  const orgId = args.org as string
  /* The whole walk runs under this organization's own tenant context, so
   * row-level security confines it to that one tenant. */
  const principal = systemPrincipal(orgId, ZATCA_JOB_USER_ID)

  try {
    /* The preflight: who is being onboarded, and does the organization
     * record a seller identity a CSR may carry? */
    const seller = await withTenant(handle.db, principal, (tx) => findOrgSeller(tx, orgId))
    if (!seller) return refuse(`No organization "${orgId}" is visible to this deployment's database.`)
    /* A published sample or demo VAT number, or the placeholder CR number,
     * is accepted against the mock and the developer sandbox, whose certificates certify nothing — the same
     * rule the server and the settings screen apply. */
    const problems = zatcaBlockingSellerProblems(zatcaSellerProblems(seller), mode)
    if (problems.length > 0) {
      return fail(
        `The organization "${seller.name}" cannot be certified yet:`,
        problems
          .map((p) =>
            p === 'vat_missing'
              ? "  · record the organization's VAT registration number in Settings → Organization"
              : p === 'vat_invalid'
                ? '  · the VAT registration number is not 15 digits beginning and ending with 3'
                : p === 'vat_test_number'
                  ? '  · the VAT registration number is a published sample or demo number, not a real registration'
                  : p === 'cr_missing'
                    ? "  · record the organization's commercial registration (CR) number in Settings → Organization"
                    : p === 'cr_test_number'
                      ? '  · the commercial registration number is a placeholder (0000000000), not a real registration'
                      : '  · the commercial registration number is not 10 digits',
          )
          .join('\n'),
      )
    }

    console.log(`organization   ${seller.name} (${orgId})`)
    console.log(`seller VAT     ${seller.vatNumber}`)
    console.log(`seller CR      ${seller.crNumber}`)
    console.log(`address        ${args.street}, ${args.buildingNumber}, ${args.district}, ${args.city} ${args.postalCode}`)
    console.log(`target         ${zatcaBaseUrl(config)}`)
    console.log('steps          csr → compliance_csid → compliance_checks → production_csid')

    if (args.dryRun) {
      console.log('\nDry run: nothing was called and nothing was written.')
      return 0
    }

    /* The OTP is asked for last. The dry run needs none — it calls nothing —
     * and an organization whose record cannot be certified is told so before
     * it is asked for a secret it could not use. */
    const otp = args.otp ?? process.env.ZATCA_SANDBOX_OTP ?? (mode === 'sandbox' ? DEVELOPER_PORTAL_OTP : '')
    const parsedOtp = zatcaOtpRequest.safeParse({ otp })
    if (!parsedOtp.success) {
      return refuse(
        'The Fatoora OTP is required: pass --otp <six digits> or set ZATCA_SANDBOX_OTP. ' +
          'It comes from the Fatoora portal, is used once and is stored nowhere.',
      )
    }

    const zatca = new ZatcaService(config, handle.db, null)
    try {
      const report = await runCsidOnboarding(
        { db: handle.db, zatca, principal },
        {
          csr: {
            commonName: parsedCsr.data.commonName,
            organizationalUnit: parsedCsr.data.organizationalUnit,
            egsSerialNumber: parsedCsr.data.egsSerialNumber,
            location: parsedCsr.data.location,
            industry: parsedCsr.data.industry,
            invoiceType: parsedCsr.data.invoiceType,
            seller: {
              address: parsedCsr.data.seller.address,
            },
          },
          otp: parsedOtp.data.otp,
        },
        { source: 'job' },
      )

      console.log('')
      for (const step of report.steps) {
        console.log(
          `${step.ok ? '✓' : '✗'} ${step.step.padEnd(18)} ${step.status}${step.detail ? `  (${step.detail})` : ''}`,
        )
      }
      /* Printed on success too: an accepted sample can carry warnings, and the
       * run's record needs every one of them. */
      if (report.compliance) {
        console.log('')
        for (const result of report.compliance.results) {
          console.log(`  ${result.outcome === 'accepted' ? '✓' : '✗'} ${result.sample}: ${result.status}`)
          for (const warning of result.warnings) console.log(`      warning  ${warning}`)
          for (const failure of result.errors) console.log(`      error    ${failure}`)
        }
      }
      if (report.compliance && !report.compliance.passed) {
        return fail('The compliance checks did not all pass; no production CSID was requested.')
      }
      console.log('\nThe unit is active. The CSID token and secret are sealed in the database.')
      return 0
    } finally {
      zatca.close()
    }
  } catch (err) {
    if (err instanceof ApiError) return fail(`${err.code}: ${err.message}`)
    if (err instanceof FatooraError) {
      return fail(`Fatoora refused: ${err.message}`, err.errors.length > 0 ? err.errors.join('; ') : undefined)
    }
    throw err
  } finally {
    await handle.close()
  }
}

/**
 * True when this file is the process entrypoint.
 *
 * `import.meta.url === \`file://${process.argv[1]}\`\` fails on Windows: the
 * URL uses forward slashes and an absolute drive path, while argv[1] may be
 * relative or use backslashes. `pathToFileURL` normalises both sides.
 */
function isEntryPoint(): boolean {
  if (!process.argv[1]) return false
  try {
    return import.meta.url === pathToFileURL(resolve(process.argv[1])).href
  } catch {
    return false
  }
}

if (isEntryPoint()) {
  const code = await runSandbox(process.argv.slice(2))
  process.exit(code)
}
