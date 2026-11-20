/**
 * Login — replace the prototype's client-side credential check with the real
 * `POST /auth/login`.
 *
 * The design validated the password in the browser against a shared demo
 * constant and then wrote the chosen role to `localStorage`. That is exactly
 * the "replace localStorage with a JWT" step handoff/README.md §4 calls for.
 *
 * The demo role cards still fill the form — that behaviour is wanted, and the
 * seeded accounts use the same addresses and password, so every card signs in
 * against the real API.
 */
export const edits = [
  {
    name: "authenticate against the API instead of comparing to a constant",
    find: `        const r=((this.state.ROLES)||[]).find(x=>x.demo.email===em);
        if(!r||this.state.pw!==DEMO_PW){
          this.setState({toast:{err:true,title:t("Sign in failed"),desc:t("Pick a demo role to fill valid credentials.")}});
          this._tt=setTimeout(()=>this.setState({toast:null}),3200); return;
        }
        localStorage.setItem("salis-role",r.id);
        this.setState({toast:{err:false,title:t("Signed in"),desc:(lang==="ar"?r.demo.ar:r.demo.name)+" · "+(lang==="ar"?r.ar:r.label)}});
        setTimeout(()=>{this.navigate(DEST[r.id]||"/dashboard");},700);`,
    replace: `        this.props.signIn({ email: em, password: this.state.pw })
          .then((session) => {
            const r = ((this.state.ROLES)||[]).find(x => x.id === session.user.role);
            this.setState({toast:{err:false,title:t("Signed in"),desc:(lang==="ar"?(r?r.demo.ar:session.user.name):session.user.name)+" · "+(r?(lang==="ar"?r.ar:r.label):session.user.role)}});
            // Brief pause so the confirmation toast is readable, as designed.
            setTimeout(() => { this.navigate(session.home || DEST[session.user.role] || "/dashboard"); }, 700);
          })
          .catch((err) => {
            this.setState({toast:{err:true,title:t("Sign in failed"),desc:err && err.message ? err.message : t("Pick a demo role to fill valid credentials.")}});
            this._tt=setTimeout(()=>this.setState({toast:null}),3200);
          });`,
  },
];
