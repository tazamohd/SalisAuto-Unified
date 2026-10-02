// Editable PowerPoint layouts of the social templates (square, portrait, story, LinkedIn
// carousel). Native text boxes and shapes — import into PowerPoint, Keynote, Google Slides or
// Canva (Canva imports .pptx; fonts must exist in the Canva account). One post per slide.
import fs from "fs";
import path from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const PptxGenJS = require("pptxgenjs");
const P = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const T = P.tokens;
const PX = 100; // 100 px per inch: a 1080 px post becomes a 10.8 in slide
function deck(name, w, h, posts) {
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: "POST", width: w / PX, height: h / PX }); pptx.layout = "POST";
  pptx.title = `SALIS AUTO social layouts — ${name}`;
  for (const p of posts) {
    const ar = p.lang === "ar"; const s = pptx.addSlide();
    const dark = p.dark !== false;
    s.background = { color: dark ? T.navy : "FFFFFF" };
    const m = 84 / PX, W = w / PX, H = h / PX, top = (p.story ? 250 : 84) / PX;
    const X = (x, ww) => (ar ? W - x - ww : x);
    const base = { rtlMode: ar, lang: ar ? "ar-SA" : "en-US", align: ar ? "right" : "left", fontFace: ar ? "Noto Sans Arabic" : "Inter", valign: "top" };
    s.addImage({ path: dark ? P.logo_rev : P.logo, x: X(m, 1.9), y: top, w: 1.9, h: 1.33 });
    let y = top + 1.9;
    if (p.label) { s.addText(p.label, { ...base, x: X(m, W - 2 * m), y, w: W - 2 * m, h: 0.45, fontSize: 13, bold: true, color: T.orange }); y += 0.6; }
    if (p.kicker) { s.addText(p.kicker, { ...base, x: X(m, W - 2 * m), y, w: W - 2 * m, h: 0.45, fontSize: 15, bold: true, color: p.kickerColor || T.bright }); y += 0.6; }
    s.addText(p.head, { ...base, x: X(m, W - 2 * m), y, w: W - 2 * m, h: 2.4, fontFace: ar ? "Noto Sans Arabic" : "Montserrat", fontSize: p.headSize || 34, bold: true, color: dark ? "FFFFFF" : T.navy, fit: "shrink" });
    y += 2.5;
    if (p.body) s.addText(p.body, { ...base, x: X(m, W - 2 * m), y, w: W - 2 * m, h: 1.8, fontSize: 17, color: dark ? T.n300 : T.body, fit: "shrink" });
    s.addShape(pptx.ShapeType.line, { x: m, y: H - (p.story ? 250 : 84) / PX - 0.62, w: W - 2 * m, h: 0, line: { color: dark ? T.bright : T.border, width: 1.5 } });
    s.addText(p.web, { ...base, rtlMode: false, x: X(m, W - 2 * m), y: H - (p.story ? 250 : 84) / PX - 0.55, w: W - 2 * m, h: 0.45, fontSize: 15, bold: true, color: dark ? T.bright : T.blue, fontFace: "Inter" });
    if (p.notes) s.addNotes(p.notes);
  }
  return pptx.writeFile({ fileName: path.join(P.out, `social-layouts_${name}.pptx`) });
}
for (const [name, [w, h]] of Object.entries({ square: [1080, 1080], portrait: [1080, 1350], story: [1080, 1920] }))
  await deck(name, w, h, P.posts.map((p) => ({ ...p, story: name === "story" })));
await deck("carousel", 1080, 1350, P.carousel);
console.log("social pptx written");
