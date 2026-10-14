# Security Fixes: Developer Guide

## Quick Start

All fixes are backward compatible. No immediate action required for existing deployments.

### Building with CSP Validation

```bash
cd app
npm run build
```

The build now validates that `VITE_API_BASE_URL` is properly configured in the CSP `connect-src` directive.

**If build fails:**
```
✗ CSP VIOLATION: API origin "https://api.example.com" not found in connect-src directive.
   Current: connect-src 'self'
   Add "https://api.example.com" to connect-src in app/security-headers.mjs
   Example: connect-src 'self' https://api.example.com
```

**Fix:** Edit `app/security-headers.mjs`:
```javascript
'Content-Security-Policy': [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https://api.example.com",  // ← Add your API origin
  // ... rest of directives
].join('; '),
```

Then regenerate headers for nginx and deploy configs:
```bash
npm run gen:headers
```

### Running Tests

```bash
# Run all tests
npm test

# Run specific test suite
npm test Modal.test.tsx
npm test SessionProvider.test.tsx

# Watch mode
npm test:watch

# Coverage report
npm run coverage
```

### Testing Modal Focus Trap

The modal tests verify:
- ✅ Focus traps inside the modal during Suspense
- ✅ Focus restores to opener after close
- ✅ Escape key works even when siblings are suspending
- ✅ Tab key cycles only within modal

Example test output:
```
 ✓ Modal focus trap under concurrent rendering
   ✓ should restore focus after modal closes with Suspense siblings
   ✓ should handle Escape key to close modal with Suspense
   ✓ should cycle focus within modal without escaping to parent
```

### Testing Session Renewal

The session tests verify:
- ✅ Network failures don't sign users out
- ✅ Server revocations (401) are handled separately
- ✅ No state updates happen on unmounted components
- ✅ Offline and expired states are distinct

Example test output:
```
 ✓ SessionProvider: token renewal under network failure
   ✓ should retry renewal on network failure without signing out
   ✓ should sign out on 401 (token revoked by server)
   ✓ should not update state if component unmounts during renewal
   ✓ should distinguish between offline and expired states
```

---

## Migration: From localStorage to httpOnly Cookies

### Step 1: API Team Deploys httpOnly Cookie Support

The API should:

1. After successful login, send:
```http
Set-Cookie: salis-refresh=<token>; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000; Path=/
```

2. Accept the token from the cookie (not the request body):
```typescript
// API pseudocode
const refreshToken = req.cookies.salis_refresh;  // ← read from cookie
// Validate token and return new token pair
```

3. During refresh endpoint, read from cookie:
```typescript
// POST /auth/refresh
const refreshToken = req.cookies.salis_refresh;
if (!refreshToken) {
  return 401 // No refresh token cookie
}
// Validate and rotate token
```

### Step 2: Client Deploys Cookie-aware Code

Once the API supports httpOnly cookies, update `SessionProvider.tsx`:

```typescript
// In adopt() - REMOVE this line:
// writeStored(REFRESH_KEY, tokens.refreshToken)  // ← DELETE

// In renew() - simplify the body:
const result = await authFetch('/refresh', {
  method: 'POST',
  body: JSON.stringify({}),  // ← Body is now empty; cookie is sent automatically
})

// In signOut() - simplify the body:
void authFetch('/logout', {
  method: 'POST',
  body: JSON.stringify({}),  // ← Empty body; cookie is sent automatically
})
```

The `fetch` call already has `credentials: 'include'`, so cookies are sent automatically.

### Step 3: Deploy

1. **API deploys first** - must handle both body field and cookie
2. **Client deploys second** - removes localStorage writes

This way, client and API can deploy independently without breaking changes.

---

## Dockerfile Update Details

### What Changed
```dockerfile
# Before
FROM node:20-alpine AS build

# After
FROM node:22-alpine AS build
```

### Why Node 22?
Node 20 is EOL. Dependencies now require:
- Node 22+ for async features
- Updated V8 engine
- Better TypeScript support

### Verification
```bash
# Before: npm ci would show warnings
npm warn EBADENGINE Unsupported engine
npm warn EBADENGINE   package: '@capacitor/cli@8.5.0'
npm warn EBADENGINE   required: { node: '>=22.0.0' }

# After: clean install
npm ci
npm warn deprecated uuid@7.0.3: Old versions of glob are not supported...
```

The UUID warning is from upstream dependency `glob@10.5.0`. Can be fixed later with `npm audit fix --force` (breaking change).

---

## npm audit: Understanding the Findings

### Found 8 Moderate Vulnerabilities

#### 1. @vitest/mocker - Path Traversal (GHSA-82fw-gwwq-j7x9)
- **Impact:** Test environment only
- **Fix:** Upgrade vitest to 5.0.1 (breaking change)
- **Timeline:** After confirming test compatibility

#### 2. react-router - Open Redirect (CVE-2025-68470)
- **Impact:** Could redirect to attacker site via backslash bypass
- **Fix:** Upgrade to react-router-dom 7.18.4 (breaking change)
- **Concern:** Breaking API changes; requires code review

#### 3. uuid - Buffer Bounds Check (GHSA-w5hq-g745-h8pq)
- **Impact:** Remote code execution in specific scenarios
- **Fix:** Upgrade uuid indirectly (via @capacitor/cli 8.4.3)
- **Note:** Capacitor is a dev dependency; may not affect production

### Recommended Approach

**Don't auto-fix yet:**
```bash
# ❌ Don't do this yet
npm audit fix --force
```

**Instead, review first:**
```bash
# Review each vulnerability
npm audit --detail

# Check which deps need breaking changes
npm ls vitest react-router uuid

# Plan the upgrades
# 1. Test vitest 5.0.1 compatibility
# 2. Review react-router 7.x breaking changes
# 3. Test full build and E2E suite
```

**Then fix in batches:**
```bash
# Fix vitest first (dev dependency)
npm install vitest@5.0.1 --save-dev

# Test build
npm test
npm run build

# Fix react-router next (production dependency)
npm install react-router-dom@7.18.4

# Test routing
npm test
npm run smoke

# Final audit
npm audit
```

---

## CSP Validator Script: Examples

### Example 1: Self-hosted API (no cross-origin)

```bash
# .env
VITE_API_BASE_URL=http://localhost:3000

# Build
npm run build
# ✓ CSP connect-src includes API origin: http://localhost:3000
```

No CSP changes needed; `connect-src 'self'` covers localhost.

### Example 2: Cross-origin API (missing CSP entry)

```bash
# .env
VITE_API_BASE_URL=https://api.production.com

# Build
npm run build
# ✗ CSP VIOLATION: API origin "https://api.production.com" not found...
```

**Fix:** Edit `security-headers.mjs`:
```javascript
"connect-src 'self' https://api.production.com",
```

Then rebuild:
```bash
npm run build
# ✓ CSP connect-src includes API origin: https://api.production.com

npm run gen:headers  # Update nginx.conf and netlify.toml
git add app/security-headers.mjs nginx.conf netlify.toml
git commit -m "chore: add api.production.com to CSP connect-src"
```

### Example 3: Demo mode (no API)

```bash
# .env (or not set)
# VITE_API_BASE_URL not set

# Build
npm run build
# ✓ VITE_API_BASE_URL not set; using demo mode (CSP valid for self-hosted API)
```

No CSP changes needed; demo mode doesn't make API calls.

---

## SessionProvider: Using the New Guards

### For Component Authors

No changes needed. The provider handles guards internally:

```typescript
// This works as before
function MyComponent() {
  const session = useSession()
  
  return (
    <div>
      {session.signedIn && <p>Hello {session.userName}</p>}
    </div>
  )
}
```

The provider now prevents state-update warnings on unmount.

### For API Integration

When httpOnly cookies are deployed:

1. **API** returns cookies in Set-Cookie header (no action on client)
2. **Client** stops writing to localStorage
3. **Token refresh** uses empty body (cookie sent automatically)

No code changes needed in components; SessionProvider handles it.

---

## Troubleshooting

### Build fails with CSP error

```
✗ CSP VIOLATION: API origin "https://api.example.com" not found in connect-src
```

**Solution:**
1. Check `.env` file: is `VITE_API_BASE_URL` correct?
2. Edit `security-headers.mjs`: add origin to `connect-src`
3. Run `npm run gen:headers` to update all configs
4. Rebuild: `npm run build`

### Modal tests fail under Suspense

```
Focus not restored to opener button
```

**Solution:**
Modal includes guards for concurrent rendering. If tests fail:
1. Check that Modal is rendered inside Suspense boundary
2. Verify that focus management is not being overridden elsewhere
3. Run tests in isolation: `npm test Modal.test.tsx`

### Session renewal signs out on network glitch

```
User signed out after brief network hiccup
```

**Solution:**
Not supposed to happen. Provider distinguishes:
- Network error (offline) → stay anonymous
- 401 from server (expired) → sign out

If seeing unexpected sign-outs:
1. Check console for errors
2. Verify `VITE_API_URL` is set correctly
3. Check API is returning correct status codes
4. Run tests: `npm test SessionProvider.test.tsx`

### CSP blocking API requests

```
// Network tab shows request was blocked
Origin http://localhost:5173 is not allowed by Access-Control-Policy
```

**Solution:**
1. Check browser console for CSP error
2. Verify API origin is in `connect-src` directive
3. Verify nginx config was regenerated: `npm run gen:headers`
4. Verify nginx was redeployed with new config

---

## Performance Impact

All fixes have **zero performance impact**:
- ✅ CSP validator runs at build time (not runtime)
- ✅ Modal guards add ~50 bytes to bundle (already in Modal code)
- ✅ Session renewal guards add 2 refs (isMountedRef) - negligible
- ✅ Tests add no runtime code (test files only)

**Bundle size change:** <1% (test and script files excluded from production build)

---

## Security Checklist

Before deploying to production:

- [ ] Dockerfile updated to node:22-alpine
- [ ] CSP validator runs in CI/CD
- [ ] npm audit shows no critical/high vulnerabilities
- [ ] Modal focus trap tests pass
- [ ] Session renewal tests pass
- [ ] Cross-origin API origins are in CSP `connect-src`
- [ ] nginx config was regenerated and deployed
- [ ] Health checks passing (if using healthcheck script)
- [ ] Load tests verify session renewal under load
- [ ] 401 response is handled correctly by API

---

## References

- [OWASP: Content Security Policy](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html)
- [MDN: Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie)
- [ARIA: Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialogmodal/)
- [React: Focus Management](https://react.dev/learn/manipulating-the-dom-with-refs)
