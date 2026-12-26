/* Small dependency-free chart library: line, bars, gauge, horizontal bars, split */
(function (NX) {
  "use strict";
  const { esc, icon, motion } = NX;
  const DL = { key: "down", name: "Download", color: "var(--s1)" }, UL = { key: "up", name: "Upload", color: "var(--s2)" };
  const PAD = { l: 54, r: 20, t: 12, b: 28 };

  function ticks(min, max, n = 4) {
    const raw = (max - min) / n || 1, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((s) => s * mag >= raw) * mag;
    const out = [];
    for (let v = Math.floor(min / step) * step; v < max + step * 0.999; v += step) out.push(+v.toFixed(6));
    return out;
  }
  /* opts: {type:"line"|"bars", labels, long, series:[{name,color,values}], fmt, axis, min, max, height, area, live, stacked, latest} */
  function chart(el, opts) {
    let o = opts, asTable = false, at = -1, W = 0, geo = null, entered = false;
    el.innerHTML = `<div class="chart-bar"></div><div class="plot" tabindex="0"></div><div class="chart-table" hidden tabindex="0"></div>`;
    const [bar, plot, tbl] = el.children;
    const H = o.height || 270;
    plot.style.height = H + "px";
    plot.setAttribute("role", "img");

    function legend() {
      const many = o.series.length > 1;
      bar.innerHTML = o.series.map((s) => many || o.latest ? `<span class="key">${many ? `<i style="--c:${s.color}"></i>` : ""}${s.name}${o.latest ? ` <b>${o.fmt(s.values[s.values.length - 1])}</b>` : ""}</span>` : "").join("") + `<button type="button" aria-pressed="${asTable}">${icon(asTable ? "chart-column" : "table")}${asTable ? "Show chart" : "Show table"}</button>`;
    }
    bar.addEventListener("click", (e) => { if (e.target.closest("button")) { asTable = !asTable; draw(); bar.querySelector("button").focus(); } });

    function draw(slide) {
      if (!bar.firstChild || !slide) legend();
      else if (o.latest) bar.querySelectorAll(".key b").forEach((b, i) => { const v = o.series[i].values; b.textContent = o.fmt(v[v.length - 1]); });
      plot.hidden = asTable; tbl.hidden = !asTable;
      if (asTable) {
        if (slide) return;
        tbl.innerHTML = `<table class="tbl"><thead><tr><th scope="col">Period</th>${o.series.map((s) => `<th scope="col" class="num-c">${s.name}</th>`).join("")}</tr></thead><tbody>${o.labels.map((l, i) => `<tr><td>${esc((o.long || o.labels)[i])}</td>${o.series.map((s) => `<td class="num-c">${o.fmt(s.values[i])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
        return;
      }
      W = plot.clientWidth;
      if (!W) return;
      const n = o.labels.length, all = o.series.flatMap((s) => s.values);
      const tops = o.stacked ? o.labels.map((_, i) => NX.sum(o.series.map((s) => s.values[i]))) : all;
      const tk = ticks(o.min ?? 0, o.max ?? Math.max(...tops, o.floor || 0) * 1.04);
      const lo = o.min ?? tk[0], hi = o.max ?? tk[tk.length - 1];
      const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
      const y = (v) => PAD.t + ih - ((v - lo) / (hi - lo)) * ih;
      const x = o.type === "bars" ? (i) => PAD.l + (iw / n) * (i + 0.5) : (i) => PAD.l + (iw * i) / (n - 1);
      geo = { x, y, n, iw };
      let s = tk.filter((t) => t >= lo - 1e-9 && t <= hi + 1e-9).map((t) => `<line class="g" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${PAD.l - 9}" y="${y(t) + 4}" text-anchor="end">${(o.axis || o.fmt)(t)}</text>`).join("");
      const longest = Math.max(...o.labels.map((l) => l.length)) * 7.2 + 16, every = Math.max(1, Math.ceil(longest / (iw / n)));
      if (!o.live) for (let i = n - 1; i >= 0; i -= every) {
        s += `<text x="${x(i)}" y="${H - 7}" text-anchor="middle">${esc(o.labels[i])}</text>`;
      } else s += `<text x="${PAD.l}" y="${H - 7}">Oldest</text><text x="${W - PAD.r}" y="${H - 7}" text-anchor="end">Now</text>`;
      if (o.type === "bars") {
        const slot = iw / n, k = o.stacked ? 1 : o.series.length, bw = Math.max(2, Math.min(24, (slot * 0.72 - 2 * (k - 1)) / k));
        s += o.labels.map((_, i) => {
          let below = 0;
          return o.series.map((d, j) => {
            const v = d.values[i], last = !o.stacked || j === o.series.length - 1;
            const left = x(i) - (k * bw + 2 * (k - 1)) / 2 + (o.stacked ? 0 : j * (bw + 2));
            const y0 = y(lo + below) - (o.stacked && j ? 2 : 0), top = Math.min(y0, y(lo + below + v)), r = last ? Math.min(4, bw / 2, y0 - top) : 0;
            if (o.stacked) below += v;
            return `<path class="br" style="fill:${d.color};animation-delay:${i * 14}ms" d="M${left} ${y0}V${top + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${y0}z"/>`;
          }).join("");
        }).join("");
      } else {
        const id = el.id + "-clip";
        s += `<clipPath id="${id}"><rect x="${PAD.l}" y="0" width="${iw}" height="${H}"/></clipPath><g clip-path="url(#${id})"><g class="mv">` + o.series.map((d, j) => {
          const line = d.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
          return `${o.area ? `<linearGradient id="${el.id}-g${j}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${d.color}" stop-opacity=".34"/><stop offset="1" style="stop-color:${d.color}" stop-opacity="0"/></linearGradient><path class="ar" fill="url(#${el.id}-g${j})" d="${line}L${x(n - 1)} ${y(lo)}L${x(0)} ${y(lo)}z"/>` : ""}<path class="ln" pathLength="${entered ? "" : 1}" style="stroke:${d.color}" d="${line}"/>`.replace(' pathLength=""', "");
        }).join("") + "</g></g>";
      }
      plot.classList.toggle("enter", !entered && motion());
      entered = true;
      plot.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${s}<g class="hov"></g></svg><div class="chart-tip" hidden></div>`;
      plot.setAttribute("aria-label", `${o.title}. ${o.series.map((d) => `${d.name}: latest ${o.fmt(d.values[n - 1])}, highest ${o.fmt(Math.max(...d.values))}`).join(". ")}. Use the arrow keys to read values.`);
      if (slide && motion()) plot.querySelector(".mv").animate([{ transform: `translateX(${iw / (n - 1)}px)` }, { transform: "none" }], { duration: Math.min(900, NX.prefs().interval) , easing: "ease-out" });
      if (at >= 0) hover(at);
    }
    function hover(i) {
      const tip = plot.querySelector(".chart-tip"), g = plot.querySelector(".hov");
      if (!g) return;
      at = i;
      if (i < 0) { g.innerHTML = ""; tip.hidden = true; return; }
      const px = geo.x(i), slot = geo.iw / geo.n;
      g.innerHTML = o.type === "bars" ? `<rect class="band" x="${px - slot / 2}" y="${PAD.t}" width="${slot}" height="${H - PAD.t - PAD.b}" rx="6"/>` : `<line class="hair" x1="${px}" x2="${px}" y1="${PAD.t}" y2="${H - PAD.b}"/>` + o.series.map((d) => `<circle class="dot" r="5" cx="${px}" cy="${geo.y(d.values[i])}" style="fill:${d.color}"/>`).join("");
      const back = geo.n - 1 - i;
      const title = o.live ? (back ? `${back} reading${back > 1 ? "s" : ""} ago` : "Latest reading") : (o.long || o.labels)[i];
      tip.innerHTML = `<b>${esc(title)}</b>${o.series.map((d) => `<span><i style="--c:${d.color}"></i>${d.name}<b>${o.fmt(d.values[i])}</b></span>`).join("")}${o.stacked ? `<span>Total<b>${o.fmt(NX.sum(o.series.map((d) => d.values[i])))}</b></span>` : ""}`;
      tip.hidden = false;
      const w = tip.offsetWidth;
      tip.style.left = Math.max(0, px + 16 + w > W ? px - w - 16 : px + 16) + "px";
    }
    plot.addEventListener("pointermove", (e) => {
      const px = e.clientX - plot.getBoundingClientRect().left - PAD.l;
      const i = o.type === "bars" ? Math.floor(px / (geo.iw / geo.n)) : Math.round((px / geo.iw) * (geo.n - 1));
      hover(Math.max(0, Math.min(geo.n - 1, i)));
    });
    plot.addEventListener("pointerleave", () => hover(-1));
    plot.addEventListener("blur", () => hover(-1));
    plot.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d) return;
      e.preventDefault(); hover(Math.max(0, Math.min(geo.n - 1, at < 0 ? geo.n - 1 : at + d)));
    });
    draw();
    new ResizeObserver(() => { if (plot.clientWidth && plot.clientWidth !== W) draw(); }).observe(plot);
    return {
      set(patch) { o = { ...o, ...patch }; at = -1; entered = false; draw(); },
      push(series) { o.series.forEach((s, i) => { s.values = series[i]; }); draw(true); },
    };
  }

  /* Usage records to chart options: grouped or stacked download/upload bars. */
  const duo = (list) => ({ labels: list.map((d) => d.label), long: list.map((d) => d.long), series: [DL, UL].map((s) => ({ ...s, values: list.map((d) => d[s.key]) })) });
  const gb = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)} TB` : `${Math.round(v)} GB`);
  const mbps = (v) => `${Math.round(v)}`;

  function gauge(el, { name, color, max }) {
    const R = 78, len = Math.PI * R * 1.5, a = (d) => [100 + R * Math.cos((d * Math.PI) / 180), 100 + R * Math.sin((d * Math.PI) / 180)].join(" ");
    const arc = `M${a(135)}A${R} ${R} 0 1 1 ${a(45)}`;
    el.className = "gauge"; el.style.setProperty("--c", color);
    el.innerHTML = `<svg viewBox="0 0 200 172" aria-hidden="true"><path class="track" d="${arc}"/><path class="val" d="${arc}" stroke-dasharray="${len}" stroke-dashoffset="${len}"/></svg><div><b></b><small>Mbps</small></div><p>${name}</p><small>of ${max} Mbps</small>`;
    return (v) => { el.querySelector(".val").style.strokeDashoffset = len * (1 - Math.min(1, v / max)); NX.count(el.querySelector("b"), v, (n) => NX.fmt.n(n, 1)); };
  }
  function hbars(el, items, fmt, color) {
    const top = Math.max(...items.map((i) => i.value), 0);
    el.innerHTML = items.length ? `<ul class="hbars">${items.map((i) => `<li><span data-tip="${esc(i.name)}: ${fmt(i.value)}">${esc(i.name)}</span><div class="bar"><i style="width:${(i.value / top) * 100}%${color ? `;--c:${color}` : ""}"></i></div><b>${fmt(i.value)}</b></li>`).join("")}</ul>` : '<div class="empty"><b>No usage recorded</b><p>Devices with traffic appear here.</p></div>';
  }
  function split(el, items, fmt) {
    const total = NX.sum(items.map((i) => i.value)) || 1;
    el.innerHTML = `<div class="split" aria-hidden="true">${items.filter((i) => i.value).map((i) => `<i style="flex:${i.value};--c:${i.color}" data-tip="${i.name}: ${fmt(i.value)}"></i>`).join("")}</div><ul class="split-key">${items.map((i) => `<li><i style="--c:${i.color}"></i>${i.name}<b>${fmt(i.value)}</b><small>${Math.round((i.value / total) * 100)}%</small></li>`).join("")}</ul>`;
  }
  Object.assign(NX, { chart, duo, gb, mbps, DL, UL, gauge, hbars, split });
})(window.NX);
