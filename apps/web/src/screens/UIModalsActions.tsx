/**
 * UIModalsActions — GENERATED from project/UI.Modals.Actions.dc.html by tools/dc2tsx.mjs.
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

class UIModalsActions extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const bulkActions=[
  {label:"Mark as Completed",icon:"CheckCircle",color:"var(--salis-blue)",hoverBg:"rgba(10,94,215,.06)"},
  {label:"Assign to Technician",icon:"UserPlus",color:"var(--text-body)",hoverBg:"rgba(10,94,215,.04)"},
  {label:"Export Selected",icon:"Download",color:"var(--text-body)",hoverBg:"rgba(10,94,215,.04)"},
  {label:"Archive",icon:"Archive",color:"var(--text-muted)",hoverBg:"rgba(100,116,139,.06)"},
  {label:"Delete Selected",icon:"Trash2",color:"var(--salis-orange)",hoverBg:"rgba(249,115,22,.06)"}
];
const extra={bulkActions,t:{title:"Action Modals"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Modals - Actions" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "24px", alignItems: "start" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px", textAlign: "center" }}>
                <span style={{ padding: "14px", borderRadius: "50%", background: "rgba(10,94,215,.08)", display: "flex" }}>
                  <Icon name="ThumbsUp" size="28" style={{ color: "#0A5ED7" }} />
                </span>
                <h3 style={{ margin: "0", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Approve Estimate?
                </h3>
                <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)" }}>
                  Approve estimate{" "}
                  <span dir="ltr" style={{ fontWeight: "600", color: "var(--text-heading)" }}>
                    EST-0231
                  </span>
                  {" "}for{" "}
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--salis-blue)" }}>
                    SAR 1,250
                  </span>
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "100%" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)", textAlign: "start" }}>
                    Notes (optional)
                  </label>
                  <textarea rows="2" placeholder="Add approval notes..." style={{ borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px", fontSize: "13px", color: "var(--text-primary)", outline: "none", resize: "none", fontFamily: "var(--font-ui)" }} />
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "center", gap: "10px" }}>
                <button style={{ height: "40px", padding: "0 20px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "40px", padding: "0 20px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600" }}>
                  Approve
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,179,255,.08)", color: "#0BB3FF", display: "flex" }}>
                  <Icon name="Share2" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Share Invoice
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Send via
                  </label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button style={{ flex: "1", height: "40px", border: "1px solid var(--salis-blue)", borderRadius: "8px", background: "rgba(10,94,215,.04)", color: "var(--salis-blue)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                      <Icon name="Mail" size="14" />
                      Email
                    </button>
                    <button style={{ flex: "1", height: "40px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                      <Icon name="MessageCircle" size="14" />
                      WhatsApp
                    </button>
                    <button style={{ flex: "1", height: "40px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                      <Icon name="Link" size="14" />
                      Link
                    </button>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Recipient Email
                  </label>
                  <input placeholder="customer@email.com" style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none" }} />
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end" }}>
                <button style={{ height: "36px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600" }}>
                  <Icon name="Send" size="14" style={{ verticalAlign: "-2px", marginInlineEnd: "4px" }} />
                  Send
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Upload Files
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px" }}>
                <div className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);background:rgba(10,94,215,.02)"))} style={{ border: "2px dashed var(--border-default)", borderRadius: "12px", padding: "32px", textAlign: "center", cursor: "pointer", transition: "all .15s" }}>
                  <Icon name="Upload" size="32" style={{ color: "var(--salis-blue)", marginBottom: "10px" }} />
                  <p style={{ margin: "0", fontSize: "14px", fontWeight: "500", color: "var(--text-heading)" }}>
                    Drop files here
                  </p>
                  <p style={{ margin: "4px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    or click to browse (PDF, JPG, PNG · max 10MB)
                  </p>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end" }}>
                <button style={{ height: "36px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600" }}>
                  Upload
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="CheckSquare" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Bulk Actions
                </h3>
                <span style={{ fontSize: "12px", fontWeight: "600", padding: "2px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                  5 selected
                </span>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "12px 20px", display: "flex", flexDirection: "column", gap: "4px" }}>
                {list(V.bulkActions).map((ba: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button className={cx(undefined, pseudo("hover", `background:${ba?.hoverBg ?? ""}`))} style={css(`width:100%;display:flex;align-items:center;gap:10px;padding:10px 12px;border:none;border-radius:8px;background:none;cursor:pointer;font-family:var(--font-action);font-size:13px;color:${ba?.color ?? ""};transition:background .15s`)}>
                      <Icon name={ba?.icon} size="16" />
                      {ba?.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIModalsActions);
