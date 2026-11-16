/**
 * KioskCheckIn — GENERATED from project/KioskCheckIn.dc.html by tools/dc2tsx.mjs.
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


type Props = { lang?: any; [key: string]: any } & ScreenRuntime;

class KioskCheckIn extends DCLogic<Props, any> {
  static defaultProps = {
    "lang": "en"
  };

  state={dark:true,lang:null,AR:{},plate:"",phone:"",selectedSvc:"Maintenance",time:""};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));this._updateTime();this._iv=setInterval(()=>this._updateTime(),1000);}
  componentWillUnmount(){clearInterval(this._iv);}
  _updateTime(){const d=new Date();this.setState({time:d.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit",hour12:true})});}
  renderVals(){
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const sel=this.state.selectedSvc;
    const svcs=[["Wrench","Maintenance"],["Cog","Repair"],["SearchCheck","Inspection"],["CircleDot","Tire Service"],["Droplets","Oil Change"]];
    const services=svcs.map(([icon,label])=>{const on=sel===label;return{icon,label:t(label),select:()=>this.setState({selectedSvc:label}),
      style:"display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 20px;border-radius:12px;cursor:pointer;transition:all .2s ease;"+(on?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 16px rgba(10,94,215,.4);border:none":"background:rgba(255,255,255,.05);color:rgba(255,255,255,.6);border:1px solid rgba(255,255,255,.1)")};});
    return{rootClass:"dark",dir:rtl?"rtl":"ltr",time:this.state.time,plate:this.state.plate,phone:this.state.phone,services,
      langLabel:rtl?"English":"عربي",
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      setPlate:e=>this.setState({plate:e.target.value}),setPhone:e=>this.setState({phone:e.target.value}),
      checkIn:()=>this.navigate("/workshop-check-in"),
      t:{tagline:rtl?"نظام إدارة ورش السيارات المتكامل":"Integrated Workshop Management",welcomeTitle:t("Vehicle Check-In"),
        welcomeDesc:rtl?"امسح رمز QR أو أدخل بيانات المركبة":"Scan your QR code or enter vehicle details",
        scanQR:rtl?"وجّه الكاميرا نحو رمز QR":"Point camera at QR code",or:rtl?"أو":"OR",
        plateNumber:rtl?"رقم اللوحة":"License Plate",phoneNumber:t("Phone"),checkInBtn:t("Check-In"),
        footer:rtl?"مدعوم من SALIS AUTO":"Powered by SALIS AUTO"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Kiosk-CheckIn" className={V.rootClass} style={{ width: "100%", minHeight: "100vh", display: "flex", flexDirection: "column", background: "#0B1F3B", fontFamily: "var(--font-ui,'Inter',sans-serif)", color: "#fff", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "-200px", right: "-200px", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.2),transparent 65%)", filter: "blur(80px)" }} />
          <div style={{ position: "absolute", bottom: "-200px", left: "-200px", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.12),transparent 65%)", filter: "blur(80px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", padding: "20px 32px", display: "flex", alignItems: "center", gap: "12px" }}>
          <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "48px", height: "auto" }} />
          <div>
            <h1 style={{ margin: "0", fontSize: "18px", fontFamily: "var(--font-display)", fontWeight: "900", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              SALIS AUTO
            </h1>
            <p style={{ margin: "0", fontSize: "11px", color: "rgba(255,255,255,.5)" }}>
              {V.t?.tagline}
            </p>
          </div>
          <div style={{ flex: "1" }} />
          <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "rgba(255,255,255,.5)", fontSize: "12px", fontFamily: "var(--font-mono)" }}>
            <Icon name="Clock" size="14" />
            <span dir="ltr">
              {V.time}
            </span>
          </div>
          <button onClick={V.toggleLang} style={{ height: "32px", padding: "0 10px", borderRadius: "6px", border: "1px solid rgba(255,255,255,.15)", background: "none", cursor: "pointer", color: "rgba(255,255,255,.6)", fontFamily: "var(--font-action)", fontSize: "11px", display: "flex", alignItems: "center", gap: "4px" }}>
            <Icon name="Globe" size="12" />
            <span>
              {V.langLabel}
            </span>
          </button>
        </div>
        <div style={{ flex: "1", position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px", gap: "32px", animation: "fadeUp .4s ease" }}>
          <div style={{ textAlign: "center" }}>
            <h2 style={{ margin: "0", fontSize: "36px", fontFamily: "var(--font-display)", fontWeight: "900", letterSpacing: "-.02em" }}>
              {V.t?.welcomeTitle}
            </h2>
            <p style={{ margin: "8px 0 0", fontSize: "16px", color: "rgba(255,255,255,.6)" }}>
              {V.t?.welcomeDesc}
            </p>
          </div>
          <div style={{ display: "flex", gap: "24px", width: "100%", maxWidth: "700px" }}>
            <div style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
              <div style={{ width: "200px", height: "200px", borderRadius: "20px", border: "3px solid rgba(10,94,215,.4)", background: "rgba(10,94,215,.05)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", animation: "glow 3s ease-in-out infinite" }}>
                <div style={{ position: "absolute", top: "0", left: "10%", right: "10%", height: "3px", background: "var(--salis-gradient)", borderRadius: "2px", animation: "scan 2s ease-in-out infinite" }} />
                <Icon name="QrCode" size="64" style={{ color: "rgba(10,94,215,.4)" }} />
              </div>
              <p style={{ margin: "0", fontSize: "14px", color: "rgba(255,255,255,.5)" }}>
                {V.t?.scanQR}
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px" }}>
              <div style={{ width: "1px", flex: "1", background: "rgba(255,255,255,.1)" }} />
              <span style={{ fontSize: "12px", color: "rgba(255,255,255,.3)", fontWeight: "600" }}>
                {V.t?.or}
              </span>
              <div style={{ width: "1px", flex: "1", background: "rgba(255,255,255,.1)" }} />
            </div>
            <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "16px", justifyContent: "center" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "rgba(255,255,255,.5)" }}>
                  {V.t?.plateNumber}
                </label>
                <input value={V.plate ?? ""} onChange={V.setPlate} dir="ltr" placeholder="RUH 4821" className={cx(undefined, pseudo("focus", "border-color:var(--salis-blue);box-shadow:0 0 0 4px rgba(10,94,215,.2);background:rgba(10,94,215,.08)"))} style={{ height: "56px", borderRadius: "12px", border: "2px solid rgba(255,255,255,.1)", background: "rgba(255,255,255,.05)", padding: "0 16px", fontFamily: "var(--font-mono)", fontSize: "20px", fontWeight: "700", color: "#fff", textAlign: "center", outline: "none", letterSpacing: ".08em", textTransform: "uppercase" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "rgba(255,255,255,.5)" }}>
                  {V.t?.phoneNumber}
                </label>
                <input value={V.phone ?? ""} onChange={V.setPhone} dir="ltr" placeholder="+966 5X XXX XXXX" className={cx(undefined, pseudo("focus", "border-color:var(--salis-blue);box-shadow:0 0 0 4px rgba(10,94,215,.2);background:rgba(10,94,215,.08)"))} style={{ height: "56px", borderRadius: "12px", border: "2px solid rgba(255,255,255,.1)", background: "rgba(255,255,255,.05)", padding: "0 16px", fontFamily: "var(--font-mono)", fontSize: "18px", color: "#fff", textAlign: "center", outline: "none" }} />
              </div>
              <button onClick={V.checkIn} style={{ height: "56px", border: "none", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "700", fontSize: "16px", cursor: "pointer", boxShadow: "0 8px 24px rgba(10,94,215,.4)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", letterSpacing: ".02em" }}>
                <Icon name="CheckCircle" size="20" />
                {V.t?.checkInBtn}
              </button>
            </div>
          </div>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center", maxWidth: "600px" }}>
            {list(V.services).map((svc: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={svc?.select} style={css(svc?.style)}>
                  <Icon name={svc?.icon} size="18" />
                  <span style={{ fontSize: "12px", fontWeight: "600" }}>
                    {svc?.label}
                  </span>
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>
        <div style={{ position: "relative", zIndex: "1", padding: "16px 32px", display: "flex", alignItems: "center", justifyContent: "center", gap: "16px", color: "rgba(255,255,255,.3)", fontSize: "11px" }}>
          <span>
            {V.t?.footer}
          </span>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(KioskCheckIn);
