/**
 * NativeIOS — GENERATED from project/Native.iOS.dc.html by tools/dc2tsx.mjs.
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
import { IOSDevice } from "@/dc/frames/ios-frame.jsx";

type Props = { theme?: any; lang?: any; userName?: any; [key: string]: any } & ScreenRuntime;

class NativeIOS extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "ar",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,email:"",pw:"",data:null,obSel:["Maintenance","Repair"]};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;
    const AR=D?D.AR:{},t=s=>rtl?(AR[s]||s):s;
    const stB=D?D.ST_BADGE:{};
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:500;background:"+bg+";color:"+fg+";text-transform:capitalize;white-space:nowrap";
    const jobs=(D?D.JOBS:[]).slice(0,3).map(j=>{
      const st=stB[j.st]||["rgba(100,116,139,.1)","#64748B"];
      return {id:j.id,cust:j.cust,veh:j.veh,st:t(j.st.replace(/_/g," ")),stStyle:pill(st[0],st[1])};
    });
    const obServices=(D?D.SERVICES:[]).map(([icon,label])=>{
      const on=this.state.obSel.includes(label);
      return {icon,label:t(label),
        style:"display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 6px;border-radius:12px;cursor:pointer;transition:all .2s ease;font-family:var(--font-action);"+(on?"border:1.5px solid var(--salis-blue);background:rgba(10,94,215,.06);color:var(--salis-blue)":"border:1px solid var(--border-default);background:var(--surface-card);color:var(--text-body)"),
        capStyle:"padding:8px;border-radius:10px;display:flex;"+(on?"background:var(--salis-gradient);color:#fff":"background:rgba(10,94,215,.08);color:var(--salis-blue)"),
        toggle:()=>this.setState(s=>({obSel:s.obSel.includes(label)?s.obSel.filter(x=>x!==label):[...s.obSel,label]}))};
    });
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const statCards=[["DollarSign","Total Revenue","$128,450","rgba(10,94,215,.1)","#0A5ED7"],["Wrench","Active Jobs","14","rgba(11,179,255,.1)","#0BB3FF"],["Users","Customers","248","rgba(11,31,59,.1)","#0B1F3B"]].map(c=>({icon:c[0],label:t(c[1]),value:c[2],iconStyle:"padding:8px;border-radius:10px;background:"+c[3]+";color:"+c[4]+";display:flex;flex-shrink:0"}));
    const svcB=D?D.SVC_BADGE:{};
    const jobsAll=(D?D.JOBS:[]).map(j=>{const s=svcB[j.svc]||["rgba(100,116,139,.1)","#64748B"];const st=stB[j.st]||s;return {id:j.id,cust:j.cust,veh:j.veh,svc:t(j.svc.replace(/_/g," ")),svcStyle:pill(s[0],s[1]),st:t(j.st.replace(/_/g," ")),stStyle:pill(st[0],st[1]),open:()=>this.navigate("/job-detail")};});
    const apptStMap={confirmed:pill("rgba(10,94,215,.1)","#0A5ED7"),awaiting:pill("rgba(249,115,22,.1)","#F97316")};
    const appts=(D?D.APPOINTMENTS:[]).map(a=>({time:a.time,cust:a.cust,veh:a.veh,svc:t(a.svc),status:a.status==="confirmed"?t("Confirmed"):t("Awaiting"),stStyle:apptStMap[a.status]}));
    const estStMap={draft:pill("rgba(100,116,139,.1)","#64748B"),sent:pill("rgba(11,179,255,.1)","#0BB3FF"),approved:pill("rgba(10,94,215,.1)","#0A5ED7")};
    const estimatesL=(D?D.ESTIMATES:[]).map(e=>({id:e.id,cust:e.cust,veh:e.veh,amount:e.amount,status:t(e.status[0].toUpperCase()+e.status.slice(1)),stStyle:estStMap[e.status]}));
    const customersL=(D?D.CUSTOMERS:[]).map(c=>({name:c.name,initial:c.name[0],phone:c.phone,vehicles:c.vehicles,spent:c.spent,last:c.last==="In Service"?t("In Service"):c.last}));
    const fleetStMap={active:pill("rgba(10,94,215,.1)","#0A5ED7"),renewal:pill("rgba(249,115,22,.1)","#F97316")};
    const fleetsL=(D?D.FLEETS:[]).map(f=>({name:f.name,vehicles:f.vehicles,active:f.active,status:f.contract==="active"?t("Active"):t("Renewal Due"),stStyle:fleetStMap[f.contract]}));
    const partsL=(D?D.PARTS:[]).map(p=>({name:p.name,sku:p.sku,stock:p.stock,reorder:p.reorder,price:p.price,stStyle:p.stock<p.reorder?pill("rgba(249,115,22,.1)","#F97316"):pill("rgba(10,94,215,.1)","#0A5ED7"),stLabel:p.stock<p.reorder?t("Low Stock"):t("In Stock Status")}));
    const techsL=(D?D.TECHS:[]).map(tc=>({name:tc.name,initial:tc.name[0],specialty:t(tc.specialty),jobs:tc.jobs,rating:tc.rating}));
    const invStMap={paid:pill("rgba(10,94,215,.1)","#0A5ED7"),unpaid:pill("rgba(100,116,139,.1)","#64748B"),overdue:pill("rgba(249,115,22,.1)","#F97316")};
    const invoicesL=(D?D.INVOICES:[]).map(i=>({id:i.id,cust:i.cust,amount:i.amount,due:i.due,status:t(i.status[0].toUpperCase()+i.status.slice(1)),stStyle:invStMap[i.status],open:()=>this.navigate("InvoiceDetail.dc.html?id="+encodeURIComponent(i.id))}));
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",dark,
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{signIn:t("Sign In"),creds:t("Enter your credentials to access your account"),email:t("Email"),password:t("Password"),
        registerTitle:t("Register"),phoneLabel:t("Phone"),haveAcct:rtl?"لديك حساب؟":"Already have an account?",
        resetPw:t("Reset Password"),resetPwDesc:t("We'll send a reset link to your email"),sendResetLink:t("Send Reset Link"),backToSignIn:t("Back to Sign In"),
        otpTitle:t("OTP Verification"),otpDesc:t("Enter the 6-digit code sent to")+"\nyour@email.com",verifyBtn:t("Verify"),resendHint:t("Didn't receive a code?"),resendCode:t("Resend Code"),
        twoFaTitle:t("Two-Factor Verification"),twoFaDesc:t("Enter the code from your authenticator app"),refreshHint:rtl?"يتم تحديث الرمز كل 30 ثانية":"Code refreshes every 30 seconds",
        selectRole:t("Select Your Role"),workshopOwner:t("Workshop Owner"),serviceAdvisor:t("Service Advisor"),technicianRole:t("Technician"),managerRole:t("Manager"),
        createPin:t("Create PIN"),biometricTitle:t("Biometric Setup"),biometricDesc:t("Use your fingerprint or face to sign in faster"),skipForNow:t("Skip for now"),
        obSvcHint2:rtl?"نظام إدارة ورش السيارات المتكامل":"Integrated automotive workshop management system",dashboard:t("Dashboard"),welcome:t("Welcome back,"),latestJobCards:t("Latest Job Cards"),obTitle:t("Workshop Setup"),obSvcHint:t("Select the services you offer"),obStep:t("Step")+" 2 "+t("of")+" 3",continue:t("Continue"),
        jobCardsTitle:t("Job Cards"),newJobCard:t("New Job Card"),appointmentsTitle:t("Appointments"),newAppointment:t("New Appointment"),estimatesTitle:t("Estimates"),newEstimate:t("New Estimate"),customersTitle:t("Customers"),addCustomer:t("Add Customer"),vehiclesLabel:t("Vehicles"),
        fleetTitle:t("Fleet Management"),addFleet:t("Add Fleet Account"),activeJobs:t("Active Jobs"),contract:t("Contract"),inventoryTitle:t("Inventory"),addPart:t("Add Part"),
        techniciansTitle:t("Technicians"),rating:t("Rating"),invoicesTitle:t("Invoices"),newInvoiceT:t("New Invoice"),subscriptionTitle:t("Subscription"),managePlan:t("Manage Plan"),usersLabel:t("Users"),storageLabel:t("Storage"),nextBilling:t("Next Billing Date"),currentPlan:t("Current Plan"),
        backupTitle:t("Backup & Export"),runBackup:t("Run Backup Now"),backupHistory:t("Backup History"),exportData:t("Export Data"),exportCustomers:t("Export Customers"),exportJobCards:t("Export Job Cards"),exportInvoices:t("Export Invoices"),
        profileTitle:t("Profile"),fullName:t("Full Name"),role:t("Role"),admin:roleLabel||t("ADMIN"),changePassword:t("Change Password"),currentPassword:t("Current Password"),newPassword:t("New Password"),saveChanges:t("Save Changes"),
        wsCheckIn:t("Vehicle Check-In"),wsOdometer:t("Odometer Reading"),wsFuel:t("Fuel Level"),wsPhotos:rtl?"إضافة صور":"Add Photos",wsComplete:t("Complete Check-In"),
        wsInspection:t("Vehicle Inspection"),wsPass:t("Pass"),wsFail:t("Fail"),
        wsEstimate:t("Cost Estimate"),wsSubtotal:t("Subtotal"),wsVat:t("VAT (15%)"),wsTotal:t("Grand Total"),wsApprove:t("Approve Estimate"),
        wsQC:t("Quality Control"),wsReturnRepair:t("Return to Repair"),wsApproveQC:t("Approve QC"),
        wsDelivery:t("Vehicle Delivery"),wsCheckInOdo:rtl?"عند الاستلام":"At Check-In",wsDeliveryOdo:rtl?"عند التسليم":"At Delivery",wsCompleteDelivery:t("Complete Delivery"),
        wsSignature:t("Customer Signature"),wsJobCard:t("Job Card"),wsCustomer:t("Customer"),wsVehicle:t("Vehicle"),wsAmount:rtl?"المبلغ":"Amount",wsTapSign:rtl?"انقر للتوقيع":"Tap to sign",wsAuthorize:t("I authorize the above work"),wsConfirmSig:t("Confirm Signature"),
        wsInvoice:t("Create Invoice"),wsSendInv:t("Send Invoice"),wsCalendar:t("Calendar"),wsNotifs:t("Notification Center"),wsHR:t("HR & Payroll"),wsReports:t("Reports & Analytics")},
      email:this.state.email,pw:this.state.pw,
      setEmail:e=>this.setState({email:e.target.value}),setPw:e=>this.setState({pw:e.target.value}),
      submit:e=>{e.preventDefault();},
      nextChev:rtl?"ChevronLeft":"ChevronRight",
      userName,userInitial:userName.trim()[0]||"K",jobs,statCards,obServices,
      jobsAll,appts,estimatesL,customersL,fleetsL,partsL,techsL,invoicesL,
      wsInspCats:[{icon:"Cog",label:t("Engine & Transmission"),items:[t("Oil Level"),t("Coolant"),t("Transmission Fluid")]},{icon:"Disc",label:t("Brakes & Suspension"),items:[t("Brake Pads"),t("Brake Discs")]},{icon:"CircleDot",label:t("Tires & Wheels"),items:[t("Tire Tread"),t("Tire Pressure")]},{icon:"Zap",label:t("Electrical & Lighting"),items:[t("Battery"),t("Headlights")]}],
      wsEstParts:[{name:t("Oil Filter (Toyota)"),detail:"1 × SAR 45",total:"SAR 45"},{name:t("Brake Pads (Front)"),detail:"1 × SAR 310",total:"SAR 310"},{name:t("Air Filter (Universal)"),detail:"1 × SAR 95",total:"SAR 95"},{name:t("Diagnostics"),detail:"1.5h × SAR 150/hr",total:"SAR 225"},{name:t("Brake Repair"),detail:"2h × SAR 180/hr",total:"SAR 360"}],
      wsQCItems:["Repair Verified","Fluids Topped","Test Drive","Cleaned","Documentation"].map((l,i)=>{const on=i<2;return{label:t(l==="Documentation"?"Documents Ready":l),on,
        cbStyle:"width:18px;height:18px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;"+(on?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
        badge:"font-size:9px;font-weight:600;padding:2px 6px;border-radius:9999px;"+(on?"background:rgba(10,94,215,.1);color:var(--salis-blue)":"background:var(--surface-inset);color:var(--text-muted)"),status:on?t("QC Pass"):t("Pending")};}),
      wsDeliveryItems:[["Bell","Customer Notified",true],["Key","Keys Returned",true],["FileText","Documents Ready",false],["Receipt","Invoice Attached",false]].map(([icon,l,on])=>({icon,label:t(l),on,
        cbStyle:"width:18px;height:18px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;"+(on?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent")})),
      wsInvItems:[{name:t("Brake Pads (Front)"),total:"SAR 310"},{name:t("Oil Filter (Toyota)")+" ×2",total:"SAR 90"},{name:t("Diagnostics")+" 1.5h",total:"SAR 225"},{name:t("Brake Repair")+" 2h",total:"SAR 360"},{name:t("Oil Change"),total:"SAR 590"}],
      wsNotifItems:[
        {icon:"Wrench",title:t("New Job Card Created"),body:"Sara Al-Mutairi · Ford Explorer",time:t("just now"),dot:true,bg:"background:rgba(10,94,215,.03)",iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)"},
        {icon:"Calendar",title:t("Appointment Confirmed"),body:"Ahmed Al-Rashid · Maintenance",time:"5m",dot:true,bg:"background:rgba(10,94,215,.03)",iconBg:"background:rgba(11,179,255,.1);color:#0BB3FF"},
        {icon:"AlertTriangle",title:t("Invoice Overdue"),body:"Fatima Al-Zahrani · SAR 4,250",time:"2h",dot:true,bg:"background:rgba(10,94,215,.03)",iconBg:"background:rgba(249,115,22,.1);color:#F97316"},
        {icon:"Package",title:t("Low Stock Alert"),body:"Brake Pads · 18/25",time:"3h",dot:true,bg:"background:rgba(10,94,215,.03)",iconBg:"background:rgba(249,115,22,.1);color:#F97316"},
        {icon:"CreditCard",title:t("Payment Received"),body:"Omar Al-Ghamdi · SAR 620",time:t("yesterday"),dot:false,bg:"",iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)"}],
      wsEmployees:[
        {name:"Yousef Al-Otaibi",initial:"Y",role:t("Technician"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
        {name:"Bandar Al-Qahtani",initial:"B",role:t("Technician"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
        {name:"Faisal Al-Harbi",initial:"F",role:t("Technician"),status:t("On Leave"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF")},
        {name:"Khalid Al-Amri",initial:"K",role:t("Manager"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")}],
      wsServiceBreakdown:[{label:t("Maintenance"),pct:35,bar:"background:var(--salis-gradient)"},{label:t("Repair"),pct:28,bar:"background:#0BB3FF"},{label:t("Diagnostics"),pct:18,bar:"background:var(--salis-blue)"},{label:t("Inspection"),pct:12,bar:"background:#64748B"}]
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Native-iOS" className={V.rootClass} style={{ minHeight: "100vh", background: "#1a1f2b", fontFamily: "var(--font-ui,'Inter',sans-serif)", display: "flex", flexDirection: "column", gap: "24px", alignItems: "center", padding: "32px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button onClick={V.toggleLang} style={{ height: "32px", padding: "0 12px", borderRadius: "8px", border: "1px solid #33394a", background: "#232939", color: "#cbd5e1", fontFamily: "var(--font-action)", fontSize: "12px", cursor: "pointer" }}>
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ height: "32px", width: "32px", borderRadius: "8px", border: "1px solid #33394a", background: "#232939", color: "#cbd5e1", cursor: "pointer" }}>
            <Icon name={V.themeIcon} size="15" />
          </button>
          <span style={{ color: "#64748b", fontFamily: "var(--font-action)", fontSize: "12px" }}>
            iOS · SALIS AUTO
          </span>
        </div>
        <div style={{ display: "flex", gap: "32px", flexWrap: "wrap", justifyContent: "center" }}>
          <IOSDevice title={"Login"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
                <div style={{ position: "absolute", top: "0", right: "0", width: "280px", height: "280px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
              </div>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", padding: "12px 20px 20px", position: "relative", zIndex: "1", gap: "20px" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
                  <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "104px", height: "auto" }} />
                  <div style={{ textAlign: "center" }}>
                    <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)" }}>
                      {V.t?.signIn}
                    </h2>
                    <p style={{ margin: "4px 0 0", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-muted)" }}>
                      {V.t?.creds}
                    </p>
                  </div>
                </div>
                <form onSubmit={V.submit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.email}
                    </label>
                    <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <Icon name="Mail" size="17" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", zIndex: "1" }} />
                      <input type="email" placeholder="your@email.com" value={V.email ?? ""} onChange={V.setEmail} style={{ width: "100%", height: "46px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "36px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.password}
                    </label>
                    <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <Icon name="Lock" size="17" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", zIndex: "1" }} />
                      <input type="password" placeholder="••••••••" value={V.pw ?? ""} onChange={V.setPw} style={{ width: "100%", height: "46px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "36px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                    </span>
                  </div>
                  <button type="submit" style={{ width: "100%", height: "48px", border: "none", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    {V.t?.signIn}
                  </button>
                </form>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Splash"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--bg-page)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: "0", pointerEvents: "none" }}>
                <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "400px", height: "400px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.15),transparent 65%)", filter: "blur(60px)" }} />
              </div>
              <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
                <div style={{ position: "relative" }}>
                  <div style={{ position: "absolute", inset: "-16px", background: "var(--salis-gradient)", borderRadius: "20px", filter: "blur(24px)", opacity: ".25" }} />
                  <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ position: "relative", width: "120px", height: "auto" }} />
                </div>
                <h1 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "900", fontSize: "22px", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  SALIS AUTO
                </h1>
                <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)", letterSpacing: ".02em" }}>
                  {V.t?.obSvcHint2}
                </p>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Register"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: "0", pointerEvents: "none" }}>
                <div style={{ position: "absolute", top: "0", right: "0", width: "280px", height: "280px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
              </div>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", padding: "12px 20px 20px", position: "relative", zIndex: "1", gap: "16px" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                  <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "80px", height: "auto" }} />
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "19px", color: "var(--text-heading)" }}>
                    {V.t?.registerTitle}
                  </h2>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.fullName}
                    </label>
                    <input placeholder="Khalid Al-Amri" style={{ height: "44px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.email}
                    </label>
                    <input placeholder="your@email.com" style={{ height: "44px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.phoneLabel}
                    </label>
                    <input dir="ltr" placeholder="+966 5X XXX XXXX" style={{ height: "44px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.password}
                    </label>
                    <input type="password" placeholder="••••••••" style={{ height: "44px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                  </div>
                  <button style={{ width: "100%", height: "48px", border: "none", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    {V.t?.registerTitle}
                  </button>
                  <p style={{ margin: "0", textAlign: "center", fontSize: "12px", color: "var(--text-muted)" }}>
                    {V.t?.haveAcct}
                    {" "}
                    <span style={{ color: "var(--salis-blue)", fontWeight: "600" }}>
                      {V.t?.signIn}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Forgot Password"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: "0", pointerEvents: "none" }}>
                <div style={{ position: "absolute", top: "0", right: "0", width: "280px", height: "280px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
              </div>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "20px", position: "relative", zIndex: "1", gap: "20px" }}>
                <span style={{ padding: "14px", borderRadius: "50%", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="KeyRound" size="26" />
                </span>
                <div style={{ textAlign: "center" }}>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "19px", color: "var(--text-heading)" }}>
                    {V.t?.resetPw}
                  </h2>
                  <p style={{ margin: "6px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    {V.t?.resetPwDesc}
                  </p>
                </div>
                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.email}
                    </label>
                    <input placeholder="your@email.com" style={{ width: "100%", height: "46px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                  </div>
                  <button style={{ width: "100%", height: "48px", border: "none", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    {V.t?.sendResetLink}
                  </button>
                </div>
                <span style={{ fontSize: "13px", color: "var(--salis-blue)", fontWeight: "500" }}>
                  {V.t?.backToSignIn}
                </span>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"OTP"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", position: "relative", overflow: "hidden" }}>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "20px", gap: "20px" }}>
                <span style={{ padding: "14px", borderRadius: "50%", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="Mail" size="26" />
                </span>
                <div style={{ textAlign: "center" }}>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "19px", color: "var(--text-heading)" }}>
                    {V.t?.otpTitle}
                  </h2>
                  <p style={{ margin: "6px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    {V.t?.otpDesc}
                  </p>
                </div>
                <div dir="ltr" style={{ display: "flex", gap: "8px" }}>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                    3
                  </span>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                    7
                  </span>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--salis-blue)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                    •
                  </span>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", color: "var(--text-faint)" }} />
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", color: "var(--text-faint)" }} />
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", color: "var(--text-faint)" }} />
                </div>
                <button style={{ width: "100%", height: "48px", border: "none", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  {V.t?.verifyBtn}
                </button>
                <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)" }}>
                  {V.t?.resendHint}
                  {" "}
                  <span style={{ color: "var(--salis-blue)", fontWeight: "600" }}>
                    {V.t?.resendCode}
                  </span>
                </p>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"2FA"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)" }}>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "20px", gap: "20px" }}>
                <span style={{ padding: "14px", borderRadius: "50%", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="ShieldCheck" size="26" />
                </span>
                <div style={{ textAlign: "center" }}>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "19px", color: "var(--text-heading)" }}>
                    {V.t?.twoFaTitle}
                  </h2>
                  <p style={{ margin: "6px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    {V.t?.twoFaDesc}
                  </p>
                </div>
                <div dir="ltr" style={{ display: "flex", gap: "8px" }}>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                    4
                  </span>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                    9
                  </span>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                    2
                  </span>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--salis-blue)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                    •
                  </span>
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", color: "var(--text-faint)" }} />
                  <span style={{ width: "42px", height: "50px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", color: "var(--text-faint)" }} />
                </div>
                <button style={{ width: "100%", height: "48px", border: "none", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  {V.t?.verifyBtn}
                </button>
                <p style={{ margin: "0", fontSize: "11px", color: "var(--text-faint)" }}>
                  {V.t?.refreshHint}
                </p>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Role Selection"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)" }}>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", padding: "20px", gap: "18px" }}>
                <div style={{ textAlign: "center" }}>
                  <img src={"/assets/salis-logo.png"} alt="" style={{ width: "70px", height: "auto" }} />
                  <h2 style={{ margin: "10px 0 0", fontFamily: "var(--font-display)", fontWeight: "800", fontSize: "18px", color: "var(--text-heading)" }}>
                    {V.t?.selectRole}
                  </h2>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "10px" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", padding: "16px 10px", borderRadius: "14px", border: "1.5px solid var(--salis-blue)", background: "rgba(10,94,215,.06)", color: "var(--salis-blue)" }}>
                    <span style={{ padding: "10px", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                      <Icon name="Crown" size="18" />
                    </span>
                    <span style={{ fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px" }}>
                      {V.t?.workshopOwner}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", padding: "16px 10px", borderRadius: "14px", border: "1px solid var(--border-default)", background: "var(--surface-card)", color: "var(--text-body)" }}>
                    <span style={{ padding: "10px", borderRadius: "12px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                      <Icon name="ClipboardList" size="18" />
                    </span>
                    <span style={{ fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px" }}>
                      {V.t?.serviceAdvisor}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", padding: "16px 10px", borderRadius: "14px", border: "1px solid var(--border-default)", background: "var(--surface-card)", color: "var(--text-body)" }}>
                    <span style={{ padding: "10px", borderRadius: "12px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                      <Icon name="Wrench" size="18" />
                    </span>
                    <span style={{ fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px" }}>
                      {V.t?.technicianRole}
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", padding: "16px 10px", borderRadius: "14px", border: "1px solid var(--border-default)", background: "var(--surface-card)", color: "var(--text-body)" }}>
                    <span style={{ padding: "10px", borderRadius: "12px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                      <Icon name="Users" size="18" />
                    </span>
                    <span style={{ fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px" }}>
                      {V.t?.managerRole}
                    </span>
                  </div>
                </div>
                <button style={{ width: "100%", height: "48px", border: "none", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  {V.t?.continue}
                </button>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Create PIN"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--bg-page)", gap: "22px", padding: "20px" }}>
              <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "19px", color: "var(--text-heading)" }}>
                {V.t?.createPin}
              </h2>
              <div style={{ display: "flex", gap: "14px" }}>
                <span style={{ width: "16px", height: "16px", borderRadius: "50%", background: "var(--salis-gradient)" }} />
                <span style={{ width: "16px", height: "16px", borderRadius: "50%", background: "var(--salis-gradient)" }} />
                <span style={{ width: "16px", height: "16px", borderRadius: "50%", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }} />
                <span style={{ width: "16px", height: "16px", borderRadius: "50%", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,60px)", gap: "10px" }}>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  1
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  2
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  3
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  4
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  5
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  6
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  7
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  8
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  9
                </span>
                <span style={{ width: "60px", height: "60px" }} />
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  0
                </span>
                <span style={{ width: "60px", height: "60px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)" }}>
                  <Icon name="Delete" size="20" />
                </span>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Biometric"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--bg-page)", gap: "16px", padding: "20px", textAlign: "center" }}>
              <span style={{ display: "inline-flex", padding: "22px", borderRadius: "50%", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)" }}>
                <Icon name="Fingerprint" size="40" />
              </span>
              <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "800", fontSize: "19px", color: "var(--text-heading)" }}>
                {V.t?.biometricTitle}
              </h2>
              <p style={{ margin: "0", fontSize: "13px", color: "var(--text-muted)", maxWidth: "260px" }}>
                {V.t?.biometricDesc}
              </p>
              <button style={{ width: "100%", height: "48px", border: "none", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", marginTop: "8px" }}>
                {V.t?.continue}
              </button>
              <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                {V.t?.skipForNow}
              </span>
            </div>
          </IOSDevice>
          <IOSDevice title={"Onboarding"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "14px 16px 0", flexShrink: "0" }}>
                <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "17px", color: "var(--text-heading)" }}>
                  {V.t?.obTitle}
                </h2>
                <p style={{ margin: "2px 0 0", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-muted)" }}>
                  {V.t?.obSvcHint}
                </p>
              </div>
              <div style={{ padding: "14px 16px", flex: "1", overflowY: "auto" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "10px" }}>
                  {list(V.obServices).map((s: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <button onClick={s?.toggle} style={css(s?.style)}>
                        {" "}
                        <span style={css(s?.capStyle)}>
                          <Icon name={s?.icon} size="18" />
                        </span>
                        {" "}
                        <span style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", textAlign: "center" }}>
                          {s?.label}
                        </span>
                        {" "}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ padding: "14px 16px", borderTop: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" }}>
                <span style={{ fontFamily: "var(--font-action)", fontSize: "11px", color: "var(--text-faint)" }}>
                  {V.t?.obStep}
                </span>
                <span style={{ flex: "1" }} />
                <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "44px", padding: "0 20px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  {V.t?.continue}
                  <Icon name={V.nextChev} size="16" />
                </button>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Dashboard"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "10px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" }}>
                <div style={{ padding: "8px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Sparkles" size="18" />
                </div>
                <div style={{ minWidth: "0" }}>
                  <h1 style={{ margin: "0", fontSize: "19px", fontFamily: "var(--font-display)", fontWeight: "900", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                    {V.t?.dashboard}
                  </h1>
                  <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                    {V.t?.welcome}
                    {" "}
                    <span style={{ fontWeight: "600", color: "var(--text-heading)" }}>
                      {V.userName}
                    </span>
                  </p>
                </div>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "4px 16px 20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                {list(V.statCards).map((c: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: "0" }}>
                        <span style={css(c?.iconStyle)}>
                          <Icon name={c?.icon} size="16" />
                        </span>
                        <div style={{ minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {c?.label}
                          </p>
                          <h4 style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                            {c?.value}
                          </h4>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: "12px", fontWeight: "700", color: "var(--text-heading)", textTransform: "uppercase", letterSpacing: ".03em" }}>
                    {V.t?.latestJobCards}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {list(V.jobs).map((j: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "6px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                              {j?.id}
                            </span>
                            <span style={css(j?.stStyle)}>
                              {j?.st}
                            </span>
                          </div>
                          <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                            {j?.cust}
                            {" · "}
                            {j?.veh}
                          </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Job Cards"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Wrench" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.jobCardsTitle}
                </h2>
                <Icon name="Plus" size="18" style={{ color: "var(--salis-blue)" }} />
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.jobsAll).map((j: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div onClick={j?.open} style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "6px", cursor: "pointer" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {j?.id}
                        </span>
                        <span style={css(j?.stStyle)}>
                          {j?.st}
                        </span>
                      </div>
                      <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                        {j?.cust}
                        {" · "}
                        {j?.veh}
                      </span>
                      <span style={css(`${j?.svcStyle ?? ""};align-self:flex-start`)}>
                        {j?.svc}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Appointments"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Calendar" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.appointmentsTitle}
                </h2>
                <Icon name="Plus" size="18" style={{ color: "var(--salis-blue)" }} />
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.appts).map((a: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "700", color: "var(--salis-blue)", flexShrink: "0" }}>
                        {a?.time}
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {a?.cust}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {a?.veh}
                          {" · "}
                          {a?.svc}
                        </p>
                      </div>
                      <span style={css(a?.stStyle)}>
                        {a?.status}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Estimates"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="FileText" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.estimatesTitle}
                </h2>
                <Icon name="Plus" size="18" style={{ color: "var(--salis-blue)" }} />
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.estimatesL).map((e: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {e?.id}
                        </span>
                        <span style={css(e?.stStyle)}>
                          {e?.status}
                        </span>
                      </div>
                      <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                        {e?.cust}
                        {" · "}
                        {e?.veh}
                      </span>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {e?.amount}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Customers"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Users" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.customersTitle}
                </h2>
                <Icon name="Plus" size="18" style={{ color: "var(--salis-blue)" }} />
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.customersL).map((c: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                        {c?.initial}
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {c?.name}
                        </p>
                        <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {c?.phone}
                        </p>
                      </div>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", fontWeight: "600", color: "var(--salis-blue)" }}>
                        {c?.spent}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Fleet Management"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Truck" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.fleetTitle}
                </h2>
                <Icon name="Plus" size="18" style={{ color: "var(--salis-blue)" }} />
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.fleetsL).map((f: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {f?.name}
                        </span>
                        <span style={css(f?.stStyle)}>
                          {f?.status}
                        </span>
                      </div>
                      <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                        {f?.vehicles}
                        {" "}
                        {V.t?.vehiclesLabel}
                        {" · "}
                        {f?.active}
                        {" "}
                        {V.t?.activeJobs}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Inventory"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Package" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.inventoryTitle}
                </h2>
                <Icon name="Plus" size="18" style={{ color: "var(--salis-blue)" }} />
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.partsL).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {p?.name}
                        </span>
                        <span style={css(p?.stStyle)}>
                          {p?.stLabel}
                        </span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)" }}>
                        <span dir="ltr">
                          {p?.sku}
                        </span>
                        <span>
                          {p?.stock}
                          {" "}
                          {V.t?.usersLabel}
                        </span>
                        <span style={{ fontFamily: "var(--font-mono)" }}>
                          {p?.price}
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Technicians"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="HardHat" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.techniciansTitle}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "10px" }}>
                {list(V.techsL).map((tc: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", textAlign: "center" }}>
                      <span style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: "700" }}>
                        {tc?.initial}
                      </span>
                      <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {tc?.name}
                      </p>
                      <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                        {tc?.specialty}
                      </p>
                      <span style={{ fontSize: "11px", color: "var(--salis-blue)", fontWeight: "600" }}>
                        {"★ "}
                        {tc?.rating}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Invoices"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Receipt" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.invoicesTitle}
                </h2>
                <Icon name="Plus" size="18" style={{ color: "var(--salis-blue)" }} />
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.invoicesL).map((i: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div onClick={i?.open} style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "6px", cursor: "pointer" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {i?.id}
                        </span>
                        <span style={css(i?.stStyle)}>
                          {i?.status}
                        </span>
                      </div>
                      <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                        {i?.cust}
                      </span>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {i?.due}
                        </span>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {i?.amount}
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Subscription"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="CreditCard" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.subscriptionTitle}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                      {V.t?.currentPlan}
                    </span>
                    <span style={{ fontSize: "13px", fontWeight: "700", color: "var(--salis-blue)" }}>
                      PRO
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-body)" }}>
                    <span>
                      {V.t?.usersLabel}
                    </span>
                    <span>
                      8/10
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-body)" }}>
                    <span>
                      {V.t?.storageLabel}
                    </span>
                    <span>
                      62/100 GB
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-body)" }}>
                    <span>
                      {V.t?.nextBilling}
                    </span>
                    <span>
                      Aug 1, 2026
                    </span>
                  </div>
                </div>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "44px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer" }}>
                  {V.t?.managePlan}
                </button>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Backup & Export"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Shield" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.backupTitle}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "44px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer" }}>
                  <Icon name="RefreshCw" size="15" />
                  {V.t?.runBackup}
                </button>
                <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <h3 style={{ margin: "0", fontSize: "12px", fontWeight: "700", color: "var(--text-heading)", textTransform: "uppercase", letterSpacing: ".03em" }}>
                    {V.t?.backupHistory}
                  </h3>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-muted)" }}>
                    <span>
                      Jul 20, 2026
                    </span>
                    <span style={{ color: "var(--salis-blue)" }}>
                      ✓
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-muted)" }}>
                    <span>
                      Jul 19, 2026
                    </span>
                    <span style={{ color: "var(--salis-blue)" }}>
                      ✓
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-muted)" }}>
                    <span>
                      Jul 18, 2026
                    </span>
                    <span style={{ color: "var(--salis-blue)" }}>
                      ✓
                    </span>
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <h3 style={{ margin: "0", fontSize: "12px", fontWeight: "700", color: "var(--text-heading)", textTransform: "uppercase", letterSpacing: ".03em" }}>
                    {V.t?.exportData}
                  </h3>
                  <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                    {V.t?.exportCustomers}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                    {V.t?.exportJobCards}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                    {V.t?.exportInvoices}
                  </span>
                </div>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Profile"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="UserCircle" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.profileTitle}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span style={{ width: "48px", height: "48px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "17px", fontWeight: "700" }}>
                    {V.userInitial}
                  </span>
                  <div>
                    <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.userName}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      {V.t?.role}
                      {": "}
                      {V.t?.admin}
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                    {V.t?.fullName}
                  </label>
                  <input value={V.userName ?? ""} readOnly style={{ height: "44px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                </div>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "44px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer" }}>
                  {V.t?.saveChanges}
                </button>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Check-In"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="ClipboardCheck" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
                  {V.t?.wsCheckIn}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flexShrink: "0" }}>
                    A
                  </span>
                  <div>
                    <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                      Ahmed Al-Rashid
                    </p>
                    <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      Toyota Camry 2022 · RUH 4821
                    </p>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      {V.t?.wsOdometer}
                    </span>
                    <p dir="ltr" style={{ margin: "4px 0 0", fontFamily: "var(--font-mono)", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      42,180 km
                    </p>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      {V.t?.wsFuel}
                    </span>
                    <p style={{ margin: "4px 0 0", fontSize: "15px", fontWeight: "700", color: "var(--salis-blue)" }}>
                      3/4
                    </p>
                  </div>
                </div>
                <div style={{ height: "80px", borderRadius: "10px", border: "1.5px dashed var(--border-strong)", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", color: "var(--text-muted)" }}>
                  <Icon name="Camera" size="18" />
                  <span style={{ fontSize: "12px" }}>
                    {V.t?.wsPhotos}
                  </span>
                </div>
                <button style={{ width: "100%", height: "46px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                  <Icon name="Check" size="16" />
                  {V.t?.wsComplete}
                </button>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Inspection"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="SearchCheck" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.wsInspection}
                </h2>
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <div style={{ width: "48px", height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
                    <div style={{ height: "100%", width: "33%", borderRadius: "2px", background: "var(--salis-gradient)" }} />
                  </div>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--salis-blue)" }}>
                    33%
                  </span>
                </div>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.wsInspCats).map((c: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ padding: "4px", borderRadius: "6px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                          <Icon name={c?.icon} size="13" />
                        </span>
                        <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {c?.label}
                        </span>
                      </div>
                      {list(c?.items).map((it: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "6px 0", borderBottom: "1px solid var(--border-default)" }}>
                            <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                              {it}
                            </span>
                            <span style={{ height: "24px", padding: "0 8px", borderRadius: "4px", background: "var(--surface-inset)", color: "var(--text-muted)", fontSize: "10px", fontWeight: "600", display: "flex", alignItems: "center" }}>
                              {V.t?.wsPass}
                            </span>
                            <span style={{ height: "24px", padding: "0 8px", borderRadius: "4px", background: "var(--surface-inset)", color: "var(--text-muted)", fontSize: "10px", fontWeight: "600", display: "flex", alignItems: "center" }}>
                              {V.t?.wsFail}
                            </span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Estimate"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Receipt" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
                  {V.t?.wsEstimate}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.wsEstParts).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px 12px", border: "1px solid var(--border-default)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <p style={{ margin: "0", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                          {p?.name}
                        </p>
                        <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                          {p?.detail}
                        </p>
                      </div>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {p?.total}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
                <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "14px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-muted)" }}>
                    <span>
                      {V.t?.wsSubtotal}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                      SAR 1,345
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-muted)" }}>
                    <span>
                      {V.t?.wsVat}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                      SAR 201.75
                    </span>
                  </div>
                  <div style={{ height: "1px", background: "var(--border-default)" }} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "16px", fontWeight: "800", color: "var(--text-heading)" }}>
                    <span>
                      {V.t?.wsTotal}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                      SAR 1,546.75
                    </span>
                  </div>
                </div>
                <button style={{ width: "100%", height: "44px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                  <Icon name="Check" size="14" />
                  {V.t?.wsApprove}
                </button>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Quality Control"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="ShieldCheck" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
                  {V.t?.wsQC}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "0" }}>
                  {list(V.wsQCItems).map((q: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                        <span style={css(q?.cbStyle)}>
                          {q?.on ? (
                            <>
                              <Icon name="Check" size="10" strokeWidth={"3"} />
                            </>
                          ) : null}
                        </span>
                        <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                          {q?.label}
                        </span>
                        <span style={css(q?.badge)}>
                          {q?.status}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button style={{ flex: "1", height: "42px", border: "1px solid var(--salis-orange)", borderRadius: "10px", background: "none", color: "var(--salis-orange)", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px", cursor: "pointer" }}>
                    {V.t?.wsReturnRepair}
                  </button>
                  <button style={{ flex: "1", height: "42px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px", cursor: "pointer" }}>
                    {V.t?.wsApproveQC}
                  </button>
                </div>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Delivery"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="CarFront" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
                  {V.t?.wsDelivery}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "14px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ flex: "1", textAlign: "center" }}>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      {V.t?.wsCheckInOdo}
                    </span>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      42,180 km
                    </p>
                  </div>
                  <Icon name="ArrowRight" size="14" style={{ color: "var(--text-muted)" }} />
                  <div style={{ flex: "1", textAlign: "center" }}>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      {V.t?.wsDeliveryOdo}
                    </span>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--salis-blue)" }}>
                      42,195 km
                    </p>
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "0" }}>
                  {list(V.wsDeliveryItems).map((d: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                        <span style={css(d?.cbStyle)}>
                          {d?.on ? (
                            <>
                              <Icon name="Check" size="10" strokeWidth={"3"} />
                            </>
                          ) : null}
                        </span>
                        <Icon name={d?.icon} size="13" style={{ color: "var(--text-muted)" }} />
                        <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                          {d?.label}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <button style={{ width: "100%", height: "44px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                  <Icon name="CheckCircle" size="14" />
                  {V.t?.wsCompleteDelivery}
                </button>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Invoice"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="FilePlus" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.wsInvoice}
                </h2>
                <div style={{ display: "flex", alignItems: "center", gap: "3px", padding: "3px 6px", borderRadius: "4px", background: "rgba(10,94,215,.08)" }}>
                  <Icon name="ShieldCheck" size="10" style={{ color: "var(--salis-blue)" }} />
                  <span style={{ fontSize: "8px", fontWeight: "600", color: "var(--salis-blue)" }}>
                    ZATCA
                  </span>
                </div>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700" }}>
                    A
                  </span>
                  <div>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                      Ahmed Al-Rashid
                    </p>
                    <p dir="ltr" style={{ margin: "0", fontSize: "9px", color: "var(--text-muted)" }}>
                      INV-2026-0143 · Net 30
                    </p>
                  </div>
                </div>
                {list(V.wsInvItems).map((ii: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border-default)", fontSize: "11px" }}>
                      <span style={{ color: "var(--text-body)" }}>
                        {ii?.name}
                      </span>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-heading)" }}>
                        {ii?.total}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
                <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "4px", marginTop: "4px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)" }}>
                    <span>
                      {V.t?.wsSubtotal}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                      SAR 1,840
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)" }}>
                    <span>
                      {V.t?.wsVat}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                      SAR 276
                    </span>
                  </div>
                  <div style={{ height: "1px", background: "var(--border-default)" }} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "800", color: "var(--text-heading)" }}>
                    <span>
                      {V.t?.wsTotal}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                      SAR 2,116
                    </span>
                  </div>
                </div>
                <button style={{ width: "100%", height: "40px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px", marginTop: "4px" }}>
                  <Icon name="Send" size="13" />
                  {V.t?.wsSendInv}
                </button>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Calendar"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Calendar" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.wsCalendar}
                </h2>
                <Icon name="Plus" size="18" style={{ color: "var(--salis-blue)" }} />
              </div>
              <div style={{ padding: "8px 16px", display: "flex", gap: "4px", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ flex: "1", textAlign: "center", padding: "6px 0", borderRadius: "8px", background: "var(--surface-inset)", fontSize: "10px", color: "var(--text-muted)" }}>
                  <span style={{ display: "block", fontWeight: "500" }}>
                    Sun
                  </span>
                  <span style={{ fontWeight: "700", color: "var(--text-heading)" }}>
                    19
                  </span>
                </span>
                <span style={{ flex: "1", textAlign: "center", padding: "6px 0", borderRadius: "8px", background: "var(--surface-inset)", fontSize: "10px", color: "var(--text-muted)" }}>
                  <span style={{ display: "block", fontWeight: "500" }}>
                    Mon
                  </span>
                  <span style={{ fontWeight: "700", color: "var(--text-heading)" }}>
                    20
                  </span>
                </span>
                <span style={{ flex: "1", textAlign: "center", padding: "6px 0", borderRadius: "8px", background: "var(--salis-gradient)", fontSize: "10px", color: "#fff" }}>
                  <span style={{ display: "block", fontWeight: "500" }}>
                    Tue
                  </span>
                  <span style={{ fontWeight: "700" }}>
                    21
                  </span>
                </span>
                <span style={{ flex: "1", textAlign: "center", padding: "6px 0", borderRadius: "8px", background: "var(--surface-inset)", fontSize: "10px", color: "var(--text-muted)" }}>
                  <span style={{ display: "block", fontWeight: "500" }}>
                    Wed
                  </span>
                  <span style={{ fontWeight: "700", color: "var(--text-heading)" }}>
                    22
                  </span>
                </span>
                <span style={{ flex: "1", textAlign: "center", padding: "6px 0", borderRadius: "8px", background: "var(--surface-inset)", fontSize: "10px", color: "var(--text-muted)" }}>
                  <span style={{ display: "block", fontWeight: "500" }}>
                    Thu
                  </span>
                  <span style={{ fontWeight: "700", color: "var(--text-heading)" }}>
                    23
                  </span>
                </span>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "10px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "flex", gap: "8px" }}>
                  <span dir="ltr" style={{ width: "40px", fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)", paddingTop: "8px" }}>
                    9:00
                  </span>
                  <div style={{ flex: "1", borderRadius: "8px", padding: "8px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", borderInlineStart: "3px solid var(--salis-blue)" }}>
                    <p style={{ margin: "0", fontSize: "11px", fontWeight: "600" }}>
                      Ahmed Al-Rashid
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "9px", opacity: ".8" }}>
                      Maintenance · 1h
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <span dir="ltr" style={{ width: "40px", fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)", paddingTop: "8px" }}>
                    11:00
                  </span>
                  <div style={{ flex: "1", borderRadius: "8px", padding: "8px", background: "rgba(11,179,255,.1)", color: "#0BB3FF", borderInlineStart: "3px solid #0BB3FF" }}>
                    <p style={{ margin: "0", fontSize: "11px", fontWeight: "600" }}>
                      Omar Al-Ghamdi
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "9px", opacity: ".8" }}>
                      Diagnostics · 30m
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <span dir="ltr" style={{ width: "40px", fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)", paddingTop: "8px" }}>
                    1:00
                  </span>
                  <div style={{ flex: "1", height: "36px", borderRadius: "8px", border: "1px dashed var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", color: "var(--text-faint)" }}>
                    Available
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <span dir="ltr" style={{ width: "40px", fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)", paddingTop: "8px" }}>
                    3:00
                  </span>
                  <div style={{ flex: "1", height: "36px", borderRadius: "8px", border: "1px dashed var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", color: "var(--text-faint)" }}>
                    Available
                  </div>
                </div>
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Notifications"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Bell" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.wsNotifs}
                </h2>
                <span style={{ fontSize: "11px", color: "var(--salis-blue)", fontWeight: "600" }}>
                  4 new
                </span>
              </div>
              <div style={{ flex: "1", overflowY: "auto", display: "flex", flexDirection: "column", gap: "0" }}>
                {list(V.wsNotifItems).map((ni: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(`display:flex;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border-default);${ni?.bg ?? ""}`)}>
                      <span style={css(`padding:7px;border-radius:10px;display:flex;flex-shrink:0;${ni?.iconBg ?? ""}`)}>
                        <Icon name={ni?.icon} size="14" />
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {ni?.title}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: "10px", color: "var(--text-muted)", display: "-webkit-box", WebkitLineClamp: "1", WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {ni?.body}
                        </p>
                        <span style={{ fontSize: "9px", color: "var(--text-faint)" }}>
                          {ni?.time}
                        </span>
                      </div>
                      {ni?.dot ? (
                        <>
                          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--salis-blue)", flexShrink: "0", marginTop: "4px" }} />
                        </>
                      ) : null}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"HR & Payroll"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="Users" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.wsHR}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "8px", padding: "8px", border: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      Total
                    </span>
                    <p style={{ margin: "1px 0 0", fontSize: "16px", fontWeight: "900", color: "var(--text-heading)" }}>
                      12
                    </p>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "8px", padding: "8px", border: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      Present
                    </span>
                    <p style={{ margin: "1px 0 0", fontSize: "16px", fontWeight: "900", color: "var(--text-heading)" }}>
                      9
                    </p>
                  </div>
                </div>
                {list(V.wsEmployees).map((emp: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                        {emp?.initial}
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {emp?.name}
                        </p>
                        <p style={{ margin: "0", fontSize: "9px", color: "var(--text-muted)" }}>
                          {emp?.role}
                        </p>
                      </div>
                      <span style={css(emp?.statusStyle)}>
                        {emp?.status}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Reports"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="BarChart3" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
                  {V.t?.wsReports}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      Revenue
                    </span>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "16px", fontWeight: "900", color: "var(--text-heading)" }}>
                      128.4K
                    </p>
                    <span style={{ fontSize: "9px", color: "var(--salis-blue)" }}>
                      ↑ 12.3%
                    </span>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      Jobs
                    </span>
                    <p style={{ margin: "2px 0 0", fontSize: "16px", fontWeight: "900", color: "var(--text-heading)" }}>
                      142
                    </p>
                    <span style={{ fontSize: "9px", color: "var(--salis-blue)" }}>
                      ↑ 8.5%
                    </span>
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)" }}>
                  <p style={{ margin: "0 0 6px", fontSize: "11px", fontWeight: "700", color: "var(--text-heading)" }}>
                    Revenue
                  </p>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: "4px", height: "60px" }}>
                    <div style={{ flex: "1", borderRadius: "3px 3px 0 0", background: "var(--salis-gradient)", height: "64%" }} />
                    <div style={{ flex: "1", borderRadius: "3px 3px 0 0", background: "var(--salis-gradient)", height: "74%" }} />
                    <div style={{ flex: "1", borderRadius: "3px 3px 0 0", background: "var(--salis-gradient)", height: "61%" }} />
                    <div style={{ flex: "1", borderRadius: "3px 3px 0 0", background: "var(--salis-gradient)", height: "86%" }} />
                    <div style={{ flex: "1", borderRadius: "3px 3px 0 0", background: "var(--salis-gradient)", height: "72%" }} />
                    <div style={{ flex: "1", borderRadius: "3px 3px 0 0", background: "var(--salis-gradient)", height: "98%" }} />
                    <div style={{ flex: "1", borderRadius: "3px 3px 0 0", background: "var(--salis-gradient)", height: "100%" }} />
                  </div>
                </div>
                {list(V.wsServiceBreakdown).map((sb: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "4px 0" }}>
                      <span style={{ flex: "1", fontSize: "11px", color: "var(--text-body)" }}>
                        {sb?.label}
                      </span>
                      <div style={{ width: "60px", height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
                        <div style={css(`height:100%;border-radius:2px;${sb?.bar ?? ""};width:${sb?.pct ?? ""}%`)} />
                      </div>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)", width: "28px", textAlign: "end" }}>
                        {sb?.pct}
                        {"%"}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </IOSDevice>
          <IOSDevice title={"Signature"} dark={V.dark}>
            <div dir={V.dir} style={{ height: "100%", display: "flex", flexDirection: "column", background: "var(--bg-page)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="PenTool" size="16" />
                </span>
                <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
                  {V.t?.wsSignature}
                </h2>
              </div>
              <div style={{ flex: "1", overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <div>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      {V.t?.wsJobCard}
                    </span>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", fontWeight: "700", color: "var(--text-heading)" }}>
                      JC-A3F8B2C1
                    </p>
                  </div>
                  <div>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      {V.t?.wsCustomer}
                    </span>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                      Ahmed Al-Rashid
                    </p>
                  </div>
                  <div>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      {V.t?.wsVehicle}
                    </span>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-body)" }}>
                      Toyota Camry 2022
                    </p>
                  </div>
                  <div>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      {V.t?.wsAmount}
                    </span>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--text-heading)" }}>
                      SAR 1,546.75
                    </p>
                  </div>
                </div>
                <div style={{ height: "140px", borderRadius: "10px", border: "2px dashed var(--border-strong)", background: "var(--surface-inset)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "6px", color: "var(--text-muted)" }}>
                  <Icon name="PenTool" size="22" />
                  <span style={{ fontSize: "12px" }}>
                    {V.t?.wsTapSign}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "18px", height: "18px", borderRadius: "4px", background: "var(--surface-inset)", border: "1.5px solid var(--border-strong)", flexShrink: "0" }} />
                  <span style={{ fontSize: "11px", color: "var(--text-body)" }}>
                    {V.t?.wsAuthorize}
                  </span>
                </div>
                <button style={{ width: "100%", height: "44px", border: "none", borderRadius: "10px", background: "var(--surface-inset)", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "default" }}>
                  {V.t?.wsConfirmSig}
                </button>
              </div>
            </div>
          </IOSDevice>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(NativeIOS);
