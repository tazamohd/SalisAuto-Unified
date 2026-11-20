/**
 * Error404Mobile — GENERATED from project/Error404.Mobile.dc.html by tools/dc2tsx.mjs.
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

class Error404Mobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null};
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??"en");const rtl=lang==="ar";
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",goBack:()=>history.back(),
      t:{title:rtl?"الصفحة غير موجودة":"Page Not Found",desc:rtl?"الصفحة التي تبحث عنها غير موجودة":"The page you're looking for doesn't exist.",home:rtl?"الرئيسية":"Home",back:rtl?"رجوع":"Back"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="404-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "24px" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "20px", textAlign: "center", animation: "fadeUp .3s ease" }}>
          <div style={{ animation: "float 4s ease-in-out infinite" }}>
            <span style={{ fontSize: "90px", fontFamily: "var(--font-display)", fontWeight: "900", lineHeight: "1", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              404
            </span>
          </div>
          <div>
            <h1 style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "8px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.desc}
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px", width: "100%" }}>
            <a href={"/dashboard"} style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "50px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Home" size="16" />
              {V.t?.home}
            </a>
            <button onClick={V.goBack} style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "50px", borderRadius: "8px", border: "1.5px solid var(--border-strong)", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", cursor: "pointer" }}>
              <Icon name="ArrowLeft" size="16" />
              {V.t?.back}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Error404Mobile);
