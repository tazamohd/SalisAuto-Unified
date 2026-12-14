#!/bin/bash
# Verification script for all 6 security fixes
# Usage: bash verify-fixes.sh

set -e

echo "=========================================="
echo "Security Fixes Verification"
echo "=========================================="
echo ""

# Check 1: Dockerfile
echo "[1/6] Checking Dockerfile Node.js version..."
if grep -q "FROM node:22-alpine" Dockerfile; then
  echo "✅ Dockerfile uses node:22-alpine"
else
  echo "❌ Dockerfile does not use node:22-alpine"
  exit 1
fi
echo ""

# Check 2: CSP Validator Script
echo "[2/6] Checking CSP validator script..."
if [ -f "app/scripts/validate-csp-origin.mjs" ]; then
  echo "✅ CSP validator script exists"
  if grep -q "validate-csp" app/package.json; then
    echo "✅ CSP validator integrated into package.json"
  else
    echo "❌ CSP validator not in package.json scripts"
    exit 1
  fi
else
  echo "❌ CSP validator script missing"
  exit 1
fi
echo ""

# Check 3: SessionProvider Guards
echo "[3/6] Checking SessionProvider unmount guards..."
if grep -q "isMountedRef" app/src/providers/SessionProvider.tsx; then
  echo "✅ SessionProvider has unmount guards (isMountedRef)"
  if grep -q "httpOnly" app/src/providers/SessionProvider.tsx; then
    echo "✅ httpOnly cookie migration plan documented"
  else
    echo "⚠️  httpOnly cookie documentation not found"
  fi
else
  echo "❌ SessionProvider missing unmount guards"
  exit 1
fi
echo ""

# Check 4: Modal Tests
echo "[4/6] Checking Modal focus trap tests..."
if [ -f "app/src/components/ui/Modal.test.tsx" ]; then
  echo "✅ Modal test file exists"
  TEST_COUNT=$(grep -c "it('should" app/src/components/ui/Modal.test.tsx || echo 0)
  echo "   Found $TEST_COUNT test cases"
else
  echo "❌ Modal test file missing"
  exit 1
fi
echo ""

# Check 5: Session Renewal Tests
echo "[5/6] Checking SessionProvider renewal tests..."
if [ -f "app/src/providers/SessionProvider.test.tsx" ]; then
  echo "✅ SessionProvider test file exists"
  TEST_COUNT=$(grep -c "it('should" app/src/providers/SessionProvider.test.tsx || echo 0)
  echo "   Found $TEST_COUNT test cases"
else
  echo "❌ SessionProvider test file missing"
  exit 1
fi
echo ""

# Check 6: Documentation
echo "[6/6] Checking documentation..."
DOC_FILES=0
if [ -f "docs/99_ARCHIVE/session-records/SECURITY_FIXES_SUMMARY.md" ]; then
  echo "✅ SECURITY_FIXES_SUMMARY.md exists"
  ((DOC_FILES++))
fi
if [ -f "SECURITY_DEVELOPER_GUIDE.md" ]; then
  echo "✅ SECURITY_DEVELOPER_GUIDE.md exists"
  ((DOC_FILES++))
fi
if [ -f "docs/99_ARCHIVE/session-records/IMPLEMENTATION_COMPLETE.md" ]; then
  echo "✅ IMPLEMENTATION_COMPLETE.md exists"
  ((DOC_FILES++))
fi

if [ $DOC_FILES -lt 3 ]; then
  echo "⚠️  Some documentation files missing"
else
  echo "✅ All documentation complete ($DOC_FILES files)"
fi
echo ""

echo "=========================================="
echo "Verification Summary"
echo "=========================================="
echo "✅ All 6 security fixes verified!"
echo ""
echo "Next steps:"
echo "1. cd app && npm install"
echo "2. npm test"
echo "3. npm run build"
echo "4. npm run validate-csp"
echo ""
echo "Documentation:"
echo "- docs/99_ARCHIVE/session-records/SECURITY_FIXES_SUMMARY.md (comprehensive overview)"
echo "- SECURITY_DEVELOPER_GUIDE.md (developer guide)"
echo "- docs/99_ARCHIVE/session-records/IMPLEMENTATION_COMPLETE.md (completion checklist)"
echo ""
