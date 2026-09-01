/**
 * UIFormValidation — GENERATED from project/UI.FormValidation.dc.html by tools/dc2tsx.mjs.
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

class UIFormValidation extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const B='1px solid var(--border-default)',E='1.5px solid #F97316',OK='1.5px solid var(--salis-blue)';
const base="height:44px;border-radius:9px;padding:0 13px;font-size:14px;color:var(--text-primary);outline:none;background:var(--surface-inset);box-sizing:border-box;transition:border-color .15s,box-shadow .15s;width:100%";
const tagN=pill("rgba(100,116,139,.1)","#64748B"),tagE=pill("rgba(249,115,22,.12)","#F97316"),tagO=pill("rgba(10,94,215,.1)","#0A5ED7");
const fields=[
 {label:t("Default"),tag:t("rest"),tagStyle:tagN,required:false,value:"",ph:t("Enter a value"),cls:"",style:base+";border:"+B,hasIcon:false,icon:"",iconColor:"",hasMsg:false,msg:"",msgColor:"",msgIcon:"",ro:false},
 {label:t("Focused"),tag:t("focus"),tagStyle:tagO,required:false,value:"Toyota Camry 2022",ph:"",cls:"",style:base+";border:"+OK+";box-shadow:0 0 0 3px rgba(10,94,215,.12)",hasIcon:false,icon:"",iconColor:"",hasMsg:true,msg:t("Helper text sits below the field and explains the expected format."),msgColor:"var(--text-muted)",msgIcon:"Info",ro:false},
 {label:t("Valid"),tag:t("valid"),tagStyle:tagO,required:true,value:"+966 55 210 4471",ph:"",cls:"",style:base+";border:"+B+";font-family:var(--font-mono)",hasIcon:true,icon:"Check",iconColor:"var(--salis-blue)",hasMsg:true,msg:t("Verified with the customer record."),msgColor:"var(--salis-blue)",msgIcon:"Check",ro:false},
 {label:t("Error"),tag:t("invalid"),tagStyle:tagE,required:true,value:"3104",cls:"err",ph:"",style:base+";border:"+E+";font-family:var(--font-mono)",hasIcon:true,icon:"AlertCircle",iconColor:"#F97316",hasMsg:true,msg:t("VAT number must be 15 digits and start with 3."),msgColor:"#F97316",msgIcon:"AlertCircle",ro:false},
 {label:t("Read-only"),tag:t("locked"),tagStyle:tagN,required:false,value:"JC-A3F8B2C1",ph:"",cls:"",style:base+";border:"+B+";font-family:var(--font-mono);color:var(--text-muted);cursor:not-allowed;opacity:.7",hasIcon:true,icon:"Lock",iconColor:"var(--text-muted)",hasMsg:true,msg:t("Generated automatically and cannot be edited."),msgColor:"var(--text-muted)",msgIcon:"Lock",ro:true}
];
const rules=[
 {label:t("At least 8 characters"),icon:"Check",bg:"rgba(10,94,215,.12)",fg:"#0A5ED7",textColor:"var(--text-body)"},
 {label:t("One uppercase letter"),icon:"Check",bg:"rgba(10,94,215,.12)",fg:"#0A5ED7",textColor:"var(--text-body)"},
 {label:t("One number"),icon:"Check",bg:"rgba(10,94,215,.12)",fg:"#0A5ED7",textColor:"var(--text-body)"},
 {label:t("One special character"),icon:"X",bg:"rgba(249,115,22,.12)",fg:"#F97316",textColor:"var(--text-muted)"}
];
const toasts=[
 {title:t("Customer saved"),body:t("Layla Al-Sulaiman was added and can now be booked."),icon:"CheckCircle",fg:"#0A5ED7",bg:"rgba(10,94,215,.05)",border:"rgba(10,94,215,.2)"},
 {title:t("Check the highlighted fields"),body:t("Two fields need attention before this form can be saved."),icon:"AlertTriangle",fg:"#F97316",bg:"rgba(249,115,22,.05)",border:"rgba(249,115,22,.2)"},
 {title:t("Draft saved automatically"),body:t("Your changes are kept for 7 days if you leave this page."),icon:"Save",fg:"#64748B",bg:"var(--surface-inset)",border:"var(--border-default)"}
];
const errBanner={pill:"2 "+t("errors"),pillStyle:tagE};
const extra={fields,rules,toasts,errBanner,
 t:{title:t("Form Validation"),sub:t("Field states, inline rules, a summary banner and result toasts. Errors use Action Orange, success and focus use blue — never green or red."),
 fieldStates:t("Field States"),formEx:t("Add Customer"),bannerTitle:t("Check the highlighted fields"),bannerBody:t("Phone number and email address are not in a valid format. Fix them to continue."),
 fName:t("Full Name"),fPhone:t("Phone"),fEmail:t("Email"),fVat:t("VAT Registration #"),fNotes:t("Notes"),phNotes:t("Anything the workshop should know about this customer"),
 okName:t("Looks good."),errPhone:t("Enter a Saudi mobile number, e.g. +966 5X XXX XXXX."),errEmail:t("Enter a complete email address."),hintVat:t("Optional. Required only for VAT-registered business customers."),
 requiredNote:t("* Required fields"),cancel:t("Cancel"),save:t("Save Customer"),
 inlineRules:t("Live Rule Checklist"),toasts:t("Result Toasts"),errors:t("errors")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Form Validation" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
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
        <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
          <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h2>
          <p style={{ margin: "-14px 0 0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "660px", textWrap: "pretty" }}>
            {V.t?.sub}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: "24px", alignItems: "start" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "22px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "18px" }}>
              <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.fieldStates}
              </h3>
              {list(V.fields).map((f: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {f?.label}
                      {f?.required ? (
                        <>
                          <span style={{ color: "var(--salis-orange)" }}>
                            *
                          </span>
                        </>
                      ) : null}
                      <span style={{ flex: "1" }} />
                      <span style={css(f?.tagStyle)}>
                        {f?.tag}
                      </span>
                    </label>
                    <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <input value={f?.value ?? ""} placeholder={f?.ph} readOnly={f?.ro} className={f?.cls} style={css(f?.style)} />
                      {f?.hasIcon ? (
                        <>
                          <span style={css(`position:absolute;inset-inline-end:11px;display:flex;color:${f?.iconColor ?? ""};pointer-events:none`)}>
                            <Icon name={f?.icon} size="15" />
                          </span>
                        </>
                      ) : null}
                    </span>
                    {f?.hasMsg ? (
                      <>
                        <span style={css(`display:flex;align-items:flex-start;gap:5px;font-size:11px;color:${f?.msgColor ?? ""};line-height:1.5`)}>
                          <Icon name={f?.msgIcon} size="12" style={{ flexShrink: "0", marginTop: "1px" }} />
                          {f?.msg}
                        </span>
                      </>
                    ) : null}
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                <div style={{ padding: "16px 22px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                    <Icon name="UserPlus" size="15" />
                  </span>
                  <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.formEx}
                  </h3>
                  <span style={{ flex: "1" }} />
                  <span style={css(V.errBanner?.pillStyle)}>
                    {V.errBanner?.pill}
                  </span>
                </div>
                <div style={{ padding: "16px 22px 0" }}>
                  <div style={{ display: "flex", gap: "9px", padding: "12px 14px", borderRadius: "10px", background: "rgba(249,115,22,.06)", border: "1px solid rgba(249,115,22,.22)" }}>
                    <Icon name="AlertTriangle" size="15" style={{ color: "#F97316", flexShrink: "0", marginTop: "1px" }} />
                    <div>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "#F97316" }}>
                        {V.t?.bannerTitle}
                      </p>
                      <p style={{ margin: "3px 0 0", fontSize: "12px", color: "var(--text-body)", lineHeight: "1.55" }}>
                        {V.t?.bannerBody}
                      </p>
                    </div>
                  </div>
                </div>
                <div style={{ padding: "20px 22px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.fName}
                      <span style={{ color: "var(--salis-orange)" }}>
                        *
                      </span>
                    </label>
                    <input value="Layla Al-Sulaiman" readOnly style={{ height: "44px", borderRadius: "9px", padding: "0 13px", fontSize: "14px", color: "var(--text-primary)", outline: "none", background: "var(--surface-inset)", boxSizing: "border-box", transition: "border-color .15s,box-shadow .15s", width: "100%", border: "1px solid var(--border-default)" }} />
                    <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "var(--salis-blue)" }}>
                      <Icon name="Check" size="12" />
                      {V.t?.okName}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.fPhone}
                      <span style={{ color: "var(--salis-orange)" }}>
                        *
                      </span>
                    </label>
                    <input value="05 5210" dir="ltr" readOnly className={"err"} style={{ height: "44px", borderRadius: "9px", padding: "0 13px", fontSize: "14px", color: "var(--text-primary)", outline: "none", background: "var(--surface-inset)", boxSizing: "border-box", transition: "border-color .15s,box-shadow .15s", width: "100%", border: "1.5px solid #F97316", fontFamily: "var(--font-mono)" }} />
                    <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "#F97316" }}>
                      <Icon name="AlertCircle" size="12" />
                      {V.t?.errPhone}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.fEmail}
                    </label>
                    <input value="layla@" readOnly className={"err"} style={{ height: "44px", borderRadius: "9px", padding: "0 13px", fontSize: "14px", color: "var(--text-primary)", outline: "none", background: "var(--surface-inset)", boxSizing: "border-box", transition: "border-color .15s,box-shadow .15s", width: "100%", border: "1.5px solid #F97316" }} />
                    <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "#F97316" }}>
                      <Icon name="AlertCircle" size="12" />
                      {V.t?.errEmail}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.fVat}
                    </label>
                    <input value="3104567890" dir="ltr" readOnly style={{ height: "44px", borderRadius: "9px", padding: "0 13px", fontSize: "14px", color: "var(--text-primary)", outline: "none", background: "var(--surface-inset)", boxSizing: "border-box", transition: "border-color .15s,box-shadow .15s", width: "100%", border: "1px solid var(--border-default)", fontFamily: "var(--font-mono)" }} />
                    <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "var(--text-muted)" }}>
                      <Icon name="Info" size="12" />
                      {V.t?.hintVat}
                    </span>
                  </div>
                  <div style={{ gridColumn: "1/-1", display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.fNotes}
                    </label>
                    <textarea rows="2" placeholder={V.t?.phNotes} style={{ borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "11px 13px", fontSize: "14px", color: "var(--text-primary)", outline: "none", resize: "vertical", fontFamily: "var(--font-ui)", transition: "border-color .15s,box-shadow .15s" }} />
                    <span style={{ display: "flex", justifyContent: "flex-end", fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                      0 / 500
                    </span>
                  </div>
                </div>
                <div style={{ padding: "14px 22px", borderTop: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    {V.t?.requiredNote}
                  </span>
                  <span style={{ flex: "1" }} />
                  <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                    {V.t?.cancel}
                  </button>
                  <button disabled={true} style={{ height: "38px", padding: "0 18px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", opacity: ".5", cursor: "not-allowed" }}>
                    {V.t?.save}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.inlineRules}
                  </h3>
                  {list(V.rules).map((r: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(`width:17px;height:17px;border-radius:5px;background:${r?.bg ?? ""};color:${r?.fg ?? ""};display:flex;align-items:center;justify-content:center;flex-shrink:0`)}>
                          <Icon name={r?.icon} size="10" />
                        </span>
                        <span style={css(`font-size:12px;color:${r?.textColor ?? ""}`)}>
                          {r?.label}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.toasts}
                  </h3>
                  {list(V.toasts).map((to: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={css(`display:flex;gap:10px;padding:12px 13px;border-radius:10px;background:${to?.bg ?? ""};border:1px solid ${to?.border ?? ""}`)}>
                        <Icon name={to?.icon} size="15" style={css(`color:${to?.fg ?? ""};flex-shrink:0;margin-top:1px`)} />
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {to?.title}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)", lineHeight: "1.5" }}>
                            {to?.body}
                          </p>
                        </div>
                        <button style={{ width: "22px", height: "22px", border: "none", borderRadius: "5px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                          <Icon name="X" size="12" />
                        </button>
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

export default withScreenRuntime(UIFormValidation);
