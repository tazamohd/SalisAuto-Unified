/**
 * UIModalsCRUD — GENERATED from project/UI.Modals.CRUD.dc.html by tools/dc2tsx.mjs.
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

class UIModalsCRUD extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const technicians=[{name:"Yousef Al-Otaibi",initial:"Y",specialty:"Engine & Diagnostics",load:"3 jobs"},{name:"Bandar Al-Qahtani",initial:"B",specialty:"Body & Paint",load:"2 jobs"},{name:"Faisal Al-Harbi",initial:"F",specialty:"Electrical",load:"4 jobs"},{name:"Nasser Al-Dosari",initial:"N",specialty:"Tires & Suspension",load:"1 job"}];
const extra={technicians,t:{title:"CRUD Modals"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Modals - CRUD" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="Plus" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Add New Customer
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Full Name
                  </label>
                  <input placeholder="Enter customer name" style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Phone
                  </label>
                  <input placeholder="+966 5X XXX XXXX" dir="ltr" style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "14px", color: "var(--text-primary)", outline: "none" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Email
                  </label>
                  <input placeholder="email@example.com" style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none" }} />
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "36px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "36px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  Add Customer
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px", textAlign: "center" }}>
                <span style={{ padding: "14px", borderRadius: "50%", background: "rgba(249,115,22,.1)", display: "flex" }}>
                  <Icon name="Trash2" size="28" style={{ color: "#F97316" }} />
                </span>
                <h3 style={{ margin: "0", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Delete Job Card?
                </h3>
                <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "320px" }}>
                  This action cannot be undone. Job card{" "}
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-heading)" }}>
                    JC-A3F8B2C1
                  </span>
                  {" "}will be permanently removed.
                </p>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "center", gap: "10px" }}>
                <button style={{ height: "40px", padding: "0 20px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "40px", padding: "0 20px", border: "none", borderRadius: "8px", background: "var(--salis-orange)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600" }}>
                  Delete
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px", textAlign: "center" }}>
                <span style={{ padding: "14px", borderRadius: "50%", background: "rgba(10,94,215,.08)", display: "flex" }}>
                  <Icon name="Save" size="28" style={{ color: "#0A5ED7" }} />
                </span>
                <h3 style={{ margin: "0", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Save as Draft?
                </h3>
                <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "320px" }}>
                  Your changes will be saved as a draft. You can continue editing later.
                </p>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "center", gap: "10px" }}>
                <button style={{ height: "40px", padding: "0 20px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Discard
                </button>
                <button style={{ height: "40px", padding: "0 20px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600" }}>
                  Save Draft
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,179,255,.08)", color: "#0BB3FF", display: "flex" }}>
                  <Icon name="UserPlus" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Assign Technician
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.technicians).map((tech: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);background:rgba(10,94,215,.02)"))} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "10px", border: "1px solid var(--border-default)", cursor: "pointer", transition: "all .15s" }}>
                      <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700" }}>
                        {tech?.initial}
                      </span>
                      <div style={{ flex: "1" }}>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {tech?.name}
                        </p>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {tech?.specialty}
                        </p>
                      </div>
                      <span style={{ fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                        {tech?.load}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end" }}>
                <button style={{ height: "36px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600" }}>
                  Assign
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

export default withScreenRuntime(UIModalsCRUD);
