/**
 * EstimateDetailMobile — GENERATED from project/EstimateDetail.Mobile.dc.html by tools/dc2tsx.mjs.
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

class EstimateDetailMobile extends DCLogic<Props, any> {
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
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
    const recServices=[
      {icon:"Disc",title:t("Brake Pads (Front)")+" — "+t("Replace"),reason:rtl?"تآكل 85٪":"85% worn",cost:"SAR 535",urgency:rtl?"عاجل":"Urgent",urgencyStyle:pill("rgba(249,115,22,.1)","#F97316"),iconBg:"background:rgba(249,115,22,.08);color:#F97316",bg:"border-color:rgba(249,115,22,.2)"},
      {icon:"Cog",title:t("Oil Change"),reason:rtl?"10,000 كم منذ آخر تغيير":"10K km since last",cost:"SAR 590",urgency:rtl?"مطلوب":"Required",urgencyStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",bg:""},
      {icon:"Zap",title:t("Air Filter (Universal)"),reason:rtl?"متسخ":"Dirty",cost:"SAR 95",urgency:rtl?"موصى":"Suggested",urgencyStyle:pill("rgba(100,116,139,.1)","#64748B"),iconBg:"background:rgba(100,116,139,.06);color:#64748B",bg:""}
    ];
    const findings=[
      {label:t("Oil Level"),result:t("Fail"),resultStyle:pill("rgba(249,115,22,.1)","#F97316"),dotStyle:"width:7px;height:7px;border-radius:50%;background:#F97316;flex-shrink:0"},
      {label:t("Brake Pads"),result:t("Fail"),resultStyle:pill("rgba(249,115,22,.1)","#F97316"),dotStyle:"width:7px;height:7px;border-radius:50%;background:#F97316;flex-shrink:0"},
      {label:t("Coolant"),result:t("Pass"),resultStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),dotStyle:"width:7px;height:7px;border-radius:50%;background:var(--salis-blue);flex-shrink:0"},
      {label:t("Battery"),result:t("Pass"),resultStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),dotStyle:"width:7px;height:7px;border-radius:50%;background:var(--salis-blue);flex-shrink:0"},
      {label:t("Tire Tread"),result:t("Pass"),resultStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),dotStyle:"width:7px;height:7px;border-radius:50%;background:var(--salis-blue);flex-shrink:0"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ChevronRight":"ChevronLeft",recServices,findings,
      t:{awaiting:rtl?"بانتظار الموافقة":"Awaiting",findings:rtl?"نتائج الفحص":"Findings",parts:t("Parts"),labor:t("Labor"),vat:t("VAT (15%)"),total:t("Grand Total"),decline:rtl?"رفض":"Decline",approve:t("Approve")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Estimate-Detail-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/estimates"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 dir="ltr" style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              EST-0232
            </h1>
            <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              Ahmed Al-Rashid
            </p>
          </div>
          <span style={{ padding: "3px 8px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316", fontSize: "10px", fontWeight: "600" }}>
            {V.t?.awaiting}
          </span>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          {list(V.recServices).map((rs: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={css(`background:var(--surface-card);border:1px solid var(--border-default);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:6px;${rs?.bg ?? ""}`)}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={css(`padding:5px;border-radius:6px;display:flex;${rs?.iconBg ?? ""}`)}>
                    <Icon name={rs?.icon} size="13" />
                  </span>
                  <span style={{ flex: "1", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {rs?.title}
                  </span>
                  <span style={css(rs?.urgencyStyle)}>
                    {rs?.urgency}
                  </span>
                </div>
                <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)", lineHeight: "1.4" }}>
                  {rs?.reason}
                </p>
                <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)", alignSelf: "flex-end" }}>
                  {rs?.cost}
                </span>
              </div>
            </React.Fragment>
          ))}
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="SearchCheck" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.findings}
              </h3>
            </div>
            {list(V.findings).map((f: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <span style={css(f?.dotStyle)} />
                  <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                    {f?.label}
                  </span>
                  <span style={css(f?.resultStyle)}>
                    {f?.result}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.parts}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 590
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.labor}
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
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800", color: "var(--text-heading)" }}>
              <span>
                {V.t?.total}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                SAR 1,546.75
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button style={{ flex: "1", height: "50px", border: "1.5px solid var(--salis-orange)", borderRadius: "8px", background: "none", color: "var(--salis-orange)", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer" }}>
              {V.t?.decline}
            </button>
            <button style={{ flex: "1", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              {V.t?.approve}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(EstimateDetailMobile);
