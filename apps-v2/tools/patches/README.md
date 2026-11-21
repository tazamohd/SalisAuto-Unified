# Screen patches

`tools/dc2tsx.mjs` copies each prototype's logic block across verbatim. That is
what keeps 306 screens faithful and cheap to regenerate — but a handful of
screens fake a backend that now exists, and those need real behaviour.

A patch is a module named `<ComponentName>.mjs` exporting `edits`, an array of
`{ name, find, replace }`. Each `find` **must** match exactly once; a patch that
no longer applies fails the build loudly rather than silently leaving the
prototype's stubbed behaviour in a production app.

Patches apply to the logic block only (the `class Component extends DCLogic`
body), after the standard rewrites — the data import, link rewriting and
`location.href` → `this.navigate`.

Keep them small and few. If a screen needs substantial new behaviour, that is a
sign it should be hand-written instead, and removed from the generated set.
