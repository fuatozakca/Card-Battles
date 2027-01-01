/* Card Battle — ekranlar ve Firebase bağlantısı */
(function () {
  "use strict";
  var L = window.CBLogic;
  var $ = function (id) { return document.getElementById(id); };
  var app = $("app");
  var params = new URLSearchParams(location.search);
  var ROOM = (params.get("r") || "").toUpperCase();
  var AS_TEACHER = params.get("t") === "1";
  var db = window.CB_DB; // Firebase ya da yerel deneme
  var state = null, tk = null, myId = null, lastTeam = "A", lastMove = 0;

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function rid(n) { var a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  function baseUrl() { return location.origin + location.pathname; }
  function studentLink() { return baseUrl() + "?r=" + ROOM; }

  /* ---------- veri katmanı ---------- */
  function act(action) {
    if (action.type !== "join" && action.type !== "no" && !isTeacher()) { if (!(action.type === "draw" && myTurnToDraw())) return; }
    var turnAct = /^(draw|ok|no|half|show)$/.test(action.type), at = state ? state.seq : null;
    if (turnAct && Date.now() - lastMove < 450) return; // çift dokunma
    if (turnAct) lastMove = Date.now();
    var before = state ? JSON.stringify(state) : null;
    db.transaction("rooms/" + ROOM + "/state", function (cur) {
      if (cur == null) return cur;
      var s = JSON.parse(cur);
      if (turnAct && s.seq !== at) return; // başka telefon önce bastı
      var n = L.reduce(s, action);
      return JSON.stringify(n);
    }, function (ok) {
      if (ok && before && isTeacher() && action.type !== "join") db.push("rooms/" + ROOM + "/hist", before);
    });
  }
  function undo() {
    db.lastChild("rooms/" + ROOM + "/hist", function (key, val) {
      if (!key) { toast("Geri alınacak bir şey yok."); return; }
      db.set("rooms/" + ROOM + "/state", val);
      db.remove("rooms/" + ROOM + "/hist/" + key);
    });
  }
  function isTeacher() { return AS_TEACHER && tk && lsGet("cb_tk_" + ROOM) === tk; }
  function myTurnToDraw() {
    if (!state || !state.started || state.ended || !myId) return false;
    if (state.cur && !state.cur.closed && state.cur.type !== "act") return false;
    var sim = L.reduce(state, { type: "draw" });
    return sim.cur && sim.cur.drawer === myId;
  }
  function nextDrawerName() {
    if (!state || !state.started || state.ended) return "";
    var sim = L.reduce(state, { type: "draw" });
    return sim.cur && state.players[sim.cur.drawer] ? state.players[sim.cur.drawer].name : "";
  }
  var toastT;
  function toast(msg) { var t = $("toast"); t.textContent = msg; t.style.display = "block"; clearTimeout(toastT); toastT = setTimeout(function () { t.style.display = "none"; }, 2500); }

  /* Deste genişliği: soru kartı sayısı, aksiyon sayısı, tahmini süre (kart başına ~40-60 sn, paslar dahil; kaba tahmin) */
  var SIZES = [
    { name: "Kısa", q: 20, a: 4, time: "15–20 dk" },
    { name: "Orta", q: 40, a: 6, time: "25–40 dk" },
    { name: "Tam", q: 999, a: 8, time: "45–60 dk" }
  ];
  function firstQ() { var d = window.CB_DECKS || {}, k = Object.keys(d)[0]; return k ? d[k].cards.filter(function (c) { return c.t !== "ACTION"; }).length : 0; }
  function pickCards(cards, z) {
    var qs = cards.filter(function (c) { return c.t !== "ACTION"; }), acts = cards.filter(function (c) { return c.t === "ACTION"; });
    var nq = Math.min(z.q, qs.length);
    // her kart tipinden oranına göre rastgele seç
    var byType = {}; qs.forEach(function (c) { (byType[c.t] = byType[c.t] || []).push(c); });
    var out = [], types = Object.keys(byType);
    types.forEach(function (t) { byType[t].sort(function () { return Math.random() - 0.5; }); });
    var want = {}, tot = 0;
    types.forEach(function (t) { want[t] = Math.floor(byType[t].length * nq / qs.length); tot += want[t]; });
    types.slice().sort(function (a, b) { return (byType[b].length * nq / qs.length - want[b]) - (byType[a].length * nq / qs.length - want[a]); })
      .forEach(function (t) { if (tot < nq && want[t] < byType[t].length) { want[t]++; tot++; } });
    types.forEach(function (t) { out = out.concat(byType[t].slice(0, want[t])); });
    // aksiyonlar: önce her türden bir tane (DOUBLE dahil), sonra kalanlar
    var seenA = {}, first = [], rest = [];
    acts.forEach(function (c) { if (!seenA[c.a]) { seenA[c.a] = 1; first.push(c); } else rest.push(c); });
    return out.concat(first.concat(rest).slice(0, z.a));
  }

  /* ---------- başlangıç ---------- */
  if (!ROOM) return home();
  db.on("rooms/" + ROOM + "/tk", function (v) { tk = v; render(); });
  db.on("rooms/" + ROOM + "/state", function (v) {
    if (v == null) { app.innerHTML = '<h1>Oyun bulunamadı</h1><p>Kod: <b>' + esc(ROOM) + '</b>. Linki hocadan tekrar iste.</p>'; return; }
    state = JSON.parse(v); render();
  });
  myId = lsGet("cb_me_" + ROOM);

  /* ---------- öğretmen: yeni oyun ---------- */
  function home() {
    var decks = window.CB_DECKS || {};
    var opts = Object.keys(decks).map(function (k) { return '<option value="' + esc(k) + '">' + esc(decks[k].title) + "</option>"; }).join("");
    app.innerHTML =
      '<h1>Yeni oyun</h1>' +
      '<label for="deck">Deste</label><select id="deck">' + opts + "</select>" +
      '<label>Ne kadar sürsün?</label><div class="list">' + SIZES.map(function (z, i) { return '<button class="opt2' + (i === 1 ? " on" : "") + '" data-i="' + i + '"><b>' + z.name + '</b><span>' + Math.min(z.q, firstQ()) + ' soru, ' + z.time + '</span></button>'; }).join("") + '</div>' +
      '<label>Kaç takım?</label><div class="pick"><button class="opt on" data-n="2">2 takım</button><button class="opt" data-n="3">3 takım</button></div>' +
      '<button id="create" class="big">Yeni oyun aç</button>';
    var nTeams = 2;
    Array.prototype.forEach.call(document.querySelectorAll(".opt"), function (b) {
      b.onclick = function () { nTeams = +b.dataset.n; Array.prototype.forEach.call(document.querySelectorAll(".opt"), function (x) { x.classList.toggle("on", x === b); }); };
    });
    var sizeI = 1;
    Array.prototype.forEach.call(document.querySelectorAll(".opt2"), function (b) {
      b.onclick = function () { sizeI = +b.dataset.i; Array.prototype.forEach.call(document.querySelectorAll(".opt2"), function (x) { x.classList.toggle("on", x === b); }); };
    });
    $("create").onclick = function () {
      var k = $("deck").value, d0 = decks[k]; if (!d0) return;
      var d = { title: d0.title, cards: pickCards(d0.cards, SIZES[sizeI]) };
      var code = rid(4), key = rid(16);
      var s = L.newGame({ cards: d.cards, deckName: d.title + " · " + SIZES[sizeI].name, teams: ["A", "B", "C"].slice(0, nTeams) });
      s.est = SIZES[sizeI].time; s.sizeI = sizeI; s.deckKey = k; s.fullQ = d0.cards.filter(function (c) { return c.t !== "ACTION"; }).length;
      lsSet("cb_tk_" + code, key);
      db.set("rooms/" + code + "/tk", key);
      db.set("rooms/" + code + "/state", JSON.stringify(s), function () { location.href = baseUrl() + "?r=" + code + "&t=1"; });
    };
  }

  /* ---------- çizim ---------- */
  var fxPrev = null;
  function effects() {
    if (!state) return;
    var c = state.cur, prev = fxPrev;
    var now = { key: state.pos + ":" + (c ? c.type : ""), ans: c ? c.ans : null, res: c && c.closed ? c.res : "", scores: {} };
    state.teamIds.forEach(function (t) { now.scores[t] = state.teams[t].score; });
    fxPrev = now;
    if (!prev) return;
    var card = document.querySelector(".card");
    if (card && now.key !== prev.key && c) card.classList.add("flip");
    var sc = document.querySelectorAll(".sc");
    state.teamIds.forEach(function (t, i) { if (prev.scores[t] !== undefined && now.scores[t] !== prev.scores[t] && sc[i]) sc[i].classList.add("bump"); });
    var fx = $("fx"); if (!fx) return;
    var kind = "";
    if (now.key === prev.key && now.res === "ok" && prev.res !== "ok") kind = "ok";
    else if (now.key === prev.key && c && c.type === "q" && !c.closed && now.ans !== prev.ans) { kind = "bad"; if (card) card.classList.add("shake"); }
    if (kind) { fx.className = ""; void fx.offsetWidth; fx.className = kind; }
  }
  function render() { draw(); try { effects(); } catch (e) {} }
  function draw() {
    if (!state) return;
    document.body.classList.remove("myturn");
    if (AS_TEACHER) { if (tk === null) return; if (!isTeacher()) { app.innerHTML = '<h1>Bu cihaz öğretmen cihazı değil</h1><p>Öğrenci olarak katılmak için: <a href="' + esc(studentLink()) + '">buraya bas</a>.</p>'; return; } return teacher(); }
    if (params.get("w") === "1") return watch();
    if (!myId || !state.players[myId]) { if ($("jn")) return; return joinForm(); } // yazarken form silinmesin
    student();
  }

  var TASK = { SITUATION: "Duruma uygun cümleyi kur", TRANSLATE: "İngilizcesini söyle", ASK: "Bu cevabın sorusunu sor", CHANGE: "Cümleyi değiştir", REPLY: "Arkadaşına cevap ver", REVIEW: "Eski konu: cümleyi kur" };
  function cardHtml(forTeacher) {
    var c = state.cur; if (!c) return state.started ? "" : '<div class="card hidden">İlk kart birazdan açılacak.</div>';
    if (c.type === "act") return '<div class="card act ' + c.a + '"><b>' + c.a + '</b><p>' + esc(c.text) + '<br>' + esc(pname(c.drawer)) + ' yeniden çekiyor.</p></div>';
    var html = "";
    c.ids.forEach(function (id, i) {
      var k = state.cards[id];
      html += '<div class="q"><div class="task">' + (c.dbl ? "DOUBLE, " + (i + 1) + ". kart: " : "") + esc(TASK[k.t] || k.t) + '</div>' +
        '<div class="sit">' + esc(k.s) + '</div>' + (k.h ? '<div class="hint">' + k.h.split(" / ").map(esc).join("<i>/</i>") + '</div>' : "") + (k.r ? '<div class="ban">' + esc(k.r) + '</div>' : "") +
        ((forTeacher || c.shown) ? '<div class="ans"><small>' + (c.shown ? "Hep birlikte söyleyin" : "Cevap (sadece sen görüyorsun)") + '</small>' + k.ans.split(" / ").map(function (x) { return "<div>" + esc(x) + "</div>"; }).join("") + "</div>" : "") + "</div>";
    });
    return '<div class="card' + (c.closed ? " done" : "") + '">' + html + "</div>";
  }
  function pname(pid) { return state.players[pid] ? state.players[pid].name : "—"; }
  function nowTeam() {
    var c = state.cur; if (!state.started || state.ended) return "";
    if (c && c.type === "q" && !c.closed) return c.ansTeam;
    var sim = L.reduce(state, { type: "draw" }); return sim.cur ? sim.cur.team : "";
  }
  function scoreHtml() {
    var n = nowTeam();
    return '<div class="scores">' + state.teamIds.map(function (t) { return '<div class="sc t' + t + (t === n ? " now" : "") + '"><span>Team ' + t + '</span><b>' + state.teams[t].score + "</b></div>"; }).join("") + "</div>";
  }
  function whoLine() {
    var c = state.cur;
    if (state.ended) return "";
    if (!state.started) return '<div class="turn">Oyun birazdan başlıyor</div>';
    var done = c && c.type === "q" && c.closed ? (c.res === "ok" ? esc(pname(c.ans)) + " bildi. " : "Cevap gösterildi. ") : "";
    if (!c || c.closed) return '<div class="turn">' + (done || "") + (nextDrawerName() ? '<small>Sıradaki kartı ' + esc(nextDrawerName()) + " çekecek.</small>" : "") + "</div>";
    return '<div class="turn">' + esc(pname(c.ans)) + " cevaplıyor</div>";
  }

  function teacher() {
    var c = state.cur, s = state, btns = "";
    var oldNp = $("np"), npVal = oldNp ? oldNp.value : "", npFocus = oldNp && document.activeElement === oldNp, det = $("pls"), open = det ? det.open : !s.started;
    if (act.startedSeen !== s.started) { open = !s.started; act.startedSeen = s.started; }
    if (!s.started) btns = '<button id="b-start" class="big wide">Oyunu başlat</button>';
    else if (s.ended) btns = "";
    else if (!c || c.closed) btns = '<button id="b-draw" class="big wide">Kart çek</button>';
    else if (c.dbl && c.ans === c.drawer && c.tries === 0) btns = '<button id="b-ok" class="big g">İkisi de doğru</button><button id="b-no" class="big r">İlki yanlış</button><button id="b-half" class="big wide">Sadece ilki doğru</button><button id="b-show" class="sec">Cevabı herkese göster</button>';
    else if (c.dbl) btns = '<button id="b-ok" class="big g">İkisini de bildi</button><button id="b-no" class="big r">Bilemedi</button><button id="b-show" class="sec">Cevabı herkese göster</button>';
    else btns = '<button id="b-ok" class="big g">Bildi</button><button id="b-no" class="big r">Bilemedi</button><button id="b-show" class="sec">Cevabı herkese göster</button>';
    var players = s.teamIds.map(function (t) {
      return '<div class="tcol"><h3><i class="dot t' + t + '"></i>Team ' + t + "</h3>" + s.queue[t].map(function (p) { var P = s.players[p]; return '<div class="pl' + (P.gone ? " gone" : "") + '"><span>' + esc(P.name) + (P.noPhone ? " (telefonsuz)" : "") + ", " + P.score + '</span><button class="mini" data-gone="' + esc(p) + '">' + (P.gone ? "geri" : "çıktı") + "</button></div>"; }).join("") + "</div>";
    }).join("");
    app.innerHTML =
      scoreHtml() + '<div class="meta"><span>' + esc(s.deck) + '</span><span>Kod ' + esc(ROOM) + '</span></div>' +
      (s.started ? "" : '<h2>Öğrenciler bu linkle katılır</h2><p id="lnk" style="overflow-wrap:anywhere">' + esc(studentLink()) + '</p><button class="big" id="b-copy">Linki kopyala</button>' + infoLine()) +
      (s.started ? whoLine() + cardHtml(true) : "") + '<div class="btns">' + btns + "</div>" +
      (s.started ? '<div class="row2"><button id="b-undo" class="sec">Geri al</button>' + (s.ended ? "" : '<button id="b-end" class="sec">Oyunu bitir</button>') + "</div>" : "") +
      (s.ended ? finalHtml() : "") +
      '<details id="pls" class="sheet"' + (open ? " open" : "") + '><summary>Oyuncular (' + Object.keys(s.players).length + ')</summary><div class="tcols">' + players + '</div>' +
      '<div class="add"><input id="np" placeholder="Telefonsuz öğrenci: Ali, Ece"><select id="nt">' + s.teamIds.map(function (t) { return "<option" + (t === lastTeam ? " selected" : "") + ">" + t + "</option>"; }).join("") + '</select><button id="b-add" class="mini">Ekle</button></div></details>';
    if (npVal) $("np").value = npVal; if (npFocus) $("np").focus();
    bind("b-start", function () { if (!Object.keys(s.players).length) { toast("Önce öğrenciler katılsın."); return; } act({ type: "start" }); });
    bind("b-draw", function () { act({ type: "draw" }); });
    bind("b-ok", function () { act({ type: "ok" }); });
    bind("b-half", function () { act({ type: "half" }); });
    bind("b-no", function () { act({ type: "no", by: "teacher" }); });
    bind("b-show", function () { act({ type: "show" }); });
    bind("b-undo", undo);
    bind("b-end", function () { if (confirmBox()) act({ type: "end" }); });
    bind("b-copy", function () { try { navigator.clipboard.writeText(studentLink()).then(function () { toast("Link kopyalandı."); }); } catch (e) { toast("Linki elle kopyala."); } });
    $("nt").onchange = function () { lastTeam = $("nt").value; };
    bind("b-add", function () { var t = $("nt").value, names = $("np").value; lastTeam = t; $("np").value = ""; names.split(",").map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (n) { act({ type: "join", pid: "np_" + rid(6), name: n, team: t, noPhone: true }); }); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-rs]"), function (b) { b.onclick = function () { resize(+b.dataset.rs); }; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-gone]"), function (b) { b.onclick = function () { act({ type: "gone", pid: b.dataset.gone }); }; });
  }
  function infoLine() {
    var nq = state.cards.filter(function (c) { return c.t !== "ACTION"; }).length, np = Object.keys(state.players).length;
    var per = np ? nq / np : 0, full = state.fullQ || nq;
    var warn = "";
    if (np && per < 3) {
      warn = full / np >= 3 ? '<div class="warn">Kişi başı 3 kartın altında. Aşağıdan daha geniş deste seç.</div>'
        : '<div class="warn">Bu destede ' + full + ' soru var; ' + np + ' kişiye tam deste bile kişi başı ' + (Math.round(full / np * 10) / 10) + ' kart eder.</div>';
    }
    var btns = state.sizeI == null ? "" : '<div class="list">' + SIZES.map(function (z, i) { return '<button class="opt2' + (i === state.sizeI ? " on" : "") + '" data-rs="' + i + '"><b>' + z.name + '</b><span>' + Math.min(z.q, full) + ' soru, ' + z.time + '</span></button>'; }).join("") + "</div>";
    return '<h2>Deste</h2>' + btns + (np ? '<p>' + np + ' kişi katıldı. Kişi başı yaklaşık <b>' + (Math.round(per * 10) / 10) + '</b> kart düşer.</p>' : "") + warn;
  }
  function resize(i) {
    var d0 = (window.CB_DECKS || {})[state.deckKey]; if (!d0) return;
    var cards = pickCards(d0.cards, SIZES[i]);
    db.transaction("rooms/" + ROOM + "/state", function (cur) {
      if (cur == null) return cur; var s = JSON.parse(cur); if (s.started) return cur;
      s.cards = cards; s.sizeI = i; s.est = SIZES[i].time; s.deck = d0.title + " · " + SIZES[i].name; return JSON.stringify(s);
    });
  }
  var endArmed = 0;
  function confirmBox() { var now = Date.now(); if (now - endArmed < 4000) return true; endArmed = now; toast("Bitirmek için bir kez daha bas."); return false; }
  function bind(id, f) { var e = $(id); if (e) e.onclick = f; }
  function plTable(T) {
    return '<table><tr><th>#</th><th>İsim</th><th>Puan</th><th>Kart</th></tr>' + T.players.map(function (p, i) { return '<tr' + (i ? "" : ' class="first"') + '><td>' + (i + 1) + '</td><td><i class="dot t' + p.team + '"></i>' + esc(p.name) + "</td><td>" + p.score + "</td><td>" + p.cards + "</td></tr>"; }).join("") + "</table>";
  }
  function finalHtml() {
    var T = L.tables(state), tie = T.teams.length > 1 && T.teams[0].score === T.teams[1].score;
    return '<div class="win" style="color:' + (tie ? "inherit" : "var(--" + T.teams[0].id + ")") + '">' + (tie ? "Berabere!" : "Team " + T.teams[0].id + " kazandı!") + "</div>" + plTable(T);
  }

  function joinForm() {
    var teams = state.teamIds;
    app.innerHTML = '<h1>Oyuna katıl</h1><label for="nm">Adın</label><input id="nm" maxlength="24" autocomplete="off" placeholder="Adını yaz">' +
      '<label>Takımın</label><div class="pick">' + teams.map(function (t, i) { return '<button class="opt' + (i ? "" : " on") + '" data-t="' + t + '">Team ' + t + "</button>"; }).join("") + "</div>" +
      '<button id="jn" class="big">Katıl</button>';
    var team = teams[0];
    Array.prototype.forEach.call(document.querySelectorAll(".opt"), function (b) { b.onclick = function () { team = b.dataset.t; Array.prototype.forEach.call(document.querySelectorAll(".opt"), function (x) { x.classList.toggle("on", x === b); }); }; });
    $("jn").onclick = function () {
      var n = $("nm").value.trim(); if (!n) { toast("Adını yaz."); return; }
      myId = lsGet("cb_me_" + ROOM) || ("p_" + rid(8)); lsSet("cb_me_" + ROOM, myId);
      act({ type: "join", pid: myId, name: n, team: team });
    };
  }

  function watch() {
    var T = L.tables(state);
    app.innerHTML = scoreHtml() + '<div class="meta"><span>' + esc(state.deck) + '</span><span>Destede ' + (state.order.length - state.pos) + ' kart kaldı</span></div>' + (state.ended ? finalHtml() : whoLine() + cardHtml(false) + "<h2>Bireysel</h2>" + plTable(T));
  }
  function student() {
    var c = state.cur, me = state.players[myId], mine = c && c.type === "q" && !c.closed && c.ans === myId;
    var drawMe = myTurnToDraw();
    document.body.classList.toggle("myturn", !!(mine || drawMe));
    document.body.style.setProperty("--turn", "var(--" + me.team + ")");
    var line = mine ? '<div class="turn">Sıra sende!<small>Kartı sesli oku, tam cümleyle cevap ver.</small></div>' :
      drawMe ? '<div class="turn">Sıra sende!<small>Kartını çek.</small></div>' : whoLine();
    app.innerHTML = scoreHtml() + '<div class="meta"><span>' + esc(me.name) + ', Team ' + esc(me.team) + '</span><span>' + me.score + ' puanın var</span></div>' +
      (state.ended ? finalHtml() : line + (drawMe ? '<button id="s-draw" class="big" style="margin-bottom:16px">Kart çek</button>' : "") + cardHtml(false) + (mine ? '<button id="s-no" class="big">Bilemedim, sıradakine geçsin</button>' : ""));
    bind("s-draw", function () { act({ type: "draw" }); });
    bind("s-no", function () { act({ type: "no", by: myId }); });
  }
})();
