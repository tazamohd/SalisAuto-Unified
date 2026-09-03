/**
 * CustomerFeedbackMobile — GENERATED from project/CustomerFeedback.Mobile.dc.html by tools/dc2tsx.mjs.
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

class CustomerFeedbackMobile extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,drawer:false,filter:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const MH=D?D.MOBILE_HREF:{};const open=this.state.open??NAV.map(g=>g.label);const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="customer-feedback";return{label:t(it.l),icon:g.icon,href:MH[it.r]||it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
const filter=this.state.filter??"all";
const tabStyle=a=>"height:32px;padding:0 12px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;white-space:nowrap;flex-shrink:0;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const tabs=[["all","All"],["positive","4–5 Stars"],["neutral","3 Stars"],["negative","1–2 Stars"]].map(f=>({label:t(f[1]),click:()=>this.setState({filter:f[0]}),style:tabStyle(filter===f[0])}));
const GOLD="#F97316";const GREY="#CBD5E1";
const stars=[GOLD,GOLD,GOLD,GOLD,GREY];
const kpis=[{label:t("Total Reviews"),value:"186"},{label:t("Response Rate"),value:"92%"},{label:t("NPS Score"),value:"72"}];
const dist=[[5,124,100,"#0A5ED7"],[4,38,31,"#0BB3FF"],[3,14,11,"#64748B"],[2,6,5,"#F97316"],[1,4,3,"#F97316"]].map(d=>({star:String(d[0]),count:String(d[1]),pct:String(d[2]),color:d[3]}));
const mk=n=>[1,2,3,4,5].map(i=>i<=n?GOLD:GREY);
const raw=[
 ["positive","Ahmed Al-Rashid","A",5,"Maintenance","Jul 22","Fast turnaround and the technician explained everything clearly. The live tracking in the app was excellent.",true,"Thank you Ahmed! We're glad the tracking helped. See you at the next service."],
 ["positive","Layla Al-Sulaiman","L",5,"AC Service","Jul 20","AC works perfectly again after two other shops failed to fix it. Fair pricing too.",true,"Thanks Layla — happy we could sort it out for you."],
 ["neutral","Mohammed Hassan","M",3,"Diagnostics","Jul 18","Diagnosis was accurate but I waited longer than the quoted time for parts to arrive.",true,"Sorry about the wait, Mohammed. We've since added same-day sourcing for common parts."],
 ["positive","Sara Al-Mutairi","S",4,"Brakes","Jul 15","Good work on the brakes. Would have liked a written summary of what was replaced.",false,""],
 ["negative","Noura Al-Saud","N",2,"Body & Paint","Jul 12","Paint match was slightly off on the rear panel and I had to bring it back.",true,"We're sorry, Noura. The rework has been scheduled at no charge with our senior painter."]
];
const reviews=raw.filter(r=>filter==="all"||r[0]===filter).map(r=>({name:r[1],initial:r[2],starColors:mk(r[3]),service:t(r[4]),date:r[5],text:r[6],hasReply:r[7],reply:r[8]}));
const extra={stars,kpis,dist,tabs,reviews,t:{title:t("Customer Feedback"),logout:t("Logout"),avgRating:t("Average Rating"),distribution:t("Rating Distribution"),replied:t("Your reply")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",drawerOpen:this.state.drawer,openDrawer:()=>this.setState({drawer:true}),closeDrawer:()=>this.setState({drawer:false}),toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CustomerFeedback-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <button onClick={V.openDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name="Menu" size="20" />
          </button>
          <p style={{ margin: "0", flex: "1", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.title}
          </p>
          <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px", animation: "fadeUp .3s ease" }}>
            <div className={"hscroll"} style={{ display: "flex", gap: "10px", overflowX: "auto", margin: "0 -16px", padding: "0 16px 4px" }}>
              <div style={{ flex: "0 0 150px", background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                  {V.t?.avgRating}
                </span>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px", marginTop: "4px" }}>
                  <h4 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    4.7
                  </h4>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    / 5
                  </span>
                </div>
                <div style={{ display: "flex", gap: "2px", marginTop: "4px" }}>
                  {list(V.stars).map((s: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <Icon name="Star" size="12" style={css(`color:${s ?? ""}`)} />
                    </React.Fragment>
                  ))}
                </div>
              </div>
              {list(V.kpis).map((k: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ flex: "0 0 140px", background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {k?.label}
                    </span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {k?.value}
                    </h4>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.distribution}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {list(V.dist).map((d: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-muted)", width: "22px", flexShrink: "0" }}>
                        {d?.star}
                        {"★"}
                      </span>
                      <div style={{ flex: "1", height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                        <div style={css(`height:100%;width:${d?.pct ?? ""}%;background:${d?.color ?? ""};border-radius:9999px`)} />
                      </div>
                      <span style={{ fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-muted)", width: "30px", textAlign: "end", flexShrink: "0" }}>
                        {d?.count}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div className={"hscroll"} style={{ display: "flex", gap: "8px", overflowX: "auto" }}>
              {list(V.tabs).map((tb: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={tb?.click} style={css(tb?.style)}>
                    {tb?.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
            {list(V.reviews).map((r: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                      {r?.initial}
                    </span>
                    <div style={{ flex: "1", minWidth: "0" }}>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {r?.name}
                      </p>
                      <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {r?.service}
                        {" · "}
                        {r?.date}
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: "1px", flexShrink: "0" }}>
                      {list(r?.starColors).map((sc: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <Icon name="Star" size="11" style={css(`color:${sc ?? ""}`)} />
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <p style={{ margin: "0", fontSize: "12px", color: "var(--text-body)", lineHeight: "1.55" }}>
                    {r?.text}
                  </p>
                  {r?.hasReply ? (
                    <>
                      <div style={{ padding: "9px 11px", borderRadius: "9px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                        <p style={{ margin: "0", fontSize: "10px", fontWeight: "600", color: "var(--salis-blue)" }}>
                          {V.t?.replied}
                        </p>
                        <p style={{ margin: "3px 0 0", fontSize: "11px", color: "var(--text-muted)", lineHeight: "1.5" }}>
                          {r?.reply}
                        </p>
                      </div>
                    </>
                  ) : null}
                </div>
              </React.Fragment>
            ))}
          </div>
        </main>
        {V.drawerOpen ? (
          <>
            <div onClick={V.closeDrawer} style={{ position: "fixed", inset: "0", background: "rgba(0,0,0,.45)", zIndex: "20" }} />
            <aside style={{ position: "fixed", top: "0", bottom: "0", insetInlineStart: "0", width: "78%", maxWidth: "300px", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", zIndex: "21", boxShadow: "var(--shadow-lg)" }}>
              <div style={{ padding: "14px 12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                    {V.userInitial}
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                      {V.userName}
                    </p>
                    <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                      PRO
                    </span>
                  </div>
                </div>
                <button onClick={V.closeDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
                  <Icon name="X" size="18" />
                </button>
              </div>
              <nav style={{ flex: "1", padding: "8px 12px", overflowY: "auto" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  {list(V.navGroups).map((g: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div>
                        <button onClick={g?.toggle} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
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
                <button onClick={V.toggleLang} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                  <Icon name="Globe" size="14" />
                  <span>
                    {V.langLabel}
                  </span>
                </button>
                <a href={"/login"} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)" }}>
                  <Icon name="LogOut" size="16" />
                  <span>
                    {V.t?.logout}
                  </span>
                </a>
              </div>
            </aside>
          </>
        ) : null}
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerFeedbackMobile);
