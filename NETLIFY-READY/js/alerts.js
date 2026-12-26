/* Alerts & Notifications page */
(function (NX) {
  "use strict";
  const { $, esc, icon, fmt, LEVELS } = NX;
  let tab = "all";
  const level = $("#al-level"), list = $("#al-list");
  $("#al-stats").innerHTML = NX.mini("info", "bell", "Total", "k-all") + NX.mini("warning", "mail", "Unread", "k-unread") + NX.mini("critical", "circle-x", "Critical", "k-critical") + NX.mini("success", "circle-check", "Resolved", "k-success");
  function draw() {
    const all = NX.alerts(), n = (fn) => all.filter(fn).length;
    [["all", all.length], ["unread", n((a) => !a.read)], ["critical", n((a) => a.level === "critical")], ["success", n((a) => a.level === "success")]].forEach(([k, v]) => NX.count($(`#k-${k}`), v, (x) => fmt.n(x)));
    $("#read-all").disabled = !n((a) => !a.read); $("#clear-all").disabled = !all.length;
    const view = all.filter((a) => (tab === "all" || a.read === (tab === "read")) && (!level.value || a.level === level.value));
    list.innerHTML = view.map((a) => `<li class="${a.read ? "" : "unread"}" style="--lv2:var(--${{ critical: "bad", warning: "warn", info: "info", success: "ok" }[a.level]})" data-id="${a.id}">${NX.levelIcon(a.level)}<div><b>${esc(a.title)}${a.read ? "" : '<span class="new">New</span>'}</b><p>${esc(a.text)}</p><time>${LEVELS[a.level][1]}, ${fmt.ago(NX.when(a))}</time></div><div class="acts"><button class="icon-btn" type="button" data-a="read" data-tip="${a.read ? "Mark unread" : "Mark read"}" aria-label="${a.read ? "Mark unread" : "Mark read"}: ${esc(a.title)}">${icon(a.read ? "mail" : "mail-open")}</button><button class="icon-btn danger" type="button" data-a="clear" data-tip="Clear" aria-label="Clear: ${esc(a.title)}">${icon("trash-2")}</button></div></li>`).join("");
    if (!view.length) {
      list.innerHTML = `<li><div class="empty" style="width:100%"><img src="images/empty.svg" alt=""><b>${all.length ? "No alerts match" : "All clear"}</b><p>${all.length ? "Choose another filter to see more." : "New alerts will appear here as they arrive."}</p>${all.length ? "" : '<button class="btn" type="button" data-a="restore">Restore demo alerts</button>'}</div></li>`;
      NX.fixAssets(list);
    }
  }
  draw();
  document.addEventListener("nx:alerts", draw);
  NX.seg($("#al-tab"), (v) => { tab = v; draw(); });
  level.addEventListener("input", draw);
  list.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    if (b.dataset.a === "restore") { NX.saveAlerts(NX.DEMO.alerts); return; }
    const li = b.closest("li"), id = li.dataset.id;
    if (b.dataset.a === "read") NX.saveAlerts(NX.alerts().map((a) => (a.id === id ? { ...a, read: !a.read } : a)));
    else { li.classList.add("bye"); setTimeout(() => NX.saveAlerts(NX.alerts().filter((a) => a.id !== id)), NX.motion() ? 280 : 0); }
  });
  $("#read-all").onclick = () => { NX.saveAlerts(NX.alerts().map((a) => ({ ...a, read: true }))); NX.toast("success", "All alerts marked as read"); };
  $("#clear-all").onclick = async () => { if (await NX.confirm("Clear all alerts?", "Every alert will be removed from this browser.", "Clear alerts")) { NX.saveAlerts([]); NX.toast("success", "Alerts cleared"); } };
  $("#al-test").onclick = () => { NX.addAlert("info", "Test alert", "Notifications are working."); NX.toast("info", "Test alert", "Notifications are working."); };
})(window.NX);
