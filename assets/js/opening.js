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

  // 从首帧开始逐年上滚，在退格开始时到达 2011 并保持。
  var yearRollDuration = 145;
  var yearStepDuration = 2000 / 9;
  for (var step = 1; step <= 9; step++) {
    (function (nextYear, index) {
      var beginsAt = Math.round((index + 1) * yearStepDuration - yearRollDuration);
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

  // 最后一个字后保留一秒呼吸，再把字与年份汇成原有的中心方块。
  later(function () {
    opening.classList.add("is-gathering");
    var moving = characters().concat([caret, track.parentElement]);
    var centerX = window.innerWidth / 2;
    var centerY = window.innerHeight / 2;
    moving.forEach(function (node) {
      var r = node.getBoundingClientRect();
      var x = centerX - (r.left + r.width / 2);
      var y = centerY - (r.top + r.height / 2);
      if (node === caret) {
        node.animate(
          [{ transform: "translate3d(0,0,0) scale(1)" }, { transform: "translate3d(" + x + "px," + y + "px,0) scale(.08)" }],
          { duration: 700, easing: "cubic-bezier(.3,0,.7,1)", fill: "forwards" }
        );
      } else {
        node.animate(
          [
            { opacity: 1, transform: "translate3d(0,0,0) scale(1)" },
            { opacity: .92, transform: "translate3d(" + x + "px," + y + "px,0) scale(.08)" }
          ],
          { duration: 700, easing: "cubic-bezier(.3,0,.7,1)", fill: "forwards" }
        );
      }
    });
    later(function () { opening.classList.add("is-releasing"); }, 700);
    later(function () { opening.remove(); }, 900);
  }, 4300);

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    if (root.getAttribute("data-nebula") !== "intro") {
      timers.forEach(clearTimeout);
      opening.remove();
    }
  });
})();
