/**
 * CustomerAppServiceTracking — GENERATED from project/CustomerApp.ServiceTracking.dc.html by tools/dc2tsx.mjs.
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

class CustomerAppServiceTracking extends DCLogic<Props, any> {
state={dark:null,lang:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar";const t=s=>s;
const steps=[
  {label:"Check-In",time:"Jul 21, 9:15 AM",done:true,current:false,color:"#0A5ED7",textColor:"var(--text-heading)",weight:"500"},
  {label:"Inspection",time:"Jul 21, 10:30 AM",done:true,current:false,color:"#0A5ED7",textColor:"var(--text-heading)",weight:"500"},
  {label:"Estimate Approved",time:"Jul 21, 2:00 PM",done:true,current:false,color:"#0A5ED7",textColor:"var(--text-heading)",weight:"500"},
  {label:"Repair In Progress",time:"Started Jul 22, 8:00 AM",done:false,current:true,color:"#0BB3FF",textColor:"var(--salis-blue)",weight:"700"},
  {label:"Quality Check",time:"Pending",done:false,current:false,color:"rgba(100,116,139,.3)",textColor:"var(--text-muted)",weight:"400"},
  {label:"Ready for Pickup",time:"Est. Jul 23, 4:00 PM",done:false,current:false,color:"rgba(100,116,139,.3)",textColor:"var(--text-muted)",weight:"400"}
];
const extra={steps,t:{title:"Service Tracking",techAssigned:"Assigned Technician"}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CustomerApp-ServiceTracking" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
                <span style={{ width: "40px", height: "40px", borderRadius: "10px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="Car" size="18" />
                </span>
                <div>
                  <p style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                    Toyota Camry 2022
                  </p>
                  <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    RUH 4821 · JC-A3F8B2C1
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0", paddingInlineStart: "18px", borderInlineStart: "2px solid var(--border-default)" }}>
                {list(V.steps).map((step: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ position: "relative", padding: "0 0 18px 18px" }}>
                      <span style={css(`position:absolute;inset-inline-start:-8px;top:2px;width:14px;height:14px;border-radius:50%;background:${step?.color ?? ""};border:2px solid var(--surface-card);display:flex;align-items:center;justify-content:center`)}>
                        {step?.done ? (
                          <>
                            <Icon name="Check" size="8" strokeWidth={"3"} style={{ color: "#fff" }} />
                          </>
                        ) : null}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(`font-size:13px;font-weight:${step?.weight ?? ""};color:${step?.textColor ?? ""}`)}>
                          {step?.label}
                        </span>
                        {step?.current ? (
                          <>
                            <span style={{ display: "inline-flex", alignItems: "center", borderRadius: "9999px", padding: "2px 8px", fontSize: "10px", fontWeight: "600", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)" }}>
                              Current
                            </span>
                          </>
                        ) : null}
                      </div>
                      <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {step?.time}
                      </p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 10px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.techAssigned}
              </h3>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: "700" }}>
                  Y
                </span>
                <div>
                  <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                    Yousef Al-Otaibi
                  </p>
                  <p style={{ margin: "1px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    Engine Specialist · 4.9 rating
                  </p>
                </div>
              </div>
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
          <a href={"/customer-app/appointments"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="Calendar" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Appointments
            </span>
          </a>
          <a href={"/customer-app/service-tracking"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--salis-blue)", textDecoration: "none" }}>
            <Icon name="MapPin" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "600" }}>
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

export default withScreenRuntime(CustomerAppServiceTracking);
