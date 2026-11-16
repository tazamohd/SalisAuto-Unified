/**
 * Splash — GENERATED from project/Splash.dc.html by tools/dc2tsx.mjs.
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

class Splash extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));this._t=setTimeout(()=>{this.navigate("/welcome");},2200);}
  componentWillUnmount(){clearTimeout(this._t);}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",t:{loading:t("Loading...")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Splash" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
          <div style={{ position: "absolute", bottom: "0", left: "0", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "24px", animation: "fadeUp .4s ease" }}>
          <div style={{ position: "relative" }}>
            <div style={{ position: "absolute", inset: "-20px", background: "var(--salis-gradient)", borderRadius: "20px", filter: "blur(28px)", opacity: ".25", animation: "pulse 2s ease-in-out infinite" }} />
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ position: "relative", width: "180px", height: "auto" }} />
          </div>
          <div style={{ width: "160px", height: "4px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: "60%", background: "var(--salis-gradient-r)", borderRadius: "9999px" }} />
          </div>
          <p style={{ margin: "0", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
            {V.t?.loading}
          </p>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Splash);
