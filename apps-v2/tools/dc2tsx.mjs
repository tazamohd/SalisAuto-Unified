#!/usr/bin/env node
/**
 * dc2tsx — converts the design bundle's `.dc.html` prototypes into React TSX.
 *
 * WHY A TRANSPILER
 * The handoff ships 306 screens. Retyping them by hand would be both infeasible
 * and less faithful: the prototypes carry exact inline styles, and
 * handoff/README.md asks for pixel-perfect recreation. Converting mechanically
 * preserves every declaration, and re-running the tool after a design change
 * re-lands it.
 *
 * WHAT IT PRESERVES
 *  - markup and inline styles, verbatim
 *  - the `renderVals()` logic class, carried across as-is (it is already a
 *    React component in all but name — see apps/web/src/dc/runtime.tsx)
 *  - `sc-for` / `sc-if` control flow, `style-hover` pseudo styles, `salis-icon`
 *
 * WHAT IT REWRITES
 *  - `import("./gms-data.js")`  → the typed compat layer at @/dc/gms
 *  - `location.href = "X.dc.html"` and `href="X.dc.html"` → app routes
 *  - `<helmet>` CSS → a single deduped stylesheet (screens.css)
 *
 * Generated files are overwritten on every run. Edit the design, or the
 * hand-written wrappers under src/app, not src/screens.
 *
 * Usage: node tools/dc2tsx.mjs [--only <ScreenName>] [--quiet]
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "node-html-parser";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DESIGN = resolve(root, "project");
const OUT = resolve(root, "apps/web/src/screens");
const CSS_OUT = resolve(root, "apps/web/src/styles/screens.css");

const argv = process.argv.slice(2);
const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null;
const quiet = argv.includes("--quiet");

/* ------------------------------------------------------------------ *
 * Route map — for rewriting in-page links to app routes
 * ------------------------------------------------------------------ */
const screensRegistry = JSON.parse(
  readFileSync(resolve(root, "packages/shared/src/data/screens.ts"), "utf8")
    .replace(/^[\s\S]*?export const SCREENS: ScreenDef\[\] = /, "")
    .replace(/;[\s\S]*$/, "")
);
const routeByFile = new Map();
for (const s of screensRegistry) {
  if (s.desktop) routeByFile.set(s.desktop, s.route);
  // Mobile variants share the desktop route; the shell picks the layout.
  if (s.mobile) routeByFile.set(s.mobile, s.route);
}

/* ------------------------------------------------------------------ *
 * Naming
 * ------------------------------------------------------------------ */
function componentName(file) {
  const base = file.replace(/\.dc\.html$/, "");
  return base
    .split(".")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
}

/* ------------------------------------------------------------------ *
 * Expression compiler
 * ------------------------------------------------------------------ *
 * Mirrors `resolve()` in project/support.js. Every one of the 10,781 holes in
 * the bundle is a plain path, but the operators are supported anyway so a
 * future design edit does not silently compile to `undefined`.
 */
const IDENT = /^[A-Za-z_$][\w$]*/;

function compileExpr(raw, scope, ctx) {
  const expr = String(raw).trim();
  if (!expr) return "undefined";

  if (expr[0] === "(" && expr[expr.length - 1] === ")" && parensWrapWhole(expr)) {
    return "(" + compileExpr(expr.slice(1, -1), scope, ctx) + ")";
  }
  const eq = findTopLevelEquality(expr);
  if (eq) {
    const l = compileExpr(expr.slice(0, eq.index), scope, ctx);
    const r = compileExpr(expr.slice(eq.index + eq.op.length), scope, ctx);
    return `${l} ${eq.op} ${r}`;
  }
  if (expr[0] === "!") return "!" + compileExpr(expr.slice(1), scope, ctx);
  if (expr === "true" || expr === "false" || expr === "null") return expr;
  if (expr === "undefined") return "undefined";
  if (/^-?\d+(\.\d+)?$/.test(expr)) return expr;
  if (
    expr.length >= 2 &&
    (expr[0] === '"' || expr[0] === "'") &&
    expr[expr.length - 1] === expr[0]
  ) {
    return JSON.stringify(expr.slice(1, -1));
  }
  return compilePath(expr, scope, ctx);
}

function parensWrapWhole(expr) {
  let depth = 0;
  for (let i = 0; i < expr.length - 1; i++) {
    if (expr[i] === "(") depth++;
    else if (expr[i] === ")") {
      depth--;
      if (depth === 0) return false;
    }
  }
  return true;
}

function findTopLevelEquality(expr) {
  let depth = 0;
  for (let i = 0; i < expr.length; i++) {
    const c = expr[i];
    if (c === "[" || c === "(") depth++;
    else if (c === "]" || c === ")") depth--;
    else if (depth === 0 && (c === "=" || c === "!") && expr[i + 1] === "=") {
      if (i > 0 && (expr[i - 1] === "=" || expr[i - 1] === "!")) continue;
      if (!expr.slice(0, i).trim()) continue;
      const op = expr[i + 2] === "=" ? c + "==" : c + "=";
      return { index: i, op };
    }
  }
  return null;
}

/**
 * Compiles `a.b[c].d` into optional-chained access. The design's resolver
 * returned `undefined` for a missing link rather than throwing, so every hop is
 * optional here too — screens read async data and paint before it lands.
 */
function compilePath(expr, scope, ctx) {
  const head = expr.match(IDENT);
  if (!head) {
    ctx.warn(`unparseable expression: {{ ${expr} }}`);
    return "undefined";
  }
  const rootName = head[0];
  // Loop variables (`as="u"`) and `$index` are real JS bindings in the emitted
  // .map(); everything else is a hole on the values object.
  let out = scope.has(rootName) ? rootName : `V.${rootName}`;
  let i = rootName.length;
  while (i < expr.length) {
    if (expr[i] === ".") {
      const m = expr.slice(i + 1).match(IDENT) || expr.slice(i + 1).match(/^\d+/);
      if (!m) {
        ctx.warn(`unparseable expression: {{ ${expr} }}`);
        return "undefined";
      }
      out += `?.${m[0]}`;
      i += 1 + m[0].length;
    } else if (expr[i] === "[") {
      let depth = 1;
      let j = i + 1;
      while (j < expr.length && depth > 0) {
        if (expr[j] === "[") depth++;
        else if (expr[j] === "]") {
          depth--;
          if (depth === 0) break;
        }
        j++;
      }
      if (depth !== 0) {
        ctx.warn(`unbalanced [] in {{ ${expr} }}`);
        return "undefined";
      }
      out += `?.[${compileExpr(expr.slice(i + 1, j), scope, ctx)}]`;
      i = j + 1;
    } else {
      ctx.warn(`unparseable expression tail: {{ ${expr} }}`);
      return "undefined";
    }
  }
  return out;
}

const HOLE = /\{\{([\s\S]+?)\}\}/;

/** Compiles an attribute value into a JSX attribute expression (or a literal). */
function compileAttrValue(raw, scope, ctx) {
  const whole = /^\s*\{\{([\s\S]+?)\}\}\s*$/.exec(raw);
  if (whole) return { kind: "expr", code: compileExpr(whole[1], scope, ctx) };
  if (!HOLE.test(raw)) return { kind: "static", value: raw };
  // Mixed literal + holes: the design joined the parts, coercing undefined to "".
  const parts = raw.split(/\{\{([\s\S]+?)\}\}/g);
  const tpl = parts
    .map((p, i) => (i & 1 ? "${" + compileExpr(p, scope, ctx) + ' ?? ""}' : p.replace(/[\\`$]/g, "\\$&")))
    .join("");
  return { kind: "expr", code: "`" + tpl + "`" };
}

/* ------------------------------------------------------------------ *
 * Static CSS parsing (for style="a:b;c:d")
 * ------------------------------------------------------------------ */
function kebabToCamel(s) {
  return s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

function cssToObjLiteral(text) {
  const entries = [];
  for (const decl of text.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim();
    if (!prop) continue;
    const value = decl.slice(i + 1).trim();
    const key = prop.startsWith("--") ? JSON.stringify(prop) : kebabToCamel(prop);
    entries.push(`${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(prop)}: ${JSON.stringify(value)}`);
  }
  return `{ ${entries.join(", ")} }`;
}

/* ------------------------------------------------------------------ *
 * Attribute mapping
 * ------------------------------------------------------------------ */
const EVENT_MAP = {
  onclick: "onClick",
  onchange: "onChange",
  oninput: "onInput",
  onsubmit: "onSubmit",
  onkeydown: "onKeyDown",
  onkeyup: "onKeyUp",
  onkeypress: "onKeyPress",
  onmousedown: "onMouseDown",
  onmouseup: "onMouseUp",
  onmouseenter: "onMouseEnter",
  onmouseleave: "onMouseLeave",
  onfocus: "onFocus",
  onblur: "onBlur",
  ondoubleclick: "onDoubleClick",
  oncontextmenu: "onContextMenu",
  onmousemove: "onMouseMove",
  onmouseover: "onMouseOver",
  onmouseout: "onMouseOut",
  ontouchstart: "onTouchStart",
  ontouchend: "onTouchEnd",
  ontouchmove: "onTouchMove",
  ondragstart: "onDragStart",
  ondragend: "onDragEnd",
  ondragover: "onDragOver",
  ontransitionend: "onTransitionEnd",
  onanimationend: "onAnimationEnd",
};

/** HTML attribute → React prop for the non-event, non-data/aria cases. */
const ATTR_MAP = {
  class: "className",
  for: "htmlFor",
  colspan: "colSpan",
  rowspan: "rowSpan",
  maxlength: "maxLength",
  minlength: "minLength",
  readonly: "readOnly",
  tabindex: "tabIndex",
  autocomplete: "autoComplete",
  autofocus: "autoFocus",
  spellcheck: "spellCheck",
  contenteditable: "contentEditable",
  srcset: "srcSet",
  novalidate: "noValidate",
  enctype: "encType",
  usemap: "useMap",
  frameborder: "frameBorder",
  allowfullscreen: "allowFullScreen",
  // SVG presentation attributes. React silently drops unknown kebab-case DOM
  // properties, so a missing entry here means the chart renders wrong rather
  // than failing loudly — the design draws gauges and donuts with these.
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-dasharray": "strokeDasharray",
  "stroke-dashoffset": "strokeDashoffset",
  "stroke-opacity": "strokeOpacity",
  "stroke-miterlimit": "strokeMiterlimit",
  "fill-rule": "fillRule",
  "fill-opacity": "fillOpacity",
  "clip-rule": "clipRule",
  "clip-path": "clipPath",
  "stop-color": "stopColor",
  "stop-opacity": "stopOpacity",
  "font-size": "fontSize",
  "font-family": "fontFamily",
  "font-weight": "fontWeight",
  "font-style": "fontStyle",
  "text-anchor": "textAnchor",
  "dominant-baseline": "dominantBaseline",
  "alignment-baseline": "alignmentBaseline",
  "letter-spacing": "letterSpacing",
  "marker-end": "markerEnd",
  "marker-start": "markerStart",
  "gradient-units": "gradientUnits",
  "gradient-transform": "gradientTransform",
  "patternunits": "patternUnits",
  "preserveaspectratio": "preserveAspectRatio",
  "vector-effect": "vectorEffect",
  "paint-order": "paintOrder",
  "shape-rendering": "shapeRendering",
  viewbox: "viewBox",
};

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr",
]);

/** Boolean attributes React expects as booleans, not empty strings. */
const BOOLEAN_ATTRS = new Set([
  "disabled", "checked", "readonly", "required", "selected",
  "autofocus", "multiple", "novalidate", "hidden", "default",
]);

/* ------------------------------------------------------------------ *
 * JSX emitter
 * ------------------------------------------------------------------ */
function jsxText(text) {
  // Escape the two characters JSX treats specially in element children.
  return text.replace(/[{}<>]/g, (c) => `{${JSON.stringify(c)}}`);
}

/**
 * Tags that lay out inline, where a whitespace text node between two siblings
 * renders as a visible space.
 */
const INLINE_TAGS = new Set([
  "a", "abbr", "b", "bdi", "bdo", "br", "button", "cite", "code", "del", "dfn",
  "em", "i", "img", "input", "ins", "kbd", "label", "mark", "q", "s", "salis-icon",
  "samp", "select", "small", "span", "strong", "sub", "sup", "svg", "textarea",
  "time", "u", "var", "wbr",
]);

/**
 * Whether whitespace-only text inside `parent` can actually render.
 *
 * The design's runtime kept these text nodes; JSX would silently drop them,
 * closing up the gap between inline elements. But emitting all ~10k of them
 * triples the generated source for no visual effect, because a flex or grid
 * container discards whitespace-only anonymous boxes, and block children
 * collapse them.
 *
 * So: keep whitespace only where it is inline-adjacent and the parent is not a
 * flex/grid container.
 */
function whitespaceIsVisible(parent) {
  if (!parent || parent.nodeType !== 1) return false;
  const style = parent.getAttribute?.("style") ?? "";
  if (/display\s*:\s*(inline-)?(flex|grid)/.test(style)) return false;
  let inlineKids = 0;
  let textKids = 0;
  for (const c of parent.childNodes) {
    if (c.nodeType === 3) {
      if (c.rawText.trim()) textKids++;
    } else if (c.nodeType === 1) {
      const t = c.rawTagName?.toLowerCase();
      // Control-flow wrappers are transparent — judge by what they emit.
      if (t === "sc-if" || t === "sc-for") inlineKids++;
      else if (INLINE_TAGS.has(t)) inlineKids++;
    }
  }
  return inlineKids > 0 && inlineKids + textKids > 1;
}

function emitChildren(node, scope, ctx, indent) {
  const keepWs = whitespaceIsVisible(node);
  const out = [];
  for (const child of node.childNodes) {
    const piece = emitNode(child, scope, ctx, indent, keepWs);
    if (piece != null) out.push(piece);
  }
  return out;
}

function emitNode(node, scope, ctx, indent, keepWs = false) {
  const pad = "  ".repeat(indent);

  // Text
  if (node.nodeType === 3) {
    const text = node.rawText;
    const decoded = decodeEntities(text);
    // Whitespace-only: the browser collapses any run to a single space, so
    // `{" "}` is visually identical to the design's raw "\n    ".
    if (!decoded.trim()) return keepWs ? `${pad}{" "}` : null;
    if (!HOLE.test(decoded)) {
      // JSX strips whitespace around newlines. Preserve a leading/trailing
      // space explicitly so `<a>x</a> and <b>y</b>` keeps its gaps.
      if (decoded !== decoded.trim()) {
        const lead = /^\s/.test(decoded) ? '{" "}' : "";
        const tail = /\s$/.test(decoded) ? '{" "}' : "";
        return `${pad}${lead}${jsxText(decoded.trim())}${tail}`;
      }
      return pad + jsxText(decoded);
    }
    const parts = decoded.split(/\{\{([\s\S]+?)\}\}/g);
    return parts
      .map((p, i) => {
        if (i & 1) return `${pad}{${compileExpr(p, scope, ctx)}}`;
        if (!p) return null;
        return `${pad}{${JSON.stringify(p)}}`;
      })
      .filter(Boolean)
      .join("\n");
  }

  if (node.nodeType !== 1) return null;

  const tag = node.rawTagName?.toLowerCase();
  if (!tag) return null;

  // Control flow ------------------------------------------------------
  if (tag === "sc-if") {
    const cond = compileAttrValue(node.getAttribute("value") ?? "", scope, ctx);
    const test = cond.kind === "expr" ? cond.code : JSON.stringify(cond.value);
    const kids = emitChildren(node, scope, ctx, indent + 2);
    return `${pad}{${test} ? (\n${pad}  <>\n${kids.join("\n")}\n${pad}  </>\n${pad}) : null}`;
  }

  if (tag === "sc-for") {
    const listAttr = compileAttrValue(node.getAttribute("list") ?? "", scope, ctx);
    const listCode = listAttr.kind === "expr" ? listAttr.code : JSON.stringify(listAttr.value);
    const as = node.getAttribute("as") || "item";
    const inner = new Set(scope);
    inner.add(as);
    inner.add("$index");
    const kids = emitChildren(node, inner, ctx, indent + 2);
    return (
      `${pad}{list(${listCode}).map((${as}: any, $index: number) => (\n` +
      `${pad}  <React.Fragment key={$index}>\n${kids.join("\n")}\n${pad}  </React.Fragment>\n` +
      `${pad}))}`
    );
  }

  // The two Native gallery screens mount device frames via <x-import>.
  if (tag === "x-import" || tag === "dc-import") {
    return emitImportedComponent(node, scope, ctx, indent);
  }

  if (tag === "helmet" || tag === "sc-helmet") return null;

  // Element -----------------------------------------------------------
  const isIcon = tag === "salis-icon";
  const jsxTag = isIcon ? "Icon" : tag;

  const props = [];
  let staticStyle = null;
  let dynamicStyle = null;
  let className = null;
  const pseudoCalls = [];

  for (const [rawName, rawValue] of Object.entries(node.attributes)) {
    const name = rawName;
    const lower = name.toLowerCase();

    if (lower === "hint-placeholder-count" || lower === "hint-placeholder-val" || lower === "sc-name") {
      continue; // streaming-placeholder hints; no runtime meaning
    }

    // style-hover / style-focus / style-active
    if (lower.startsWith("style-")) {
      const kind = lower.slice(6);
      const v = compileAttrValue(rawValue, scope, ctx);
      pseudoCalls.push(
        `pseudo(${JSON.stringify(kind)}, ${v.kind === "expr" ? v.code : JSON.stringify(v.value)})`
      );
      continue;
    }

    if (lower === "style") {
      const v = compileAttrValue(rawValue, scope, ctx);
      if (v.kind === "static") staticStyle = cssToObjLiteral(v.value);
      else dynamicStyle = v.code;
      continue;
    }

    if (lower === "class") {
      const v = compileAttrValue(rawValue, scope, ctx);
      className = v.kind === "expr" ? v.code : JSON.stringify(v.value);
      continue;
    }

    // Events
    if (lower.startsWith("on") && EVENT_MAP[lower]) {
      const v = compileAttrValue(rawValue, scope, ctx);
      if (v.kind === "expr") {
        props.push(`${EVENT_MAP[lower]}={${v.code}}`);
      } else {
        // A literal value is inline JavaScript from the prototype
        // (`oninput="filterScreens(this.value)"`). React needs a function, not
        // a string, so wrap it — `this` becomes the element, as in the DOM.
        const body = v.value.trim();
        if (!body) continue;
        props.push(
          `${EVENT_MAP[lower]}={(event: any) => { const self = event.currentTarget; ` +
            `(0, function (this: any) { ${body} }).call(self); }}`
        );
      }
      continue;
    }

    // <salis-icon> attribute names
    if (isIcon && (lower === "stroke-width" || lower === "strokewidth")) {
      const v = compileAttrValue(rawValue, scope, ctx);
      props.push(`strokeWidth={${v.kind === "expr" ? v.code : JSON.stringify(v.value)}}`);
      continue;
    }

    let propName;
    if (lower.startsWith("data-") || lower.startsWith("aria-")) propName = lower;
    else propName = ATTR_MAP[lower] ?? (name === lower ? lower : name);

    const v = compileAttrValue(rawValue, scope, ctx);

    // href/src pointing at another design file becomes an app route.
    if ((propName === "href" || propName === "src") && v.kind === "static") {
      props.push(`${propName}={${JSON.stringify(rewriteLink(v.value, ctx))}}`);
      continue;
    }

    if (v.kind === "static") {
      if (BOOLEAN_ATTRS.has(lower) && (v.value === "" || v.value === lower)) {
        props.push(propName);
      } else {
        props.push(`${propName}=${JSON.stringify(v.value)}`);
      }
      continue;
    }

    // Controlled inputs: the design defaulted an unresolved value/checked to
    // ""/false. Without this React flips between uncontrolled and controlled.
    if (propName === "value") props.push(`value={${v.code} ?? ""}`);
    else if (propName === "checked") props.push(`checked={${v.code} ?? false}`);
    else props.push(`${propName}={${v.code}}`);
  }

  // A prefilled field with no change handler is uncontrolled, not read-only.
  //
  // React treats `value` without `onChange` as a controlled field it must
  // freeze, warns about it, and refuses to accept typing. The prototypes supply
  // `value` for the initial text and only sometimes a `readonly` flag, so the
  // intent is clearly "prefilled but editable" — which is `defaultValue`.
  // Any explicit `readOnly` the design set is left alone and still applies.
  if (tag === "input" || tag === "textarea" || tag === "select") {
    const hasChange = props.some(
      (p) => p.startsWith("onChange=") || p.startsWith("onInput=")
    );
    if (!hasChange) {
      for (let i = 0; i < props.length; i++) {
        if (props[i].startsWith("value=")) props[i] = "default" + "V" + props[i].slice(1);
        else if (props[i].startsWith("checked=")) props[i] = "defaultChecked=" + props[i].slice(8);
      }
    }
  }

  // className + pseudo classes
  if (pseudoCalls.length) {
    props.push(`className={cx(${className ?? "undefined"}, ${pseudoCalls.join(", ")})}`);
  } else if (className) {
    props.push(`className={${className}}`);
  }

  // style
  if (staticStyle && dynamicStyle) props.push(`style={mergeStyle(${staticStyle}, ${dynamicStyle})}`);
  else if (dynamicStyle) props.push(`style={css(${dynamicStyle})}`);
  else if (staticStyle) props.push(`style={${staticStyle}}`);

  let kids = emitChildren(node, scope, ctx, indent + 1);

  // <textarea>{{ body }}</textarea> — React ignores children on a textarea, so
  // the design's prefilled text would silently render empty. Its intent is a
  // prefilled, still-editable field, which is `defaultValue`.
  if (tag === "textarea" && kids.length && !props.some((p) => p.startsWith("value="))) {
    const inner = node.childNodes
      .filter((c) => c.nodeType === 3)
      .map((c) => decodeEntities(c.rawText))
      .join("");
    const compiled = compileAttrValue(inner.trim(), scope, ctx);
    props.push(
      `defaultValue={${compiled.kind === "expr" ? compiled.code : JSON.stringify(compiled.value)}}`
    );
    kids = [];
  }

  const propsStr = props.length ? " " + props.join(" ") : "";

  if (VOID_TAGS.has(tag) || (isIcon && kids.length === 0)) {
    return `${pad}<${jsxTag}${propsStr} />`;
  }
  if (kids.length === 0) return `${pad}<${jsxTag}${propsStr} />`;
  return `${pad}<${jsxTag}${propsStr}>\n${kids.join("\n")}\n${pad}</${jsxTag}>`;
}

/**
 * `<x-import from="./ios-frame.jsx" component="IOSFrame" …>` mounts an external
 * component. Only the two Native gallery screens use this.
 */
function emitImportedComponent(node, scope, ctx, indent) {
  const pad = "  ".repeat(indent);
  const from = node.getAttribute("from") || node.getAttribute("src") || "";
  const cmp =
    node.getAttribute("component") ||
    node.getAttribute("name") ||
    node.getAttribute("component-from-global-scope") ||
    "Frame";
  const local = ctx.registerImport(from, cmp);

  const props = [];
  for (const [rawName, rawValue] of Object.entries(node.attributes)) {
    const lower = rawName.toLowerCase();
    if (["from", "src", "import", "component", "name", "component-from-global-scope", "hint-size", "sc-name"].includes(lower))
      continue;
    if (lower.startsWith("hint-placeholder")) continue;
    const v = compileAttrValue(rawValue, scope, ctx);
    const prop = lower.startsWith("data-") || lower.startsWith("aria-") ? lower : kebabToCamel(lower);
    if (lower === "style") {
      props.push(`style={${v.kind === "expr" ? `css(${v.code})` : cssToObjLiteral(v.value)}}`);
      continue;
    }
    props.push(`${prop}={${v.kind === "expr" ? v.code : JSON.stringify(v.value)}}`);
  }

  const kids = emitChildren(node, scope, ctx, indent + 1);
  const propsStr = props.length ? " " + props.join(" ") : "";
  if (!kids.length) return `${pad}<${local}${propsStr} />`;
  return `${pad}<${local}${propsStr}>\n${kids.join("\n")}\n${pad}</${local}>`;
}

/* ------------------------------------------------------------------ *
 * Links
 * ------------------------------------------------------------------ */
function rewriteLink(value, ctx) {
  if (!value) return value;
  const [path, hash] = value.split("#");
  const route = routeByFile.get(path);
  if (route) return hash ? `${route}#${hash}` : route;
  if (path.endsWith(".dc.html")) {
    ctx.warn(`link to unmapped screen: ${path}`);
    return "/" + path.replace(/\.dc\.html$/, "").toLowerCase();
  }
  if (value.startsWith("assets/")) return "/" + value;
  return value;
}

function decodeEntities(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&amp;/g, "&");
}

/* ------------------------------------------------------------------ *
 * Logic block
 * ------------------------------------------------------------------ */
function matchBrace(text, from) {
  let depth = 0;
  let quote = null;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    const prev = text[i - 1];
    if (quote) {
      if (c === quote && prev !== "\\") quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      quote = c;
      continue;
    }
    if (c === "/" && text[i + 1] === "/") {
      const nl = text.indexOf("\n", i);
      if (nl < 0) return -1;
      i = nl;
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return -1;
      i = end + 1;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Rewrites the logic block so it runs inside the app:
 *  - the dynamic data import points at the typed compat layer
 *  - full-page navigations become router navigations
 */
function rewriteLogic(src, ctx) {
  let out = src;

  out = out.replace(/import\(\s*["']\.\/gms-data\.js["']\s*\)/g, 'import("@/dc/gms")');
  // The `.standalone` offline exports resolve the same module through a
  // bundler resource map that does not exist outside that export.
  out = out.replace(/import\(\s*window\.__resources\.\w+\s*\)/g, 'import("@/dc/gms")');

  // Every "Screen.dc.html" literal becomes an app route, wherever it appears —
  // direct assignments, lookup tables (`DEST[r.id]`), nav maps.
  out = out.replace(/(["'])([A-Za-z0-9_.]+\.dc\.html)\1/g, (_, q, target) =>
    JSON.stringify(rewriteLink(target, ctx))
  );

  // location.href = <expr>  →  this.navigate(<expr>)
  out = rewriteLocationAssignments(out);

  return out;
}

/**
 * Rewrites `location.href = <expr>` to `this.navigate(<expr>)`.
 *
 * A regex is not enough here: these assignments frequently sit inside an object
 * literal (`{open:()=>location.href="X", name:p.name, …}`), so the right-hand
 * side must stop at the first *top-level* comma, not at the end of the line.
 */
function rewriteLocationAssignments(src) {
  const NEEDLE = "location.href";
  let out = "";
  let i = 0;
  for (;;) {
    const at = src.indexOf(NEEDLE, i);
    if (at < 0) {
      out += src.slice(i);
      return out;
    }
    // Skip `window.location.href` prefixes cleanly, and any `location.hrefX`.
    const after = src[at + NEEDLE.length];
    let j = at + NEEDLE.length;
    while (j < src.length && /\s/.test(src[j])) j++;
    if (/[\w$]/.test(after ?? "") || src[j] !== "=" || src[j + 1] === "=") {
      out += src.slice(i, at + NEEDLE.length);
      i = at + NEEDLE.length;
      continue;
    }

    j++; // past '='
    const start = j;
    let depth = 0;
    let quote = null;
    for (; j < src.length; j++) {
      const c = src[j];
      if (quote) {
        if (c === quote && src[j - 1] !== "\\") quote = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") {
        quote = c;
        continue;
      }
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") {
        if (depth === 0) break;
        depth--;
      } else if (depth === 0 && (c === "," || c === ";" || c === "\n")) break;
    }
    const expr = src.slice(start, j).trim();
    out += src.slice(i, at) + `this.navigate(${expr})`;
    i = j;
  }
}

/* ------------------------------------------------------------------ *
 * CSS collection
 * ------------------------------------------------------------------ */
const cssRules = new Map(); // rule text → source screens

/**
 * Drops the per-screen rules that global.css already owns in a theme-aware way.
 * `body{background:#F8FAFC}` in particular would pin every screen to the light
 * page colour, defeating the dark theme.
 */
const CSS_DROP = /^(body|a|a:hover|html)\s*[,{]/;

function collectCss(text, screen) {
  for (const rule of splitRules(text)) {
    const trimmed = rule.trim();
    if (!trimmed) continue;
    if (CSS_DROP.test(trimmed)) continue;
    // global.css owns fadeUp, deliberately transform-only (README §11).
    if (/^@keyframes\s+fadeUp\b/.test(trimmed)) {
      if (/opacity/.test(trimmed)) {
        warnings.push(`${screen}: @keyframes fadeUp animates opacity — dropped in favour of the transform-only version (handoff/README.md §11)`);
      }
      continue;
    }
    if (!cssRules.has(trimmed)) cssRules.set(trimmed, []);
    cssRules.get(trimmed).push(screen);
  }
}

/** Splits a stylesheet into top-level rules, respecting nested at-rule blocks. */
function splitRules(text) {
  const rules = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        rules.push(text.slice(start, i + 1));
        start = i + 1;
      }
    }
  }
  return rules;
}

/* ------------------------------------------------------------------ *
 * Screen patches
 * ------------------------------------------------------------------ */

/**
 * Applies `tools/patches/<Name>.mjs`, for the few screens that stub a backend
 * which now exists. See tools/patches/README.md.
 *
 * A patch whose `find` no longer matches throws: silently skipping it would
 * leave the prototype's fake behaviour (e.g. client-side password checks) in a
 * shipped build, which is the one failure mode worth being loud about.
 */
const patches = new Map();
for (const file of readdirSync(resolve(root, "tools/patches")).filter((f) => f.endsWith(".mjs"))) {
  const mod = await import(pathToFileURL(resolve(root, "tools/patches", file)).href);
  patches.set(file.replace(/\.mjs$/, ""), mod.edits ?? []);
}

function applyPatches(name, source) {
  const edits = patches.get(name);
  if (!edits) return source;

  let out = source;
  for (const edit of edits) {
    const occurrences = out.split(edit.find).length - 1;
    if (occurrences !== 1) {
      throw new Error(
        `patch "${edit.name}" for ${name} matched ${occurrences} times (expected exactly 1) — ` +
          `the design file has changed; update tools/patches/${name}.mjs`
      );
    }
    out = out.replace(edit.find, edit.replace);
  }
  patchedScreens.push(`${name} (${edits.length})`);
  return out;
}

const patchedScreens = [];

/* ------------------------------------------------------------------ *
 * Main
 * ------------------------------------------------------------------ */
const warnings = [];

function convert(file) {
  const src = readFileSync(resolve(DESIGN, file), "utf8");
  const name = componentName(file);

  const ctx = {
    file,
    imports: new Map(),
    warn: (msg) => warnings.push(`${file}: ${msg}`),
    registerImport(from, cmp) {
      const local = cmp.replace(/[^A-Za-z0-9_]/g, "") || "Frame";
      ctx.imports.set(local, { from, cmp });
      return local;
    },
  };

  // --- helmet CSS ---
  const helmet = /<helmet>([\s\S]*?)<\/helmet>/.exec(src);
  if (helmet) {
    const style = /<style>([\s\S]*?)<\/style>/.exec(helmet[1]);
    if (style) collectCss(style[1], name);
  }

  // --- template ---
  const open = /<x-dc(?:\s[^>]*)?>/.exec(src);
  const close = src.lastIndexOf("</x-dc>");
  if (!open || close < 0) throw new Error(`${file}: no <x-dc> block`);
  let template = src.slice(open.index + open[0].length, close);
  template = template.replace(/<helmet>[\s\S]*?<\/helmet>/g, "");

  const dom = parse(template, {
    lowerCaseTagName: false,
    comment: false,
    voidTag: { tags: [...VOID_TAGS], closingSlash: true },
    blockTextElements: { script: false, noscript: false, style: false, pre: true },
  });

  const scope = new Set();
  const body = emitChildren(dom, scope, ctx, 3);

  // --- logic ---
  const scriptOpen = /<script[^>]*data-dc-script[^>]*>/.exec(src);
  let logic = "";
  let defaultProps = {};
  if (scriptOpen) {
    const scriptStart = scriptOpen.index + scriptOpen[0].length;
    const scriptEnd = src.indexOf("</script>", scriptStart);
    logic = src.slice(scriptStart, scriptEnd);

    const propsAttr = /data-props="([^"]*)"/.exec(scriptOpen[0]);
    if (propsAttr) {
      try {
        const spec = JSON.parse(decodeEntities(propsAttr[1]));
        for (const [k, v] of Object.entries(spec)) {
          if (v && typeof v === "object" && "default" in v) defaultProps[k] = v.default;
        }
      } catch {
        ctx.warn("could not parse data-props");
      }
    }
  }

  logic = rewriteLogic(logic, ctx);
  logic = applyPatches(name, logic);

  // Splice the generated render() into the ported class.
  const classRe = /class\s+Component\s+extends\s+(DCLogic|StreamableLogic)\s*\{/;
  const cm = classRe.exec(logic);
  let classBody;
  if (!cm) {
    ctx.warn("no `class Component extends DCLogic` — emitting a template-only screen");
    classBody = "";
  } else {
    const braceStart = logic.indexOf("{", cm.index + cm[0].length - 1);
    const braceEnd = matchBrace(logic, braceStart);
    if (braceEnd < 0) throw new Error(`${file}: unbalanced braces in logic class`);
    classBody = logic.slice(braceStart + 1, braceEnd);
  }

  const importLines = [...ctx.imports.entries()].map(
    ([local, { from, cmp }]) =>
      `import { ${cmp}${cmp === local ? "" : ` as ${local}`} } from ${JSON.stringify(
        from.replace(/^\.\//, "@/dc/frames/")
      )};`
  );

  const propsType = Object.keys(defaultProps).length
    ? `{ ${Object.keys(defaultProps).map((k) => `${k}?: any`).join("; ")}; [key: string]: any }`
    : "{ [key: string]: any }";

  return {
    name,
    warnings: ctx.warnings,
    code: `/**
 * ${name} — GENERATED from project/${file} by tools/dc2tsx.mjs.
 *
 * Do not edit. Change the design file and re-run \`npm run screens:generate\`.
 */
/* eslint-disable */
// @ts-nocheck — the logic block is carried across from the prototype's
// untyped JS (implicit any params, loosely-shaped state). ts-nocheck silences
// those *semantic* errors while still reporting *syntax* errors, which is what
// catches transpiler bugs. Hand-written app code under src/app is fully typed.
import React from "react";
import { DCLogic, Icon, css, cx, list, mergeStyle, pseudo, vals } from "@/dc/runtime";
import { withScreenRuntime, type ScreenRuntime } from "@/dc/withScreenRuntime";
${importLines.join("\n")}

type Props = ${propsType} & ScreenRuntime;

class ${name} extends DCLogic<Props, any> {
${
  Object.keys(defaultProps).length
    ? `  static defaultProps = ${JSON.stringify(defaultProps, null, 2).replace(/\n/g, "\n  ")};\n`
    : ""
}${classBody}
  render() {
    const V: any = vals(this);
    return (
      <>
${body.join("\n")}
      </>
    );
  }
}

export default withScreenRuntime(${name});
`,
  };
}

/* --- run --- */
const files = readdirSync(DESIGN)
  .filter((f) => f.endsWith(".dc.html"))
  .filter((f) => !only || componentName(f) === only)
  .sort();

if (!only) {
  rmSync(OUT, { recursive: true, force: true });
}
mkdirSync(OUT, { recursive: true });

const built = [];
const failed = [];
for (const file of files) {
  try {
    const { name, code } = convert(file);
    writeFileSync(resolve(OUT, `${name}.tsx`), code, "utf8");
    built.push(name);
  } catch (err) {
    failed.push(`${file}: ${err.message}`);
  }
}

/**
 * The two Native gallery screens mount device bezels from `ios-frame.jsx` /
 * `android-frame.jsx`. Those files publish their components by assigning to
 * `window` (the design runtime loaded them as classic scripts); rewrite that
 * tail into a real ES export so the bundler can resolve the import.
 */
function copyFrames() {
  const FRAME_DIR = resolve(root, "apps/web/src/dc/frames");
  mkdirSync(FRAME_DIR, { recursive: true });
  const copied = [];
  for (const f of ["ios-frame.jsx", "android-frame.jsx"]) {
    let text;
    try {
      text = readFileSync(resolve(DESIGN, f), "utf8");
    } catch {
      warnings.push(`frames: ${f} not found in project/`);
      continue;
    }
    const m = /Object\.assign\(\s*window\s*,\s*\{([\s\S]*?)\}\s*\)\s*;?/.exec(text);
    if (m) {
      const names = m[1]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      text =
        text.slice(0, m.index) +
        `// Rewritten from \`Object.assign(window, …)\` by tools/dc2tsx.mjs.\nexport { ${names.join(", ")} };\n` +
        text.slice(m.index + m[0].length);
    } else {
      warnings.push(`frames: ${f} has no window assignment to convert`);
    }
    writeFileSync(resolve(FRAME_DIR, f), text, "utf8");
    copied.push(f);
  }
  return copied;
}

/**
 * Emits an explicit icon map.
 *
 * Screens name icons dynamically (`<salis-icon name="{{ u.icon }}">` fed from
 * gms-data), so a namespace import of lucide-react cannot be tree-shaken — it
 * bundles the entire 777 kB library. Instead we resolve the closed set of names
 * the design can actually reference and import exactly those.
 *
 * The set is "every string literal anywhere in the design that is also a
 * lucide export". Over-inclusion costs a few hundred bytes; under-inclusion
 * would render a blank icon, so the bias is deliberate.
 */
async function buildIconMap() {
  const lucide = await import("lucide-react");
  const exported = new Set(
    Object.keys(lucide).filter((k) => /^[A-Z][A-Za-z0-9]*$/.test(k) && !k.startsWith("Lucide"))
  );

  const used = new Set();
  const consider = (text) => {
    for (const m of text.matchAll(/["']([A-Z][A-Za-z0-9]{1,40})["']/g)) {
      if (exported.has(m[1])) used.add(m[1]);
    }
  };

  for (const f of readdirSync(DESIGN).filter((f) => f.endsWith(".dc.html"))) {
    consider(readFileSync(resolve(DESIGN, f), "utf8"));
  }
  consider(readFileSync(resolve(root, "packages/shared/src/data/gms.json"), "utf8"));

  const names = [...used].sort();
  writeFileSync(
    resolve(root, "apps/web/src/dc/icons.generated.ts"),
    `/**
 * Icon map — GENERATED by tools/dc2tsx.mjs.
 *
 * Explicit imports so the bundler ships only the icons the design references,
 * instead of the whole lucide library (dynamic \`name\` props defeat tree-shaking).
 */
/* eslint-disable */
import {
${names.map((n) => `  ${n},`).join("\n")}
} from "lucide-react";
import type { ComponentType } from "react";

export const ICONS: Record<string, ComponentType<any>> = {
${names.map((n) => `  ${n},`).join("\n")}
};
`,
    "utf8"
  );
  return names.length;
}

if (!only) copyFrames();
const iconCount = only ? 0 : await buildIconMap();

// Route manifest — generated alongside the screens so the two cannot drift.
if (!only) {
  const byKey = new Map();
  for (const s of screensRegistry) {
    byKey.set(s.key, {
      key: s.key,
      route: s.route,
      section: s.section,
      purpose: s.purpose,
      desktop: s.desktop ? componentName(s.desktop) : null,
      mobile: s.mobile ? componentName(s.mobile) : null,
    });
  }
  const entries = [...byKey.values()].filter(
    (e) => (e.desktop && built.includes(e.desktop)) || (e.mobile && built.includes(e.mobile))
  );

  const lines = entries.map((e) => {
    const desktop = e.desktop && built.includes(e.desktop)
      ? `React.lazy(() => import("./${e.desktop}"))`
      : "null";
    const mobile = e.mobile && built.includes(e.mobile)
      ? `React.lazy(() => import("./${e.mobile}"))`
      : "null";
    return `  {
    key: ${JSON.stringify(e.key)},
    route: ${JSON.stringify(e.route)},
    section: ${JSON.stringify(e.section)},
    purpose: ${JSON.stringify(e.purpose)},
    desktop: ${desktop},
    mobile: ${mobile},
  },`;
  });

  writeFileSync(
    resolve(OUT, "index.generated.ts"),
    `/**
 * Route manifest — GENERATED by tools/dc2tsx.mjs.
 *
 * Every screen is code-split: 306 screens in one bundle would be unusable, and
 * a given role only ever reaches a fraction of them.
 */
/* eslint-disable */
import React from "react";

export interface ScreenRoute {
  /** RBAC key — matches SCREEN_MODULE in the shared package. */
  key: string;
  route: string;
  section: string;
  purpose: string;
  desktop: React.LazyExoticComponent<React.ComponentType<any>> | null;
  mobile: React.LazyExoticComponent<React.ComponentType<any>> | null;
}

export const SCREEN_ROUTES: ScreenRoute[] = [
${lines.join("\n")}
];
`,
    "utf8"
  );
}

// One stylesheet for every rule the screens' <helmet> blocks contributed.
if (!only) {
  const header = `/*
 * GENERATED by tools/dc2tsx.mjs from the <helmet> blocks of the .dc.html
 * prototypes. Deduped across screens; body/a rules are dropped because
 * global.css owns them in a theme-aware form.
 */
`;
  const out = [...cssRules.entries()]
    .map(([rule, screens]) => `/* ${screens.length > 3 ? `${screens.length} screens` : screens.join(", ")} */\n${rule}`)
    .join("\n\n");
  mkdirSync(dirname(CSS_OUT), { recursive: true });
  writeFileSync(CSS_OUT, header + out + "\n", "utf8");
}

if (!quiet) {
  console.log(`generated ${built.length} screens → apps/web/src/screens/`);
  if (patchedScreens.length) console.log(`applied patches: ${patchedScreens.join(", ")}`);
  if (!only) console.log(`generated ${cssRules.size} deduped CSS rules → apps/web/src/styles/screens.css`);
  if (failed.length) {
    console.log(`\n${failed.length} FAILED:`);
    for (const f of failed) console.log("  " + f);
  }
  if (warnings.length) {
    const grouped = new Map();
    for (const w of warnings) {
      const key = w.replace(/^[^:]+: /, "");
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(w.split(":")[0]);
    }
    console.log(`\n${warnings.length} warnings (${grouped.size} distinct):`);
    for (const [msg, srcs] of [...grouped].slice(0, 25)) {
      console.log(`  ${msg} — ${srcs.length > 3 ? `${srcs.length} screens` : srcs.join(", ")}`);
    }
  }
}

process.exitCode = failed.length ? 1 : 0;
