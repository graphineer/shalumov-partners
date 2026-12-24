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
  var grounds = {};
  function groundOf(sec) {
    var key = sec ? sec.id : "";
    if (!grounds[key]) {
      var m = sec && getComputedStyle(sec).backgroundColor.match(/[\d.]+/g);
      grounds[key] = m && (m.length < 4 || +m[3] > 0) ? m.slice(0, 3).map(Number) : [243, 238, 230];
    }
    return grounds[key];
  }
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
    // The ground of the section: paper, dark red or espresso; the header is
    // tinted with it, the browser bar on phones takes it.
    var ground = theme === "clear" ? [33, 25, 21] : groundOf(under);
    if (hdr) {
      hdr.setAttribute("data-theme", theme);
      if (under && under.id === "top") hdr.setAttribute("data-top", ""); else hdr.removeAttribute("data-top");
      hdr.style.setProperty("--hdr-bg", "rgba(" + ground.join(",") + "," + (theme === "light" ? 0.9 : 0.92) + ")");
    }
    var bar = "#" + ground.map(function (c) { return (c < 16 ? "0" : "") + c.toString(16); }).join("").toUpperCase();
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
    // Desktops: from the top of the statement at 92% of the window to its
    // end at 75% (at the latest when its top reaches the header).
    // Landscape phones: from 80% to 70%.
    function onScrollWords() {
      if (snapping()) return;
      var r = lede.getBoundingClientRect(), vh = window.innerHeight;
      var hh = hdr ? hdr.offsetHeight : 0;
      var p = window.innerWidth >= 1024 ? (vh * 0.92 - r.top) / Math.max(1, Math.min(vh * 0.17 + r.height, vh * 0.92 - hh)) : (vh * 0.8 - r.top) / (vh * 0.1 + r.height);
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
  // browsers) the page reads the same. "stage" is set in the <head>.
  var stageOn = doc.classList.contains("stage");

  // Opening curtain (decided in the <head>): ends by itself, or at once on
  // a click, tap, key or wheel. Ended early, the hero starts right away.
  var intro = $(".intro"), colStart = 0;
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
      colStart = Math.min(colStart, performance.now() + 150);
      colKick();
    };
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach(function (ev) {
      window.addEventListener(ev, skipIntro, { passive: true, once: true });
    });
  }

  var hero = document.getElementById("top");
  var heroFrame = hero && $(".hero-frame", hero);
  var heroText = hero && $(".hero-text", hero);
  var heroImg = hero && $(".hero-img", hero);
  var heroTitle = hero && $(".hero-title", hero);
  var colWrap = hero && $(".colonnade", hero);
  var colSlot = hero && $(".col-slot", hero);

  // The headline: a long word (Ukrainian, Macedonian) must not run over the
  // edge of a narrow screen; the headline shrinks until every word fits.
  function fitHero() {
    if (!heroTitle) return;
    heroTitle.style.removeProperty("--fit-hero");
    var box = heroTitle.clientWidth, lo = 0.6, hi = 1;
    function fits(f) { heroTitle.style.setProperty("--fit-hero", f.toFixed(3)); return heroTitle.scrollWidth <= box + 1; }
    if (fits(1)) { heroTitle.style.removeProperty("--fit-hero"); return; }
    for (var i = 0; i < 7; i++) { var mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
    fits(lo);
  }
  onLayout.push(fitHero);
  fitHero();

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
    fitHero();
  }

  // Colonnade. The photo lies under the whole frame of the hero; a clip
  // path cuts it into columns standing on the lower edge, below the beam
  // (the gold line at the top of .col-slot): four on phones, five on
  // tablets, six on desktops. They rise one after another once the
  // curtain lifts. On desktops the hero is taller than the window and its
  // frame stays in place: while the page moves through it, the columns
  // widen until the photo fills the window, the headline goes up and
  // fades, and the header turns light over the photo.
  var colGeo = null, colRaf = 0, pinP = 0, riseDur = 1150, riseStep = 95;
  var pinMQ = window.matchMedia("(min-width: 1024px)");
  function pinning() { return stageOn && pinMQ.matches; }
  function colMeasure() {
    if (!heroFrame || !colSlot) return;
    var f = heroFrame.getBoundingClientRect(), sl = colSlot.getBoundingClientRect(), W = f.width;
    var n = W >= 1024 ? 6 : W >= 720 ? 5 : 4;
    colGeo = {
      W: W, H: heroFrame.offsetHeight, n: n,
      g: W >= 1024 ? Math.max(12, Math.round(W * 0.009)) : W >= 720 ? 12 : 8,
      top: sl.top - f.top + (W >= 1024 ? Math.max(14, W * 0.01) : 10),
      left: sl.left - f.left, right: sl.right - f.left
    };
  }
  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }
  function riseOf(i, now) {
    if (!stageOn) return 1;
    return easeOut(Math.max(0, Math.min(1, (now - colStart - i * riseStep) / riseDur)));
  }
  function colPaint() {
    colRaf = 0;
    if (!colGeo || !colWrap) return;
    var G = colGeo, now = performance.now(), p = pinP;
    var L = G.left * (1 - p), R = G.right + (G.W - G.right) * p, T = G.top * (1 - p), g = G.g * (1 - p);
    var w = (R - L - (G.n - 1) * g) / G.n, d = "", rising = false;
    for (var i = 0; i < G.n; i++) {
      var r = riseOf(i, now);
      if (r < 1) rising = true;
      if (r <= 0) continue;
      var x0 = L + i * (w + g), y0 = G.H - (G.H - T) * r;
      d += "M" + x0.toFixed(1) + " " + y0.toFixed(1) + "H" + (x0 + w).toFixed(1) + "V" + (G.H + 1) + "H" + x0.toFixed(1) + "Z";
    }
    colWrap.style.clipPath = p > 0.985 && !rising ? "none" : d ? "path('" + d + "')" : "inset(100% 0 0 0)";
    // The photo is centred in the columns, and comes to its place in the
    // whole frame as they close.
    if (heroImg) heroImg.style.translate = "0 " + ((G.top / 2) * (1 - p)).toFixed(1) + "px";
    colWrap.style.setProperty("--col-dark", p > 0.5 ? ((p - 0.5) * 2).toFixed(3) : "0");
    if (colSlot) colSlot.style.opacity = p ? Math.max(0, 1 - p * 4).toFixed(3) : "";
    if (heroText) {
      heroText.style.translate = p ? "0 " + (-p * 14).toFixed(2) + "vh" : "";
      heroText.style.opacity = p ? Math.max(0, 1 - p * 1.9).toFixed(3) : "";
    }
    var th = p > 0.62 ? "clear" : "light";
    if (hero.getAttribute("data-theme") !== th) { hero.setAttribute("data-theme", th); paint(); }
    if (rising) colRaf = requestAnimationFrame(colPaint);
  }
  function colKick() { if (!colRaf) colRaf = requestAnimationFrame(colPaint); }
  function colScroll() {
    var p = 0;
    if (pinning() && hero) {
      var span = hero.offsetHeight - window.innerHeight;
      p = span > 0 ? Math.max(0, Math.min(1, window.scrollY / span)) : 0;
    }
    if (p !== pinP) { pinP = p; colKick(); }
  }
  if (colWrap && heroFrame) {
    colWrap.classList.add("col-live");
    colStart = performance.now() + (doc.classList.contains("with-intro") ? 1650 : 250);
    colMeasure();
    colScroll();
    colPaint();
    onLayout.push(function () { colMeasure(); colScroll(); colKick(); });
    window.addEventListener("scroll", colScroll, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { colMeasure(); colKick(); });
  }

  // Portraits and the lettering in the footer come in once on screen.
  if (stageOn) {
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
