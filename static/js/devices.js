/* Device management: add, edit, delete, search, filter, inspect */
(function (NX) {
  "use strict";
  const { $, esc, icon, fmt, pill, setErrors, values } = NX;
  const TYPES = { Router: "router", Firewall: "shield-check", Switch: "network", Server: "server", Storage: "hard-drive", Workstation: "monitor", Laptop: "monitor", Mobile: "smartphone", "Access Point": "wifi", Camera: "camera", Printer: "printer", Hub: "network", "Patch Panel": "table", UPS: "zap", Other: "cpu" };
  /* These usually have no address of their own, so the form starts on "No". */
  const NO_ADDRESS = ["Switch", "Hub", "Patch Panel", "UPS"];
  const addr = (v) => (v ? `<span class="mono">${esc(v)}</span>` : '<span class="none">None</span>');
  const at = (d) => (d.ip ? ` (${d.ip})` : "");
  const params = new URLSearchParams(location.search);
  const q = $("#q"), fType = $("#f-type"), fStatus = $("#f-status"), form = $("#device-form");
  const options = Object.keys(TYPES).map((t) => `<option>${t}</option>`).join("");
  fType.innerHTML = `<option value="">All types</option>${options}`;
  form.type.innerHTML = `<option value="" disabled>Choose a device type</option>${options}`;
  fStatus.add(new Option("Active (online or warning)", "active"), 1);
  q.value = params.get("q") || "";
  if (["active", "online", "warning", "offline"].includes(params.get("status"))) fStatus.value = params.get("status");

  const seen = (d) => (d.status === "offline" ? fmt.ago(NX.when(d)) : "Just now");
  const ipSort = (d) => !d.ip ? Infinity : d.ip.split(".").reduce((n, p) => n * 256 + +p, 0);
  const shown = () => {
    const t = q.value.trim().toLowerCase();
    return NX.devices().filter((d) => (!t || `${d.name} ${d.ip} ${d.mac} ${d.location} ${d.type}`.toLowerCase().includes(t)) && (!fType.value || d.type === fType.value) && (!fStatus.value || (fStatus.value === "active" ? d.status !== "offline" : d.status === fStatus.value)));
  };
  const act = (a, d, ic, label, cls = "") => `<button class="icon-btn ${cls}" type="button" data-act="${a}" data-id="${d.id}" data-tip="${label}" aria-label="${label} ${esc(d.name)}">${icon(ic)}</button>`;
  const table = NX.table($("#table"), {
    rows: shown,
    columns: [
      { key: "name", label: "Device name", render: (d) => `<div class="cell-main"><span class="dev-ico">${icon(TYPES[d.type] || "cpu")}</span><span>${esc(d.name)}<small>${esc(d.location)}</small></span></div>` },
      { key: "ip", label: "IP address", sort: ipSort, render: (d) => addr(d.ip) },
      { key: "mac", label: "MAC address", render: (d) => addr(d.mac) },
      { key: "type", label: "Type" },
      { key: "status", label: "Status", sort: (d) => ["offline", "warning", "online"].indexOf(d.status), render: (d) => pill(d.status) },
      { key: "seen", label: "Last seen", sort: (d) => (d.status === "offline" ? -NX.when(d) : -Infinity), render: seen },
      { key: "actions", label: "Actions", sortable: false, render: (d) => `<div class="acts">${act("view", d, "eye", "View")}${act("edit", d, "pencil", "Edit")}${act("delete", d, "trash-2", "Delete", "danger")}</div>` },
    ],
    empty: { title: "No devices match", text: "Try another search or clear the filters.", action: "Clear filters", run: () => { q.value = ""; fType.value = ""; fStatus.value = ""; table.refresh(true); } },
  });
  $("#summary").innerHTML = NX.mini("info", "server", "Total", "m-all") + NX.mini("success", "wifi", "Online", "m-online") + NX.mini("warning", "triangle-alert", "Warning", "m-warning") + NX.mini("critical", "wifi-off", "Offline", "m-offline");
  function refresh(reset) {
    const all = NX.devices();
    NX.count($("#m-all"), all.length, (v) => fmt.n(v));
    ["online", "warning", "offline"].forEach((s) => NX.count($(`#m-${s}`), all.filter((d) => d.status === s).length, (v) => fmt.n(v)));
    table.refresh(reset);
  }
  refresh();
  [q, fType, fStatus].forEach((el) => el.addEventListener("input", () => table.refresh(true)));

  let editing = null;
  const has = { ip: false, mac: false };
  function setHas(key, yes) {
    has[key] = yes;
    $(`#row-${key}`).hidden = !yes;
    NX.$$(`#has-${key} button`).forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.v === "yes") === yes)));
  }
  /* The type comes first: it reveals the questions and suggests their answers. */
  function setType(type, d) {
    $("#dm-rest").hidden = !type; $("#dm-save").disabled = !type;
    if (!type) return;
    const bare = NO_ADDRESS.includes(type);
    setHas("ip", d ? !!d.ip : !bare); setHas("mac", d ? !!d.mac : !bare);
    $("#dm-hint").textContent = bare ? `A basic ${type === "UPS" ? type : type.toLowerCase()} has no address. Choose Yes if yours is a managed model.` : "Choose No for any address this device does not have.";
  }
  ["ip", "mac"].forEach((key) => NX.seg($(`#has-${key}`), (v) => { setHas(key, v === "yes"); if (v === "yes") form.elements[key].focus(); }));
  form.type.addEventListener("change", () => { setErrors(form, {}); setType(form.type.value); form.elements.name.focus(); });
  function openForm(d) {
    editing = d || null;
    form.reset(); setErrors(form, {});
    form.type.value = "";
    if (d) ["name", "ip", "mac", "type", "status", "location"].forEach((k) => { form.elements[k].value = d[k]; });
    setType(form.type.value, d);
    $("#dm-t").textContent = d ? "Edit device" : "Add device";
    $("#dm-save").textContent = d ? "Save changes" : "Add device";
    NX.openModal("device-modal"); (d ? form.elements.name : form.type).focus();
  }
  $("#add").onclick = () => openForm();
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = values(form), all = NX.devices(), others = all.filter((d) => !editing || d.id !== editing.id);
    const ip = has.ip ? v.ip.trim() : "", mac = !has.mac ? "" : v.mac.trim().toUpperCase().replace(/-/g, ":"), name = v.name.trim();
    const validIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split(".").every((p) => +p <= 255 && String(+p) === p);
    const held = NX.reserved().find((r) => r.ip === ip);
    if (!setErrors(form, {
      name: !name ? "Enter a device name." : others.some((d) => d.name.toLowerCase() === name.toLowerCase()) ? "Another device already has this name." : "",
      ip: !has.ip ? "" : !validIp ? "Enter an address like 192.168.20.60." : others.some((d) => d.ip === ip) ? "Another device already uses this address." : held ? `Reserved for ${held.name}. Release it in IP Management first.` : "",
      mac: !has.mac ? "" : !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac) ? "Enter 6 pairs, like 02:1A:2B:3C:4D:5E." : others.some((d) => d.mac === mac) ? "Another device already has this MAC address." : "",
    })) return;
    const wentOffline = v.status === "offline" && (!editing || editing.status !== "offline");
    const rec = { ...(editing || { id: "u" + NX.uid(), share: 0 }), name, ip, mac, type: v.type, status: v.status, location: v.location.trim() || "Unassigned" };
    if (wentOffline || !editing) rec.ts = Date.now();
    const list = editing ? all.map((d) => (d.id === editing.id ? rec : d)) : [rec, ...all];
    if (!NX.saveDevices(list)) { NX.toast("critical", "Device not saved", "Browser storage is full or blocked."); return; }
    NX.log("Configuration", "Success", `${name} was ${editing ? "updated" : "added"}${at(rec)}`);
    if (!editing) { NX.addAlert("info", "New device detected", ip ? `${name} was added at ${ip}.` : `${name} was added without an IP address.`); q.value = ""; fType.value = ""; fStatus.value = ""; }
    $("#device-modal").close();
    NX.toast("success", editing ? "Device updated" : "Device added", name);
    refresh(!editing);
  });

  function view(d) {
    const recent = NX.logs().filter((l) => l.text.includes(d.name)).slice(0, 3), used = NX.usage.total(NX.usage.day(30));
    const rec = NX.usage.byDevice(used.down + used.up, 999).find((x) => x.name === d.name);
    $("#dt-t").textContent = d.name;
    const rows = [["Status", pill(d.status)], ["IP address", addr(d.ip)], ["MAC address", addr(d.mac)], ["Type", esc(d.type)], ["Location", esc(d.location)], ["Last seen", seen(d)], ["Data used, 30 days", rec ? fmt.data(rec.value) : "Not recorded"]];
    $("#detail").innerHTML = `<dl class="facts">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>${recent.length ? `<h3 style="margin:16px 0 12px">Recent events</h3><ul class="feed">${NX.logFeed(recent)}</ul>` : ""}`;
    $("#detail-foot").innerHTML = `${d.ip ? `<button class="btn" type="button" data-ping>${icon("activity")}Simulate ping</button>` : ""}<button class="btn btn-primary" type="button" data-edit>${icon("pencil")}Edit device</button>`;
    $("[data-edit]").onclick = () => { $("#detail-modal").close(); openForm(d); };
    if (d.ip) $("[data-ping]").onclick = () => (d.status === "offline" ? NX.toast("critical", "No reply (simulated)", `${d.ip} did not respond.`) : NX.toast("success", "Reply received (simulated)", `${d.ip} answered in ${fmt.ms(1 + Math.random() * (d.status === "warning" ? 90 : 8))}.`));
    NX.openModal("detail-modal");
  }
  async function remove(d) {
    if (!(await NX.confirm(`Delete ${d.name}?`, d.ip ? `${d.ip} will be removed from devices and IP management.` : "It will be removed from your devices.", "Delete device"))) return;
    NX.saveDevices(NX.devices().filter((x) => x.id !== d.id));
    NX.log("Configuration", "Success", `${d.name} was deleted${at(d)}`);
    NX.toast("success", "Device deleted", d.name);
    refresh();
  }
  $("#table").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const d = NX.devices().find((x) => x.id === b.dataset.id);
    if (d) ({ view, edit: openForm, delete: remove })[b.dataset.act](d);
  });
  $("#export").onclick = () => NX.download(`nexus-devices-${NX.stamp()}.csv`, NX.csv([["Name", "IP address", "MAC address", "Type", "Status", "Location", "Last seen"], ...shown().map((d) => [d.name, d.ip || "None", d.mac || "None", d.type, NX.STATUS[d.status], d.location, seen(d)])]));
})(window.NX);
