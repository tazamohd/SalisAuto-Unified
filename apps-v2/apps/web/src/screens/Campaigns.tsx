/**
 * Campaigns — GENERATED from project/Campaigns.dc.html by tools/dc2tsx.mjs.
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

class Campaigns extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null,filter:"all"};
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
          const on=it.r==="campaigns";
          return {label:t(it.l),icon:g.icon,href:it.href||"#",
            style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")};
        })};
    });
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const filter=this.state.filter;
    const tabStyle=(active)=>"height:36px;padding:0 14px;border:none;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(active?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body)");
    const tabs=["all","email","sms","whatsapp"].map(f=>({label:t(f==="all"?"All":f.charAt(0).toUpperCase()+f.slice(1)),click:()=>this.setState({filter:f}),style:tabStyle(filter===f)}));
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:12px;font-weight:500;background:"+bg+";color:"+fg;
    const stMap={running:pill("rgba(10,94,215,.1)","#0A5ED7"),completed:pill("rgba(11,31,59,.1)","#0B1F3B"),scheduled:pill("rgba(249,115,22,.1)","#F97316"),paused:pill("rgba(100,116,139,.1)","#64748B"),draft:pill("rgba(100,116,139,.1)","#64748B")};
    const typeIcon={email:"Mail",sms:"MessageSquare",whatsapp:"MessageCircle",social:"Share2"};
    const typeStyle=(tp)=>"padding:6px;border-radius:8px;display:flex;background:"+(tp==="email"?"rgba(10,94,215,.1);color:#0A5ED7":tp==="sms"?"rgba(11,179,255,.1);color:#0BB3FF":tp==="whatsapp"?"rgba(11,31,59,.1);color:#0B1F3B":"rgba(249,115,22,.1);color:#F97316");
    const rawCamps=D?D.CAMPAIGNS:[];
    const filtered=filter==="all"?rawCamps:rawCamps.filter(c=>c.type===filter);
    const campaigns=filtered.map(c=>{
      const spentNum=parseInt(c.spent.replace(/[^0-9]/g,""));
      const budgetNum=parseInt(c.budget.replace(/[^0-9]/g,""));
      return {name:c.name,status:t(c.status.charAt(0).toUpperCase()+c.status.slice(1)),statusStyle:stMap[c.status],typeIcon:typeIcon[c.type]||"Mail",typeStyle:typeStyle(c.type),
        reach:c.reach.toLocaleString(),opens:c.opens.toLocaleString(),clicks:c.clicks.toLocaleString(),conversions:String(c.conversions),
        budget:c.budget,spent:c.spent,spentPct:String(budgetNum?Math.round(spentNum/budgetNum*100):0)};
    });
    const totalReach=rawCamps.reduce((s,c)=>s+c.reach,0);
    const totalConv=rawCamps.reduce((s,c)=>s+c.conversions,0);
    const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";
    const kpis=[
      {icon:"Megaphone",label:t("Active Campaigns"),value:String(rawCamps.filter(c=>c.status==="running").length),iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7")},
      {icon:"Users",label:t("Total Reach"),value:totalReach.toLocaleString(),iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF")},
      {icon:"MousePointerClick",label:t("Conversions"),value:String(totalConv),iconStyle:ic("rgba(249,115,22,.1)","#F97316")},
      {icon:"TrendingUp",label:t("Avg. ROI"),value:"3.2x",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B")}
    ];
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,tabs,campaigns,kpis,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Campaigns"),subtitle:t("CRM & Marketing"),newCamp:t("New Campaign"),reach:t("Reach"),opens:t("Opens"),clicks:t("Clicks"),conversions:t("Conversions"),budget:t("Budget")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Campaigns" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Megaphone" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.title}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                      {V.t?.subtitle}
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "10px" }}>
                  <div style={{ display: "flex", border: "1px solid var(--border-default)", borderRadius: "8px", overflow: "hidden" }}>
                    {list(V.tabs).map((tab: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <button onClick={tab?.click} style={css(tab?.style)}>
                          {tab?.label}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  <button className={cx(undefined, pseudo("hover", "transform:translateY(-1px)"))} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Plus" size="16" />
                    {V.t?.newCamp}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.kpis).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="16" />
                        </span>
                        <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {k?.label}
                        </span>
                      </div>
                      <h4 style={{ margin: "8px 0 0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                        {k?.value}
                      </h4>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "20px" }}>
                {list(V.campaigns).map((c: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", transition: "all .2s ease", cursor: "pointer" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", marginBottom: "16px" }}>
                        <div style={{ minWidth: "0" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                            <span style={css(c?.typeStyle)}>
                              <Icon name={c?.typeIcon} size="14" />
                            </span>
                            <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "600", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {c?.name}
                            </h3>
                          </div>
                          <span style={css(c?.statusStyle)}>
                            {c?.status}
                          </span>
                        </div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "12px", marginBottom: "16px" }}>
                        <div>
                          <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {V.t?.reach}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-mono)", color: "var(--text-heading)" }}>
                            {c?.reach}
                          </p>
                        </div>
                        <div>
                          <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {V.t?.opens}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-mono)", color: "var(--text-heading)" }}>
                            {c?.opens}
                          </p>
                        </div>
                        <div>
                          <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {V.t?.clicks}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-mono)", color: "var(--text-heading)" }}>
                            {c?.clicks}
                          </p>
                        </div>
                        <div>
                          <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {V.t?.conversions}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-mono)", color: "var(--salis-blue)" }}>
                            {c?.conversions}
                          </p>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div style={{ flex: "1" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "4px" }}>
                            <span style={{ color: "var(--text-muted)" }}>
                              {V.t?.budget}
                            </span>
                            <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                              {c?.spent}
                              {" / "}
                              {c?.budget}
                            </span>
                          </div>
                          <div style={{ height: "4px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                            <div style={css(`height:100%;width:${c?.spentPct ?? ""}%;background:var(--salis-gradient-r);border-radius:9999px`)} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Campaigns);
