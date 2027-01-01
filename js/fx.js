/* Görsel efektler. Sadece görüntü: tıklamaları engellemez, oyunun durumuna dokunmaz. */
(function () {
  "use strict";
  var quiet = false; try { quiet = matchMedia("(prefers-reduced-motion:reduce)").matches; } catch (e) {}
  if (!Element.prototype.animate) quiet = true;
  var streak = {}, one = function (s) { return document.querySelector(s); };
  function layer(cls, ms) { var d = document.createElement("div"); d.className = "fxl " + cls; document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms); return d; }
  function mid(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function box(t) { return one(".sc.t" + t); }
  function shake() { var a = one("#app"); a.animate([{ transform: "none" }, { transform: "translate(-9px,5px)" }, { transform: "translate(8px,-6px)" }, { transform: "translate(-5px,-3px)" }, { transform: "translate(3px,2px)" }, { transform: "none" }], { duration: 320 }); }
  function confetti(el, cols, n) {
    var m = mid(el);
    for (var i = 0; i < n; i++) {
      var d = layer("bit", 1300), an = Math.PI * 2 * i / n + Math.random(), v = 110 + Math.random() * 170, x = Math.cos(an) * v, y = Math.sin(an) * v * .8 - 90;
      d.style.cssText = "left:" + m.x + "px;top:" + m.y + "px;background:" + cols[i % cols.length];
      d.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: "translate(" + x + "px," + y + "px) rotate(300deg)", opacity: 1, offset: .45, easing: "ease-in" }, { transform: "translate(" + x * 1.15 + "px," + (y + 320) + "px) rotate(760deg)", opacity: 0 }], { duration: 1200, easing: "cubic-bezier(.1,.7,.3,1)", fill: "forwards" });
    }
  }
  /* puan rozeti kavis çizip skora uçar; skor rakamı çarpınca değişir */
  function fly(from, t, oldV, newV, wait) {
    var to = box(t); if (!to) return; var b = to.querySelector("b"); b.textContent = oldV;
    setTimeout(function () {
      var s = typeof from === "string" ? (box(from) || one(".deck")) : from; if (!s || !document.contains(s)) s = one(".deck") || to;
      var p = mid(s), e = mid(to.querySelector("b")), d = layer("chip", 760), dx = e.x - p.x, dy = e.y - p.y; d.textContent = "+" + (newV - oldV);
      d.style.left = p.x + "px"; d.style.top = p.y + "px";
      d.animate([{ transform: "translate(-50%,-50%) scale(.3)" }, { transform: "translate(-50%,-50%) scale(1.5)", offset: .22 }, { transform: "translate(calc(-50% + " + (dx * .35 + 60) + "px),calc(-50% + " + (dy * .6 + (Math.abs(dy) < 60 ? 130 : 0)) + "px)) scale(1.25) rotate(200deg)", offset: .6 }, { transform: "translate(calc(-50% + " + dx + "px),calc(-50% + " + dy + "px)) scale(.7) rotate(360deg)" }], { duration: 720, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
      setTimeout(function () { var x = box(t); if (!x) return; if (b.isConnected) b.textContent = newV; x.querySelector("b").animate([{ transform: "none" }, { transform: "scale(1.5)" }, { transform: "scale(.92)" }, { transform: "none" }], { duration: 380 }); }, 700);
    }, wait);
  }
  function deal(decks, c) {
    decks.forEach(function (d, i) {
      d.style.setProperty("--d", i * 110 + "ms");
      var b = document.createElement("div"); b.className = "back"; d.appendChild(b); d.classList.add("deal");
      setTimeout(function () { b.remove(); d.classList.remove("deal"); }, 900 + i * 110);
    });
    setTimeout(function () {
      var d = one(".deck"); if (!d || !d.isConnected) return; var r = d.getBoundingClientRect(), g = layer("ring", 420);
      g.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px";
      if (c.type === "act" && c.a === "OOPS") { shake(); d.classList.add("tilt"); }
      if (c.type === "act" && c.a === "STEAL") shake();
      if (c.type === "act" && c.a === "GIFT") confetti(d, ["#d2223a", "#fff", "#ffc800"], 18);
      if (c.dbl) confetti(d, ["#ffc800", "#b79bff", "#fff"], 22);
    }, 430);
  }
  function toss() { // doğru: kartın kopyası onay damgasıyla sağ üste fırlar
    var d = one(".deck"); if (!d) return; var r = d.getBoundingClientRect(), g = layer("ghost", 640), k = d.querySelector(".card").cloneNode(true);
    g.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px"; g.appendChild(k);
    for (var i = 0; i < 6; i++) { // hız çizgileri
      var l = layer("dash", 640), n = (i - 2.5) * 34; l.style.cssText = "left:" + (r.left + r.width / 2 + n) + "px;top:" + (r.top + r.height / 2 + n * .9) + "px;width:" + (110 + i % 3 * 50) + "px";
      l.animate([{ transform: "rotate(-52deg) scaleX(0)", opacity: 0, offset: 0 }, { transform: "rotate(-52deg) scaleX(0)", opacity: 1, offset: .45 }, { transform: "translate(34vw,-26vh) rotate(-52deg) scaleX(1)", opacity: 1, offset: .75 }, { transform: "translate(90vw,-70vh) rotate(-52deg) scaleX(.3)", opacity: 0 }], { duration: 620, fill: "both" });
    }
    var s = document.createElement("div"); s.className = "stamp"; s.textContent = "Doğru!"; g.appendChild(s); confetti(d, ["#ffd45c", "#f4624a", "#58c9ac", "#fffefb"], 16);
    g.animate([{ transform: "none" }, { transform: "scale(1.04,.96)", offset: .22 }, { transform: "translate(-14px,14px) rotate(-3deg)", offset: .4, easing: "cubic-bezier(.6,0,.9,.5)" }, { transform: "translate(120vw,-70vh) rotate(38deg)" }], { duration: 620, fill: "forwards" });
  }
  window.CB_FX = {
    /* eski ekran silinmeden önce */
    before: function (p, s) { if (quiet || !p || !s) return; var c = s.cur; if (c && c.type === "q" && c.closed && c.res === "ok" && !p.closed && c.ids.join() === p.ids) toss(); },
    /* yeni ekran çizildikten sonra */
    after: function (p, n, s) {
      var c = s.cur;
      if (p && c && c.type === "q") {
        if (c.closed && !p.closed && c.res === "ok") streak[c.ansTeam] = (streak[c.ansTeam] || 0) + 1;
        if (c.ans !== p.ans && c.tries > 0 && p.ids === n.ids) streak[c.tries === 1 ? c.team : p.ansTeam] = 0;
      }
      s.teamIds.forEach(function (t) { var b = box(t); if (b && streak[t] >= 3 && !s.ended) { b.classList.add("hot"); if (s.teamIds.length < 3) b.querySelector("span").textContent = "Team " + t + ", " + streak[t] + " seri!"; } });
      if (quiet || !p) return;
      var decks = Array.prototype.slice.call(document.querySelectorAll("#app > .deck")), up = s.teamIds.filter(function (t) { return p.scores[t] !== undefined && n.scores[t] > p.scores[t]; }), down = s.teamIds.filter(function (t) { return n.scores[t] < p.scores[t]; });
      var fresh = c && n.key !== p.key && decks.length;
      if (fresh) deal(decks, c);
      if (c && up.length === 1 && n.pos >= p.pos && up[0] && n.scores[up[0]] - p.scores[up[0]] <= 4) {
        if (down.length === 1) { var o = box(down[0]); if (o) { o.querySelector("b").textContent = p.scores[down[0]]; setTimeout(function () { if (!o.isConnected) return; o.querySelector("b").textContent = n.scores[down[0]]; o.animate([{ transform: "none" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "none" }], { duration: 300 }); }, 620); } }
        fly(down.length === 1 ? down[0] : decks[0], up[0], p.scores[up[0]], n.scores[up[0]], fresh ? 620 : 120);
      }
      if (c && p.ids === n.ids && n.ids && !c.closed && c.tries > p.tries) decks.forEach(function (d) { d.classList.add("pass"); setTimeout(function () { d.classList.remove("pass"); }, 760); });
      if (s.ended && !p.ended && one(".win")) confetti(one(".win"), ["#124a63", "#f4624a", "#fffefb", "#58c9ac"], 40);
    }
  };
})();
