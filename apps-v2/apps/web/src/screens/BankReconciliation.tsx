/**
 * BankReconciliation — GENERATED from project/BankReconciliation.dc.html by tools/dc2tsx.mjs.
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

class BankReconciliation extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="bank-reconciliation";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const unmatchedItems=[
      {desc:"ATM Withdrawal",date:"Jul 20, 2026",amount:"-SAR 2,000",color:"#F97316"},
      {desc:"Bank Fee",date:"Jul 18, 2026",amount:"-SAR 150",color:"#F97316"},
      {desc:"Unknown Deposit",date:"Jul 15, 2026",amount:"+SAR 5,400",color:"#0A5ED7"},
      {desc:"Card Transaction",date:"Jul 12, 2026",amount:"-SAR 6,500",color:"#F97316"}
    ];
    const matchedItems=[
      {desc:"Customer Payment — Ahmed Al-Rashid",date:"Jul 21, 2026",amount:"SAR 1,840"},
      {desc:"Supplier Payment — AutoParts KSA",date:"Jul 19, 2026",amount:"SAR 12,800"},
      {desc:"Salary Transfer — July Payroll",date:"Jul 18, 2026",amount:"SAR 45,000"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",diffBorder:"rgba(249,115,22,.3)",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,unmatchedItems,matchedItems,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Bank Reconciliation"),subtitle:t("Accounting"),importStatement:t("Import Statement"),bankBalance:t("Bank Balance"),bookBalance:t("Book Balance"),difference:t("Difference"),unmatched:t("Unmatched"),matched:t("Matched"),items:t("items"),match:t("Match")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Bank Reconciliation" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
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
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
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
                      <Icon name="ArrowLeftRight" size="28" />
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
                <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  <Icon name="Upload" size="15" />
                  {V.t?.importStatement}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.1)", color: "#0A5ED7", display: "flex" }}>
                      <Icon name="Building" size="16" />
                    </span>
                    <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                      {V.t?.bankBalance}
                    </span>
                  </div>
                  <h4 dir="ltr" style={{ margin: "8px 0 0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    SAR 842,500
                  </h4>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,179,255,.1)", color: "#0BB3FF", display: "flex" }}>
                      <Icon name="BookOpen" size="16" />
                    </span>
                    <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                      {V.t?.bookBalance}
                    </span>
                  </div>
                  <h4 dir="ltr" style={{ margin: "8px 0 0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    SAR 839,250
                  </h4>
                </div>
                <div style={css(`background:var(--surface-card);border-radius:12px;padding:16px;border:1px solid ${V.diffBorder ?? ""};box-shadow:var(--shadow-sm)`)}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(249,115,22,.1)", color: "#F97316", display: "flex" }}>
                      <Icon name="AlertTriangle" size="16" />
                    </span>
                    <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                      {V.t?.difference}
                    </span>
                  </div>
                  <h4 dir="ltr" style={{ margin: "8px 0 0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "#F97316" }}>
                    SAR 3,250
                  </h4>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                    <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.unmatched}
                    </h3>
                    <span style={{ fontSize: "12px", fontWeight: "600", padding: "2px 10px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316" }}>
                      {"4 "}
                      {V.t?.items}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {list(V.unmatchedItems).map((u: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", background: "var(--surface-inset)", borderRadius: "10px", border: "1px solid var(--border-default)" }}>
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                              {u?.desc}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {u?.date}
                            </p>
                          </div>
                          <span dir="ltr" style={css(`font-family:var(--font-mono);font-size:13px;font-weight:600;color:${u?.color ?? ""}`)}>
                            {u?.amount}
                          </span>
                          <button style={{ height: "28px", padding: "0 10px", border: "none", borderRadius: "6px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500" }}>
                            {V.t?.match}
                          </button>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                    <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.matched}
                    </h3>
                    <span style={{ fontSize: "12px", fontWeight: "600", padding: "2px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)" }}>
                      {"12 "}
                      {V.t?.items}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {list(V.matchedItems).map((m: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", background: "var(--surface-inset)", borderRadius: "10px", border: "1px solid var(--border-default)" }}>
                          <Icon name="CheckCircle" size="16" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                              {m?.desc}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {m?.date}
                            </p>
                          </div>
                          <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {m?.amount}
                          </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(BankReconciliation);
