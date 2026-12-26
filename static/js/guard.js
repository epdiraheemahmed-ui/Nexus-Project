/* Runs in <head>, before first paint: applies theme and motion, and keeps
   signed-out visitors on the login page. Demo gate only, not real security. */
(function () {
  "use strict";
  var root = document.documentElement;
  function read(area, key) {
    try { return JSON.parse(window[area].getItem(key)); } catch (e) { return null; }
  }
  var prefs = read("localStorage", "nexus.prefs") || {};
  root.dataset.theme = prefs.theme === "light" ? "light" : "dark";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.dataset.motion = (prefs.motion === undefined ? !reduced : prefs.motion) ? "on" : "off";
  if (prefs.sidebar === "mini") root.dataset.side = "mini";
  if (!root.hasAttribute("data-protected")) return;
  if (!read("sessionStorage", "nexus.session") && !read("localStorage", "nexus.session")) {
    window.location.replace("index.html");
    return;
  }
  if (!read("sessionStorage", "nexus.booted")) {
    root.dataset.boot = "";
    try { sessionStorage.setItem("nexus.booted", "true"); } catch (e) { /* storage blocked */ }
  }
})();
