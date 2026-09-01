/**
 * CustomerAppLoans — GENERATED from project/CustomerApp.Loans.dc.html by tools/dc2tsx.mjs.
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

class CustomerAppLoans extends DCLogic<Props, any> {
state={dark:null,lang:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar";const t=s=>s;
const extra={t:{title:"Auto Loans"}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CustomerApp-Loans" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
              Auto Loans
            </h2>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                Loan Calculator
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Vehicle Price
                  </label>
                  <input value="SAR 120,000" dir="ltr" readOnly style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "14px", color: "var(--text-primary)", outline: "none" }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      Down Payment
                    </label>
                    <input value="20%" dir="ltr" readOnly style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "14px", color: "var(--text-primary)", outline: "none" }} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      Term
                    </label>
                    <input value="60 months" dir="ltr" readOnly style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none" }} />
                  </div>
                </div>
                <div style={{ background: "rgba(10,94,215,.04)", borderRadius: "12px", padding: "14px", border: "1px solid rgba(10,94,215,.15)", textAlign: "center" }}>
                  <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)" }}>
                    Estimated Monthly Payment
                  </p>
                  <p dir="ltr" style={{ margin: "6px 0 0", fontSize: "28px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--salis-blue)" }}>
                    SAR 1,920
                  </p>
                </div>
              </div>
            </div>
            <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              Apply Now
            </button>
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

export default withScreenRuntime(CustomerAppLoans);
