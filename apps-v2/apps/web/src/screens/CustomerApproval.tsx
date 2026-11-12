/**
 * CustomerApproval — GENERATED from project/CustomerApproval.dc.html by tools/dc2tsx.mjs.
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

class CustomerApproval extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,D:null,off:[],signed:false,otp:"",verified:false,toast:null,narrow:false,stamp:""};
  componentDidMount(){
    import("@/dc/gms").then(m=>this.setState({D:m}));
    this._mq=window.matchMedia("(max-width:880px)");
    this._onMq=()=>this.setState({narrow:this._mq.matches});
    this._onMq(); this._mq.addEventListener("change",this._onMq);
  }
  componentWillUnmount(){ if(this._mq) this._mq.removeEventListener("change",this._onMq); clearTimeout(this._tt); }
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar", D=this.state.D, AR=(D&&D.AR)||{}, t=s=>rtl?(AR[s]||s):s;
    const LINES=(D&&D.APPROVAL_LINES)||[];
    const off=this.state.off, isOn=id=>!off.includes(id);
    const sar=n=>"SAR "+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});

    const URG={critical:[t("Critical"),"#F97316","rgba(249,115,22,.13)"],due:[t("Due now"),"#0BB3FF","rgba(11,179,255,.13)"],advisory:[t("Advisory"),"var(--text-muted)","rgba(100,116,139,.13)"]};
    const lines=LINES.map((l,i)=>{
      const on=isOn(l.id), u=URG[l.urgency]||URG.advisory, note=rtl?l.ar_note:l.note;
      return {item:rtl?l.ar:l.item, on, isLabour:l.kind==="labour",
        hasNote:!!note, note,
        urgLabel:u[0],
        urgPill:"padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:600;font-family:var(--font-action);background:"+u[2]+";color:"+u[1],
        total:sar(l.qty*l.unit), qtyLabel:l.qty+" × "+sar(l.unit),
        rowStyle:"display:flex;align-items:flex-start;gap:11px;padding:13px 18px;transition:background .15s ease;"+(i?"border-top:1px solid var(--border-default);":"")+(on?"":"opacity:.5;"),
        cbStyle:"width:19px;height:19px;border-radius:5px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;margin-top:1px;transition:all .15s ease;"+(on?"background:var(--salis-gradient);border:none;color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
        toggle:()=>this.setState(s=>({off:s.off.includes(l.id)?s.off.filter(x=>x!==l.id):[...s.off,l.id]}))};
    });

    const chosen=LINES.filter(l=>isOn(l.id));
    const sub=chosen.reduce((a,l)=>a+l.qty*l.unit,0);
    const deferred=LINES.filter(l=>!isOn(l.id)).reduce((a,l)=>a+l.qty*l.unit,0);
    const vat=sub*0.15, grand=sub+vat;
    const row=(label,value,strong)=>({label,value,
      size:strong?"15px":"12.5px", weight:strong?"800":"500",
      labelColor:strong?"var(--text-heading)":"var(--text-muted)",
      valColor:strong?"var(--salis-blue)":"var(--text-heading)",
      rowStyle:"display:flex;align-items:baseline;justify-content:space-between;gap:12px;"+(strong?"padding-top:9px;border-top:1px solid var(--border-default)":"")});
    const totals=[row(t("Subtotal"),sar(sub)),row(t("VAT")+" 15%",sar(vat)),
      ...(deferred>0?[row(t("Deferred"),"− "+sar(deferred))]:[]),row(t("Total due"),sar(grand),true)];

    const otp=this.state.otp, verified=this.state.verified;
    const otpBoxes=[0,1,2,3].map(i=>({v:otp[i]||"",
      style:"flex:1;height:40px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;font-family:var(--font-mono,monospace);font-variant-numeric:tabular-nums;"+(verified?"background:rgba(10,94,215,.09);border:1.5px solid var(--salis-blue);color:var(--salis-blue)":otp[i]?"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-heading)":"background:var(--surface-inset);border:1.5px solid var(--border-default);color:var(--text-muted)")}));

    const signed=this.state.signed, ready=signed&&verified&&chosen.length>0;
    const blocked=!signed?t("Sign above to enable approval"):!verified?t("Verify the code sent to your phone"):chosen.length===0?t("Select at least one line to approve"):"";

    const STEPS=[[t("Review"),true],[t("Sign"),signed],[t("Confirm"),ready]];
    const steps=STEPS.map(([label,done])=>({label,
      icon:done?"CheckCircle2":"Circle",
      fg:done?"var(--salis-blue)":"var(--text-muted)",
      bar:done?"var(--salis-gradient)":"var(--border-default)"}));

    const toast=this.state.toast;
    const fire=(title,desc,err)=>{clearTimeout(this._tt);this.setState({toast:{title,desc,err:!!err}});this._tt=setTimeout(()=>this.setState({toast:null}),3400);};

    return{
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      cols:this.state.narrow?"1fr":"1fr minmax(290px,330px)",
      t:{branch:t("Riyadh Main")+" · "+t("Service Advisor"),secure:t("Secure link"),
        estimate:t("Estimate"),validUntil:t("Valid until 28 Jul 2026"),hoursLeft:t("41 hours left"),
        vehicle:t("Vehicle"),advisor:t("Your advisor"),advisorName:t("Noura Al-Qahtani"),
        linesH:t("What we found"),linesSub:t("Untick anything you would rather defer to a later visit."),
        all:t("Select all"),criticalOnly:t("Critical only"),labour:t("Labour"),
        signH:t("Your signature"),signSub:t("Signing confirms you authorise the ticked work at the price shown. A signed PDF is emailed to you and attached to the job card."),
        signHint:t("Tap or click to sign"),clear:t("Clear"),legal:t("Legally binding e-signature"),
        summary:t("Summary"),deferNote:t("Deferred items stay on your vehicle record and we will remind you at the next service."),
        otpH:t("Confirm it's you"),otpSub:t("We sent a 4-digit code to +966 55 ••• 8890."),
        requestChange:t("Request changes"),decline:t("Decline")},
      steps,lines,totals,otpBoxes,
      signed,notSigned:!signed,sigName:t("Khalid Al-Amri"),sigStamp:this.state.stamp,
      sigBorder:signed?"var(--salis-blue)":"var(--border-strong)",
      sign:()=>{ if(signed) return;
        const d=new Date();
        this.setState({signed:true,stamp:d.toISOString().slice(0,16).replace("T"," ")+" · IP 89.108.24.11"});
        fire(t("Signature captured"),t("Now confirm the code sent to your phone."));},
      clearSig:()=>this.setState({signed:false,stamp:""}),
      selectAll:()=>this.setState({off:[]}),
      selectCritical:()=>this.setState({off:LINES.filter(l=>l.urgency!=="critical").map(l=>l.id)}),
      verifyOtp:()=>{ if(verified){this.setState({verified:false,otp:""});return;}
        this.setState({otp:"4813",verified:true}); fire(t("Code verified"),t("You can now approve the work."));},
      otpBtnLabel:verified?t("Use a different code"):t("Enter demo code"),
      cantApprove:!ready,
      approveIcon:ready?"CheckCircle2":"Lock",
      approveLabel:ready?t("Approve")+" · "+sar(grand):t("Approve work"),
      approveStyle:"width:100%;height:46px;border-radius:10px;border:none;display:flex;align-items:center;justify-content:center;gap:8px;font-family:var(--font-action);font-size:14px;font-weight:700;transition:all .2s ease;"+(ready?"background:var(--salis-gradient);color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(10,94,215,.3);animation:pulseRing 2s infinite":"background:var(--surface-inset);color:var(--text-muted);cursor:not-allowed"),
      blockReason:blocked,
      approve:()=>{ if(!ready) return; fire(t("Work approved"),t("Job card unblocked to Repair. Parts reserved and a signed PDF is on its way to you."));},
      requestChange:()=>fire(t("Change requested"),t("Noura will call you and issue a revised estimate. Version history is kept.")),
      decline:()=>fire(t("Estimate declined"),t("Your vehicle is scheduled for collection. Nothing has been charged."),true),
      hasToast:!!toast,toastTitle:toast?toast.title:"",toastDesc:toast?toast.desc:"",
      toastIcon:toast&&toast.err?"AlertCircle":"CheckCircle2",
      toastIconStyle:"padding:6px;border-radius:8px;display:flex;flex-shrink:0;"+(toast&&toast.err?"background:rgba(249,115,22,.13);color:#F97316":"background:rgba(10,94,215,.12);color:var(--salis-blue)"),
      closeToast:()=>this.setState({toast:null})
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Customer Approval" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "13px 20px", display: "flex", alignItems: "center", gap: "11px", position: "sticky", top: "0", zIndex: "20", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "9px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name="Car" size="15" style={{ color: "#fff" }} />
          </div>
          <div style={{ minWidth: "0", flex: "1" }}>
            <p style={{ margin: "0", fontSize: "13px", fontWeight: "800", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              SALIS AUTO
            </p>
            <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {V.t?.branch}
            </p>
          </div>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "11px", fontWeight: "600", fontFamily: "var(--font-action)", flexShrink: "0" }}>
            <Icon name="ShieldCheck" size="12" />
            {V.t?.secure}
          </span>
          <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ height: "30px", padding: "0 9px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", flexShrink: "0" }}>
            <Icon name="Globe" size="12" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "30px", height: "30px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="14" />
          </button>
        </header>
        <div style={{ maxWidth: "1180px", margin: "0 auto", padding: "20px 18px 40px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
            {list(V.steps).map((s: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "5px" }}>
                  <div style={css(`height:4px;border-radius:9999px;background:${s?.bar ?? ""}`)} />
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <Icon name={s?.icon} size="12" style={css(`color:${s?.fg ?? ""};flex-shrink:0`)} />
                    <span style={css(`font-size:11px;font-weight:600;color:${s?.fg ?? ""};font-family:var(--font-action);white-space:nowrap;overflow:hidden;text-overflow:ellipsis`)}>
                      {s?.label}
                    </span>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ padding: "16px 18px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "flex-start" }}>
            <div style={{ minWidth: "180px", flex: "1" }}>
              <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                {V.t?.estimate}
              </p>
              <p style={{ margin: "3px 0 0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" }}>
                <span dir="ltr">
                  EST-2026-0418
                </span>
              </p>
              <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                {V.t?.validUntil}
                {" · "}
                <span style={{ fontWeight: "600", color: "#F97316" }}>
                  {V.t?.hoursLeft}
                </span>
              </p>
            </div>
            <div style={{ minWidth: "150px" }}>
              <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                {V.t?.vehicle}
              </p>
              <p style={{ margin: "3px 0 0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                Toyota Camry 2021
              </p>
              <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: "var(--text-muted)", fontFamily: "var(--font-mono,monospace)" }}>
                RUH 4821 · 58,420 km
              </p>
            </div>
            <div style={{ minWidth: "150px" }}>
              <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                {V.t?.advisor}
              </p>
              <p style={{ margin: "3px 0 0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.advisorName}
              </p>
              <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: "var(--text-muted)", fontFamily: "var(--font-mono,monospace)" }}>
                <span dir="ltr">
                  +966 55 214 8890
                </span>
              </p>
            </div>
          </div>
          <div style={css(`display:grid;grid-template-columns:${V.cols ?? ""};gap:16px;align-items:start`)}>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px", minWidth: "0" }}>
              <div style={{ borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                <div style={{ padding: "14px 18px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                  <div>
                    <p style={{ margin: "0", fontSize: "15px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                      {V.t?.linesH}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                      {V.t?.linesSub}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "7px" }}>
                    <button onClick={V.selectAll} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "30px", padding: "0 11px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontSize: "11.5px", fontWeight: "600", color: "var(--text-body)", fontFamily: "var(--font-action)" }}>
                      {V.t?.all}
                    </button>
                    <button onClick={V.selectCritical} className={cx(undefined, pseudo("hover", "border-color:#F97316;color:#F97316"))} style={{ height: "30px", padding: "0 11px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontSize: "11.5px", fontWeight: "600", color: "var(--text-body)", fontFamily: "var(--font-action)" }}>
                      {V.t?.criticalOnly}
                    </button>
                  </div>
                </div>
                {list(V.lines).map((l: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(l?.rowStyle)}>
                      <button onClick={l?.toggle} aria-label="Toggle line" style={css(l?.cbStyle)}>
                        {l?.on ? (
                          <>
                            <Icon name="Check" size="12" strokeWidth={"3"} />
                          </>
                        ) : null}
                      </button>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
                          <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {l?.item}
                          </p>
                          <span style={css(l?.urgPill)}>
                            {l?.urgLabel}
                          </span>
                          {l?.isLabour ? (
                            <>
                              <span style={{ padding: "1px 6px", borderRadius: "9999px", background: "rgba(100,116,139,.14)", color: "var(--text-muted)", fontSize: "10px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                                {V.t?.labour}
                              </span>
                            </>
                          ) : null}
                        </div>
                        {l?.hasNote ? (
                          <>
                            <p style={{ margin: "3px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                              {l?.note}
                            </p>
                          </>
                        ) : null}
                      </div>
                      <div style={{ textAlign: "end", flexShrink: "0" }}>
                        <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "700", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" }}>
                          {l?.total}
                        </p>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
                          {l?.qtyLabel}
                        </p>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ padding: "15px 18px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <p style={{ margin: "0 0 11px", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                  {V.t?.signH}
                </p>
                <p style={{ margin: "0 0 12px", fontSize: "12.5px", lineHeight: "1.55", color: "var(--text-muted)", textWrap: "pretty" }}>
                  {V.t?.signSub}
                </p>
                <div onClick={V.sign} style={css(`position:relative;border:1.5px dashed ${V.sigBorder ?? ""};border-radius:11px;background:var(--surface-inset);height:150px;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:crosshair`)}>
                  {V.signed ? (
                    <>
                      <div style={{ textAlign: "center" }}>
                        <p style={{ margin: "0", fontFamily: "'Brush Script MT',cursive", fontSize: "38px", color: "var(--salis-blue)", lineHeight: "1" }}>
                          {V.sigName}
                        </p>
                        <p style={{ margin: "6px 0 0", fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-mono,monospace)" }}>
                          {V.sigStamp}
                        </p>
                      </div>
                    </>
                  ) : null}
                  {V.notSigned ? (
                    <>
                      <div style={{ textAlign: "center", pointerEvents: "none" }}>
                        <Icon name="PenTool" size="24" style={{ color: "var(--text-muted)", opacity: ".5" }} />
                        <p style={{ margin: "7px 0 0", fontSize: "12.5px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.signHint}
                        </p>
                      </div>
                    </>
                  ) : null}
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginTop: "10px", flexWrap: "wrap" }}>
                  <button onClick={V.clearSig} className={cx(undefined, pseudo("hover", "border-color:#F97316;color:#F97316"))} style={{ height: "30px", padding: "0 11px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontSize: "11.5px", fontWeight: "600", color: "var(--text-muted)", fontFamily: "var(--font-action)", display: "flex", alignItems: "center", gap: "5px" }}>
                    <Icon name="Eraser" size="12" />
                    {V.t?.clear}
                  </button>
                  <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "5px" }}>
                    <Icon name="Lock" size="11" style={{ color: "var(--salis-blue)" }} />
                    {V.t?.legal}
                  </p>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", position: "sticky", top: "76px", minWidth: "0" }}>
              <div style={{ padding: "16px 18px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-lg)" }}>
                <p style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                  {V.t?.summary}
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {list(V.totals).map((tt: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={css(tt?.rowStyle)}>
                        {" "}
                        <span style={css(`font-size:${tt?.size ?? ""};font-weight:${tt?.weight ?? ""};color:${tt?.labelColor ?? ""}`)}>
                          {tt?.label}
                        </span>
                        {" "}
                        <span style={css(`font-size:${tt?.size ?? ""};font-weight:${tt?.weight ?? ""};color:${tt?.valColor ?? ""};font-variant-numeric:tabular-nums`)}>
                          {tt?.value}
                        </span>
                        {" "}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ marginTop: "13px", padding: "10px 12px", borderRadius: "10px", background: "rgba(10,94,215,.06)", display: "flex", gap: "8px" }}>
                  <Icon name="Info" size="13" style={{ color: "var(--salis-blue)", flexShrink: "0", marginTop: "1px" }} />
                  <p style={{ margin: "0", fontSize: "11.5px", lineHeight: "1.5", color: "var(--text-body)" }}>
                    {V.t?.deferNote}
                  </p>
                </div>
              </div>
              <div style={{ padding: "16px 18px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <p style={{ margin: "0 0 4px", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.otpH}
                </p>
                <p style={{ margin: "0 0 11px", fontSize: "11.5px", lineHeight: "1.5", color: "var(--text-muted)" }}>
                  {V.t?.otpSub}
                </p>
                <div style={{ display: "flex", gap: "7px" }}>
                  {list(V.otpBoxes).map((o: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <span style={css(o?.style)}>
                        {o?.v}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
                <button onClick={V.verifyOtp} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.07)"))} style={{ width: "100%", marginTop: "10px", height: "34px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)", fontFamily: "var(--font-action)" }}>
                  {V.otpBtnLabel}
                </button>
              </div>
              <button onClick={V.approve} disabled={V.cantApprove} style={css(V.approveStyle)}>
                {" "}
                <Icon name={V.approveIcon} size="16" />
                {V.approveLabel}
                {"\n        "}
              </button>
              <p style={{ margin: "0", textAlign: "center", fontSize: "11px", color: "var(--text-muted)", minHeight: "15px" }}>
                {V.blockReason}
              </p>
              <div style={{ display: "flex", gap: "8px" }}>
                <button onClick={V.requestChange} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ flex: "1", height: "38px", borderRadius: "9px", border: "1.5px solid var(--border-strong)", background: "var(--surface-card)", cursor: "pointer", fontSize: "12px", fontWeight: "600", color: "var(--text-body)", fontFamily: "var(--font-action)" }}>
                  {V.t?.requestChange}
                </button>
                <button onClick={V.decline} className={cx(undefined, pseudo("hover", "background:rgba(249,115,22,.07)"))} style={{ flex: "1", height: "38px", borderRadius: "9px", border: "1.5px solid rgba(249,115,22,.4)", background: "var(--surface-card)", cursor: "pointer", fontSize: "12px", fontWeight: "600", color: "#F97316", fontFamily: "var(--font-action)" }}>
                  {V.t?.decline}
                </button>
              </div>
            </div>
          </div>
        </div>
        {V.hasToast ? (
          <>
            <div style={{ position: "fixed", bottom: "20px", insetInlineEnd: "20px", zIndex: "100", display: "flex", alignItems: "flex-start", gap: "11px", background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "13px 15px", boxShadow: "var(--shadow-lg)", maxWidth: "330px", animation: "fadeUp .25s ease" }}>
              <span style={css(V.toastIconStyle)}>
                <Icon name={V.toastIcon} size="17" />
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "600", color: "var(--text-heading)" }}>
                  {V.toastTitle}
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "12px", lineHeight: "1.5", color: "var(--text-muted)" }}>
                  {V.toastDesc}
                </p>
              </div>
              <button onClick={V.closeToast} aria-label="Dismiss" style={{ border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", padding: "0", display: "flex", flexShrink: "0" }}>
                <Icon name="X" size="13" />
              </button>
            </div>
          </>
        ) : null}
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerApproval);
