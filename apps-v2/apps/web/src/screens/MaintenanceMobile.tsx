/**
 * MaintenanceMobile — GENERATED from project/Maintenance.Mobile.dc.html by tools/dc2tsx.mjs.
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


type Props = { theme?: any; lang?: any; [key: string]: any } & ScreenRuntime;

class MaintenanceMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null};
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??"en");const rtl=lang==="ar";
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      t:{title:rtl?"النظام تحت الصيانة":"Under Maintenance",desc:rtl?"نقوم بتحسين النظام. نعود قريباً.":"We're upgrading. Back shortly.",est:rtl?"الوقت المتوقع":"Est. Return"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Maintenance-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "24px" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "20px", textAlign: "center", animation: "fadeUp .3s ease", maxWidth: "320px" }}>
          <div style={{ position: "relative" }}>
            <div style={{ width: "80px", height: "80px", borderRadius: "50%", border: "3px dashed rgba(10,94,215,.2)", display: "flex", alignItems: "center", justifyContent: "center", animation: "spin 8s linear infinite" }}>
              <Icon name="Cog" size="36" style={{ color: "var(--salis-blue)", opacity: ".6" }} />
            </div>
            <div style={{ position: "absolute", top: "-4px", insetInlineEnd: "-4px", width: "24px", height: "24px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(10,94,215,.4)" }}>
              <Icon name="Wrench" size="12" />
            </div>
          </div>
          <div>
            <h1 style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "8px 0 0", fontSize: "13px", color: "var(--text-muted)", lineHeight: "1.5" }}>
              {V.t?.desc}
            </p>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
              <span style={{ color: "var(--text-muted)" }}>
                {V.t?.est}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--salis-blue)" }}>
                ~30 min
              </span>
            </div>
            <div style={{ height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
              <div style={{ height: "100%", width: "65%", borderRadius: "2px", background: "var(--salis-gradient)" }} />
            </div>
          </div>
          <p style={{ margin: "0", fontSize: "11px", color: "var(--text-faint)" }}>
            support@salisauto.com
          </p>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(MaintenanceMobile);
