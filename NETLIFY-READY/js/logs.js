/* System Logs page */
(function (NX) {
  "use strict";
  const { $, esc, fmt } = NX;
  const q = $("#q"), fType = $("#f-type"), fStatus = $("#f-status"), fRange = $("#f-range"), all = NX.logs();
  fType.innerHTML = '<option value="">All event types</option>' + [...new Set(all.map((l) => l.type))].sort().map((t) => `<option>${t}</option>`).join("");
  const shown = () => { const t = q.value.trim().toLowerCase(), since = fRange.value ? Date.now() - fRange.value * 86400000 : 0; return all.filter((l) => (!t || `${l.id} ${l.text}`.toLowerCase().includes(t)) && (!fType.value || l.type === fType.value) && (!fStatus.value || l.status === fStatus.value) && NX.when(l) >= since); };
  const table = NX.table($("#table"), {
    rows: shown, size: 15,
    columns: [
      { key: "id", label: "Event ID", render: (l) => `<span class="mono">${l.id}</span>` },
      { key: "type", label: "Event type" },
      { key: "text", label: "Description" },
      { key: "date", label: "Date", sort: (l) => NX.when(l), render: (l) => fmt.date(NX.when(l)) },
      { key: "time", label: "Time", sort: (l) => fmt.time(NX.when(l)), render: (l) => `<span class="mono">${fmt.time(NX.when(l))}</span>` },
      { key: "status", label: "Status", render: (l) => NX.pill(esc(l.status)) },
    ],
    empty: { title: "No events match", text: "Try another search or clear the filters.", action: "Clear filters", run: () => { [q, fType, fStatus, fRange].forEach((el) => { el.value = ""; }); table.refresh(true); } },
  });
  [q, fType, fStatus, fRange].forEach((el) => el.addEventListener("input", () => table.refresh(true)));
  $("#export").onclick = () => NX.download(`nexus-logs-${NX.stamp()}.csv`, NX.csv([["Event ID", "Event type", "Description", "Date", "Time", "Status"], ...shown().map((l) => [l.id, l.type, l.text, fmt.date(NX.when(l)), fmt.time(NX.when(l)), l.status])]));
})(window.NX);
