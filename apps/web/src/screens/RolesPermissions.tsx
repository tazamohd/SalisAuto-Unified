/**
 * RolesPermissions — GENERATED from project/RolesPermissions.dc.html by tools/dc2tsx.mjs.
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

class RolesPermissions extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={selRole:"advisor",edits:{},dark:null,lang:null,open:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="roles-permissions";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
    const perm=(icon,label,color)=>({icon,label:t(label),color});
    const roles=[
      {name:t("Owner"),users:"1",icon:"Crown",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7"),type:t("System"),typeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),perms:[perm("Shield","Full Access","#0A5ED7"),perm("Settings","System Config","#0A5ED7"),perm("Users","User Mgmt","#0A5ED7")]},
      {name:t("Manager"),users:"2",icon:"Briefcase",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF"),type:t("System"),typeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),perms:[perm("Eye","Read All","#0BB3FF"),perm("Edit","Write Ops","#0BB3FF"),perm("BarChart3","Reports","#0BB3FF"),perm("Users","Team Mgmt","#0BB3FF")]},
      {name:t("Service Advisor"),users:"2",icon:"Headphones",iconStyle:ic("rgba(249,115,22,.1)","#F97316"),type:t("System"),typeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),perms:[perm("FileText","Job Cards","#F97316"),perm("Calendar","Appointments","#F97316"),perm("Receipt","Invoices","#F97316")]},
      {name:t("Technician"),users:"4",icon:"Wrench",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B"),type:t("System"),typeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),perms:[perm("ClipboardList","Assigned Jobs","#0B1F3B"),perm("Package","Parts Request","#0B1F3B")]},
      {name:t("Accountant"),users:"1",icon:"Calculator",iconStyle:ic("rgba(100,116,139,.1)","#64748B"),type:t("Custom"),typeStyle:pill("rgba(249,115,22,.1)","#F97316"),perms:[perm("Receipt","Invoices","#64748B"),perm("DollarSign","Payments","#64748B"),perm("BookOpen","Accounting","#64748B"),perm("PieChart","Finance Reports","#64748B")]}
    ];
    
    const RB_ROLES=(D&&D.ROLES)||[], RB_PERMS=(D&&D.PERMS)||{}, RB_FR=(D&&D.FIELD_RULES)||[];
    const MODS=[["dashboard","Dashboard"],["jobcards","Job Cards"],["appointments","Appointments"],["estimates","Estimates"],["customers","Customers"],["vehicles","Vehicles"],["inventory","Inventory"],["procurement","Procurement"],["invoices","Invoices"],["payments","Payments"],["accounting","Accounting"],["hr","HR & Payroll"],["technicians","Technicians"],["crm","CRM"],["callcenter","Call Center"],["reports","Reports"],["ai","AI Platform"],["admin","Administration"],["settings","Settings"],["audit","Audit Log"],["network","Parts Network"]];
    const ACTS=[["v","View"],["c","Create"],["e","Edit"],["d","Delete"],["a","Approve"],["x","Export"]];
    const selRole=this.state.selRole, edits=this.state.edits;
    const grantOf=mod=>{ const k=selRole+"|"+mod; return (k in edits)?edits[k]:((RB_PERMS[mod]||{})[selRole]||""); };
    const selMeta=RB_ROLES.find(r=>r.id===selRole)||{label:"",ar:"",icon:"User",limit:0,scope:"branch",color:"#0A5ED7"};
    const SCOPE_L={all:["All branches","كل الفروع"],branch:["Own branch","فرعه"],own:["Own jobs","أعماله"],self:["Own records","سجلاته"],external:["External only","خارجي فقط"],platform:["Platform","المنصة"]};
    const roleChips=RB_ROLES.map(r=>{
      const on=r.id===selRole;
      return {label:rtl?r.ar:r.label, icon:r.icon, pick:()=>this.setState({selRole:r.id}),
        style:"display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:9999px;cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font-action);transition:all .15s ease;"+(on?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)")};
    });
    const visCount=MODS.filter(m=>grantOf(m[0]).includes("v")).length;
    const sc=SCOPE_L[selMeta.scope]||["—","—"];
    const selStats=[
      {label:t("Role"),value:rtl?selMeta.ar:selMeta.label,color:"var(--text-heading)"},
      {label:t("Data scope"),value:rtl?sc[1]:sc[0],color:"var(--salis-blue)"},
      {label:t("Approval limit"),value:selMeta.limit===null?t("Unlimited"):(selMeta.limit===0?t("No approval rights"):"SAR "+selMeta.limit.toLocaleString("en-US")),color:selMeta.limit===0?"var(--text-muted)":"#0BB3FF"},
      {label:t("Modules visible"),value:visCount+" / "+MODS.length,color:"var(--text-heading)"}];
    const rows=MODS.map(m=>{
      const g=grantOf(m[0]);
      return {label:t(m[1]), cells:ACTS.map(([a,al])=>{
        const on=g.includes(a);
        return {on, aria:t(al)+" "+t(m[1]),
          style:"width:24px;height:24px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:all .15s ease;"+(on?"background:var(--salis-gradient);border:none;color:#fff":"background:var(--surface-inset);border:1px solid var(--border-default);color:transparent"),
          toggle:()=>this.setState(st=>{
            const key=st.selRole+"|"+m[0];
            const cur=(key in st.edits)?st.edits[key]:((RB_PERMS[m[0]]||{})[st.selRole]||"");
            const next=cur.includes(a)?cur.split("").filter(x=>x!==a).join(""):cur+a;
            return {edits:{...st.edits,[key]:next}};
          })};
      })};
    });
    const hiddenFields=RB_FR.filter(f=>f.hidden.includes(selRole)).map(f=>rtl?f.ar:f.field);
    return{roleChips,selStats,rows,hiddenFields,hasHidden:hiddenFields.length>0,noHidden:hiddenFields.length===0,
      actHeads:ACTS.map(a=>t(a[1])),
      matrixSub:(rtl?selMeta.ar:selMeta.label)+" · "+visCount+" "+t("of")+" "+MODS.length+" "+t("modules"),
      grantAll:()=>this.setState(st=>{const e={...st.edits};MODS.forEach(m=>e[st.selRole+"|"+m[0]]="vcedax");return{edits:e};}),
      revokeAll:()=>this.setState(st=>{const e={...st.edits};MODS.forEach(m=>e[st.selRole+"|"+m[0]]="");return{edits:e};}),
      resetPerms:()=>this.setState({edits:{}}),
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,roles,
      t:{pickRole:t("Select a role"),matrixH:t("Permission Matrix"),module:t("Module"),grantAll:t("Grant all"),revokeAll:t("Revoke all"),reset:t("Reset to default"),hiddenH:t("Fields hidden from this role"),nothingHidden:t("This role can see every field."),admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Roles & Permissions"),subtitle:t("Administration"),createRole:t("Create Role"),users:t("users")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Roles & Permissions" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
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
                      <Icon name="ShieldCheck" size="28" />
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
                  <Icon name="Plus" size="16" />
                  {V.t?.createRole}
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
                <p style={{ margin: "0", fontSize: "11px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                  {V.t?.pickRole}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
                  {list(V.roleChips).map((r: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <button onClick={r?.pick} style={css(r?.style)}>
                        <Icon name={r?.icon} size="13" />
                        {r?.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: "12px" }}>
                {list(V.selStats).map((s: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ padding: "14px 16px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                      <p style={{ margin: "0", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                        {s?.label}
                      </p>
                      <p style={css(`margin:5px 0 0;font-size:17px;font-family:var(--font-display);font-weight:800;color:${s?.color ?? ""};font-variant-numeric:tabular-nums`)}>
                        {s?.value}
                      </p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ border: "1px solid var(--border-default)", borderRadius: "14px", background: "var(--surface-card)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                <div style={{ padding: "14px 18px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                  <div>
                    <p style={{ margin: "0", fontSize: "15px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                      {V.t?.matrixH}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                      {V.matrixSub}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "7px" }}>
                    <button onClick={V.grantAll} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "31px", padding: "0 12px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontSize: "11.5px", fontWeight: "600", color: "var(--text-body)", fontFamily: "var(--font-action)" }}>
                      {V.t?.grantAll}
                    </button>
                    <button onClick={V.revokeAll} className={cx(undefined, pseudo("hover", "border-color:#F97316"))} style={{ height: "31px", padding: "0 12px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontSize: "11.5px", fontWeight: "600", color: "#F97316", fontFamily: "var(--font-action)" }}>
                      {V.t?.revokeAll}
                    </button>
                    <button onClick={V.resetPerms} style={{ height: "31px", padding: "0 12px", borderRadius: "8px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontSize: "11.5px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                      {V.t?.reset}
                    </button>
                  </div>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "620px" }}>
                    <thead>
                      <tr style={{ background: "var(--surface-inset)" }}>
                        <th style={{ textAlign: "start", padding: "10px 18px", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)" }}>
                          {V.t?.module}
                        </th>
                        {list(V.actHeads).map((a: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <th style={{ padding: "10px 6px", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".03em", textTransform: "uppercase", color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                              {a}
                            </th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {list(V.rows).map((r: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <tr style={{ borderTop: "1px solid var(--border-default)" }}>
                            <td style={{ padding: "8px 18px", fontSize: "12.5px", fontWeight: "600", color: "var(--text-heading)", whiteSpace: "nowrap" }}>
                              {r?.label}
                            </td>
                            {list(r?.cells).map((c: any, $index: number) => (
                              <React.Fragment key={$index}>
                                <td style={{ padding: "6px", textAlign: "center" }}>
                                  <button onClick={c?.toggle} aria-label={c?.aria} style={css(c?.style)}>
                                    {c?.on ? (
                                      <>
                                        <Icon name="Check" size="11" strokeWidth={"3"} />
                                      </>
                                    ) : null}
                                  </button>
                                </td>
                              </React.Fragment>
                            ))}
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div style={{ border: "1px solid var(--border-default)", borderRadius: "14px", background: "var(--surface-card)", boxShadow: "var(--shadow-sm)", padding: "16px 18px" }}>
                {" "}
                <div style={{ display: "flex", alignItems: "center", gap: "9px", marginBottom: "11px" }}>
                  <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(249,115,22,.12)", color: "#F97316", display: "flex" }}>
                    <Icon name="EyeOff" size="14" />
                  </span>
                  <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                    {V.t?.hiddenH}
                  </p>
                </div>
                {" "}
                {V.hasHidden ? (
                  <>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {list(V.hiddenFields).map((h: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <span style={{ padding: "3px 10px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316", fontSize: "11.5px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                            {h}
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  </>
                ) : null}
                {" "}
                {V.noHidden ? (
                  <>
                    <p style={{ margin: "0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                      {V.t?.nothingHidden}
                    </p>
                  </>
                ) : null}
                {" "}
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(RolesPermissions);
