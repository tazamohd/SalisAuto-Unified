/**
 * UIImportCenter — GENERATED from project/UI.ImportCenter.dc.html by tools/dc2tsx.mjs.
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

class UIImportCenter extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const importTypes=[
  {name:"Customers",desc:"Import customer records",icon:"Users",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7")},
  {name:"Vehicles",desc:"Import vehicle data",icon:"Car",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF")},
  {name:"Inventory",desc:"Import parts catalog",icon:"Package",iconStyle:ic("rgba(249,115,22,.1)","#F97316")},
  {name:"Contacts",desc:"Import from CRM",icon:"BookOpen",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B")}
];const extra={importTypes,t:{title:"Import Center"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Import Center" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ maxWidth: "640px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <div className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);background:rgba(10,94,215,.02)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "32px", border: "2px dashed var(--border-default)", textAlign: "center", cursor: "pointer", transition: "all .2s ease" }}>
              <span style={{ padding: "16px", borderRadius: "50%", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "inline-flex", marginBottom: "16px" }}>
                <Icon name="Upload" size="32" />
              </span>
              <h3 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                Drop files here or click to upload
              </h3>
              <p style={{ margin: "0", fontSize: "13px", color: "var(--text-muted)" }}>
                Supports CSV, Excel (.xlsx), and JSON files
              </p>
              <p style={{ margin: "8px 0 0", fontSize: "12px", color: "var(--text-faint)" }}>
                Max file size: 10MB
              </p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "12px" }}>
              {list(V.importTypes).map((it: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3)"))} style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", cursor: "pointer", display: "flex", alignItems: "center", gap: "12px", transition: "all .15s" }}>
                    <span style={css(it?.iconStyle)}>
                      <Icon name={it?.icon} size="16" />
                    </span>
                    <div>
                      <h4 style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {it?.name}
                      </h4>
                      <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {it?.desc}
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIImportCenter);
