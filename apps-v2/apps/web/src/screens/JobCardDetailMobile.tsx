/**
 * JobCardDetailMobile — GENERATED from project/JobCardDetail.Mobile.dc.html by tools/dc2tsx.mjs.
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

class JobCardDetailMobile extends DCLogic<Props, any> {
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
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 6px;font-size:9px;font-weight:600;background:"+bg+";color:"+fg;
    const stepLabels=["Check-In","Inspection","Estimate","Repair","QC","Delivery"];
    const steps=stepLabels.map((l,i)=>{const done=i<3;const current=i===3;return{label:t(l==="QC"?"Quality Check":l),icon:done?"✓":String(i+1),hasLine:i<5,
      dotStyle:"width:16px;height:16px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:8px;font-weight:700;"+(current?"background:var(--salis-gradient);color:#fff":done?"background:var(--salis-blue);color:#fff":"background:var(--surface-inset);border:1px solid var(--border-default);color:var(--text-muted)"),
      labelColor:current?"color:var(--salis-blue)":done?"color:var(--text-heading)":"color:var(--text-muted)",lineColor:done?"background:var(--salis-blue)":"background:var(--border-default)"};});
    const serviceItems=[
      {icon:"Cog",label:t("Oil Change"),status:t("Completed"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)"},
      {icon:"Disc",label:t("Brake Pads (Front)"),status:t("In Progress"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),iconBg:"background:rgba(11,179,255,.08);color:#0BB3FF"},
      {icon:"SearchCheck",label:t("Multi-Point Inspection"),status:t("Pending"),statusStyle:pill("rgba(100,116,139,.1)","#64748B"),iconBg:"background:rgba(100,116,139,.06);color:#64748B"}
    ];
    const partItems=[{name:t("Oil Filter (Toyota)"),qty:"1",cost:"SAR 45"},{name:t("Brake Pads (Front)"),qty:"1",cost:"SAR 310"},{name:t("Air Filter (Universal)"),qty:"1",cost:"SAR 95"},{name:"5W-30 Oil 4L",qty:"1",cost:"SAR 140"}];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ChevronRight":"ChevronLeft",steps,serviceItems,partItems,
      t:{inProgress:t("In Progress"),high:rtl?"عالية":"High",checkInTime:rtl?"الاستلام":"Check-In",estCompletion:rtl?"المتوقع":"Est. Done",
        leadTechnician:rtl?"الفني الرئيسي":"Lead Technician",services:rtl?"الخدمات":"Services",parts:t("Parts"),
        partsT:t("Parts"),laborT:t("Labor"),vat:t("VAT (15%)"),total:t("Grand Total")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="JobCard-Detail-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/job-cards"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 dir="ltr" style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              JC-A3F8B2C1
            </h1>
          </div>
          <span style={{ padding: "3px 8px", borderRadius: "9999px", background: "rgba(11,179,255,.1)", color: "#0BB3FF", fontSize: "10px", fontWeight: "600" }}>
            {V.t?.inProgress}
          </span>
          <span style={{ padding: "3px 8px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316", fontSize: "10px", fontWeight: "600" }}>
            {V.t?.high}
          </span>
        </div>
        <div style={{ padding: "8px 16px", overflowX: "auto", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "0", background: "var(--surface-card)" }}>
          {list(V.steps).map((s: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ display: "flex", alignItems: "center", gap: "0", flexShrink: "0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                  <span style={css(s?.dotStyle)}>
                    {s?.icon}
                  </span>
                  <span style={css(`font-family:var(--font-action);font-size:9px;font-weight:600;white-space:nowrap;${s?.labelColor ?? ""}`)}>
                    {s?.label}
                  </span>
                </div>
                {s?.hasLine ? (
                  <>
                    <div style={css(`width:10px;height:2px;margin:0 2px;border-radius:1px;flex-shrink:0;${s?.lineColor ?? ""}`)} />
                  </>
                ) : null}
              </div>
            </React.Fragment>
          ))}
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ width: "38px", height: "38px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: "700", flexShrink: "0" }}>
              A
            </span>
            <div style={{ flex: "1" }}>
              <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                Ahmed Al-Rashid
              </p>
              <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                Toyota Camry 2022 · RUH 4821
              </p>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "10px" }}>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.checkInTime}
              </span>
              <p style={{ margin: "2px 0 0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                Jul 22, 8:30 AM
              </p>
            </div>
            <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "10px" }}>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.estCompletion}
              </span>
              <p style={{ margin: "2px 0 0", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                Today 5:00 PM
              </p>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "12px", display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
              Y
            </span>
            <div style={{ flex: "1" }}>
              <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                Yousef Al-Otaibi
              </p>
              <p style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.leadTechnician}
              </p>
            </div>
            <span style={{ fontSize: "11px", color: "var(--salis-blue)", fontWeight: "600" }}>
              ★ 4.9
            </span>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Wrench" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.services}
              </h3>
            </div>
            {list(V.serviceItems).map((si: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <span style={css(`padding:5px;border-radius:6px;display:flex;flex-shrink:0;${si?.iconBg ?? ""}`)}>
                    <Icon name={si?.icon} size="12" />
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                      {si?.label}
                    </p>
                  </div>
                  <span style={css(si?.statusStyle)}>
                    {si?.status}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Package" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.parts}
              </h3>
            </div>
            {list(V.partItems).map((pi: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "6px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                    {pi?.name}
                  </span>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                    {"×"}
                    {pi?.qty}
                  </span>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {pi?.cost}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.partsT}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 590
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.laborT}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 755
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.vat}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 201.75
              </span>
            </div>
            <div style={{ height: "1px", background: "var(--border-default)" }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "17px", fontWeight: "800", color: "var(--text-heading)" }}>
              <span>
                {V.t?.total}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                SAR 1,546.75
              </span>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(JobCardDetailMobile);
