/* Generates every live reading. Nothing here measures a real network. */
(function (NX) {
  "use strict";
  const LEN = 60, cap = NX.DEMO.capacity, KEYS = ["down", "up", "ping", "latency", "loss"];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const subs = [];
  let timer = 0;

  function target() {
    const now = new Date(), h = now.getHours(), t = now.getMinutes() / 60, H = NX.DEMO.hourly;
    const mix = (a) => a[h] * (1 - t) + a[(h + 1) % 24] * t;
    return { down: Math.max(60, mix(H.down)), up: Math.max(24, mix(H.up)) };
  }
  function next(s) {
    const t = target(), bad = s.incident > 0;
    const walk = (v, goal, pull, noise) => v + (goal - v) * pull + rnd(-noise, noise);
    const down = clamp(walk(s.down, bad ? t.down * 0.25 : t.down, bad ? 0.5 : 0.16, t.down * 0.13), 2, cap.down);
    const up = clamp(walk(s.up, bad ? t.up * 0.3 : t.up, bad ? 0.5 : 0.16, t.up * 0.14), 1, cap.up);
    const ping = clamp(walk(s.ping, bad ? 48 : 4, bad ? 0.5 : 0.3, bad ? 9 : 0.9), 1, 200);
    const latency = clamp(walk(s.latency, bad ? 165 : 21, bad ? 0.5 : 0.3, bad ? 24 : 2.4), ping + 5, 400);
    const loss = bad ? rnd(3, 8) : Math.random() < 0.1 ? rnd(0.1, 0.5) : 0;
    return { down, up, ping, latency, loss, incident: Math.max(0, s.incident - 1) };
  }
  const fresh = () => {
    let s = { ...target(), ping: 4, latency: 21, loss: 0, incident: 0 };
    const hist = Object.fromEntries(KEYS.map((k) => [k, []]));
    for (let i = 0; i < LEN; i++) { s = next(s); KEYS.forEach((k) => hist[k].push(s[k])); }
    return { now: s, hist, paused: false, uptime: NX.sum(NX.usage.day(30).map((d) => d.uptime)) / 30, nextAlert: Date.now() + rnd(40, 80) * 1000 };
  };
  const state = NX.get("sim", null, true) || fresh();
  const save = () => NX.set("sim", state, true);

  function announce(level, title, text) {
    NX.addAlert(level, title, text);
    const p = NX.prefs();
    if (p.toasts && (!p.criticalOnly || level === "critical")) NX.toast(level, title, text);
  }
  function randomAlert() {
    const d = NX.devices().filter((x) => x.status !== "offline");
    if (!d.length) return;
    const x = d[Math.floor(Math.random() * d.length)];
    const tag = x.ip ? `${x.name} (${x.ip})` : x.name;
    const pool = [
      ["warning", "High bandwidth usage", `${x.name} used ${Math.round(rnd(71, 94))}% of its link for 5 minutes.`],
      ["warning", "Network instability", `Latency to ${x.name} varied by ${Math.round(rnd(25, 70))} ms.`],
      ["info", "New device detected", `Unknown device asked for an address at 192.168.30.${Math.round(rnd(110, 240))}.`],
      ["success", "Connection restored", `${tag} recovered after a short interruption.`],
      ["critical", "Device disconnected", `${tag} missed a health check.`],
    ];
    announce(...pool[Math.floor(Math.random() * pool.length)]);
  }
  function status(s = state.now) {
    if (s.incident > 0) return "critical";
    return s.latency > 60 || s.loss > 1.5 ? "warning" : "success";
  }
  function tick() {
    if (!state.paused && !document.hidden) {
      const had = state.now.incident;
      state.now = next(state.now);
      KEYS.forEach((k) => { state.hist[k].push(state.now[k]); state.hist[k].shift(); });
      state.uptime = clamp(state.uptime + (had ? -0.004 : 0.0004), 99, 99.98);
      if (had === 1) { announce("success", "Connection restored", "The simulated incident ended. Speed and latency are recovering."); NX.log("Connection", "Success", "Internet uplink recovered after a simulated incident"); }
      if (Date.now() > state.nextAlert) { state.nextAlert = Date.now() + rnd(60, 130) * 1000; if (NX.prefs().autoAlerts) randomAlert(); }
      save();
      subs.forEach((fn) => fn(state, true));
    }
    timer = setTimeout(tick, NX.prefs().interval);
  }
  if (NX.user) timer = setTimeout(tick, NX.prefs().interval);

  NX.sim = {
    state, status, announce,
    /* fn(state, live) runs at once, then on every reading. */
    on(fn) { subs.push(fn); fn(state, false); },
    pause(v) { state.paused = v; save(); subs.forEach((fn) => fn(state, false)); },
    incident() {
      if (state.now.incident) return;
      state.now.incident = 8; state.paused = false; save();
      announce("critical", "Network instability", "Simulated incident: high latency and packet loss on the internet uplink.");
      NX.log("Performance", "Failed", "Internet uplink degraded (simulated incident)");
      clearTimeout(timer); tick();
    },
  };
})(window.NX);
