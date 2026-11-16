/**
 * UIModalsCapture — GENERATED from project/UI.Modals.Capture.dc.html by tools/dc2tsx.mjs.
 *
 * Do not edit. Change the design file and re-run `npm run screens:generate`.
 */
/* eslint-disable */
// @ts-nocheck — the logic block is carried across from the prototype's
// untyped JS (implicit any params, loosely-shaped state). ts-nocheck silences
// those *semantic* errors while still reporting *syntax* errors, which is what
// catches transpiler bugs. Hand-written app code under src/app is fully typed.
import React from "react";
import { DCLogic, Icon, css, cx, list, mergeStyle, pseudo, vals } from "@/dc/runtime";
import { withScreenRuntime, type ScreenRuntime } from "@/dc/withScreenRuntime";


type Props = { [key: string]: any } & ScreenRuntime;

class UIModalsCapture extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const cs="position:absolute;width:26px;height:26px;border-color:var(--salis-blue);";
const corners=[{style:cs+"top:16px;left:16px;border-top:3px solid;border-left:3px solid;border-radius:6px 0 0 0"},{style:cs+"top:16px;right:16px;border-top:3px solid;border-right:3px solid;border-radius:0 6px 0 0"},{style:cs+"bottom:16px;left:16px;border-bottom:3px solid;border-left:3px solid;border-radius:0 0 0 6px"},{style:cs+"bottom:16px;right:16px;border-bottom:3px solid;border-right:3px solid;border-radius:0 0 6px 0"}];
const printLines=[{h:6,w:62},{h:5,w:44},{h:5,w:80},{h:5,w:72},{h:5,w:56},{h:5,w:68}].map(l=>({h:String(l.h),w:String(l.w)}));
const thumbs=[{bg:"linear-gradient(135deg,rgba(10,94,215,.1),rgba(11,179,255,.06))",fg:"#0A5ED7"},{bg:"linear-gradient(135deg,rgba(249,115,22,.1),rgba(10,94,215,.05))",fg:"#F97316"},{bg:"linear-gradient(135deg,rgba(11,31,59,.1),rgba(10,94,215,.05))",fg:"#0B1F3B"}];
const extra={corners,printLines,thumbs,t:{title:"Capture & Print Modals"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Modals - Capture" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "28px", height: "28px", objectFit: "contain" }} />
            <span style={{ fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
              SALIS AUTO
            </span>
          </div>
          <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            ·
          </span>
          <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-body)" }}>
            {V.t?.title}
          </span>
          <div style={{ flex: "1" }} />
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
          <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "24px", alignItems: "start" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "#0A5ED7", display: "flex" }}>
                  <Icon name="Camera" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Capture Photo
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ aspectRatio: "4/3", borderRadius: "12px", background: "linear-gradient(135deg,rgba(11,31,59,.12),rgba(10,94,215,.06))", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
                  <Icon name="Camera" size="40" style={{ color: "var(--salis-blue)", opacity: ".35" }} />
                  <div style={{ position: "absolute", inset: "16px", border: "2px solid rgba(10,94,215,.35)", borderRadius: "8px", pointerEvents: "none" }} />
                  <span style={{ position: "absolute", top: "12px", insetInlineStart: "12px", padding: "2px 8px", borderRadius: "9999px", background: "rgba(249,115,22,.9)", color: "#fff", fontSize: "10px", fontWeight: "600" }}>
                    LIVE
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", justifyContent: "center" }}>
                  <button style={{ width: "40px", height: "40px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)" }}>
                    <Icon name="Image" size="17" />
                  </button>
                  <button style={{ width: "56px", height: "56px", borderRadius: "50%", border: "3px solid var(--salis-blue)", background: "var(--salis-gradient)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 16px rgba(10,94,215,.3)" }}>
                    <Icon name="Camera" size="22" style={{ color: "#fff" }} />
                  </button>
                  <button style={{ width: "40px", height: "40px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)" }}>
                    <Icon name="SwitchCamera" size="17" />
                  </button>
                </div>
                <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)", textAlign: "center" }}>
                  Attach to JC-A3F8B2C1 · Toyota Camry 2022
                </p>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,179,255,.08)", color: "#0BB3FF", display: "flex" }}>
                  <Icon name="ScanBarcode" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Scan Barcode
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ aspectRatio: "4/3", borderRadius: "12px", background: "linear-gradient(135deg,rgba(11,179,255,.1),rgba(10,94,215,.05))", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
                  <svg viewBox="0 0 160 60" style={{ width: "62%", opacity: ".5" }}>
                    <g fill="#0B1F3B">
                      <rect x="4" y="6" width="3" height="48" />
                      <rect x="11" y="6" width="2" height="48" />
                      <rect x="17" y="6" width="5" height="48" />
                      <rect x="26" y="6" width="2" height="48" />
                      <rect x="32" y="6" width="4" height="48" />
                      <rect x="40" y="6" width="2" height="48" />
                      <rect x="46" y="6" width="6" height="48" />
                      <rect x="56" y="6" width="2" height="48" />
                      <rect x="62" y="6" width="3" height="48" />
                      <rect x="69" y="6" width="5" height="48" />
                      <rect x="78" y="6" width="2" height="48" />
                      <rect x="84" y="6" width="4" height="48" />
                      <rect x="92" y="6" width="3" height="48" />
                      <rect x="99" y="6" width="2" height="48" />
                      <rect x="105" y="6" width="6" height="48" />
                      <rect x="115" y="6" width="2" height="48" />
                      <rect x="121" y="6" width="4" height="48" />
                      <rect x="129" y="6" width="3" height="48" />
                      <rect x="136" y="6" width="2" height="48" />
                      <rect x="142" y="6" width="5" height="48" />
                      <rect x="151" y="6" width="3" height="48" />
                    </g>
                  </svg>
                  <div style={{ position: "absolute", left: "12%", right: "12%", height: "2px", background: "var(--salis-orange)", boxShadow: "0 0 10px rgba(249,115,22,.7)" }} />
                </div>
                <div style={{ padding: "11px 12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                    Last scan
                  </p>
                  <p dir="ltr" style={{ margin: "2px 0 0", fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "600", color: "var(--salis-blue)" }}>
                    OF-TY-001
                  </p>
                  <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-body)" }}>
                    Oil Filter (Toyota) · 124 in stock
                  </p>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Add to Job
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,31,59,.08)", color: "#0B1F3B", display: "flex" }}>
                  <Icon name="QrCode" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Scan QR Code
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ aspectRatio: "1", borderRadius: "12px", background: "linear-gradient(135deg,rgba(11,31,59,.08),rgba(10,94,215,.05))", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
                  <Icon name="QrCode" size="72" style={{ color: "var(--text-heading)", opacity: ".28" }} />
                  {list(V.corners).map((c: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <span style={css(c?.style)} />
                    </React.Fragment>
                  ))}
                </div>
                <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)", textAlign: "center" }}>
                  Point at the vehicle QR tag or a ZATCA invoice code
                </p>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(249,115,22,.08)", color: "#F97316", display: "flex" }}>
                  <Icon name="PenTool" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Customer Signature
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ height: "170px", borderRadius: "12px", background: "var(--surface-inset)", border: "1.5px dashed var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
                  <svg viewBox="0 0 320 120" style={{ width: "88%", height: "auto" }}>
                    <path d="M24,84 C48,44 62,96 84,66 C104,38 118,92 140,70 C158,52 168,88 188,68 C206,50 220,84 244,58 C262,38 280,66 298,52" fill="none" stroke="#0B1F3B" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
                  </svg>
                  <span style={{ position: "absolute", bottom: "12px", left: "24px", right: "24px", borderTop: "1px solid var(--border-default)" }} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button style={{ flex: "1", height: "36px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                    Clear
                  </button>
                  <span style={{ flex: "2", fontSize: "11px", color: "var(--text-muted)", textAlign: "center" }}>
                    Ahmed Al-Rashid · Jul 24, 2026
                  </span>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Accept Signature
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "#0A5ED7", display: "flex" }}>
                  <Icon name="Printer" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Print Preview
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ aspectRatio: "1/1.3", borderRadius: "8px", background: "#fff", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-lg)", padding: "16px", display: "flex", flexDirection: "column", gap: "8px", overflow: "hidden" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <div style={{ width: "18px", height: "18px", borderRadius: "5px", background: "linear-gradient(135deg,#0A5ED7,#0BB3FF)" }} />
                    <span style={{ fontSize: "9px", fontWeight: "800", color: "#0B1F3B" }}>
                      SALIS AUTO
                    </span>
                    <span style={{ flex: "1" }} />
                    <span style={{ fontFamily: "monospace", fontSize: "7px", color: "#64748B" }}>
                      <span dir="ltr">
                        INV-2026-0142
                      </span>
                    </span>
                  </div>
                  <div style={{ height: "1px", background: "#E2E8F0" }} />
                  {list(V.printLines).map((pl: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={css(`height:${pl?.h ?? ""}px;width:${pl?.w ?? ""}%;background:#E2E8F0;border-radius:2px`)} />
                    </React.Fragment>
                  ))}
                  <div style={{ flex: "1" }} />
                  <div style={{ height: "1px", background: "#E2E8F0" }} />
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "8px", color: "#64748B" }}>
                      Total incl. VAT
                    </span>
                    <span style={{ fontFamily: "monospace", fontSize: "9px", fontWeight: "700", color: "#0B1F3B" }}>
                      SAR 1,840.00
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <div style={{ flex: "1", height: "34px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", padding: "0 10px", fontSize: "12px", color: "var(--text-body)" }}>
                    A4 · Portrait
                  </div>
                  <div style={{ flex: "1", height: "34px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", padding: "0 10px", fontSize: "12px", color: "var(--text-body)" }}>
                    1 copy
                  </div>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Print
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,179,255,.08)", color: "#0BB3FF", display: "flex" }}>
                  <Icon name="Upload" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Upload Image
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);background:rgba(10,94,215,.02)"))} style={{ border: "2px dashed var(--border-default)", borderRadius: "12px", padding: "26px", textAlign: "center", cursor: "pointer", transition: "all .15s" }}>
                  <Icon name="ImagePlus" size="30" style={{ color: "var(--salis-blue)", marginBottom: "8px" }} />
                  <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                    Drop images here
                  </p>
                  <p style={{ margin: "3px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                    JPG, PNG, HEIC · max 10MB each
                  </p>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  {list(V.thumbs).map((th: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={css(`flex:1;aspect-ratio:1;border-radius:8px;background:${th?.bg ?? ""};border:1px solid var(--border-default);display:flex;align-items:center;justify-content:center;position:relative`)}>
                        <Icon name="Image" size="18" style={css(`color:${th?.fg ?? ""};opacity:.4`)} />
                        <button style={{ position: "absolute", top: "3px", insetInlineEnd: "3px", width: "16px", height: "16px", borderRadius: "50%", border: "none", background: "rgba(11,31,59,.7)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <Icon name="X" size="9" />
                        </button>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Upload 3 Images
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIModalsCapture);
