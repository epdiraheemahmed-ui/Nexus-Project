/* User Profile and Settings pages */
(function (NX) {
  "use strict";
  const { $, $$, auth, setErrors, values, rules, fmt } = NX, me = NX.user;
  if (!me) return;
  const fresh = () => auth.findUser(me.username);
  const form = $(".profile-form");
  form.elements.name.value = me.name; form.elements.email.value = me.email;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = values(form);
    if (!setErrors(form, { name: rules.name(v.name), email: rules.email(v.email) })) return;
    auth.update(me.username, { name: v.name.trim(), email: v.email.trim() });
    NX.log("Configuration", "Success", `${me.username} updated their profile`);
    NX.paintUser(fresh()); if ($("#facts")) facts();
    NX.toast("success", "Profile saved");
  });

  function facts() {
    const u = fresh();
    $("#p-handle").textContent = `@${u.username}, ${u.role}`;
    const rows = [["Full name", u.name], ["Username", u.username], ["Email", u.email], ["Role", u.role], ["Account created", fmt.date(u.created)], ["This login", u.lastLogin ? `${fmt.date(u.lastLogin)}, ${fmt.time(u.lastLogin)}` : "Not recorded"], ["Previous login", u.prevLogin ? `${fmt.date(u.prevLogin)}, ${fmt.time(u.prevLogin)}` : "None"], ["Stored in", "This browser only"]];
    $("#facts").innerHTML = rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${NX.esc(b)}</dd></div>`).join("");
    const mine = NX.events().filter((x) => x.by === u.username || x.text.startsWith(u.username + " ")).slice(0, 6);
    $("#p-feed").innerHTML = mine.length ? NX.logFeed(mine) : "<li><div><p>Your changes will appear here.</p></div></li>";
  }
  if ($("#facts")) {
    facts();
    const sw = $("#swatches");
    sw.innerHTML = NX.AVATARS.map(([a, b], i) => `<button type="button" style="--a1:${a};--a2:${b}" aria-label="Colour ${i + 1}" aria-pressed="${i === (me.avatar || 0)}" data-v="${i}"></button>`).join("");
    NX.seg(sw, (v) => { auth.update(me.username, { avatar: +v }); NX.paintUser(fresh()); });
    const pw = $("#pw-form");
    if (me.username === "admin") {
      $("#pw-note").textContent = "The demo admin password stays 2027 so the project can always be opened.";
      $$("input,button", pw).forEach((x) => { x.disabled = true; });
    } else pw.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = values(pw);
      if (!setErrors(pw, { current: auth.check(fresh(), v.current) ? "" : "That is not your current password.", password: rules.password(v.password), confirm: v.confirm === v.password ? "" : "The passwords do not match." })) return;
      auth.setPassword(me.username, v.password); pw.reset();
      NX.log("Security", "Success", `${me.username} changed their password`); facts();
      NX.toast("success", "Password changed");
    });
  }

  const pick = $("#theme-pick");
  if (!pick) return;
  const sync = () => {
    const p = NX.prefs();
    $$("button", pick).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === p.theme)));
    $$("[data-pref]").forEach((i) => { i.checked = !!p[i.dataset.pref]; });
    $("[data-pref-num]").value = p.interval;
  };
  sync(); document.addEventListener("nx:theme", sync);
  NX.seg(pick, (v) => { NX.setPref("theme", v); NX.applyPrefs(); });
  $$("[data-pref]").forEach((i) => i.addEventListener("change", () => { NX.setPref(i.dataset.pref, i.checked); NX.applyPrefs(); NX.toast("success", "Setting saved"); }));
  $("[data-pref-num]").addEventListener("change", (e) => { NX.setPref("interval", +e.target.value); NX.toast("success", "Setting saved"); });
  $("#reset").onclick = async () => {
    if (!(await NX.confirm("Reset demo data?", "Devices, alerts, logs and reservations return to their original state. Your changes to them are lost.", "Reset data"))) return;
    NX.resetDemo(); NX.flash("success", "Demo data restored"); location.reload();
  };
  if (me.username === "admin") $("#delete-row").hidden = true;
  $("#delete").onclick = async () => {
    if (!(await NX.confirm("Delete your account?", `${me.username} will be removed from this browser. This cannot be undone.`, "Delete account"))) return;
    auth.remove(me.username); NX.del("remembered");
    NX.flash("success", "Account deleted"); auth.logout();
  };
})(window.NX);
