/**
 * TermsConditionsMobile — GENERATED from project/TermsConditions.Mobile.dc.html by tools/dc2tsx.mjs.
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

class TermsConditionsMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},agreed:false};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const agreed=this.state.agreed;
    const paragraphs=Array.from({length:6},(_,i)=>t("Terms & Conditions")+" — section "+(i+1)+". "+t("Integrated automotive workshop management system")+".");
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",paragraphs,agreed,
      themeIcon:dark?"Sun":"Moon",langLabel:lang==="ar"?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=lang==="ar"?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      toggleAgree:()=>this.setState({agreed:!agreed}),
      cbStyle:"width:18px;height:18px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"+(agreed?"background:var(--salis-gradient);border:none;color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
      ctaStyle:"display:flex;align-items:center;justify-content:center;height:50px;border-radius:8px;font-family:var(--font-action);font-weight:600;font-size:15px;text-decoration:none;white-space:nowrap;"+(agreed?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.25)":"background:var(--surface-inset);color:var(--text-muted);pointer-events:none"),
      t:{title:t("Terms & Conditions"),iAgree:t("I have read and agree to the")+" "+t("Terms & Conditions"),continue:t("Continue")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Terms-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
        <div style={{ flex: "1", display: "flex", flexDirection: "column", padding: "0 16px 16px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease", minHeight: "0" }}>
          <div style={{ flex: "1", display: "flex", flexDirection: "column", background: "color-mix(in srgb,var(--surface-card) 92%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "14px", boxShadow: "var(--shadow-lg)", minHeight: "0" }}>
            <div style={{ padding: "16px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px", flexShrink: "0" }}>
              <span style={{ padding: "8px", borderRadius: "10px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="FileText" size="18" />
              </span>
              <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "18px", color: "var(--text-heading)" }}>
                {V.t?.title}
              </h2>
            </div>
            <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px", color: "var(--text-body)", fontSize: "14px", lineHeight: "1.7", WebkitOverflowScrolling: "touch" }}>
              {list(V.paragraphs).map((p: any, $index: number) => (
                <React.Fragment key={$index}>
                  <p style={{ margin: "0" }}>
                    {p}
                  </p>
                </React.Fragment>
              ))}
            </div>
            <div style={{ padding: "14px 16px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "12px", flexShrink: "0" }}>
              <button onClick={V.toggleAgree} style={{ display: "flex", alignItems: "center", gap: "8px", border: "none", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-body)", padding: "0" }}>
                <span style={css(V.cbStyle)}>
                  {V.agreed ? (
                    <>
                      <Icon name="Check" size="12" strokeWidth={"3"} />
                    </>
                  ) : null}
                </span>
                <span>
                  {V.t?.iAgree}
                </span>
              </button>
              <a href={"/onboarding"} style={css(V.ctaStyle)}>
                {V.t?.continue}
              </a>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(TermsConditionsMobile);
