/**
 * UIExportCenter — GENERATED from project/UI.ExportCenter.dc.html by tools/dc2tsx.mjs.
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

class UIExportCenter extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const exportTypes=[
  {name:"Job Cards",desc:"Export all job card records",icon:"ClipboardList",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7"),formats:["CSV","PDF","Excel"]},
  {name:"Invoices",desc:"Export invoice history",icon:"Receipt",iconStyle:ic("rgba(249,115,22,.1)","#F97316"),formats:["PDF","CSV"]},
  {name:"Customers",desc:"Export customer database",icon:"Users",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF"),formats:["CSV","Excel"]},
  {name:"Inventory",desc:"Export parts inventory",icon:"Package",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B"),formats:["CSV","Excel"]},
  {name:"Financial",desc:"Export accounting data",icon:"DollarSign",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7"),formats:["PDF","Excel"]},
  {name:"Reports",desc:"Export generated reports",icon:"BarChart3",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF"),formats:["PDF"]}
];const extra={exportTypes,t:{title:"Export Center"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Export Center" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px" }}>
              {list(V.exportTypes).map((et: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "18px", border: "1px solid var(--border-default)", cursor: "pointer", transition: "all .2s ease", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <span style={css(et?.iconStyle)}>
                      <Icon name={et?.icon} size="18" />
                    </span>
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                      {et?.name}
                    </h3>
                    <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                      {et?.desc}
                    </p>
                    <div style={{ display: "flex", gap: "6px", marginTop: "4px" }}>
                      {list(et?.formats).map((fmt: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <span style={{ padding: "2px 8px", borderRadius: "4px", fontSize: "10px", fontWeight: "600", fontFamily: "var(--font-mono)", background: "var(--surface-inset)", border: "1px solid var(--border-default)", color: "var(--text-muted)" }}>
                            {fmt}
                          </span>
                        </React.Fragment>
                      ))}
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

export default withScreenRuntime(UIExportCenter);
