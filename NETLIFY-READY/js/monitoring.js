/* Live monitoring page */
(function (NX) {
  "use strict";
  const { $, fmt, icon, unit, sim } = NX, cap = NX.usage.capacity;
  const STATE = {
    success: ["wifi", "Connected", "Speed, latency and packet loss are within normal range."],
    warning: ["triangle-alert", "Recovering", "Latency or packet loss is still above normal."],
    critical: ["zap", "Degraded", "Simulated incident in progress: high latency and packet loss."],
  };
  const gDown = NX.gauge($("#g-down"), { name: "Download", color: "var(--s1)", max: cap.down });
  const gUp = NX.gauge($("#g-up"), { name: "Upload", color: "var(--s2)", max: cap.up });
  $("#tiles").innerHTML = NX.mini("info", "timer", "Ping", "t-ping") + NX.mini("info", "clock", "Latency", "t-latency") + NX.mini("warning", "signal", "Packet loss", "t-loss") + NX.mini("success", "shield-check", "Uptime", "t-uptime");
  const h = sim.state.hist, labels = h.down.map((_, i) => (i === 59 ? "Latest" : `${59 - i} readings ago`));
  const live = (id, title, series, fm, extra) => NX.chart($(id), { type: "line", live: true, latest: true, area: true, title, labels, series, fmt: fm, ...extra });
  const speed = live("#c-speed", "Live speed", [{ ...NX.DL, values: h.down }, { ...NX.UL, values: h.up }], fmt.speed, { axis: NX.mbps, height: 250 });
  const lat = live("#c-latency", "Response time", [{ name: "Ping", color: "var(--s4)", values: h.ping }, { name: "Latency", color: "var(--s3)", values: h.latency }], fmt.ms, { axis: (v) => `${v} ms`, floor: 40, height: 230 });
  const loss = live("#c-loss", "Packet loss", [{ name: "Packet loss", color: "var(--s2)", values: h.loss }], (v) => `${fmt.n(v, 1)}%`, { axis: (v) => `${v}%`, floor: 2, height: 230 });
  let shown = "";
  sim.on((s, isLive) => {
    const st = sim.status(), key = st + s.paused;
    if (key !== shown) {
      shown = key;
      const [ic, title, text] = STATE[st], el = $("#status");
      el.className = `card status-banner lv-${st}${s.paused ? " paused" : ""}`;
      el.innerHTML = `<span class="orb">${icon(ic)}</span><div><h2>${title}</h2><p>${text}</p></div><span class="live"><i></i>${s.paused ? "Paused" : "Live simulation"}</span>`;
      $("#pause").innerHTML = s.paused ? `${icon("play")}Resume` : `${icon("pause")}Pause`;
    }
    $("#incident").disabled = s.now.incident > 0;
    gDown(s.now.down); gUp(s.now.up);
    NX.count($("#t-ping"), s.now.ping, (v) => unit(fmt.ms(v))); NX.count($("#t-latency"), s.now.latency, (v) => unit(fmt.ms(v)));
    NX.count($("#t-loss"), s.now.loss, (v) => unit(`${fmt.n(v, 1)} %`)); NX.count($("#t-uptime"), s.uptime, (v) => unit(`${fmt.n(v, 2)} %`));
    if (isLive) { speed.push([s.hist.down, s.hist.up]); lat.push([s.hist.ping, s.hist.latency]); loss.push([s.hist.loss]); }
  });
  $("#pause").onclick = () => sim.pause(!sim.state.paused);
  $("#incident").onclick = () => sim.incident();
})(window.NX);
