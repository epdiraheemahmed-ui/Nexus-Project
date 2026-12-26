/* IP Management page: assignments come from devices, plus reservations */
(function (NX) {
  "use strict";
  const { $, esc, icon, fmt, pill, setErrors, values } = NX;
  const subnets = NX.DEMO.subnets, prefix = (ip) => ip.split(".").slice(0, 3).join(".");
  const q = $("#q"), fSub = $("#f-subnet"), fStatus = $("#f-status"), form = $("#reserve-form");
  const opts = subnets.map((s) => `<option value="${s.prefix}">${esc(s.name)} (${s.prefix}.0/24)</option>`).join("");
  fSub.innerHTML = `<option value="">All subnets</option>${opts}`; form.subnet.innerHTML = opts;
  const records = () => [...NX.devices().filter((d) => d.ip).map((d) => ({ ip: d.ip, name: d.name, status: d.status })), ...NX.reserved().map((r) => ({ ip: r.ip, name: r.name, status: "reserved" }))].map((r) => ({ ...r, mask: "255.255.255.0", gateway: prefix(r.ip) + ".1" }));
  const num = (ip) => ip.split(".").reduce((n, p) => n * 256 + +p, 0);
  const shown = () => { const t = q.value.trim().toLowerCase(); return records().filter((r) => (!t || `${r.ip} ${r.name}`.toLowerCase().includes(t)) && (!fSub.value || prefix(r.ip) === fSub.value) && (!fStatus.value || r.status === fStatus.value)); };
  const mono = (k) => (r) => `<span class="mono">${esc(r[k])}</span>`;
  const table = NX.table($("#table"), {
    rows: shown, sort: "ip",
    columns: [
      { key: "ip", label: "IP address", sort: (r) => num(r.ip), render: mono("ip") },
      { key: "name", label: "Device name", render: (r) => `<b>${esc(r.name)}</b>` },
      { key: "mask", label: "Subnet mask", render: mono("mask") },
      { key: "gateway", label: "Gateway", sort: (r) => num(r.gateway), render: mono("gateway") },
      { key: "status", label: "Status", render: (r) => pill(r.status) },
      { key: "x", label: "Actions", sortable: false, render: (r) => `<div class="acts"><button class="icon-btn" type="button" data-copy="${r.ip}" data-tip="Copy address" aria-label="Copy ${r.ip}">${icon("copy")}</button>${r.status === "reserved" ? `<button class="icon-btn danger" type="button" data-free="${r.ip}" data-tip="Release address" aria-label="Release ${r.ip}">${icon("trash-2")}</button>` : `<a class="icon-btn" href="devices.html?q=${encodeURIComponent(r.ip)}" data-tip="Open device" aria-label="Open ${esc(r.name)}">${icon("arrow-right")}</a>`}</div>` },
    ],
    empty: { title: "No addresses match", text: "Try another search or clear the filters.", action: "Clear filters", run: () => { q.value = ""; fSub.value = ""; fStatus.value = ""; table.refresh(true); } },
  });
  function cards() {
    const all = records();
    $("#subnets").innerHTML = subnets.map((s) => { const used = all.filter((r) => prefix(r.ip) === s.prefix).length; return `<div class="card"><h2>${esc(s.name)}</h2><p class="mono">${s.prefix}.0/24, VLAN ${s.vlan}</p><div class="meter"><i style="width:${(used / 254) * 100}%"></i></div><p>${used} of 254 addresses used</p></div>`; }).join("");
  }
  cards();
  [q, fSub, fStatus].forEach((el) => el.addEventListener("input", () => table.refresh(true)));
  const free = (p) => { const used = new Set(records().map((r) => r.ip)); for (let i = 100; i < 255; i++) if (!used.has(`${p}.${i}`)) return `${p}.${i}`; return ""; };
  form.subnet.addEventListener("input", () => { form.ip.value = free(form.subnet.value); });
  $("#reserve").onclick = () => { form.reset(); setErrors(form, {}); form.ip.value = free(form.subnet.value); NX.openModal("reserve-modal"); form.elements.name.focus(); };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = values(form), ip = v.ip.trim(), last = ip.split(".")[3], taken = records().find((r) => r.ip === ip);
    if (!setErrors(form, { ip: prefix(ip) !== v.subnet || ip.split(".").length !== 4 || !/^\d{1,3}$/.test(last) || String(+last) !== last || +last < 1 || +last > 254 ? `Enter an address from ${v.subnet}.1 to ${v.subnet}.254.` : taken ? `Already used by ${taken.name}.` : "", name: v.name.trim() ? "" : "Say what this address is for." })) return;
    NX.saveReserved([...NX.reserved(), { ip, name: v.name.trim() }]);
    NX.log("Configuration", "Success", `${ip} was reserved for ${v.name.trim()}`);
    $("#reserve-modal").close(); cards(); table.refresh(); NX.toast("success", "Address reserved", ip);
  });
  $("#table").addEventListener("click", async (e) => {
    const c = e.target.closest("[data-copy]"), f = e.target.closest("[data-free]");
    if (c) {
      try { await navigator.clipboard.writeText(c.dataset.copy); NX.toast("success", "Address copied", c.dataset.copy); } catch (err) { NX.toast("warning", "Copy is blocked", `Select ${c.dataset.copy} and copy it yourself.`); }
    }
    if (f && (await NX.confirm(`Release ${f.dataset.free}?`, "The address becomes available for any device.", "Release address"))) {
      NX.saveReserved(NX.reserved().filter((r) => r.ip !== f.dataset.free));
      NX.log("Configuration", "Success", `Reservation for ${f.dataset.free} was released`);
      cards(); table.refresh(); NX.toast("success", "Address released", f.dataset.free);
    }
  });
  $("#export").onclick = () => NX.download(`nexus-ip-addresses-${NX.stamp()}.csv`, NX.csv([["IP address", "Device name", "Subnet mask", "Gateway", "Status"], ...shown().sort((a, b) => num(a.ip) - num(b.ip)).map((r) => [r.ip, r.name, r.mask, r.gateway, NX.STATUS[r.status]])]));
})(window.NX);
