/**
 * UsersTeams — GENERATED from project/UsersTeams.dc.html by tools/dc2tsx.mjs.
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

class UsersTeams extends DCLogic<Props, any> {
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
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="users-teams";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:12px;font-weight:500;background:"+bg+";color:"+fg;
    const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";
    const users=[
      {name:"Khalid Al-Amri",email:"khalid@salisauto.sa",initial:"K",role:t("Owner"),roleStyle:pill("rgba(10,94,215,.15)","#0A5ED7"),team:t("Management"),lastLogin:"2 min ago",status:t("Online"),stStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {name:"Ahmed Al-Rashid",email:"ahmed@salisauto.sa",initial:"A",role:t("Manager"),roleStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),team:t("Operations"),lastLogin:"1 hour ago",status:t("Online"),stStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {name:"Fatima Al-Zahrani",email:"fatima@salisauto.sa",initial:"F",role:t("Service Advisor"),roleStyle:pill("rgba(100,116,139,.1)","#64748B"),team:t("Front Desk"),lastLogin:"3 hours ago",status:t("Offline"),stStyle:pill("rgba(100,116,139,.1)","#64748B")},
      {name:"Omar Al-Ghamdi",email:"omar@salisauto.sa",initial:"O",role:t("Accountant"),roleStyle:pill("rgba(249,115,22,.1)","#F97316"),team:t("Finance"),lastLogin:"Yesterday",status:t("Offline"),stStyle:pill("rgba(100,116,139,.1)","#64748B")},
      {name:"Yousef Al-Otaibi",email:"yousef@salisauto.sa",initial:"Y",role:t("Technician"),roleStyle:pill("rgba(11,31,59,.1)","#0B1F3B"),team:t("Workshop"),lastLogin:"30 min ago",status:t("Online"),stStyle:pill("rgba(10,94,215,.1)","#0A5ED7")}
    ];
    const teams=[
      {name:t("Management"),icon:"Crown",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7"),count:"2",avatars:["K","A"]},
      {name:t("Workshop"),icon:"Wrench",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF"),count:"4",avatars:["Y","B","F","N"]},
      {name:t("Finance"),icon:"Calculator",iconStyle:ic("rgba(249,115,22,.1)","#F97316"),count:"2",avatars:["O","S"]}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,users,teams,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Users & Teams"),subtitle:t("Administration"),inviteUser:t("Invite User"),createTeam:t("Create Team"),users:t("Users"),user:t("User"),role:t("Role"),team:t("Team"),lastLogin:t("Last Login"),status:t("Status"),teams:t("Teams"),members:t("members")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Users & Teams" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                      <Icon name="Users" size="28" />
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
                  <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", color: "var(--salis-blue)" }}>
                    <Icon name="UserPlus" size="15" />
                    {V.t?.inviteUser}
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Plus" size="16" />
                    {V.t?.createTeam}
                  </button>
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "12px" }}>
                  <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.users}
                  </h3>
                  <span style={{ fontSize: "12px", fontWeight: "600", padding: "2px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                    8
                  </span>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-ui)", fontSize: "14px", color: "var(--text-primary)" }}>
                  <thead>
                    <tr>
                      <th style={{ height: "40px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.user}
                      </th>
                      <th style={{ height: "40px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.role}
                      </th>
                      <th style={{ height: "40px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.team}
                      </th>
                      <th style={{ height: "40px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.lastLogin}
                      </th>
                      <th style={{ height: "40px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.status}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list(V.users).map((u: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.04)"))} style={{ transition: "background .15s ease" }}>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                              <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                                {u?.initial}
                              </span>
                              <div>
                                <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                                  {u?.name}
                                </p>
                                <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                                  {u?.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)" }}>
                            <span style={css(u?.roleStyle)}>
                              {u?.role}
                            </span>
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)", color: "var(--text-muted)" }}>
                            {u?.team}
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)", color: "var(--text-muted)", fontSize: "13px" }}>
                            {u?.lastLogin}
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)" }}>
                            <span style={css(u?.stStyle)}>
                              {u?.status}
                            </span>
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.teams}
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px" }}>
                  {list(V.teams).map((tm: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ background: "var(--surface-inset)", borderRadius: "12px", padding: "16px", border: "1px solid var(--border-default)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                          <span style={css(tm?.iconStyle)}>
                            <Icon name={tm?.icon} size="16" />
                          </span>
                          <h4 style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {tm?.name}
                          </h4>
                        </div>
                        <div style={{ display: "flex", gap: "-6px", marginBottom: "8px" }}>
                          {list(tm?.avatars).map((av: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", border: "2px solid var(--surface-card)", marginInlineStart: "-6px" }}>
                                {av}
                              </span>
                            </React.Fragment>
                          ))}
                        </div>
                        <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)" }}>
                          {tm?.count}
                          {" "}
                          {V.t?.members}
                        </p>
                      </div>
                    </React.Fragment>
                  ))}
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

export default withScreenRuntime(UsersTeams);
