/**
 * Maintenance — GENERATED from project/Maintenance.dc.html by tools/dc2tsx.mjs.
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

class Maintenance extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    return{rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      t:{title:lang==="ar"?"النظام تحت الصيانة":"System Under Maintenance",desc:lang==="ar"?"نقوم حالياً بتحسين النظام. نعود قريباً.":"We're upgrading the system to serve you better. We'll be back shortly.",
        estReturn:lang==="ar"?"الوقت المتوقع":"Est. Return",minutes:lang==="ar"?"دقيقة":"min",contact:lang==="ar"?"للمساعدة:":"Need help?"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Maintenance-Mode" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "24px" }}>
        <div style={{ position: "absolute", inset: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", bottom: "-150px", left: "50%", transform: "translateX(-50%)", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.08),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "24px", textAlign: "center", maxWidth: "420px", animation: "fadeUp .3s ease" }}>
          <div style={{ position: "relative" }}>
            <div style={{ width: "100px", height: "100px", borderRadius: "50%", border: "3px dashed rgba(10,94,215,.2)", display: "flex", alignItems: "center", justifyContent: "center", animation: "spin 8s linear infinite" }}>
              <Icon name="Cog" size="44" style={{ color: "var(--salis-blue)", opacity: ".6" }} />
            </div>
            <div style={{ position: "absolute", top: "-4px", insetInlineEnd: "-4px", width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(10,94,215,.4)" }}>
              <Icon name="Wrench" size="14" />
            </div>
          </div>
          <div>
            <h1 style={{ margin: "0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "8px 0 0", fontSize: "14px", color: "var(--text-muted)", lineHeight: "1.5" }}>
              {V.t?.desc}
            </p>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
              <span style={{ color: "var(--text-muted)" }}>
                {V.t?.estReturn}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--salis-blue)" }}>
                {"~30 "}
                {V.t?.minutes}
              </span>
            </div>
            <div style={{ height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
              <div style={{ height: "100%", width: "65%", borderRadius: "2px", background: "var(--salis-gradient)", transition: "width 1s ease" }} />
            </div>
          </div>
          <p style={{ margin: "0", fontSize: "12px", color: "var(--text-faint)" }}>
            {V.t?.contact}
            {" "}
            <a href={"mailto:support@salisauto.com"} style={{ fontWeight: "600" }}>
              support@salisauto.com
            </a>
          </p>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Maintenance);
