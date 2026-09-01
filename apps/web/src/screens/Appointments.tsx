/**
 * Appointments — GENERATED from project/Appointments.dc.html by tools/dc2tsx.mjs.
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


type Props = { theme?: any; lang?: any; userName?: any; [key: string]: any } & ScreenRuntime;

class Appointments extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={filter:"all",dark:null,lang:null,open:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;
    const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];
    const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{
      const isOpen=open.includes(g.label);
      return {label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),
        toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),
        items:g.items.map(it=>{
          const on=it.r==="appointments";
          return {label:t(it.l),icon:g.icon,href:it.href||"#",
            style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")};
        })};
    });
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:4px 12px;font-size:12px;font-weight:500;background:"+bg+";color:"+fg;
    const appts=(D?D.APPOINTMENTS:[]).map(a=>({open:()=>this.navigate("/appointment-calendar"),time:a.time,cust:a.cust,veh:a.veh,svc:t(a.svc),
      status:a.status==="confirmed"?t("Confirmed"):t("Awaiting"),
      stStyle:a.status==="confirmed"?pill("rgba(10,94,215,.1)","#0A5ED7"):pill("rgba(249,115,22,.1)","#F97316")}));
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    
    const AP=(D&&D.APPOINTMENTS)||[];
    const ST={confirmed:[t("Confirmed"),"var(--salis-blue)","rgba(10,94,215,.12)"],awaiting:[t("Awaiting confirmation"),"#0BB3FF","rgba(11,179,255,.12)"],"no-show":[t("No-show"),"#F97316","rgba(249,115,22,.13)"]};
    const fl=this.state.filter;
    const TABS=[["all",t("All")],["confirmed",t("Confirmed")],["awaiting",t("Awaiting confirmation")],["no-show",t("No-show")]];
    const tabs=TABS.map(([k,label])=>({label,pick:()=>this.setState({filter:k}),
      style:"flex-shrink:0;height:32px;padding:0 13px;border-radius:9999px;cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font-action);transition:all .15s ease;"+(fl===k?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)")}));
    const shownAp=AP.filter(a=>fl==="all"||a.status===fl);
    const apRows=shownAp.map((a,ix)=>{
      const st=ST[a.status]||ST.confirmed, ready=a.status==="confirmed";
      return {time:a.time, dur:a.mins+" "+t("min"), cust:t(a.cust), veh:a.veh, plate:a.plate, svc:t(a.svc),
        status:st[0], bayTech:t(a.bay)+" · "+t(a.tech),
        stPill:"padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:600;font-family:var(--font-action);background:"+st[2]+";color:"+st[1],
        rowStyle:"display:flex;align-items:center;gap:14px;padding:14px 18px;cursor:pointer;transition:background .15s ease;"+(ix?"border-top:1px solid var(--border-default)":""),
        ciLabel:ready?t("Check in"):t("Confirm"),
        ciStyle:"height:30px;padding:0 11px;border-radius:8px;border:none;cursor:pointer;font-size:11px;font-weight:600;font-family:var(--font-action);"+(ready?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);color:var(--text-body)"),
        checkIn:()=>{this.navigate("/workshop-check-in");},
        open:()=>{this.navigate("/appointment-calendar");}};
    });
    const stc=(n,label,icon,color)=>({n,label,icon,icStyle:"width:32px;height:32px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,"+color+" 12%,transparent);color:"+color});
    const bookedMin=AP.reduce((x,a)=>x+a.mins,0);
    const NEWVALS={tabs,appts:apRows,hasRows:apRows.length>0,noRows:apRows.length===0,
      dayLine:t("Today's appointments")+" · 26 "+t("July")+" 2026",
      stats:[stc(AP.length,t("Today's appointments"),"Calendar","#0A5ED7"),
             stc(AP.filter(a=>a.status==="confirmed").length,t("Confirmed"),"CheckCircle2","#0A5ED7"),
             stc(AP.filter(a=>a.status==="awaiting").length,t("Awaiting confirmation"),"Clock","#0BB3FF"),
             stc(Math.round(bookedMin/60*10)/10+"h",t("Booked hours"),"Gauge","#0BB3FF")]};
    return { ...NEWVALS,
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,appts,
      t:{calendar:t("Calendar View"),reschedule:t("Reschedule"),emptyH:t("No appointments in this view"),emptySub:t("Try another status filter, or add a booking."),admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Appointments"),newAppt:t("New Appointment")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Appointments" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {V.userName}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                    PRO
                  </span>
                </div>
              </div>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {list(V.navGroups).map((g: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div>
                    {" "}
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
                    {" "}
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
                    {" "}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} aria-label="Toggle theme" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div>
                  <h1 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    {V.t?.title}
                  </h1>
                  <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                    {V.dayLine}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "9px", flexWrap: "wrap" }}>
                  <a href={"/appointment-calendar"} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 13px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px" }}>
                    <Icon name="Calendar" size="15" />
                    {V.t?.calendar}
                  </a>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Plus" size="16" />
                    {V.t?.newAppt}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: "11px" }}>
                {list(V.stats).map((st: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ padding: "14px 16px", borderRadius: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "center", gap: "11px" }}>
                      <span style={css(st?.icStyle)}>
                        <Icon name={st?.icon} size="16" />
                      </span>
                      <div style={{ minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums", lineHeight: "1.1" }}>
                          {st?.n}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {st?.label}
                        </p>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "flex", gap: "7px", overflowX: "auto", paddingBottom: "2px" }}>
                {list(V.tabs).map((tb: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button onClick={tb?.pick} style={css(tb?.style)}>
                      {tb?.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
              {V.hasRows ? (
                <>
                  <div style={{ border: "1px solid var(--border-default)", borderRadius: "14px", background: "var(--surface-card)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                    {list(V.appts).map((a: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div onClick={a?.open} style={css(a?.rowStyle)}>
                          <div style={{ width: "74px", flexShrink: "0", textAlign: "center" }}>
                            <p dir="ltr" style={{ margin: "0", fontFamily: "var(--font-mono,monospace)", fontSize: "13px", fontWeight: "700", color: "var(--salis-blue)" }}>
                              {a?.time}
                            </p>
                            <p style={{ margin: "1px 0 0", fontSize: "10.5px", color: "var(--text-muted)" }}>
                              {a?.dur}
                            </p>
                          </div>
                          <div style={{ width: "2px", alignSelf: "stretch", background: "var(--border-default)", flexShrink: "0", borderRadius: "9999px" }} />
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
                              <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "700", color: "var(--text-heading)" }}>
                                {a?.cust}
                              </p>
                              <span style={css(a?.stPill)}>
                                {a?.status}
                              </span>
                            </div>
                            <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                              {a?.veh}
                              {" · "}
                              <span style={{ fontFamily: "var(--font-mono,monospace)" }}>
                                {a?.plate}
                              </span>
                            </p>
                          </div>
                          <div style={{ minWidth: "120px", flexShrink: "0" }}>
                            <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                              {a?.svc}
                            </p>
                            <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {a?.bayTech}
                            </p>
                          </div>
                          <div style={{ display: "flex", gap: "6px", flexShrink: "0" }}>
                            <button onClick={a?.checkIn} style={css(a?.ciStyle)}>
                              {a?.ciLabel}
                            </button>
                            <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "30px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", color: "var(--text-muted)", cursor: "pointer", fontSize: "11px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                              {V.t?.reschedule}
                            </button>
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </>
              ) : null}
              {V.noRows ? (
                <>
                  <div style={{ padding: "44px 20px", textAlign: "center", borderRadius: "14px", background: "var(--surface-card)", border: "1px solid var(--border-default)" }}>
                    <span style={{ display: "inline-flex", padding: "12px", borderRadius: "13px", background: "var(--surface-inset)", color: "var(--text-muted)" }}>
                      <Icon name="CalendarX" size="22" />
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
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Appointments);
