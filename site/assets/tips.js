/* Examiner tips: what Cambridge examiner reports say students lose marks on, per topic, written as short tips.
   tips/<subject>.json; a subject without one shows "coming soon". */
(function () {
  var cache = {};
  function L() { return window.BE_lib; }
  function esc(s) { return L().esc(s); }
  function load(key) {
    return cache[key] = cache[key] || fetch("/assets/tips/" + key + ".json").then(function (r) { if (!r.ok) throw new Error("none"); return r.json(); }).catch(function (e) { delete cache[key]; throw e; });
  }
  function base(name) { return String(name).replace(/\s*\(\d{4}(?:[–-]\d{4})?\)\s*$/, ""); }
  function list(tips) { return '<ul class="tip-list">' + tips.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>"; }

  /* the subject's "Examiner tips" tab: every topic in syllabus order, then the practical paper tips */
  function mount(s) {
    var box = document.getElementById("tipsBox"); if (!box) return;
    load(s.key).then(function (d) {
      if (!document.body.contains(box)) return;
      var seen = {}, rows = [];
      L().topicals().filter(function (t) { return t.subject === s.key; }).forEach(function (t) {
        var n = base(t.name); if (seen[n] || !d.tips[n]) return; seen[n] = 1;
        rows.push({ name: n, id: L().topicGroup(t)[0].id, num: t.topic });
      });
      box.innerHTML = '<p class="tips-intro">What Cambridge examiners say students lose marks on, topic by topic, from ' + d.reports + ' examiner reports (' + esc(d.years) + '). Written as short tips in our own words.</p>' +
        '<div class="tips-grid">' + rows.map(function (r) {
          var n = d.n[r.name] || 0;
          return '<section class="tip-topic"><h3><a href="#/topic/' + r.id + '">' + esc(r.name) + '</a></h3>' + (n ? '<p class="tip-n">From ' + n + ' examiner comments</p>' : '') + list(d.tips[r.name]) + '</section>';
        }).join("") + '</div>' +
        (d.practical && d.practical.length ? '<section class="tip-topic tip-practical"><h3>Practical papers</h3><p class="tip-n">For the practical and alternative to practical papers</p>' + list(d.practical) + '</section>' : '');
    }).catch(function () {
      if (!document.body.contains(box)) return;
      box.innerHTML = '<div class="panel empty"><h3>Examiner tips for ' + esc(s.name) + ' are on the way</h3><p>We are still reading the examiner reports for this subject.</p></div>';
    });
  }

  /* a topic page: that topic's tips, plus the practical tips on practical-paper topicals */
  function topicBox(el, t) {
    if (!el || !t) return;
    load(t.subject).then(function (d) {
      var n = base(t.name), tips = d.tips[n];
      var practical = /practical|planning/i.test(L().groupName(L().subj(t.subject), t.component)) ? d.practical : null;
      if (!tips && !practical) { el.innerHTML = ""; return; }
      el.innerHTML = '<section class="panel tips-box"><div class="tips-head"><h2>What examiners say</h2><a href="#/?subject=' + t.subject + '&mode=tips">All examiner tips</a></div>' +
        (tips ? list(tips) : "") + (practical ? '<p class="tip-n" style="margin-top:12px">On the practical papers</p>' + list(practical) : "") +
        '<p class="tip-n">From ' + d.reports + ' Cambridge examiner reports, ' + esc(d.years) + '.</p></section>';
    }).catch(function () { el.innerHTML = ""; });
  }

  window.BE_tips = { mount: mount, topicBox: topicBox };
})();
