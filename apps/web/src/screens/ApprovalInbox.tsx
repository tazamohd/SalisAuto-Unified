/**
 * ApprovalInbox — GENERATED from project/ApprovalInbox.dc.html by tools/dc2tsx.mjs.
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

class ApprovalInbox extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,D:null,filter:"all",done:[],deleg:false,toast:null};
  componentDidMount(){ import("@/dc/gms").then(m=>this.setState({D:m})); }
  componentWillUnmount(){ clearTimeout(this._tt); }
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar", D=this.state.D, AR=(D&&D.AR)||{}, t=s=>rtl?(AR[s]||s):s;
    const role=(D&&D.currentRole)?D.currentRole():"owner";
    const meta=(D&&D.roleMeta)?D.roleMeta(role):{label:"Owner / CEO",ar:"المالك",icon:"Crown",limit:null,color:"#0A5ED7"};
    const limit=meta.limit;
    const sar=n=>"SAR "+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});

    const QUEUE=[
      {ref:"EST-2026-0418",type:"Estimate",  icon:"FileText",  subject:"Brake overhaul · Toyota Camry 2021",       ar:"صيانة فرامل شاملة · تويوتا كامري 2021",   by:"Noura Al-Qahtani", ar_by:"نورة القحطاني", amount:8420,  hrs:3,  sod:false},
      {ref:"PO-2026-1142", type:"Purchase Order",icon:"ShoppingCart",subject:"Genuine brake components · Al-Jazira",ar:"قطع فرامل أصلية · الجزيرة",              by:"Yousef Al-Ghamdi",ar_by:"يوسف الغامدي",  amount:14600, hrs:7,  sod:true},
      {ref:"EST-2026-0421",type:"Estimate",  icon:"FileText",  subject:"Transmission service · Ford F-150",          ar:"خدمة ناقل الحركة · فورد F-150",           by:"Noura Al-Qahtani", ar_by:"نورة القحطاني", amount:3180,  hrs:11, sod:false},
      {ref:"JV-2026-0087", type:"Journal Entry",icon:"BookOpen", subject:"Q2 depreciation · Riyadh Main",           ar:"إهلاك الربع الثاني · الرياض الرئيسي",     by:"Hessa Al-Mutairi",ar_by:"حصة المطيري",   amount:26400, hrs:19, sod:true},
      {ref:"DSC-2026-0034",type:"Discount",  icon:"Percent",   subject:"12% goodwill · repeat QC failure",           ar:"خصم 12% كحسن نية · تكرار فشل الجودة",     by:"Faisal Al-Harbi", ar_by:"فيصل الحربي",   amount:1260,  hrs:26, sod:false},
      {ref:"PAY-2026-0455",type:"Payroll",   icon:"Wallet",    subject:"July payroll run · 34 employees",            ar:"مسير رواتب يوليو · 34 موظفاً",            by:"Reem Al-Dossari", ar_by:"ريم الدوسري",   amount:412000,hrs:41, sod:false}
    ];

    const done=this.state.done, f=this.state.filter;
    const over=q=>limit!==null&&q.amount>limit;
    const live=QUEUE.filter(q=>!done.includes(q.ref));
    const TABS=[["all",t("All")],["overLimit",t("Above my limit")],["sod",t("SoD flagged")],["old",t("Waiting over 24h")]];
    const tabs=TABS.map(([k,label])=>({label,pick:()=>this.setState({filter:k}),
      style:"flex-shrink:0;height:32px;padding:0 13px;border-radius:9999px;cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font-action);transition:all .15s ease;"+(f===k?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)")}));
    const shown=live.filter(q=>f==="all"||(f==="overLimit"&&over(q))||(f==="sod"&&q.sod)||(f==="old"&&q.hrs>24));

    const toast=this.state.toast;
    const fire=(title,desc,err)=>{clearTimeout(this._tt);this.setState({toast:{title,desc,err:!!err}});this._tt=setTimeout(()=>this.setState({toast:null}),3200);};

    const items=shown.map((q,idx)=>{
      const blocked=over(q), old=q.hrs>24;
      return {ref:q.ref, type:t(q.type), icon:q.icon,
        subject:rtl?q.ar:q.subject,
        meta:t("Raised by")+" "+(rtl?q.ar_by:q.by),
        amount:sar(q.amount), overLimit:blocked,
        age:q.hrs+" "+t("h waiting"),
        ageColor:old?"#F97316":"var(--text-muted)",
        typePill:"padding:1px 7px;border-radius:9999px;background:rgba(11,179,255,.12);color:#0BB3FF;font-size:10px;font-weight:600;font-family:var(--font-action)",
        icStyle:"width:32px;height:32px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;margin-top:1px;background:rgba(10,94,215,.1);color:var(--salis-blue)",
        rowStyle:"display:flex;align-items:flex-start;gap:12px;padding:14px 18px;transition:background .15s ease;"+(idx?"border-top:1px solid var(--border-default)":""),
        blocked,
        blockTip:blocked?t("Above your approval limit")+" ("+sar(limit)+") — "+t("escalate to a manager"):"",
        okIcon:blocked?"Lock":"Check",
        okLabel:blocked?t("Escalate"):t("Approve"),
        okStyle:"height:31px;padding:0 11px;border-radius:8px;display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;font-family:var(--font-action);"+(blocked?"border:1px solid var(--border-default);background:var(--surface-inset);color:var(--text-muted);cursor:not-allowed":"border:none;background:var(--salis-gradient);color:#fff;cursor:pointer"),
        approve:()=>{ if(blocked){fire(t("Escalated"),t("Sent to your manager for approval."));return;}
          this.setState(s=>({done:[...s.done,q.ref]}));
          fire(t("Approved"),q.ref+" · "+sar(q.amount));},
        reject:()=>{ this.setState(s=>({done:[...s.done,q.ref]}));
          fire(t("Rejected"),q.ref+" — "+t("the raiser has been notified."),true);}};
    });

    const sodCount=live.filter(q=>q.sod).length;
    const st=(n,label,icon,color)=>({n,label,icon,icStyle:"width:32px;height:32px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,"+color+" 12%,transparent);color:"+color});
    const deleg=this.state.deleg;

    return{
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      roleLabel:rtl?meta.ar:meta.label, roleIcon:meta.icon,
      rolePill:"display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:9999px;font-size:11.5px;font-weight:600;font-family:var(--font-action);flex-shrink:0;background:color-mix(in srgb,"+meta.color+" 12%,transparent);color:"+meta.color,
      t:{title:t("Approval Inbox"),sub:t("Everything waiting on your signature"),rules:t("Access rules"),
        aboveLimit:t("Above limit"),reject:t("Reject"),
        sodH:t("Segregation of duties"),
        emptyH:t("Everything is handled"),emptySub:t("No pending approvals or overdue items. New requests will show up here as they arrive."),
        delegH:t("Delegate my approvals"),
        delegSub:t("Hand your approval rights to another role for a fixed window. The delegation itself is written to the audit log, not just the approvals made under it.")},
      tabs,items,hasItems:shown.length>0,noItems:shown.length===0,
      hasSod:sodCount>0,
      sodText:sodCount+" "+t("items were raised by the same person who would approve them. Approving here creates a segregation-of-duties conflict — reassign or escalate instead."),
      stats:[st(live.length,t("Awaiting me"),"Inbox","#0A5ED7"),
             st(live.filter(over).length,t("Above my limit"),"ArrowUp","#F97316"),
             st(sodCount,t("SoD conflicts"),"AlertTriangle","#F97316"),
             st(limit===null?t("Unlimited"):sar(limit).replace(".00",""),t("My ceiling"),"Gauge","#0BB3FF")],
      delegOn:deleg,
      delegLabel:deleg?t("Cancel delegation"):t("Delegate"),
      delegIcon:deleg?"X":"UserCheck",
      delegDetail:t("Faisal Al-Harbi")+" · "+t("until 2 Aug 2026"),
      delegBtn:"height:32px;padding:0 12px;border-radius:8px;display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font-action);"+(deleg?"border:1.5px solid rgba(249,115,22,.4);background:var(--surface-card);color:#F97316":"border:none;background:var(--salis-gradient);color:#fff"),
      toggleDeleg:()=>{const n=!deleg;this.setState({deleg:n});fire(n?t("Delegation active"):t("Delegation cancelled"),n?t("Faisal Al-Harbi")+" · "+t("until 2 Aug 2026"):t("Approvals return to you."));},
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
      <div dir={V.dir} data-screen-label="Approval Inbox" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "12px 20px", display: "flex", alignItems: "center", gap: "11px", position: "sticky", top: "0", zIndex: "20", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "9px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name="Inbox" size="15" style={{ color: "#fff" }} />
          </div>
          <div style={{ minWidth: "0", flex: "1" }}>
            <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              {V.t?.title}
            </p>
            <p style={{ margin: "0", fontSize: "11.5px", color: "var(--text-muted)" }}>
              {V.t?.sub}
            </p>
          </div>
          <span style={css(V.rolePill)}>
            <Icon name={V.roleIcon} size="12" />
            {V.roleLabel}
          </span>
          <a href={"/rbacspec"} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 11px", borderRadius: "8px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", fontWeight: "600", color: "var(--text-body)", fontFamily: "var(--font-action)", flexShrink: "0" }}>
            <Icon name="Shield" size="13" />
            {V.t?.rules}
          </a>
          <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "11.5px", flexShrink: "0" }}>
            <Icon name="Globe" size="13" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="15" />
          </button>
        </header>
        <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "18px 20px 40px", display: "flex", flexDirection: "column", gap: "15px", animation: "fadeUp .3s ease" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: "10px" }}>
            {list(V.stats).map((s: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ padding: "13px 15px", borderRadius: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "center", gap: "11px" }}>
                  <span style={css(s?.icStyle)}>
                    <Icon name={s?.icon} size="16" />
                  </span>
                  <div style={{ minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "19px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums", lineHeight: "1.1" }}>
                      {s?.n}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {s?.label}
                    </p>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
          {V.hasSod ? (
            <>
              <div style={{ padding: "14px 17px", borderRadius: "13px", background: "rgba(249,115,22,.07)", border: "1px solid rgba(249,115,22,.28)", display: "flex", gap: "12px", alignItems: "flex-start" }}>
                <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(249,115,22,.14)", color: "#F97316", display: "flex", flexShrink: "0" }}>
                  <Icon name="AlertTriangle" size="15" />
                </span>
                <div style={{ flex: "1", minWidth: "0" }}>
                  <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.sodH}
                  </p>
                  <p style={{ margin: "3px 0 0", fontSize: "12.5px", lineHeight: "1.55", color: "var(--text-body)", textWrap: "pretty" }}>
                    {V.sodText}
                  </p>
                </div>
              </div>
            </>
          ) : null}
          <div style={{ display: "flex", gap: "7px", overflowX: "auto", paddingBottom: "2px" }}>
            {list(V.tabs).map((tb: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={tb?.pick} style={css(tb?.style)}>
                  {tb?.label}
                </button>
              </React.Fragment>
            ))}
          </div>
          {V.hasItems ? (
            <>
              <div style={{ borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                {list(V.items).map((i: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={"arow"} style={css(i?.rowStyle)}>
                      <span style={css(i?.icStyle)}>
                        <Icon name={i?.icon} size="16" />
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "13px", fontWeight: "700", color: "var(--text-heading)", fontFamily: "var(--font-mono,monospace)" }}>
                            {i?.ref}
                          </span>
                          <span style={css(i?.typePill)}>
                            {i?.type}
                          </span>
                          {i?.overLimit ? (
                            <>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "1px 7px", borderRadius: "9999px", background: "rgba(249,115,22,.13)", color: "#F97316", fontSize: "10px", fontWeight: "700", fontFamily: "var(--font-action)" }}>
                                <Icon name="ArrowUp" size="9" />
                                {V.t?.aboveLimit}
                              </span>
                            </>
                          ) : null}
                        </div>
                        <p style={{ margin: "3px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)", textWrap: "pretty" }}>
                          {i?.subject}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "var(--text-muted)" }}>
                          {i?.meta}
                        </p>
                      </div>
                      <div style={{ textAlign: "end", flexShrink: "0", minWidth: "96px" }}>
                        <p style={{ margin: "0", fontSize: "14px", fontWeight: "800", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" }}>
                          {i?.amount}
                        </p>
                        <p style={css(`margin:2px 0 0;font-size:11px;color:${i?.ageColor ?? ""}`)}>
                          {i?.age}
                        </p>
                      </div>
                      <div style={{ display: "flex", gap: "6px", flexShrink: "0" }}>
                        <button onClick={i?.approve} disabled={i?.blocked} title={i?.blockTip} style={css(i?.okStyle)}>
                          <Icon name={i?.okIcon} size="13" />
                          {i?.okLabel}
                        </button>
                        <button onClick={i?.reject} className={cx(undefined, pseudo("hover", "background:rgba(249,115,22,.07)"))} style={{ height: "31px", padding: "0 11px", borderRadius: "8px", border: "1.5px solid rgba(249,115,22,.4)", background: "var(--surface-card)", color: "#F97316", cursor: "pointer", fontSize: "11.5px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                          {V.t?.reject}
                        </button>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </>
          ) : null}
          {V.noItems ? (
            <>
              <div style={{ padding: "46px 20px", textAlign: "center", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)" }}>
                <span style={{ display: "inline-flex", padding: "12px", borderRadius: "13px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)" }}>
                  <Icon name="CheckCircle2" size="22" />
                </span>
                <p style={{ margin: "13px 0 0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.emptyH}
                </p>
                <p style={{ margin: "5px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.t?.emptySub}
                </p>
              </div>
            </>
          ) : null}
          <div style={{ padding: "15px 18px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
            <p style={{ margin: "0 0 4px", fontSize: "13.5px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              {V.t?.delegH}
            </p>
            <p style={{ margin: "0 0 12px", fontSize: "12px", lineHeight: "1.5", color: "var(--text-muted)", textWrap: "pretty" }}>
              {V.t?.delegSub}
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: "11px", flexWrap: "wrap" }}>
              <button onClick={V.toggleDeleg} style={css(V.delegBtn)}>
                <Icon name={V.delegIcon} size="13" />
                {V.delegLabel}
              </button>
              {V.delegOn ? (
                <>
                  <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                    {V.delegDetail}
                  </span>
                </>
              ) : null}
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

export default withScreenRuntime(ApprovalInbox);
