/* =========================================================================
   Shalumov & Partner — site behaviour (no dependencies).
   Everything readable is already in the HTML (baked per language by
   scripts/generate.js); this file only adds interaction.
   ========================================================================= */
(function () {
  "use strict";

  var doc = document.documentElement;
  var hdr = document.getElementById("hdr");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- Header: a hairline once the page has moved ---------- */
  function onScroll() {
    if (hdr) hdr.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");
  function setMenu(open) {
    if (!burger || !nav) return;
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    nav.classList.toggle("is-open", open);
    hdr.classList.toggle("menu-open", open);
    doc.classList.toggle("modal-open", open);
  }
  if (burger && nav) {
    burger.addEventListener("click", function () { setMenu(burger.getAttribute("aria-expanded") !== "true"); });
    $$("a", nav).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    window.matchMedia("(min-width: 1024px)").addEventListener("change", function (e) { if (e.matches) setMenu(false); });
  }

  /* ---------- Language menu ---------- */
  var lang = document.getElementById("lang");
  var langBtn = document.getElementById("lang-btn");
  function setLang(open) {
    if (!lang) return;
    lang.classList.toggle("is-open", open);
    langBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (lang && langBtn) {
    langBtn.addEventListener("click", function (e) { e.stopPropagation(); setLang(!lang.classList.contains("is-open")); });
    document.addEventListener("click", function (e) { if (!lang.contains(e.target)) setLang(false); });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    setLang(false);
    if (burger && burger.getAttribute("aria-expanded") === "true") { setMenu(false); burger.focus(); }
  });

  /* ---------- Rails: one item per screen on phones; dots and arrows ---------- */
  $$("[data-rail]").forEach(function (rail) {
    var items = Array.prototype.slice.call(rail.children).filter(function (el) { return el.nodeType === 1; });
    var nav = rail.parentNode.querySelector("[data-rail-nav]");
    if (!nav) return;
    if (items.length < 2) { nav.hidden = true; return; }
    var dotsHost = $("[data-rail-dots]", nav), prev = $("[data-rail-prev]", nav), next = $("[data-rail-next]", nav);
    var dots = items.map(function () { var s = document.createElement("span"); if (dotsHost) dotsHost.appendChild(s); return s; });
    var current = 0;
    function atStart() { return rail.scrollLeft <= 4; }
    function atEnd() { return rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4; }
    function update() {
      var left = rail.getBoundingClientRect().left + parseFloat(getComputedStyle(rail).paddingLeft || 0);
      var best = 0, bestDist = Infinity;
      items.forEach(function (it, i) {
        var d = Math.abs(it.getBoundingClientRect().left - left);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      current = best;
      // Mark every item that is fully on screen (one on phones, two on tablets).
      var box = rail.getBoundingClientRect();
      var shown = items.map(function (it) { var r = it.getBoundingClientRect(); return r.left >= box.left - 2 && r.right <= box.right + 2; });
      if (shown.indexOf(true) < 0) shown = items.map(function (it, i) { return i === best; });
      dots.forEach(function (d, i) { d.classList.toggle("on", shown[i]); });
      if (prev) prev.disabled = atStart();
      if (next) next.disabled = atEnd();
    }
    function go(step) {
      var target = items[Math.max(0, Math.min(items.length - 1, current + step))];
      rail.scrollTo({ left: target.offsetLeft - items[0].offsetLeft, behavior: reduceMotion ? "auto" : "smooth" });
    }
    if (prev) prev.addEventListener("click", function () { go(-1); });
    if (next) next.addEventListener("click", function () { go(1); });
    var raf = 0;
    rail.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); }); }, { passive: true });
    window.addEventListener("resize", update);
    update();
  });

  /* ---------- Phones: one section per screen ---------- */
  // Upright phones and tablets show one section per screen (see the CSS).
  // fitSections() gives each section the largest type that still fits one
  // screen, between the bounds below; then the service texts are cut to the
  // lines that fit, and "Mehr erfahren" opens the rest in place.
  var snapMQ = window.matchMedia ? window.matchMedia("(max-width: 1023px) and (min-height: 500px)") : null;
  // [smallest, largest]; a third value "whole" means: grow beyond 1 only
  // while every service text still shows in full.
  var FIT = { kanzlei: [0.82, 1.22], rechtsgebiete: [0.86, 1.16, "whole"], anwaelte: [0.86, 1], bewertungen: [0.82, 1.2], aktuelles: [0.8, 1.2] };
  var probe = null;
  function screenHeight() {
    if (!probe) {
      probe = document.createElement("div");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:absolute;top:0;left:0;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
      document.body.appendChild(probe);
    }
    return probe.offsetHeight;
  }
  function fitSections() {
    var on = doc.classList.contains("snap-page") && snapMQ && snapMQ.matches, h = on ? screenHeight() : 0;
    Object.keys(FIT).forEach(function (id) {
      var sec = document.getElementById(id);
      if (!sec) return;
      sec.style.removeProperty("--fit");
      if (!on || $(".is-open", sec)) return;
      var lo = FIT[id][0], hi = FIT[id][1], whole = FIT[id][2] === "whole";
      if (whole) areas.forEach(function (a) { var p = $("p", a); if (p) p.style.removeProperty("-webkit-line-clamp"); });
      function fits(f) {
        sec.style.setProperty("--fit", f.toFixed(3));
        if (sec.offsetHeight > h + 1) return false;
        return !whole || f <= 1 || !$$(".area p", sec).some(function (p) { return p.scrollHeight > p.clientHeight + 2; });
      }
      if (fits(hi) || !fits(lo)) return;
      for (var i = 0; i < 7; i++) { var mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
      fits(lo);
    });
  }
  var areas = $$(".area");
  function clampAreas() {
    var framed = snapMQ && snapMQ.matches;
    areas.forEach(function (a) {
      var p = $("p", a);
      if (!p || a.classList.contains("is-open")) return;
      p.style.removeProperty("-webkit-line-clamp");
      a.classList.remove("is-clamped");
      if (p.scrollHeight <= p.clientHeight + 2) return;
      a.classList.add("is-clamped");
      if (framed) {
        var lh = parseFloat(window.getComputedStyle(p).lineHeight) || 26;
        p.style.setProperty("-webkit-line-clamp", String(Math.max(4, Math.floor((p.clientHeight + 2) / lh))));
      }
    });
  }
  function layout() { fitSections(); clampAreas(); }
  areas.forEach(function (a) {
    var btn = $(".area-more", a), p = $("p", a);
    if (!btn || !p) return;
    btn.addEventListener("click", function () {
      a.classList.add("is-open");
      p.style.removeProperty("-webkit-line-clamp");
      if (a.parentNode) a.parentNode.classList.add("has-open");
      btn.setAttribute("aria-expanded", "true");
      p.setAttribute("tabindex", "-1");
      try { p.focus({ preventScroll: true }); } catch (e) { p.focus(); }
    });
  });
  // Only a change of width or of the small viewport height re-runs the
  // layout; the browser bars appearing and hiding while scrolling do not.
  var lastW = window.innerWidth, lastH = 0, layoutTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(layoutTimer);
    layoutTimer = setTimeout(function () {
      var w = window.innerWidth, h = probe ? probe.offsetHeight : 0;
      if (w === lastW && h === lastH) return;
      lastW = w; lastH = h;
      layout();
    }, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  layout();
  lastH = probe ? probe.offsetHeight : 0;

  /* ---------- Profile sheets (native <dialog>) ---------- */
  var lastOpener = null;
  function closeSheet(dlg) {
    if (!dlg || !dlg.open) return;
    dlg.close();
  }
  $$("[data-open]").forEach(function (btn) {
    var dlg = document.getElementById(btn.getAttribute("data-open"));
    if (!dlg || typeof dlg.showModal !== "function") return;
    btn.addEventListener("click", function () {
      lastOpener = btn;
      dlg.showModal();
      doc.classList.add("modal-open");
      var inner = $(".sheet-in", dlg);
      if (inner) inner.scrollTop = 0;
    });
  });
  $$("dialog.sheet").forEach(function (dlg) {
    dlg.addEventListener("close", function () {
      doc.classList.remove("modal-open");
      if (lastOpener) { try { lastOpener.focus({ preventScroll: true }); } catch (e) { lastOpener.focus(); } }
    });
    // A tap outside the sheet (on the dimmed area) closes it.
    dlg.addEventListener("click", function (e) { if (e.target === dlg) closeSheet(dlg); });
    $$("[data-close]", dlg).forEach(function (b) { b.addEventListener("click", function () { closeSheet(dlg); }); });
  });

  /* ---------- Impressum: links open the disclosure first ---------- */
  var impressum = document.getElementById("impressum");
  function openImpressum(targetId) {
    if (!impressum) return;
    impressum.open = true;
    var target = document.getElementById(targetId) || impressum;
    setTimeout(function () { target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }); }, 60);
  }
  $$("[data-impressum]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (!impressum) return;
      e.preventDefault();
      openImpressum((a.getAttribute("href") || "#impressum").replace(/^.*#/, ""));
    });
  });
  if (impressum && /^#impressum/.test(location.hash)) openImpressum(location.hash.slice(1));

  /* ---------- Reveal on scroll ---------- */
  var rv = $$(".rv");
  if (!("IntersectionObserver" in window) || reduceMotion) {
    rv.forEach(function (el) { el.classList.add("in"); });
  } else {
    // Stagger the elements of one section slightly.
    $$("section, main").forEach(function (sec) {
      $$(".rv", sec).forEach(function (el, i) { if (!el.style.transitionDelay) el.style.transitionDelay = Math.min(i, 4) * 90 + "ms"; });
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    // On the one-screen sections of phones, links sit at the bottom edge,
    // so there the whole screen counts.
    }, { rootMargin: doc.classList.contains("snap-page") && snapMQ && snapMQ.matches ? "0px" : "0px 0px -8% 0px", threshold: 0.12 });
    rv.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Current section in the desktop navigation ---------- */
  var navLinks = $$('.nav-list a[href^="#"]');
  if (navLinks.length && "IntersectionObserver" in window) {
    var map = {};
    navLinks.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = map[en.target.id];
        if (!a) return;
        if (en.isIntersecting) { navLinks.forEach(function (x) { x.removeAttribute("aria-current"); }); a.setAttribute("aria-current", "true"); }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- Aktuelles listing: category filter ---------- */
  var filters = $(".filters");
  if (filters) {
    var items = $$("[data-category]", $(".news-list"));
    var empty = $(".news-empty");
    $$("button", filters).forEach(function (b) {
      b.addEventListener("click", function () {
        var cat = b.getAttribute("data-filter");
        $$("button", filters).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        var shown = 0;
        items.forEach(function (it) {
          var ok = cat === "all" || it.getAttribute("data-category") === cat;
          it.hidden = !ok; if (ok) shown++;
        });
        if (empty) empty.hidden = shown > 0;
      });
    });
  }

  /* ---------- Year ---------- */
  $$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
})();
