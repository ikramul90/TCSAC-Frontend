/* =========================================================
   Institute website – shared script (plain script, no build)
   - Site settings + Firebase config (edit SITE below)
   - Mobile menu, live notices, enquiry forms, gallery
   ========================================================= */
(function () {
  "use strict";

  /* ============ 1. EDIT ME ============ */
  var SITE = {
    name: "Demo School and College",
    tagline: "Nurturing minds, building futures",
    address: "Demo Institute address",
    phone: "+880 1XXX-XXXXXX",
    email: "info@example.com",
    hours: "Sunday – Thursday, 8:00 AM – 4:00 PM",
    principal: "Principal Name",
    firebase: {
      apiKey: "AIzaSyCYUV0TNQij6Rp3sfN7_C4vTj6MMMfoSzY",
      authDomain: "tcsac-1.firebaseapp.com",
      projectId: "tcsac-1",
      storageBucket: "tcsac-1.firebasestorage.app",
      messagingSenderId: "491075503217",
      appId: "1:491075503217:web:2ddfe3b36911ea96ee07d0",
      measurementId: "G-CK3F21QX4S"
    }
  };
  /* The values above are defaults. Name, tagline, address, phone and email
     can also be changed live from Admin > Site Info (stored in Firestore: site/info). */
  window.SITE = SITE;

  /* ============ 2. Firebase (loaded on demand) ============ */
  var CDN = "https://www.gstatic.com/firebasejs/10.14.1/";
  var fbPromise = null, authPromise = null, functionsPromise = null;

  window.getFirebase = function () {
    if (!fbPromise) {
      fbPromise = (async function () {
        var mods = await Promise.all([import(CDN + "firebase-app.js"), import(CDN + "firebase-firestore.js")]);
        var app = mods[0].initializeApp(SITE.firebase);
        return { app: app, fs: mods[1], db: mods[1].getFirestore(app) };
      })();
    }
    return fbPromise;
  };
  window.getAuthTools = function () {
    if (!authPromise) {
      authPromise = (async function () {
        var f = await window.getFirebase();
        var api = await import(CDN + "firebase-auth.js");
        return { api: api, auth: api.getAuth(f.app) };
      })();
    }
    return authPromise;
  };
  window.getFunctions = function () {
    if (!functionsPromise) {
      functionsPromise = (async function () {
        var f = await window.getFirebase();
        var api = await import(CDN + "firebase-functions.js");
        return { api: api, functions: api.getFunctions(f.app) };
      })();
    }
    return functionsPromise;
  };

  /* ============ 3. Helpers ============ */
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  window.escHtml = esc;
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return { day: "–", mon: "" };
    return { day: m[3], mon: MONTHS[+m[2] - 1] + " " + m[1] };
  }

  /* ============ 4. Site info (name, phone, …) ============ */
  function assignInfo(o) {
    ["name", "tagline", "address", "phone", "email", "hours", "principal"].forEach(function (k) {
      if (o && typeof o[k] === "string" && o[k].trim()) SITE[k] = o[k].trim();
    });
  }
  function applySite() {
    $all("[data-site]").forEach(function (el) {
      var v = SITE[el.getAttribute("data-site")];
      if (v) el.textContent = v;
    });
    $all("[data-site-tel]").forEach(function (el) { el.href = "tel:" + SITE.phone.replace(/[^\d+]/g, ""); });
    $all("[data-site-mail]").forEach(function (el) { el.href = "mailto:" + SITE.email; });
    var t = document.body.getAttribute("data-title");
    document.title = t ? t + " | " + SITE.name : SITE.name;
  }
  try { assignInfo(JSON.parse(localStorage.getItem("siteInfo") || "null")); } catch (e) {}

  window.SITE_READY = (async function () {
    applySite();
    try {
      var f = await window.getFirebase();
      var snap = await f.fs.getDoc(f.fs.doc(f.db, "site", "info"));
      if (snap.exists()) {
        var d = snap.data();
        assignInfo(d);
        try { localStorage.setItem("siteInfo", JSON.stringify(d)); } catch (e) {}
        applySite();
      }
    } catch (e) { console.warn("Site info not loaded:", e); }
  })();

  /* ============ 5. Mobile menu ============ */
  var toggle = document.querySelector(".nav-toggle"), links = document.querySelector(".nav-links");
  if (toggle && links) {
    function setMenu(open) {
      links.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    toggle.addEventListener("click", function () {
      setMenu(!links.classList.contains("open"));
    });
    $all("a", links).forEach(function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && links.classList.contains("open")) {
        setMenu(false);
        toggle.focus();
      }
    });
  }
  $all("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ============ 6. Live notices (Firestore: notices) ============ */
  function noticeHtml(n) {
    var f = fmtDate(n.date), cat = n.category || "General";
    return '<article class="notice" data-cat="' + esc(cat) + '">' +
      '<div class="notice-date"><b>' + esc(f.day) + '</b><span>' + esc(f.mon) + '</span></div>' +
      '<div class="notice-body"><div class="notice-meta"><span class="tag">' + esc(cat) + '</span>' +
      (n.pinned ? '<span class="tag tag-pin">Pinned</span>' : '') + '</div>' +
      '<h3>' + esc(n.title) + '</h3>' + (n.body ? '<p>' + esc(n.body) + '</p>' : '') + '</div></article>';
  }
  async function loadNotices(box) {
    var limit = parseInt(box.getAttribute("data-limit"), 10) || 0;
    try {
      var f = await window.getFirebase(), fs = f.fs;
      var snap = await fs.getDocs(fs.query(fs.collection(f.db, "notices"), fs.orderBy("date", "desc"), fs.limit(40)));
      var items = [];
      snap.forEach(function (d) { items.push(d.data()); });
      items.sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
      if (limit) items = items.slice(0, limit);
      box.innerHTML = items.length ? items.map(noticeHtml).join("") : '<p class="empty">No notices have been published yet.</p>';
    } catch (e) {
      console.error(e);
      box.innerHTML = '<p class="empty">Notices are unavailable right now. Please check back later.</p>';
    }
  }
  $all("[data-notices]").forEach(loadNotices);

  /* ============ 7. Filter chips (notices & gallery) ============ */
  $all("[data-filter-group]").forEach(function (group) {
    var targetSel = group.getAttribute("data-filter-group");
    var chips = $all(".chip", group);
    chips.forEach(function (c) {
      c.setAttribute("aria-pressed", c.classList.contains("active") ? "true" : "false");
    });
    group.addEventListener("click", function (e) {
      var chip = e.target.closest(".chip");
      if (!chip) return;
      chips.forEach(function (c) {
        var active = c === chip;
        c.classList.toggle("active", active);
        c.setAttribute("aria-pressed", active ? "true" : "false");
      });
      var val = chip.getAttribute("data-filter");
      $all(targetSel).forEach(function (item) {
        item.hidden = !(val === "all" || item.getAttribute("data-cat") === val);
      });
    });
  });

  /* ============ 8. Enquiry / contact forms (Firestore: enquiries) ============ */
  $all("[data-enquiry-form]").forEach(function (form) {
    var msg = form.querySelector(".form-msg"), btn = form.querySelector("button[type=submit]");
    function say(text, cls) { msg.textContent = text; msg.className = "form-msg " + (cls || ""); }
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      if (fd.get("website")) return; // honeypot
      var last = +localStorage.getItem("enqAt") || 0;
      if (Date.now() - last < 30000) { say("Please wait a few seconds before sending another message.", "err"); return; }
      var data = {
        type: form.getAttribute("data-enquiry-form"),
        name: String(fd.get("name") || "").trim(),
        phone: String(fd.get("phone") || "").trim(),
        email: String(fd.get("email") || "").trim(),
        class_interest: String(fd.get("class_interest") || "").trim(),
        message: String(fd.get("message") || "").trim()
      };
      if (!data.name || (!data.phone && !data.email)) { say("Please enter your name and a phone number or email.", "err"); return; }
      btn.disabled = true; say("Sending…");
      try {
        var f = await window.getFirebase(), fs = f.fs;
        data.status = "new";
        data.createdAt = fs.serverTimestamp();
        await fs.addDoc(fs.collection(f.db, "enquiries"), data);
        localStorage.setItem("enqAt", String(Date.now()));
        form.reset();
        say("Thank you! Your message has been sent. We will contact you soon.", "ok");
      } catch (err) {
        console.error(err);
        say("Sorry, we could not send your message. Please call us instead.", "err");
      } finally { btn.disabled = false; }
    });
  });

  /* ============ 9. Gallery lightbox ============ */
  var lb = document.querySelector(".lightbox");
  if (lb) {
    var lastFocused = null;
    lb.setAttribute("aria-modal", "true");
    lb.setAttribute("tabindex", "-1");

    function closeLightbox() {
      lb.classList.remove("open");
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }

    $all("[data-gallery] .photo-frame").forEach(function (fr) {
      fr.addEventListener("click", function () {
        var img = fr.querySelector("img");
        if (!img || !img.getAttribute("src") || img.style.display === "none") return;
        lastFocused = document.activeElement;
        lb.querySelector("img").src = img.src;
        lb.querySelector("p").textContent = img.alt || "";
        lb.classList.add("open");
        lb.focus();
      });
    });
    lb.addEventListener("click", closeLightbox);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && lb.classList.contains("open")) closeLightbox();
    });
  }
})();
