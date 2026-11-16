/**
 * RoleSelectionMobile — GENERATED from project/RoleSelection.Mobile.dc.html by tools/dc2tsx.mjs.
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

class RoleSelectionMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},picked:"Workshop Owner"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;const rtl=lang==="ar";
    const items=[
      ["Crown","Workshop Owner",rtl?"إدارة كاملة للورشة":"Full workshop management","248"],
      ["ClipboardList","Service Advisor",rtl?"استقبال العملاء":"Customer intake","1.2K"],
      ["Wrench","Technician",rtl?"تنفيذ الأعمال":"Execute jobs","3.4K"],
      ["Users","Manager",rtl?"التقارير والإشراف":"Reports & oversight","680"]
    ];
    const roles=items.map(([icon,label,desc,count])=>{const on=this.state.picked===label;
      return{icon,label:t(label),desc,count,select:()=>this.setState({picked:label}),
        iconStyle:"padding:8px;border-radius:10px;display:flex;flex-shrink:0;"+(on?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.25)":"background:rgba(10,94,215,.08);color:var(--salis-blue)"),
        style:"display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:12px;cursor:pointer;text-align:start;"+(on?"border:1.5px solid var(--salis-blue);background:rgba(10,94,215,.06);color:var(--salis-blue);box-shadow:0 6px 20px rgba(10,94,215,.1)":"border:1px solid var(--border-default);background:var(--surface-card);color:var(--text-body)")};
    });
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",roles,themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{title:t("Select Your Role"),subtitle:rtl?"اختر دورك في المنظومة":"Choose your role",continue:t("Continue")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Role-Selection-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", bottom: "0", right: "0", width: "340px", height: "340px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "2", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "8px", padding: "14px 16px" }}>
          <button onClick={V.toggleLang} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
            <Icon name="Globe" size="14" />
            <span>
              {V.langLabel}
            </span>
          </button>
          <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", padding: "8px 16px 24px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{ textAlign: "center" }}>
              <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "80px", height: "auto" }} />
              <h1 style={{ margin: "10px 0 0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                {V.t?.title}
              </h1>
              <p style={{ margin: "4px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                {V.t?.subtitle}
              </p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "10px" }}>
              {list(V.roles).map((r: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={r?.select} style={css(r?.style)}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={css(r?.iconStyle)}>
                        <Icon name={r?.icon} size="16" />
                      </span>
                      <span style={{ fontFamily: "var(--font-action)", fontWeight: "700", fontSize: "12px" }}>
                        {r?.label}
                      </span>
                    </div>
                    <p style={{ margin: "0", fontSize: "11px", lineHeight: "1.4", opacity: ".7", textAlign: "start" }}>
                      {r?.desc}
                    </p>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "10px", opacity: ".5" }}>
                      <Icon name="Users" size="10" />
                      <span>
                        {r?.count}
                      </span>
                    </div>
                  </button>
                </React.Fragment>
              ))}
            </div>
            <a href={"/workspace-selection"} style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "50px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              {V.t?.continue}
            </a>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(RoleSelectionMobile);
