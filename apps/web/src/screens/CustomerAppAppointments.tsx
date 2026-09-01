/**
 * CustomerAppAppointments — GENERATED from project/CustomerApp.Appointments.dc.html by tools/dc2tsx.mjs.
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

class CustomerAppAppointments extends DCLogic<Props, any> {
state={dark:null,lang:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar";const t=s=>s;
const pastAppts=[{service:"Brake Inspection",date:"Jul 10, 2026"},{service:"AC Service",date:"Jun 15, 2026"},{service:"Tire Rotation",date:"May 20, 2026"}];
const extra={pastAppts,t:{title:"Appointments",book:"Book Appointment",upcoming:"Upcoming",past:"Past Appointments"}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CustomerApp-Appointments" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <h2 style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Plus" size="16" />
              {V.t?.book}
            </button>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.upcoming}
              </h3>
              <div style={{ background: "rgba(10,94,215,.04)", borderRadius: "12px", padding: "14px", border: "1px solid rgba(10,94,215,.15)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                  <Icon name="Calendar" size="14" style={{ color: "var(--salis-blue)" }} />
                  <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--salis-blue)" }}>
                    Jul 25, 2026 · 10:00 AM
                  </span>
                </div>
                <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                  Oil Change & Filter
                </p>
                <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                  Toyota Camry · RUH 4821
                </p>
                <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                  <button style={{ flex: "1", height: "32px", border: "none", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                    Reschedule
                  </button>
                  <button style={{ flex: "1", height: "32px", border: "none", borderRadius: "8px", background: "rgba(249,115,22,.08)", color: "var(--salis-orange)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                    Cancel
                  </button>
                </div>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.past}
              </h3>
              {list(V.pastAppts).map((pa: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                    <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.06)", color: "var(--salis-blue)", display: "flex" }}>
                      <Icon name="CheckCircle" size="14" />
                    </span>
                    <div style={{ flex: "1" }}>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                        {pa?.service}
                      </p>
                      <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {pa?.date}
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", borderTop: "1px solid var(--border-default)", background: "var(--surface-sidebar)", padding: "4px 0 8px" }}>
          <a href={"/customer-app/home"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="Home" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Home
            </span>
          </a>
          <a href={"/customer-app/garage"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="Car" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Garage
            </span>
          </a>
          <a href={"/customer-app/appointments"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--salis-blue)", textDecoration: "none" }}>
            <Icon name="Calendar" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "600" }}>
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

export default withScreenRuntime(CustomerAppAppointments);
