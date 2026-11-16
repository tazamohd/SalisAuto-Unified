/**
 * FlowSpec — GENERATED from project/FlowSpec.dc.html by tools/dc2tsx.mjs.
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

class FlowSpec extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null,flow:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:7px;border-radius:9px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 9px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const pick=this.state.flow??"job";
const tabStyle=a=>"display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 15px;border-radius:9px;cursor:pointer;font-family:var(--font-action);font-size:13px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const flowTabs=[["job","Job Card Lifecycle","ClipboardList"],["est","Estimate Approval","FileCheck"]].map(f=>({label:t(f[1]),icon:f[2],click:()=>this.setState({flow:f[0]}),style:tabStyle(pick===f[0])}));
const B=["rgba(10,94,215,.1)","#0A5ED7"],C=["rgba(11,179,255,.1)","#0BB3FF"],O=["rgba(249,115,22,.1)","#F97316"],N=["rgba(11,31,59,.1)","#0B1F3B"],G=["rgba(100,116,139,.1)","#64748B"];
const gateAuto=pill("rgba(100,116,139,.1)","#64748B"),gateGate=pill("rgba(249,115,22,.1)","#F97316"),gateSign=pill("rgba(10,94,215,.1)","#0A5ED7");
const step=(icon,label,actor,c,gate,gs,arrow)=>({icon,label:t(label),actor:t(actor),bg:c[0],fg:c[1],gate:t(gate),gateStyle:gs,hasArrow:arrow});
const FLOWS={
 job:{name:t("Job Card Lifecycle"),desc:t("From vehicle arrival to keys handed back. Six states, three of them gated."),
  steps:[
   step("Car","Check-In","Service Advisor",O,"Vehicle + customer required",gateGate,true),
   step("SearchCheck","Inspection","Technician",C,"Photos required",gateGate,true),
   step("FileText","Estimate","Service Advisor",B,"Customer approval",gateSign,true),
   step("Wrench","Repair","Technician",B,"Parts allocated",gateGate,true),
   step("CheckCircle","Quality Check","QC / Senior Tech",C,"Checklist 100%",gateGate,true),
   step("Truck","Delivery","Service Advisor",N,"Signature + payment",gateSign,false)],
  transitions:[
   {from:t("Check-In"),to:t("Inspection"),rule:t("Bay and technician assigned"),who:t("Service Advisor, Manager")},
   {from:t("Inspection"),to:t("Estimate"),rule:t("At least one inspection photo attached"),who:t("Technician")},
   {from:t("Estimate"),to:t("Repair"),rule:t("Customer approved in portal, app, or on signature pad"),who:t("Customer, or Advisor on their behalf")},
   {from:t("Repair"),to:t("Waiting Parts"),rule:t("Any line item unavailable in stock"),who:t("Technician (automatic)")},
   {from:t("Repair"),to:t("Quality Check"),rule:t("All labour lines marked complete"),who:t("Technician")},
   {from:t("Quality Check"),to:t("Repair"),rule:t("QC failed — returns to the same technician with notes"),who:t("QC, Manager")},
   {from:t("Quality Check"),to:t("Delivery"),rule:t("All checklist items passed"),who:t("QC, Manager")},
   {from:t("Delivery"),to:t("Closed"),rule:t("Customer signature captured and invoice settled or on account"),who:t("Service Advisor")}],
  roles:[
   {role:t("Service Advisor"),can:t("Create job cards, build estimates, take approvals, deliver vehicles. Cannot pass QC."),icon:"Headphones",iconStyle:ic(C[0],C[1])},
   {role:t("Technician"),can:t("Move only their assigned jobs between Inspection, Repair and Waiting Parts. Cannot edit prices."),icon:"Wrench",iconStyle:ic(B[0],B[1])},
   {role:t("QC / Senior Tech"),can:t("Pass or fail quality checks and return jobs with notes. Cannot alter the estimate."),icon:"CheckCircle",iconStyle:ic(N[0],N[1])},
   {role:t("Manager"),can:t("Override any transition, reassign technicians, and approve estimates above the advisor limit."),icon:"Crown",iconStyle:ic(O[0],O[1])}],
  effects:[
   {on:t("On Check-In"),does:t("Vehicle mileage recorded, WhatsApp confirmation sent, bay marked occupied."),icon:"MessageCircle"},
   {on:t("On Estimate approved"),does:t("Parts reserved from stock; a requisition is raised for anything below reorder level."),icon:"Package"},
   {on:t("On QC pass"),does:t("Draft ZATCA e-invoice generated with 15% VAT and a QR code."),icon:"Receipt"},
   {on:t("On Delivery"),does:t("Signature stored on the job card, bay released, satisfaction survey queued for 24h later."),icon:"PenTool"}],
  edges:[
   t("Customer declines the estimate → job moves to Declined, parts reservations release, vehicle is scheduled for collection."),
   t("Parts delayed beyond the promised date → customer is notified automatically and the promised date is recalculated."),
   t("QC fails twice on the same job → escalates to the Manager and blocks a third self-certification."),
   t("Vehicle collected before payment → job closes as On Account and appears in the receivables ageing report.")]},
 est:{name:t("Estimate Approval"),desc:t("Quote to authorised work, with the approval limits that decide who can sign."),
  steps:[
   step("FilePlus","Draft","Service Advisor",G,"Editable",gateAuto,true),
   step("Calculator","Priced","Service Advisor",C,"Parts + labour costed",gateGate,true),
   step("UserCheck","Internal Review","Manager",O,"Above SAR 5,000 only",gateGate,true),
   step("Send","Sent","System",B,"Customer notified",gateAuto,true),
   step("ThumbSup","Approved","Customer",B,"Signature or OTP",gateSign,false)],
  transitions:[
   {from:t("Draft"),to:t("Priced"),rule:t("Every line has a part or labour rate attached"),who:t("Service Advisor")},
   {from:t("Priced"),to:t("Sent"),rule:t("Total at or below SAR 5,000 — advisor may send directly"),who:t("Service Advisor")},
   {from:t("Priced"),to:t("Internal Review"),rule:t("Total above SAR 5,000 requires a manager"),who:t("System (automatic)")},
   {from:t("Internal Review"),to:t("Sent"),rule:t("Manager approves the pricing and discount"),who:t("Manager, Owner")},
   {from:t("Sent"),to:t("Approved"),rule:t("Customer signs on the pad, in the app, or confirms an SMS OTP"),who:t("Customer")},
   {from:t("Sent"),to:t("Revised"),rule:t("Customer requests changes — a new version is created, history kept"),who:t("Customer, Advisor")},
   {from:t("Sent"),to:t("Declined"),rule:t("Customer rejects, or no response within 72 hours"),who:t("Customer, or system timeout")}],
  roles:[
   {role:t("Service Advisor"),can:t("Draft, price and send estimates up to SAR 5,000. May apply discounts up to 5%."),icon:"Headphones",iconStyle:ic(C[0],C[1])},
   {role:t("Manager"),can:t("Approve estimates above SAR 5,000 and discounts up to 15%."),icon:"Briefcase",iconStyle:ic(B[0],B[1])},
   {role:t("Owner"),can:t("Approve any amount and any discount. Only role that can waive labour entirely."),icon:"Crown",iconStyle:ic(O[0],O[1])},
   {role:t("Customer"),can:t("Approve, request a revision, or decline. Cannot see internal cost or margin."),icon:"User",iconStyle:ic(G[0],G[1])}],
  effects:[
   {on:t("On Sent"),does:t("WhatsApp and email issued with a signed link valid for 72 hours."),icon:"Send"},
   {on:t("On Approved"),does:t("Job card unblocks to Repair, parts are reserved, approval PDF attached to the record."),icon:"Lock"},
   {on:t("On Revised"),does:t("Version number increments; the customer always sees the latest, staff can view the diff."),icon:"GitBranch"},
   {on:t("On Declined"),does:t("Reason logged against the customer record and surfaced in the lost-work report."),icon:"XCircle"}],
  edges:[
   t("Link expires unopened → one reminder is sent, then the estimate lapses to Expired rather than Declined."),
   t("Customer approves only part of the work → advisor splits it into an approved estimate and a deferred one."),
   t("Price changes after approval → requires re-approval; work is blocked until the customer signs again."),
   t("Fleet accounts with a standing PO skip customer approval and go straight to Repair under the contract terms.")]}
};
const flow=FLOWS[pick];
const hS=(a)=>"height:40px;padding:0 "+(a==="center"?"12px":"20px")+";text-align:"+a+";font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const trCols=[[t("From"),"start"],["","center"],[t("To"),"start"],[t("Rule & who can do it"),"start"]].map(c=>({label:c[0],style:hS(c[1])}));
const extra={flowTabs,flow,trCols,
 t:{title:t("Flow Specification"),sub:t("The two flows that carry the most money and the most disputes. Each state, the gate that guards it, who may cross it, what fires automatically, and how it breaks."),
 transitions:t("State Transitions"),permissions:t("Who Can Do What"),sideEffects:t("Automatic Side Effects"),edgeCases:t("Edge Cases")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Flow Spec" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)", position: "sticky", top: "0", zIndex: "10" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "28px", height: "28px", objectFit: "contain" }} />
            <span style={{ fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
              SALIS AUTO
            </span>
          </div>
          <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            ·
          </span>
          <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-body)" }}>
            {V.t?.title}
          </span>
          <div style={{ flex: "1" }} />
          <button onClick={V.toggleLang} style={{ height: "32px", padding: "0 10px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
            <Icon name="Globe" size="14" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1240px", margin: "0 auto" }}>
          <div>
            <h2 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <p style={{ margin: "7px 0 0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "700px", textWrap: "pretty" }}>
              {V.t?.sub}
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            {list(V.flowTabs).map((ft: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={ft?.click} style={css(ft?.style)}>
                  <Icon name={ft?.icon} size="14" />
                  {ft?.label}
                </button>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
            <h3 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.flow?.name}
            </h3>
            <p style={{ margin: "0 0 22px", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.flow?.desc}
            </p>
            <div className={"hscroll"} style={{ display: "flex", alignItems: "flex-start", gap: "0", overflowX: "auto", paddingBottom: "6px" }}>
              {list(V.flow?.steps).map((s: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", alignItems: "flex-start", flexShrink: "0" }}>
                    <div style={{ width: "168px", display: "flex", flexDirection: "column", alignItems: "center", gap: "9px", textAlign: "center" }}>
                      <span style={css(`width:42px;height:42px;border-radius:12px;background:${s?.bg ?? ""};color:${s?.fg ?? ""};display:flex;align-items:center;justify-content:center`)}>
                        <Icon name={s?.icon} size="19" />
                      </span>
                      <div>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {s?.label}
                        </p>
                        <p style={{ margin: "3px 0 0", fontSize: "11px", color: "var(--text-muted)", lineHeight: "1.5" }}>
                          {s?.actor}
                        </p>
                      </div>
                      <span style={css(s?.gateStyle)}>
                        {s?.gate}
                      </span>
                    </div>
                    {s?.hasArrow ? (
                      <>
                        <div style={{ width: "26px", display: "flex", alignItems: "center", justifyContent: "center", paddingTop: "14px" }}>
                          <Icon name="ArrowRight" size="15" style={{ color: "var(--border-strong)" }} />
                        </div>
                      </>
                    ) : null}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: "24px", alignItems: "start" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "15px 20px", borderBottom: "1px solid var(--border-default)" }}>
                <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.transitions}
                </h3>
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-ui)", fontSize: "13px", color: "var(--text-primary)" }}>
                <thead>
                  <tr>
                    {list(V.trCols).map((c: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <th style={css(c?.style)}>
                          {c?.label}
                        </th>
                      </React.Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list(V.flow?.transitions).map((tr: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={{ transition: "background .15s" }}>
                        <td style={{ padding: "11px 20px", borderBottom: "1px solid var(--border-default)", fontSize: "12px", color: "var(--text-muted)" }}>
                          {tr?.from}
                        </td>
                        <td style={{ padding: "11px 12px", borderBottom: "1px solid var(--border-default)", textAlign: "center" }}>
                          <Icon name="ArrowRight" size="13" style={{ color: "var(--salis-blue)" }} />
                        </td>
                        <td style={{ padding: "11px 12px", borderBottom: "1px solid var(--border-default)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {tr?.to}
                        </td>
                        <td style={{ padding: "11px 20px", borderBottom: "1px solid var(--border-default)" }}>
                          <p style={{ margin: "0", fontSize: "12px", color: "var(--text-body)" }}>
                            {tr?.rule}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {tr?.who}
                          </p>
                        </td>
                      </tr>
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ margin: "0 0 14px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.permissions}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
                  {list(V.flow?.roles).map((r: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                        <span style={css(r?.iconStyle)}>
                          <Icon name={r?.icon} size="14" />
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {r?.role}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)", lineHeight: "1.55" }}>
                            {r?.can}
                          </p>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ margin: "0 0 14px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.sideEffects}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {list(V.flow?.effects).map((e: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", gap: "9px", padding: "11px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                        <Icon name={e?.icon} size="14" style={{ color: "var(--salis-blue)", flexShrink: "0", marginTop: "1px" }} />
                        <div>
                          <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {e?.on}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)", lineHeight: "1.55" }}>
                            {e?.does}
                          </p>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid rgba(249,115,22,.25)", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ margin: "0 0 14px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.edgeCases}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "9px" }}>
                  {list(V.flow?.edges).map((ed: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", gap: "9px" }}>
                        <Icon name="AlertTriangle" size="13" style={{ color: "#F97316", flexShrink: "0", marginTop: "2px" }} />
                        <p style={{ margin: "0", fontSize: "12px", color: "var(--text-body)", lineHeight: "1.55" }}>
                          {ed}
                        </p>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(FlowSpec);
