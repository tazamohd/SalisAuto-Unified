/**
 * CustomerAppHome — GENERATED from project/CustomerApp.Home.dc.html by tools/dc2tsx.mjs.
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


type Props = { [key: string]: any } & ScreenRuntime;

class CustomerAppHome extends DCLogic<Props, any> {
state={dark:null,lang:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar";const t=s=>s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const quickActions=[{icon:"Calendar",label:"Book",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7")},{icon:"MapPin",label:"Track",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF")},{icon:"Receipt",label:"Invoices",iconStyle:ic("rgba(249,115,22,.1)","#F97316")},{icon:"Wallet",label:"Wallet",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B")}];
const vehicles=[{name:"Toyota Camry 2022",plate:"RUH 4821"},{name:"Nissan Patrol 2021",plate:"RUH 9955"}];
const extra={quickActions,vehicles,t:{welcome:"Welcome back,",activeService:"Active Service",myVehicles:"My Vehicles"}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CustomerApp-Home" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "32px", height: "32px", objectFit: "contain" }} />
          <span style={{ fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", flex: "1" }}>
            SALIS AUTO
          </span>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
          <button style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
            <Icon name="Bell" size="16" />
            <span style={{ position: "absolute", top: "5px", right: "6px", width: "7px", height: "7px", borderRadius: "50%", background: "var(--salis-orange)", border: "2px solid var(--surface-sidebar)" }} />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ width: "44px", height: "44px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", fontWeight: "700" }}>
                A
              </span>
              <div>
                <p style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.welcome}
                </p>
                <p style={{ margin: "1px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                  Ahmed Al-Rashid
                </p>
              </div>
            </div>
            <div style={{ background: "var(--salis-gradient)", borderRadius: "16px", padding: "18px", color: "#fff", boxShadow: "0 8px 24px rgba(10,94,215,.3)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                <Icon name="Car" size="16" />
                <span style={{ fontSize: "13px", fontWeight: "700" }}>
                  {V.t?.activeService}
                </span>
                <span style={{ flex: "1" }} />
                <span dir="ltr" style={{ fontSize: "11px", opacity: ".8" }}>
                  JC-A3F8B2C1
                </span>
              </div>
              <p style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                Toyota Camry 2022
              </p>
              <p dir="ltr" style={{ margin: "2px 0 12px", fontSize: "12px", opacity: ".8" }}>
                RUH 4821 · Maintenance
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                <Icon name="Clock" size="13" />
                <span>
                  Est. ready: Tomorrow, 4:00 PM
                </span>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "8px" }}>
              {list(V.quickActions).map((qa: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", padding: "14px 4px", borderRadius: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", cursor: "pointer" }}>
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
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.myVehicles}
              </h3>
              {list(V.vehicles).map((v: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                    <span style={{ width: "36px", height: "36px", borderRadius: "10px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Icon name="Car" size="16" />
                    </span>
                    <div style={{ flex: "1" }}>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {v?.name}
                      </p>
                      <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {v?.plate}
                      </p>
                    </div>
                    <Icon name="ChevronRight" size="14" style={{ color: "var(--text-muted)" }} />
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", borderTop: "1px solid var(--border-default)", background: "var(--surface-sidebar)", padding: "4px 0 8px" }}>
          <a href={"/customer-app/home"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--salis-blue)", textDecoration: "none" }}>
            <Icon name="Home" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "600" }}>
              Home
            </span>
          </a>
          <a href={"/customer-app/garage"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="Car" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Garage
            </span>
          </a>
          <a href={"/customer-app/appointments"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="Calendar" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Appointments
            </span>
          </a>
          <a href={"/customer-app/service-tracking"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="MapPin" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Track
            </span>
          </a>
          <a href={"/customer-app/profile"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="User" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Profile
            </span>
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerAppHome);
