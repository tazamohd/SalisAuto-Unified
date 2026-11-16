/**
 * FleetContractMobile — GENERATED from project/FleetContract.Mobile.dc.html by tools/dc2tsx.mjs.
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

class FleetContractMobile extends DCLogic<Props, any> {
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
    const pill=(bg,fg)=>"font-size:9px;font-weight:600;padding:2px 6px;border-radius:9999px;background:"+bg+";color:"+fg;
    const fleetStats=[{label:t("Vehicles"),value:"24"},{label:t("Active Jobs"),value:"6"},{label:rtl?"خدمات":"Services",value:"47"},{label:rtl?"الإنفاق":"Spent",value:"82K"}];
    const fleetVehicles=[
      {make:"Toyota Hilux 2024",plate:"RUH 1001",status:t("Active"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {make:"Toyota Hilux 2023",plate:"RUH 1002",status:t("In Service"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF")},
      {make:"Isuzu D-Max 2024",plate:"RUH 1003",status:t("Active"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {make:"Mitsubishi L200 2023",plate:"RUH 1004",status:t("In Service"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF")}
    ];
    const serviceRows=[
      {date:"Jul 18",vehicle:"RUH 1002",service:t("Maintenance"),cost:"SAR 1,240"},
      {date:"Jul 12",vehicle:"RUH 1003",service:t("Tire Service"),cost:"SAR 680"},
      {date:"Jul 5",vehicle:"RUH 1004",service:t("Repair"),cost:"SAR 2,350"},
      {date:"Jun 28",vehicle:"RUH 1001",service:t("Inspection"),cost:"SAR 420"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      fleetStats,fleetVehicles,serviceRows,
      t:{fleetContract:t("Fleet Contract"),active:t("Active"),contractDetails:t("Contract Details"),type:t("Contract Type"),comprehensive:t("Comprehensive"),
        value:t("Contract Value"),startDate:t("Start Date"),endDate:t("End Date"),progress:rtl?"التقدم":"Progress",
        assignedVehicles:t("Assigned Vehicles"),serviceHistory:t("Service History"),renewContract:t("Renew Contract")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="FleetContract-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/fleet-management"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.fleetContract}
            </h1>
            <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              Riyadh Logistics Co.
            </p>
          </div>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "4px 8px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "10px", fontWeight: "600" }}>
            <Icon name="CheckCircle" size="11" />
            {V.t?.active}
          </span>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            {list(V.fleetStats).map((fs: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "12px", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                    {fs?.label}
                  </span>
                  <span style={{ fontSize: "18px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    {fs?.value}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="FileText" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.contractDetails}
              </h3>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.type}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                  {V.t?.comprehensive}
                </p>
              </div>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.value}
                </span>
                <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "13px", fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--text-heading)" }}>
                  SAR 186K/yr
                </p>
              </div>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.startDate}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                  Jan 1, 2026
                </p>
              </div>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.endDate}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                  Dec 31, 2026
                </p>
              </div>
            </div>
            <div style={{ padding: "12px", borderRadius: "8px", background: "var(--surface-inset)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "4px" }}>
                <span style={{ color: "var(--text-muted)" }}>
                  {V.t?.progress}
                </span>
                <span style={{ fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--salis-blue)" }}>
                  56%
                </span>
              </div>
              <div style={{ height: "5px", borderRadius: "3px", background: "var(--border-default)" }}>
                <div style={{ height: "100%", width: "56%", borderRadius: "3px", background: "var(--salis-gradient)" }} />
              </div>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Car" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.assignedVehicles}
              </h3>
              <span style={{ flex: "1" }} />
              <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                24
              </span>
            </div>
            {list(V.fleetVehicles).map((fv: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <span style={{ padding: "5px", borderRadius: "6px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                    <Icon name="Car" size="13" />
                  </span>
                  <div style={{ flex: "1" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                      {fv?.make}
                    </p>
                    <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                      {fv?.plate}
                    </p>
                  </div>
                  <span style={css(fv?.statusStyle)}>
                    {fv?.status}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
            <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="History" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.serviceHistory}
              </h3>
            </div>
            {list(V.serviceRows).map((sr: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                      {sr?.service}
                      {" — "}
                      {sr?.vehicle}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                      {sr?.date}
                    </p>
                  </div>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {sr?.cost}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <button style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", flexShrink: "0" }}>
            <Icon name="RefreshCw" size="16" />
            {V.t?.renewContract}
          </button>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(FleetContractMobile);
