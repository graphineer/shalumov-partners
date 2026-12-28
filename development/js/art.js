/* Development: motion and markup for the artistic layer (css/art.css).
   Runs after main.js; everything here is decoration and may be missing
   without loss: the content and the navigation do not depend on it. */
(function () {
  "use strict";
  var doc = document.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  /* ---------- Roman numerals for the sections ---------- */
  var NUMS = { kanzlei: "I", rechtsgebiete: "II", anwaelte: "III", bewertungen: "IV", aktuelles: "V" };
  var numbered = [];
  Object.keys(NUMS).forEach(function (id) {
    var sec = document.getElementById(id);
    if (!sec) return;
    var n = document.createElement("span");
    n.className = "art-num";
    n.setAttribute("aria-hidden", "true");
    n.textContent = NUMS[id];
    sec.insertBefore(n, sec.firstChild);
    numbered.push({ sec: sec, el: n });
    var label = sec.querySelector(".label:not(.label-sm)");
    if (label) {
      var m = document.createElement("span");
      m.className = "label-num";
      m.setAttribute("aria-hidden", "true");
      m.textContent = NUMS[id];
      label.appendChild(m);
    }
  });

  /* ---------- The paragraph sign: drawn in the hero, again in Kontakt ---------- */
  var heroPara = $(".hero .art-para");
  var kontakt = document.getElementById("kontakt");
  var paras = [];
  if (heroPara) {
    paras.push(heroPara);
    if (kontakt) {
      var copy = heroPara.cloneNode(true);
      kontakt.insertBefore(copy, kontakt.firstChild);
      paras.push(copy);
    }
  }
  function draw(el) { el.classList.add("drawn"); }
  if (heroPara) {
    // After the opening curtain, if there is one.
    var startHero = function () { draw(heroPara); };
    if (doc.classList.contains("with-intro") && !doc.classList.contains("intro-done")) {
      var waited = 0;
      var poll = setInterval(function () {
        waited += 100;
        if (doc.classList.contains("intro-done") || !doc.classList.contains("with-intro") || waited > 3000) { clearInterval(poll); startHero(); }
      }, 100);
    } else setTimeout(startHero, 250);
  }
  // Desktops: the sign in Kontakt stands in the free space between the
  // address and the numbers, as large as that space allows.
  function placeKontaktPara() {
    var el = paras[1];
    if (!el) return;
    el.style.left = ""; el.style.height = "";
    if (window.innerWidth < 1024) return;
    var cols = $$("#kontakt .contact-col");
    if (cols.length < 2) return;
    var kr = kontakt.getBoundingClientRect();
    var leftEnd = 0;
    $$("p", cols[0]).forEach(function (n) {
      var rg = document.createRange(); rg.selectNodeContents(n);
      Array.prototype.forEach.call(rg.getClientRects(), function (r) { leftEnd = Math.max(leftEnd, r.right); });
    });
    $$("#kontakt .btn-cta").forEach(function (n) { leftEnd = Math.max(leftEnd, n.getBoundingClientRect().right); });
    var rightStart = cols[1].getBoundingClientRect().left;
    var gap = rightStart - leftEnd - 48;
    if (gap < 80) { el.style.height = "0"; return; }
    var h = Math.min(window.innerHeight * 0.48, gap * 1856 / 884);
    el.style.height = h.toFixed(0) + "px";
    el.style.left = ((leftEnd + rightStart) / 2 - kr.left - h * 884 / 1856 / 2).toFixed(0) + "px";
  }
  placeKontaktPara();
  window.addEventListener("resize", placeKontaktPara);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeKontaktPara);
  if (paras[1]) {
    if ("IntersectionObserver" in window) {
      var pio = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { draw(e.target); pio.unobserve(e.target); } });
      }, { threshold: 0.3 });
      pio.observe(paras[1]);
    } else draw(paras[1]);
  }

  /* ---------- Hero headline: the last word in gold ---------- */
  function markLast() {
    var t = $(".hero-title");
    if (!t) return;
    var words = $$(".hw", t);
    if (words.length > 1) words[words.length - 1].classList.add("hw-last");
  }
  markLast();
  // main.js splits the headline once its fonts are in; check again then.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(markLast, 50); });

  /* ---------- Laurel medals: lines of length 1, drawn by CSS ---------- */
  $$(".medal-art .m-stem, .medal-art .m-leaves").forEach(function (p) { p.setAttribute("pathLength", "1"); });

  /* ---------- A large quotation mark behind the reviews ---------- */
  var rvMain = $(".rv-main");
  if (rvMain) {
    var q = document.createElement("span");
    q.className = "art-quote";
    q.setAttribute("aria-hidden", "true");
    q.textContent = "\u201C";
    rvMain.insertBefore(q, rvMain.firstChild);
  }

  if (reduce) return;

  /* ---------- Drift against the scroll ---------- */
  var hero = $(".hero");
  var ticking = false;
  function drift() {
    ticking = false;
    var vh = window.innerHeight;
    numbered.forEach(function (o) {
      var r = o.sec.getBoundingClientRect();
      if (r.bottom < -vh || r.top > 2 * vh) return;
      var p = ((r.top + r.height / 2) - vh / 2) / vh;
      o.el.style.setProperty("--p", Math.max(-1.5, Math.min(1.5, p)).toFixed(3));
    });
    if (hero && heroPara) {
      var hr = hero.getBoundingClientRect();
      heroPara.style.setProperty("--hp", Math.max(0, Math.min(1, -hr.top / vh)).toFixed(3));
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  drift();

  /* ---------- Mouse: the light over the hero, the gold ring ---------- */
  if (!finePointer) return;
  var light = $(".hero-light");
  if (hero && light) {
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      light.classList.add("follow");
      light.style.transform = "translate3d(" + (e.clientX - r.left) + "px," + (e.clientY - r.top) + "px,0)";
    });
  }
  var ring = document.createElement("div");
  ring.className = "art-cursor";
  ring.setAttribute("aria-hidden", "true");
  document.body.appendChild(ring);
  var mx = -100, my = -100, rx = -100, ry = -100, running = false;
  function follow() {
    rx += (mx - rx) * 0.2; ry += (my - ry) * 0.2;
    ring.style.transform = "translate3d(" + rx.toFixed(1) + "px," + ry.toFixed(1) + "px,0)";
    if (Math.abs(mx - rx) > 0.3 || Math.abs(my - ry) > 0.3) requestAnimationFrame(follow);
    else running = false;
  }
  var HOT = "a, button, [role=button], summary, label, input, textarea, select";
  document.addEventListener("pointermove", function (e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    mx = e.clientX; my = e.clientY;
    ring.classList.add("on");
    ring.classList.toggle("big", !!(e.target.closest && e.target.closest(HOT)));
    if (!running) { running = true; requestAnimationFrame(follow); }
  }, { passive: true });
  document.addEventListener("pointerdown", function () { ring.classList.add("down"); });
  document.addEventListener("pointerup", function () { ring.classList.remove("down"); });
  document.documentElement.addEventListener("mouseleave", function () { ring.classList.remove("on"); });
})();
