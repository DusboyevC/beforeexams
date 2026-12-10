/* BeforeExams home hero (3.4): the record wall, drawn by app.js (heroWall) into #heroWall.
   This file only keeps the hooks other scripts call (BE_film, BE_filmLevel, BE_filmReset), the "Open the library"
   button and the live numbers. The old scroll film (papers lifting out of a book, hundreds of frames) is gone. */
window.BE_film = function () { if (window.BE_lib && window.BE_lib.heroWall) window.BE_lib.heroWall(); };
window.BE_filmLevel = function (lv) { if (window.BE_lib && window.BE_lib.heroWall) window.BE_lib.heroWall(lv); };
window.BE_filmReset = function () {};
(function () {
  var b = document.getElementById("heroOpen");
  if (b) b.addEventListener("click", function (e) {
    e.preventDefault();
    var el = document.getElementById("library"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  /* the hero numbers come from the library the page already downloads, not a second copy of it */
  function counts(d) {
    var facts = document.querySelectorAll(".rwh .cine-facts b");
    if (facts.length >= 3) { facts[0].textContent = d.papers.length.toLocaleString("en-US"); facts[1].textContent = d.topicals.length.toLocaleString("en-US"); facts[2].textContent = d.subjects.length; }
    window.BE_film();
  }
  if (window.BE_lib && window.BE_lib.data()) counts(window.BE_lib.data());
  else document.addEventListener("be-library", function (e) { counts(e.detail); }, { once: true });
})();
