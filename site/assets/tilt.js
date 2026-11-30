/* Cards lean toward the mouse with a soft light under the cursor, like GrandZone's opportunity cards.
   One listener for the whole page, CSS variables only. Mouse only, and off with reduced motion. */
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var SEL = ".subject-card, .quick-item, .recent-list > a, .feat, .tile, .home-feature";
  var current = null, frame = 0, last = null;
  function reset(el) { ["--rx", "--ry", "--gx", "--gy"].forEach(function (p) { el.style.removeProperty(p); }); el.classList.remove("is-leaning"); }
  function apply() {
    frame = 0; var e = last; if (!e) return;
    var card = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if (current && current !== card) reset(current);
    current = card; if (!card) return;
    var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    var big = r.width > 420 ? .5 : 1;   // wide cards lean less, or they swing too far
    card.classList.add("is-leaning");
    card.style.setProperty("--rx", ((.5 - y) * 16 * big).toFixed(2) + "deg");
    card.style.setProperty("--ry", ((x - .5) * 18 * big).toFixed(2) + "deg");
    card.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
    card.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
  }
  document.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; last = e; if (!frame) frame = requestAnimationFrame(apply); }, { passive: true });
  document.addEventListener("pointerleave", function () { if (current) reset(current); current = null; });
})();
