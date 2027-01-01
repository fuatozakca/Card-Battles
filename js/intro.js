/* Açılış: yaklaşık 3 sn, dokununca geçer. Her cihazda günde bir kez; oyunun ortasında çıkmaz. */
(function () {
  "use strict";
  var day = new Date().toDateString(), p = new URLSearchParams(location.search);
  try { if (p.get("t") === "1" || p.get("w") === "1" || localStorage.getItem("cb_intro") === day || matchMedia("(prefers-reduced-motion:reduce)").matches) return; localStorage.setItem("cb_intro", day); } catch (e) { return; }
  var d = document.createElement("div"); d.id = "intro";
  d.innerHTML = '<div class="i-be"><img class="i-mark" src="logo-mark.png" alt=""><img class="i-text" src="logo-text.png" alt="British Express Language Schools"></div><div class="i-wipe"></div><div class="i-fo"><em>Hazırlayan:</em><span>Fuat</span><span>Özakça</span></div><div class="i-out"></div>';
  document.body.appendChild(d);
  function end() { d.remove(); } d.onclick = end; setTimeout(end, 3350);
})();
