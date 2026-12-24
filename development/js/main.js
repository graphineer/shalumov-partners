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

  /* ---------- One section per screen ---------- */
  // Upright phones and tablets move one section per swipe, and each section
  // is one frame (see the CSS); desktops scroll freely.
  // fitSections() sets one factor for the whole page (--fit on <html>): the
  // largest value up to 1 at which every framed section fits the small
  // viewport, i.e. the screen with the browser bar shown. One factor for all
  // sections keeps the sizes of the type in the same proportion everywhere.
  var snapMQ = window.matchMedia ? window.matchMedia("(max-width: 1023px) and (min-height: 500px)") : null;
  var frameMQ = window.matchMedia ? window.matchMedia("(max-width: 1023px) and (min-height: 500px)") : null;
  function snapping() { return doc.classList.contains("snap-page") && !!snapMQ && snapMQ.matches; }
  function framed() { return doc.classList.contains("snap-page") && !!frameMQ && frameMQ.matches; }
  // Fokus is fitted on its own afterwards: its statement is the only text of
  // that size on the page, and the Russian and Ukrainian texts are longer.
  var FIT_IDS = ["rechtsgebiete", "bewertungen", "aktuelles", "kontakt"], FIT_MIN = 0.8, LEAD_MIN = 0.72;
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
  function search(fits, lo, hi) {
    if (fits(hi)) return hi;
    if (fits(lo)) { for (var i = 0; i < 7; i++) { var mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } }
    fits(lo);
    return lo;
  }
  function fitSections() {
    var fokus = document.getElementById("kanzlei");
    doc.style.removeProperty("--fit");
    if (fokus) fokus.style.removeProperty("--fit-lead");
    if (!framed()) return;
    var h = screenHeight();
    // On phones and tablets the footer follows Kontakt below the screen, so
    // only the contact part has to fit there.
    var secs = FIT_IDS.map(function (id) {
      var sec = document.getElementById(id);
      return sec && id === "kontakt" && snapping() ? $(".contact", sec) || sec : sec;
    }).filter(Boolean);
    if (!secs.length) return;
    doc.classList.add("fit-measure");
    function fits(f) {
      doc.style.setProperty("--fit", f.toFixed(3));
      return secs.every(function (sec) { return sec.offsetHeight <= h + 1; });
    }
    var f = search(fits, FIT_MIN, 1);
    if (f === 1) doc.style.removeProperty("--fit");
    if (fokus) {
      var g = search(function (x) {
        fokus.style.setProperty("--fit-lead", x.toFixed(3));
        return fokus.offsetHeight <= h + 1;
      }, Math.min(LEAD_MIN, f), f);
      if (g === f) fokus.style.removeProperty("--fit-lead");
    }
    doc.classList.remove("fit-measure");
  }
  var onLayout = [];
  function layout() { fitSections(); onLayout.forEach(function (fn) { fn(); }); }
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

  /* ---------- Header colour and section marks ---------- */
  // Each section of the homepage says whether it is dark, light or a photo
  // (data-theme). The header takes the colour of the section under it, the
  // browser bar on phones follows (theme-color), and the marks at the right
  // edge show where the reader is.
  var themed = $$("main > section[data-theme]");
  var themeMeta = document.getElementById("theme-color");
  var ticks = null, tickLinks = [];
  var marked = themed.filter(function (s) { return s.id && s.id !== "top" && $(".label", s); });
  if (marked.length > 2) {
    ticks = document.createElement("nav");
    ticks.className = "ticks";
    // The main navigation already names every section; the marks only
    // repeat it for the eye and the mouse.
    ticks.setAttribute("aria-hidden", "true");
    marked.forEach(function (sec) {
      var a = document.createElement("a");
      a.href = "#" + sec.id;
      a.tabIndex = -1;
      a.title = $(".label", sec).textContent.trim();
      ticks.appendChild(a);
      tickLinks.push(a);
    });
    document.body.appendChild(ticks);
  }
  function themeOf(sec) {
    if (!sec) return "light";
    return (snapping() && sec.getAttribute("data-theme-snap")) || sec.getAttribute("data-theme") || "light";
  }
  // On desktops the sections lie on top of each other (see "Stage"): the
  // one drawn last, i.e. the later one, is the one seen.
  function sectionAt(y) {
    for (var i = themed.length - 1; i >= 0; i--) {
      var r = themed[i].getBoundingClientRect();
      if (r.top <= y && r.bottom > y) return themed[i];
    }
    return null;
  }
  var lastTheme = "";
  // The current section in the desktop navigation: the one seen in the
  // middle of the window. Sections without a link of their own (Bewertungen,
  // Aktuelles) keep the mark where it was.
  var navLinks = $$('.nav-list a[href^="#"]'), navMap = {};
  navLinks.forEach(function (a) { navMap[a.getAttribute("href").slice(1)] = a; });
  function markNav(sec) {
    var a = sec && navMap[sec.id];
    if (!a || a.hasAttribute("aria-current")) return;
    navLinks.forEach(function (x) { x.removeAttribute("aria-current"); });
    a.setAttribute("aria-current", "true");
  }
  function paint() {
    if (!themed.length) return;
    var hh = hdr ? hdr.offsetHeight : 0;
    // Desktops: the colour of the section just below the header, so it turns
    // dark red as soon as Fokus reaches it, and the last strip of the hero
    // photo never shows behind it as a black band.
    var under = sectionAt(snapping() ? hh / 2 : hh + 1), theme = themeOf(under);
    if (hdr) hdr.setAttribute("data-theme", theme);
    // The browser bar: beige, dark red, or the dark of the hero photo.
    var bar = theme === "light" ? "#F3EEE6" : under && under.id === "top" ? "#211915" : "#6E1F37";
    if (themeMeta && bar !== lastTheme) themeMeta.setAttribute("content", bar);
    lastTheme = bar;
    markNav(sectionAt(window.innerHeight * 0.475));
    if (!ticks) return;
    var mid = sectionAt(window.innerHeight / 2);
    ticks.setAttribute("data-theme", themeOf(mid));
    if (!mid || mid.id === "top") ticks.setAttribute("data-hidden", "");
    else ticks.removeAttribute("data-hidden");
    tickLinks.forEach(function (a) {
      if (mid && a.getAttribute("href") === "#" + mid.id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }
  var paintRaf = 0;
  function schedulePaint() { if (!paintRaf) paintRaf = requestAnimationFrame(function () { paintRaf = 0; paint(); }); }
  window.addEventListener("scroll", schedulePaint, { passive: true });
  window.addEventListener("resize", schedulePaint);
  onLayout.push(paint);
  paint();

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

  /* ---------- Rechtsgebiete: accordion on desktops, sheets elsewhere ---------- */
  // From 1024px each title opens its text directly below it (click or
  // Enter/Space); opening one closes the other, a second click closes it.
  // On phones and tablets a tap opens the text in a sheet.
  var areasBox = $("[data-areas]");
  if (areasBox) {
    var tabs = $$(".area-tab", areasBox);
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute("aria-controls")); });
    var rows = tabs.map(function (t) { return t.parentNode; });
    var areaSheet = document.getElementById("area-sheet");
    var areaSheetBody = areaSheet && $(".area-sheet-body", areaSheet);
    var wideMQ = window.matchMedia("(min-width: 1024px)");
    var openArea = -1, wasWide = null, settleTimer = 0;
    function setArea(i) {
      openArea = i;
      tabs.forEach(function (t, j) { t.setAttribute("aria-expanded", j === i ? "true" : "false"); });
      rows.forEach(function (r, j) { r.classList.toggle("is-open", j === i); });
    }
    // The opened text is brought fully on screen while it opens: the page
    // moves up just enough for its lower edge (the lower titles of the list
    // open into view), but never so far that the title goes under the
    // header. A check after the movement corrects any rest.
    function fitOpen(i, prev) {
      var hh = hdr ? hdr.offsetHeight : 0, vh = window.innerHeight, gap = 24;
      var tab = tabs[i].getBoundingClientRect();
      // A text open above this one closes at the same time.
      var shift = prev > -1 && prev < i && panels[prev] ? panels[prev].getBoundingClientRect().height : 0;
      var top = tab.top - shift;
      var inner = panels[i] && panels[i].firstElementChild;
      var bottom = top + tab.height + (inner ? inner.scrollHeight : 0);
      var dy = 0;
      if (bottom > vh - gap) dy = Math.min(bottom - (vh - gap), top - hh - gap);
      if (top + Math.min(dy, 0) < hh + gap) dy = Math.min(dy, top - hh - gap);
      if (Math.abs(dy) > 2) window.scrollBy({ top: dy, behavior: reduceMotion ? "auto" : "smooth" });
    }
    function keepInView(i, prev) {
      fitOpen(i, prev);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(function () { if (openArea === i) fitOpen(i, -1); }, reduceMotion ? 0 : 560);
    }
    function areaMode() {
      var wide = wideMQ.matches;
      if (wide === wasWide) return;
      wasWide = wide;
      areasBox.classList.toggle("is-accordion", wide);
      if (wide) {
        tabs.forEach(function (t) { t.removeAttribute("aria-haspopup"); });
        setArea(openArea);
      } else {
        tabs.forEach(function (t) { t.removeAttribute("aria-expanded"); t.setAttribute("aria-haspopup", "dialog"); });
        rows.forEach(function (r) { r.classList.remove("is-open"); });
      }
    }
    function openAreaSheet(i) {
      if (!areaSheet || !areaSheetBody || typeof areaSheet.showModal !== "function" || !panels[i]) return;
      var copy = panels[i].cloneNode(true);
      copy.removeAttribute("id");
      copy.removeAttribute("aria-labelledby");
      var t = $(".area-title", copy);
      if (t) t.id = "area-sheet-t";
      areaSheetBody.innerHTML = "";
      areaSheetBody.appendChild(copy);
      lastOpener = tabs[i];
      areaSheet.showModal();
      doc.classList.add("modal-open");
      var inner = $(".sheet-in", areaSheet);
      if (inner) inner.scrollTop = 0;
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        if (!wideMQ.matches) { openAreaSheet(i); return; }
        var closing = openArea === i, prev = openArea;
        setArea(closing ? -1 : i);
        if (!closing) keepInView(i, prev);
      });
      tab.addEventListener("keydown", function (e) {
        var step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        tabs[(i + step + tabs.length) % tabs.length].focus();
      });
    });
    onLayout.push(areaMode);
    areaMode();
  }

  /* ---------- Fokus: the statement lights up word by word ---------- */
  $$(".lede[data-words]").forEach(function (lede) {
    if (reduceMotion) return;
    var words = [];
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 1) { split(n); return; }
        if (n.nodeType !== 3 || !n.nodeValue.trim()) return;
        var frag = document.createDocumentFragment();
        n.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var w = document.createElement("span");
          w.className = "w";
          w.textContent = part;
          frag.appendChild(w);
          words.push(w);
        });
        n.parentNode.replaceChild(frag, n);
      });
    })(lede);
    if (!words.length) return;
    lede.classList.add("has-words");
    var lit = -1;
    function light(n) {
      if (n === lit) return;
      lit = n;
      words.forEach(function (w, i) { w.classList.toggle("on", i < n); });
    }
    // Phones (one section per screen): the words light up one after another
    // once the section is on screen. Larger screens: they follow the scroll.
    // Desktops: from the top of the statement at the bottom edge of the
    // window to its end at 85%, so all words are lit once the section has
    // come up under the header. Landscape phones: from 80% to 70%.
    function onScrollWords() {
      if (snapping()) return;
      var r = lede.getBoundingClientRect(), vh = window.innerHeight;
      // (On desktops all are lit at the latest when the section reaches the
      // header, where it stops while the next one comes over it.)
      var hh = hdr ? hdr.offsetHeight : 0;
      var p = window.innerWidth >= 1024 ? (vh - r.top) / Math.max(1, Math.min(vh * 0.15 + r.height, vh - hh)) : (vh * 0.8 - r.top) / (vh * 0.1 + r.height);
      light(Math.round(Math.max(0, Math.min(1, p)) * words.length));
    }
    var wordsRaf = 0;
    window.addEventListener("scroll", function () {
      if (!wordsRaf) wordsRaf = requestAnimationFrame(function () { wordsRaf = 0; onScrollWords(); });
    }, { passive: true });
    if ("IntersectionObserver" in window) {
      var step = Math.min(55, 1500 / words.length);
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting || !snapping()) return;
          words.forEach(function (w, i) { w.style.transitionDelay = Math.round(250 + i * step) + "ms"; });
          light(words.length);
          setTimeout(function () { words.forEach(function (w) { w.style.transitionDelay = ""; }); }, 250 + words.length * step + 700);
        });
      }, { threshold: 0.35 }).observe(lede);
    }
    onLayout.push(function () { if (snapping()) { if (lit > 0) light(words.length); } else onScrollWords(); });
    onScrollWords();
  });


  /* ---------- Stage: the motion of the homepage ---------- */
  // Everything here is decoration: without it (reduced motion, old
  // browsers) the page reads the same. See the "Stage" part of the CSS.
  var stageOn = doc.classList.contains("snap-page") && !reduceMotion;
  if (stageOn) doc.classList.add("stage");

  // Opening curtain (decided in the <head>): ends by itself, or at once on
  // a click, tap, key or wheel. Ended early, the hero starts right away.
  var intro = $(".intro");
  if (intro && doc.classList.contains("with-intro")) {
    var introTimer = setTimeout(function () { doc.classList.add("intro-done"); }, 2700);
    intro.addEventListener("animationend", function (e) {
      if (e.target === intro) { clearTimeout(introTimer); doc.classList.add("intro-done"); }
    });
    var skipIntro = function () {
      if (doc.classList.contains("intro-done")) return;
      clearTimeout(introTimer);
      doc.classList.add("intro-done");
      doc.classList.remove("with-intro");
    };
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach(function (ev) {
      window.addEventListener(ev, skipIntro, { passive: true, once: true });
    });
  }

  var hero = document.getElementById("top");
  var heroMedia = hero && $(".hero-media", hero);
  var heroText = hero && $(".hero-text", hero);
  var heroImg = hero && $(".hero-img", hero);
  var heroTitle = hero && $(".hero-title", hero);

  // The headline rises word by word: each word in a mask of its own.
  if (stageOn && heroTitle) {
    var wi = 0;
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 1) { split(n); return; }
        if (n.nodeType !== 3 || !n.nodeValue.trim()) return;
        var frag = document.createDocumentFragment();
        n.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var outer = document.createElement("span"), inner = document.createElement("span");
          outer.className = "hw";
          inner.textContent = part;
          inner.style.setProperty("--i", wi++);
          outer.appendChild(inner);
          frag.appendChild(outer);
        });
        n.parentNode.replaceChild(frag, n);
      });
    })(heroTitle);
    heroTitle.classList.add("split");
  }

  // Desktops with a mouse: a light follows the pointer over the photo, and
  // the photo moves a little against it. It trails the pointer softly.
  if (stageOn && heroMedia && heroImg) {
    var fineMQ = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)");
    var light = document.createElement("div");
    light.className = "hero-light";
    light.setAttribute("aria-hidden", "true");
    heroImg.parentNode.insertBefore(light, heroImg.nextSibling);
    var rest = { x: 0.64, y: 0.34 }, aim = { x: rest.x, y: rest.y }, at = { x: rest.x, y: rest.y }, lightRaf = 0;
    var lightStep = function () {
      lightRaf = 0;
      at.x += (aim.x - at.x) * 0.08;
      at.y += (aim.y - at.y) * 0.08;
      light.style.setProperty("--lx", at.x.toFixed(4));
      light.style.setProperty("--ly", at.y.toFixed(4));
      heroImg.style.translate = ((0.5 - at.x) * 30).toFixed(2) + "px " + ((0.5 - at.y) * 18).toFixed(2) + "px";
      if (Math.abs(aim.x - at.x) + Math.abs(aim.y - at.y) > 0.0006) lightRaf = requestAnimationFrame(lightStep);
    };
    var aimAt = function (x, y) { aim.x = x; aim.y = y; if (!lightRaf) lightRaf = requestAnimationFrame(lightStep); };
    hero.addEventListener("pointermove", function (e) {
      if (!fineMQ.matches || e.pointerType !== "mouse") return;
      var r = hero.getBoundingClientRect();
      aimAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
    hero.addEventListener("pointerleave", function () { aimAt(rest.x, rest.y); });
    fineMQ.addEventListener("change", function (e) { if (!e.matches) heroImg.style.translate = ""; });
  }

  // Fokus on desktops: the languages as a moving band (see the CSS). Two
  // copies side by side, so it runs on without a gap.
  var band = null, bandIn = null, bandW = 0;
  var langsBox = $("#kanzlei .langs"), langNames = langsBox && $$(".lang-names li", langsBox);
  if (stageOn && langNames && langNames.length) {
    band = document.createElement("div");
    band.className = "lang-band";
    band.setAttribute("aria-hidden", "true");
    bandIn = document.createElement("div");
    bandIn.className = "lang-band-in";
    var pageLang = (doc.getAttribute("lang") || "").toLowerCase();
    for (var copy = 0; copy < 2; copy++) {
      langNames.forEach(function (li) {
        var name = document.createElement("span");
        var full = $(".ln-full", li);
        name.textContent = (full || li).textContent.trim();
        if ((li.getAttribute("lang") || "").toLowerCase() === pageLang) name.className = "cur";
        bandIn.appendChild(name);
        bandIn.appendChild(document.createElement("i"));
      });
    }
    band.appendChild(bandIn);
    var langsLabel = $(".label-sm", langsBox);
    langsBox.insertBefore(band, langsLabel ? langsLabel.nextSibling : langsBox.firstChild);
    langsBox.classList.add("has-band");
  }
  function moveBand() {
    if (!bandIn || !band.offsetParent) return;
    if (!bandW) bandW = bandIn.scrollWidth / 2;
    var x = bandW ? (window.scrollY * 0.45) % bandW : 0;
    bandIn.style.transform = "translate3d(" + (-x).toFixed(1) + "px,0,0)";
  }

  // Scenes. Desktops: every section stays in place once its end is on
  // screen (sticky, "top" set here from its height) and the next slides
  // over it. Phones held upright: the page moves one frame per swipe as
  // before. In both, the scene being left darkens, and the hero dives: the
  // photo grows, the headline goes up and fades, the hero turns dark red.
  var stackMQ = window.matchMedia("(min-width: 1024px)");
  var portraitMQ = window.matchMedia("(max-width: 719px) and (min-height: 500px)");
  var sections = $$("main > section");
  var frames = [], veils = [], allVeils = [];
  function stacking() { return stageOn && stackMQ.matches; }
  function veilOf(el) {
    if (!el.__veil) {
      var v = document.createElement("div");
      v.className = "veil" + (el === hero ? " veil-red" : el.getAttribute("data-theme") === "light" ? " veil-light" : "");
      v.setAttribute("aria-hidden", "true");
      el.appendChild(v);
      el.__veil = v;
      allVeils.push(v);
    }
    return el.__veil;
  }
  // Where each section stops: once its end is on screen (top 0 for one
  // shorter than the window). Only where at least a window's height of the
  // page follows it, so at the end of the page nothing half covered is left.
  function placeStops() {
    var on = stacking(), vh = window.innerHeight, rest = 0;
    for (var i = sections.length - 1; i >= 0; i--) {
      var h = sections[i].offsetHeight;
      sections[i].style.top = on ? (rest >= vh ? Math.min(0, vh - h) + "px" : "auto") : "";
      rest += h;
    }
  }
  function setStage() {
    if (!stageOn) return;
    var on = stacking();
    doc.classList.toggle("stack", on);
    placeStops();
    frames = [];
    if (on || snapping()) {
      sections.forEach(function (s) {
        if (s.id === "anwaelte" && !on && portraitMQ.matches) $$(".person", s).forEach(function (p) { frames.push(p); });
        else frames.push(s);
      });
    }
    allVeils.forEach(function (v) { v.style.opacity = "0"; });
    bandW = 0;
    veils = frames.slice(0, -1).map(veilOf);
    stageFrame();
  }
  function stageFrame() {
    stageRaf = 0;
    if (!stageOn) return;
    var vh = window.innerHeight, on = stacking();
    moveBand();
    if (hero && heroMedia && heroText) {
      var p = Math.max(0, Math.min(1, window.scrollY / Math.max(1, hero.offsetHeight)));
      heroMedia.style.transform = p ? "translate3d(0," + (on ? 0 : p * 32).toFixed(2) + "%,0) scale(" + (1 + p * 0.16).toFixed(4) + ")" : "";
      heroText.style.transform = p ? "translate3d(0," + (-p * (on ? 16 : 8)).toFixed(2) + "vh,0)" : "";
      heroText.style.opacity = p ? Math.max(0, 1 - p * 1.5).toFixed(3) : "";
    }
    for (var i = 0; i < veils.length; i++) {
      var r = frames[i].getBoundingClientRect(), seen = Math.max(1, Math.min(vh, r.height));
      // Desktops: how much of it the next scene covers. Phones: how far it
      // has moved out of the screen.
      var v = on ? (r.bottom - frames[i + 1].getBoundingClientRect().top) / seen : -r.top / seen;
      v = Math.max(0, Math.min(1, v));
      var o = Math.pow(v, 0.8) * (frames[i] === hero ? 0.9 : veils[i].classList.contains("veil-light") ? 0.42 : 0.6);
      veils[i].style.opacity = o > 0.004 ? o.toFixed(3) : "0";
    }
  }
  var stageRaf = 0;
  if (stageOn) {
    window.addEventListener("scroll", function () { if (!stageRaf) stageRaf = requestAnimationFrame(stageFrame); }, { passive: true });
    onLayout.push(setStage);
    // A section that changes its height (a practice area opening) stops at
    // a new place.
    if ("ResizeObserver" in window) {
      var roRaf = 0;
      var ro = new ResizeObserver(function () {
        if (roRaf || !stacking()) return;
        roRaf = requestAnimationFrame(function () {
          roRaf = 0;
          placeStops();
          stageFrame();
        });
      });
      sections.forEach(function (s) { ro.observe(s); });
    }
    setStage();
    // Portraits and the lettering in the footer come in once on screen.
    if ("IntersectionObserver" in window) {
      var once = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); once.unobserve(en.target); } });
      }, { threshold: 0.3 });
      $$(".person, .ftr-mark").forEach(function (el) { once.observe(el); });
    } else {
      $$(".person, .ftr-mark").forEach(function (el) { el.classList.add("in"); });
    }
  }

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
