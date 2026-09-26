#!/usr/bin/env node
/**
 * Validates that the CSP connect-src directive includes all configured API origins.
 *
 * When VITE_API_BASE_URL is set to a cross-origin (not 'self'), it MUST be added
 * to the connect-src directive in security-headers.mjs, or every API request will
 * be blocked by CSP and fail silently in production.
 *
 * This script:
 * 1. Reads VITE_API_BASE_URL from environment or .env
 * 2. Extracts the origin
 * 3. Checks that origin exists in SECURITY_HEADERS['Content-Security-Policy']
 * 4. Fails the build if missing
 */

import { readFileSync } from 'fs'
import { resolve } from 'path'
import { fileURLToPath } from 'url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const projectRoot = resolve(__dirname, '..')

// Read .env if it exists
const envPath = resolve(projectRoot, '.env')
const envExamplePath = resolve(projectRoot, '.env.example')
let envContent = ''

try {
  envContent = readFileSync(envPath, 'utf-8')
} catch {
  // .env is optional; check .env.example
  try {
    envContent = readFileSync(envExamplePath, 'utf-8')
  } catch {
    // Neither exists; that's fine — use environment variables only
  }
}

// Parse .env manually (simple key=value format)
const envVars = {}
envContent.split('\n').forEach((line) => {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith('#')) return
  const [key, ...rest] = trimmed.split('=')
  envVars[key] = rest.join('=').replace(/^["']|["']$/g, '')
})

// Get VITE_API_BASE_URL from environment or .env
const apiBaseUrl = process.env.VITE_API_BASE_URL || envVars.VITE_API_BASE_URL || ''

if (!apiBaseUrl) {
  console.log('✓ VITE_API_BASE_URL not set; using demo mode (CSP valid for self-hosted API)')
  process.exit(0)
}

// Parse the origin
let apiOrigin
try {
  const url = new URL(apiBaseUrl)
  apiOrigin = url.origin
} catch (e) {
  console.error(`✗ VITE_API_BASE_URL is not a valid URL: ${apiBaseUrl}`)
  process.exit(1)
}

// If it's 'self' equivalent, no additional CSP entry needed
if (apiOrigin === `http://${new URL(apiBaseUrl).hostname}` || apiOrigin === 'self') {
  console.log('✓ API origin is self-hosted; CSP connect-src is valid')
  process.exit(0)
}

// Load security headers
const securityHeadersPath = resolve(projectRoot, 'security-headers.mjs')
let securityHeadersContent
try {
  securityHeadersContent = readFileSync(securityHeadersPath, 'utf-8')
} catch (e) {
  console.error(`✗ Cannot read security-headers.mjs: ${e.message}`)
  process.exit(1)
}

// Extract connect-src from the CSP
const connectSrcMatch = securityHeadersContent.match(/connect-src[^;]*/)
if (!connectSrcMatch) {
  console.error('✗ Cannot find connect-src directive in security-headers.mjs')
  process.exit(1)
}

const connectSrc = connectSrcMatch[0]

// Check if apiOrigin is in connect-src
if (!connectSrc.includes(apiOrigin)) {
  console.error(
    `✗ CSP VIOLATION: API origin "${apiOrigin}" not found in connect-src directive.\n` +
    `   Current: ${connectSrc}\n` +
    `   Add "${apiOrigin}" to connect-src in app/security-headers.mjs\n` +
    `   Example: connect-src 'self' ${apiOrigin}`
  )
  process.exit(1)
}

console.log(`✓ CSP connect-src includes API origin: ${apiOrigin}`)
process.exit(0)
