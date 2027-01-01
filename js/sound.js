/* Ses, titreşim, ekranın açık kalması. Ses sadece hoca ve izleyici ekranında; öğrenci telefonu sırası gelince titrer (destekleyen telefonda). */
(function () {
  "use strict";
  var ctx = null, loud = /[?&][tw]=1/.test(location.search), lock = null;
  function isOn() { try { return localStorage.getItem("cb_mute") !== "1"; } catch (e) { return true; } }
  function wake() { try { if (navigator.wakeLock && document.visibilityState === "visible" && /[?&]r=/.test(location.search)) navigator.wakeLock.request("screen").then(function (l) { lock = l; }, function () {}); } catch (e) {} }
  function unlock() { try { if (loud) { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume(); } } catch (e) {} if (!lock || lock.released) wake(); }
  document.addEventListener("pointerdown", unlock, true); document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") wake(); });
  function tone(f0, f1, at, len, vol, type) {
    var t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + len + .03);
  }
  var S = {
    ok: function () { tone(660, 660, 0, .14, .22); tone(990, 990, .1, .34, .24); },
    no: function () { tone(190, 120, 0, .2, .3, "triangle"); },
    card: function () { tone(520, 180, 0, .09, .12, "triangle"); },
    act: function () { tone(240, 880, 0, .22, .18, "triangle"); tone(880, 880, .2, .22, .16); }
  };
  function play(k) { if (loud && ctx && ctx.state === "running" && isOn()) try { S[k](); } catch (e) {} }
  var wasMine = false;
  window.CB_SND = {
    on: isOn, toggle: function () { try { localStorage.setItem("cb_mute", isOn() ? "1" : "0"); } catch (e) {} if (isOn()) play("ok"); return isOn(); }, last: null,
    after: function (p, n, s) {
      var mine = document.body.classList.contains("myturn");
      if (mine && !wasMine && p && navigator.vibrate) try { navigator.vibrate([90, 60, 90]); } catch (e) {}
      wasMine = mine; document.title = mine ? "Sıra sende!" : "Card Battle";
      if (!p || !s.cur || n.pos < p.pos) return; var c = s.cur, k = null;
      if (n.key !== p.key) k = c.type === "act" || c.dbl ? "act" : "card";
      else if (c.type === "q" && c.closed && !p.closed && c.res === "ok") k = "ok";
      else if (c.type === "q" && !c.closed && (c.tries > p.tries || (c.read && !p.read))) k = "no";
      if (k) { this.last = k; play(k); }
    }
  };
})();
