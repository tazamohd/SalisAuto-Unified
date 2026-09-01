/**
 * UIAdvancedFilters — GENERATED from project/UI.AdvancedFilters.dc.html by tools/dc2tsx.mjs.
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

class UIAdvancedFilters extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const filterRows=[{field:"Status",op:"equals",value:"In Progress"},{field:"Priority",op:"is not",value:"Low"},{field:"Assigned To",op:"contains",value:"Yousef"}];const extra={filterRows,t:{title:"Advanced Filters"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Advanced Filters" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
        <div style={{ padding: "24px", animation: "fadeUp .3s ease" }}>
          <div style={{ maxWidth: "720px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                <span style={{ padding: "8px", borderRadius: "10px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="SlidersHorizontal" size="18" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Filter Builder
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ height: "28px", padding: "0 10px", border: "none", borderRadius: "6px", background: "none", color: "var(--salis-blue)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                  Reset All
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {list(V.filterRows).map((fr: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", background: "var(--surface-inset)", borderRadius: "10px", border: "1px solid var(--border-default)" }}>
                      <select style={{ height: "32px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 8px", fontSize: "12px", color: "var(--text-primary)", outline: "none" }}>
                        <option>
                          {fr?.field}
                        </option>
                      </select>
                      <select style={{ height: "32px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 8px", fontSize: "12px", color: "var(--text-primary)", outline: "none" }}>
                        <option>
                          {fr?.op}
                        </option>
                      </select>
                      <input value={fr?.value ?? ""} readOnly style={{ flex: "1", height: "32px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 8px", fontSize: "12px", color: "var(--text-primary)", outline: "none" }} />
                      <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "rgba(249,115,22,.08)", color: "var(--salis-orange)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Icon name="X" size="13" />
                      </button>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
                <button style={{ display: "flex", alignItems: "center", gap: "6px", height: "32px", padding: "0 12px", border: "1px dashed var(--border-default)", borderRadius: "6px", background: "none", cursor: "pointer", fontSize: "12px", color: "var(--salis-blue)" }}>
                  <Icon name="Plus" size="13" />
                  Add Filter
                </button>
                <span style={{ flex: "1" }} />
                <button style={{ height: "32px", padding: "0 14px", border: "none", borderRadius: "6px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                  Apply Filters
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

export default withScreenRuntime(UIAdvancedFilters);
