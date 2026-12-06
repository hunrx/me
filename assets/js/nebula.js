/* ==========================================================================
   nebula.js — 开场星云 · 背景闪动方块 · 切页横移

   要放在 <head> 里加载：首帧绘制前就得定下这一页是「开场」（中心方块
   闪三下 → 炸开成满屏小方块）还是「横移进入」（小方块和正文一起从
   左侧或右侧滑进来），并把标记写到 <html> 上，由 nebula.css 据此摆好
   内容的初始状态。对外只暴露 window.Nebula，供 site.js 切页时调用。
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------ 常量 ------------------------------ */
  var SIZE = 4; // 小方块边长（CSS 像素）
  var LEAVE_MS = 340; // 离场：方块随页面滑出一屏的时间，须与 nebula.css 一致
  var ENTER_NEAR_MS = 700; // 进入：近处的方块先停下
  var ENTER_FAR_MS = 1250; // 远处的方块后停下，拉开层次
  var FLASH_MS = 300; // 中心方块每闪一下的时间
  var OPENING_FALLBACK_MS = 5000; // 序幕未触发时的兜底开场时间
  var OPENING_REVEAL_MS = 720; // 方块落点时首页内容开始显现
  var OPENING_TAIL_MS = 1450; // 爆散像素完成落位和明暗过渡
  var REVEAL_MS = 380; // 炸开之后多久让网站内容出现
  var INTRO_TAIL_MS = 2700; // 炸开之后多久全部落定
  var NAV_FRESH_MS = 10000; // 跳转标记的有效期
  var STREAK_MAX = 48; // 横移时方块拉成的速度线最长多少像素
  var KEY_NAV = "nebula.nav";
  var KEY_FROM = "nebula.from";

  var BURST_AT = FLASH_MS * 3;
  var REVEAL_AT = BURST_AT + REVEAL_MS;

  var reduced = false;
  try {
    reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}

  /* ------------------------------ 小工具 ------------------------------ */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(v) { v = clamp01(v); return v * v * (3 - 2 * v); }
  function ssGet(key) {
    try {
      var raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  function ssSet(key, val) {
    try { sessionStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function ssDel(key) {
    try { sessionStorage.removeItem(key); } catch (e) {}
  }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) h = ((h ^ str.charCodeAt(i)) * 16777619) % 4294967296;
    return h;
  }
  function mulberry32(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------ 页面在导航里的先后 ------------------------ */
  /* 首页 0 → 摄影 1 → 博客 2 → 文章 2.x → 工作 3；往后的向左走，往回的向右走 */
  function pageKey(url) {
    var file = (url || "").split(/[?#]/)[0].split("/").pop().toLowerCase();
    var slug = "";
    var m = /[?&]s=([^&#]*)/.exec(url || "");
    if (m) {
      try { slug = decodeURIComponent(m[1]); } catch (e) { slug = m[1]; }
    }
    if (!file || file === "index.html") return { o: 0 };
    if (file.indexOf("photo") === 0) return { o: 1 };
    if (file.indexOf("blog") === 0) return { o: 2 };
    if (file.indexOf("post") === 0) return { o: 2.5, s: slug };
    if (file.indexOf("work") === 0) return { o: 3 };
    return { o: -1 };
  }
  /* 文章页的先后要看 POSTS（在 content.js 里），没加载到之前先按博客页算 */
  function orderOf(key) {
    if (key.o === 2.5 && typeof POSTS !== "undefined" && POSTS) {
      for (var i = 0; i < POSTS.length; i++) {
        if (POSTS[i] && POSTS[i].slug === key.s) return 2.5 + (i + 0.5) / (POSTS.length + 1);
      }
    }
    return key.o;
  }

  /* ------------------------------ 运行时状态 ------------------------------ */
  var root = document.documentElement;
  var canvas = null, ctx = null;
  var dpr = 1, W = 0, H = 0, px = SIZE; // px：小方块的设备像素边长
  var field = []; // 常驻的背景方块
  var sparks = []; // 开场时多炸出来、随后熄灭的方块
  var gray = []; // 预先生成的灰色色值，免得每帧拼字符串
  var pal = { burst: 255, far: 112, near: 198 };
  var mode = "intro"; // intro 开场 | enter 横移进入 | pending 方向待定 | static 静态
  var state = "static"; // static 静态 | intro 开场 | enter 进入 | idle 落定 | leave 离场
  var t0 = 0, frameReq = 0, lastPaint = 0, lastIdleFrame = 0, failsafe = 0;
  var revealed = false, started = false, openingBurst = false, openingFallback = 0;
  var homeAttraction = false;
  var pointer = { x: 0, y: 0, inside: false, lastMove: 0 };
  var enterDir = 1; // 1 = 从右侧进入、整体向左；-1 = 整体向右
  var leaveDir = 1;
  var ax = 0, ay = 0; // arc() 的输出，复用以免每帧产生大量小数组
  for (var g = 0; g < 256; g++) gray.push("rgb(" + g + "," + g + "," + g + ")");

  /* --------------------- 首帧之前：决定这一页怎么进来 --------------------- */
  var self = pageKey(location.href);
  homeAttraction = self.o === 0 && !reduced;
  var prev = ssGet(KEY_FROM);
  ssSet(KEY_FROM, self);

  var navType = "navigate";
  try {
    var navEntry = performance.getEntriesByType("navigation")[0];
    if (navEntry && navEntry.type) navType = navEntry.type;
  } catch (e) {}

  var nav = ssGet(KEY_NAV);
  if (nav && typeof nav.d === "number" && Date.now() - nav.t < NAV_FRESH_MS) {
    // 从站内链接跳过来的：方向由上一页的 site.js 留下
    mode = "enter";
    enterDir = nav.d < 0 ? -1 : 1;
  } else if (navType === "back_forward" && prev && typeof prev.o === "number") {
    // 浏览器的前进 / 后退：拿这一页和刚离开的那一页比先后
    if (self.o === 2.5 && prev.o === 2.5 && self.s !== prev.s) {
      mode = "pending"; // 文章 ↔ 文章：要等 content.js 加载完才比得出
    } else {
      mode = "enter";
      enterDir = orderOf(self) < orderOf(prev) ? -1 : 1;
    }
  }
  if (nav) ssDel(KEY_NAV);

  if (reduced) {
    mode = "static";
  } else {
    // 兜底：开场迟迟没走到「内容出现」那一步，也不能让页面一直空着
    failsafe = setTimeout(guard, self.o === 0 ? 8000 : 4000);
    root.setAttribute("data-nebula", mode === "enter" ? (enterDir > 0 ? "enter-left" : "enter-right") : mode);
  }

  function guard() {
    if (started || mode === "static") return;
    if (document.hidden) { failsafe = setTimeout(guard, 1000); return; }
    reveal();
  }

  /* ------------------------------ 主题 ------------------------------ */
  /* 深色主题：白 → 灰；浅色主题反过来：近黑 → 灰（白色在米白底上看不见） */
  function applyTheme() {
    var light = root.getAttribute("data-theme") === "light";
    pal = light ? { burst: 18, far: 198, near: 122 } : { burst: 255, far: 112, near: 198 };
    for (var i = 0; i < field.length; i++) {
      var q = field[i];
      q.g = Math.round(pal.far + (pal.near - pal.far) * Math.pow(q.d, 0.75));
    }
    if (state === "static") paintStatic();
    else if (state === "idle") paintIdle();
  }

  /* ------------------------------ 画布与落点 ------------------------------ */
  function fit() {
    // 画布只放大到 1.5 倍：方块只有 4px，再高的倍率肉眼看不出差别，
    // 但填充量会翻倍——这是开场和横移卡顿的主要来源之一
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    px = Math.max(1, Math.round(SIZE * dpr));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  /* 落点按格子抖动着撒：稀疏、不扎堆，同一页每次打开都一样 */
  function build() {
    var rnd = mulberry32(hash(location.pathname + location.search));
    var cell = Math.min(100, Math.max(64, Math.sqrt(W * H) / 13));
    if (homeAttraction) cell = Math.max(42, cell / 1.5); // 首页落点加倍，爆散像素直接落在这组方块上
    var keep = W < 640 ? 0.5 : 0.74;
    var cols = Math.ceil(W / cell);
    var rows = Math.ceil(H / cell);
    var ox = (W - cols * cell) / 2;
    var oy = (H - rows * cell) / 2;
    field = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        // 每格固定取同样多的随机数，落点才是确定的
        var jx = rnd(), jy = rnd(), on = rnd(), dep = rnd();
        var r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(), r5 = rnd(), r6 = rnd();
        if (on > keep) continue;
        var d = Math.pow(dep, 1.5);
        field.push({
          hx: ox + (c + 0.15 + 0.7 * jx) * cell,
          hy: oy + (r + 0.15 + 0.7 * jy) * cell,
          d: d, g: 128,
          ph: r1 * 6.283, sp: 0.9 + r2 * 2.4,
          ph2: r3 * 6.283, sp2: 0.25 + r4 * 0.55,
          a0: 0.05 + r5 * 0.1, a1: 0.34 + 0.46 * d + r6 * 0.14,
          sizeAmp: r5 > 0.76 ? 0.08 + r6 * 0.08 : 0,
          sizePh: r1 * 6.283, sizeSp: 0.45 + r4 * 0.8,
          tonePh: r3 * 6.283, toneSp: 0.35 + r2 * 0.7,
          dx: 0, dy: 0, nx: 0, ny: 0,
          atx: 0, aty: 0,
          dl: 0, du: 1, k: 1, phi: 0, wob: 0, gs: 0,
          eo: 0, ed: 1, ll: 0, lk: 1, off: 0,
          px: null
        });
      }
    }
  }

  function onResize() {
    var w = W, h = H;
    fit();
    // 手机浏览器地址栏收起也会触发 resize：宽度没变、高度变化不大时只重设画布，落点不动
    var relaid = w !== W || Math.abs(h - H) >= 160 || !field.length;
    if (relaid && (state === "intro" || openingBurst)) {
      // 开场飞到一半时改了窗口：落点按比例挪过去，接着飞，不重播
      scalePath(field, W / w, H / h);
      scalePath(sparks, W / w, H / h);
    } else if (relaid) {
      build();
      applyTheme();
    }
    for (var i = 0; i < field.length; i++) {
      field[i].px = null;
      if (state === "leave") { field[i].off = W + 24; field[i].lk = 1; field[i].ll = 0; }
    }
    if (state === "static") paintStatic();
    else if (state === "idle") paintIdle();
    else loop();
  }

  function scalePath(list, kx, ky) {
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      if ("hx" in q) { q.hx *= kx; q.hy *= ky; }
      if ("ox" in q) { q.ox *= kx; q.oy *= ky; }
      if ("atx" in q) { q.atx *= kx; q.aty *= ky; }
      q.dx *= kx;
      q.dy *= ky;
      q.px = null;
    }
  }

  function setup() {
    canvas = document.createElement("canvas");
    canvas.className = "nebula";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d unavailable");
    fit();

    if ("MutationObserver" in window) {
      new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    }
    if (homeAttraction) {
      window.addEventListener("pointermove", function (event) {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.inside = true;
        pointer.lastMove = performance.now();
        if (state === "idle") loop();
      }, { passive: true });
      window.addEventListener("pointerleave", function () {
        pointer.inside = false;
        pointer.lastMove = performance.now();
        if (state === "idle") loop();
      }, { passive: true });
    }
    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(onResize, 150);
    });
    window.addEventListener("pageshow", function (e) {
      // 从浏览器缓存回到这一页：方块沿着离开时的反方向滑回来
      if (e.persisted && state === "leave") startEnter(-leaveDir);
    });
  }

  /* ------------------------------ 绘制 ------------------------------ */
  /* 明暗起伏：一个快的正弦叠一个很慢的起伏，于是有的会隐没一阵再亮起来 */
  function twinkle(q, t) {
    var u = 0.5 + 0.5 * Math.sin(q.ph + t * q.sp);
    u = u * u * (0.45 + 0.55 * u * u);
    return q.a0 + (q.a1 - q.a0) * u * (0.62 + 0.38 * Math.sin(q.ph2 + t * q.sp2));
  }

  /* 从中心沿弧线飞向落点：出发时朝着落点，中途整团旋开，末了速度归零 */
  function arc(q, cx, cy, p) {
    var e = 1 - Math.pow(1 - p, q.k);
    var th = q.phi * Math.pow(Math.sin(Math.PI * p), 1.5);
    var ex = q.dx * e, ey = q.dy * e;
    var c = Math.cos(th), s = Math.sin(th);
    var w = q.wob * Math.sin(Math.PI * p) * (1 - p);
    var originX = typeof q.ox === "number" ? q.ox : cx;
    var originY = typeof q.oy === "number" ? q.oy : cy;
    ax = originX + ex * c - ey * s + q.nx * w;
    ay = originY + ex * s + ey * c + q.ny * w;
  }

  function put(x, y) {
    ctx.fillRect(Math.round(x * dpr), Math.round(y * dpr), px, px);
  }

  function putScaled(x, y, scale) {
    var size = px * scale;
    var cx = Math.round(x * dpr + px / 2);
    var cy = Math.round(y * dpr + px / 2);
    ctx.fillRect(Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
  }

  /* 横移用：走得快时拉成一段速度线，慢下来又缩回方块 */
  function streak(q, x, y) {
    var a = Math.round(x * dpr);
    var b = q.px === null ? a : Math.round(q.px * dpr);
    if (Math.abs(a - b) > px) {
      var w = Math.min(Math.abs(a - b), Math.round(STREAK_MAX * dpr));
      ctx.fillRect(Math.min(a, b), Math.round(y * dpr), w + px, px);
    } else {
      ctx.fillRect(a, Math.round(y * dpr), px, px);
    }
    q.px = x;
  }

  function coreSize() { return W < 640 ? 18 : 22; }

  /* 中心方块：闪两下半隐半现，第三下亮住、吸一口气，然后炸开 */
  function drawCore(u) {
    var n = Math.floor(u / FLASH_MS), x = u - n * FLASH_MS;
    var a = 1, scale = 1;
    if (x < 60) a = smooth(x / 60);
    else if (n < 2 && x >= 170) a = 1 - smooth((x - 170) / 130);
    if (n === 2 && x >= 200) scale = 1 - 0.26 * smooth((x - 200) / 90);
    var size = Math.max(1, Math.round(coreSize() * scale * dpr));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = gray[pal.burst];
    ctx.shadowColor = "rgba(" + pal.burst + "," + pal.burst + "," + pal.burst + ",0.6)";
    ctx.shadowBlur = size * 1.5;
    ctx.fillRect(Math.round((W * dpr - size) / 2), Math.round((H * dpr - size) / 2), size, size);
    ctx.restore();
  }

  /* 炸开的一瞬：中心方块放大化掉，荡开一片柔光 */
  function drawShock(v) {
    var cx = W * dpr / 2, cy = H * dpr / 2;
    var col = pal.burst;

    if (v < 90) {
      var dissolve = v / 90;
      var size = Math.round(coreSize() * (1.3 + 1.3 * dissolve) * dpr);
      ctx.globalAlpha = 1 - dissolve;
      ctx.fillStyle = gray[col];
      ctx.fillRect(Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
    }
    if (v < 460) {
      var glow = v / 460;
      var radius = Math.min(W, H) * 0.5 * (1 - Math.pow(1 - glow, 3)) * dpr;
      var grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, radius));
      grad.addColorStop(0, gray[col]);
      grad.addColorStop(0.4, "rgba(" + col + "," + col + "," + col + ",0.3)");
      grad.addColorStop(1, "rgba(" + col + "," + col + "," + col + ",0)");
      ctx.globalAlpha = 0.32 * (1 - glow);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function startIntro(fromOpening, seeds) {
    if (started) return;
    openingBurst = !!fromOpening;
    var rnd = Math.random;
    var cx = W / 2, cy = H / 2, maxDist = Math.sqrt(cx * cx + cy * cy);
    field.forEach(function (q, index) {
      var seed = openingBurst && seeds && seeds[index];
      var ox = seed ? seed.x : cx, oy = seed ? seed.y : cy;
      var dx = q.hx - ox, dy = q.hy - oy;
      q.ox = ox;
      q.oy = oy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      q.dx = dx;
      q.dy = dy;
      q.nx = dist ? -dy / dist : 0; // 垂直于前进方向，供中途摆动用
      q.ny = dist ? dx / dist : 0;
      q.dl = openingBurst ? rnd() * 45 : rnd() * 240; // 开场像素几乎同时出发
      q.du = openingBurst
        ? 650 + (dist / maxDist) * 180 + rnd() * 150
        : 1250 + (dist / maxDist) * 420 + rnd() * 680; // 飞多久
      q.k = 2.4 + rnd() * 2.2; // 越大初速越高、收得越缓
      q.phi = openingBurst ? 0 : 0.22 + rnd() * 0.5; // 首页直达背景落点，其它开场旋开
      q.wob = openingBurst ? 0 : (rnd() - 0.5) * 70;
      q.gs = rnd() * 560; // 内容出现后隔多久开始变灰
      q.px = null;
    });
    sparks = [];
    if (!openingBurst) {
      var n = Math.round(field.length * 0.55) + 24;
      for (var i = 0; i < n; i++) {
        var sx = (rnd() * 1.6 - 0.3) * W, sy = (rnd() * 1.6 - 0.3) * H;
        sparks.push({
          dx: sx - cx, dy: sy - cy, nx: 0, ny: 0,
          dl: rnd() * 140, du: 700 + rnd() * 900, k: 2.2 + rnd() * 1.2,
          phi: 0.3 + rnd() * 0.8, wob: 0, px: null
        });
      }
    }
    started = true;
    clearTimeout(failsafe);
    state = "intro";
    t0 = performance.now();
    loop();
  }

  function drawIntro(now, u) {
    var launchAt = openingBurst ? 0 : BURST_AT;
    if (openingBurst) {
      if (u >= OPENING_REVEAL_MS) reveal();
    } else if (u < BURST_AT) {
      drawCore(u);
    } else {
      drawShock(u - BURST_AT);
      if (u >= REVEAL_AT) reveal();
    }
    var t = now / 1000;
    var cx = W / 2, cy = H / 2;
    for (var i = 0; i < field.length; i++) {
      var q = field[i];
      var p = clamp01((u - launchAt - q.dl) / q.du);
      if (p <= 0) continue;
      arc(q, cx, cy, p);
      // 飞行时是纯白不透明的；内容出现后各自错开时间转灰，并渐渐交棒给明暗起伏
      var shift = openingBurst
        ? smooth((u - 280 - q.gs) / 550)
        : smooth((u - REVEAL_AT - q.gs) / 900);
      ctx.globalAlpha = 1 + (twinkle(q, t) - 1) * shift;
      ctx.fillStyle = gray[Math.round(pal.burst + (q.g - pal.burst) * shift)];
      put(ax, ay);
    }
    for (var j = 0; j < sparks.length; j++) {
      var s = sparks[j];
      var sp = clamp01((u - launchAt - s.dl) / s.du);
      if (sp <= 0 || sp >= 1) continue;
      arc(s, cx, cy, sp);
      ctx.globalAlpha = 1 - smooth((sp - 0.42) / 0.58);
      ctx.fillStyle = gray[pal.burst];
      put(ax, ay);
    }
    if (u >= (openingBurst ? OPENING_TAIL_MS : BURST_AT + INTRO_TAIL_MS)) state = "idle";
  }

  function startEnter(dir) {
    enterDir = dir;
    field.forEach(function (q) {
      q.eo = (W + 24) * (1 + Math.random() * 0.3); // 起点在一屏之外
      q.ed = ENTER_NEAR_MS + (1 - q.d) * (ENTER_FAR_MS - ENTER_NEAR_MS);
      q.px = null;
    });
    state = "enter";
    t0 = performance.now();
    loop();
  }

  function drawEnter(now, u) {
    var t = now / 1000;
    for (var i = 0; i < field.length; i++) {
      var q = field[i];
      var p = clamp01(u / q.ed);
      ctx.globalAlpha = 0.92 + (twinkle(q, t) - 0.92) * smooth((p - 0.55) / 0.45);
      ctx.fillStyle = gray[q.g];
      streak(q, q.hx + enterDir * q.eo * Math.pow(1 - p, 3), q.hy);
    }
    if (u >= ENTER_FAR_MS + 40) state = "idle";
  }

  function startLeave(dir) {
    leaveDir = dir;
    field.forEach(function (q) {
      q.ll = (1 - q.d) * 130; // 远处的晚一点起步
      q.lk = 1.7 + (1 - q.d) * 1.9; // 再陡一点追上来，好和大家同时滑出一屏
      q.off = W + 24;
      q.px = null;
    });
    state = "leave";
    t0 = performance.now();
    loop();
  }

  function drawLeave(now, u) {
    var t = now / 1000;
    for (var i = 0; i < field.length; i++) {
      var q = field[i];
      var p = clamp01((u - q.ll) / Math.max(1, LEAVE_MS - q.ll));
      ctx.globalAlpha = twinkle(q, t);
      ctx.fillStyle = gray[q.g];
      streak(q, q.hx - leaveDir * q.off * Math.pow(p, q.lk), q.hy);
    }
  }

  function drawIdle(now) {
    var t = now / 1000;
    var elapsed = lastPaint ? Math.max(0, Math.min(80, now - lastPaint)) : 16;
    var follow = 1 - Math.exp(-elapsed / 110);
    var moving = false;
    lastPaint = now;
    for (var i = 0; i < field.length; i++) {
      var q = field[i];
      var tx = 0, ty = 0;
      if (homeAttraction && pointer.inside) {
        var dx = pointer.x - q.hx, dy = pointer.y - q.hy;
        var distance = Math.sqrt(dx * dx + dy * dy);
        if (distance > 0 && distance < 200) {
          var pull = 32 * Math.pow(1 - distance / 200, 2);
          tx = dx / distance * pull;
          ty = dy / distance * pull;
        }
      }
      q.atx += (tx - q.atx) * follow;
      q.aty += (ty - q.aty) * follow;
      if (Math.abs(tx - q.atx) > 0.2 || Math.abs(ty - q.aty) > 0.2) moving = true;
      var sizePulse = q.sizeAmp * (0.5 + 0.5 * Math.sin(q.sizePh + t * q.sizeSp));
      var toneShift = Math.sin(q.tonePh + t * q.toneSp) * (8 + 14 * q.d);
      var tone = Math.max(0, Math.min(255, Math.round(q.g + toneShift)));
      ctx.globalAlpha = twinkle(q, t);
      ctx.fillStyle = gray[tone];
      putScaled(q.hx + q.atx, q.hy + q.aty, 1 + sizePulse);
    }
    return moving;
  }

  function paintStatic() {
    if (!ctx) return;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (var i = 0; i < field.length; i++) {
      var q = field[i];
      ctx.globalAlpha = (q.a0 + q.a1) / 2;
      ctx.fillStyle = gray[q.g];
      put(q.hx, q.hy);
    }
  }

  /* 落定后画面是停住的：主题切换、改窗口大小时只补画一帧 */
  function paintIdle() {
    if (!ctx) return;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawIdle(performance.now());
  }

  function frame(now) {
    frameReq = 0;
    if (state === "idle" && now - lastIdleFrame < 1000 / 24) {
      loop();
      return;
    }
    if (state === "idle") lastIdleFrame = now;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var u = now - t0;
    if (state === "intro") drawIntro(now, u);
    else if (state === "enter") drawEnter(now, u);
    else if (state === "leave") drawLeave(now, u);
    else {
      // 静止页保持低帧率的细微像素呼吸，页面内容本身不触发布局。
      drawIdle(now);
      if (state === "idle") loop();
      return;
    }
    loop();
  }

  function loop() {
    if (!frameReq) frameReq = requestAnimationFrame(frame);
  }

  function reveal() {
    clearTimeout(failsafe);
    if (revealed) return;
    revealed = true;
    root.removeAttribute("data-nebula");
  }

  /* ------------------------------ 启动 ------------------------------ */
  function boot() {
    try {
      if (mode === "static") {
        setup();
        build();
        applyTheme();
        return;
      }
      if (mode === "pending") {
        mode = "enter";
        enterDir = orderOf(self) < orderOf(prev) ? -1 : 1;
        root.setAttribute("data-nebula", enterDir > 0 ? "enter-left" : "enter-right");
      }
      setup();
      build();
      applyTheme();
      if (mode === "enter") {
        // 先让带偏移的样式生效，再撤掉标记，过渡才会从偏移处起步
        void root.offsetWidth;
        root.removeAttribute("data-nebula");
        startEnter(enterDir);
      } else {
        if (mode === "intro" && self.o === 0) {
          openingFallback = setTimeout(function () { startIntro(false); }, OPENING_FALLBACK_MS);
        } else {
          startIntro(false);
        }
      }
    } catch (err) {
      // 出了任何错都以内容为重：撤标记、撤画布，网站照常可用
      reveal();
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
  }

  window.Nebula = {
    LEAVE_MS: LEAVE_MS,
    getOpeningTargets: function () {
      if (mode !== "intro" || self.o !== 0) return [];
      return field.map(function (q) { return { x: q.hx, y: q.hy }; });
    },
    startOpeningBurst: function (seeds) {
      if (mode !== "intro" || self.o !== 0 || started) return false;
      clearTimeout(openingFallback);
      openingFallback = 0;
      startIntro(true, seeds || []);
      return true;
    },
    /* 往后的页面（导航里更靠右的）向左走，往回的向右走 */
    direction: function (href) {
      return orderOf(pageKey(href)) < orderOf(self) ? -1 : 1;
    },
    /* site.js 点了站内链接后调用；返回值是多久之后再真正跳转 */
    leave: function (dir) {
      if (state === "static" || state === "leave") return 280;
      dir = dir < 0 ? -1 : 1;
      reveal(); // 开场还没结束就跳走：先解除内容的隐藏，离场过渡才有对象
      document.body.style.setProperty("--leave-x", -70 * dir + "vw");
      ssSet(KEY_NAV, { d: dir, t: Date.now() });
      startLeave(dir);
      return LEAVE_MS + 40;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
