/* jump to a question inside a topical */
(function () {
  function esc(s) { return window.BE_lib.esc(s); }

  var STAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';
  function setPage(pane, page) {
    pane.dataset.page = page;
    if (pane._map) page = pane._map(page);   // side by side: this pane holds only some of the file's pages
    var f = pane.querySelector("iframe"), hash = "#page=" + page + "&toolbar=1&navpanes=0";
    if (f && f.getAttribute("src")) {   // the browser's PDF viewer ignores a changed link, so it is replaced; the file itself comes from cache
      var next = f.cloneNode(false);
      next.src = f.src.split("#")[0] + hash;
      f.replaceWith(next);
    }
    pane.querySelectorAll("[data-open]").forEach(function (a) { if (a.getAttribute("href") !== "#") a.href = a.href.split("#")[0] + "#page=" + page; });
  }

  /* the last question page opened in each file, on this device */
  function pages() { try { return JSON.parse(localStorage.getItem("be-pages") || "{}") || {}; } catch (e) { return {}; } }
  function remember(id, page) { try { var p = pages(); p[id] = page; var k = Object.keys(p); if (k.length > 300) delete p[k[0]]; localStorage.setItem("be-pages", JSON.stringify(p)); } catch (e) {} }
  function lastPage(id) { return pages()[id] || 0; }
  /* rows are [question number, source, page, label]; topicals read them from jump/<id>.json, full papers pass them in */
  function jump(id, page, info, given) {
    var bar = document.getElementById("jumpBar"), pane = document.querySelector(".pane[data-path]");
    if (!bar || !pane) return;
    (given || fetch("/assets/jump/" + id + ".json").then(function (r) { if (!r.ok) throw 0; return r.json(); })).then(function (rows) {
      if (!document.body.contains(bar)) return;
      if (!rows.length) { bar.innerHTML = ""; return; }
      var at = 0;
      rows.forEach(function (r, i) { if (+page && r[2] <= +page) at = i; });
      bar.innerHTML = '<button class="mini" type="button" id="jumpPrev">Previous</button><select class="field" id="jumpSel" aria-label="Jump to question">' +
        rows.map(function (r, i) { return '<option value="' + i + '">Q' + r[0] + ' · ' + esc(r[3] || r[1].replace(/ Q(\d+)$/, " question $1")) + '</option>'; }).join("") +
        '</select><button class="mini" type="button" id="jumpNext" title="Next question (→)">Next</button>' +
        (info && window.BE_marks ? '<button class="pr-star" type="button" id="jumpStar" aria-pressed="false">' + STAR + '<span>Star</span></button>' : '');
      var sel = document.getElementById("jumpSel"), prev = document.getElementById("jumpPrev"), next = document.getElementById("jumpNext");
      var star = document.getElementById("jumpStar");
      function paintStar() {
        if (!star) return;
        var on = window.BE_marks.has("star", rows[at][1]);
        star.setAttribute("aria-pressed", on); star.lastChild.textContent = on ? "Starred" : "Star";
        star.title = on ? "Remove question " + rows[at][0] + " from your starred list" : "Star question " + rows[at][0];
      }
      if (star) star.addEventListener("click", function () {
        var r = rows[at];
        window.BE_marks.toggle("star", r[1], { topic: info.topic, year: info.year, src: r[1], page: r[2], n: r[0], subject: info.subject, title: info.title, mcq: info.mcq ? 1 : 0 });
        paintStar();
      });
      var msPane = document.querySelector(".pane[data-ms]");   // side by side: the mark scheme follows the question
      function go(i, move) {
        at = Math.max(0, Math.min(rows.length - 1, i));
        if (move) remember(id, rows[at][2]);   // reopening this file later starts at this question
        sel.value = at; prev.disabled = at === 0; next.disabled = at === rows.length - 1;
        paintStar();
        if (move) setPage(pane, rows[at][2]);
        var mp = msPane && info && info.ms && info.ms[rows[at][0]];
        if (mp && String(msPane.dataset.page) !== String(mp)) setPage(msPane, mp);
      }
      go(at, false);
      sel.addEventListener("change", function () { go(+sel.value, true); });
      prev.addEventListener("click", function () { go(at - 1, true); });
      document.addEventListener("keydown", function arrows(e) {   // ← and → move between questions (not while typing)
        if (!document.body.contains(bar)) { document.removeEventListener("keydown", arrows); return; }
        if (e.ctrlKey || e.metaKey || e.altKey || /input|select|textarea/i.test((e.target.tagName || ""))) return;
        if (e.key === "ArrowLeft" && at > 0) { e.preventDefault(); go(at - 1, true); }
        if (e.key === "ArrowRight" && at < rows.length - 1) { e.preventDefault(); go(at + 1, true); }
      });
      next.addEventListener("click", function () { go(at + 1, true); });
    }).catch(function () { bar.innerHTML = ""; });   // no question list: drop the placeholder
  }

  window.BE_find = { jump: jump, lastPage: lastPage };
})();
