/**
 * HRPayroll — GENERATED from project/HRPayroll.dc.html by tools/dc2tsx.mjs.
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

class HRPayroll extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},tab:"employees"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;color:var(--text-body)"});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href))};});
    const tab=this.state.tab;
    const tabs=[["employees",t("Employee Directory")],["payroll",t("Payroll")],["attendance",t("Attendance")]].map(([id,label])=>({label,select:()=>this.setState({tab:id}),
      style:tab===id?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body)"}));
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
    const hrStats=[
      {icon:"Users",label:t("Total")+" "+t("Users"),value:"12",iconStyle:"padding:10px;border-radius:10px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"UserCheck",label:t("Present"),value:"9",iconStyle:"padding:10px;border-radius:10px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Clock",label:t("On Leave"),value:"2",iconStyle:"padding:10px;border-radius:10px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"},
      {icon:"DollarSign",label:t("Total Payroll"),value:"SAR 38.7K",iconStyle:"padding:10px;border-radius:10px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"}
    ];
    const employees=[
      {name:"Yousef Al-Otaibi",initial:"Y",phone:"+966 55 440 1122",dept:t("Workshop"),position:t("Technician"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),salary:"SAR 6,500"},
      {name:"Bandar Al-Qahtani",initial:"B",phone:"+966 50 331 2244",dept:t("Workshop"),position:t("Technician"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),salary:"SAR 6,200"},
      {name:"Faisal Al-Harbi",initial:"F",phone:"+966 54 220 5533",dept:t("Workshop"),position:t("Technician"),status:t("On Leave"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),salary:"SAR 5,800"},
      {name:"Nasser Al-Dosari",initial:"N",phone:"+966 56 110 7788",dept:t("Workshop"),position:t("Technician"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),salary:"SAR 5,500"},
      {name:"Khalid Al-Amri",initial:"K",phone:"+966 55 123 4567",dept:t("Administration"),position:t("Manager"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),salary:"SAR 12,000"},
      {name:"Layla Al-Sulaiman",initial:"L",phone:"+966 50 998 3344",dept:t("Accounting"),position:t("Service Advisor"),status:t("On Leave"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),salary:"SAR 7,500"}
    ];
    const payrollRows=employees.map(e=>{const base=parseInt(e.salary.replace(/[^\d]/g,""));const allow=Math.round(base*.15);const deduct=Math.round(base*.09);
      return{name:e.name,base:e.salary,allow:"+SAR "+allow.toLocaleString(),deduct:"-SAR "+deduct.toLocaleString(),net:"SAR "+(base+allow-deduct).toLocaleString()};});
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,tabs,hrStats,employees,payrollRows,showEmployees:tab==="employees"||tab==="attendance",showPayroll:tab==="payroll",
      t:{admin:t("ADMIN"),logout:t("Logout"),hrPayroll:t("HR & Payroll"),employeeDir:t("Employee Directory"),addEmployee:t("Add Employee"),
        name:t("Name"),department:t("Department"),position:t("Position"),status:t("Status"),salary:t("Salary"),
        payroll:t("Payroll"),runPayroll:t("Run Payroll"),baseSalary:t("Base Salary"),allowances:t("Allowances"),deductions:t("Deductions"),netPay:t("Net Pay"),totalPayroll:t("Total Payroll")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="HR-Payroll" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Users" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.hrPayroll}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.t?.employeeDir}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <div style={{ display: "flex", borderRadius: "8px", border: "1px solid var(--border-default)", overflow: "hidden" }}>
                  {list(V.tabs).map((tb: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <button onClick={tb?.select} style={css(`height:36px;padding:0 16px;border:none;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600;${tb?.style ?? ""}`)}>
                        {tb?.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
                <button style={{ height: "40px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="Plus" size="16" />
                  {V.t?.addEmployee}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.hrStats).map((s: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={css(s?.iconStyle)}>
                        <Icon name={s?.icon} size="18" />
                      </span>
                      <div>
                        <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {s?.label}
                        </p>
                        <h3 style={{ margin: "2px 0 0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          {s?.value}
                        </h3>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              {V.showEmployees ? (
                <>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={{ padding: "12px 20px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.name}
                          </th>
                          <th style={{ padding: "12px 16px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.department}
                          </th>
                          <th style={{ padding: "12px 16px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.position}
                          </th>
                          <th style={{ padding: "12px 16px", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.status}
                          </th>
                          <th style={{ padding: "12px 20px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.salary}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {list(V.employees).map((e: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.02)"))} style={{ borderBottom: "1px solid var(--border-default)" }}>
                              <td style={{ padding: "12px 20px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                  <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700", flexShrink: "0" }}>
                                    {e?.initial}
                                  </span>
                                  <div>
                                    <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                                      {e?.name}
                                    </p>
                                    <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                                      {e?.phone}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-body)" }}>
                                {e?.dept}
                              </td>
                              <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-body)" }}>
                                {e?.position}
                              </td>
                              <td style={{ padding: "12px 16px", textAlign: "center" }}>
                                <span style={css(e?.statusStyle)}>
                                  {e?.status}
                                </span>
                              </td>
                              <td dir="ltr" style={{ padding: "12px 20px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                                {e?.salary}
                              </td>
                            </tr>
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
              {V.showPayroll ? (
                <>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                    <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <Icon name="CreditCard" size="16" style={{ color: "var(--salis-blue)" }} />
                        <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {V.t?.payroll}
                          {" — Jul 2026"}
                        </h3>
                      </div>
                      <button style={{ height: "36px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
                        <Icon name="Play" size="14" />
                        {V.t?.runPayroll}
                      </button>
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={{ padding: "10px 20px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.name}
                          </th>
                          <th style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.baseSalary}
                          </th>
                          <th style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.allowances}
                          </th>
                          <th style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.deductions}
                          </th>
                          <th style={{ padding: "10px 20px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.netPay}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {list(V.payrollRows).map((pr: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <tr style={{ borderBottom: "1px solid var(--border-default)" }}>
                              <td style={{ padding: "10px 20px", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                                {pr?.name}
                              </td>
                              <td dir="ltr" style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-body)" }}>
                                {pr?.base}
                              </td>
                              <td dir="ltr" style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--salis-blue)" }}>
                                {pr?.allow}
                              </td>
                              <td dir="ltr" style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "12px", color: "#F97316" }}>
                                {pr?.deduct}
                              </td>
                              <td dir="ltr" style={{ padding: "10px 20px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                                {pr?.net}
                              </td>
                            </tr>
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                    <div style={{ padding: "14px 20px", display: "flex", justifyContent: "flex-end", gap: "24px", background: "var(--surface-inset)" }}>
                      <span style={{ fontSize: "14px", fontWeight: "800", color: "var(--text-heading)" }}>
                        {V.t?.totalPayroll}
                        {": "}
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                          SAR 38,750
                        </span>
                      </span>
                    </div>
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

export default withScreenRuntime(HRPayroll);
