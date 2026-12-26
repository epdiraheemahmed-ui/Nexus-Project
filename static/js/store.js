/* Data layer: accounts, preferences, devices, alerts and logs in LocalStorage */
window.NX = (function () {
  "use strict";
  const DEMO = window.NEXUS_DEMO;
  const NOW = Date.now();
  const area = (session) => (session ? sessionStorage : localStorage);
  const get = (key, fallback, session) => {
    try { const v = JSON.parse(area(session).getItem("nexus." + key)); return v === null ? fallback : v; } catch (e) { return fallback; }
  };
  const set = (key, value, session) => {
    try { area(session).setItem("nexus." + key, JSON.stringify(value)); return true; } catch (e) { return false; }
  };
  const del = (key, session) => { try { area(session).removeItem("nexus." + key); } catch (e) { /* storage blocked */ } };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* SHA-256 in plain JavaScript, so it also works where crypto.subtle is absent.
     It keeps readable passwords out of LocalStorage; it does not make this secure. */
  function sha256(text) {
    const bytes = [...new TextEncoder().encode(text)], K = [], H = [], bits = bytes.length * 8;
    for (let n = 2; K.length < 64; n++) {
      let prime = true;
      for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
      if (!prime) continue;
      const frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
      if (H.length < 8) H.push(frac(Math.sqrt(n)));
      K.push(frac(Math.cbrt(n)));
    }
    bytes.push(128);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bits / 2 ** (8 * i)) & 255);
    const rot = (x, n) => (x >>> n) | (x << (32 - n));
    for (let p = 0; p < bytes.length; p += 64) {
      const w = [];
      for (let i = 0; i < 64; i++) {
        if (i < 16) { const j = p + i * 4; w[i] = (bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]; continue; }
        const a = w[i - 15], b = w[i - 2];
        w[i] = (w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }

  /* ---------- Accounts ---------- */
  const ADMIN = { username: "admin", name: "NEXUS Admin", email: "admin@nexus.example", role: "Administrator" };
  const withPassword = (user, password) => { const salt = uid(); return { ...user, salt, hash: sha256(salt + password) }; };
  const users = () => {
    const list = get("users", []);
    if (!list.some((u) => u.username === "admin")) {
      list.unshift(withPassword({ ...ADMIN, created: NOW }, "2027"));
      set("users", list);
    }
    return list;
  };
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const findUser = (username) => users().find((u) => same(u.username, username));
  const updateUser = (username, patch) => set("users", users().map((u) => (u.username === username ? { ...u, ...patch } : u)));
  const auth = {
    users, findUser,
    check: (user, password) => user.hash === sha256(user.salt + password),
    register(data) {
      const user = withPassword({ username: data.username.trim(), name: data.name.trim(), email: data.email.trim(), role: "Member", created: Date.now() }, data.password);
      return set("users", [...users(), user]);
    },
    login(username, password, remember) {
      const user = findUser(username);
      if (!user || !auth.check(user, password)) return false;
      del("session"); del("session", true); del("booted", true);
      if (!set("session", { username: user.username }, !remember)) return false;
      updateUser(user.username, { lastLogin: Date.now(), prevLogin: user.lastLogin || null });
      if (remember) set("remembered", user.username); else del("remembered");
      log("Security", "Success", `${user.username} signed in`);
      return true;
    },
    logout() {
      const user = auth.current();
      if (user) log("Security", "Success", `${user.username} signed out`);
      del("session"); del("session", true); del("booted", true);
      location.href = "index.html";
    },
    current() {
      const s = get("session", null, true) || get("session", null);
      return (s && findUser(s.username)) || null;
    },
    setPassword: (username, password) => { const { salt, hash } = withPassword({}, password); return updateUser(username, { salt, hash }); },
    update: updateUser,
    remove: (username) => set("users", users().filter((u) => u.username !== username)),
  };

  /* ---------- Preferences ---------- */
  const PREFS = { theme: "dark", motion: true, particles: true, toasts: true, autoAlerts: true, criticalOnly: false, interval: 2000, sidebar: "full" };
  const prefs = () => ({ ...PREFS, motion: document.documentElement.dataset.motion !== "off", ...get("prefs", {}) });
  const setPref = (key, value) => set("prefs", { ...get("prefs", {}), [key]: value });

  /* ---------- Demo records. Seeded items carry "minutes ago"; new ones a timestamp ---------- */
  const when = (item) => item.ts || NOW - item.off * 60000;
  const devices = () => get("devices", DEMO.devices);
  const saveDevices = (list) => set("devices", list);
  const alerts = () => get("alerts", DEMO.alerts);
  const saveAlerts = (list) => { set("alerts", list.slice(0, 80)); document.dispatchEvent(new Event("nx:alerts")); };
  const addAlert = (level, title, text) => {
    const a = { id: "n" + uid(), level, title, text, ts: Date.now(), read: false };
    saveAlerts([a, ...alerts()]);
    return a;
  };
  const events = () => get("events", []);
  function log(type, status, text) {
    const n = get("eventNo", 10480) + 1;
    set("eventNo", n);
    const user = auth.current();
    set("events", [{ id: `EVT-${n}`, type, status, text, ts: Date.now(), by: user ? user.username : null }, ...events()].slice(0, 200));
  }
  const logs = () => [...events(), ...DEMO.logs].sort((a, b) => when(b) - when(a));
  const reserved = () => get("reserved", DEMO.reserved);
  const saveReserved = (list) => set("reserved", list);
  const resetDemo = () => { ["devices", "alerts", "events", "eventNo", "reserved"].forEach((k) => del(k)); del("sim", true); };

  /* ---------- Usage history, aligned to the visitor's own calendar ---------- */
  const DAY = 86400000, GB_PER_MBPS_HOUR = 0.45;
  const WEEKDAY = [0.38, 1.06, 1.12, 1.1, 1.08, 1, 0.46];
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const base = { down: sum(DEMO.hourly.down) * GB_PER_MBPS_HOUR, up: sum(DEMO.hourly.up) * GB_PER_MBPS_HOUR };
  const midnight = new Date(NOW); midnight.setHours(12, 0, 0, 0);
  /* Full days, oldest first, ending yesterday. */
  const days = DEMO.daily.map((d, i) => {
    const date = new Date(midnight); date.setDate(date.getDate() - 1 - i);
    const f = WEEKDAY[date.getDay()];
    return { date, down: base.down * d.down * f, up: base.up * d.up * f, latency: d.latency, uptime: d.uptime };
  }).reverse();
  const fold = (list, label, long) => ({
    label, long,
    down: sum(list.map((d) => d.down)), up: sum(list.map((d) => d.up)),
    latency: sum(list.map((d) => d.latency)) / list.length, uptime: sum(list.map((d) => d.uptime)) / list.length,
  });
  const df = (o) => { const f = new Intl.DateTimeFormat("en", o); return (d) => f.format(d); };
  const dShort = df({ month: "short", day: "numeric" }), dLong = df({ weekday: "long", month: "short", day: "numeric" });
  const dMonth = df({ month: "short" }), dMonthY = df({ month: "long", year: "numeric" });
  const usage = {
    capacity: DEMO.capacity,
    day: (n) => days.slice(-n).map((d) => fold([d], dShort(d.date), dLong(d.date))),
    week(n) {
      const out = [];
      for (let i = n; i > 0; i--) {
        const w = days.slice(days.length - i * 7, days.length - (i - 1) * 7);
        out.push(fold(w, dShort(w[0].date), `${dShort(w[0].date)} to ${dShort(w[6].date)}`));
      }
      return out;
    },
    month(n) {
      const map = new Map();
      days.forEach((d) => { const k = d.date.getFullYear() * 12 + d.date.getMonth(); map.has(k) ? map.get(k).push(d) : map.set(k, [d]); });
      /* The oldest month is incomplete, so it is never shown. */
      return [...map.values()].slice(1).slice(-n).map((m) => {
        const last = m[m.length - 1].date, next = new Date(last.getTime() + DAY);
        const partial = next.getMonth() === last.getMonth();
        return fold(m, dMonth(m[0].date), dMonthY(m[0].date) + (partial ? " (so far)" : ""));
      });
    },
    /* Average Mbps for each of the last 24 full hours. */
    hours() {
      const h = new Date(NOW).getHours();
      return Array.from({ length: 24 }, (_, i) => {
        const c = (h + i) % 24, t = (x) => String(x % 24).padStart(2, "0") + ":00";
        return { label: t(c), long: `${t(c)} to ${t(c + 1)}`, down: DEMO.hourly.down[c], up: DEMO.hourly.up[c] };
      });
    },
    total: (list) => ({ down: sum(list.map((x) => x.down)), up: sum(list.map((x) => x.up)) }),
    /* Splits a total over devices by their fixed share of traffic. */
    byDevice(total, n) {
      const all = sum(DEMO.devices.map((d) => d.share));
      return devices().filter((d) => d.share > 0).map((d) => ({ name: d.name, value: (total * d.share) / all })).sort((a, b) => b.value - a.value).slice(0, n);
    },
  };

  return { DEMO, get, set, del, auth, prefs, setPref, when, devices, saveDevices, alerts, saveAlerts, addAlert, events, log, logs, reserved, saveReserved, resetDemo, usage, sum, uid };
})();
