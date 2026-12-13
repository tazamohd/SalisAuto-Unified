# SALIS AUTO - Agent Guidelines

These rules are persisted to ensure consistency across development turns.

## 🏗 Architecture Rules
- **Full-Stack Pattern**: Always use `server.ts` to proxy Gemini API calls. Never expose the `GEMINI_API_KEY` to the client.
- **Backend Port**: The server MUST bind to port `3000` and host `0.0.0.0`.
- **Build Process**: Use `esbuild` to bundle `server.ts` into `dist/server.cjs` during the build step.

## 🎨 UI/UX Standards
- **Hydration Safety**: Never nest `<a>` tags inside `wouter`'s `<Link>` component. Apply classes directly to the `<Link>`.
- **Sidebar Logic**:
    - Sidebar categories should auto-expand based on the current URL path.
    - Mini-sidebar (collapsed) should include tooltips for accessibility.
- **Iconography**: Use `lucide-react` exclusively. Maintain specialized icons for sub-categories (e.g., `Hammer` for tools, `Wallet` for GL).

## 📊 Feature Specifics
- **Accounting Sync**: The `Accounting.tsx` component should derive its active tab from the URL path (`/general-ledger` vs `/journal-entries`) to maintain deep-link integrity.
- **Filtering**: Implement real-time fuzzy search on Job Cards, Customers, and Inventory tables.

## 🚨 Critical Fixes (Audit History)
- Fixed hydration error in `Sidebar.tsx` by removing nested `<a>` within `<Link>`.
- Added `useEffect` and `useState` imports where missing.
- Implemented `handleFirestoreError` patterns for robust error reporting (if using Firebase).
