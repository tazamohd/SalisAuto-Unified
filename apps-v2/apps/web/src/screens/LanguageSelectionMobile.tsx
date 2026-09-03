/**
 * LanguageSelectionMobile — GENERATED from project/LanguageSelection.Mobile.dc.html by tools/dc2tsx.mjs.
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

class LanguageSelectionMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,notif:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const notif=this.state.notif??((localStorage.getItem("salis-notif")??"on")==="on");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const rtl=lang==="ar";
    const cardBase="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;padding:16px 12px;border-radius:12px;cursor:pointer;font-family:var(--font-action);transition-property:all;transition-duration:.15s;transition-timing-function:ease;border-style:solid;border-width:1px;";
    const on="border-color:var(--salis-blue);background-color:"+(dark?"#10233D":"#EFF4FD")+";color:var(--salis-blue)";
    const off="border-color:var(--border-default);background-color:var(--surface-card);color:var(--text-body)";
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      pickEn:()=>{localStorage.setItem("salis-lang","en");this.setState({lang:"en"});},
      pickAr:()=>{localStorage.setItem("salis-lang","ar");this.setState({lang:"ar"});},
      toggleNotif:()=>{const n=!notif;localStorage.setItem("salis-notif",n?"on":"off");this.setState({notif:n});},
      enStyle:cardBase+(lang==="en"?on:off),
      arStyle:cardBase+(lang==="ar"?on:off),
      notifBtnStyle:"display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:11px 12px;border-radius:10px;cursor:pointer;font-family:var(--font-action);font-size:13px;font-weight:600;background-color:"+(notif?(dark?"#10233D":"#EFF4FD"):"var(--surface-inset)")+";border-style:solid;border-width:1px;border-color:"+(notif?"var(--salis-blue)":"var(--border-default)")+";color:"+(notif?"var(--salis-blue)":"var(--text-body)")+";transition-property:all;transition-duration:.15s;transition-timing-function:ease",
      notifDotStyle:"width:8px;height:8px;border-radius:50%;background-color:"+(notif?"var(--salis-blue)":"#94A3B8")+";flex-shrink:0",
      switchStyle:"position:relative;flex-shrink:0;width:38px;height:22px;border-radius:9999px;background-color:"+(notif?"var(--salis-blue)":"#CBD5E1")+";transition-property:background-color;transition-duration:.15s",
      switchKnobStyle:"position:absolute;top:2px;"+(rtl?(notif?"right:2px":"right:18px"):(notif?"left:18px":"left:2px"))+";width:18px;height:18px;border-radius:50%;background-color:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition-property:left,right;transition-duration:.15s",
      t:{choose:t("Choose your language"),english:t("English"),arabic:t("Arabic"),continue:t("Continue"),
         stay:t("Stay in the loop"),stayDesc:t("Turn on notifications to receive news, appointment reminders and job updates."),
         enable:t("Enable notifications"),later:t("You can change this later in Settings.")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Language-Selection" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "flex-start", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "24px 16px 24px" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "-200px", insetInlineEnd: "-200px", width: "500px", height: "500px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "18px", width: "100%", maxWidth: "400px", animation: "fadeUp .3s ease" }}>
          <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "96px", height: "auto", marginTop: "12px" }} />
          <h1 style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", textAlign: "center" }}>
            {V.t?.choose}
          </h1>
          <div style={{ display: "flex", gap: "12px", width: "100%" }}>
            <button onClick={V.pickEn} style={css(V.enStyle)}>
              <span style={{ fontSize: "22px" }}>
                🇬🇧
              </span>
              <span style={{ fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px" }}>
                {V.t?.english}
              </span>
            </button>
            <button onClick={V.pickAr} style={css(V.arStyle)}>
              <span style={{ fontSize: "22px" }}>
                🇸🇦
              </span>
              <span style={{ fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px" }}>
                {V.t?.arabic}
              </span>
            </button>
          </div>
          <div style={{ width: "100%", padding: "14px", borderRadius: "12px", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "11px" }}>
              <span style={{ flexShrink: "0", width: "36px", height: "36px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 10px rgba(10,94,215,.25)" }}>
                <Icon name="Bell" size="17" />
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "700", color: "var(--text-heading)", fontFamily: "var(--font-action)" }}>
                  {V.t?.stay}
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "11.5px", lineHeight: "1.4", color: "var(--text-muted)", textWrap: "pretty" }}>
                  {V.t?.stayDesc}
                </p>
              </div>
            </div>
            <button onClick={V.toggleNotif} style={css(V.notifBtnStyle)}>
              {" "}
              <span style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                <span style={css(V.notifDotStyle)} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                  {V.t?.enable}
                </span>
              </span>
              {" "}
              <span style={css(V.switchStyle)}>
                <span style={css(V.switchKnobStyle)} />
              </span>
              {" "}
            </button>
            <p style={{ margin: "0", fontSize: "10.5px", color: "var(--text-muted)", textAlign: "center" }}>
              {V.t?.later}
            </p>
          </div>
          <a href={"/region-selection"} style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "48px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
            {V.t?.continue}
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(LanguageSelectionMobile);
