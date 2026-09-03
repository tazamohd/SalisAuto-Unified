/**
 * UIModalsLifecycle — GENERATED from project/UI.Modals.Lifecycle.dc.html by tools/dc2tsx.mjs.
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

class UIModalsLifecycle extends DCLogic<Props, any> {
state={dark:null,branch:null,merge:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const bStyle=on=>"display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;border-radius:10px;cursor:pointer;transition:all .15s;background:"+(on?"rgba(10,94,215,.05)":"var(--surface-inset)")+";border:1.5px solid "+(on?"var(--salis-blue)":"var(--border-default)");
const pickB=this.state.branch??1;
const bRaw=[["Riyadh North","Al-Nakheel · 2 bays free"],["Jeddah Branch","Al-Safa · 1 bay free"],["Dammam Branch","Al-Faisaliah · 3 bays free"]];
const branches=bRaw.map((b,i)=>({name:b[0],detail:b[1],style:bStyle(pickB===i)}));
const pickM=this.state.merge??0;
const mStyle=on=>"display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:10px;cursor:pointer;transition:all .15s;background:"+(on?"rgba(10,94,215,.05)":"var(--surface-inset)")+";border:1.5px solid "+(on?"var(--salis-blue)":"var(--border-default)");
const primary=pill("rgba(10,94,215,.12)","#0A5ED7");const dup=pill("rgba(100,116,139,.1)","#64748B");
const mergeRecords=[
 {name:"Ahmed Al-Rashid",initial:"A",detail:"+966 55 210 4471 · 3 vehicles · 12 invoices",tag:"Primary",badge:primary,style:mStyle(pickM===0)},
 {name:"Ahmed AlRashid",initial:"A",detail:"+966 55 210 4471 · 0 vehicles · 1 invoice",tag:"Duplicate",badge:dup,style:mStyle(pickM===1)}
];
const extra={branches,mergeRecords,t:{title:"Lifecycle Modals"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Modals - Lifecycle" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                  <Icon name="ArrowRightLeft" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Transfer Job Card
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ padding: "12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                    Currently at
                  </p>
                  <p style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                    Riyadh Main · Bay 3
                  </p>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                  <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Transfer to
                  </label>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {list(V.branches).map((b: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <button style={css(b?.style)}>
                          <Icon name="MapPin" size="14" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
                          <div style={{ flex: "1", minWidth: "0", textAlign: "start" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                              {b?.name}
                            </p>
                            <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {b?.detail}
                            </p>
                          </div>
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Transfer
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,179,255,.08)", color: "#0BB3FF", display: "flex" }}>
                  <Icon name="Merge" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Merge Customers
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "330px", lineHeight: "1.6" }}>
                  Two records look like the same customer. Choose which one to keep as the primary.
                </p>
                {list(V.mergeRecords).map((m: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(m?.style)}>
                      <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                        {m?.initial}
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {m?.name}
                        </p>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {m?.detail}
                        </p>
                      </div>
                      <span style={css(m?.badge)}>
                        {m?.tag}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
                <div style={{ padding: "10px 12px", borderRadius: "8px", background: "rgba(249,115,22,.06)", border: "1px solid rgba(249,115,22,.2)", display: "flex", gap: "8px" }}>
                  <Icon name="AlertTriangle" size="14" style={{ color: "#F97316", flexShrink: "0" }} />
                  <span style={{ fontSize: "11px", color: "#F97316" }}>
                    3 vehicles and 12 invoices will move to the primary record.
                  </span>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Merge Records
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "#0A5ED7", display: "flex" }}>
                  <Icon name="ArchiveRestore" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Restore from Archive
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "330px", lineHeight: "1.6" }}>
                  Restore this archived record and return it to the active list.
                </p>
                <div style={{ padding: "12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ padding: "7px", borderRadius: "8px", background: "rgba(100,116,139,.1)", color: "#64748B", display: "flex" }}>
                    <Icon name="Archive" size="14" />
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                      <span dir="ltr">
                        JC-2025-0884
                      </span>
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      Archived Dec 18, 2025 · Omar Al-Ghamdi
                    </p>
                  </div>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Restore
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "28px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "13px", textAlign: "center" }}>
                <span style={{ padding: "14px", borderRadius: "50%", background: "rgba(249,115,22,.1)", display: "flex" }}>
                  <Icon name="Power" size="28" style={{ color: "#F97316" }} />
                </span>
                <h3 style={{ margin: "0", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Deactivate User?
                </h3>
                <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "330px", lineHeight: "1.6" }}>
                  Faisal Al-Harbi will lose access immediately. Their job history and assignments are kept.
                </p>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-orange)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Deactivate
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "28px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "13px", textAlign: "center" }}>
                <span style={{ padding: "14px", borderRadius: "50%", background: "rgba(10,94,215,.08)", display: "flex" }}>
                  <Icon name="PowerOff" size="28" style={{ color: "#0A5ED7" }} />
                </span>
                <h3 style={{ margin: "0", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Activate User?
                </h3>
                <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "330px", lineHeight: "1.6" }}>
                  Majed Al-Shehri will regain access with the Technician role and receive an email invite.
                </p>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Activate
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,31,59,.08)", color: "#0B1F3B", display: "flex" }}>
                  <Icon name="Lock" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Lock Record
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "330px", lineHeight: "1.6" }}>
                  Locking prevents further edits. Only managers and above can unlock it again.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                  <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Reason
                  </label>
                  <textarea rows="3" placeholder="Why is this record being locked?" style={{ borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px", fontSize: "13px", color: "var(--text-primary)", outline: "none", resize: "none", fontFamily: "var(--font-ui)" }} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input type="checkbox" style={{ accentColor: "#0A5ED7", width: "15px", height: "15px" }} />
                  <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                    Notify the assigned technician
                  </span>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Lock Record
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

export default withScreenRuntime(UIModalsLifecycle);
