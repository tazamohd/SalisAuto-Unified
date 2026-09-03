/**
 * TwoFactorVerificationMobile — GENERATED from project/TwoFactorVerification.Mobile.dc.html by tools/dc2tsx.mjs.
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

class TwoFactorVerificationMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},codes:["","","","","",""]};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const digits=this.state.codes.map((v,i)=>({val:v,set:e=>{const c=[...this.state.codes];c[i]=e.target.value.slice(-1);this.setState({codes:c});}}));
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",digits,
      themeIcon:dark?"Sun":"Moon",langLabel:lang==="ar"?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=lang==="ar"?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      verify:()=>this.navigate("/dashboard"),
      t:{title:t("Two-Factor Verification"),desc:t("Enter the code from your authenticator app"),verify:t("Verify"),refreshHint:lang==="ar"?"يتم تحديث الرمز كل 30 ثانية":"Code refreshes every 30 seconds"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="2FA-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "340px", height: "340px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "2", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "8px", padding: "14px 16px" }}>
          <button onClick={V.toggleLang} aria-label="Toggle language" style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
            <Icon name="Globe" size="14" />
            <span>
              {V.langLabel}
            </span>
          </button>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", padding: "8px 16px 24px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "color-mix(in srgb,var(--surface-card) 92%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "14px", boxShadow: "var(--shadow-lg)", padding: "24px", textAlign: "center" }}>
            {" "}
            <span style={{ display: "inline-flex", padding: "14px", borderRadius: "50%", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", marginBottom: "14px" }}>
              <Icon name="ShieldCheck" size="26" />
            </span>
            {" "}
            <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "22px", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            {" "}
            <p style={{ margin: "8px 0 20px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.desc}
            </p>
            {" "}
            <div dir="ltr" style={{ display: "flex", gap: "8px", justifyContent: "center", marginBottom: "20px" }}>
              {list(V.digits).map((d: any, $index: number) => (
                <React.Fragment key={$index}>
                  <input value={d?.val ?? ""} onChange={d?.set} maxLength="1" className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ width: "44px", height: "52px", textAlign: "center", fontSize: "20px", fontWeight: "700", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", color: "var(--text-primary)", outline: "none" }} />
                </React.Fragment>
              ))}
            </div>
            {" "}
            <button onClick={V.verify} style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              {V.t?.verify}
            </button>
            {" "}
            <p style={{ margin: "14px 0 0", fontSize: "12px", color: "var(--text-faint)" }}>
              {V.t?.refreshHint}
            </p>
            {" "}
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(TwoFactorVerificationMobile);
