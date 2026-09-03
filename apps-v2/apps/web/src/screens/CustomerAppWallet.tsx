/**
 * CustomerAppWallet — GENERATED from project/CustomerApp.Wallet.dc.html by tools/dc2tsx.mjs.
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

class CustomerAppWallet extends DCLogic<Props, any> {
state={dark:null,lang:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar";const t=s=>s;
const txns=[{desc:"Service Payment",date:"Jul 21",amount:"-SAR 1,840",amtColor:"#F97316",icon:"Wrench",bg:"rgba(249,115,22,.08)",fg:"#F97316"},{desc:"Wallet Top-up",date:"Jul 20",amount:"+SAR 3,000",amtColor:"#0A5ED7",icon:"Plus",bg:"rgba(10,94,215,.08)",fg:"#0A5ED7"},{desc:"Parts Purchase",date:"Jul 18",amount:"-SAR 140",amtColor:"#F97316",icon:"Package",bg:"rgba(249,115,22,.08)",fg:"#F97316"},{desc:"Referral Bonus",date:"Jul 15",amount:"+SAR 100",amtColor:"#0A5ED7",icon:"Gift",bg:"rgba(10,94,215,.08)",fg:"#0A5ED7"}];const extra={txns,t:{title:"Wallet"}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CustomerApp-Wallet" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
              Wallet
            </h2>
            <div style={{ background: "var(--salis-gradient)", borderRadius: "16px", padding: "20px", color: "#fff", boxShadow: "0 8px 24px rgba(10,94,215,.3)", textAlign: "center" }}>
              <p style={{ margin: "0", fontSize: "12px", opacity: ".8" }}>
                Available Balance
              </p>
              <h2 dir="ltr" style={{ margin: "8px 0 0", fontSize: "36px", fontFamily: "var(--font-display)", fontWeight: "900" }}>
                SAR 2,450
              </h2>
              <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
                <button style={{ flex: "1", height: "40px", border: "1.5px solid rgba(255,255,255,.4)", borderRadius: "8px", background: "none", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px" }}>
                  Add Funds
                </button>
                <button style={{ flex: "1", height: "40px", border: "none", borderRadius: "8px", background: "rgba(255,255,255,.2)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px" }}>
                  Transfer
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                Recent Transactions
              </h3>
              {list(V.txns).map((tx: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                    <span style={css(`width:32px;height:32px;border-radius:8px;background:${tx?.bg ?? ""};display:flex;align-items:center;justify-content:center`)}>
                      <Icon name={tx?.icon} size="14" style={css(`color:${tx?.fg ?? ""}`)} />
                    </span>
                    <div style={{ flex: "1" }}>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                        {tx?.desc}
                      </p>
                      <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {tx?.date}
                      </p>
                    </div>
                    <span dir="ltr" style={css(`font-family:var(--font-mono);font-size:13px;font-weight:600;color:${tx?.amtColor ?? ""}`)}>
                      {tx?.amount}
                    </span>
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

export default withScreenRuntime(CustomerAppWallet);
