/**
 * CustomerPortal — GENERATED from project/CustomerPortal.dc.html by tools/dc2tsx.mjs.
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

class CustomerPortal extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const quickActions=[
      {icon:"Calendar",label:t("Book"),iconStyle:"padding:8px;border-radius:10px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Receipt",label:t("Invoices"),iconStyle:"padding:8px;border-radius:10px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"},
      {icon:"Car",label:t("Vehicles"),iconStyle:"padding:8px;border-radius:10px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Headphones",label:t("Support"),iconStyle:"padding:8px;border-radius:10px;background:rgba(249,115,22,.1);color:#F97316;display:flex"}
    ];
    const vehicles=[
      {make:"Toyota Camry 2022",plate:"RUH 4821",lastDate:"Jul 15",nextDate:"Oct 15"},
      {make:"Lexus ES 350 2020",plate:"RUH 7743",lastDate:"Jun 3",nextDate:"Sep 3"}
    ];
    const history=[
      {icon:"Cog",service:t("Oil Change"),date:"Jul 15",vehicle:"Camry",cost:"SAR 590",iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)"},
      {icon:"Disc",service:t("Brake Pads (Front)"),date:"May 22",vehicle:"Camry",cost:"SAR 535",iconBg:"background:rgba(11,179,255,.1);color:#0BB3FF"},
      {icon:"SearchCheck",service:t("Multi-Point Inspection"),date:"Apr 8",vehicle:"Lexus",cost:"SAR 170",iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)"}
    ];
    const bottomNav=[
      {icon:"Home",label:t("Home"),style:"color:var(--salis-blue)"},
      {icon:"Car",label:t("Vehicles"),style:"color:var(--text-muted)"},
      {icon:"Calendar",label:t("Book"),style:"color:var(--text-muted)"},
      {icon:"User",label:t("Profile"),style:"color:var(--text-muted)"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      quickActions,vehicles,history,bottomNav,
      t:{welcome:rtl?"مرحباً، أحمد":"Hi, Ahmed",subtitle:rtl?"مسار الخدمة الخاص بك":"Your service journey",
        activeService:rtl?"خدمة نشطة":"Active Service",maintenance:t("Maintenance")+" & "+t("Repair"),
        checkInShort:t("Check-In"),inspectShort:rtl?"فحص":"Inspect",repairShort:t("Repair"),deliveryShort:rtl?"تسليم":"Pickup",
        estReady:rtl?"الجاهزية المتوقعة: اليوم 5:00 م":"Est. ready: Today 5:00 PM",
        pendingEstimate:rtl?"عرض سعر بانتظار الموافقة":"Pending Estimate",estimateDesc:rtl?"صيانة وإصلاح — تويوتا كامري":"Maintenance & Repair — Toyota Camry",approve:t("Approve"),
        myVehicles:rtl?"مركباتي":"My Vehicles",lastService:rtl?"آخر خدمة":"Last Service",nextDue:rtl?"الموعد القادم":"Next Due",
        recentHistory:rtl?"سجل الخدمة":"Recent History"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Customer-Portal" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "36px", height: "auto" }} />
          <div style={{ flex: "1" }}>
            <p style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.t?.welcome}
            </p>
            <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
              {V.t?.subtitle}
            </p>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
          <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700" }}>
            A
          </span>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--salis-gradient)", borderRadius: "16px", padding: "18px", color: "#fff", display: "flex", flexDirection: "column", gap: "14px", boxShadow: "0 8px 24px rgba(10,94,215,.3)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Icon name="Car" size="18" />
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {V.t?.activeService}
              </span>
              <span style={{ flex: "1" }} />
              <span dir="ltr" style={{ fontSize: "11px", opacity: ".8" }}>
                JC-A3F8B2C1
              </span>
            </div>
            <div>
              <p style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                Toyota Camry 2022
              </p>
              <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", opacity: ".8" }}>
                {"RUH 4821 · "}
                {V.t?.maintenance}
              </p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                <span style={{ width: "20px", height: "20px", borderRadius: "50%", background: "rgba(255,255,255,.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="Check" size="10" strokeWidth={"3"} />
                </span>
                <span style={{ fontSize: "8px", opacity: ".7" }}>
                  {V.t?.checkInShort}
                </span>
              </div>
              <div style={{ flex: "1", height: "2px", background: "rgba(255,255,255,.3)" }} />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                <span style={{ width: "20px", height: "20px", borderRadius: "50%", background: "rgba(255,255,255,.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="Check" size="10" strokeWidth={"3"} />
                </span>
                <span style={{ fontSize: "8px", opacity: ".7" }}>
                  {V.t?.inspectShort}
                </span>
              </div>
              <div style={{ flex: "1", height: "2px", background: "rgba(255,255,255,.3)" }} />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                <span style={{ width: "22px", height: "22px", borderRadius: "50%", background: "#fff", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "800", boxShadow: "0 2px 8px rgba(0,0,0,.2)" }}>
                  4
                </span>
                <span style={{ fontSize: "8px", fontWeight: "700" }}>
                  {V.t?.repairShort}
                </span>
              </div>
              <div style={{ flex: "1", height: "2px", background: "rgba(255,255,255,.15)" }} />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                <span style={{ width: "20px", height: "20px", borderRadius: "50%", background: "rgba(255,255,255,.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", opacity: ".5" }}>
                  5
                </span>
                <span style={{ fontSize: "8px", opacity: ".5" }}>
                  QC
                </span>
              </div>
              <div style={{ flex: "1", height: "2px", background: "rgba(255,255,255,.15)" }} />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                <span style={{ width: "20px", height: "20px", borderRadius: "50%", background: "rgba(255,255,255,.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", opacity: ".5" }}>
                  6
                </span>
                <span style={{ fontSize: "8px", opacity: ".5" }}>
                  {V.t?.deliveryShort}
                </span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
              <Icon name="Clock" size="13" />
              <span>
                {V.t?.estReady}
              </span>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "8px" }}>
            {list(V.quickActions).map((qa: any, $index: number) => (
              <React.Fragment key={$index}>
                <div className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);background:rgba(10,94,215,.04)"))} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", padding: "14px 4px", borderRadius: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", cursor: "pointer" }}>
                  <span style={css(qa?.iconStyle)}>
                    <Icon name={qa?.icon} size="16" />
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", color: "var(--text-body)", textAlign: "center" }}>
                    {qa?.label}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid rgba(249,115,22,.2)", borderRadius: "12px", padding: "14px", display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ padding: "10px", borderRadius: "10px", background: "rgba(249,115,22,.1)", color: "#F97316", display: "flex" }}>
              <Icon name="Receipt" size="18" />
            </span>
            <div style={{ flex: "1" }}>
              <p style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.pendingEstimate}
              </p>
              <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                {V.t?.estimateDesc}
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px" }}>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "800", color: "var(--text-heading)" }}>
                SAR 1,546
              </span>
              <button style={{ height: "28px", padding: "0 12px", borderRadius: "6px", border: "none", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", cursor: "pointer" }}>
                {V.t?.approve}
              </button>
            </div>
          </div>
          <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.myVehicles}
          </h3>
          <div style={{ display: "flex", gap: "10px", overflowX: "auto", WebkitOverflowScrolling: "touch", paddingBottom: "4px" }}>
            {list(V.vehicles).map((v: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ minWidth: "200px", background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "8px", flexShrink: "0", animation: "slideIn .3s ease" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                      <Icon name="Car" size="14" />
                    </span>
                    <div>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {v?.make}
                      </p>
                      <p dir="ltr" style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                        {v?.plate}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)" }}>
                    <span>
                      {V.t?.lastService}
                    </span>
                    <span style={{ color: "var(--text-body)" }}>
                      {v?.lastDate}
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)" }}>
                    <span>
                      {V.t?.nextDue}
                    </span>
                    <span style={{ color: "var(--salis-blue)", fontWeight: "600" }}>
                      {v?.nextDate}
                    </span>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
          <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.recentHistory}
          </h3>
          {list(V.history).map((h: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "12px", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={css(`padding:6px;border-radius:8px;display:flex;flex-shrink:0;${h?.iconBg ?? ""}`)}>
                  <Icon name={h?.icon} size="14" />
                </span>
                <div style={{ flex: "1", minWidth: "0" }}>
                  <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {h?.service}
                  </p>
                  <p style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                    {h?.date}
                    {" · "}
                    {h?.vehicle}
                  </p>
                </div>
                <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                  {h?.cost}
                </span>
              </div>
            </React.Fragment>
          ))}
        </div>
        <div style={{ display: "flex", borderTop: "1px solid var(--border-default)", background: "var(--surface-sidebar)", padding: "8px 0", flexShrink: "0" }}>
          {list(V.bottomNav).map((bn: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={css(`flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;${bn?.style ?? ""}`)}>
                <Icon name={bn?.icon} size="18" />
                <span style={{ fontSize: "9px", fontWeight: "600" }}>
                  {bn?.label}
                </span>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerPortal);
