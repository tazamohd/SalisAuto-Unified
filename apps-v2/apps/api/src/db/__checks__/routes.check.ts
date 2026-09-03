/**
 * Compares the routes the API actually mounts against the contract in
 * handoff/API_ENDPOINTS.md.
 *
 * Walks Express's own router stack rather than grepping source, so nested
 * mounts and the CRUD factory are counted correctly.
 *
 * Usage: npx tsx src/db/__checks__/routes.check.ts
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { app } from "../../index.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../..");

/**
 * Express stores mounted paths as regexes; recover the literal prefix.
 *
 * A mount compiles to `^\/prefix\/?(?=\/|$)`, so strip the fixed anchor and
 * trailing matcher rather than trying to capture the middle — the escapes in
 * the tail are otherwise indistinguishable from path characters.
 */
const MOUNT_TAIL = "\\/?(?=\\/|$)";

function prefixOf(layer: any): string {
  if (layer.path) return layer.path;
  let src: string = layer.regexp?.source ?? "";
  if (!src.startsWith("^")) return "";
  src = src.slice(1);
  if (src.endsWith(MOUNT_TAIL)) src = src.slice(0, -MOUNT_TAIL.length);
  // Root-level `app.use(fn)` mounts compile to just the tail.
  if (!src || src === "\\/") return "";
  return src.replace(/\\(.)/g, "$1");
}

const mounted = new Set<string>();

function walk(stack: any[], base: string) {
  for (const layer of stack) {
    if (layer.route) {
      const path = (base + layer.route.path).replace(/\/+/g, "/");
      for (const method of Object.keys(layer.route.methods)) {
        mounted.add(`${method.toUpperCase()} ${normalise(path)}`);
      }
    } else if (layer.handle?.stack) {
      walk(layer.handle.stack, base + prefixOf(layer));
    }
  }
}

function normalise(p: string): string {
  return (
    p
      .replace(/:[A-Za-z_]\w*/g, ":id")
      .replace(/\/+$/, "") || "/"
  );
}

walk((app as any)._router.stack, "");

/* --- the documented contract --- */
const doc = readFileSync(resolve(root, "project/handoff/API_ENDPOINTS.md"), "utf8");
const documented = new Map<string, string>();
for (const m of doc.matchAll(/`(GET|POST|PATCH|PUT|DELETE)\s+([^`]+)`/g)) {
  const raw = m[2].split(/[\s?]/)[0].trim();
  if (!raw.startsWith("/")) continue;
  documented.set(`${m[1]} ${normalise(raw)}`, `${m[1]} ${raw}`);
}

const missing: string[] = [];
let covered = 0;
for (const [key, original] of documented) {
  if (mounted.has(key)) covered++;
  else missing.push(original);
}

console.log(`mounted routes        : ${mounted.size}`);
console.log(`documented endpoints  : ${documented.size}`);
console.log(`documented + mounted  : ${covered} (${Math.round((covered / documented.size) * 100)}%)`);
console.log(`\nDocumented but not mounted (${missing.length}):`);
for (const m of missing.sort()) console.log("   " + m);

process.exit(0);
