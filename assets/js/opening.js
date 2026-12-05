(function () {
  "use strict";

  var root = document.documentElement;
  var opening = document.getElementById("opening");
  if (!opening) return;

  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (reduced) return;

  var title = document.getElementById("opening-title");
  var caret = document.getElementById("opening-caret");
  var track = document.getElementById("opening-year-track");
  if (!title || !caret || !track) return;

  var startAt = 2002;
  for (var year = startAt; year <= 2026; year++) {
    var item = document.createElement("span");
    item.className = "opening-year-item";
    item.textContent = String(year);
    track.appendChild(item);
  }

  var timers = [];
  function later(fn, delay) {
    timers.push(setTimeout(fn, delay));
  }
  function characters() {
    return Array.prototype.slice.call(title.querySelectorAll(".opening-char"));
  }
  function addCharacter(char) {
    var node = document.createElement("span");
    node.className = "opening-char";
    node.textContent = char;
    title.insertBefore(node, caret);
  }
  var currentYear = startAt;
  function offsetFor(year) {
    var row = track.querySelector(".opening-year-item");
    return row ? (year - startAt) * row.getBoundingClientRect().height : 0;
  }
  function rollTo(year, duration, easing) {
    track.getAnimations().forEach(function (animation) { animation.cancel(); });
    var from = offsetFor(currentYear);
    var to = offsetFor(year);
    if (!duration) {
      currentYear = year;
      track.style.transform = "translate3d(0," + (-to) + "px,0)";
      return;
    }
    var animation = track.animate(
      [{ transform: "translate3d(0," + (-from) + "px,0)" }, { transform: "translate3d(0," + (-to) + "px,0)" }],
      { duration: duration, easing: easing || "cubic-bezier(.35,0,.2,1)" }
    );
    currentYear = year;
    animation.onfinish = function () {
      track.style.transform = "translate3d(0," + (-to) + "px,0)";
      animation.cancel();
    };
  }

  function fontFor(style) {
    return style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
  }
  function explodeIntoPixels(targets, nebula) {
    var width = Math.max(1, Math.round(window.innerWidth));
    var height = Math.max(1, Math.round(window.innerHeight));
    var source = document.createElement("canvas");
    source.width = width;
    source.height = height;
    var sourceContext = source.getContext("2d");
    if (!sourceContext) return false;

    sourceContext.clearRect(0, 0, width, height);
    sourceContext.fillStyle = "#fff";
    sourceContext.textAlign = "center";
    sourceContext.textBaseline = "middle";
    var titleStyle = window.getComputedStyle(title);
    sourceContext.font = fontFor(titleStyle);
    var titleRect = title.getBoundingClientRect();
    characters().forEach(function (node) {
      var rect = node.getBoundingClientRect();
      sourceContext.fillText(node.textContent, rect.left + rect.width / 2, rect.top + rect.height / 2);
    });

    var yearItems = Array.prototype.slice.call(track.querySelectorAll(".opening-year-item"));
    var finalYear = yearItems.filter(function (item) { return item.textContent === "2026"; })[0];
    var yearCenter = { x: width / 2, y: height * 0.69 };
    if (finalYear) {
      var yearStyle = window.getComputedStyle(finalYear);
      var yearRect = finalYear.getBoundingClientRect();
      yearCenter.y = yearRect.top + yearRect.height / 2;
      sourceContext.font = fontFor(yearStyle);
      var digits = "2026";
      var spacing = parseFloat(window.getComputedStyle(track.parentElement.parentElement).letterSpacing) || 0;
      var widths = digits.split("").map(function (digit) { return sourceContext.measureText(digit).width; });
      var totalWidth = widths.reduce(function (sum, digitWidth) { return sum + digitWidth; }, 0) + spacing * (digits.length - 1);
      var cursor = yearCenter.x - totalWidth / 2;
      digits.split("").forEach(function (digit, index) {
        sourceContext.fillText(digit, cursor + widths[index] / 2, yearCenter.y);
        cursor += widths[index] + spacing;
      });
    }

    var caretRect = caret.getBoundingClientRect();
    if (parseFloat(window.getComputedStyle(caret).opacity) > 0.2) {
      sourceContext.fillRect(caretRect.left, caretRect.top, Math.max(2, caretRect.width), caretRect.height);
    }

    // The source only contains the title, blinking caret, and year. Scan their
    // combined bounds so the burst cost stays proportional to the artwork.
    var bounds = {
      left: Math.max(0, Math.floor(Math.min(titleRect.left, yearCenter.x - 180, caretRect.left) - 8)),
      top: Math.max(0, Math.floor(Math.min(titleRect.top, yearCenter.y - 30, caretRect.top) - 8)),
      right: Math.min(width, Math.ceil(Math.max(titleRect.right, yearCenter.x + 180, caretRect.right) + 8)),
      bottom: Math.min(height, Math.ceil(Math.max(titleRect.bottom, yearCenter.y + 30, caretRect.bottom) + 8))
    };
    bounds.width = Math.max(1, bounds.right - bounds.left);
    bounds.height = Math.max(1, bounds.bottom - bounds.top);
    var pixels = sourceContext.getImageData(bounds.left, bounds.top, bounds.width, bounds.height).data;
    var cell = 3;
    var particles = [];
    for (var y = 0; y < bounds.height; y += cell) {
      for (var x = 0; x < bounds.width; x += cell) {
        var alpha = 0;
        for (var sy = y; sy < Math.min(bounds.height, y + cell); sy++) {
          for (var sx = x; sx < Math.min(bounds.width, x + cell); sx++) {
            alpha = Math.max(alpha, pixels[(sy * bounds.width + sx) * 4 + 3]);
          }
        }
        if (alpha < 28) continue;
        particles.push({ x: bounds.left + x, y: bounds.top + y });
      }
    }

    var seeds = [];
    targets = Array.isArray(targets) ? targets : [];
    // 复用背景方块的落点和 4px 尺寸。
    if (particles.length && targets.length) {
      targets.forEach(function (_, index) {
        var sourceIndex = Math.min(particles.length - 1, Math.floor((index + 0.5) * particles.length / targets.length));
        var source = particles[sourceIndex];
        seeds.push({ x: source.x, y: source.y });
      });
    }

    title.style.opacity = "0";
    track.parentElement.style.opacity = "0";
    if (nebula && typeof nebula.startOpeningBurst === "function") {
      nebula.startOpeningBurst(seeds);
    }
    opening.classList.add("is-releasing");
    later(function () { opening.remove(); }, 200);
    return true;
  }

  // 从首帧开始逐年上滚，在退格开始时到达 2011 并保持。
  var yearRollDuration = 130;
  var firstYearChangeAt = 240;
  var yearStepDuration = (2000 - yearRollDuration - firstYearChangeAt) / 8;
  for (var step = 1; step <= 9; step++) {
    (function (nextYear, index) {
      var beginsAt = Math.round(firstYearChangeAt + index * yearStepDuration);
      later(function () { rollTo(nextYear, yearRollDuration); }, beginsAt);
    })(startAt + step, step - 1);
  }

  // 退格模拟键盘输入：每 0.3 秒立刻删掉最末一个字，不添加退场动画。
  [0, 1, 2].forEach(function (step) {
    later(function () {
      if (step === 0) rollTo(2011, 0);
      var list = characters();
      var node = list[list.length - 1];
      if (!node) return;
      node.remove();
    }, 2000 + step * 300);
  });

  var addAt = 2900;
  Array.from("不知年").forEach(function (char, i) {
    later(function () {
      addCharacter(char);
      if (i === 0) {
        var fastYears = 2026 - 2011;
        var fastDuration = 400;
        for (var fastStep = 1; fastStep <= fastYears; fastStep++) {
          (function (yearIndex) {
            var beginsAt = Math.round((yearIndex - 1) * fastDuration / fastYears);
            var endsAt = Math.round(yearIndex * fastDuration / fastYears);
            later(function () {
              rollTo(2011 + yearIndex, endsAt - beginsAt, "linear");
            }, beginsAt);
          })(fastStep);
        }
      }
      if (i === 2) rollTo(2026, 0);
    }, addAt + i * 200);
  });

  // 末字停留一秒后爆散文字像素，并在同一帧启动全屏方块场。
  later(function () {
    var nebula = window.Nebula;
    var targets = nebula && typeof nebula.getOpeningTargets === "function"
      ? nebula.getOpeningTargets()
      : [];
    if (!explodeIntoPixels(targets, nebula)) {
      if (nebula && typeof nebula.startOpeningBurst === "function") {
        nebula.startOpeningBurst([]);
      }
      opening.classList.add("is-releasing");
      later(function () { opening.remove(); }, 200);
    }
  }, 4300);

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    if (root.getAttribute("data-nebula") !== "intro") {
      timers.forEach(clearTimeout);
      opening.remove();
    }
  });
})();
