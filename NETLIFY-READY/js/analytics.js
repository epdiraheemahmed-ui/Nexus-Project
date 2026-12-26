/* Reports & Analytics page */
(function (NX) {
  "use strict";
  const { $, fmt, unit, usage } = NX;
  const R = {
    day: { title: "Daily network usage", period: "Last 14 full days", list: usage.day(14), span: "day" },
    week: { title: "Weekly network usage", period: "Last 12 weeks, 7 full days each", list: usage.week(12), span: "week" },
    month: { title: "Monthly network usage", period: "Last 12 calendar months", list: usage.month(12), span: "month" },
  };
  const avg = (a) => NX.sum(a) / a.length;
  $("#an-stats").innerHTML = NX.mini("info", "gauge", "Total data", "r-total") + NX.mini("info", "chart-column", "Average", "r-avg") + NX.mini("warning", "clock", "Average latency", "r-lat") + NX.mini("success", "shield-check", "Average uptime", "r-up");
  let cur = R.day;
  const opts = {
    usage: (r) => ({ title: r.title, labels: r.list.map((d) => d.label), long: r.list.map((d) => d.long), series: [{ name: "Total", color: "var(--s3)", values: r.list.map((d) => d.down + d.up) }] }),
    du: (r) => ({ title: "Download and upload", ...NX.duo(r.list) }),
    one: (r, key, name, color) => ({ title: name, labels: r.list.map((d) => d.label), long: r.list.map((d) => d.long), series: [{ name, color, values: r.list.map((d) => d[key]) }] }),
  };
  const lat = (r) => opts.one(r, "latency", "Latency", "var(--s4)");
  const up = (r) => { const low = Math.min(...r.list.map((d) => d.uptime)); return { ...opts.one(r, "uptime", "Uptime", "var(--s1)"), min: low < 99.5 ? 99 : 99.5, max: 100 }; };
  const c = {
    usage: NX.chart($("#c-usage"), { type: "bars", height: 290, fmt: fmt.data, axis: NX.gb, ...opts.usage(cur) }),
    du: NX.chart($("#c-du"), { type: "line", fmt: fmt.data, axis: NX.gb, ...opts.du(cur) }),
    lat: NX.chart($("#c-lat"), { type: "line", fmt: fmt.ms, axis: (v) => `${v} ms`, height: 230, ...lat(cur) }),
    up: NX.chart($("#c-up"), { type: "line", fmt: fmt.pct, axis: (v) => `${v}%`, height: 230, ...up(cur) }),
  };
  function paint(first) {
    const t = usage.total(cur.list), all = t.down + t.up;
    $("#an-usage-t").textContent = cur.title; $("#an-period").textContent = cur.period;
    NX.count($("#r-total"), all, (v) => unit(fmt.data(v)));
    NX.count($("#r-avg"), all / cur.list.length, (v) => unit(fmt.data(v)) + `<small>per ${cur.span}</small>`);
    NX.count($("#r-lat"), avg(cur.list.map((d) => d.latency)), (v) => unit(fmt.ms(v)));
    NX.count($("#r-up"), avg(cur.list.map((d) => d.uptime)), (v) => unit(`${fmt.n(v, 2)} %`));
    NX.hbars($("#an-dev"), usage.byDevice(all, 8), fmt.data, "var(--s3)");
    if (!first) { c.usage.set(opts.usage(cur)); c.du.set(opts.du(cur)); c.lat.set(lat(cur)); c.up.set(up(cur)); }
  }
  paint(true);
  NX.seg($("#an-range"), (k) => { cur = R[k]; paint(); });

  const r2 = (v) => +v.toFixed(2);
  const rows = () => cur.list.map((d) => ({ period: d.long, downloadGB: r2(d.down), uploadGB: r2(d.up), totalGB: r2(d.down + d.up), latencyMs: r2(d.latency), uptimePercent: r2(d.uptime) }));
  const file = (ext) => `nexus-${cur.span}-report-${NX.stamp()}.${ext}`;
  $("#ex-csv").onclick = () => NX.download(file("csv"), NX.csv([["NEXUS NETWORK MONITOR: simulated demonstration data"], ["Period", "Download (GB)", "Upload (GB)", "Total (GB)", "Average latency (ms)", "Average uptime (%)"], ...rows().map((r) => Object.values(r))]));
  $("#ex-json").onclick = () => { const t = usage.total(cur.list); NX.download(file("json"), JSON.stringify({ system: "NEXUS NETWORK MONITOR", note: "Simulated demonstration data", report: cur.title, period: cur.period, generated: new Date().toISOString(), usage: rows(), devices: usage.byDevice(t.down + t.up, 999).map((d) => ({ name: d.name, usedGB: r2(d.value) })) }, null, 2), "application/json"); };
  $("#ex-print").onclick = () => window.print();
})(window.NX);
