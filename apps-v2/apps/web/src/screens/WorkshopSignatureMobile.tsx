/**
 * WorkshopSignatureMobile — GENERATED from project/WorkshopSignature.Mobile.dc.html by tools/dc2tsx.mjs.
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

class WorkshopSignatureMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},signed:false,agreed:false};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const signed=this.state.signed,agreed=this.state.agreed,canConfirm=signed&&agreed;
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      hasSig:signed,noSig:!signed,agreed,doSign:()=>this.setState({signed:true}),clearSig:()=>this.setState({signed:false}),
      toggleAgree:()=>this.setState({agreed:!agreed}),
      agreeStyle:"width:20px;height:20px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;border:none;"+(agreed?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
      confirmStyle:"width:100%;height:50px;border:none;border-radius:8px;font-family:var(--font-action);font-weight:600;font-size:15px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;flex-shrink:0;"+(canConfirm?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.25)":"background:var(--surface-inset);color:var(--text-muted);pointer-events:none"),
      confirmSig:()=>{if(canConfirm)this.navigate("/dashboard");},
      t:{customerSignature:t("Customer Signature"),jobCard:t("Job Card"),customer:t("Customer"),vehicle:t("Vehicle"),service:t("Service"),
        totalAmount:rtl?"المبلغ الإجمالي":"Total Amount",dateTime:t("Date & Time"),maintenanceRepair:t("Maintenance")+" & "+t("Repair"),
        signBelow:t("Sign below"),clear:t("Clear"),tapToSign:rtl?"انقر للتوقيع":"Tap to sign",iAuthorize:t("I authorize the above work"),confirmSignature:t("Confirm Signature")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Signature-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/workshop-delivery"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.customerSignature}
            </h1>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.jobCard}
              </span>
              <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                JC-A3F8B2C1
              </p>
            </div>
            <div>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.customer}
              </span>
              <p style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                Ahmed Al-Rashid
              </p>
            </div>
            <div>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.vehicle}
              </span>
              <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                Toyota Camry 2022
              </p>
            </div>
            <div>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.totalAmount}
              </span>
              <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "700", fontFamily: "var(--font-mono)", color: "var(--text-heading)" }}>
                SAR 1,546.75
              </p>
            </div>
            <div>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.service}
              </span>
              <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                {V.t?.maintenanceRepair}
              </p>
            </div>
            <div>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.dateTime}
              </span>
              <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                Jul 22, 2026
              </p>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.signBelow}
              </h3>
              <button onClick={V.clearSig} style={{ height: "28px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "none", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "11px", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                <Icon name="Eraser" size="12" />
                {V.t?.clear}
              </button>
            </div>
            <div onClick={V.doSign} style={{ height: "180px", borderRadius: "10px", border: "2px dashed var(--border-strong)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", overflow: "hidden" }}>
              {V.hasSig ? (
                <>
                  <svg viewBox="0 0 400 120" style={{ width: "260px", height: "auto" }}>
                    <path d="M20,80 C40,20 80,100 120,60 S180,20 220,60 S280,100 320,40 S360,80 380,60" stroke="var(--text-heading)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </>
              ) : null}
              {V.noSig ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", color: "var(--text-muted)" }}>
                    <Icon name="PenTool" size="22" />
                    <span style={{ fontSize: "12px" }}>
                      {V.t?.tapToSign}
                    </span>
                  </div>
                </>
              ) : null}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button onClick={V.toggleAgree} style={css(V.agreeStyle)}>
                {V.agreed ? (
                  <>
                    <Icon name="Check" size="12" strokeWidth={"3"} />
                  </>
                ) : null}
              </button>
              <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                {V.t?.iAuthorize}
              </span>
            </div>
          </div>
          <button onClick={V.confirmSig} style={css(V.confirmStyle)}>
            <Icon name="CheckCircle" size="18" />
            {V.t?.confirmSignature}
          </button>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopSignatureMobile);
