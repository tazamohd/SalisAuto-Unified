/**
 * WorkshopSignature — GENERATED from project/WorkshopSignature.dc.html by tools/dc2tsx.mjs.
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

class WorkshopSignature extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},signed:false,agreed:false};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;color:var(--text-body)"});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href))};});
    const signed=this.state.signed,agreed=this.state.agreed;
    const canConfirm=signed&&agreed;
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,hasSig:signed,noSig:!signed,agreed,
      clearSig:()=>this.setState({signed:false}),
      toggleAgree:()=>this.setState({agreed:!agreed}),
      agreeStyle:"width:20px;height:20px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;border:none;"+(agreed?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
      confirmStyle:"width:100%;max-width:400px;height:48px;border:none;border-radius:8px;font-family:var(--font-action);font-weight:600;font-size:15px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;align-self:center;"+(canConfirm?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.25)":"background:var(--surface-inset);color:var(--text-muted);pointer-events:none"),
      confirmSig:()=>{if(canConfirm)this.navigate("/dashboard");},
      t:{admin:t("ADMIN"),logout:t("Logout"),back:t("Back to Job Cards"),customerSignature:t("Customer Signature"),authorization:t("Authorization"),
        jobCard:t("Job Card"),customer:t("Customer"),vehicle:t("Vehicle"),service:t("Service"),totalAmount:rtl?"المبلغ الإجمالي":"Total Amount",dateTime:t("Date & Time"),
        maintenanceRepair:t("Maintenance")+" & "+t("Repair"),signBelow:t("Sign below"),clear:t("Clear"),tapToSign:rtl?"انقر للتوقيع":"Tap or draw to sign",
        iAuthorize:t("I authorize the above work"),confirmSignature:t("Confirm Signature")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Workshop-Signature" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                    PRO
                  </span>
                </div>
              </div>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {list(V.navGroups).map((g: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div>
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
                    {g?.open ? (
                      <>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                          {list(g?.items).map((it: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <a href={it?.href} style={css(it?.style)}>
                                <Icon name={it?.icon} size="14" />
                                <span>
                                  {it?.label}
                                </span>
                              </a>
                            </React.Fragment>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "900px", margin: "0 auto" }}>
              <div>
                <a href={"/workshop-delivery"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.back}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", justifyContent: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="PenTool" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.customerSignature}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.t?.authorization}
                    </p>
                  </div>
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px" }}>
                <div>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                    {V.t?.jobCard}
                  </span>
                  <p dir="ltr" style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    JC-A3F8B2C1
                  </p>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                    {V.t?.customer}
                  </span>
                  <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                    Ahmed Al-Rashid
                  </p>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                    {V.t?.vehicle}
                  </span>
                  <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                    Toyota Camry 2022
                  </p>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                    {V.t?.service}
                  </span>
                  <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                    {V.t?.maintenanceRepair}
                  </p>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                    {V.t?.totalAmount}
                  </span>
                  <p dir="ltr" style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-mono)", color: "var(--text-heading)" }}>
                    SAR 1,546.75
                  </p>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                    {V.t?.dateTime}
                  </span>
                  <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                    Jul 22, 2026 · 2:45 PM
                  </p>
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.signBelow}
                  </h3>
                  <button onClick={V.clearSig} className={cx(undefined, pseudo("hover", "border-color:var(--salis-orange);color:var(--salis-orange)"))} style={{ height: "30px", padding: "0 12px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "none", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "12px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Icon name="Eraser" size="13" />
                    {V.t?.clear}
                  </button>
                </div>
                <div style={{ height: "200px", borderRadius: "10px", border: "2px dashed var(--border-strong)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
                  {V.hasSig ? (
                    <>
                      <svg viewBox="0 0 400 120" style={{ width: "300px", height: "auto" }}>
                        <path d="M20,80 C40,20 80,100 120,60 S180,20 220,60 S280,100 320,40 S360,80 380,60" stroke="var(--text-heading)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </>
                  ) : null}
                  {V.noSig ? (
                    <>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", color: "var(--text-muted)" }}>
                        <Icon name="PenTool" size="24" />
                        <span style={{ fontSize: "13px" }}>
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
                  <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
                    {V.t?.iAuthorize}
                  </span>
                </div>
              </div>
              <button onClick={V.confirmSig} style={css(V.confirmStyle)}>
                <Icon name="CheckCircle" size="18" />
                {V.t?.confirmSignature}
              </button>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopSignature);
