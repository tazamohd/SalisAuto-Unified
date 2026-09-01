/**
 * RoleSelection — GENERATED from project/RoleSelection.dc.html by tools/dc2tsx.mjs.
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

class RoleSelection extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},picked:"Workshop Owner"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const rtl=lang==="ar";
    const items=[
      ["Crown","Workshop Owner",rtl?"إدارة كاملة للورشة والفريق":"Full workshop & team management","248 "+t("Users")],
      ["ClipboardList","Service Advisor",rtl?"استقبال العملاء وإدارة الطلبات":"Customer intake & service orders","1.2K "+t("Users")],
      ["Wrench","Technician",rtl?"تنفيذ الأعمال وتحديث الحالة":"Execute jobs & update status","3.4K "+t("Users")],
      ["Users","Manager",rtl?"التقارير والإشراف والصلاحيات":"Reports, oversight & permissions","680 "+t("Users")]
    ];
    const roles=items.map(([icon,label,desc,count])=>{const on=this.state.picked===label;
      return {icon,label:t(label),desc,count,select:()=>this.setState({picked:label}),
        iconStyle:"padding:10px;border-radius:12px;display:flex;flex-shrink:0;"+(on?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.25)":"background:rgba(10,94,215,.08);color:var(--salis-blue)"),
        style:"display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:14px;cursor:pointer;transition:all .2s ease;text-align:start;"+(on?"border:1.5px solid var(--salis-blue);background:rgba(10,94,215,.06);color:var(--salis-blue);box-shadow:0 8px 24px rgba(10,94,215,.12)":"border:1px solid var(--border-default);background:var(--surface-card);color:var(--text-body)")};
    });
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",roles,t:{title:t("Select Your Role"),subtitle:rtl?"اختر دورك في المنظومة":"Choose your role in the system",continue:t("Continue")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Role-Selection" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", bottom: "0", right: "0", width: "700px", height: "700px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", gap: "24px", maxWidth: "560px", width: "100%", padding: "16px", animation: "fadeUp .3s ease" }}>
          <div style={{ textAlign: "center" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "90px", height: "auto" }} />
            <h1 style={{ margin: "12px 0 0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "6px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.subtitle}
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "12px" }}>
            {list(V.roles).map((r: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={r?.select} style={css(r?.style)}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={css(r?.iconStyle)}>
                      <Icon name={r?.icon} size="20" />
                    </span>
                    <span style={{ fontFamily: "var(--font-action)", fontWeight: "700", fontSize: "14px" }}>
                      {r?.label}
                    </span>
                  </div>
                  <p style={{ margin: "0", fontSize: "12px", lineHeight: "1.4", opacity: ".75", textAlign: "start" }}>
                    {r?.desc}
                  </p>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", opacity: ".6" }}>
                    <Icon name="Users" size="12" />
                    <span>
                      {r?.count}
                    </span>
                  </div>
                </button>
              </React.Fragment>
            ))}
          </div>
          <a href={"/workspace-selection"} style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "48px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
            {V.t?.continue}
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(RoleSelection);
