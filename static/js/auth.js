/* Login, registration and password reset */
(function (NX) {
  "use strict";
  const { $, auth, setErrors, values, rules, toast } = NX;
  const shake = () => { const c = $(".auth-card"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); };

  const login = $("#login");
  if (login) {
    const current = auth.current();
    if (current) { $("#resume").hidden = false; $("#resume b").textContent = current.name; NX.paintUser(current); }
    const last = NX.get("remembered", "");
    if (last) { login.username.value = last; login.remember.checked = true; }
    login.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = values(login);
      if (!setErrors(login, { username: v.username.trim() ? "" : "Enter your username.", password: v.password ? "" : "Enter your password." })) { shake(); return; }
      if (!auth.login(v.username, v.password, login.remember.checked)) {
        login.password.value = "";
        setErrors(login, { password: "Check your password and try again." });
        toast("critical", "Login failed", "The username or password is incorrect.");
        shake();
        return;
      }
      const user = auth.current(), b = $("button[type=submit]", login);
      b.disabled = true; $("span", b).textContent = "Opening dashboard";
      NX.flash("success", `Welcome, ${user.name}`, "You are viewing simulated network data.");
      setTimeout(() => { location.href = "dashboard.html"; }, NX.motion() ? 450 : 0);
    });
    $("#use-demo").onclick = () => { login.username.value = "admin"; login.password.value = "2027"; setErrors(login, {}); $("button[type=submit]", login).focus(); };

    const forgot = $("#forgot-form");
    forgot.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = values(forgot);
      if (v.username.trim().toLowerCase() === "admin") { setErrors(forgot, { username: "The demo admin password is fixed: 2027." }); return; }
      const user = auth.findUser(v.username);
      const match = user && user.email.toLowerCase() === v.email.trim().toLowerCase();
      if (!setErrors(forgot, { username: v.username.trim() ? "" : "Enter your username.", email: rules.email(v.email) || (match || !v.username.trim() ? "" : "No account in this browser has that username and email."), password: rules.password(v.password) })) return;
      auth.setPassword(user.username, v.password);
      forgot.reset(); $("#forgot").close();
      login.username.value = user.username; login.password.focus();
      toast("success", "Password reset", "Log in with your new password.");
    });
  }

  const reg = $("#register");
  if (reg) {
    const hints = ["At least 6 characters", "Weak", "Fair", "Good", "Strong"];
    reg.password.addEventListener("input", () => {
      const p = reg.password.value;
      const level = p.length < 6 ? (p ? 1 : 0) : Math.min(4, 1 + (p.length >= 10) + /\d/.test(p) + (/[a-z]/.test(p) && /[A-Z]/.test(p)) + /[^\w\s]/.test(p));
      $("#strength").dataset.level = level; $("#strength em").textContent = p && p.length < 6 ? hints[0] : hints[level];
    });
    reg.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = values(reg), u = v.username.trim();
      const ok = setErrors(reg, {
        name: rules.name(v.name),
        username: !/^[a-zA-Z0-9._-]{3,20}$/.test(u) ? "Use 3 to 20 letters, numbers, dots, dashes or underscores." : auth.findUser(u) ? "That username is taken. Try another." : "",
        email: rules.email(v.email),
        password: rules.password(v.password),
        confirm: !v.confirm ? "Enter the password again." : v.confirm !== v.password ? "The passwords do not match." : "",
      });
      if (!ok) { shake(); return; }
      if (!auth.register(v)) { toast("critical", "Account not saved", "This browser is blocking storage. Allow it and try again."); return; }
      $("button[type=submit]", reg).disabled = true;
      NX.set("remembered", u);
      toast("success", "Account created", "Taking you to the login page.");
      setTimeout(() => { NX.flash("success", "Account ready", `Log in as ${u} to continue.`); location.href = "index.html"; }, 1100);
    });
  }
})(window.NX);
