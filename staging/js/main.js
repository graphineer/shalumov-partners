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

  /* ---------- Rails: dots follow the sideways swipe ---------- */
  $$("[data-rail]").forEach(function (rail) {
    var items = Array.prototype.slice.call(rail.children).filter(function (el) { return el.nodeType === 1; });
    var dotsHost = rail.parentNode.querySelector("[data-rail-dots]");
    if (!dotsHost || items.length < 2) return;
    var dots = items.map(function () { var s = document.createElement("span"); dotsHost.appendChild(s); return s; });
    var current = -1;
    function update() {
      var left = rail.getBoundingClientRect().left;
      var best = 0, bestDist = Infinity;
      items.forEach(function (it, i) {
        var d = Math.abs(it.getBoundingClientRect().left - left - parseFloat(getComputedStyle(rail).paddingLeft || 0));
        if (d < bestDist) { bestDist = d; best = i; }
      });
      // At the very end of the rail the last item may not reach the start edge.
      if (rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4) best = items.length - 1;
      if (best === current) return;
      current = best;
      dots.forEach(function (d, i) { d.classList.toggle("on", i === best); });
    }
    var raf = 0;
    rail.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); }); }, { passive: true });
    window.addEventListener("resize", update);
    update();
  });

  /* ---------- Service texts: shortened on phones, opened in place ---------- */
  var areas = $$(".area");
  function markClamped() {
    areas.forEach(function (a) {
      var p = $("p", a);
      if (!p || a.classList.contains("is-open")) return;
      a.classList.toggle("is-clamped", p.scrollHeight > p.clientHeight + 2);
    });
  }
  areas.forEach(function (a) {
    var btn = $(".area-more", a), p = $("p", a);
    if (!btn || !p) return;
    btn.addEventListener("click", function () {
      a.classList.add("is-open");
      btn.setAttribute("aria-expanded", "true");
      p.setAttribute("tabindex", "-1");
      try { p.focus({ preventScroll: true }); } catch (e) { p.focus(); }
    });
  });
  if (areas.length) {
    var clampTimer = 0;
    window.addEventListener("resize", function () { clearTimeout(clampTimer); clampTimer = setTimeout(markClamped, 150); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(markClamped);
    markClamped();
  }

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
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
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

  /* ---------- anwalt.de: official widget, loaded only near the section ---------- */
  $$("[data-anwalt-widget]").forEach(function (host) {
    var src = host.getAttribute("data-anwalt-widget");
    if (!src) return;
    function load() {
      if (host.getAttribute("data-loaded")) return;
      host.setAttribute("data-loaded", "1");
      var s = document.createElement("script");
      s.src = src; s.async = true;
      document.body.appendChild(s);
      // Copy the average and count the widget prints into the summary line.
      var tries = 0;
      var timer = setInterval(function () {
        tries++;
        var m = (host.textContent || "").replace(/\s+/g, " ").match(/(\d[.,]\d{1,2})\s*(?:\/\s*5|von 5)?[^\d]{0,40}?(\d+)\s*Bewertung/i);
        if (m) {
          var pf = host.closest(".platform");
          var score = pf && $("[data-score]", pf), count = pf && $("[data-count]", pf);
          if (score) score.textContent = m[1].replace(".", ",");
          if (count) count.textContent = count.getAttribute("data-count").replace("{n}", m[2]);
          if (pf) pf.classList.add("has-score");
          clearInterval(timer);
        } else if (tries > 40) { clearInterval(timer); }
      }, 250);
    }
    if ("IntersectionObserver" in window) {
      var wio = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { load(); wio.disconnect(); } }, { rootMargin: "400px 0px" });
      wio.observe(host);
    } else { load(); }
  });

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
