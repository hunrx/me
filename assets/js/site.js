/* ==========================================================================
   site.js — 导航、时钟、字符解码、页面切换、列表渲染
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function protectImages() {
    function isImageTarget(target) {
      return target && target.closest && target.closest("img");
    }
    document.addEventListener("contextmenu", function (e) {
      if (isImageTarget(e.target)) e.preventDefault();
    }, true);
    document.addEventListener("dragstart", function (e) {
      if (isImageTarget(e.target)) e.preventDefault();
    }, true);
    $$("img").forEach(function (img) { img.draggable = false; });
  }
  protectImages();

  function cfg(key, fallback) {
    return typeof SITE !== "undefined" && SITE[key] ? SITE[key] : fallback;
  }
  function pad2(n) { return n < 10 ? "0" + n : "" + n; }

  /* ------------------------------ 主题 ------------------------------ */
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("theme", t); } catch (e) {}
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", t === "light" ? "#faf9f6" : "#0a0a0a");
  }
  function initTheme() {
    var stored = null;
    try { stored = localStorage.getItem("theme"); } catch (e) {}
    if (!stored) stored = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    applyTheme(stored);
  }
  initTheme();

  /* ------------------------------ 图标 ------------------------------ */
  var I = {
    home: '<path d="M3.6 10.3 12 3.7l8.4 6.6V20a.9.9 0 0 1-.9.9h-4.8v-6.2H9.3v6.2H4.5a.9.9 0 0 1-.9-.9z"/>',
    photos: '<path d="M3.1 8.7A2.6 2.6 0 0 1 5.7 6.1h1.4l1.2-2h7.4l1.2 2h1.4a2.6 2.6 0 0 1 2.6 2.6v8.6a2.6 2.6 0 0 1-2.6 2.6H5.7a2.6 2.6 0 0 1-2.6-2.6z"/><circle cx="12" cy="13" r="3.5"/>',
    blog: '<path d="M4.2 5.6A1.6 1.6 0 0 1 5.8 4H13l4.2 4.2v10.2a1.6 1.6 0 0 1-1.6 1.6H5.8a1.6 1.6 0 0 1-1.6-1.6z"/><path d="M13 4v4.2h4.2"/><path d="M8 13h7.2M8 16.6h5"/>',
    work: '<path d="m12 3.2 8.4 4.5-8.4 4.5-8.4-4.5z"/><path d="m4 12.2 8 4.3 8-4.3"/><path d="m4 16.7 8 4.3 8-4.3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.1M12 19.3v2.1M4.3 4.3l1.5 1.5M18.2 18.2l1.5 1.5M2.6 12h2.1M19.3 12h2.1M4.3 19.7l1.5-1.5M18.2 5.8l1.5-1.5"/>',
    moon: '<path d="M20.2 14.4A8.3 8.3 0 0 1 9.6 3.8a8.4 8.4 0 1 0 10.6 10.6z"/>',
    mail: '<rect x="3" y="5.6" width="18" height="12.8" rx="2.2"/><path d="m4.4 7.4 7.6 5 7.6-5"/>',
    whatsapp: '<path d="M20.4 11.7a8.4 8.4 0 0 1-12.6 7.4L3.6 20.4l1.3-4.2A8.4 8.4 0 1 1 20.4 11.7Z"/><path d="M9.3 7.8c-.2-.5-.4-.5-.6-.5h-.6c-.2 0-.6 0-.9.4-.3.4-1.1 1.1-1.1 2.7s1.2 3.2 1.3 3.4c.2.2 2.2 3.6 5.6 4.8 2.8 1 3.3.8 3.9.8.6-.1 1.8-.8 2.1-1.5.3-.7.3-1.3.2-1.5-.1-.1-.3-.2-.6-.4l-2.1-1c-.3-.1-.5-.1-.7.1l-.9 1.2c-.2.2-.4.2-.6.1-.3-.1-1.2-.5-2.2-1.4-.8-.7-1.3-1.6-1.5-1.9-.2-.3 0-.4.1-.6l.5-.6c.1-.2.2-.4.2-.5 0-.2 0-.3-.1-.5l-.9-2.1Z"/>',
    wechat: '<path d="M9.2 4.4C5.6 4.4 2.7 6.7 2.7 9.6c0 1.7 1 3.2 2.5 4.2l-.6 2 2.2-1.1c.6.1 1.1.2 1.7.2 3.6 0 6.5-2.4 6.5-5.3S12.8 4.4 9.2 4.4Z"/><path d="M16.7 9.6c-2.7 0-4.9 1.8-4.9 4s2.2 4 4.9 4c.6 0 1.2-.1 1.7-.3l1.8.9-.5-1.6c1.1-.7 1.8-1.8 1.8-3 0-2.2-2.2-4-4.8-4Z"/><circle cx="6.7" cy="8.3" r=".85" fill="currentColor" stroke="none"/><circle cx="11" cy="8.3" r=".85" fill="currentColor" stroke="none"/><circle cx="14.7" cy="12.2" r=".75" fill="currentColor" stroke="none"/><circle cx="18.3" cy="12.2" r=".75" fill="currentColor" stroke="none"/>'
  };

  function svg(key) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[key] + "</svg>";
  }

  /* ------------------------------ 导航 dock ------------------------------ */
  var NAV = [
    { href: "index.html", key: "home", label: "首页" },
    { href: "photography.html", key: "photos", label: "摄影" },
    { href: "blog.html", key: "blog", label: "博客" },
    { href: "work.html", key: "work", label: "项目" }
  ];

  function currentKey() {
    var f = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    if (f === "" || f === "index.html") return "home";
    if (f.indexOf("photo") === 0) return "photos";
    if (f.indexOf("post") === 0 || f.indexOf("blog") === 0) return "blog";
    if (f.indexOf("work") === 0) return "work";
    return "";
  }

  /* 把红线精确放到当前页标签首字下面。
     线只通过 transform 缩放与移动，不触发排版。
     从上一页过来时，线会从上一个标签滑到当前标签。 */
  function positionInk() {
    var host = $("#nav");
    if (!host) return;
    var ink = $(".dock-ink", host);
    if (!ink) return;
    var items = $$(".dock-item", host);
    var cur = -1;
    items.forEach(function (el, i) {
      if (el.getAttribute("aria-current") === "page") cur = i;
    });
    if (cur < 0) { ink.style.opacity = "0"; return; }

    var hr = host.getBoundingClientRect();
    function tf(i, wasSelected) {
      var label = items[i].querySelector(".dock-label");
      var r = label ? label.getBoundingClientRect() : items[i].getBoundingClientRect();
      if (label && label.firstChild && label.firstChild.nodeType === 3 && label.firstChild.nodeValue.length) {
        var range = document.createRange();
        range.setStart(label.firstChild, 0);
        range.setEnd(label.firstChild, 1);
        r = range.getBoundingClientRect();
      }
      var x = r.left - hr.left - host.clientLeft;
      var labelScale = items[i].getAttribute("aria-current") === "page" || wasSelected ? 1.05 : 1;
      var firstCharWidth = (parseFloat(getComputedStyle(items[i]).fontSize) || 13) * labelScale;
      return "translate3d(" + x.toFixed(2) + "px,0,0) scaleX(" +
        firstCharWidth.toFixed(2) + ")";
    }

    var prev = -1;
    try { prev = parseInt(sessionStorage.getItem("dock.at"), 10); } catch (e) {}
    if (prev >= 0 && prev !== cur && items[prev]) {
      // 先无过渡地落到上一页的位置，再放开过渡滑过来
      ink.style.transition = "none";
      ink.style.transform = tf(prev, true);
      void ink.offsetWidth;
      ink.style.transition = "";
      requestAnimationFrame(function () {
        ink.style.transform = tf(cur);
        host.classList.add("ink-ready");
      });
    } else {
      ink.style.transform = tf(cur);
      host.classList.add("ink-ready");
    }
    try { sessionStorage.setItem("dock.at", String(cur)); } catch (e) {}
  }

  function buildNav() {
    var host = $("#nav");
    if (!host) return;
    var cur = currentKey();
    var counts = {
      photos: typeof SERIES !== "undefined" ? SERIES.length : 0,
      blog: typeof POSTS !== "undefined" ? POSTS.length : 0,
      work: typeof PROJECTS !== "undefined" ? PROJECTS.length : 0
    };
    var html = '<span class="dock-ink" aria-hidden="true"></span>';
    NAV.forEach(function (n) {
      var num = counts[n.key] ? '<span class="n">' + pad2(counts[n.key]) + "</span>" : "";
      html += '<a class="dock-item" href="' + n.href + '"' +
        ' aria-label="' + n.label + (counts[n.key] ? " " + counts[n.key] : "") + '">' +
        '<span class="dock-label">' + n.label + "</span>" + num + "</a>";
    });
    html += '<span class="dock-sep" aria-hidden="true"></span>';
    html += '<button class="dock-theme" type="button" aria-label="切换明暗">' +
      '<span class="sun">' + svg("sun") + "</span>" +
      '<span class="moon">' + svg("moon") + "</span></button>";
    host.className = "nav";
    host.setAttribute("aria-label", "主导航");
    host.innerHTML = html;
    var currentItem = null;
    $$(".dock-item", host).forEach(function (item, i) {
      if (NAV[i].key === cur) currentItem = item;
    });

    if (!$(".bottom-fade")) {
      var bf = document.createElement("div");
      bf.className = "bottom-fade";
      bf.setAttribute("aria-hidden", "true");
      document.body.appendChild(bf);
    }

    buildConnect();

    $(".dock-theme", host).addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      applyTheme(next);
    });

    function activateCurrent() {
      if (currentItem) currentItem.setAttribute("aria-current", "page");
      positionInk();
    }
    requestAnimationFrame(activateCurrent);
    var rt = 0;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(positionInk, 120);
    }, { passive: true });
    // 字体晚到会改变标签宽度，加载完再量一次
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { requestAnimationFrame(positionInk); });
    }
  }

  /* ------------------------ CONNECT / 社交按钮 ------------------------ */
  function buildConnect() {
    // HTML 里可能残留上次渲染的节点，先清掉再重建，保证事件一定绑上
    $$(".site-brand, .connect, .social").forEach(function (el) { el.remove(); });

    var email = cfg("email", "hunr@me.com");

    var brand = document.createElement("div");
    brand.className = "site-brand";
    brand.setAttribute("aria-label", "漫行不知年 · YEARS UNMARKED");
    brand.innerHTML = '<span class="site-brand-zh" lang="zh-CN">漫行不知年</span>' +
      '<span class="site-brand-en" lang="en">YEARS UNMARKED</span>';
    document.body.appendChild(brand);

    function alignBrandLines() {
      var zh = $(".site-brand-zh", brand);
      var en = $(".site-brand-en", brand);
      if (!zh || !en) return;
      var width = zh.getBoundingClientRect().width;
      var englishWidth = en.getBoundingClientRect().width;
      if (!width || !englishWidth) return;
      brand.style.width = width.toFixed(2) + "px";
      en.style.transform = "scaleX(" + (width / englishWidth).toFixed(4) + ")";
    }
    requestAnimationFrame(alignBrandLines);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(alignBrandLines);
    window.addEventListener("resize", alignBrandLines, { passive: true });

    var btn = document.createElement("button");
    btn.className = "connect";
    btn.type = "button";
    btn.textContent = "CONNECT";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", "social");
    document.body.appendChild(btn);

    var box = document.createElement("div");
    box.className = "social";
    box.id = "social";
    box.innerHTML =
      '<span class="social-btn social-btn--passive" role="img" aria-label="WeChat">' +
        svg("wechat") + '<span class="social-name">WeChat</span>' +
      "</span>" +
      '<span class="social-btn social-btn--passive" role="img" aria-label="WhatsApp">' +
        svg("whatsapp") + '<span class="social-name">WhatsApp</span>' +
      "</span>" +
      '<a class="social-btn" href="mailto:' + email + '" aria-label="Email">' +
        svg("mail") + '<span class="social-name">Email</span>' +
      "</a>";
    document.body.appendChild(box);

    var isOpen = false;
    function setOpen(v) {
      isOpen = v;
      box.classList.toggle("open", isOpen);
      btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      setOpen(!isOpen);
    });

    document.addEventListener("click", function (e) {
      if (!isOpen) return;
      if (box.contains(e.target) || btn.contains(e.target)) return;
      setOpen(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen) setOpen(false);
    });

  }

  /* ------------------------------ 时钟 ------------------------------ */
  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function clockParts() {
    var tz = cfg("timezone", null);
    var now = new Date();
    var local = { d: pad(now.getDate()), h: pad(now.getHours()) };
    if (!tz) return local;
    try {
      var fmt = new Intl.DateTimeFormat("zh-CN", {
        timeZone: tz, day: "2-digit", hour: "2-digit", hourCycle: "h23"
      });
      var p = fmt.formatToParts(now);
      var o = {};
      p.forEach(function (x) { o[x.type] = x.value; });
      return { d: o.day || local.d, h: o.hour || local.h };
    } catch (e) {
      return local;
    }
  }

  function initClock() {
    var el = $("#clock");
    if (!el) return;
    // 页面顶部只显示日期与小时；下一次变化最早也在一分钟后。
    function tick() {
      if (document.hidden) return;
      var t = clockParts();
      var value = t.d + "日" + t.h + "时";
      if (el.textContent !== value) el.textContent = value;
    }
    tick();
    setInterval(tick, 60000);
  }
  initClock();

  /* --------------------------- 字符解码动画 --------------------------- */
  var LAT = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/*+-";
  var HAN = "山川海雾光影子夜雪风";

  function scramble(el, text, delay) {
    if (!el) return;
    if (reduced) { el.textContent = text; return; }
    var chars = Array.from(text);
    var start = performance.now() + (delay || 0);
    var per = 34;
    function frame(now) {
      if (now < start) { requestAnimationFrame(frame); return; }
      var out = "";
      var done = 0;
      for (var i = 0; i < chars.length; i++) {
        var ch = chars[i];
        if (ch === " " || ch === "·" || ch === "—") { out += ch; done++; continue; }
        var resolveAt = start + i * per;
        if (now >= resolveAt) { out += ch; done++; }
        else if (now >= resolveAt - 240) {
          var pool = /[\u4e00-\u9fa5]/.test(ch) ? HAN : LAT;
          out += pool.charAt(Math.floor(Math.random() * pool.length));
        } else out += ch === " " ? " " : "\u00a0";
      }
      el.textContent = out;
      if (done < chars.length) requestAnimationFrame(frame);
      else el.textContent = text;
    }
    requestAnimationFrame(frame);
  }

  function initMeta() {
    var loc = $("#loc");
    if (!loc) return;
    scramble(loc, cfg("city", "深圳"), 700);
  }
  initMeta();

  /* --------------------------- 页面切换过渡 --------------------------- */
  // 方块背景（nebula.js）接手了离场：往后的页面向左走，往回的向右走。
  // 它没有加载时，保持原来的整体淡出。
  function initTransitions() {
    var nebula = window.Nebula && window.Nebula.leave ? window.Nebula : null;

    // 悬停 / 按下链接时就预取目标页，离场动画放完的瞬间新页面已经就绪
    var prefetched = {};
    function prefetch(a) {
      if (!a || !a.getAttribute) return;
      var href = a.getAttribute("href");
      if (!href || prefetched[href]) return;
      if (a.target === "_blank" || a.hasAttribute("download")) return;
      if (href.charAt(0) === "#" || href.indexOf("mailto:") === 0) return;
      if (a.origin !== location.origin) return;
      prefetched[href] = true;
      var l = document.createElement("link");
      l.rel = "prefetch";
      l.href = href;
      document.head.appendChild(l);
    }
    document.addEventListener("pointerover", function (e) {
      prefetch(e.target.closest ? e.target.closest("a") : null);
    }, { passive: true });
    document.addEventListener("pointerdown", function (e) {
      prefetch(e.target.closest ? e.target.closest("a") : null);
    }, { passive: true });
    document.addEventListener("focusin", function (e) {
      prefetch(e.target.closest ? e.target.closest("a") : null);
    });
    document.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var a = e.target.closest ? e.target.closest("a") : null;
      if (!a) return;
      var href = a.getAttribute("href");
      if (!href || a.target === "_blank" || a.hasAttribute("download")) return;
      if (href.charAt(0) === "#" || href.indexOf("mailto:") === 0) return;
      if (a.origin !== location.origin) return;
      if (reduced) return;
      e.preventDefault();
      var wait = 280;
      if (nebula) wait = nebula.leave(nebula.direction(a.href));
      document.body.classList.add("is-leaving");
      setTimeout(function () { location.href = a.href; }, wait);
    });

    window.addEventListener("pageshow", function () {
      document.body.classList.remove("is-leaving");
    });
  }
  initTransitions();

  /* --------------------------- 滚动入场 --------------------------- */
  var io = null;
  var sweepTimer = 0;

  /* 刷新后恢复滚动位置、或直接从中段进来时，已经越过视口的元素
     IntersectionObserver 不会再报，它们会一直停在 opacity:0，
     页面上就留下一大片空白。这里补一次扫描把它们放出来。 */
  function sweepReveal() {
    $$(".row:not(.in), .fade-up:not(.in), .gal-item:not(.in)").forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("in");
    });
  }

  function observeReveal() {
    if (!("IntersectionObserver" in window)) {
      $$(".row, .fade-up, .gal-item").forEach(function (el) { el.classList.add("in"); });
      return;
    }
    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    }
    $$(".row:not(.in), .fade-up:not(.in), .gal-item:not(.in)").forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i, 8) * 55 + "ms";
      io.observe(el);
    });
    clearTimeout(sweepTimer);
    sweepTimer = setTimeout(sweepReveal, 480);
  }

  /* --------------------------- 折叠面板 --------------------------- */
  function bindRow(row) {
    var head = $(".row-head", row);
    if (!head || row.hasAttribute("data-linked")) return;
    head.addEventListener("click", function () {
      var open = row.classList.contains("open");
      var siblings = $$(".row.open", row.parentNode);
      siblings.forEach(function (r) {
        if (r !== row) {
          r.classList.remove("open");
          var h = $(".row-head", r);
          if (h) h.setAttribute("aria-expanded", "false");
        }
      });
      row.classList.toggle("open", !open);
      head.setAttribute("aria-expanded", open ? "false" : "true");
    });
  }

  /* --------------------------- 摄影列表 --------------------------- */
  /* 摄影页：三列竖向瀑布流（左中右三列按中线水平居中） */
  var GAL_RATIOS = [
    "3 / 4", "1 / 1", "2 / 3", "4 / 5", "5 / 6",
    "3 / 4", "4 / 5", "2 / 3", "1 / 1", "5 / 6",
    "2 / 3", "3 / 4", "5 / 6", "4 / 5", "1 / 1"
  ];

  function galCols() {
    var w = window.innerWidth;
    return w <= 620 ? 1 : w <= 980 ? 2 : 3;
  }

  function initGalleryViewer(host) {
    var viewer = document.createElement("div");
    viewer.className = "photo-viewer";
    viewer.hidden = true;
    viewer.setAttribute("aria-hidden", "true");
    viewer.innerHTML =
      '<div class="photo-viewer__backdrop"></div>' +
      '<figure class="photo-viewer__dialog" role="dialog" aria-modal="true" aria-label="照片大图">' +
        '<button class="photo-viewer__close" type="button" aria-label="关闭大图">×</button>' +
        '<img class="photo-viewer__image" alt="" draggable="false">' +
        '<figcaption class="photo-viewer__caption"></figcaption>' +
      '</figure>';
    document.body.appendChild(viewer);

    var image = $(".photo-viewer__image", viewer);
    var caption = $(".photo-viewer__caption", viewer);
    var closeButton = $(".photo-viewer__close", viewer);
    var lastFocus = null;
    var closeTimer = 0;

    function close() {
      if (viewer.hidden) return;
      clearTimeout(closeTimer);
      viewer.classList.remove("is-open");
      viewer.setAttribute("aria-hidden", "true");
      document.documentElement.classList.remove("photo-viewer-open");
      closeTimer = setTimeout(function () {
        viewer.hidden = true;
        image.removeAttribute("src");
      }, reduced ? 0 : 220);
      if (lastFocus && lastFocus.isConnected) lastFocus.focus();
    }

    function open(trigger) {
      var thumb = $("img", trigger);
      if (!thumb) return;
      clearTimeout(closeTimer);
      lastFocus = trigger;
      image.src = thumb.currentSrc || thumb.src;
      image.alt = thumb.alt;
      caption.textContent = trigger.getAttribute("data-photo-caption") || thumb.alt;
      viewer.hidden = false;
      viewer.setAttribute("aria-hidden", "false");
      document.documentElement.classList.add("photo-viewer-open");
      window.requestAnimationFrame(function () { viewer.classList.add("is-open"); });
      closeButton.focus();
    }

    host.addEventListener("click", function (e) {
      var trigger = e.target.closest ? e.target.closest(".photo-open") : null;
      if (!trigger || !host.contains(trigger)) return;
      e.preventDefault();
      open(trigger);
    });
    viewer.addEventListener("click", function (e) {
      if (e.target === viewer || e.target.classList.contains("photo-viewer__backdrop") ||
          (e.target.closest && e.target.closest(".photo-viewer__close"))) close();
    });
    viewer.addEventListener("keydown", function (e) {
      if (e.key === "Tab") {
        e.preventDefault();
        closeButton.focus();
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !viewer.hidden) {
        e.preventDefault();
        close();
      }
    });
  }

  function renderSeries() {
    var host = $("#series");
    if (!host || typeof SERIES === "undefined") return;
    initGalleryViewer(host);

    var items = [];
    SERIES.forEach(function (s) {
      var places = (s.place || "").split(" · ");
      (s.images || []).forEach(function (src, k) {
        items.push({ src: src, title: s.title, place: places[k] || places[0] || "", year: s.year, k: k });
      });
    });
    for (var i = items.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var item = items[i];
      items[i] = items[j];
      items[j] = item;
    }

    var cols = 0;

    function build() {
      var n = galCols();
      if (n === cols) return;
      cols = n;

      var buckets = [];
      for (var c = 0; c < n; c++) buckets.push([]);
      items.forEach(function (it, i) { buckets[i % n].push({ it: it, i: i }); });

      host.innerHTML = '<div class="gallery">' + buckets.map(function (b) {
        return '<div class="gal-col">' + b.map(function (o) {
          var it = o.it;
          var ratio = GAL_RATIOS[o.i % GAL_RATIOS.length];
          var label = it.place + " · " + it.year;
          return '<figure class="gal-item">' +
            '<button class="photo-open" type="button" aria-label="打开大图：' + label + '" data-photo-caption="' + label + '" style="aspect-ratio:' + ratio + '">' +
              '<img src="assets/img/' + it.src + '" alt="' + label + '" loading="lazy" decoding="async" draggable="false">' +
            "</button>" +
            '<figcaption class="gal-cap">' + label + "</figcaption>" +
          "</figure>";
        }).join("") + "</div>";
      }).join("") + "</div>";

      observeReveal();
    }

    build();

    var rt = 0;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(build, 180);
    }, { passive: true });
  }

  /* --------------------------- 博客列表 --------------------------- */
  function renderPosts() {
    var host = $("#posts");
    if (!host || typeof POSTS === "undefined") return;
    host.innerHTML = POSTS.map(function (p) {
      var d = p.date.split("-");
      return '<a class="row" data-linked href="post.html?s=' + p.slug + '">' +
        '<div class="row-head">' +
          '<span class="row-year">' + d[1] + "." + d[2] + "</span>" +
          '<span class="row-title">' + p.title + "</span>" +
          '<span class="row-meta">' + p.tag + " · " + p.read + "</span>" +
        "</div></a>";
    }).join("");
    observeReveal();
  }

  /* --------------------------- 工作列表 --------------------------- */
  function renderProjects() {
    var host = $("#projects");
    if (!host || typeof PROJECTS === "undefined") return;
    host.innerHTML = PROJECTS.map(function (p) {
      var facts = (p.facts || []).map(function (f) { return "<span>" + f + "</span>"; }).join("");
      var link = p.link && p.link.href
        ? '<p><a class="tlink" href="' + p.link.href + '">' + p.link.label + "</a></p>"
        : '<p style="color:var(--dim)">' + (p.link ? p.link.label : "") + "</p>";
      return '<div class="row">' +
        '<button class="row-head" type="button" aria-expanded="false">' +
          '<span class="row-year">' + p.year + "</span>" +
          '<span class="row-title">' + p.title + "</span>" +
          '<span class="row-meta">' + p.role + "</span>" +
        "</button>" +
        '<div class="panel"><div class="panel-inner"><div class="panel-body">' +
          "<p>" + p.summary + "</p>" +
          "<p>" + p.detail + "</p>" +
          '<div class="facts">' + facts + "</div>" +
          link +
        "</div></div></div></div>";
    }).join("");
    $$(".row", host).forEach(bindRow);
    observeReveal();
  }

  /* --------------------------- 文章页 --------------------------- */
  function renderPost() {
    var host = $("#article");
    if (!host || typeof POSTS === "undefined") return;
    var slug = new URLSearchParams(location.search).get("s");
    var post = POSTS.filter(function (p) { return p.slug === slug; })[0] || POSTS[0];

    document.title = post.title + " — " + cfg("name", "");
    var md = $('meta[name="description"]');
    if (md) md.setAttribute("content", post.excerpt);

    $("#post-title").textContent = post.title;
    $("#post-meta").innerHTML =
      '<span>' + post.date.replace(/-/g, ".") + "</span>" +
      '<span class="dot">/</span><span>' + post.tag + "</span>" +
      '<span class="dot">/</span><span>' + post.read + "</span>";

    var body = $("#post-body");
    body.innerHTML = post.body.map(function (b, i) {
      var v = b.v;
      if (b.t === "h2") return '<h2 style="--i:' + i + '">' + v + "</h2>";
      if (b.t === "quote") return '<blockquote style="--i:' + i + '">' + v + "</blockquote>";
      if (b.t === "figure") return '<figure style="--i:' + i + '"><img src="assets/img/' + v + '" alt=""><figcaption>' + (b.cap || "") + "</figcaption></figure>";
      return '<p style="--i:' + i + '">' + v + "</p>";
    }).join("");

    var idx = POSTS.indexOf(post);
    var next = POSTS[(idx + 1) % POSTS.length];
    var prev = POSTS[(idx - 1 + POSTS.length) % POSTS.length];
    $("#post-nav").innerHTML =
      '<a href="post.html?s=' + prev.slug + '">上一页 · ' + prev.title + "</a>" +
      '<a href="post.html?s=' + next.slug + '">下一页 · ' + next.title + "</a>";
  }

  /* --------------------------- 中英文切换 --------------------------- */
  function initLang() {
    var lede = $("#lede");
    var btn = $(".lang-btn");
    if (!lede || !btn) return;

    var lang = "zh";
    try { lang = localStorage.getItem("lang") || "zh"; } catch (e) {}

    function apply(l) {
      $$("[data-zh]", lede).forEach(function (el) {
        var v = el.getAttribute(l === "en" ? "data-en" : "data-zh");
        if (!v) return;
        el.textContent = v;
        if (l !== "zh" || !el.classList.contains("line")) return;
        var pieces = v.match(/[^，。；？！]+[，。；？！]?/g) || [v];
        el.textContent = "";
        pieces.forEach(function (piece) {
          var part = document.createElement("span");
          part.className = "lede-phrase";
          part.textContent = piece;
          el.appendChild(part);
        });
      });
      document.documentElement.lang = l === "en" ? "en" : "zh-CN";
      btn.setAttribute("aria-label", l === "en" ? "切换为中文" : "Switch to English");
    }
    apply(lang);

    btn.addEventListener("click", function () {
      lang = lang === "zh" ? "en" : "zh";
      try { localStorage.setItem("lang", lang); } catch (e) {}
      lede.classList.add("switching");
      setTimeout(function () {
        apply(lang);
        lede.classList.remove("switching");
      }, 190);
    });
  }

  /* --------------------------- 自定义光标 --------------------------- */
  function initCursor() {
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    var dot = $(".cursor-dot");
    var glow = $(".glow");
    if (!fine || reduced || !dot) return;

    // 从方块中心向四边延伸的十字细线（随指针同步移动）
    $$(".cross").forEach(function (el) { el.remove(); });
    var hLine = document.createElement("div");
    var vLine = document.createElement("div");
    hLine.className = "cross cross-h";
    vLine.className = "cross cross-v";
    hLine.setAttribute("aria-hidden", "true");
    vLine.setAttribute("aria-hidden", "true");
    document.body.appendChild(hLine);
    document.body.appendChild(vLine);

    var mx = -80, my = -80, dx = -80, dy = -80, gx = -80, gy = -80, moved = false;
    var lastX = -999, lastY = -999, running = false;
    var cs = 1; // 当前缩放（悬到可点元素上放大）
    var root = document.documentElement;
    var pressTimer = 0;

    // 圆钮展开时，十字线不穿过它，避免看起来像文字下划线
    var social = $(".social");
    var socialBox = null;
    var blockedH = false, blockedV = false;

    function updateBox() {
      if (social && social.classList.contains("open")) {
        var r = social.getBoundingClientRect();
        socialBox = { t: r.top - 6, b: r.bottom + 6, l: r.left - 6, r: r.right + 6 };
      } else {
        socialBox = null;
      }
      kick();
    }

    function syncSocial() {
      updateBox();
      // 展开动画结束后再量一次，避免量到放大过程中的尺寸
      if (social && social.classList.contains("open")) setTimeout(updateBox, 560);
    }

    if (social) {
      if ("MutationObserver" in window) {
        new MutationObserver(syncSocial).observe(social, {
          attributes: true,
          attributeFilter: ["class"]
        });
      }
      social.addEventListener("transitionend", function (e) {
        if (e.propertyName === "transform") updateBox();
      });
    }

    function paint() {
      var vw = window.innerWidth;
      var vh = window.innerHeight;

      if (Math.abs(dx - lastX) > 0.05 || Math.abs(dy - lastY) > 0.05) {
        lastX = dx; lastY = dy;
        // 直接写 transform，不再走自定义属性（那会每帧触发一次样式重算）
        dot.style.transform =
          "translate3d(" + dx + "px," + dy + "px,0) translate(-50%,-50%) scale(" + cs + ")";
        // 元素中心始终对准指针，中间的缺口才会落在核心方块上
        hLine.style.transform = "translate3d(" + (dx - vw) + "px," + dy + "px,0)";
        vLine.style.transform = "translate3d(" + dx + "px," + (dy - vh) + "px,0)";
      }

      var bh = !!(socialBox && dy > socialBox.t && dy < socialBox.b);
      var bv = !!(socialBox && dx > socialBox.l && dx < socialBox.r);
      if (bh !== blockedH) {
        blockedH = bh;
        hLine.style.opacity = bh ? "0" : "";
      }
      if (bv !== blockedV) {
        blockedV = bv;
        vLine.style.opacity = bv ? "0" : "";
      }

      if (glow) glow.style.transform = "translate3d(" + gx + "px," + gy + "px,0)";
    }

    function tick() {
      dx += (mx - dx) * 0.5;
      dy += (my - dy) * 0.5;
      gx += (mx - gx) * 0.085;
      gy += (my - gy) * 0.085;

      var settled =
        Math.abs(mx - dx) < 0.4 && Math.abs(my - dy) < 0.4 &&
        Math.abs(mx - gx) < 0.4 && Math.abs(my - gy) < 0.4;
      if (settled) {
        dx = mx; dy = my; gx = mx; gy = my;
        paint();
        running = false; // 指针停下后休眠，不再占用每一帧
        return;
      }
      paint();
      requestAnimationFrame(tick);
    }

    function kick() {
      if (running) return;
      running = true;
      requestAnimationFrame(tick);
    }

    window.addEventListener("pointermove", function (e) {
      mx = e.clientX;
      my = e.clientY;
      if (!moved) {
        moved = true;
        dx = mx; dy = my; gx = mx; gy = my;
        root.classList.add("cursor-active");
      }
      kick();
    }, { passive: true });

    root.addEventListener("pointerleave", function () { root.classList.remove("cursor-active"); });
    root.addEventListener("pointerenter", function () { if (moved) root.classList.add("cursor-active"); });

    document.addEventListener("pointerover", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("a, button, .row-head") : null;
      var next = t ? 1.6 : 1;
      if (next === cs) return;
      cs = next;
      if (!running) paint(); // 指针没在动时也要立刻反映缩放
    }, { passive: true });

    // 按下：实心方块 → 空心方块
    document.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      dot.classList.add("is-press");
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function () { dot.classList.remove("is-press"); }, 900);
    });
    document.addEventListener("pointerup", function () {
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function () { dot.classList.remove("is-press"); }, 160);
    });

    document.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      for (var i = 0; i < 3; i++) {
        (function (i) {
          var r = document.createElement("span");
          r.className = "ripple";
          r.style.left = e.clientX + "px";
          r.style.top = e.clientY + "px";
          document.body.appendChild(r);
          var anim = r.animate([
            { transform: "scale(.04)", opacity: 1, borderWidth: "2px" },
            { transform: "scale(1)", opacity: 0, borderWidth: "1px" }
          ], {
            duration: 900,
            delay: i * 105,
            easing: "cubic-bezier(.16,1,.3,1)",
            fill: "both"
          });
          anim.onfinish = function () { r.remove(); };
        })(i);
      }
    });
  }

  /* --------------------------- 黑白流动带 --------------------------- */
  function initFlow() {
    $$(".flow-row").forEach(function (row) {
      var dur = row.getAttribute("data-speed");
      if (dur) row.style.setProperty("--dur", dur + "s");
      row.innerHTML += row.innerHTML; // 复制一份，保证 -50% 无缝
    });
  }

  /* --------------------------- 启动 --------------------------- */
  // 等 DOM 解析完再注入，避免和 HTML 里残留的旧节点重复
  function boot() {
    buildNav();
    renderSeries();
    renderPosts();
    renderProjects();
    renderPost();
    initFlow();
    initCursor();
    initLang();
    observeReveal();
    // 从 bfcache 回来时页面是原样恢复的，补一次扫描，别让被跳过的元素留在隐形状态
    window.addEventListener("pageshow", function (e) {
      if (e.persisted) sweepReveal();
    });
    // 拖滚动条直接跳到底：中间那些元素从没进过视口，IO 不会报。
    // 只在滚动停下来后扫一次，不在滚动过程中逐帧量尺寸。
    var scrollTimer = 0;
    window.addEventListener("scroll", function () {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(sweepReveal, 140);
    }, { passive: true });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  /* 主页字符轻微抖动（每 6 秒一次，很轻） */
  if (!reduced) {
    var hero = $(".lede");
    if (hero) {
      setInterval(function () {
        if (document.hidden) return;
        var flips = $$(".flip", hero);
        if (!flips.length) return;
        var el = flips[Math.floor(Math.random() * flips.length)];
        el.style.transform = "scaleX(-1) translateY(-2px)";
        setTimeout(function () { el.style.transform = ""; }, 420);
      }, 6200);
    }
  }
})();
