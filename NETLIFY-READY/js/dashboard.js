/* Overview page */
(function (NX) {
  "use strict";
  const { $, fmt, unit, icon, usage } = NX;
  const dev = NX.devices(), by = (s) => dev.filter((d) => d.status === s).length;
  const active = dev.length - by("offline");
  const CARDS = [
    ["total", "Total devices", "server", "#2f6bff", "#19a8e8", "devices.html"],
    ["active", "Active devices", "wifi", "#0a9e8a", "#19a8e8", "devices.html?status=active"],
    ["offline", "Offline devices", "wifi-off", "#d6336c", "#e0702f", "devices.html?status=offline"],
    ["uptime", "Network uptime", "shield-check", "#7c4dff", "#2f6bff", "monitoring.html"],
    ["down", "Download speed", "arrow-down", "#1487d8", "#6a5cff", "monitoring.html"],
    ["up", "Upload speed", "arrow-up", "#d6339a", "#8a4dff", "monitoring.html"],
    ["warning", "Need attention", "triangle-alert", "#c77700", "#d6336c", "devices.html?status=warning"],
    ["alerts", "Active alerts", "bell", "#c9318c", "#7c4dff", "alerts.html"],
  ];
  $("#stats").innerHTML = CARDS.map(([k, label, ic, a, b, href]) => `<a class="stat" href="${href}" style="--c1:${a};--c2:${b}"><span class="stat-top">${label}<span class="tile">${icon(ic)}</span></span><b class="num" id="s-${k}"></b><p id="n-${k}"></p></a>`).join("");
  const put = (k, v, html, note) => { NX.count($(`#s-${k}`), v, html); if (note !== undefined) $(`#n-${k}`).textContent = note; };
  const int = (v) => fmt.n(v);
  put("total", dev.length, int, `Across ${NX.DEMO.subnets.length} subnets`);
  put("active", active, int, `${dev.length ? Math.round((active / dev.length) * 100) : 0}% of all devices`);
  put("offline", by("offline"), int, by("offline") ? "Not responding" : "Everything is reachable");
  put("warning", by("warning"), int, by("warning") ? "Online with a warning" : "All healthy");
  const alerts = () => {
    const list = NX.alerts(), open = list.filter((a) => !a.read && a.level !== "success");
    put("alerts", open.length, int, `${open.filter((a) => a.level === "critical").length} critical`);
    $("#recent").innerHTML = list.length ? NX.feed(list.slice(0, 5)) : '<li><div><b>All clear</b><p>New alerts will appear here.</p></div></li>';
  };
  alerts(); document.addEventListener("nx:alerts", alerts);
  NX.sim.on((s) => {
    put("uptime", s.uptime, (v) => unit(`${fmt.n(v, 2)} %`), "Last 30 days");
    put("down", s.now.down, (v) => unit(fmt.speed(v)), `${Math.round((s.now.down / usage.capacity.down) * 100)}% of capacity`);
    put("up", s.now.up, (v) => unit(fmt.speed(v)), `${Math.round((s.now.up / usage.capacity.up) * 100)}% of capacity`);
  });
  NX.chart($("#c-activity"), { type: "line", title: "Average speed per hour, last 24 hours", area: true, height: 300, fmt: fmt.speed, axis: NX.mbps, ...NX.duo(usage.hours()) });
  NX.chart($("#c-week"), { type: "bars", title: "Data used per day, last 7 full days", fmt: fmt.data, axis: NX.gb, ...NX.duo(usage.day(7)) });
  NX.split($("#health"), [["Online", "online", "--ok"], ["Warning", "warning", "--warn"], ["Offline", "offline", "--bad"]].map(([name, s, c]) => ({ name, value: by(s), color: `var(${c})` })), int);
  const types = {};
  dev.forEach((d) => { types[d.type] = (types[d.type] || 0) + 1; });
  NX.hbars($("#types"), Object.entries(types).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 4), int, "var(--s3)");
})(window.NX);
