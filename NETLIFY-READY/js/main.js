/* Shared interface: helpers, toasts, dialogs, tables, shell and backdrop */
(function (NX) {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const motion = () => root.dataset.motion !== "off";
  const nf = (d) => new Intl.NumberFormat("en", { minimumFractionDigits: d, maximumFractionDigits: d });
  const NF = [nf(0), nf(1), nf(2)];
  const fmt = {
    n: (v, d = 0) => NF[d].format(v),
    data: (gb) => (gb >= 1000 ? `${NF[2].format(gb / 1000)} TB` : `${NF[gb < 10 ? 1 : 0].format(gb)} GB`),
    speed: (v) => `${NF[v < 100 ? 1 : 0].format(v)} Mbps`,
    ms: (v) => `${NF[1].format(v)} ms`,
    pct: (v) => `${NF[2].format(v)}%`,
    ago(t) {
      const m = Math.max(0, Math.round((Date.now() - t) / 60000));
      if (m < 1) return "Just now";
      if (m < 60) return `${m} min ago`;
      if (m < 1440) return `${Math.floor(m / 60)} h ago`;
      return `${Math.floor(m / 1440)} d ago`;
    },
    date: (t) => new Date(t).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" }),
    time: (t) => new Date(t).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
  };
  /* "12.3 TB" to "12.3 <small>TB</small>" */
  const unit = (s) => s.replace(/^([\d.,]+)\s?(.*)$/, (_, a, b) => `${a}${b ? `<small>${b}</small>` : ""}`);
  const LEVELS = { critical: ["circle-x", "Critical"], warning: ["triangle-alert", "Warning"], info: ["info", "Information"], success: ["circle-check", "Resolved"] };
  const STATUS = { online: "Online", warning: "Warning", offline: "Offline", reserved: "Reserved" };
  const pill = (s) => `<span class="pill st-${s}">${STATUS[s] || s}</span>`;
  const levelIcon = (l) => `<span class="lv lv-${l}">${icon(LEVELS[l][0])}</span>`;

  /* ---------- Toasts and dialogs ---------- */
  function toast(level, title, text = "", ms = 4800) {
    const box = $("#toasts"), el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `${levelIcon(level)}<div><b>${esc(title)}</b><p>${esc(text)}</p></div><button class="icon-btn" type="button" aria-label="Dismiss">${icon("x")}</button>`;
    const close = () => { el.classList.add("bye"); setTimeout(() => el.remove(), 260); };
    $("button", el).onclick = close;
    while (box.children.length > 3) box.firstChild.remove();
    box.append(el);
    /* Re-opening the popover lifts messages above any open dialog. */
    if (box.showPopover) { if (box.matches(":popover-open")) box.hidePopover(); box.showPopover(); }
    setTimeout(close, ms);
  }
  const flash = (level, title, text) => NX.set("flash", { level, title, text }, true);

  function openModal(id) { const d = document.getElementById(id); d.showModal(); return d; }
  document.addEventListener("click", (e) => {
    const opener = e.target.closest("[data-open]");
    if (opener) openModal(opener.dataset.open);
    if (e.target.closest("[data-close]")) e.target.closest("dialog").close();
    if (e.target.matches("dialog.modal")) {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    }
  });
  function confirmBox(title, text, action) {
    return new Promise((resolve) => {
      const d = document.createElement("dialog");
      d.className = "modal";
      d.setAttribute("aria-label", title);
      d.innerHTML = `<header><h2>${esc(title)}</h2></header><div class="modal-body"><p class="sub">${esc(text)}</p></div><footer><button class="btn" value="no">Cancel</button><button class="btn btn-danger" value="yes">${esc(action)}</button></footer>`;
      d.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) d.close(b.value); });
      d.addEventListener("close", () => { resolve(d.returnValue === "yes"); d.remove(); });
      document.body.append(d);
      d.showModal();
    });
  }

  /* ---------- Forms ---------- */
  function setErrors(form, errors) {
    $$(".field", form).forEach((f) => {
      const input = $("input", f);
      if (!input) return;
      const msg = errors[input.name] || "";
      f.classList.toggle("invalid", !!msg);
      input.setAttribute("aria-invalid", String(!!msg));
      const err = $(".err", f);
      if (err) err.textContent = msg;
    });
    const first = $(".field.invalid input", form);
    if (first) first.focus();
    return !first;
  }
  const values = (form) => Object.fromEntries(new FormData(form));
  const rules = {
    name: (v) => (v.trim().length < 2 ? "Enter your full name." : ""),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Enter an email like name@example.com."),
    password: (v) => (v.length < 6 ? "Use at least 6 characters." : ""),
  };
  document.addEventListener("input", (e) => { const f = e.target.closest(".field.invalid"); if (f) { f.classList.remove("invalid"); e.target.setAttribute("aria-invalid", "false"); } });
  document.addEventListener("click", (e) => {
    const eye = e.target.closest(".eye");
    if (!eye) return;
    const input = $("input", eye.parentElement), show = input.type === "password";
    input.type = show ? "text" : "password";
    eye.setAttribute("aria-pressed", String(show));
    eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
  });

  /* ---------- Files ---------- */
  function download(name, text, type = "text/csv") {
    const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" })), a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast("success", "Report downloaded", name);
  }
  /* Quotes every cell; a leading formula character is neutralised for spreadsheets. */
  const csv = (rows) => "\ufeff" + rows.map((r) => r.map((c) => {
    let s = String(c ?? "");
    if (typeof c !== "number" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
  const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  /* ---------- Data table: sorting, paging, empty state ---------- */
  function table(mount, { columns, rows, size = 10, sort = null, empty }) {
    let page = 0, key = sort, dir = 1;
    function draw() {
      const col = columns.find((c) => c.key === key);
      const all = rows();
      if (col) { const val = col.sort || ((r) => String(r[key]).toLowerCase()); all.sort((a, b) => { const x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; }); }
      const pages = Math.max(1, Math.ceil(all.length / size));
      page = Math.min(page, pages - 1);
      if (!all.length) {
        mount.innerHTML = `<div class="empty"><img src="images/empty.svg" alt=""><b>${esc(empty.title)}</b><p>${esc(empty.text)}</p>${empty.action ? `<button class="btn" type="button" data-empty>${esc(empty.action)}</button>` : ""}</div>`;
        fixAssets(mount);
        const b = $("[data-empty]", mount); if (b) b.onclick = empty.run;
        return;
      }
      const from = page * size, view = all.slice(from, from + size);
      mount.innerHTML = `<div class="tbl-wrap"><table class="tbl stack"><thead><tr>${columns.map((c) => c.sortable === false ? `<th scope="col">${c.label}</th>` : `<th scope="col"${c.key === key ? ` aria-sort="${dir > 0 ? "ascending" : "descending"}"` : ""}><button type="button" data-sort="${c.key}">${c.label}${icon("chevron-down")}</button></th>`).join("")}</tr></thead><tbody>${view.map((r) => `<tr>${columns.map((c) => `<td data-label="${c.label}">${c.render ? c.render(r) : esc(r[c.key])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <div class="pager"><span>${from + 1} to ${from + view.length} of ${all.length}</span><div><button class="icon-btn" type="button" data-pg="-1" aria-label="Previous page"${page ? "" : " disabled"}>${icon("chevron-left")}</button><span>${page + 1} / ${pages}</span><button class="icon-btn" type="button" data-pg="1" aria-label="Next page"${page < pages - 1 ? "" : " disabled"}>${icon("chevron-right")}</button></div></div>`;
    }
    mount.addEventListener("click", (e) => {
      const s = e.target.closest("[data-sort]"), p = e.target.closest("[data-pg]");
      if (s) { const k = s.dataset.sort; dir = k === key ? -dir : 1; key = k; page = 0; draw(); $(`[data-sort="${k}"]`, mount).focus(); }
      if (p) { page += +p.dataset.pg; draw(); }
    });
    draw();
    return { refresh(reset) { if (reset) page = 0; draw(); } };
  }
  /* Script-made images follow the prefix the page itself uses (dev or export). */
  const assetBase = document.currentScript.getAttribute("src").replace(/js\/main\.js$/, "");
  const fixAssets = (el) => $$("img", el).forEach((i) => { i.src = assetBase + i.getAttribute("src"); });

  function seg(el, fn) {
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      $$("button", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      fn(b.dataset.v);
    });
  }

  /* Counts a number up inside el; html(value) formats each frame. */
  function count(el, to, html) {
    cancelAnimationFrame(el._raf);
    const from = el._v ?? 0, t0 = performance.now(), ms = el._v === undefined ? 1100 : 600;
    el._v = to;
    if (!motion() || from === to || document.hidden) { el.innerHTML = html(to); return; }
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / ms)), v = from + (to - from) * (1 - (1 - p) ** 3);
      el.innerHTML = html(p === 1 ? to : v);
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }
  const mini = (lv, ic, label, id) => `<div class="mini"><span class="lv lv-${lv}">${icon(ic)}</span><div><small>${label}</small><b id="${id}"></b></div></div>`;
  const feed = (items) => items.map((a) => `<li>${levelIcon(a.level)}<div><b>${esc(a.title)}</b><p>${esc(a.text)}</p></div><time>${fmt.ago(NX.when(a))}</time></li>`).join("");
  const LOG_LEVEL = { Success: "success", Warning: "warning", Failed: "critical" };
  const logFeed = (items) => items.map((l) => `<li>${levelIcon(LOG_LEVEL[l.status])}<div><b>${esc(l.text)}</b><p>${esc(l.type)}, ${l.id}</p></div><time>${fmt.ago(NX.when(l))}</time></li>`).join("");

  Object.assign(NX, { $, $$, esc, icon, motion, fmt, unit, LEVELS, STATUS, pill, levelIcon, toast, flash, openModal, confirm: confirmBox, setErrors, values, rules, download, csv, stamp, table, seg, count, mini, feed, logFeed, fixAssets });

  /* ---------- Tooltips ---------- */
  const tip = document.createElement("div");
  tip.id = "tip"; tip.hidden = true; tip.setAttribute("role", "tooltip");
  document.body.append(tip);
  const showTip = (e) => {
    const t = e.target.closest && e.target.closest("[data-tip]");
    if (!t) { tip.hidden = true; return; }
    tip.textContent = t.dataset.tip; tip.hidden = false;
    const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
    tip.style.top = (r.bottom + h + 14 > innerHeight ? r.top - h - 8 : r.bottom + 8) + "px";
  };
  document.addEventListener("pointerover", showTip);
  document.addEventListener("focusin", showTip);
  document.addEventListener("focusout", () => { tip.hidden = true; });
  addEventListener("scroll", () => { tip.hidden = true; }, { passive: true, capture: true });

  /* ---------- Particle network ---------- */
  const particles = (function () {
    const cv = $("#particles"), cx = cv.getContext("2d"), auth = document.body.classList.contains("auth");
    let pts = [], raf = 0, W, H;
    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(auth ? 84 : 42, Math.round((W * H) / (auth ? 15000 : 34000)));
      pts = Array.from({ length: n }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6, r: 1 + Math.random() * 1.8, c: ["#62d5f7", "#8f7dff", "#f277c6"][i % 3] }));
    }
    function draw() {
      cx.clearRect(0, 0, W, H);
      const reach = auth ? 140 : 120;
      cx.lineWidth = 1; cx.strokeStyle = root.dataset.theme === "light" ? "#5a62d8" : "#8ea2ff";
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.x = (p.x + p.vx + W) % W; p.y = (p.y + p.vy + H) % H;
        for (let j = i + 1; j < pts.length; j++) {
          const d = Math.hypot(p.x - pts[j].x, p.y - pts[j].y);
          if (d < reach) { cx.globalAlpha = (1 - d / reach) * (auth ? 0.36 : 0.16); cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(pts[j].x, pts[j].y); cx.stroke(); }
        }
        cx.globalAlpha = auth ? 0.9 : 0.45; cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill();
      }
    }
    let last = 0;
    /* 30 frames a second is smooth enough here and halves the work. */
    const loop = (t) => { if (t - last > 31) { last = t; draw(); } raf = requestAnimationFrame(loop); };
    function apply() {
      cancelAnimationFrame(raf);
      const on = NX.prefs().particles;
      cv.style.display = on ? "" : "none";
      if (!on) return;
      if (!W) size();
      draw();
      if (motion() && !document.hidden) raf = requestAnimationFrame(loop);
    }
    addEventListener("resize", () => { size(); apply(); });
    document.addEventListener("visibilitychange", apply);
    return { apply };
  })();
  particles.apply();
  NX.applyPrefs = () => {
    const p = NX.prefs();
    root.dataset.theme = p.theme; root.dataset.motion = p.motion ? "on" : "off";
    particles.apply();
    document.dispatchEvent(new Event("nx:theme"));
  };

  /* ---------- Identity ---------- */
  const AVATARS = [["#1f6fee", "#8a3ff0"], ["#0b87b8", "#2f5bff"], ["#8a3ff0", "#d6339a"], ["#c42a7c", "#d2542f"], ["#0a8a6c", "#1b6fd0"]];
  NX.AVATARS = AVATARS;
  NX.paintUser = (user) => {
    const initials = user.name.trim().split(/\s+/).map((w) => [...w][0]).slice(0, 2).join("").toUpperCase();
    const [a, b] = AVATARS[user.avatar || 0] || AVATARS[0];
    $$("[data-avatar]").forEach((el) => { el.textContent = initials; el.style.setProperty("--a1", a); el.style.setProperty("--a2", b); });
    $$("[data-user-name]").forEach((el) => { el.textContent = user.name; });
    $$("[data-user-role]").forEach((el) => { el.textContent = user.role; });
  };
  const f = NX.get("flash", null, true);
  if (f) { NX.del("flash", true); toast(f.level, f.title, f.text); }

  /* ---------- Application shell ---------- */
  if (!root.hasAttribute("data-protected")) return;
  const user = NX.auth.current();
  if (!user) { NX.del("session"); NX.del("session", true); location.replace("index.html"); return; }
  NX.user = user;
  NX.paintUser(user);
  setTimeout(() => { delete root.dataset.boot; }, 1600);

  document.addEventListener("click", (e) => { if (e.target.closest("[data-logout]")) { NX.flash("success", "You are logged out", "See you soon."); NX.auth.logout(); } });
  $("#theme").onclick = () => { NX.setPref("theme", root.dataset.theme === "dark" ? "light" : "dark"); NX.applyPrefs(); };

  const nav = (open) => { root.classList.toggle("nav-open", open); $("#menu").setAttribute("aria-expanded", String(open)); };
  $("#menu").onclick = () => { nav(!root.classList.contains("nav-open")); if (root.classList.contains("nav-open")) $(".sidebar .nav-link.active").focus(); };
  $("#scrim").onclick = () => nav(false);
  const wide = matchMedia("(min-width:961px)");
  wide.addEventListener("change", () => nav(false));
  const sideTips = () => {
    const isMini = root.dataset.side === "mini";
    $$(".sidebar .nav-link").forEach((l) => { if (isMini) { l.dataset.tip = l.dataset.label; l.setAttribute("aria-label", l.dataset.label); } else { delete l.dataset.tip; l.removeAttribute("aria-label"); } });
  };
  sideTips();
  $("#collapse").onclick = () => {
    if (root.dataset.side === "mini") delete root.dataset.side; else root.dataset.side = "mini";
    NX.setPref("sidebar", root.dataset.side || "full"); sideTips();
  };

  const clock = () => { const d = new Date(); $("#clock b").textContent = d.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", second: "2-digit" }); $("#clock small").textContent = d.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric", year: "numeric" }); };
  clock(); setInterval(clock, 1000);

  const pops = [["#bell", "#bell-pop"], ["#user", "#user-pop"]];
  const setPop = (b, p, open) => { $(p).hidden = !open; $(b).setAttribute("aria-expanded", String(open)); };
  pops.forEach(([b, p]) => { $(b).onclick = () => { const open = $(p).hidden; pops.forEach(([x, y]) => setPop(x, y, false)); setPop(b, p, open); tip.hidden = true; }; });
  document.addEventListener("click", (e) => { if (!e.target.closest(".pop-wrap")) pops.forEach(([b, p]) => setPop(b, p, false)); if (!e.target.closest("#search,#search-open")) closeSearch(); });

  function paintAlerts() {
    const list = NX.alerts(), n = list.filter((a) => !a.read).length;
    $$("[data-unread]").forEach((b) => { b.hidden = !n; b.textContent = n > 99 ? "99+" : n; });
    $("#bell").setAttribute("aria-label", n ? `Notifications, ${n} unread` : "Notifications");
    $("#bell-pop").innerHTML = `<header><b>Notifications</b>${n ? '<button class="link" type="button" id="bell-read">Mark all read</button>' : ""}</header>${list.length ? `<ul class="feed">${feed(list.slice(0, 5))}</ul>` : '<div class="empty"><b>All clear</b><p>New alerts will appear here.</p></div>'}<a class="link" href="alerts.html">Open Alerts &amp; Notifications</a>`;
  }
  $("#bell-pop").addEventListener("click", (e) => { if (e.target.id === "bell-read") { e.stopPropagation(); NX.saveAlerts(NX.alerts().map((a) => ({ ...a, read: true }))); } });
  document.addEventListener("nx:alerts", paintAlerts);
  addEventListener("storage", (e) => { if (e.key === "nexus.alerts") document.dispatchEvent(new Event("nx:alerts")); if (e.key === "nexus.prefs") NX.applyPrefs(); if (e.key === "nexus.session" && !NX.auth.current()) location.replace("index.html"); });
  paintAlerts();

  /* Global search */
  const sBox = $("#search"), sIn = $("#search-input"), sOut = $("#search-results");
  const pages = $$(".sidebar a.nav-link").map((a) => ({ name: a.dataset.label, href: a.getAttribute("href"), icon: $("use", a).getAttribute("href").slice(3), note: "Page" }));
  function closeSearch() { sOut.hidden = true; sBox.classList.remove("open"); sIn.setAttribute("aria-expanded", "false"); }
  function search() {
    const q = sIn.value.trim().toLowerCase();
    if (!q) { sOut.hidden = true; return; }
    const hits = [
      ...pages.filter((p) => p.name.toLowerCase().includes(q)),
      ...NX.devices().filter((d) => `${d.name} ${d.ip} ${d.mac} ${d.type}`.toLowerCase().includes(q)).map((d) => ({ name: d.name, href: "devices.html?q=" + encodeURIComponent(d.ip || d.name), icon: "server", note: d.ip || d.type })),
    ].slice(0, 9);
    sOut.innerHTML = hits.length ? hits.map((h, i) => `<a role="option" aria-selected="${!i}" class="${i ? "" : "on"}" href="${h.href}">${icon(h.icon)}${esc(h.name)}<small>${esc(h.note)}</small></a>`).join("") : `<p>Nothing matches "${esc(sIn.value.trim())}".</p>`;
    sOut.hidden = false; sIn.setAttribute("aria-expanded", "true");
  }
  sIn.addEventListener("input", search); sIn.addEventListener("focus", search);
  sIn.addEventListener("keydown", (e) => {
    const all = $$("a", sOut), i = all.findIndex((a) => a.classList.contains("on"));
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && all.length) {
      e.preventDefault();
      const n = (i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length;
      all.forEach((a, k) => { a.classList.toggle("on", k === n); a.setAttribute("aria-selected", String(k === n)); });
      all[n].scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter" && all[i]) location.href = all[i].href;
  });
  $("#search-open").onclick = () => { sBox.classList.add("open"); sIn.focus(); };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeSearch(); pops.forEach(([b, p]) => setPop(b, p, false)); nav(false); tip.hidden = true; }
    if (e.key === "/" && !e.target.closest("input,select,textarea,dialog")) { e.preventDefault(); sBox.classList.add("open"); sIn.focus(); }
  });
})(window.NX);
