/**
 * FleetContract — GENERATED from project/FleetContract.dc.html by tools/dc2tsx.mjs.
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

class FleetContract extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;"+(active?"background:var(--salis-gradient);color:#fff":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Fleet Management"))};});
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
    const fleetStats=[
      {label:t("Vehicles"),value:"24"},{label:t("Active Jobs"),value:"6"},
      {label:rtl?"الخدمات هذا العام":"Services YTD",value:"47"},{label:rtl?"إجمالي الإنفاق":"Total Spent",value:"SAR 82K"}
    ];
    const fleetVehicles=[
      {make:"Toyota Hilux 2024",plate:"RUH 1001",status:t("Active"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {make:"Toyota Hilux 2023",plate:"RUH 1002",status:t("In Service"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF")},
      {make:"Isuzu D-Max 2024",plate:"RUH 1003",status:t("Active"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {make:"Mitsubishi L200 2023",plate:"RUH 1004",status:t("In Service"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF")}
    ];
    const serviceRows=[
      {date:"Jul 18, 2026",vehicle:"Toyota Hilux — RUH 1002",service:t("Maintenance"),cost:"SAR 1,240"},
      {date:"Jul 12, 2026",vehicle:"Isuzu D-Max — RUH 1003",service:t("Tire Service"),cost:"SAR 680"},
      {date:"Jul 5, 2026",vehicle:"Mitsubishi L200 — RUH 1004",service:t("Repair"),cost:"SAR 2,350"},
      {date:"Jun 28, 2026",vehicle:"Toyota Hilux — RUH 1001",service:t("Inspection"),cost:"SAR 420"}
    ];
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,fleetStats,fleetVehicles,serviceRows,
      t:{admin:t("ADMIN"),logout:t("Logout"),backToFleet:t("Back to Job Cards"),fleetContract:t("Fleet Contract"),active:t("Active"),renewContract:t("Renew Contract"),
        contractDetails:t("Contract Details"),contractType:t("Contract Type"),comprehensive:t("Comprehensive"),contractValue:t("Contract Value"),
        startDate:t("Start Date"),endDate:t("End Date"),fleetContact:t("Fleet Contact"),phone:t("Phone"),
        contractProgress:rtl?"تقدم العقد":"Contract Progress",daysRemaining:rtl?"يوم متبقي":"days remaining",
        assignedVehicles:t("Assigned Vehicles"),vehicles:t("Vehicles"),serviceHistory:t("Service History"),
        date:rtl?"التاريخ":"Date",vehicle:t("Vehicle"),service:t("Service"),cost:rtl?"التكلفة":"Cost"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Fleet-Contract" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div>
                <a href={"/fleet-management"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.backToFleet}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="FileSignature" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.fleetContract}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      Riyadh Logistics Co.
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 14px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                  <Icon name="CheckCircle" size="14" />
                  {V.t?.active}
                </span>
                <button style={{ height: "40px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="RefreshCw" size="14" />
                  {V.t?.renewContract}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="FileText" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.contractDetails}
                    </h3>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.contractType}
                      </span>
                      <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {V.t?.comprehensive}
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.contractValue}
                      </span>
                      <p dir="ltr" style={{ margin: "4px 0 0", fontSize: "14px", fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--text-heading)" }}>
                        SAR 186,000/yr
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.startDate}
                      </span>
                      <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                        Jan 1, 2026
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.endDate}
                      </span>
                      <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                        Dec 31, 2026
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.fleetContact}
                      </span>
                      <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                        Saad Al-Rashidi
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.phone}
                      </span>
                      <p dir="ltr" style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                        +966 55 891 2200
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "14px", borderRadius: "10px", background: "var(--surface-inset)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                      <span style={{ color: "var(--text-muted)" }}>
                        {V.t?.contractProgress}
                      </span>
                      <span style={{ fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--salis-blue)" }}>
                        56%
                      </span>
                    </div>
                    <div style={{ height: "6px", borderRadius: "3px", background: "var(--border-default)" }}>
                      <div style={{ height: "100%", width: "56%", borderRadius: "3px", background: "var(--salis-gradient)" }} />
                    </div>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {"204 "}
                      {V.t?.daysRemaining}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    {list(V.fleetStats).map((fs: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "4px" }}>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                            {fs?.label}
                          </span>
                          <span style={{ fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                            {fs?.value}
                          </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="Car" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.assignedVehicles}
                      </h3>
                      <span style={{ flex: "1" }} />
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-muted)" }}>
                        {"24 "}
                        {V.t?.vehicles}
                      </span>
                    </div>
                    {list(V.fleetVehicles).map((fv: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                          <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                            <Icon name="Car" size="14" />
                          </span>
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                              {fv?.make}
                            </p>
                            <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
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
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Icon name="History" size="16" style={{ color: "var(--salis-blue)" }} />
                  <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.serviceHistory}
                  </h3>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ padding: "10px 20px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.date}
                      </th>
                      <th style={{ padding: "10px 16px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.vehicle}
                      </th>
                      <th style={{ padding: "10px 16px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.service}
                      </th>
                      <th style={{ padding: "10px 20px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.cost}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list(V.serviceRows).map((sr: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.02)"))} style={{ borderBottom: "1px solid var(--border-default)" }}>
                          <td style={{ padding: "12px 20px", fontSize: "13px", color: "var(--text-muted)" }}>
                            {sr?.date}
                          </td>
                          <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-body)" }}>
                            {sr?.vehicle}
                          </td>
                          <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-body)" }}>
                            {sr?.service}
                          </td>
                          <td dir="ltr" style={{ padding: "12px 20px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {sr?.cost}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(FleetContract);
